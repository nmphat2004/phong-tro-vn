/**
 * Trọng số điểm uy tín chủ phòng, **một chỗ duy nhất** (`FR-TRUST-003`).
 *
 * `BR-TRUST-004`: công thức và trọng số phải **công khai** — không giấu người
 * dùng cách hệ thống chấm họ. Đổi trọng số phải tăng `MODEL_VERSION`, để điểm
 * đã tính theo công thức cũ còn đối chiếu được (`BR-TRUST-006`).
 *
 * Cách đọc: mỗi thành phần cho 0…1 điểm chất lượng, nhân trọng số tương ứng;
 * tổng trọng số đúng bằng 100 nên điểm cuối là 0…100. Chỗ nào không có dữ liệu
 * thì **bỏ thành phần đó và chia lại trọng số** cho phần còn lại — không cho 0
 * điểm vì thiếu dữ liệu, vì như vậy là phạt người mới.
 */

/**
 * Phiên bản công thức. Đổi bất kỳ trọng số nào thì tăng số này.
 *
 * `v2`: thêm thành phần `overdueTickets` (`BR-LEASE-012`); giảm `avgRating`
 * 30→25 và `responseSpeed` 25→20 để tổng vẫn đúng 100.
 */
export const MODEL_VERSION = '2026-11-v2';

/**
 * Dưới ngưỡng này thì **không hiện điểm** (`BR-TRUST-006`).
 *
 * 3 mẫu là mức thấp nhất còn có nghĩa: với 2 mẫu, một đánh giá xấu làm điểm
 * nhảy 50% và người xem hiểu sai hoàn toàn.
 */
export const MIN_SAMPLE = 3;

export const TRUST_WEIGHTS = {
  /** Tỷ lệ đánh giá đã xác thực đã thuê (mức 2–3) trên tổng đánh giá. */
  verifiedRatio: 30,
  /** Điểm trung bình các đánh giá, quy từ thang 1–5 về 0–1. */
  avgRating: 25,
  /** Thời gian trả lời chat: càng nhanh càng tốt, bão hoà ở 48 giờ. */
  responseSpeed: 20,
  /** Tin bị ẩn vì gian lận: càng nhiều càng trừ. */
  fraudPenalty: 10,
  /** Khiếu nại **đã kết luận chủ phòng có lỗi** (`BR-TRUST-005`). */
  upheldDisputes: 5,
  /**
   * `BR-LEASE-012`: phiếu sửa chữa quá hạn phản hồi (`FR-LEASE-004`).
   *
   * Trọng số nhỏ nhưng có thật: chủ phòng bỏ mặc sự cố khẩn 24 giờ là dấu hiệu
   * rõ nhất của "không quản lý phòng", mà trước đây điểm uy tín **không** thấy
   * việc đó — `countOverdueTickets()` đã viết nhưng chưa nối vào công thức.
   *
   * Thêm thành phần này thì hai trọng số cũ (`avgRating` 30→25,
   * `responseSpeed` 25→20) phải giảm để tổng vẫn đúng 100 — `BR-TRUST-004` đòi
   * công thức công khai và tổng trọng số cố định, nên `MODEL_VERSION` đã tăng.
   */
  overdueTickets: 10,
} as const;

/** Tổng trọng số, dùng để kiểm cấu hình và để chia lại khi thiếu dữ liệu. */
export const TOTAL_WEIGHT = Object.values(TRUST_WEIGHTS).reduce(
  (sum, weight) => sum + weight,
  0,
);

/** Thời gian trả lời (giờ) mà từ đó coi là chậm nhất (điểm 0). */
export const RESPONSE_SPEED_CAP_HOURS = 48;

export interface TrustInput {
  reviewCount: number;
  verifiedReviewCount: number;
  avgRating: number;
  /** Trung vị giờ trả lời chat; `null` = chưa có dữ liệu hội thoại. */
  medianResponseHours: number | null;
  hiddenRoomCount: number;
  /** Số tin đang hoạt động, để quy tỷ lệ tin bị ẩn. */
  totalRoomCount: number;
  upheldDisputeCount: number;
  /** Phiếu sửa chữa đang quá hạn phản hồi (`BR-LEASE-012`). */
  overdueTicketCount: number;
  /** Tổng số phiếu đã mở, để quy ra tỷ lệ quá hạn. */
  totalTicketCount: number;
}

/** Một thành phần điểm, kèm lý do đọc được bằng tiếng Việt. */
export interface TrustComponent {
  key: keyof typeof TRUST_WEIGHTS;
  label: string;
  /** Điểm thành phần 0…1 (đã chuẩn hoá). */
  ratio: number;
  /** Trọng số gốc (chưa chia lại). */
  weight: number;
  /** Số điểm đóng góp vào điểm cuối. */
  contribution: number;
}

export interface TrustResult {
  score: number;
  components: TrustComponent[];
  sampleSize: number;
  /** `true` khi dưới `MIN_SAMPLE` — nơi hiển thị không được hiện `score`. */
  insufficientData: boolean;
}

/** Chặn 0…1 cho một tỷ lệ. */
function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Điểm uy tín 0…100 kèm **lý do từng thành phần**.
 *
 * Đây là hàm thuần: cùng đầu vào cho cùng đầu ra, không đọc DB, không đọc giờ
 * hệ thống — nhờ vậy test được và chạy lại cho ra cùng kết quả.
 */
export function computeTrustScore(input: TrustInput): TrustResult {
  const sampleSize = input.reviewCount;
  const insufficientData = sampleSize < MIN_SAMPLE;

  // --- Từng thành phần, mỗi cái 0…1 ---
  const verifiedRatio =
    input.reviewCount > 0
      ? clamp01(input.verifiedReviewCount / input.reviewCount)
      : 0;

  // Thang 1–5 quy về 0–1; dưới 1 là 0, trên 5 là 1
  const avgRatingRatio = clamp01((input.avgRating - 1) / 4);

  // Không có dữ liệu hội thoại → `null`, sẽ bị loại khỏi phép chia
  const responseSpeedRatio =
    input.medianResponseHours === null
      ? null
      : clamp01(1 - input.medianResponseHours / RESPONSE_SPEED_CAP_HOURS);

  const totalRooms = Math.max(input.totalRoomCount, input.hiddenRoomCount);
  const fraudRatio =
    totalRooms > 0 ? clamp01(1 - input.hiddenRoomCount / totalRooms) : 1;

  // Khiếu nại: 3 cái đã kết luận có lỗi là hết điểm thành phần này
  const disputeRatio = clamp01(1 - input.upheldDisputeCount / 3);

  /**
   * `BR-LEASE-012`: phiếu sửa chữa quá hạn.
   *
   * Trả `null` khi **chưa có phiếu nào** — giống `responseSpeedRatio`: chủ phòng
   * mới chưa từng nhận phiếu không bị trừ điểm vì thiếu dữ liệu. Một khiếu nại
   * về "không chịu sửa" mà không có phiếu nào là chuyện khác, và nó được xử lý ở
   * `upheldDisputes`.
   *
   * Quá 1/2 số phiếu bị quá hạn là hết điểm thành phần: thỉnh thoảng trễ một
   * phiếu là chuyện thường, để quá nửa số phiếu trễ thì không phải trục trặc.
   */
  const ticketRatio =
    input.totalTicketCount > 0
      ? clamp01(1 - (input.overdueTicketCount / input.totalTicketCount) * 2)
      : null;

  const parts: {
    key: keyof typeof TRUST_WEIGHTS;
    label: string;
    ratio: number | null;
  }[] = [
    {
      key: 'verifiedRatio',
      label: 'Tỷ lệ đánh giá đã xác thực đã thuê',
      ratio: verifiedRatio,
    },
    {
      key: 'avgRating',
      label: 'Điểm đánh giá trung bình',
      ratio: avgRatingRatio,
    },
    {
      key: 'responseSpeed',
      label: 'Tốc độ trả lời tin nhắn',
      ratio: responseSpeedRatio,
    },
    { key: 'fraudPenalty', label: 'Tin bị ẩn vì gian lận', ratio: fraudRatio },
    {
      key: 'upheldDisputes',
      label: 'Khiếu nại đã kết luận chủ phòng có lỗi',
      ratio: disputeRatio,
    },
    {
      key: 'overdueTickets',
      label: 'Phiếu sửa chữa quá hạn phản hồi',
      ratio: ticketRatio,
    },
  ];

  // Thiếu dữ liệu thì bỏ thành phần đó và chia lại trọng số cho phần còn lại
  const usable = parts.filter((part) => part.ratio !== null);
  const usableWeight = usable.reduce(
    (sum, part) => sum + TRUST_WEIGHTS[part.key],
    0,
  );

  const components: TrustComponent[] = usable.map((part) => {
    const ratio = part.ratio as number;
    const weight = TRUST_WEIGHTS[part.key];
    // Chia lại: weight / usableWeight × 100 để tổng vẫn ra thang 100
    const scaledWeight = usableWeight > 0 ? (weight / usableWeight) * 100 : 0;
    return {
      key: part.key,
      label: part.label,
      ratio: Math.round(ratio * 1000) / 1000,
      weight,
      contribution: Math.round(ratio * scaledWeight * 10) / 10,
    };
  });

  const rawScore = components.reduce(
    (sum, component) => sum + component.contribution,
    0,
  );

  return {
    score: Math.round(clamp01(rawScore / 100) * 100),
    components,
    sampleSize,
    insufficientData,
  };
}

/**
 * Điểm có đáng hiển thị không (`BR-TRUST-006`).
 *
 * Dưới ngưỡng mẫu thì **không hiện điểm** — hiện một con số từ 2 mẫu là nói dối
 * người xem về độ chắc chắn.
 */
export function shouldShowScore(result: TrustResult): boolean {
  return !result.insufficientData;
}
