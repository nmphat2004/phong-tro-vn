import { REVIEW_WEIGHTS, clampScore, scoreToAction } from './fraud.config';
import type { FraudAction } from './fraud.config';

/**
 * Chấm gian lận cho **câu hỏi / câu trả lời** dưới đánh giá (`BR-REVIEW-013`).
 *
 * **Vì sao cần:** `FR-REVIEW-011` mới chỉ cho Q&A **qua kiểm duyệt** (lưu
 * `PENDING`, chờ admin duyệt). Nhưng kiểm duyệt là hàng chờ của người; nội dung
 * do tài khoản tạo hôm qua, viết một câu cụt, lặp lại trên 20 đánh giá vẫn vào
 * hàng duyệt như nội dung thật. `BR-REVIEW-013` nói Q&A phải **qua `fraud`** —
 * tức là phải được chấm điểm như đánh giá, không chỉ xếp hàng.
 *
 * **Vì sao không dùng lại `FakeReviewService.analyze`:** hàm đó nhận `rating`,
 * tra lịch sử đánh giá và IP của **một đánh giá** — Q&A không có số sao, và
 * không có bảng lịch sử riêng. Dùng lại sẽ phải bịa `rating` rồi chấm sai.
 *
 * **Vì sao chấm ở đây mà không lưu điểm:** `ReviewQuestion`/`ReviewAnswer` không
 * có cột điểm, và thêm cột là đổi schema ngoài phạm vi việc này. Điểm dùng ngay
 * để **quyết định**: đủ cao thì từ chối luôn (`REJECTED`), không đẩy vào hàng
 * duyệt — giống `text` của đánh giá bị `reject` thì không được lưu.
 */

/** Tín hiệu đã truy vấn sẵn, để hàm này là hàm thuần và test được. */
export interface QaFraudInput {
  /** Nội dung câu hỏi hoặc câu trả lời (đã qua kiểm số điện thoại/giá). */
  content: string;
  /** Số ngày kể từ lúc tạo tài khoản tới lúc gửi. */
  accountAgeDays: number;
  /** Người gửi tự hỏi/trả lời nội dung của chính mình (đánh giá của mình). */
  isSelfInteraction: boolean;
  /**
   * Số câu hỏi + câu trả lời người này đã gửi trong 24 giờ qua.
   *
   * Dùng để chặn dội nội dung: một người rải 30 câu hỏi trong một giờ không phải
   * người đang quan tâm phòng, mà là đang đẩy nội dung.
   */
  sentInLastDay: number;
}

export interface QaFraudResult {
  score: number;
  action: FraudAction;
  reasons: string[];
  details: Record<string, number>;
}

/** Từ khoá seeding/quảng cáo hay gặp trong Q&A. */
const SPAM_KEYWORDS = [
  'ib',
  'inbox',
  'zalo',
  'telegram',
  'liên hệ riêng',
  'giá rẻ hơn',
  'còn phòng không',
  'cho xin giá',
];

/** Từ 5 nội dung trở lên trong 24 giờ là dội. */
export const QA_BULK_HEAVY = 5;

/** Từ 3 đến 4 nội dung trong 24 giờ là tần suất cao. */
export const QA_BULK_LIGHT = 3;

/**
 * Chấm điểm một câu hỏi hoặc câu trả lời.
 *
 * Dùng **cùng trọng số và cùng ngưỡng** với đánh giá (`REVIEW_WEIGHTS`,
 * `fraudThresholds()`) — `BR-FRAUD-009` đòi một bảng cấu hình, không phải mỗi
 * luồng một bộ số.
 */
export function scoreQaContent(input: QaFraudInput): QaFraudResult {
  const details: Record<string, number> = {};
  const reasons: string[] = [];
  let score = 0;

  // Tài khoản quá mới: tài khoản tạo hôm nay đi hỏi khắp nơi là mẫu seeding
  if (input.accountAgeDays < 1) {
    details.newAccount = REVIEW_WEIGHTS.accountUnderDay;
    reasons.push('Tài khoản tạo trong vòng 24 giờ');
  } else if (input.accountAgeDays < 7) {
    details.newAccount = REVIEW_WEIGHTS.accountUnderWeek;
    reasons.push('Tài khoản tạo trong vòng 7 ngày');
  }
  score += details.newAccount ?? 0;

  // Tự hỏi / tự trả lời nội dung của chính mình
  if (input.isSelfInteraction) {
    details.selfInteraction = REVIEW_WEIGHTS.selfReview;
    reasons.push('Tự hỏi hoặc tự trả lời đánh giá của chính mình');
  }
  score += details.selfInteraction ?? 0;

  // Nội dung ngắn: dùng cùng mốc với đánh giá
  const trimmed = input.content.trim();
  if (trimmed.length === 0) {
    details.shortContent = REVIEW_WEIGHTS.emptyComment;
    reasons.push('Nội dung rỗng');
  } else if (trimmed.length < 15) {
    details.shortContent = REVIEW_WEIGHTS.shortComment;
    reasons.push('Nội dung dưới 15 ký tự');
  }
  score += details.shortContent ?? 0;

  // Từ khoá kéo người sang kênh riêng — `BR-REVIEW-012` chặn số điện thoại và
  // giá, nhưng "ib", "zalo", "liên hệ riêng" thì lọt qua biểu thức số.
  const lower = trimmed.toLowerCase();
  const hitKeyword = SPAM_KEYWORDS.find((keyword) => lower.includes(keyword));
  if (hitKeyword) {
    details.spamKeyword = REVIEW_WEIGHTS.spamKeyword;
    reasons.push(`Nội dung chứa từ khoá kéo sang kênh riêng ("${hitKeyword}")`);
  }
  score += details.spamKeyword ?? 0;

  // Dội nội dung
  if (input.sentInLastDay >= QA_BULK_HEAVY) {
    details.bulk = REVIEW_WEIGHTS.speedHeavy;
    reasons.push(`${input.sentInLastDay} nội dung trong 24 giờ`);
  } else if (input.sentInLastDay >= QA_BULK_LIGHT) {
    details.bulk = REVIEW_WEIGHTS.speedLight;
    reasons.push(`${input.sentInLastDay} nội dung trong 24 giờ`);
  }
  score += details.bulk ?? 0;

  const clamped = clampScore(score);
  return { score: clamped, action: scoreToAction(clamped), reasons, details };
}

/**
 * Ngưỡng để **từ chối luôn** thay vì đẩy vào hàng duyệt.
 *
 * Trả `true` khi điểm đủ cao để coi là chắc chắn rác. `BR-FRAUD-002`: mức
 * `reject` nghĩa là nội dung không được sống trên hệ thống — với Q&A, đẩy nó
 * vào hàng duyệt là để admin phải bấm "từ chối" hàng trăm lần một cách vô ích.
 */
export function shouldRejectQa(result: QaFraudResult): boolean {
  return result.action === 'reject';
}
