/**
 * Xác minh tài khoản (`ENG-039`, `BR-ROOM-012`).
 *
 * Xác minh xong hạn mức đăng tin nâng từ 3 lên 10. Backend đã có 3 endpoint
 * nhưng **web không có chỗ nào gọi**, nên trên thực tế mọi chủ phòng mới đều bị
 * kẹt ở hạn mức 3 và không biết vì sao.
 */
import api from '../axios';

export interface VerificationStatus {
	isVerified: boolean;
	limit: number;
	/** Email đã được che: `a***@example.com`. */
	email: string;
}

export const getVerificationStatus = async (): Promise<VerificationStatus> => {
	const res = await api.get<VerificationStatus>('/auth/verification/status');
	return res.data;
};

export const requestVerificationCode = async (): Promise<{
	message?: string;
	sentAt?: string;
}> => {
	const res = await api.post('/auth/verification/request');
	return res.data;
};

export const confirmVerification = async (
	code: string
): Promise<{ isVerified: boolean; limit: number }> => {
	const res = await api.post<{ isVerified: boolean; limit: number }>(
		'/auth/verification/confirm',
		{ code }
	);
	return res.data;
};
