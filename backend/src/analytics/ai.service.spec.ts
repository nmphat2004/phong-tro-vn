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
});
