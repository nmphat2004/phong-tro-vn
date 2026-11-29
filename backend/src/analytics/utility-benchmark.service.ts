import { Injectable } from '@nestjs/common';
import { Prisma, UtilityBenchmarkKind } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MIN_BENCHMARK_SAMPLES,
  buildBenchmarkResult,
  normalizeDistrict,
  summarizePrices,
  type BenchmarkResult,
} from './utility-benchmark';

export interface RebuildBenchmarkInput {
  district: string;
  kind: UtilityBenchmarkKind;
  /** Kỳ dạng `YYYY-MM`. */
  period: string;
  /** Đơn giá của từng hộ — **không** kèm `roomId`/`userId` (`BR-DATA-009`). */
  values: Prisma.Decimal[];
}

/**
 * Tổng hợp và đọc chuẩn điện nước theo quận (`FR-MONEY-003`).
 *
 * `BR-DATA-009`: đầu vào là **mảng đơn giá trần**, không phải bản ghi có
 * `roomId`. Nhờ vậy không có đường nào từ bảng chuẩn truy ngược về một hộ.
 */
@Injectable()
export class UtilityBenchmarkService {
  constructor(private prisma: PrismaService) {}

  /**
   * Tổng hợp lại chuẩn cho một quận/kỳ.
   *
   * Trả `null` và **không lưu** khi chưa đủ mẫu — `BR-MONEY-011` cấm công bố số
   * dưới 30 hộ, và ràng buộc `CHECK` ở CSDL cũng chặn.
   */
  async rebuild(input: RebuildBenchmarkInput) {
    const summary = summarizePrices(input.values);
    if (!summary || summary.sampleSize < MIN_BENCHMARK_SAMPLES) {
      return {
        saved: false,
        reason: `Cần ít nhất ${MIN_BENCHMARK_SAMPLES} hộ, hiện có ${summary?.sampleSize ?? 0}`,
      };
    }

    const district = normalizeDistrict(input.district);

    const row = await this.prisma.utilityBenchmark.upsert({
      where: {
        district_kind_period: {
          district,
          kind: input.kind,
          period: input.period,
        },
      },
      update: {
        median: summary.median,
        p25: summary.p25,
        p75: summary.p75,
        sampleSize: summary.sampleSize,
        computedAt: new Date(),
      },
      create: {
        district,
        kind: input.kind,
        period: input.period,
        median: summary.median,
        p25: summary.p25,
        p75: summary.p75,
        sampleSize: summary.sampleSize,
      },
    });

    return { saved: true, benchmark: row };
  }

  /**
   * Đọc chuẩn của một quận (`GET /analytics/utility-benchmark`).
   *
   * `price` tuỳ chọn: có thì trả luôn vị trí của đơn giá đó so với mặt bằng —
   * chủ phòng thấy mình cao hơn mặt bằng thì biết, người thuê thấy cao thì có
   * căn cứ để hỏi.
   */
  async getBenchmark(
    district: string,
    kind: UtilityBenchmarkKind,
    price?: string,
  ): Promise<BenchmarkResult> {
    const normalized = normalizeDistrict(district);

    // Bản mới nhất của quận/loại đó — không phụ thuộc kỳ người dùng nhập
    const row = await this.prisma.utilityBenchmark.findFirst({
      where: { district: normalized, kind },
      orderBy: [{ period: 'desc' }, { computedAt: 'desc' }],
    });

    return buildBenchmarkResult(
      row,
      normalized,
      kind,
      price ? new Prisma.Decimal(price) : null,
    );
  }
}
