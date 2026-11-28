/**
 * Năng lực phía web (`WEB-007`, theo `ADR-011` / `LC-001`).
 *
 * Thay các nhánh `user.role === 'LANDLORD'` rải khắp component bằng `can()`.
 * Tập năng lực ở đây suy từ `role` — cùng quy ước với backend
 * (`backend/src/auth/capabilities.ts`); khi backend trả `capabilities` thật thì
 * hàm này dùng luôn trường đó.
 *
 * Web **không** dùng hàm này để thay quyết định của backend: nó chỉ ẩn/hiện
 * nút. Backend vẫn là nơi từ chối thật.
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

export type Capability =
	(typeof CAPABILITIES)[keyof typeof CAPABILITIES];

export type RoleName = 'ADMIN' | 'LANDLORD' | 'RENTER';

/** Người dùng tối thiểu để kiểm quyền (khớp `frontend/src/types`). */
export interface CapabilitySubject {
	role?: RoleName | string | null;
	capabilities?: string[] | null;
}

const RENTER_CAPABILITIES: Capability[] = [
	CAPABILITIES.ROOM_REPORT,
	CAPABILITIES.REVIEW_CREATE,
];

const LANDLORD_CAPABILITIES: Capability[] = [
	...RENTER_CAPABILITIES,
	CAPABILITIES.ROOM_CREATE,
	CAPABILITIES.ROOM_UPDATE_OWN,
	CAPABILITIES.ROOM_DELETE_OWN,
	CAPABILITIES.ROOM_CHANGE_OWN_STATUS,
];

const ADMIN_CAPABILITIES: Capability[] = [
	...LANDLORD_CAPABILITIES,
	CAPABILITIES.ROOM_DELETE_ANY,
	CAPABILITIES.ROOM_MODERATE,
	CAPABILITIES.REVIEW_MODERATE,
	CAPABILITIES.USER_BAN,
	CAPABILITIES.USER_VERIFY,
	CAPABILITIES.REPORT_READ,
	CAPABILITIES.REPORT_RESOLVE,
	CAPABILITIES.STATS_READ,
];

const ROLE_CAPABILITIES: Record<RoleName, Capability[]> = {
	RENTER: RENTER_CAPABILITIES,
	LANDLORD: LANDLORD_CAPABILITIES,
	ADMIN: ADMIN_CAPABILITIES,
};

/** Tập năng lực của người dùng; `null`/chưa đăng nhập thì rỗng. */
export function capabilitiesOf(
	subject: CapabilitySubject | null | undefined,
): Capability[] {
	if (!subject) return [];
	if (subject.capabilities && subject.capabilities.length > 0) {
		return subject.capabilities as Capability[];
	}
	const role = (subject.role ?? 'RENTER') as RoleName;
	return ROLE_CAPABILITIES[role] ?? RENTER_CAPABILITIES;
}

/** Người dùng có năng lực này không. Dùng cho ẩn/hiện nút ở giao diện. */
export function can(
	subject: CapabilitySubject | null | undefined,
	capability: Capability,
): boolean {
	return capabilitiesOf(subject).includes(capability);
}

/** Có ít nhất một trong các năng lực được hỏi. */
export function canAny(
	subject: CapabilitySubject | null | undefined,
	capabilities: Capability[],
): boolean {
	const owned = capabilitiesOf(subject);
	return capabilities.some((capability) => owned.includes(capability));
}
