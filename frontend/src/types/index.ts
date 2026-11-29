import type { RoomStatus, Role } from '@phongtro/shared-types';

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

export interface Room {
	id: string;
	title: string;
	/**
	 * Tiền trả ra API là chuỗi thập phân (`BR-MONEY-002`, `ENG-004`).
	 * Hiển thị qua `formatMoney`, không `Number()` rồi tính.
	 */
	price: string;
	electricityCost: string;
	waterCost: string;
	/** Đơn vị của `waterCost`: `PER_M3` = đ/m³, `PER_MONTH` = đ/tháng. */
	waterChargeType?: 'PER_M3' | 'PER_MONTH';
	deposit: string;
	minStay: string;
	description?: string;
	address: string;
	lat?: number;
	lng?: number;
	area?: number;
	floor?: number;
	type: string;
	rule?: string;
	ownerId: string;
	status: RoomStatus;
	avgRating: number;
	reviewCount: number;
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
