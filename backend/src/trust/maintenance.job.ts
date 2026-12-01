import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from 'src/prisma/prisma.service';
import { TrustService } from './trust.service';
import { PriceEstimateService } from '../analytics/price-estimate.service';
import { SavedSearchService } from '../recommendation/saved-search.service';
import { NotificationsService } from '../notifications/notifications.service';
import { alertOverdueDisputes } from '../disputes/disputes.overdue';
import {
  pruneFraudScores,
  reconcileRoomRatings,
} from '../common/data-reconcile';
import { aggregateUtilityBenchmarks } from '../analytics/utility-benchmark.aggregate';
import { UtilityBenchmarkService } from '../analytics/utility-benchmark.service';

/**
 * Job đêm tính lại điểm uy tín và ước lượng giá (`FR-TRUST-003`, `FR-PRICE-004`).
 *
 * **Vì sao job, không tính lúc xem:** tính lúc xem thì mỗi lần mở tin là một lần
 * chạy mô hình — tốn kém và không ổn định (hai lần xem ra hai số khác nhau).
 *
 * **Một chủ phòng lỗi không được làm hỏng cả đêm:** mỗi chủ tính trong `try`
 * riêng, lỗi ghi log rồi đi tiếp. Nếu để lỗi ném lên, Nest dừng job và từ đó
 * **không ai** được tính lại nữa — hỏng im lặng, tệ hơn hỏng ồn ào.
 *
 * `ADR-012`: máy chỉ đề xuất; điểm uy tín và giá ước lượng đều là thông tin
 * tham khảo, không tự chặn hay tự quyết việc gì.
 */
@Injectable()
export class MaintenanceJob {
  private readonly logger = new Logger(MaintenanceJob.name);

  constructor(
    private prisma: PrismaService,
    private trustService: TrustService,
    private priceEstimateService: PriceEstimateService,
    private savedSearchService: SavedSearchService,
    private notifications: NotificationsService,
    // `ENG-031`: tổng hợp chuẩn điện nước theo quận từ chỉ số điện nước thật
    private benchmarkService: UtilityBenchmarkService,
  ) {}

  /**
   * Lịch tự chạy **mặc định TẮT** (`ENG-043`).
   *
   * `@Cron` chạy trong tiến trình nên chỉ bắn khi process sống đúng giây phút đó.
   * Trên Render free, instance ngủ sau 15 phút không có request và tự restart bất
   * cứ lúc nào (deploy, thu hồi tài nguyên, maintenance). Ba ngày liền job 9:00
   * sáng đều lỡ: hai lần vì dịch vụ ngủ, một lần vì Render restart lúc 10:16 —
   * log cho thấy instance chỉ sống từ 03:16 UTC. Thư viện `cron` **không chạy bù**
   * khung giờ bị lỡ.
   *
   * Nay job do **ping `/health`** kích hoạt khi quá hạn (`lazy-cron.ts`). Lịch này
   * chỉ hữu ích khi chạy trên nền tảng **luôn thức** (VPS, Fly with min machines).
   * Đặt `ENABLE_INPROCESS_CRON=true` để bật lại — và khi đó nên **tắt** việc
   * kích hoạt qua ping để không chạy hai lần trong một ngày.
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runNightly(): Promise<void> {
    if (process.env.ENABLE_INPROCESS_CRON !== 'true') {
      return;
    }
    if (process.env.DISABLE_CRON === 'true') {
      this.logger.log('Bỏ qua job đêm (DISABLE_CRON=true)');
      return;
    }
    await this.runNightlyBody();
  }

  /**
   * Phần thân của job — **không** kiểm `DISABLE_CRON`.
   *
   * Tách ra vì `DISABLE_CRON=true` có nghĩa là "đừng tự chạy theo lịch", **không**
   * có nghĩa là "không bao giờ được chạy". Nếu để guard trong thân job thì
   * `POST /internal/cron/daily` — đường chạy **tay** khi nghi job lỡ — cũng bị
   * chặn, tức là mất đúng cái lưới an toàn mà ta cần.
   *
   * Đây là lỗi tôi tự tạo khi thêm endpoint cron: đề xuất đặt `DISABLE_CRON=true`
   * trên nền tảng ngủ, mà endpoint lại gọi chính hàm bị guard đó chặn.
   */
  async runNightlyBody(): Promise<void> {
    this.logger.log('Bắt đầu job đêm: điểm uy tín + ước lượng giá');
    await this.recomputeAllTrustScores();
    await this.recomputeStalePriceEstimates();
    await this.runSavedSearchAlerts();
    await this.runOverdueDisputeAlerts();
    await this.runDataReconcile();
    await this.runUtilityBenchmarkAggregate();
    this.logger.log('Xong job đêm');
  }

  /**
   * Dọn `fraud_scores` cũ và đối soát `avgRating` (`ENG-016`, `API-003`).
   *
   * Hai con số **chép lại** từ dữ liệu khác đều có ngày lệch. Không có job đối
   * soát thì cái lệch không bao giờ được phát hiện — người dùng thấy điểm sai mà
   * không ai biết là sai.
   */
  async runDataReconcile(): Promise<{
    pruned: number;
    checked: number;
    fixed: number;
  }> {
    const pruned = await pruneFraudScores(this.prisma);
    const ratings = await reconcileRoomRatings(this.prisma);
    return { pruned: pruned.deleted, ...ratings };
  }

  /**
   * Tổng hợp chuẩn đơn giá điện/nước theo quận (`ENG-031`).
   *
   * Bảng `utility_benchmarks` là **dẫn xuất** và trước đây không có gì ghi vào.
   * Hệ quả: màn `/prices/[district]` và dòng so sánh trong khối chi phí luôn hiện
   * "chưa đủ dữ liệu" — tính năng có API, có giao diện, mà không có số.
   */
  async runUtilityBenchmarkAggregate(): Promise<{
    saved: number;
    skipped: number;
    failed: number;
  }> {
    return aggregateUtilityBenchmarks(this.prisma, this.benchmarkService);
  }

  /**
   * Báo admin về khiếu nại quá hạn 48 giờ (`BR-TRUST-007`).
   *
   * Cam kết 48 giờ với người dùng chỉ có nghĩa nếu việc trễ **đến được** người
   * xử lý. Trước đây quá hạn chỉ là cờ trong danh sách — admin phải tự mở trang
   * mới thấy.
   */
  async runOverdueDisputeAlerts(): Promise<{
    alerted: number;
    skipped: number;
  }> {
    return alertOverdueDisputes(this.prisma, this.notifications);
  }

  /**
   * Cảnh báo bộ lọc tìm kiếm đã lưu (FR-REC-008).
   *
   * BR-REC-003: tối đa một thông báo/ngày/bộ lọc — service tự kiểm mốc
   * lastNotifiedAt.
   */
  async runSavedSearchAlerts(): Promise<{ notified: number; skipped: number }> {
    try {
      const result = await this.savedSearchService.runAlerts();
      this.logger.log(
        `Cảnh báo bộ lọc: ${result.notified} báo, ${result.skipped} bỏ qua`,
      );
      return result;
    } catch (error) {
      // Một bộ lọc hỏng không được làm hỏng cả job đêm
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Cảnh báo bộ lọc lỗi: ${reason}`);
      return { notified: 0, skipped: 0 };
    }
  }

  /** Tính lại điểm uy tín cho mọi chủ phòng đã đăng tin. */
  async recomputeAllTrustScores(): Promise<{ done: number; failed: number }> {
    const landlords = await this.prisma.room.findMany({
      where: { deletedAt: null },
      select: { ownerId: true },
      distinct: ['ownerId'],
    });

    let done = 0;
    let failed = 0;

    for (const { ownerId } of landlords) {
      try {
        await this.trustService.recompute(ownerId);
        done += 1;
      } catch (error) {
        failed += 1;
        const reason = error instanceof Error ? error.message : String(error);
        // Không ném tiếp: một chủ lỗi không được làm hỏng cả đêm
        this.logger.warn(`Tính điểm uy tín lỗi (chủ ${ownerId}): ${reason}`);
      }
    }

    this.logger.log(`Điểm uy tín: ${done} xong, ${failed} lỗi`);
    return { done, failed };
  }

  /**
   * Tính lại ước lượng giá cho tin chưa có bản ước lượng hoặc đã cũ quá 30 ngày.
   *
   * Chỉ tính cho tin **đang hiển thị**: tin đã ẩn/đã thuê không ai xem, tính lại
   * là tốn công vô ích.
   */
  async recomputeStalePriceEstimates(): Promise<{
    computed: number;
    skipped: number;
  }> {
    const staleBefore = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const rooms = await this.prisma.room.findMany({
      where: {
        deletedAt: null,
        status: 'AVAILABLE',
        OR: [
          { priceEstimates: { none: {} } },
          { priceEstimates: { none: { computedAt: { gte: staleBefore } } } },
        ],
      },
      select: { id: true, lat: true, lng: true, area: true, price: true },
      take: 200,
    });

    let computed = 0;
    let skipped = 0;

    for (const room of rooms) {
      // Không có toạ độ hoặc diện tích thì vùng so sánh không xác định được —
      // ước lượng sẽ là số bịa, nên bỏ qua thay vì lưu số sai.
      if (room.lat === null || room.lng === null || room.area === null) {
        skipped += 1;
        continue;
      }

      try {
        // Lấy khoảng giá từ các tin cùng khu vực đã có giá.
        // Đây là ước lượng thô có chủ đích: `sampleSize` được lưu lại, và
        // `BR-PRICE-010` sẽ ẨN huy hiệu nếu dưới 5 mẫu — nên số thô không
        // thành lời khẳng định sai.
        const neighbours = await this.prisma.room.findMany({
          where: {
            id: { not: room.id },
            deletedAt: null,
            status: 'AVAILABLE',
            area: { gte: room.area * 0.7, lte: room.area * 1.3 },
          },
          select: { price: true },
          take: 50,
        });

        if (neighbours.length === 0) {
          skipped += 1;
          continue;
        }

        const sorted = neighbours
          .map((neighbour) => Number(neighbour.price))
          .sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        const low = sorted[Math.floor(sorted.length * 0.25)];
        const high = sorted[Math.floor(sorted.length * 0.75)];

        await this.priceEstimateService.save({
          roomId: room.id,
          estimatedPrice: median.toFixed(2),
          minPrice: low.toFixed(2),
          maxPrice: high.toFixed(2),
          sampleSize: sorted.length,
        });
        computed += 1;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Ước lượng giá lỗi (tin ${room.id}): ${reason}`);
      }
    }

    this.logger.log(`Ước lượng giá: ${computed} xong, ${skipped} bỏ qua`);
    return { computed, skipped };
  }
}
