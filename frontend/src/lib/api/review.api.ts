/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReviewResponse } from '@/types';
import api from '../axios';

export const getReviews = async (roomId: string, page = 1) => {
	const res = await api.get<ReviewResponse>(`/rooms/${roomId}/reviews`, {
		params: { page },
	});
	return res.data;
};

export const createReview = async (roomId: string, data: any) => {
	const res = await api.post(`/rooms/${roomId}/reviews`, data);
	return res.data;
};

export const checkReviewEligibility = async (roomId: string) => {
	const res = await api.get<{ eligible: boolean; reason?: string }>(
		`/rooms/${roomId}/reviews/eligibility`,
	);
	return res.data;
};

export const updateReview = async (roomId: string, reviewId: string, data: any) => {
	const res = await api.put(`/rooms/${roomId}/reviews/${reviewId}`, data);
	return res.data;
};

export const deleteReview = async (roomId: string, reviewId: string) => {
	const res = await api.delete(`/rooms/${roomId}/reviews/${reviewId}`);
	return res.data;
};

/** Một câu trả lời dưới đánh giá (`FR-REVIEW-011`). */
export interface ReviewAnswer {
	id: string;
	content: string;
	createdAt: string;
	author: { id: string; fullName: string; avatarUrl: string | null };
}

/** Một câu hỏi đã duyệt dưới đánh giá. */
export interface ReviewQuestion {
	id: string;
	content: string;
	createdAt: string;
	author: { id: string; fullName: string; avatarUrl: string | null };
	answers: ReviewAnswer[];
}

export const getReviewQuestions = async (
	reviewId: string
): Promise<ReviewQuestion[]> => {
	const res = await api.get<ReviewQuestion[]>(`/reviews/${reviewId}/questions`);
	return res.data;
};

export const askReviewQuestion = async (
	reviewId: string,
	content: string
): Promise<ReviewQuestion> => {
	const res = await api.post<ReviewQuestion>(`/reviews/${reviewId}/questions`, {
		content,
	});
	return res.data;
};

export const answerReviewQuestion = async (
	questionId: string,
	content: string
): Promise<ReviewAnswer> => {
	const res = await api.post<ReviewAnswer>(
		`/questions/${questionId}/answers`,
		{ content }
	);
	return res.data;
};

/** Một dòng trong hàng duyệt hỏi đáp (`BR-ADMIN-007`). */
export interface QaQueueItem {
	id: string;
	kind: 'QUESTION' | 'ANSWER';
	content: string;
	status: string;
	createdAt: string;
	author: { id: string; fullName: string; avatarUrl: string | null };
	review: { id: string; comment: string | null; roomTitle: string | null };
	questionContent: string | null;
}

export interface QaQueuePage {
	data: QaQueueItem[];
	meta: {
		total: number;
		page: number;
		limit: number;
		totalPages: number;
		status: string;
	};
}

/**
 * Hàng duyệt câu hỏi/đáp (`BR-ADMIN-007`).
 *
 * Không có route này thì câu hỏi/đáp nằm `PENDING` vĩnh viễn: `listQuestions`
 * chỉ trả `APPROVED`, nên người dùng không bao giờ thấy câu trả lời hiện lên.
 */
export const getQaQueue = async (filter?: {
	status?: 'PENDING' | 'APPROVED' | 'REJECTED';
	page?: number;
	/** `ENG-037`: chỉ xem hỏi đáp của một tin cụ thể. */
	roomId?: string;
	/** `ENG-037`: chỉ xem hỏi đáp của tin trong quận. */
	district?: string;
	/** `ENG-037`: từ ngày (YYYY-MM-DD), tính từ 00:00. */
	from?: string;
	/** `ENG-037`: đến hết ngày (YYYY-MM-DD), bao gồm cả ngày đó. */
	to?: string;
}): Promise<QaQueuePage> => {
	const res = await api.get<QaQueuePage>('/reviews/queue', {
		params: {
			...(filter?.status ? { status: filter.status } : {}),
			...(filter?.page ? { page: filter.page } : {}),
			...(filter?.roomId ? { roomId: filter.roomId } : {}),
			...(filter?.district ? { district: filter.district } : {}),
			...(filter?.from ? { from: filter.from } : {}),
			...(filter?.to ? { to: filter.to } : {}),
		},
	});
	return res.data;
};

/**
 * Duyệt **hàng loạt** câu hỏi/đáp đang chờ (`ENG-037`).
 *
 * Chỉ duyệt trong phạm vi đã lọc — cùng bộ lọc với danh sách admin đang xem. Gọi
 * không kèm bộ lọc sẽ duyệt **toàn bộ** hàng chờ, nên UI phải xác nhận trước.
 */
export const approveAllQa = async (filter?: {
	roomId?: string;
	district?: string;
	from?: string;
	to?: string;
}): Promise<{ questions: number; answers: number }> => {
	const res = await api.post<{ questions: number; answers: number }>(
		'/reviews/queue/approve-all',
		{},
		{
			params: {
				...(filter?.roomId ? { roomId: filter.roomId } : {}),
				...(filter?.district ? { district: filter.district } : {}),
				...(filter?.from ? { from: filter.from } : {}),
				...(filter?.to ? { to: filter.to } : {}),
			},
		}
	);
	return res.data;
};

/** Duyệt/từ chối một câu hỏi hoặc câu trả lời — `kind` quyết định endpoint. */
export const moderateQa = async (
	kind: 'QUESTION' | 'ANSWER',
	id: string,
	status: 'APPROVED' | 'REJECTED'
): Promise<void> => {
	const path =
		kind === 'QUESTION'
			? `/questions/${id}/moderate`
			: `/answers/${id}/moderate`;
	await api.put(path, { status });
};

/** Một đánh giá đang chờ chủ phòng xác nhận đã thuê (`ENG-020`). */
export interface PendingRentalConfirmation {
	reviewId: string;
	roomId: string;
	roomTitle: string;
	rating: number;
	comment: string | null;
	createdAt: string;
	reviewer: { id: string; fullName: string };
	landlordConfirmed: boolean;
}

/**
 * Đánh giá trên tin của tôi đang chờ xác nhận đã thuê (`SCR-DASH-01`).
 *
 * Endpoint `confirm-rental` đã có từ trước, nhưng chủ phòng **không có cách nào
 * biết** đánh giá nào đang chờ — nên mọi đánh giá nằm ở `CONTACTED` vĩnh viễn và
 * huy hiệu "đã thuê" (`BR-TRUST-002`) gần như không bao giờ xuất hiện.
 */
export const getPendingRentalConfirmations = async (): Promise<
	PendingRentalConfirmation[]
> => {
	const res = await api.get<PendingRentalConfirmation[]>(
		'/reviews/rental-pending'
	);
	return res.data;
};

/** Chủ phòng xác nhận người đánh giá đã thuê thật (`BR-TRUST-002`). */
export const confirmRental = async (
	roomId: string,
	reviewId: string
): Promise<void> => {
	await api.post(`/rooms/${roomId}/reviews/${reviewId}/confirm-rental`);
};

/**
 * Sổ xác minh "đã thuê" của một tin (`ENG-020`, `SCR-ROOM-07`).
 *
 * `verifiedReviews` **không** gồm mức `CONTACTED` — `BR-TRUST-002`: chỉ nhắn
 * tin không phải đã thuê.
 */
export interface RentalLedger {
	roomId: string;
	totalReviews: number;
	verifiedReviews: number;
	landlordConfirmed: number;
	bothConfirmed: number;
	contactedOnly: number;
	lastConfirmedAt: string | null;
}

/** Công khai — người chưa đăng nhập vẫn xem được trước khi liên hệ. */
export const getRentalLedger = async (
	roomId: string
): Promise<RentalLedger> => {
	const res = await api.get<RentalLedger>(
		`/rooms/${roomId}/reviews/rental-ledger`
	);
	return res.data;
};