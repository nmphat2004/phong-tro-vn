/**
 * Trọng số và ngưỡng chấm gian lận, một chỗ duy nhất cho cả tin đăng và đánh
 * giá (ENG-017). Trước đây mỗi service viết số cứng nên hai bên lệch nhau và
 * không ai đối chiếu được với `BR-FRAUD-009`.
 *
 * Mọi giá trị là **điểm phạt**; tổng bị chặn ở `MAX_SCORE`.
 * REQ: BR-FRAUD-009 (trọng số và ngưỡng tập trung, có kiểu)
 */

/** Ngưỡng quyết định hành động, dùng chung cho cả tin đăng lẫn đánh giá. */
export interface FraudThresholds {
  /** Từ mức này trở lên: ẩn ngay (`reject`). */
  reject: number;
  /** Từ mức này đến dưới `reject`: gắn cờ chờ duyệt (`flag`). */
  flag: number;
  /** Điểm tối đa sau khi cộng dồn. */
  max: number;
}

/**
 * Đọc một ngưỡng từ biến môi trường, có giá trị mặc định.
 *
 * `ENG-017`: chỉnh ngưỡng khi đang chạy (ví dụ đang bị báo oan hàng loạt) mà
 * không phải build lại. Biến sai/ngoài dải thì **dùng mặc định**, không ném
 * lỗi — cấu hình hỏng không được làm sập việc chấm gian lận.
 */
function envScore(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

/**
 * Ngưỡng đang dùng. Đọc lại mỗi lần gọi để đổi biến môi trường có hiệu lực mà
 * không cần khởi động lại (đọc `process.env` rất rẻ).
 *
 * `FRAUD_REJECT_SCORE` (mặc định 80), `FRAUD_FLAG_SCORE` (mặc định 60).
 * `flag` bị kẹp nhỏ hơn `reject` để không có vùng chồng lấn.
 *
 * Dải cho phép tới 101 để đặt được "không bao giờ chặn" (điểm tối đa là 100) —
 * dùng khi cần tắt máy chấm trong môi trường test hoặc khi đang điều tra báo oan.
 */
export function fraudThresholds(): FraudThresholds {
  const reject = envScore('FRAUD_REJECT_SCORE', 80, 1, 101);
  const flag = Math.min(envScore('FRAUD_FLAG_SCORE', 60, 0, 101), reject);
  return { reject, flag, max: 100 };
}

/** Ngưỡng mặc định (giữ tên cũ cho chỗ chỉ cần hằng số). */
export const FRAUD_THRESHOLDS: FraudThresholds = {
  reject: 80,
  flag: 60,
  max: 100,
};

/** Trọng số từng luật cho **tin đăng** (`fake-listing.service.ts`). */
export const LISTING_WEIGHTS = {
  /** Tài khoản chủ trọ tạo dưới 24 giờ. */
  newAccountUnderDay: 25,
  /** Tài khoản chủ trọ tạo dưới 7 ngày. */
  newAccountUnderWeek: 15,
  /** Giá thấp hơn trung bình khu vực trên 50%. */
  priceAnomalyTooCheap: 25,
  /** Giá cao hơn trung bình khu vực trên 100%. */
  priceAnomalyTooExpensive: 10,
  /** Mô tả trống hoặc dưới 50 ký tự. */
  shortDescription: 10,
  /** Không có ảnh nào. */
  noImages: 15,
  /** Chỉ có đúng 1 ảnh. */
  oneImage: 15,
  /** Chỉ có đúng 2 ảnh. */
  twoImages: 8,
  /** Thiếu toạ độ bản đồ. */
  missingCoords: 5,
  /** Tiêu đề chứa từ khoá giật gân. */
  spamTitle: 15,
  /** Đăng trên 10 tin trong 7 ngày. */
  bulkPostingHeavy: 15,
  /** Đăng trên 5 tin trong 7 ngày. */
  bulkPostingLight: 8,
  /** Trùng ảnh với phòng của chủ khác. */
  duplicateOtherOwner: 60,
  /** Trùng từ 3 ảnh trở lên với chính tin khác của mình. */
  duplicateSelfMany: 20,
  /** Trùng dưới 3 ảnh với chính tin khác của mình. */
  duplicateSelfFew: 15,
} as const;

/** Trọng số từng luật cho **đánh giá** (`fake-review.service.ts`). */
export const REVIEW_WEIGHTS = {
  /** Tài khoản người đánh giá tạo dưới 24 giờ. */
  accountUnderDay: 30,
  /** Tài khoản người đánh giá tạo dưới 7 ngày. */
  accountUnderWeek: 15,
  /** Đánh giá trong vòng 1 giờ đầu sau khi tạo tài khoản. */
  reviewWithinHour: 25,
  /** Đánh giá trong vòng 6 giờ đầu sau khi tạo tài khoản. */
  reviewWithinSixHours: 10,
  /** Từ 5 đánh giá trở lên trong 24 giờ. */
  speedHeavy: 20,
  /** Từ 3 đến 4 đánh giá trong 24 giờ. */
  speedLight: 10,
  /** Toàn bộ đánh giá của tài khoản đều 5 sao. */
  allFiveStar: 15,
  /** Không có nội dung nhận xét. */
  emptyComment: 15,
  /** Nội dung dưới 15 ký tự. */
  shortComment: 10,
  /** Nội dung chứa từ khoá seeding ở đánh giá 5 sao. */
  spamKeyword: 15,
  /** Chủ trọ tự đánh giá phòng mình. */
  selfReview: 50,
  /** Từ 3 tài khoản khác trở lên dùng chung IP. */
  ipSharingHeavy: 35,
  /** Đúng 2 tài khoản khác dùng chung IP. */
  ipSharingLight: 15,
} as const;

export type FraudAction = 'approve' | 'flag' | 'reject';

/**
 * Chặn tổng điểm ở `max` rồi quy ra hành động.
 *
 * `ENG-017`: ngưỡng đọc từ `fraudThresholds()` nên đổi biến môi trường là có
 * hiệu lực ngay, không cần deploy lại.
 *
 * REQ: BR-FRAUD-001 (điểm ≥ `flag` → `PENDING`, ≥ `reject` → `HIDDEN`)
 */
export function scoreToAction(score: number): FraudAction {
  const thresholds = fraudThresholds();
  if (score >= thresholds.reject) return 'reject';
  if (score >= thresholds.flag) return 'flag';
  return 'approve';
}

/** Điểm đã chặn trần, dùng trước khi cộng dồn tiếp. */
export function clampScore(score: number): number {
  return Math.min(fraudThresholds().max, score);
}
