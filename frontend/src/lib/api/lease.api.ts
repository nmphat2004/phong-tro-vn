// SCR-MONEY-01 — API hợp đồng thuê (FR-LEASE-001)
import api from '../axios';

export type LeaseStatus = 'DRAFT' | 'SIGNED' | 'ENDED';

/** Hợp đồng thuê trả từ backend; tiền là chuỗi thập phân (`BR-MONEY-002`). */
export interface LeaseContract {
	id: string;
	roomId: string;
	landlordId: string;
	renterId: string;
	status: LeaseStatus;
	startDate: string;
	endDate: string;
	months: number;
	monthlyRent: string;
	deposit: string;
	electricityCost: string;
	waterCost: string;
	waterChargeType: 'PER_M3' | 'PER_MONTH';
	occupants: number;
	terms?: string[] | null;
	signedAt?: string | null;
	signedByLandlordAt?: string | null;
	signedByRenterAt?: string | null;
	createdAt: string;
	room?: { id: string; title: string; address: string; area?: number | null };
	landlord?: { id: string; fullName: string | null; email?: string };
	renter?: { id: string; fullName: string | null; email?: string };
	amendments?: {
		id: string;
		reason: string;
		changes: Record<string, unknown>;
		createdAt: string;
	}[];
}

export interface CreateLeaseInput {
	roomId: string;
	renterId: string;
	startDate: string;
	months: number;
	occupants?: number;
	terms?: string[];
}

export const getLease = async (id: string): Promise<LeaseContract> => {
	const res = await api.get<LeaseContract>(`/lease/${id}`);
	return res.data;
};

export const getMyLeases = async (): Promise<LeaseContract[]> => {
	const res = await api.get<LeaseContract[]>('/lease');
	return res.data;
};

export const createLease = async (
	input: CreateLeaseInput
): Promise<LeaseContract> => {
	const res = await api.post<LeaseContract>('/lease', input);
	return res.data;
};

export const signLease = async (id: string): Promise<LeaseContract> => {
	const res = await api.post<LeaseContract>(`/lease/${id}/sign`);
	return res.data;
};

export const addLeaseAmendment = async (
	id: string,
	input: { reason: string; changes: Record<string, unknown> }
): Promise<{ id: string }> => {
	const res = await api.post<{ id: string }>(
		`/lease/${id}/amendments`,
		input
	);
	return res.data;
};

/**
 * Tải PDF hợp đồng. Cố ý dùng `responseType: 'blob'` để trình duyệt tải file
 * thay vì hiển thị JSON (`ADR-019`: chỉ tải PDF và ký ngoài đời).
 */
export const downloadLeasePdf = async (id: string): Promise<Blob> => {
	const res = await api.get<Blob>(`/lease/${id}/pdf`, {
		responseType: 'blob',
	});
	return res.data;
};
