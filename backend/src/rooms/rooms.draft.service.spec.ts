import { BadRequestException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { AiService } from '../analytics/ai.service';
import { RoomDraftService } from './rooms.draft.service';
import { DRAFT_DATA_NOTICE } from './rooms.draft';

/**
 * `FR-ROOM-012` / `ENG-038` — tầng gọi mô hình của bộ soạn nháp.
 *
 * Ba điều phải giữ: (1) `BR-ROOM-013` không có đường nào tạo tin; (2) AI hỏng
 * thì trả bản nháp rỗng chứ không ném 500; (3) `BR-DATA-011` ảnh không được gửi
 * khi chưa có khoá, và ảnh nháp **không** lên Cloudinary.
 */
describe('RoomDraftService (FR-ROOM-012)', () => {
  const catalog = [
    { id: 'a1', name: 'Điều hòa', value: 'ac' },
    { id: 'a2', name: 'Máy giặt', value: 'washing' },
  ];

  function makePrisma() {
    return {
      amenity: { findMany: jest.fn().mockResolvedValue(catalog) },
      room: { create: jest.fn(), update: jest.fn() },
    };
  }

  function makeAi(available: boolean, reply: string | Error = '') {
    return {
      isAvailable: jest.fn().mockReturnValue(available),
      generateVision: jest.fn(() =>
        reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply),
      ),
    };
  }

  function fileOf(
    mimeType = 'image/jpeg',
    buffer = Buffer.from('ảnh-gia'),
  ): Express.Multer.File {
    return { mimetype: mimeType, buffer } as Express.Multer.File;
  }

  function serviceOf(prisma: object, ai: object) {
    return new RoomDraftService(
      prisma as PrismaService,
      ai as unknown as AiService,
    );
  }

  // REQ: BR-ROOM-013 (AI đề xuất đúng những gì đọc được)
  it('AC-ROOM-034: đọc JSON của mô hình thành trường gợi ý kèm cờ xác nhận', async () => {
    const prisma = makePrisma();
    const ai = makeAi(
      true,
      JSON.stringify({
        title: 'Phòng 20m2 có cửa sổ, gần chợ Bến Thành',
        description:
          'Phòng sạch, nắng sáng, nền gạch mới, để xe trong nhà, phù hợp người đi làm.',
        type: 'room',
        area: 20,
        amenities: ['điều hòa'],
      }),
    );

    const draft = await serviceOf(prisma, ai).draftFromImages([fileOf()]);

    expect(draft.aiUsed).toBe(true);
    expect(draft.fields.map((field) => field.field)).toEqual(
      expect.arrayContaining([
        'title',
        'description',
        'type',
        'area',
        'amenities',
      ]),
    );
    for (const field of draft.fields) {
      expect(field.needsConfirmation).toBe(true);
    }
    // `BR-ROOM-014`: dù mô hình không trả giá, danh sách "không điền" vẫn có
    expect(draft.withheld.map((item) => item.field)).toContain('price');
    expect(ai.generateVision).toHaveBeenCalledTimes(1);
  });

  // REQ: BR-ROOM-013 / ADR-012 (route soạn nháp TUYỆT ĐỐI không ghi tin)
  it('AC-ROOM-035: soạn nháp không ghi vào CSDL, không tạo tin', async () => {
    const prisma = makePrisma();
    const ai = makeAi(true, '{"title":"Phòng thoáng mát có cửa sổ"}');

    await serviceOf(prisma, ai).draftFromImages([fileOf()]);

    expect(prisma.room.create).not.toHaveBeenCalled();
    expect(prisma.room.update).not.toHaveBeenCalled();
  });

  // REQ: BR-DATA-011 (chưa cấu hình khoá thì không gửi ảnh đi)
  it('AC-ROOM-036: chưa cấu hình khoá AI thì trả bản nháp rỗng, không gọi mô hình', async () => {
    const prisma = makePrisma();
    const ai = makeAi(false);

    const draft = await serviceOf(prisma, ai).draftFromImages([fileOf()]);

    expect(draft.aiUsed).toBe(false);
    expect(draft.fields).toEqual([]);
    expect(draft.notice).toBe(DRAFT_DATA_NOTICE);
    expect(ai.generateVision).not.toHaveBeenCalled();
  });

  // REQ: BR-ROOM-013 (AI lỗi không được chặn đường đăng tin)
  it('AC-ROOM-037: mô hình ném lỗi thì vẫn trả bản nháp rỗng, không 500', async () => {
    const prisma = makePrisma();
    const ai = makeAi(true, new Error('429 hết hạn mức'));

    const draft = await serviceOf(prisma, ai).draftFromImages([fileOf()]);

    expect(draft.aiUsed).toBe(false);
    expect(draft.fields).toEqual([]);
  });

  it('AC-ROOM-038: không có ảnh hoặc quá số ảnh cho phép thì từ chối 400', async () => {
    const prisma = makePrisma();
    const ai = makeAi(true, '{}');
    const service = serviceOf(prisma, ai);

    await expect(service.draftFromImages([])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      service.draftFromImages(Array.from({ length: 7 }, () => fileOf())),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('AC-ROOM-039: định dạng ảnh không nhận thì từ chối 400, không gửi mô hình', async () => {
    const prisma = makePrisma();
    const ai = makeAi(true, '{}');

    await expect(
      serviceOf(prisma, ai).draftFromImages([fileOf('application/pdf')]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ai.generateVision).not.toHaveBeenCalled();
  });

  it('AC-ROOM-040: mô hình trả chuỗi không phải JSON thì aiUsed = false', async () => {
    const prisma = makePrisma();
    const ai = makeAi(true, 'Xin lỗi, tôi không xem được ảnh này.');

    const draft = await serviceOf(prisma, ai).draftFromImages([fileOf()]);

    expect(draft.aiUsed).toBe(false);
    expect(draft.fields).toEqual([]);
  });
});
