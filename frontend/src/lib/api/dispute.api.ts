// API khiếu nại (FR-TRUST-001) — người dùng mở, admin xử lý
import api from '../axios';

export type DisputeStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type DisputeCategory =
	| 'DEPOSIT_NOT_RETURNED'
	| 'ROOM_NOT_AS_DESCRIBED'
	| 'LANDLORD_UNREACHABLE'
	| 'UNFAIR_DEDUCTION'
	| 'SAFETY_OR_SECURITY'
	| 'OTHER';

export interface DisputeParty {
	id: string;
	fullName: string;
	email: string;
}

export interface DisputeEvent {
	id: string;
	actorId: string;
	fromStatus: DisputeStatus | null;
	toStatus: DisputeStatus;
	note?: string | null;
	createdAt: string;
}

export interface Dispute {
	id: string;
	category: DisputeCategory;
	status: DisputeStatus;
	description: string;
	evidenceUrls: string[];
	/** Hạn xử lý do backend đặt (`BR-TRUST-007`: mở + 48 giờ). */
	dueAt: string;
	/** Cờ quá hạn do backend tính — web không tự so giờ. */
	overdue?: boolean;
	overdueHours?: number;
	resolution?: string | null;
	basis?: string[] | null;
	room?: { id: string; title: string } | null;
	openedBy?: DisputeParty | null;
	against?: DisputeParty | null;
	events?: DisputeEvent[];
	createdAt: string;
}

/** Danh sách khiếu nại của CHÍNH tôi (mở hoặc bị khiếu nại) — `FR-TRUST-001`. */
export const getMyDisputes = async (): Promise<Dispute[]> => {
	const res = await api.get<Dispute[]>('/disputes/mine');
	return res.data;
};

/**
 * Mở khiếu nại mới (`BR-TRUST-008`: mô tả ≥ 30 ký tự, phải có căn cứ).
 *
 * `evidenceUrls` là link ảnh/tài liệu — chứng từ quyết định kết luận, nên
 * backend bắt buộc có (`BR-TRUST-008`), không phải tuỳ chọn.
 */
export const openDispute = async (input: {
	category: DisputeCategory;
	description: string;
	evidenceUrls: string[];
	roomId?: string;
	againstUserId?: string;
}): Promise<Dispute> => {
	const res = await api.post<Dispute>('/disputes', input);
	return res.data;
};

/** Mô tả tối thiểu — khớp `MinLength(30)` của backend. */
export const MIN_DISPUTE_DESCRIPTION = 30;

/** Kết quả có phân trang của hàng chờ admin. */
export interface PaginatedDisputes {
	data: Dispute[];
	meta: { total: number; page: number; limit: number; totalPages: number };
}

/**
 * Hàng chờ khiếu nại của admin (`GET /admin/disputes`).
 *
 * Phân trang ở backend: bảng khiếu nại không tự xoá (`BR-TRUST-009`) nên nó chỉ
 * phình ra, và tải cả bảng mỗi lần mở trang là không chấp nhận được.
 */
export const getAdminDisputes = async (filter?: {
	status?: DisputeStatus;
	onlyOverdue?: boolean;
	page?: number;
	limit?: number;
}): Promise<PaginatedDisputes> => {
	const res = await api.get<PaginatedDisputes>('/admin/disputes', {
		params: {
			...(filter?.status ? { status: filter.status } : {}),
			...(filter?.onlyOverdue ? { onlyOverdue: true } : {}),
			...(filter?.page ? { page: filter.page } : {}),
			...(filter?.limit ? { limit: filter.limit } : {}),
		},
	});
	return res.data;
};

export const startDisputeReview = async (id: string): Promise<Dispute> => {
	const res = await api.put<Dispute>(`/admin/disputes/${id}/review`);
	return res.data;
};

/**
 * Đóng khiếu nại (`BR-TRUST-008`): backend từ chối nếu lý do dưới 20 ký tự hoặc
 * thiếu căn cứ — web chỉ gửi, không tự kiểm lại.
 */
export const resolveDispute = async (
	id: string,
	input: { outcome: 'RESOLVED' | 'DISMISSED'; resolution: string; basis: string[] }
): Promise<Dispute> => {
	const res = await api.put<Dispute>(`/admin/disputes/${id}/resolve`, input);
	return res.data;
};
