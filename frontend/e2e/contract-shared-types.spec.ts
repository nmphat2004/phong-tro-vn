import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `ENG-008` — ràng buộc **hai chiều** giữa backend và gói dùng chung.
 *
 * Vì sao cần: `RoomResponse` là hợp đồng web đọc. Nhưng backend dựng object ở
 * service bằng Prisma, không có gì ép nó khớp kiểu. Đổi tên một trường ở backend
 * thì web vỡ **lúc chạy**, không phải lúc build — và chỉ ở chỗ có người dùng thật
 * mở đúng màn đó.
 *
 * Test này gọi API thật rồi kiểm shape đã serialize, nên bắt được đúng loại lỗi
 * đó. Kiểm `price` phải là **chuỗi** (`BR-MONEY-002`), không phải số.
 */
test.describe('RoomResponse khớp phản hồi thật (ENG-008)', () => {
	test('AC-API-070: GET /rooms/:id trả đủ trường của RoomResponse', async ({
		request,
	}) => {
		const list = await request.get('http://localhost:8080/rooms?limit=1');
		expect(list.ok()).toBeTruthy();
		const body = (await list.json()) as { data: { id: string }[] };
		expect(body.data.length).toBeGreaterThan(0);

		const res = await request.get(
			`http://localhost:8080/rooms/${body.data[0].id}`
		);
		expect(res.ok()).toBeTruthy();
		const room = (await res.json()) as Record<string, unknown>;

		// Trường bắt buộc theo `RoomResponse`
		for (const field of [
			'id',
			'title',
			'address',
			'price',
			'electricityCost',
			'waterCost',
			'deposit',
			'status',
			'ownerId',
			'avgRating',
			'reviewCount',
		]) {
			expect(room, `thiếu trường ${field}`).toHaveProperty(field);
		}

		/**
		 * `BR-MONEY-002`: tiền là **chuỗi thập phân**, không phải số.
		 *
		 * Nếu backend trả số thì web sẽ có cớ bọc `Number()` rồi tính — đúng thứ
		 * luật cấm, và sai số làm tròn bắt đầu xuất hiện.
		 */
		for (const moneyField of [
			'price',
			'electricityCost',
			'waterCost',
			'deposit',
		]) {
			expect(
				typeof room[moneyField],
				`${moneyField} phải là chuỗi, nhận ${typeof room[moneyField]}`
			).toBe('string');
			expect(room[moneyField] as string).toMatch(/^\d+(\.\d+)?$/);
		}

		expect(['AVAILABLE', 'HIDDEN', 'RENTED', 'PENDING']).toContain(
			room.status as string
		);
	});

	/**
	 * Kiểm kiểu trong gói có thật và web đang dùng nó — không phải khai lại.
	 * Đọc file nguồn thay vì grep để không phụ thuộc định dạng.
	 */
	test('AC-API-071: web dùng kiểu chat từ gói, không tự khai lại', () => {
		const source = readFileSync(
			join(process.cwd(), 'src/lib/api/chat.api.ts'),
			'utf8'
		);
		expect(source).toContain('ConversationResponse');
		expect(source).toContain('ChatMessageResponse');
		// Khai lại interface là lỗi đã từng có
		expect(source).not.toContain('export interface Conversation {');
		expect(source).not.toContain('export interface ChatMessage {');
	});
});
