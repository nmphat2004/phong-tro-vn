// SCR-ROOM-02 — chọn phòng để so sánh ngay trên danh sách (FR-REC-009, ENG-034)
// REQ: BR-REC-005 (trang so sánh phải báo rõ phòng không còn), ADR-012 (máy chỉ
// đề xuất — người dùng tự chọn phòng để so)
'use client';
import { useCallback, useSyncExternalStore } from 'react';

/** Trần số phòng được so sánh — khớp `parseCompareIds` của backend. */
export const MAX_COMPARE = 4;

const STORAGE_KEY = 'phongtro:compare-ids';

/**
 * Kho lựa chọn so sánh, giữ ở **phạm vi module** thay vì state của component
 * (`ENG-034`).
 *
 * **Vì sao `useSyncExternalStore`:** đọc/ghi `localStorage` là đồng bộ với một
 * hệ thống ngoài React. Đọc trong `useEffect` rồi `setState` bị luật
 * `react-hooks` của React 19 chặn (cascading render) — và đúng là không cần
 * thiết: `useSyncExternalStore` chính là API cho trường hợp này, và nó xử lý
 * luôn chuyện server render (trả rỗng) rồi client đọc lại, không lệch hydration.
 *
 * **Vì sao `localStorage`:** người thuê chọn 2–3 phòng ở danh sách rồi mở từng
 * tin xem chi tiết trước khi bấm so sánh. Giữ trong state của trang danh sách
 * thì đi xem chi tiết xong quay lại là mất hết lựa chọn.
 *
 * **Vì sao không lưu server:** đây là lựa chọn tạm của một phiên xem, không phải
 * dữ liệu cần đồng bộ giữa thiết bị; thêm bảng cho việc dùng một lần là thừa.
 */

let cached = '';
const listeners = new Set<() => void>();

function readStorage(): string {
	try {
		return window.localStorage.getItem(STORAGE_KEY) ?? '';
	} catch {
		// Trình duyệt chặn `localStorage` (chế độ riêng tư): vẫn chọn được trong
		// phiên này, chỉ là không nhớ sau khi tải lại.
		return '';
	}
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function getSnapshot(): string {
	const next = readStorage();
	if (next !== cached) cached = next;
	return cached;
}

/** Server không có `localStorage` — luôn trả rỗng để không lệch hydration. */
function getServerSnapshot(): string {
	return '';
}

function writeStorage(ids: string[]) {
	const value = ids.slice(0, MAX_COMPARE).join(',');
	cached = value;
	try {
		window.localStorage.setItem(STORAGE_KEY, value);
	} catch {
		// như trên
	}
	listeners.forEach((listener) => listener());
}

export function useCompareSelection() {
	const raw = useSyncExternalStore(
		subscribe,
		getSnapshot,
		getServerSnapshot
	);
	const ids = raw ? raw.split(',').filter(Boolean) : [];

	/**
	 * Bật/tắt một phòng. Trả `false` khi đã đủ `MAX_COMPARE` để chỗ gọi báo cho
	 * người dùng biết vì sao phòng vừa bấm không được thêm — im lặng thì họ bấm
	 * tiếp và tưởng nút hỏng.
	 */
	const toggle = useCallback(
		(id: string): boolean => {
			const current = raw ? raw.split(',').filter(Boolean) : [];
			if (current.includes(id)) {
				writeStorage(current.filter((item) => item !== id));
				return true;
			}
			if (current.length >= MAX_COMPARE) return false;
			writeStorage([...current, id]);
			return true;
		},
		[raw]
	);

	const clear = useCallback(() => writeStorage([]), []);

	return {
		ids,
		toggle,
		clear,
		isSelected: (id: string) => ids.includes(id),
	};
}
