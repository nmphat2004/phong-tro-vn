import type {
	RoomResponse,
	RoomStatus,
	Role,
} from '@phongtro/shared-types';

/** Dùng kiểu vai trò/trạng thái từ gói chung (`ENG-008`). */
export type { Role, RoomStatus };

export interface User {
	id: string;
	fullName: string;
	email: string;
	role: Role;
	phone?: string;
	avatarUrl?: string;
	createdAt?: string;
}

/**
 * Tin đăng như API trả ra.
 *
 * `ENG-008`: phần **lõi** (id, giá, trạng thái, toạ độ, điểm đánh giá…) lấy từ
 * `RoomResponse` của `@phongtro/shared-types` — cùng định nghĩa với backend, nên
 * đổi tên một trường ở backend là `tsc` báo ngay thay vì vỡ lúc chạy.
 *
 * Phần khai thêm dưới đây là những trường **chỉ web dùng** hoặc chỉ có ở một số
 * endpoint (`minStay`, `viewCount`, quan hệ `owner`/`images`/`amenities`). Chúng
 * chưa vào gói vì backend chưa trả nhất quán ở mọi route — đưa vào gói lúc này
 * sẽ là khai man.
 */
export interface Room extends RoomResponse {
	minStay: string;
	type: string;
	rule?: string;
	viewCount: number;
	createdAt: string;
	_count?: {
		reviews: number;
	};
	owner: {
		id: string;
		fullName: string;
		phone?: number;
		avatarUrl?: string;
		isVerified?: boolean;
		createdAt: string;
	};
	images: RoomImage[];
	amenities: RoomAmenity[];
}

export interface RoomImage {
	id: string;
	url: string;
	isPrimary: boolean;
}

export interface Amenity {
	id: string;
	name: string;
	icon?: string;
	value: string;
}

export interface RoomAmenity {
	amenityId: string;
	amenity: Amenity;
}

export interface Review {
	id: string;
	rating: number;
	cleanRating: number;
	landlordRating: number;
	securityRating: number;
	locationRating: number;
	comment?: string;
	sentiment?: string;
	isVerified?: boolean;
	/**
	 * Mức xác minh "đã thuê" (`BR-TRUST-001…003`): `CONTACTED` = mới nhắn tin
	 * (không có huy hiệu), `LANDLORD_CONFIRMED` / `BOTH_CONFIRMED` = có huy hiệu.
	 */
	rentalVerification?: 'CONTACTED' | 'LANDLORD_CONFIRMED' | 'BOTH_CONFIRMED';
	/** `BR-TRUST-003`: có giá trị = xác minh đã bị thu hồi, không hiện huy hiệu. */
	revokedAt?: string | null;
	revokedReason?: string | null;
	createdAt: string;
	reviewer: {
		id: string;
		fullName: string;
		avatarUrl?: string;
	};
}

export interface ReviewResponse {
	data: Review[];
	avgScores: {
		rating: number;
		cleanRating: number;
		securityRating: number;
		locationRating: number;
		landlordRating: number;
	};
	meta: {
		total: number;
		page: number;
		limit: number;
		totalPage: number;
	};
}

export interface PaginatedResponse<T> {
	data: T[];
	meta: {
		total: number;
		page: number;
		limit: number;
		totalPages: number;
	};
}
