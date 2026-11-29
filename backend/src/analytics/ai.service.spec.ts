import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';

describe('AiService (ENG-012)', () => {
  const makeConfig = (values: Record<string, string | undefined>) =>
    ({
      get: jest.fn((key: string) => values[key]),
    }) as unknown as ConfigService;

  it('does not throw in constructor when GEMINI_API_KEY and GEMINI_API_KEY_BACKUP are missing', () => {
    expect(() => new AiService(makeConfig({}))).not.toThrow();
  });

  it('returns empty string from generateText when no API keys are configured', async () => {
    const service = new AiService(makeConfig({}));
    const result = await service.generateText('Xin chào');
    expect(result).toBe('');
  });

  // REQ: FR-ROOM-012 (chỗ gọi phải biết AI có dùng được không để báo cho người dùng)
  it('AC-ROOM-032: isAvailable false khi không có khoá, true khi có khoá', () => {
    expect(new AiService(makeConfig({})).isAvailable()).toBe(false);
    expect(
      new AiService(makeConfig({ GEMINI_API_KEY: 'khoa-gia' })).isAvailable(),
    ).toBe(true);
  });

  // REQ: FR-ROOM-012, BR-DATA-011 (chưa có khoá thì không gửi ảnh đi đâu cả)
  it('AC-ROOM-033: generateVision trả chuỗi rỗng khi chưa cấu hình khoá', async () => {
    const service = new AiService(makeConfig({}));
    const result = await service.generateVision('Đọc ảnh này', [
      { mimeType: 'image/jpeg', base64: 'ZmFrZQ==' },
    ]);
    expect(result).toBe('');
  });

  it('generateVision trả rỗng khi không có ảnh nào, kể cả lúc có khoá', async () => {
    const service = new AiService(makeConfig({ GEMINI_API_KEY: 'khoa-gia' }));
    await expect(service.generateVision('Đọc ảnh này', [])).resolves.toBe('');
  });
});
