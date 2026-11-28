import { Role } from '@prisma/client';

/**
 * Năng lực (capability) thay cho việc rẽ nhánh theo `Role` (`ADR-011`,
 * `LC-001`, việc `ENG-009`).
 *
 * `Role` vẫn là nhãn hiển thị và là **nguồn cấp năng lực mặc định** cho tới khi
 * `User.capabilities` có cột trong CSDL; nhờ vậy lớp kiểm quyền đã chuyển sang
 * năng lực mà không phải chờ migration.
 *
 * Quy ước đặt tên: `<tài-nguyên>.<hành-động>`.
 */
export const CAPABILITIES = {
  ROOM_CREATE: 'room.create',
  ROOM_UPDATE_OWN: 'room.update_own',
  ROOM_DELETE_OWN: 'room.delete_own',
  ROOM_DELETE_ANY: 'room.delete_any',
  ROOM_REPORT: 'room.report',
  ROOM_CHANGE_OWN_STATUS: 'room.change_own_status',
  ROOM_MODERATE: 'room.moderate',
  REVIEW_CREATE: 'review.create',
  REVIEW_MODERATE: 'review.moderate',
  USER_BAN: 'user.ban',
  USER_VERIFY: 'user.verify',
  REPORT_READ: 'report.read',
  REPORT_RESOLVE: 'report.resolve',
  STATS_READ: 'stats.read',
} as const;

export type Capability = (typeof CAPABILITIES)[keyof typeof CAPABILITIES];

/** Năng lực mặc định của người thuê. */
const RENTER_CAPABILITIES: Capability[] = [
  CAPABILITIES.ROOM_REPORT,
  CAPABILITIES.REVIEW_CREATE,
];

/** Chủ phòng có thêm quyền trên tin của mình. */
const LANDLORD_CAPABILITIES: Capability[] = [
  ...RENTER_CAPABILITIES,
  CAPABILITIES.ROOM_CREATE,
  CAPABILITIES.ROOM_UPDATE_OWN,
  CAPABILITIES.ROOM_DELETE_OWN,
  CAPABILITIES.ROOM_CHANGE_OWN_STATUS,
];

/**
 * Quản trị có năng lực kiểm duyệt, **không** kế thừa nguyên bộ của chủ phòng.
 *
 * Lý do: `BR-ROOM-009` cấm quản trị báo cáo tin (họ xử lý báo cáo, không tạo
 * báo cáo). Nếu `ADMIN` kế thừa `RENTER_CAPABILITIES` thì có luôn
 * `room.report` và luật đó bị vô hiệu.
 */
const ADMIN_CAPABILITIES: Capability[] = [
  CAPABILITIES.ROOM_DELETE_ANY,
  CAPABILITIES.ROOM_MODERATE,
  CAPABILITIES.REVIEW_MODERATE,
  CAPABILITIES.USER_BAN,
  CAPABILITIES.USER_VERIFY,
  CAPABILITIES.REPORT_READ,
  CAPABILITIES.REPORT_RESOLVE,
  CAPABILITIES.STATS_READ,
];

const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  RENTER: RENTER_CAPABILITIES,
  LANDLORD: LANDLORD_CAPABILITIES,
  ADMIN: ADMIN_CAPABILITIES,
};

/**
 * Tập năng lực của một người. Khi `User.capabilities` có cột, hàm này đọc cột
 * đó trước và chỉ rơi về `Role` khi cột rỗng.
 *
 * REQ: `ADR-011` (năng lực là nguồn, `Role` là nhãn)
 */
/** Người dùng tối thiểu để kiểm năng lực (khớp `JwtPayload`). */
export interface CapabilitySubject {
  role?: string | null;
  capabilities?: string[] | null;
}

/**
 * Tập năng lực của một người. Khi `User.capabilities` có cột, hàm này đọc cột
 * đó trước và chỉ rơi về `Role` khi cột rỗng.
 *
 * REQ: `ADR-011` (năng lực là nguồn, `Role` là nhãn)
 */
export function capabilitiesOf(user: CapabilitySubject): Capability[] {
  if (user.capabilities && user.capabilities.length > 0) {
    return user.capabilities as Capability[];
  }
  const role = (user.role ?? 'RENTER') as Role;
  return ROLE_CAPABILITIES[role] ?? RENTER_CAPABILITIES;
}

/** Người dùng có năng lực này không. */
export function can(user: CapabilitySubject, capability: Capability): boolean {
  return capabilitiesOf(user).includes(capability);
}

/** Có ít nhất một trong các năng lực được hỏi. */
export function canAny(
  user: CapabilitySubject,
  capabilities: Capability[],
): boolean {
  const owned = capabilitiesOf(user);
  return capabilities.some((capability) => owned.includes(capability));
}
