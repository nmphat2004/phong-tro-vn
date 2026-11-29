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
}): Promise<QaQueuePage> => {
	const res = await api.get<QaQueuePage>('/reviews/queue', {
		params: {
			...(filter?.status ? { status: filter.status } : {}),
			...(filter?.page ? { page: filter.page } : {}),
		},
	});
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
