import api from '../axios';
import type {
	ChatMessageResponse,
	ConversationResponse,
} from '@phongtro/shared-types';

/**
 * `ENG-008`: hai kiểu dưới đây lấy từ gói dùng chung, không tự khai lại.
 *
 * Trước đây web tự khai `ChatMessage`/`Conversation`; backend đổi tên trường thì
 * TypeScript không báo lỗi ở chỗ nào không có test, và giao diện im lặng hiện
 * trống cho tới khi có người phát hiện.
 *
 * `price` trong gói là **chuỗi** — `BR-MONEY-002` cấm dùng số thực cho tiền.
 */
export type ChatMessage = ChatMessageResponse;
export type Conversation = ConversationResponse;

export const getConversations = async () => {
	const res = await api.get<Conversation[]>('/chat/conversations');
	return res.data;
};

export const getMessages = async (
	conversationId: string,
	params?: { page?: number; limit?: number },
) => {
	const res = await api.get<{
		data: ChatMessage[];
		meta: { total: number; page: number; limit: number; totalPage: number };
	}>(`/chat/conversations/${conversationId}/messages`, { params });
	return res.data;
};

export const getOrCreateConversation = async (roomId: string) => {
	const res = await api.post<Conversation>('/chat/conversations', { roomId });
	return res.data;
};

export const markConversationRead = async (conversationId: string) => {
	const res = await api.patch<{ success: boolean }>(
		`/chat/conversations/${conversationId}/read`,
	);
	return res.data;
};

export const getUnreadSummary = async () => {
	const res = await api.get<{
		chatUnreadCount: number;
		notificationUnreadCount: number;
		totalUnreadCount: number;
	}>('/chat/unread-summary');
	return res.data;
};

export const sendMessageViaApi = async (
	conversationId: string,
	content: string,
) => {
	const res = await api.post<ChatMessage>(
		`/chat/conversations/${conversationId}/messages`,
		{ content },
	);
	return res.data;
};
