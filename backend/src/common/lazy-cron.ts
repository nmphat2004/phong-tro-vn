import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/prisma/prisma.service';

const logger = new Logger('LazyCron');

/**
 * Khoá trong bảng `system_state` cho job đêm (`ENG-043`).
 *
 * Một khoá cho mỗi loại job; thêm job khác thì thêm khoá, không thêm bảng.
 */
export const NIGHTLY_KEY = 'nightly_maintenance';

/**
 * Chạy lại sau **20 giờ**, không phải 24.
 *
 * Vì sao không 24: "đã 24 giờ" tính từ lần chạy trước. Nếu lần trước chạy lúc
 * 10:20 thì lần sau phải đợi tới 10:20 hôm sau — trượt ra ngoài khung giờ dịch
 * vụ thức (7:00–23:00) là mất một ngày. 20 giờ cho khoảng dư để lần chạy kế tiếp
 * rơi vào buổi sáng hôm sau, khi dịch vụ chắc chắn đã thức.
 *
 * Đánh đổi: job có thể chạy sớm hơn 24 giờ một chút. Không sao — mọi việc trong
 * job đều idempotent (tính lại điểm, tính lại giá, gửi cảnh báo có chặn trùng
 * theo `lastNotifiedAt`).
 */
export const NIGHTLY_INTERVAL_HOURS = 20;

/**
 * Coi lần chạy dở là **đã chết** sau 30 phút.
 *
 * Vì sao cần: job mất ~8,5 phút, nhưng nếu process bị Render kill giữa chừng thì
 * `runningSince` sẽ kẹt mãi và job **không bao giờ chạy lại**. 30 phút là dư cho
 * một lần chạy trọn vẹn, đủ ngắn để không khoá job sang ngày.
 */
export const RUNNING_TIMEOUT_MINUTES = 30;

/**
 * Đã tới lúc chạy job đêm chưa — dựa trên mốc lưu trong CSDL, **không** dựa vào
 * việc process có sống đúng giờ hay không.
 *
 * **Vì sao không dùng `@Cron`:** `@Cron` chạy trong tiến trình nên chỉ bắn khi
 * process sống đúng giây phút đó. Trên Render free, instance ngủ sau 15 phút
 * không có request và tự restart bất cứ lúc nào. Ba ngày liền job 9:00 sáng đều
 * lỡ: hai lần vì dịch vụ ngủ, một lần vì Render restart lúc 10:16 (log cho thấy
 * instance chỉ sống từ 03:16 UTC). Thư viện `cron` **không chạy bù** khung giờ
 * bị lỡ.
 *
 * Cách này gắn việc định kỳ vào **request đang có**: mỗi lần `/health` được ping
 * (10 phút một lần trong khung thức) là một cơ hội phát hiện "đã quá hạn". Không
 * bao giờ lỡ, vì dịch vụ ngủ thì không ai cần dữ liệu mới.
 */
export async function isNightlyDue(
  prisma: PrismaService,
  now: Date = new Date(),
): Promise<boolean> {
  const state = await prisma.systemState.findUnique({
    where: { key: NIGHTLY_KEY },
    select: { lastRunAt: true, runningSince: true },
  });

  // Chưa từng chạy: chạy ngay
  if (!state?.lastRunAt) return true;

  // Đang chạy (chưa quá hạn chết): đừng chạy chồng
  if (state.runningSince) {
    const runningMinutes =
      (now.getTime() - state.runningSince.getTime()) / 60_000;
    if (runningMinutes < RUNNING_TIMEOUT_MINUTES) return false;
    logger.warn(
      `Lần chạy trước treo ${Math.round(runningMinutes)} phút — coi là đã chết, cho chạy lại`,
    );
  }

  const hours = (now.getTime() - state.lastRunAt.getTime()) / 3_600_000;
  return hours >= NIGHTLY_INTERVAL_HOURS;
}

/** Đánh dấu **bắt đầu** chạy — dùng để chặn hai lần chạy chồng nhau. */
export async function markNightlyStarted(
  prisma: PrismaService,
  now: Date = new Date(),
): Promise<void> {
  await prisma.systemState.upsert({
    where: { key: NIGHTLY_KEY },
    update: { runningSince: now },
    create: { key: NIGHTLY_KEY, runningSince: now },
  });
}

/** Đánh dấu **chạy xong thành công** — đây là mốc để tính lần kế tiếp. */
export async function markNightlyFinished(
  prisma: PrismaService,
  now: Date = new Date(),
): Promise<void> {
  await prisma.systemState.upsert({
    where: { key: NIGHTLY_KEY },
    update: { lastRunAt: now, runningSince: null, consecutiveFailures: 0 },
    create: { key: NIGHTLY_KEY, lastRunAt: now, runningSince: null },
  });
}

/**
 * Số lần lỗi **liên tiếp** thì báo admin (`ENG-043`).
 *
 * Vì sao 3: job lỗi một lần rồi lần sau tự khỏi là chuyện bình thường (mạng chập,
 * Gemini trả 429). Báo ngay lần đầu thì admin học cách bỏ qua thông báo — đúng
 * thứ cần tránh.
 */
export const FAILURE_ALERT_THRESHOLD = 3;

/**
 * Ghi nhận một lần chạy **lỗi** (`ENG-043`).
 *
 * Tăng `consecutiveFailures`, xoá cờ đang chạy, và **không** cập nhật `lastRunAt`
 * — dữ liệu vẫn cũ nên phải để lần ping sau thử lại. Nếu ghi `lastRunAt` thì job
 * sẽ im lặng bỏ qua 20 giờ tiếp theo.
 *
 * Trả về số lần lỗi liên tiếp để chỗ gọi biết có cần báo admin không.
 */
export async function markNightlyFailed(
  prisma: PrismaService,
): Promise<number> {
  try {
    const updated = await prisma.systemState.update({
      where: { key: NIGHTLY_KEY },
      data: { runningSince: null, consecutiveFailures: { increment: 1 } },
      select: { consecutiveFailures: true },
    });
    return updated.consecutiveFailures;
  } catch {
    return 0;
  }
}

/**
 * Ghi nhận **đã báo** admin về lỗi liên tiếp — chặn dội thông báo mỗi 10 phút.
 *
 * Không có mốc này thì khi đã vượt ngưỡng, **mỗi lần ping** lại gửi một thông báo
 * (vì job vẫn lỗi, vẫn quá hạn, vẫn gọi `markNightlyFailed`) — admin nhận hàng
 * trăm thông báo trong một ngày.
 */
export async function markFailureAlerted(
  prisma: PrismaService,
  now: Date = new Date(),
): Promise<void> {
  await prisma.systemState
    .update({
      where: { key: NIGHTLY_KEY },
      data: { lastFailureAlertAt: now },
    })
    .catch(() => undefined);
}

/**
 * Có nên báo admin về lỗi không: đã vượt ngưỡng **và** chưa báo trong 20 giờ.
 *
 * Cửa sổ 20 giờ khớp nhịp job: mỗi ngày một lần nhắc là đủ để admin biết, không
 * đủ để làm phiền.
 */
export function shouldAlertFailure(
  state: {
    consecutiveFailures: number;
    lastFailureAlertAt: Date | null;
  },
  now: Date = new Date(),
): boolean {
  if (state.consecutiveFailures < FAILURE_ALERT_THRESHOLD) return false;
  if (!state.lastFailureAlertAt) return true;
  const hours =
    (now.getTime() - state.lastFailureAlertAt.getTime()) / 3_600_000;
  return hours >= NIGHTLY_INTERVAL_HOURS;
}

/** Trạng thái job để hiển thị ở `/health` và để debug trên hosting. */
export async function nightlyStatus(prisma: PrismaService) {
  const state = await prisma.systemState.findUnique({
    where: { key: NIGHTLY_KEY },
    select: {
      lastRunAt: true,
      runningSince: true,
      consecutiveFailures: true,
      lastFailureAlertAt: true,
    },
  });
  return {
    lastRunAt: state?.lastRunAt ?? null,
    runningSince: state?.runningSince ?? null,
    consecutiveFailures: state?.consecutiveFailures ?? 0,
    lastFailureAlertAt: state?.lastFailureAlertAt ?? null,
  };
}
