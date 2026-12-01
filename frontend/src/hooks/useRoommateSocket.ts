/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import { useAuthStore } from '@/stores/auth.store';
import { useCallback, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

/**
 * Tin nhắn mới phát từ server (`ENG-036`).
 *
 * `sentAt` là chuỗi ISO vì đi qua JSON — cùng hình dạng với REST, nên chỗ hiển thị
 * dùng chung được `formatDateTime`.
 */
export interface RoommateRealtimeMessage {
	conversationId: string;
	id: string;
	senderId: string;
	content: string;
	sentAt: string;
}

export interface RoommateReadEvent {
	conversationId: string;
	readerId: string;
	readAt: string;
}

let socket: Socket | null = null;

/**
 * Socket.io cho chat **ở ghép** (`ENG-036`).
 *
 * **Vì sao dùng namespace `roommates` riêng:** hai hệ chat có bảng và quyền khác
 * nhau; dùng chung namespace `chat` thì một client phải join hai tập room và dễ
 * nhận nhầm sự kiện sang cuộc của hệ kia.
 *
 * **Vì sao giữ một socket cho cả app:** mở nhiều tab thì mỗi tab là một kết nối,
 * nhưng trong một tab chỉ cần một. `socket` để ở mức module nên chỉ tạo một lần,
 * không tạo lại mỗi lần component render.
 */
export function useRoommateSocket(handlers: {
	onMessage?: (message: RoommateRealtimeMessage) => void;
	onRead?: (event: RoommateReadEvent) => void;
}) {
	const { accessToken, user } = useAuthStore();
	/**
	 * Giữ handler mới nhất trong ref để effect không phải tạo lại kết nối khi
	 * component render lại — tạo lại là mất room đã join.
	 *
	 * Gán trong `useEffect`, **không** gán khi render: React cấm đọc/ghi `ref.current`
	 * lúc render (ref không dùng để render), và handler chỉ cần đúng lúc sự kiện xảy
	 * ra — tức sau khi render xong.
	 */
	const handlersRef = useRef(handlers);
	useEffect(() => {
		handlersRef.current = handlers;
	}, [handlers]);

	useEffect(() => {
		if (!accessToken || !user) return;
		if (socket) return;

		socket = io(`${process.env.NEXT_PUBLIC_API_URL}/roommates`, {
			auth: { token: accessToken },
			transports: ['websocket'],
		});

		socket.on('roommate_message', (message: RoommateRealtimeMessage) => {
			handlersRef.current.onMessage?.(message);
		});

		socket.on('roommate_read', (event: RoommateReadEvent) => {
			handlersRef.current.onRead?.(event);
		});

		return () => {
			// Chỉ ngắt khi mất đăng nhập: ngắt ở mỗi lần rời component thì tin đến
			// trong lúc chuyển trang sẽ mất.
		};
	}, [accessToken, user]);

	/** Vào phòng của một cuộc để nhận tin. */
	const join = useCallback((conversationId: string) => {
		socket?.emit('join_roommate_conversation', conversationId);
	}, []);

	const leave = useCallback((conversationId: string) => {
		socket?.emit('leave_roommate_conversation', conversationId);
	}, []);

	return { join, leave };
}
