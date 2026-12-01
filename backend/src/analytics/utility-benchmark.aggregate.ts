import { Logger } from '@nestjs/common';
import type { Prisma, UtilityBenchmarkKind } from '@prisma/client';
import type { PrismaService } from 'src/prisma/prisma.service';
import { extractDistrict } from '../rooms/rooms.district';
import { MIN_BENCHMARK_SAMPLES, normalizeDistrict } from './utility-benchmark';
import type { UtilityBenchmarkService } from './utility-benchmark.service';

const logger = new Logger('UtilityBenchmarkJob');

/**
 * Tổng hợp chuẩn đơn giá điện/nước theo quận (`ENG-031`, `FR-MONEY-003`).
 *
 * **Vì sao cần job:** `utility_benchmarks` là bảng **dẫn xuất**, và trước đây
 * không có gì ghi vào nó. Hệ quả: màn `/prices/[district]` và dòng so sánh trong
 * khối chi phí luôn hiện "chưa đủ dữ liệu" — tính năng có API, có giao diện, mà
 * không có số.
 *
 * **Nguồn dữ liệu:** `MeterReading.unitPrice` — đơn giá chủ phòng đã chép lại
 * cho từng kỳ ghi chỉ số. Đây là con số **thật** người thuê đang bị tính, khác
 * với `Room.electricityCost` (giá niêm yết, có thể đã cũ hoặc chưa cập nhật).
 *
 * **`BR-DATA-009` (ẩn danh):** đầu vào là **mảng đơn giá trần**, không kèm
 * `roomId`/`leaseId`. Nhờ vậy không có đường nào từ bảng chuẩn truy ngược về một
 * hộ cụ thể. Job này chỉ đưa `unitPrice` vào mảng đó, không đưa gì khác.
 *
 * **`BR-MONEY-011`:** dưới 30 hộ thì `rebuild()` trả `saved: false` và **không
 * lưu** — công bố mặt bằng từ 12 hộ là nói dối về độ chắc chắn.
 */

/** Số tháng gần nhất dùng để tổng hợp — dữ liệu cũ hơn không còn phản ánh giá nay. */
export const BENCHMARK_LOOKBACK_MONTHS = 6;

export interface BenchmarkAggregateResult {
  /** Số cặp (quận, loại) đã tổng hợp và **lưu được**. */
  saved: number;
  /** Số cặp bị bỏ vì chưa đủ 30 hộ. */
  skipped: number;
  /** Số cặp xử lý lỗi. */
  failed: number;
}

/** Ngày 1 của tháng, theo UTC — cùng quy ước với `MeterReading.period`. */
function firstOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

/** Kỳ dạng `YYYY-MM`. */
function periodLabel(date: Date): string {
  const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}`;
}

/**
 * Tổng hợp lại chuẩn điện/nước cho mọi quận có đủ dữ liệu.
 *
 * `now` cho phép test cố định thời điểm (không phụ thuộc đồng hồ máy).
 */
export async function aggregateUtilityBenchmarks(
  prisma: PrismaService,
  benchmarkService: UtilityBenchmarkService,
  options: { now?: Date } = {},
): Promise<BenchmarkAggregateResult> {
  const now = options.now ?? new Date();
  const currentPeriod = firstOfMonth(now);
  const from = new Date(
    Date.UTC(
      currentPeriod.getUTCFullYear(),
      currentPeriod.getUTCMonth() - BENCHMARK_LOOKBACK_MONTHS,
      1,
    ),
  );

  const result: BenchmarkAggregateResult = {
    saved: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    // Lấy **chỉ** đơn giá + thông tin cần để gom nhóm. `room` chỉ dùng để lấy
    // địa chỉ → quận; không đưa `roomId` vào kết quả tổng hợp.
    //
    // `ENG-031`: lấy thêm `waterChargeType` để **loại** giá nước tính theo tháng.
    // `MeterReading.unitPrice` là đơn giá chủ phòng nhập; khi phòng thu nước
    // **khoán theo tháng** thì con số đó là đ/m³ danh nghĩa không có nghĩa (người
    // thuê trả một cục), đem trung bình với đ/m³ của phòng khác là trộn hai đại
    // lượng khác nhau — chuẩn công bố sẽ sai.
    const readings = await prisma.meterReading.findMany({
      where: { period: { gte: from, lte: currentPeriod } },
      select: {
        kind: true,
        unitPrice: true,
        room: { select: { address: true, waterChargeType: true } },
      },
    });

    // Gom: quận chuẩn hoá + loại → mảng đơn giá trần
    const buckets = new Map<
      string,
      { district: string; kind: UtilityBenchmarkKind; values: Prisma.Decimal[] }
    >();

    for (const reading of readings) {
      const district = extractDistrict(reading.room?.address ?? null);
      if (!district) continue;

      /**
       * `ENG-031`: bỏ giá nước **khoán theo tháng** khỏi rổ đ/m³.
       *
       * Phòng thu nước theo tháng thì `unitPrice` không phải đ/m³ thực — đem trung
       * bình chung với đ/m³ thật làm chuẩn công bố sai theo cả hai chiều (kéo
       * chuẩn lên nếu khoán cao, kéo xuống nếu khoán thấp).
       */
      if (
        reading.kind === 'WATER' &&
        reading.room?.waterChargeType === 'PER_MONTH'
      ) {
        continue;
      }

      const normalized = normalizeDistrict(district);
      const key = `${normalized}::${reading.kind}`;
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.values.push(reading.unitPrice);
      } else {
        buckets.set(key, {
          district,
          kind: reading.kind,
          values: [reading.unitPrice],
        });
      }
    }

    // `period` của bảng chuẩn là tháng hiện tại: con số này là "mặt bằng nay",
    // không phải mặt bằng của từng tháng quá khứ.
    const period = periodLabel(currentPeriod);

    for (const bucket of buckets.values()) {
      // Chặn sớm: dưới ngưỡng thì không cần gọi `rebuild()`
      if (bucket.values.length < MIN_BENCHMARK_SAMPLES) {
        result.skipped += 1;
        continue;
      }

      try {
        const saved = await benchmarkService.rebuild({
          district: bucket.district,
          kind: bucket.kind,
          period,
          values: bucket.values,
        });

        if (saved.saved) result.saved += 1;
        else result.skipped += 1;
      } catch (error) {
        result.failed += 1;
        const reason = error instanceof Error ? error.message : String(error);
        logger.warn(
          `Tổng hợp chuẩn ${bucket.district}/${bucket.kind} lỗi: ${reason}`,
        );
      }
    }

    if (result.saved > 0) {
      logger.log(
        `Đã cập nhật ${result.saved} chuẩn đơn giá ` +
          `(bỏ qua ${result.skipped} vì chưa đủ ${MIN_BENCHMARK_SAMPLES} hộ)`,
      );
    }

    return result;
  } catch (error) {
    // Job đêm không được sập vì việc phụ này
    const reason = error instanceof Error ? error.message : String(error);
    logger.warn(`Tổng hợp chuẩn điện nước lỗi: ${reason}`);
    return result;
  }
}
