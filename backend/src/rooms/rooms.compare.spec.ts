import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  MAX_COMPARE,
  compareRooms,
  parseCompareIds,
  toCompareRow,
} from './rooms.compare';

/**
 * FR-REC-009: so sánh tối đa 4 phòng.
 *
 * Bài toán: người thuê mở 8 tab, tự nhớ giá/diện tích/tiện nghi. Không có công
 * cụ so.
 *
 * `BR-REC-005` là luật quan trọng nhất: **không so tin đã ẩn/xoá**, và **phải
 * báo rõ phòng nào không còn**. Lặng lẽ bỏ một phòng khiến người dùng tưởng mình
 * chọn 4 mà chỉ thấy 3 — họ sẽ tưởng lỗi giao diện thay vì hiểu tin đã bị gỡ.
 */
describe('rooms.compare (FR-REC-009)', () => {
  const workplace = { lat: null, lng: null };

  function roomFixture(overrides: Record<string, unknown> = {}) {
    return {
      id: 'r1',
      title: 'Phòng Quận 1',
      price: new Prisma.Decimal('3500000.00'),
      deposit: new Prisma.Decimal('3500000.00'),
      area: 25,
      floor: 2,
      avgRating: new Prisma.Decimal('4.50'),
      reviewCount: 12,
      lat: 10.7769,
      lng: 106.7009,
      amenities: [{ amenity: { name: 'Máy lạnh' } }],
      costItems: [],
      ...overrides,
    };
  }

  describe('parseCompareIds', () => {
    it('AC-COMPARE-001: tách id theo dấu phẩy', () => {
      expect(parseCompareIds('a,b,c')).toEqual(['a', 'b', 'c']);
    });

    it('bỏ khoảng trắng và phần tử rỗng', () => {
      expect(parseCompareIds(' a , , b ')).toEqual(['a', 'b']);
    });

    it('bỏ trùng nhưng giữ thứ tự người dùng chọn', () => {
      expect(parseCompareIds('b,a,b,c,a')).toEqual(['b', 'a', 'c']);
    });

    it('rỗng thì báo lỗi rõ ràng', () => {
      expect(() => parseCompareIds('')).toThrow(BadRequestException);
      expect(() => parseCompareIds('  ,  ')).toThrow(BadRequestException);
    });
  });

  describe('toCompareRow', () => {
    it('AC-COMPARE-002: tiền trả dạng chuỗi, không ép qua Number', () => {
      const row = toCompareRow(roomFixture(), workplace);

      // BR-MONEY-002: chuỗi thập phân ở biên API
      expect(row.price).toBe('3500000');
      expect(row.deposit).toBe('3500000');
    });

    it('liệt kê tiện nghi theo tên', () => {
      const row = toCompareRow(
        roomFixture({
          amenities: [
            { amenity: { name: 'Máy lạnh' } },
            { amenity: { name: 'Wifi' } },
          ],
        }),
        workplace,
      );

      expect(row.amenities).toEqual(['Máy lạnh', 'Wifi']);
    });

    it('tin không khai bảng chi phí thì tổng tháng là null', () => {
      const row = toCompareRow(roomFixture(), workplace);

      expect(row.monthlyCostMedium).toBeNull();
    });

    it('tin có bảng chi phí thì tính tổng mức vừa', () => {
      const row = toCompareRow(
        roomFixture({
          costItems: [
            {
              kind: 'RENT',
              amount: new Prisma.Decimal('3500000'),
              unit: 'PER_MONTH',
            },
          ],
        }),
        workplace,
      );

      expect(row.monthlyCostMedium).toBe('3500000.00');
    });

    it('không có toạ độ nơi làm thì commuteMinutes null, không bịa số', () => {
      const row = toCompareRow(roomFixture(), { lat: null, lng: null });

      expect(row.commuteMinutes).toBeNull();
    });

    it('có toạ độ nơi làm thì tính được số phút', () => {
      const row = toCompareRow(roomFixture(), {
        lat: 10.7295,
        lng: 106.7215,
      });

      expect(row.commuteMinutes).toBeGreaterThan(0);
    });
  });

  describe('compareRooms', () => {
    function makePrisma(rooms: unknown[]) {
      return {
        room: { findMany: jest.fn().mockResolvedValue(rooms) },
      } as unknown as PrismaService;
    }

    it('AC-COMPARE-003: giữ đúng thứ tự người dùng chọn, không theo CSDL', async () => {
      // CSDL trả ngược thứ tự
      const prisma = makePrisma([
        roomFixture({ id: 'r3' }),
        roomFixture({ id: 'r1' }),
        roomFixture({ id: 'r2' }),
      ]);

      const result = await compareRooms(prisma, ['r1', 'r2', 'r3']);

      expect(result.rooms.map((room) => room.roomId)).toEqual([
        'r1',
        'r2',
        'r3',
      ]);
    });

    // REQ: BR-REC-005 (báo rõ phòng nào không còn)
    it('AC-COMPARE-004: phòng đã ẩn/xoá được báo trong missingIds', async () => {
      const prisma = makePrisma([roomFixture({ id: 'r1' })]);

      const result = await compareRooms(prisma, ['r1', 'r2-hidden']);

      expect(result.rooms).toHaveLength(1);
      expect(result.missingIds).toEqual(['r2-hidden']);
    });

    it('báo cả phòng vượt quá giới hạn, không lặng lẽ cắt', async () => {
      const prisma = makePrisma([
        roomFixture({ id: 'r1' }),
        roomFixture({ id: 'r2' }),
        roomFixture({ id: 'r3' }),
        roomFixture({ id: 'r4' }),
      ]);

      const result = await compareRooms(prisma, ['r1', 'r2', 'r3', 'r4', 'r5']);

      expect(result.rooms).toHaveLength(MAX_COMPARE);
      expect(result.overflowIds).toEqual(['r5']);
    });

    it('giới hạn là 4 phòng', () => {
      expect(MAX_COMPARE).toBe(4);
    });

    // REQ: BR-REC-005 (không so tin đã ẩn/xoá)
    it('AC-COMPARE-005: chỉ lấy tin chưa xoá và đang hiển thị', async () => {
      const prisma = makePrisma([]);

      await compareRooms(prisma, ['r1']);

      const call = (prisma.room.findMany as jest.Mock).mock.calls[0][0] as {
        where: Record<string, unknown>;
      };
      expect(call.where).toMatchObject({
        deletedAt: null,
        status: 'AVAILABLE',
      });
    });

    it('không có phòng nào tìm thấy thì trả mảng rỗng và báo hết missingIds', async () => {
      const prisma = makePrisma([]);

      const result = await compareRooms(prisma, ['a', 'b']);

      expect(result.rooms).toEqual([]);
      expect(result.missingIds).toEqual(['a', 'b']);
    });
  });
});
