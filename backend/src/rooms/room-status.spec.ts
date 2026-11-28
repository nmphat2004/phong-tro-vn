import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { canOwnerChangeStatus } from './room-status';
import { changeOwnerRoomStatus } from './rooms.write';

/**
 * ENG-010: chủ phòng đổi trạng thái tin của mình theo bảng chuyển ở
 * `BR-ROOM-005`; trước đây web gửi `status` qua `PUT /rooms/:id` mà backend
 * bóc mất nên báo "thành công" mà không đổi gì.
 */
describe('changeOwnerRoomStatus (ENG-010)', () => {
  function makePrisma(from: string, ownerId = 'owner1') {
    const prisma = {
      room: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'room1',
          ownerId,
          status: from,
        }),
        update: jest
          .fn()
          .mockImplementation(({ data }: { data: { status: string } }) =>
            Promise.resolve({ id: 'room1', status: data.status }),
          ),
      },
    };
    return prisma as unknown as PrismaService & {
      room: { findUnique: jest.Mock; update: jest.Mock };
    };
  }

  describe('canOwnerChangeStatus', () => {
    // REQ: BR-ROOM-005 (bảng chuyển trạng thái)
    it('AC-ROOM-011: chủ được ẩn/hiện tin và đánh dấu đã cho thuê', () => {
      expect(canOwnerChangeStatus('AVAILABLE', 'HIDDEN')).toBe(true);
      expect(canOwnerChangeStatus('HIDDEN', 'AVAILABLE')).toBe(true);
      expect(canOwnerChangeStatus('AVAILABLE', 'RENTED')).toBe(true);
    });

    it('không được tự gỡ RENTED về AVAILABLE (cần admin)', () => {
      expect(canOwnerChangeStatus('RENTED', 'AVAILABLE')).toBe(false);
      expect(canOwnerChangeStatus('RENTED', 'HIDDEN')).toBe(false);
    });

    it('không được tự đặt PENDING hoặc tự duyệt tin đang chờ', () => {
      expect(canOwnerChangeStatus('AVAILABLE', 'PENDING')).toBe(false);
      expect(canOwnerChangeStatus('PENDING', 'AVAILABLE')).toBe(false);
    });
  });

  describe('changeOwnerRoomStatus', () => {
    it('AVAILABLE → HIDDEN ghi được trạng thái mới', async () => {
      const prisma = makePrisma('AVAILABLE');

      const result = await changeOwnerRoomStatus(
        prisma,
        'room1',
        'owner1',
        'HIDDEN',
      );

      expect(prisma.room.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'room1' },
          data: { status: 'HIDDEN' },
        }),
      );
      expect(result).toEqual({ id: 'room1', status: 'HIDDEN' });
    });

    it('AVAILABLE → RENTED ghi được trạng thái mới', async () => {
      const prisma = makePrisma('AVAILABLE');

      await changeOwnerRoomStatus(prisma, 'room1', 'owner1', 'RENTED');

      expect(prisma.room.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'RENTED' } }),
      );
    });

    // Ca lỗi chính của PIT-104: web báo thành công nhưng không đổi gì
    it('AC-ROOM-012: RENTED → AVAILABLE bị từ chối kèm thông điệp tiếng Việt', async () => {
      const prisma = makePrisma('RENTED');

      await expect(
        changeOwnerRoomStatus(prisma, 'room1', 'owner1', 'AVAILABLE'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.room.update).not.toHaveBeenCalled();
    });

    it('chuyển sang chính trạng thái hiện tại là no-op, không ghi', async () => {
      const prisma = makePrisma('HIDDEN');

      await changeOwnerRoomStatus(prisma, 'room1', 'owner1', 'HIDDEN');

      expect(prisma.room.update).not.toHaveBeenCalled();
    });

    it('người không phải chủ phòng thì Forbidden', async () => {
      const prisma = makePrisma('AVAILABLE');

      await expect(
        changeOwnerRoomStatus(prisma, 'room1', 'nguoi-khac', 'HIDDEN'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.room.update).not.toHaveBeenCalled();
    });
  });
});
