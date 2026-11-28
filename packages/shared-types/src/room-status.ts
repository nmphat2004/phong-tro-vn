/**
 * Vai trò và trạng thái phòng — kiểu dùng chung giữa backend và frontend
 * (`ENG-008`, `ADR-001`, `ADR-006`).
 *
 * Giá trị chuỗi phải khớp enum trong `backend/prisma/schema.prisma`:
 * `Role { ADMIN LANDLORD RENTER }`, `RoomStatus { AVAILABLE RENTED HIDDEN PENDING }`.
 * Đổi một bên thì sửa cả hai trong cùng commit.
 */

export const ROLES = ['ADMIN', 'LANDLORD', 'RENTER'] as const;
export type Role = (typeof ROLES)[number];

export const ROOM_STATUSES = [
  'AVAILABLE',
  'RENTED',
  'HIDDEN',
  'PENDING',
] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** Trạng thái mà máy chấm gian lận có thể đặt (`ADR-012`). */
export const FRAUD_ROOM_STATUSES: readonly RoomStatus[] = [
  'AVAILABLE',
  'PENDING',
  'HIDDEN',
];

/** Nhãn tiếng Việt của trạng thái phòng để hiển thị. */
export const ROOM_STATUS_LABELS: Record<RoomStatus, string> = {
  AVAILABLE: 'Đang hiển thị',
  RENTED: 'Đã cho thuê',
  HIDDEN: 'Đang ẩn',
  PENDING: 'Chờ duyệt',
};

/** Nhãn tiếng Việt của vai trò. */
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Quản trị',
  LANDLORD: 'Chủ trọ',
  RENTER: 'Người thuê',
};

/** Kiểu kiểm tra giá trị có nằm trong dải đã đóng không. */
export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function isRoomStatus(value: unknown): value is RoomStatus {
  return (
    typeof value === 'string' &&
    (ROOM_STATUSES as readonly string[]).includes(value)
  );
}
