/**
 * Trạng thái báo cáo và loại thông báo dùng chung giữa backend và frontend
 * (`API-002`, `ENG-008`).
 *
 * Giá trị chuỗi phải khớp enum trong `backend/prisma/schema.prisma`:
 * `ReportStatus { pending resolved dismissed }`,
 * `NotificationType { NEW_MESSAGE SAVED_ROOM NEW_REVIEW REVIEW_FLAGGED_FRAUD
 * ROOM_FLAGGED_FRAUD ROOM_HIDDEN_FRAUD ROOM_PENDING_FRAUD ROOM_APPROVED_FRAUD }`.
 * Đổi một bên thì sửa cả hai trong cùng commit.
 */

export const REPORT_STATUSES = ['pending', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Nhãn tiếng Việt của trạng thái báo cáo. */
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  pending: 'Đang chờ',
  resolved: 'Đã duyệt',
  dismissed: 'Bỏ qua',
};

export const NOTIFICATION_TYPES = [
  'NEW_MESSAGE',
  'SAVED_ROOM',
  'NEW_REVIEW',
  'REVIEW_FLAGGED_FRAUD',
  'ROOM_FLAGGED_FRAUD',
  'ROOM_HIDDEN_FRAUD',
  'ROOM_PENDING_FRAUD',
  'ROOM_APPROVED_FRAUD',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Thông báo tin nhắn được đếm riêng, không tính vào "thông báo chưa đọc" (`BR-CHAT-007`). */
export const CHAT_NOTIFICATION_TYPE: NotificationType = 'NEW_MESSAGE';

export function isReportStatus(value: unknown): value is ReportStatus {
  return (
    typeof value === 'string' &&
    (REPORT_STATUSES as readonly string[]).includes(value)
  );
}

export function isNotificationType(value: unknown): value is NotificationType {
  return (
    typeof value === 'string' &&
    (NOTIFICATION_TYPES as readonly string[]).includes(value)
  );
}
