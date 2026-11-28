/* eslint-disable @typescript-eslint/no-explicit-any */
import { Amenity, PaginatedResponse, Room } from '@/types';
import api from '../axios';

export interface SearchRoomParams {
	keyword?: string;
	/** Chuỗi thập phân, ví dụ `"500000.00"` (BR-MONEY-002, ENG-004). */
	minPrice?: string;
	maxPrice?: string;
	minArea?: number;
	maxArea?: number;
	minRating?: number;
	selectedDistrict?: string;
	amenities?: string;
	roomType?: string;
	page?: number;
	limit?: number;
	sortBy?: string;
}

export const getRooms = async (params: SearchRoomParams) => {
	const res = await api.get<PaginatedResponse<Room>>('/rooms', { params });
	return res.data;
};

export const getAmenities = async () => {
	const res = await api.get<Amenity[]>('/rooms/amenities');
	return res.data;
};

export const getRoomById = async (id: string) => {
	const res = await api.get<Room>(`/rooms/${id}`);
	return res.data;
};

export const createRoom = async (data: any) => {
	const res = await api.post<Room>('/rooms', data);
	return res.data;
};

export const getMyRoom = async () => {
	const res = await api.get<Room[]>('/rooms/my-rooms');
	return res.data;
};

export const updateRoom = async (id: string, data: any) => {
	const res = await api.put<Room>(`/rooms/${id}`, data);
	return res.data;
};

/**
 * Chủ phòng đổi trạng thái tin của mình (`PUT /rooms/:id/status`).
 * Bảng chuyển hợp lệ do backend quyết (`BR-ROOM-005`, `ENG-010`).
 */
export const changeRoomStatus = async (
	id: string,
	status: 'AVAILABLE' | 'HIDDEN' | 'RENTED'
) => {
	const res = await api.put<Room>(`/rooms/${id}/status`, { status });
	return res.data;
};

export const deleteRoom = async (id: string) => {
	const res = await api.delete<{ message: string }>(`/rooms/${id}`);
	return res.data;
};
