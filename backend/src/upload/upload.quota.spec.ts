import { PrismaService } from 'src/prisma/prisma.service';
import {
  DAILY_UPLOAD_LIMIT,
  consumeUploadQuota,
  getUploadUsage,
  vnDayKey,
} from './upload.quota';

/**
 * `ENG-041` — hạn mức ảnh **theo tài khoản mỗi ngày**.
 *
 * Vì sao cần: `@Throttle` chỉ giới hạn 20 request/phút **mỗi IP**. Một tài khoản đổi
 * IP (mạng di động, VPN) vẫn đẩy được ảnh lên CDN trong nhiều giờ. Băng thông CDN là
 * tiền thật, và ảnh người lạ nằm trên tên miền của mình là rủi ro nội dung.
 */
describe('hạn mức ảnh theo tài khoản (ENG-041)', () => {
  function makePrisma(count: number) {
    return {
      uploadUsage: {
        upsert: jest.fn().mockResolvedValue({ count }),
        findUnique: jest.fn().mockResolvedValue({ count }),
      },
    } as unknown as PrismaService;
  }

  function makeEmptyPrisma() {
    return {
      uploadUsage: {
        upsert: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaService;
  }

  describe('vnDayKey', () => {
    /**
     * Ngày phải đổi lúc nửa đêm **giờ Việt Nam**. Dùng ngày UTC thì hạn mức reset
     * lúc 7 giờ sáng, chặn người dùng giữa buổi tối.
     */
    it('AC-UPLOAD-050: 20:00 UTC ngày 1 = 03:00 ngày 2 giờ VN', () => {
      const utc = new Date('2026-12-01T20:00:00Z');
      expect(vnDayKey(utc)).toBe('2026-12-02');
    });

    it('AC-UPLOAD-051: 16:59 UTC ngày 1 vẫn là ngày 1 giờ VN (23:59)', () => {
      const utc = new Date('2026-12-01T16:59:00Z');
      expect(vnDayKey(utc)).toBe('2026-12-01');
    });

    it('AC-UPLOAD-052: 17:00 UTC ngày 1 = 00:00 ngày 2 giờ VN', () => {
      const utc = new Date('2026-12-01T17:00:00Z');
      expect(vnDayKey(utc)).toBe('2026-12-02');
    });
  });

  describe('consumeUploadQuota', () => {
    it('AC-UPLOAD-053: trong hạn mức thì cho phép', async () => {
      const prisma = makePrisma(10);

      const result = await consumeUploadQuota(prisma, 'u1', 5);

      expect(result.allowed).toBe(true);
      expect(result.used).toBe(10);
      expect(result.limit).toBe(DAILY_UPLOAD_LIMIT);
    });

    it('AC-UPLOAD-054: vượt hạn mức thì chặn', async () => {
      const prisma = makePrisma(DAILY_UPLOAD_LIMIT + 1);

      const result = await consumeUploadQuota(prisma, 'u1', 5);

      expect(result.allowed).toBe(false);
    });

    it('AC-UPLOAD-055: đúng bằng hạn mức vẫn cho phép', async () => {
      const prisma = makePrisma(DAILY_UPLOAD_LIMIT);

      const result = await consumeUploadQuota(prisma, 'u1', 5);

      expect(result.allowed).toBe(true);
    });

    /**
     * `upsert` + `increment` nguyên tử: hai request đồng thời không được cùng đọc
     * một con số rồi cùng ghi đè (dùng findUnique rồi update sẽ đếm thiếu).
     */
    it('AC-UPLOAD-056: cộng dồn bằng increment, không ghi đè', async () => {
      const prisma = makePrisma(3);

      await consumeUploadQuota(prisma, 'u1', 5);

      const call = (prisma as unknown as { uploadUsage: { upsert: jest.Mock } })
        .uploadUsage.upsert.mock.calls[0][0] as {
        update: Record<string, unknown>;
      };
      expect(call.update.count).toEqual({ increment: 5 });
    });

    it('AC-UPLOAD-057: khoá theo userId + ngày giờ VN', async () => {
      const prisma = makePrisma(1);
      const now = new Date('2026-12-01T20:00:00Z');

      await consumeUploadQuota(prisma, 'u1', 1, now);

      const call = (prisma as unknown as { uploadUsage: { upsert: jest.Mock } })
        .uploadUsage.upsert.mock.calls[0][0] as {
        where: { userId_day: { userId: string; day: string } };
      };
      expect(call.where.userId_day.userId).toBe('u1');
      expect(call.where.userId_day.day).toBe('2026-12-02');
    });
  });

  describe('getUploadUsage', () => {
    it('AC-UPLOAD-058: chưa dùng gì thì used = 0, vẫn cho phép', async () => {
      const prisma = makeEmptyPrisma();

      const result = await getUploadUsage(prisma, 'u1');

      expect(result.used).toBe(0);
      expect(result.allowed).toBe(true);
    });

    it('AC-UPLOAD-059: đã đạt hạn mức thì allowed = false', async () => {
      const prisma = makePrisma(DAILY_UPLOAD_LIMIT);

      const result = await getUploadUsage(prisma, 'u1');

      expect(result.used).toBe(DAILY_UPLOAD_LIMIT);
      expect(result.allowed).toBe(false);
    });

    // Đọc hạn mức không được làm tăng bộ đếm
    it('AC-UPLOAD-060: đọc hạn mức KHÔNG ghi gì', async () => {
      const prisma = makeEmptyPrisma();

      await getUploadUsage(prisma, 'u1');

      expect(
        (prisma as unknown as { uploadUsage: { upsert: jest.Mock } })
          .uploadUsage.upsert,
      ).not.toHaveBeenCalled();
    });
  });
});
