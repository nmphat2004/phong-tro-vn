/**
 * Điểm uy tín chủ phòng (`FR-TRUST-003`).
 *
 * Điểm **đã tính sẵn** ở job đêm: web chỉ đọc, không tự tính lại. `ADR-012`:
 * máy chỉ đề xuất — điểm này là thông tin tham khảo để người thuê cân nhắc,
 * không tự chặn tin và không tự xếp hạng.
 */
import api from '../axios';

/** Một thành phần điểm — có nhãn và trọng số để công thức công khai được. */
export interface TrustComponent {
	key: string;
	label: string;
	/** 0…1, đã chuẩn hoá. */
	ratio: number;
	weight: number;
	contribution: number;
}

export interface LandlordTrust {
	landlordId: string;
	/** **Không có** khi `insufficientData` — `BR-TRUST-006` cấm hiện điểm thiếu mẫu. */
	score?: number;
	insufficientData: boolean;
	sampleSize: number;
	components?: TrustComponent[];
	reviewCount?: number;
	verifiedReviewCount?: number;
	avgRating?: string;
	medianResponseHours?: string | null;
	hiddenRoomCount?: number;
	upheldDisputeCount?: number;
	modelVersion?: string;
	computedAt?: string | null;
	message?: string;
}

/** Công khai, không cần đăng nhập — người thuê xem trước khi liên hệ. */
export const getLandlordTrust = async (
	landlordId: string
): Promise<LandlordTrust> => {
	const res = await api.get<LandlordTrust>(`/users/${landlordId}/trust`);
	return res.data;
};
