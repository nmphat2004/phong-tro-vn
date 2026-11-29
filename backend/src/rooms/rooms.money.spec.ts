import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRoomDto, UpdateRoomDto } from './dto/room.dto';
import { createRoom } from './rooms.write';
import { PrismaService } from '../prisma/prisma.service';
import { FakeListingService } from '../fraud/fake-listing.service';

/**
 * ENG-004: tiền nhận vào và trả ra API là chuỗi thập phân, không phải số thực
 * (BR-MONEY-002, BR-MONEY-003, LC-006 / ADR-018).
 */
describe('rooms money as decimal string (ENG-004)', () => {
  const base = {
    title: 'Phòng trọ quận 1',
    // API-002: loại phòng là enum `RoomType`
    type: 'room',
    address: '123 Nguyễn Huệ, Quận 1',
    rule: 'Không nuôi chó mèo',
    price: '3500000.00',
    electricityCost: '4000.00',
    waterCost: '100000.00',
    deposit: '3500000.00',
  };

  async function createErrors(overrides: Record<string, unknown>) {
    const dto = plainToInstance(CreateRoomDto, { ...base, ...overrides });
    const errors = await validate(dto, { whitelist: true });
    return errors.map((error) => error.property);
  }

  describe('CreateRoomDto', () => {
    // REQ: BR-MONEY-002 (nhận chuỗi thập phân ở biên API)
    it('nhận bốn trường tiền dạng chuỗi thập phân', async () => {
      expect(await createErrors({})).toEqual([]);
    });

    it('từ chối số thực thay vì chuỗi', async () => {
      const invalid = await createErrors({ price: 3500000, deposit: 0 });

      expect(invalid).toEqual(expect.arrayContaining(['price', 'deposit']));
    });

    it('từ chối chuỗi tiền có ký tự lạ hoặc quá 2 phần lẻ', async () => {
      const invalid = await createErrors({
        price: '3.500.000',
        waterCost: '100000.123',
      });

      expect(invalid).toEqual(expect.arrayContaining(['price', 'waterCost']));
    });

    it('từ chối giá thuê bằng 0', async () => {
      expect(await createErrors({ price: '0.00' })).toContain('price');
    });

    it('cho phép điện, nước, cọc bằng 0', async () => {
      const invalid = await createErrors({
        electricityCost: '0',
        waterCost: '0.00',
        deposit: '0.00',
      });

      expect(invalid).toEqual([]);
    });
  });

  describe('UpdateRoomDto', () => {
    it('từ chối số thực ở trường tiền', async () => {
      const dto = plainToInstance(UpdateRoomDto, { price: 4200000 });
      const errors = await validate(dto);

      expect(errors.map((error) => error.property)).toContain('price');
    });

    it('nhận chuỗi thập phân', async () => {
      const dto = plainToInstance(UpdateRoomDto, { price: '4200000.50' });
      const errors = await validate(dto);

      expect(errors).toEqual([]);
    });
  });

  describe('createRoom', () => {
    // REQ: BR-MONEY-001 (ghi thẳng chuỗi thập phân vào cột Decimal)
    it('ghi nguyên chuỗi tiền xuống Prisma, không ép qua Number', async () => {
      const created = { id: 'room1' };
      const createMock = jest.fn().mockResolvedValue(created);
      const prisma = {
        // FR-ROOM-011: createRoom kiểm hạn mức trước khi tạo, nên cần user + count
        user: {
          findUnique: jest.fn().mockResolvedValue({ isVerified: false }),
        },
        room: {
          create: createMock,
          findUnique: jest.fn().mockResolvedValue(created),
          count: jest.fn().mockResolvedValue(0),
        },
      } as unknown as PrismaService;
      const fakeListing = {
        analyzeRoom: jest.fn().mockResolvedValue(undefined),
      } as unknown as FakeListingService;

      const dto = plainToInstance(CreateRoomDto, base);
      await createRoom(prisma, fakeListing, 'owner1', dto);

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            price: '3500000.00',
            electricityCost: '4000.00',
            waterCost: '100000.00',
            deposit: '3500000.00',
          }),
        }),
      );
    });
  });
});
