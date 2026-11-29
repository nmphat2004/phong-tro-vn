// API phiếu sửa chữa, biên bản nhận phòng, tất toán (FR-LEASE-002/004/005)
import api from '../axios';

export type TicketSeverity = 'LOW' | 'NORMAL' | 'URGENT';
export type TicketStatus =
	| 'OPEN'
	| 'ACKED'
	| 'IN_PROGRESS'
	| 'DONE'
	| 'DISPUTED';

export interface TicketEvent {
	id: string;
	actorId: string;
	fromStatus: TicketStatus | null;
	toStatus: TicketStatus;
	note?: string | null;
	createdAt: string;
}

export interface MaintenanceTicket {
	id: string;
	leaseId: string;
	openedById: string;
	title: string;
	description: string;
	imageUrls: string[];
	severity: TicketSeverity;
	status: TicketStatus;
	/** `BR-LEASE-012`: chỉ sự cố khẩn mới có hạn. */
	dueAt?: string | null;
	scheduledFor?: string | null;
	resolvedAt?: string | null;
	createdAt: string;
	/** Cờ quá hạn do backend tính — web không tự tính. */
	overdue?: boolean;
	overdueHours?: number;
	events?: TicketEvent[];
}

export const getTickets = async (
	leaseId: string
): Promise<MaintenanceTicket[]> => {
	const res = await api.get<MaintenanceTicket[]>(`/lease/${leaseId}/tickets`);
	return res.data;
};

export const getMyTickets = async (): Promise<MaintenanceTicket[]> => {
	const res = await api.get<MaintenanceTicket[]>('/tickets/mine');
	return res.data;
};

export const openTicket = async (
	leaseId: string,
	input: {
		title: string;
		description: string;
		severity: TicketSeverity;
		imageUrls?: string[];
	}
): Promise<MaintenanceTicket> => {
	const res = await api.post<MaintenanceTicket>(
		`/lease/${leaseId}/tickets`,
		input
	);
	return res.data;
};

export const changeTicketStatus = async (
	ticketId: string,
	input: { status: TicketStatus; note?: string; scheduledFor?: string }
): Promise<MaintenanceTicket> => {
	const res = await api.put<MaintenanceTicket>(
		`/lease/tickets/${ticketId}/status`,
		input
	);
	return res.data;
};

/** Biên bản nhận phòng (`FR-LEASE-002`). */
export interface MoveInItem {
	id?: string;
	area: string;
	condition: 'GOOD' | 'MINOR_WEAR' | 'DAMAGED';
	imageUrls: string[];
	note?: string | null;
}

export interface MoveInReport {
	id: string;
	leaseId: string;
	electricityReading?: string | null;
	waterReading?: string | null;
	note?: string | null;
	landlordConfirmedAt?: string | null;
	renterConfirmedAt?: string | null;
	completedAt?: string | null;
	items: MoveInItem[];
}

export const getMoveIn = async (
	leaseId: string
): Promise<{ report: MoveInReport | null; complete: boolean }> => {
	const res = await api.get<{ report: MoveInReport | null; complete: boolean }>(
		`/lease/${leaseId}/move-in`
	);
	return res.data;
};

export const createMoveIn = async (
	leaseId: string,
	input: {
		electricityReading?: string;
		waterReading?: string;
		note?: string;
		items: Omit<MoveInItem, 'id'>[];
	}
): Promise<MoveInReport> => {
	const res = await api.post<MoveInReport>(`/lease/${leaseId}/move-in`, input);
	return res.data;
};

export const confirmMoveIn = async (reportId: string): Promise<MoveInReport> => {
	const res = await api.put<MoveInReport>(`/lease/move-in/${reportId}/confirm`);
	return res.data;
};

/** Bản tất toán trả phòng (`FR-LEASE-005`). */
export interface Settlement {
	id: string;
	leaseId: string;
	depositHeld: string;
	unpaidUtilities: string;
	damages: { area: string; amount: string; note?: string | null }[];
	damageTotal: string;
	refundAmount: string;
	status: 'DRAFT' | 'CONFIRMED' | 'DISPUTED';
	landlordConfirmedAt?: string | null;
	renterConfirmedAt?: string | null;
	completedAt?: string | null;
	note?: string | null;
}

export const getSettlement = async (
	leaseId: string
): Promise<{ settlement: Settlement | null; completed: boolean }> => {
	const res = await api.get<{
		settlement: Settlement | null;
		completed: boolean;
	}>(`/lease/${leaseId}/settlement`);
	return res.data;
};

export const createSettlement = async (
	leaseId: string,
	input: {
		unpaidUtilities?: string;
		damages?: { area: string; amount: string; note?: string }[];
		note?: string;
	}
): Promise<Settlement> => {
	const res = await api.post<Settlement>(
		`/lease/${leaseId}/settlement`,
		input
	);
	return res.data;
};

export const confirmSettlement = async (
	settlementId: string
): Promise<Settlement> => {
	const res = await api.put<Settlement>(
		`/lease/settlements/${settlementId}/confirm`
	);
	return res.data;
};
