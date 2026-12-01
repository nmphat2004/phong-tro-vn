/* eslint-disable @typescript-eslint/no-explicit-any */
import { Amenity, PaginatedResponse, Room } from '@/types';
import api from '../axios';

export interface SearchRoomParams {
	keyword?: string;
	/** Chuỗi thập phân, ví dụ `"500000.00"` (BR-MONEY-002, ENG-004). */
	minPrice?: string;
	maxPrice?: string;
	minArea?: number;
	maxArea?: number;
	minRating?: number;
	selectedDistrict?: string;
	amenities?: string;
	roomType?: string;
	page?: number;
	limit?: number;
	sortBy?: string;
	/** REQ: FR-SEARCH-002 — `osmId` trường, lấy từ `GET /analytics/schools`. */
	nearSchoolId?: string;
	/** Bán kính quanh trường (km); backend mặc định 3, tối đa 20. */
	schoolRadiusKm?: number;
	/** REQ: FR-SEARCH-001 — toạ độ nơi làm, để backend tính phút đi đường. */
	workplaceLat?: number;
	workplaceLng?: number;
	/** Số phút tối đa; chỉ có tác dụng khi gửi kèm toạ độ nơi làm. */
	maxCommute?: number;
}

export const getRooms = async (params: SearchRoomParams) => {
	const res = await api.get<PaginatedResponse<Room>>('/rooms', { params });
	return res.data;
};

export const getAmenities = async () => {
	const res = await api.get<Amenity[]>('/rooms/amenities');
	return res.data;
};

/** Huy hiệu giá hợp lý của một tin (`FR-PRICE-004`). */
export interface PriceBadge {
	/** Endpoint lẻ không trả `roomId` phẳng; endpoint batch thì có. */
	roomId?: string;
	/** `low` / `fair` / `high` / `very_high`; `null` = chưa đủ mẫu. */
	level: string | null;
	label: string | null;
	sampleSize: number;
	estimatedPrice: string | null;
	minPrice: string | null;
	maxPrice: string | null;
	computedAt: string | null;
	modelVersion: string | null;
	/** `BR-PRICE-009`: câu miễn trừ bắt buộc đi kèm con số. */
	disclaimer: string;
	/** `BR-PRICE-010`: lý do ẩn huy hiệu khi dưới 5 mẫu. */
	hiddenReason: string | null;
}

/**
 * Huy hiệu giá hợp lý cho **nhiều tin** trong một lượt (`FR-PRICE-004`,
 * `ENG-026`).
 *
 * Trang danh sách hiện 12 tin; gọi endpoint lẻ 12 lần là 12 request cho một màn.
 * Backend chặn tối đa 50 id mỗi lượt.
 */
export const getPriceBadges = async (
	roomIds: string[]
): Promise<(PriceBadge & { roomId: string })[]> => {
	if (roomIds.length === 0) return [];
	const res = await api.get<(PriceBadge & { roomId: string })[]>(
		'/rooms/price-badges',
		{ params: { ids: roomIds.join(',') } }
	);
	return res.data;
};

/**
 * Đổi địa chỉ / link Google Maps thành toạ độ (`GET /analytics/geocode`).
 *
 * Dùng cho bộ lọc "thời gian đi làm" trên `/rooms` (`FR-SEARCH-001`): người dùng
 * dán link nơi làm, web cần toạ độ để backend tính phút đi đường.
 *
 * Trả `null` khi không định vị được — chỗ gọi tự báo cho người dùng, KHÔNG tự
 * đoán toạ độ.
 */
export const geocodeAddress = async (
	address: string
): Promise<{ lat: number; lng: number } | null> => {
	const res = await api.get<{ lat: number; lng: number } | null>(
		'/analytics/geocode',
		{ params: { address } }
	);
	if (!res.data || !Number.isFinite(res.data.lat)) return null;
	return res.data;
};

export const getRoomById = async (id: string) => {
	const res = await api.get<Room>(`/rooms/${id}`);
	return res.data;
};

/** Hạn mức đăng tin theo mức xác minh (`FR-ROOM-011`, `BR-ROOM-012`). */
export interface RoomQuota {
	used: number;
	limit: number;
	remaining: number;
	isVerified: boolean;
	verificationLevel: 'VERIFIED' | 'UNVERIFIED';
}

/** Chỉ chủ phòng. Backend trả `409` khi đăng vượt hạn mức. */
export const getRoomQuota = async (): Promise<RoomQuota> => {
	const res = await api.get<RoomQuota>('/rooms/quota');
	return res.data;
};

export const createRoom = async (data: any) => {
	const res = await api.post<Room>('/rooms', data);
	return res.data;
};

/** Một trường AI đề xuất trong bản nháp (`FR-ROOM-012`). */
export interface RoomDraftField {
	field: 'title' | 'description' | 'type' | 'area' | 'amenities';
	label: string;
	value: string | number | string[];
	/** `BR-ROOM-013`: luôn `true` — đây là gợi ý của máy, chưa phải sự thật. */
	suggested: true;
	/** `BR-ROOM-013`: luôn `true` — chủ phòng sửa/xác nhận rồi mới đăng. */
	needsConfirmation: true;
}

/** Trường hệ thống **không** điền, kèm lý do (`BR-ROOM-014`). */
export interface RoomDraftWithheld {
	field: 'price' | 'address' | 'deposit';
	label: string;
	reason: string;
}

/** Bản nháp tin đăng từ ảnh — **không** phải tin đã tạo. */
export interface RoomDraft {
	fields: RoomDraftField[];
	withheld: RoomDraftWithheld[];
	/** `false` khi chưa cấu hình khoá AI hoặc mô hình không đọc được ảnh. */
	aiUsed: boolean;
	/** `BR-DATA-011`: câu nói ảnh được gửi ra ngoài — phải hiện nguyên văn. */
	notice: string;
}

/**
 * Nhờ máy soạn bản nháp từ ảnh (`FR-ROOM-012`).
 *
 * `BR-ROOM-013` / `ADR-012`: hàm này **không tạo tin** — BE trả bản nháp, chủ
 * phòng sửa rồi mới gọi `createRoom`.
 */
export const draftRoomFromImages = async (
	files: File[]
): Promise<RoomDraft> => {
	const form = new FormData();
	for (const file of files) form.append('files', file);

	const res = await api.post<RoomDraft>('/rooms/draft-from-images', form, {
		headers: { 'Content-Type': 'multipart/form-data' },
	});
	return res.data;
};

export const getMyRoom = async () => {
	const res = await api.get<Room[]>('/rooms/my-rooms');
	return res.data;
};

export const updateRoom = async (id: string, data: any) => {
	const res = await api.put<Room>(`/rooms/${id}`, data);
	return res.data;
};

/**
 * Chủ phòng đổi trạng thái tin của mình (`PUT /rooms/:id/status`).
 * Bảng chuyển hợp lệ do backend quyết (`BR-ROOM-005`, `ENG-010`).
 */
export const changeRoomStatus = async (
	id: string,
	status: 'AVAILABLE' | 'HIDDEN' | 'RENTED'
) => {
	const res = await api.put<Room>(`/rooms/${id}/status`, { status });
	return res.data;
};

export const deleteRoom = async (id: string) => {
	const res = await api.delete<{ message: string }>(`/rooms/${id}`);
	return res.data;
};

/** Một dòng chỉ số điện/nước chủ phòng đã ghi cho một tháng (`FR-LEASE-003`). */
export interface MeterReading {
	id: string;
	kind: 'ELECTRICITY' | 'WATER';
	period: string;
	previous: string;
	current: string;
	unitPrice: string;
	consumption: string;
	charge: string;
	/** Hợp đồng mà chỉ số này gắn vào, `null` nếu ghi rời. */
	leaseId?: string | null;
	note?: string | null;
	createdAt: string;
}

export interface MeterReadingInput {
	kind: 'ELECTRICITY' | 'WATER';
	period: string;
	previous: string;
	current: string;
	unitPrice: string;
	note?: string;
	/** Gắn chỉ số vào hợp đồng thuê (FR-LEASE-003) để người thuê xem được. */
	leaseId?: string;
}

export const getMeterReadings = async (
	roomId: string
): Promise<MeterReading[]> => {
	const res = await api.get<MeterReading[]>(`/rooms/${roomId}/meter-readings`);
	return res.data;
};

export const createMeterReading = async (
	roomId: string,
	input: MeterReadingInput
): Promise<MeterReading> => {
	const res = await api.post<MeterReading>(
		`/rooms/${roomId}/meter-readings`,
		input
	);
	return res.data;
};

/** Một khoản chi phí của tin (`FR-MONEY-001`). */
export interface CostLine {
	kind: string;
	label: string;
	amount: string;
	unit: string;
	unitLabel: string;
	fixed: boolean;
	oneTime: boolean;
	perLevel: { low: string; medium: string; high: string } | null;
	note?: string | null;
}

/** Bảng tổng chi phí tháng — luôn là **khoảng** (`BR-MONEY-007`). */
export interface CostBreakdown {
	total: { low: string; medium: string; high: string };
	fixedTotal: string;
	oneTimeTotal: string;
	lines: CostLine[];
	assumptions: {
		occupants: number;
		electricityPerPerson: { low: number; medium: number; high: number };
		waterPerPerson: { low: number; medium: number; high: number };
	};
	/** Câu giải thích giả định — bắt buộc hiện cùng con số. */
	explanation: string;
	/** Khoản tin CHƯA khai, để người xem biết còn thiếu gì. */
	missingKinds: string[];
	/** Quận tách từ địa chỉ tin (backend tách), cho dòng so mặt bằng. */
	district: string | null;
}

export const getCostBreakdown = async (
	roomId: string,
	occupants?: number
): Promise<CostBreakdown> => {
	const res = await api.get<CostBreakdown>(
		`/rooms/${roomId}/cost-breakdown`,
		{ params: occupants ? { occupants } : {} }
	);
	return res.data;
};

export const replaceCostItems = async (
	roomId: string,
	items: { kind: string; amount: string; unit: string; note?: string }[]
): Promise<CostLine[]> => {
	const res = await api.put<CostLine[]>(`/rooms/${roomId}/costs`, { items });
	return res.data;
};

/** Chuẩn đơn giá điện/nước của quận (`FR-MONEY-003`). */
export interface UtilityBenchmark {
	published: boolean;
	district: string;
	kind: 'ELECTRICITY' | 'WATER';
	kindLabel: string;
	unitLabel: string;
	hiddenReason: string | null;
	period: string | null;
	median: string | null;
	p25: string | null;
	p75: string | null;
	sampleSize: number;
	computedAt: string | null;
	position: 'BELOW' | 'WITHIN' | 'ABOVE' | null;
	explanation: string | null;
}

export const getUtilityBenchmark = async (
	district: string,
	kind: 'ELECTRICITY' | 'WATER',
	price?: string
): Promise<UtilityBenchmark> => {
	const res = await api.get<UtilityBenchmark>(
		'/analytics/utility-benchmark',
		{ params: { district, kind, ...(price ? { price } : {}) } }
	);
	return res.data;
};

/** Ước lượng thời gian đi làm (`FR-SEARCH-001`). */
export interface CommuteEstimate {
	straightKm: number;
	roadKm: number;
	minutes: number;
	isEstimate: true;
	note: string;
}

export const getCommute = async (
	fromLat: number,
	fromLng: number,
	toLat: number,
	toLng: number,
	hour?: number
): Promise<CommuteEstimate | null> => {
	const res = await api.get<CommuteEstimate | null>('/analytics/commute', {
		params: { fromLat, fromLng, toLat, toLng, ...(hour ? { hour } : {}) },
	});
	return res.data;
};

/** Trường học gần đây (`FR-SEARCH-002`). */
export interface NearbySchool {
	osmId: string;
	name: string;
	lat: number;
	lng: number;
	address: string | null;
	distanceKm: number;
	walkMinutes: number;
}

export const getNearbySchools = async (
	lat: number,
	lng: number,
	limit = 5
): Promise<{ schools: NearbySchool[]; source: string; fromCache: boolean }> => {
	const res = await api.get('/analytics/schools', {
		params: { lat, lng, limit },
	});
	return res.data;
};

/** Một dòng trong bảng so sánh (`FR-REC-009`). */
export interface CompareRow {
	roomId: string;
	title: string;
	price: string;
	deposit: string;
	area: number | null;
	floor: number | null;
	avgRating: number;
	reviewCount: number;
	monthlyCostMedium: string | null;
	commuteMinutes: number | null;
	amenities: string[];
	district: string | null;
}

export interface CompareResult {
	rooms: CompareRow[];
	/** Phòng không còn hiển thị — phải báo cho người dùng (BR-REC-005). */
	missingIds: string[];
	/** Phòng vượt quá 4 — cũng phải báo, không lặng lẽ cắt. */
	overflowIds: string[];
}

export const getComparison = async (
	ids: string[]
): Promise<CompareResult> => {
	const res = await api.get<CompareResult>('/rooms/compare', {
		params: { ids: ids.join(',') },
	});
	return res.data;
};

/** Bộ lọc tìm kiếm đã lưu (`FR-REC-008`). */
export interface SavedSearch {
	id: string;
	userId: string;
	name: string;
	filters: Record<string, unknown>;
	notifyEnabled: boolean;
	lastNotifiedAt: string | null;
	createdAt: string;
}

export const getSavedSearches = async (): Promise<SavedSearch[]> => {
	const res = await api.get<SavedSearch[]>('/saved-searches');
	return res.data;
};

export const createSavedSearch = async (input: {
	name: string;
	filters: Record<string, unknown>;
}): Promise<SavedSearch> => {
	const res = await api.post<SavedSearch>('/saved-searches', input);
	return res.data;
};

export const deleteSavedSearch = async (id: string): Promise<void> => {
	await api.delete(`/saved-searches/${id}`);
};

export const toggleSavedSearch = async (
	id: string,
	enabled: boolean
): Promise<SavedSearch> => {
	const res = await api.put<SavedSearch>(`/saved-searches/${id}/toggle`, {
		enabled,
	});
	return res.data;
};

/** Hồ sơ ở ghép của CHÍNH tôi (có dữ liệu nhạy cảm) — `FR-REC-007`. */
export interface MyRoommateProfile {
	id: string;
	gender: 'MALE' | 'FEMALE' | 'OTHER';
	schedule: 'EARLY_BIRD' | 'NIGHT_OWL' | 'FLEXIBLE';
	hasPets: boolean;
	smokes: boolean;
	budgetMin: string;
	budgetMax: string;
	districts: string[];
	visible: boolean;
}

/**
 * Gợi ý người ở ghép — **KHÔNG chứa dữ liệu nhạy cảm** của người khác
 * (`BR-DATA-010`).
 */
export interface RoommateSuggestion {
	userId: string;
	displayName: string;
	avatarUrl: string | null;
	matchScore: number;
	reasons: string[];
	sharedBudgetRange: { min: string; max: string } | null;
	sharedDistricts: string[];
	/**
	 * Đã ghép (cả hai cùng quan tâm) — `ENG-036`.
	 *
	 * Chỉ người đã ghép mới mở được chat (`BR-REC-001`), nên nút "Nhắn tin" phải
	 * dựa vào cờ này thay vì đoán.
	 */
	matched: boolean;
}

export const getMyRoommateProfile = async (): Promise<MyRoommateProfile | null> => {
	const res = await api.get<MyRoommateProfile | null>('/roommates/profile');
	return res.data;
};

export const upsertRoommateProfile = async (input: {
	gender: string;
	schedule: string;
	hasPets: boolean;
	smokes: boolean;
	budgetMin: string;
	budgetMax: string;
	districts: string[];
	visible?: boolean;
}): Promise<MyRoommateProfile> => {
	const res = await api.put<MyRoommateProfile>('/roommates/profile', input);
	return res.data;
};

export const getRoommateSuggestions = async (options?: {
	/** Chỉ gợi ý người cùng giới — lựa chọn an toàn của người dùng. */
	sameGenderOnly?: boolean;
}): Promise<RoommateSuggestion[]> => {
	const res = await api.get<RoommateSuggestion[]>('/roommates/suggestions', {
		params: options?.sameGenderOnly ? { sameGenderOnly: true } : {},
	});
	return res.data;
};

export const expressRoommateInterest = async (
	toUserId: string
): Promise<{ sent: boolean; matched: boolean }> => {
	const res = await api.post('/roommates/interest', { toUserId });
	return res.data;
};

/** Một người tôi đã chặn (`BR-REC-002`). */
export interface RoommateBlock {
	blockedId: string;
	fullName: string;
	avatarUrl: string | null;
	reason: string | null;
	createdAt: string;
}

export const getMyRoommateBlocks = async (): Promise<RoommateBlock[]> => {
	const res = await api.get<RoommateBlock[]>('/roommates/blocks');
	return res.data;
};

/**
 * Chặn một người (`BR-REC-002`).
 *
 * Chặn **có hướng** nhưng gợi ý ẩn **cả hai chiều** — backend gom cả "tôi chặn
 * họ" và "họ chặn tôi", vì gợi ý là nơi hai bên nhìn thấy nhau.
 */
export const blockRoommate = async (
	blockedId: string,
	reason?: string
): Promise<void> => {
	await api.post('/roommates/blocks', { blockedId, ...(reason ? { reason } : {}) });
};

export const unblockRoommate = async (blockedId: string): Promise<void> => {
	await api.delete(`/roommates/blocks/${blockedId}`);
};

/** Cuộc trò chuyện ở ghép (`ENG-036`). */
export interface RoommateConversation {
	id: string;
	otherUserId: string;
	createdAt: string;
	lastMessage: {
		content: string;
		sentAt: string;
		senderId: string;
	} | null;
}

export interface RoommateMessage {
	id: string;
	senderId: string;
	content: string;
	sentAt: string;
}

/**
 * Mở cuộc trò chuyện với người đã ghép (`ENG-036`).
 *
 * Idempotent ở backend: gọi lại trả cuộc đã có. Trước đây `expressInterest` trả
 * `matched: true` nhưng **không có cách nào** để hai người nói chuyện — bước
 * cuối của tính năng ghép ở ghép không tồn tại.
 */
export const openRoommateConversation = async (
	otherUserId: string
): Promise<{ id: string }> => {
	const res = await api.post<{ id: string }>('/roommates/conversations', {
		toUserId: otherUserId,
	});
	return res.data;
};

export const getRoommateConversations = async (): Promise<
	RoommateConversation[]
> => {
	const res = await api.get<RoommateConversation[]>('/roommates/conversations');
	return res.data;
};

export const getRoommateMessages = async (
	conversationId: string,
	cursor?: string
): Promise<{ data: RoommateMessage[]; nextCursor: string | null }> => {
	const res = await api.get<{
		data: RoommateMessage[];
		nextCursor: string | null;
	}>(`/roommates/conversations/${conversationId}/messages`, {
		params: cursor ? { cursor } : {},
	});
	return res.data;
};

export const sendRoommateMessage = async (
	conversationId: string,
	content: string
): Promise<RoommateMessage> => {
	const res = await api.post<RoommateMessage>(
		`/roommates/conversations/${conversationId}/messages`,		{ content }
	);
	return res.data;
};

/**
 * Đánh dấu đã đọc một cuộc ở ghép (`ENG-036`).
 *
 * Backend ghi mốc là **thời gian tin mới nhất**, không phải `now()` — nếu ghi
 * `now()` thì tin đến đúng lúc đang mở cũng bị coi là đã đọc dù người dùng chưa thấy.
 */
export const markRoommateConversationRead = async (
	conversationId: string
): Promise<{ readAt: string }> => {
	const res = await api.patch<{ readAt: string }>(
		`/roommates/conversations/${conversationId}/read`
	);
	return res.data;
};