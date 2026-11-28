import { RoomStatus } from '@prisma/client';

/**
 * Bảng chuyển trạng thái cho **chủ phòng** (`BR-ROOM-005`, việc `ENG-010`).
 *
 * Chủ chỉ được:
 * - `AVAILABLE ↔ HIDDEN` (tự ẩn/hiện tin của mình)
 * - `AVAILABLE → RENTED` (đánh dấu đã cho thuê)
 *
 * Không được: `RENTED → AVAILABLE` (cần admin, tránh che dấu tin đã cho thuê),
 * và không được đặt `PENDING` (chỉ máy chấm gian lận hoặc admin đặt).
 */
const OWNER_ALLOWED_TRANSITIONS: Record<RoomStatus, RoomStatus[]> = {
  AVAILABLE: ['HIDDEN', 'RENTED'],
  HIDDEN: ['AVAILABLE'],
  RENTED: [],
  PENDING: [],
};

/**
 * Kiểm chủ phòng có được đổi `from` → `to` không.
 *
 * REQ: BR-ROOM-005 (bảng chuyển trạng thái), BR-ROOM-004 (chủ không tự đặt
 * `PENDING`)
 */
export function canOwnerChangeStatus(
  from: RoomStatus,
  to: RoomStatus,
): boolean {
  return OWNER_ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}
