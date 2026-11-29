import { RoomType } from '@prisma/client';

/**
 * AI soạn **bản nháp** tin đăng từ ảnh (`FR-ROOM-012`).
 *
 * **Bài toán:** chủ phòng lớn tuổi ngại gõ mô tả; tin đăng toàn "phòng đẹp giá
 * rẻ" không có thông tin dùng được.
 *
 * Hai luật định hình toàn bộ file này:
 * - `BR-ROOM-013` — **máy chỉ đề xuất, người duyệt** (`ADR-012`). Mọi trường do
 *   AI điền mang nhãn "gợi ý" và phải có chủ phòng xác nhận mới được lưu. Hàm ở
 *   đây **không** ghi gì vào CSDL và **không** tự đăng tin.
 * - `BR-ROOM-014` — AI **không được đoán giá**, **không được đoán địa chỉ**. Hai
 *   trường đó là chỗ người thuê bị lừa nhiều nhất, và mô hình không nhìn ảnh mà
 *   biết được giá thị trường hay số nhà.
 */

/**
 * Số ảnh tối đa cho một lần soạn — nhiều hơn thì vừa tốn token vừa không thêm
 * thông tin.
 */
export const MAX_DRAFT_IMAGES = 6;

/** Tên trường AI được phép đề xuất. */
export type DraftFieldName =
  | 'title'
  | 'description'
  | 'type'
  | 'area'
  | 'amenities';

/**
 * Trường AI **không** được đoán (`BR-ROOM-014`).
 *
 * Danh sách để nguyên ở đây thay vì chỉ dặn trong prompt: mô hình vẫn có thể
 * trả về `price` dù prompt cấm, và một lời dặn không phải là một luật.
 */
export const FORBIDDEN_DRAFT_FIELDS = ['price', 'address', 'deposit'] as const;

export type ForbiddenDraftField = (typeof FORBIDDEN_DRAFT_FIELDS)[number];

/** Nhãn hiển thị của từng trường — web dùng để vẽ hàng "gợi ý". */
export const DRAFT_FIELD_LABELS: Record<DraftFieldName, string> = {
  title: 'Tiêu đề',
  description: 'Mô tả',
  type: 'Loại phòng',
  area: 'Diện tích (m²)',
  amenities: 'Tiện nghi nhìn thấy trong ảnh',
};

/** Nhãn của trường bị cấm, để web nói rõ "cần bạn tự điền". */
export const FORBIDDEN_FIELD_LABELS: Record<ForbiddenDraftField, string> = {
  price: 'Giá thuê',
  address: 'Địa chỉ',
  deposit: 'Tiền cọc',
};

/** Một trường gợi ý trong bản nháp. */
export interface DraftField {
  field: DraftFieldName;
  label: string;
  value: string | number | string[];
  /** Luôn `true` (`BR-ROOM-013`): giá trị do máy nghĩ ra, chưa phải sự thật. */
  suggested: true;
  /** Luôn `true` (`BR-ROOM-013`): chủ phòng sửa/xác nhận rồi mới gửi `POST /rooms`. */
  needsConfirmation: true;
}

/** Trường hệ thống **không** điền, kèm lý do nói cho người dùng. */
export interface WithheldField {
  field: ForbiddenDraftField;
  label: string;
  reason: string;
}

/** Kết quả trả cho web. */
export interface RoomDraft {
  /** Trường AI đề xuất, đã lọc và đã chuẩn hoá. */
  fields: DraftField[];
  /** Trường không cho AI điền (`BR-ROOM-014`). */
  withheld: WithheldField[];
  /**
   * `false` khi chưa cấu hình khoá AI, AI lỗi, hoặc AI trả về chuỗi không đọc
   * được. Web phải nói rõ để chủ phòng không ngồi chờ.
   */
  aiUsed: boolean;
  /** `BR-DATA-011`: ảnh gửi ra ngoài — phải hiện nguyên văn cho người dùng. */
  notice: string;
}

/**
 * Câu nói bắt buộc hiển thị trước khi gửi ảnh (`BR-DATA-011`).
 *
 * Đặt ở backend để web và app dùng đúng một câu: chính sách dữ liệu mà mỗi màn
 * tự viết một kiểu thì không ai kiểm được.
 */
export const DRAFT_DATA_NOTICE =
  'Ảnh bạn chọn sẽ được gửi tới Google Gemini để máy đọc và gợi ý nội dung. ' +
  'Chỉ gửi ảnh phòng, không gửi ảnh có giấy tờ hay người thân. ' +
  'Máy chỉ soạn bản nháp — bạn sửa và tự bấm đăng.';

/** Diện tích hợp lý của một phòng trọ — ngoài dải này là mô hình đoán bừa. */
export const MIN_DRAFT_AREA = 5;
export const MAX_DRAFT_AREA = 200;

/** Tiêu đề dài hơn mức này thì phải cắt: cột `title` không phải chỗ viết mô tả. */
export const MAX_DRAFT_TITLE = 120;

/** Mô tả dài hơn mức này thì cắt — người dùng sửa tiếp, không nhồi cả bài. */
export const MAX_DRAFT_DESCRIPTION = 1200;

/** Tiện nghi trong danh mục (`Amenity`), dùng để ánh xạ lời AI nói về mã. */
export interface AmenityCatalogEntry {
  id: string;
  name: string;
  value: string;
}

/**
 * Dựng prompt gửi mô hình.
 *
 * Đưa **danh mục tiện nghi thật** vào prompt: để mô hình tự bịa tên tiện nghi
 * thì web không ánh xạ được sang `amenityId`, và chủ phòng phải chọn tay lại
 * từ đầu — mất hết công của tính năng.
 */
export function buildDraftPrompt(catalog: AmenityCatalogEntry[]): string {
  const amenityNames = catalog.map((item) => item.name).join(', ');

  return [
    'Bạn giúp chủ phòng trọ Việt Nam soạn BẢN NHÁP tin đăng từ ảnh chụp phòng.',
    '',
    'Hãy đọc các ảnh và trả về JSON duy nhất (không markdown, không giải thích thêm):',
    '{"title": "<tiêu đề 40-120 ký tự, tiếng Việt, mô tả đúng cái nhìn thấy>",',
    ' "description": "<mô tả 150-600 ký tự, chỉ nói điều thấy trong ảnh: diện tích, ánh sáng, nội thất, vệ sinh, cửa sổ, chỗ để xe>",',
    ' "type": "room|house|shared|apartment|mini|service",',
    ' "area": <số m² ước lượng, số nguyên>,',
    ' "amenities": [<chọn trong danh sách sau, đúng tên, chỉ chọn cái THẤY trong ảnh>]}',
    '',
    `Danh sách tiện nghi hợp lệ: ${amenityNames}`,
    '',
    'QUY TẮC BẮT BUỘC:',
    '- KHÔNG nêu giá thuê, tiền cọc, tiền điện, tiền nước dưới mọi hình thức.',
    '- KHÔNG nêu địa chỉ, số nhà, tên đường, số điện thoại.',
    '- KHÔNG suy đoán điều không thấy trong ảnh. Không chắc thì bỏ trống.',
    '- Không dùng từ quảng cáo sáo rỗng: "siêu rẻ", "đẹp tuyệt vời", "miễn phí".',
  ].join('\n');
}

/** Giá trị AI trả về sau khi đọc, chưa lọc — mọi trường đều có thể vắng. */
export interface RawDraft {
  title?: unknown;
  description?: unknown;
  type?: unknown;
  area?: unknown;
  amenities?: unknown;
  // `BR-ROOM-014`: khai báo để nhận ra mô hình trả về rồi **bỏ**, không dùng.
  price?: unknown;
  address?: unknown;
  deposit?: unknown;
}

/**
 * Đọc JSON trong câu trả lời của mô hình.
 *
 * Mô hình hay bọc JSON trong ```json … ``` hay thêm lời dẫn; lấy khối `{…}` đầu
 * tiên. Không đọc được thì trả `null` — bên gọi coi như AI không dùng được, và
 * **không** được đoán bừa thay mô hình.
 */
export function parseDraftJson(text: string): RawDraft | null {
  if (!text) return null;

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;

  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as RawDraft;
  } catch {
    return null;
  }
}

/**
 * Bỏ giá và số điện thoại khỏi văn bản AI viết (`BR-ROOM-014`).
 *
 * Prompt đã cấm, nhưng mô hình vẫn hay nhét "giá 3tr5" vào câu mô tả. Giá trong
 * mô tả là giá **không qua kiểm duyệt**, không nằm trong trường `price`, nên
 * người thuê đọc thấy một mức giá mà hệ thống không hề biết.
 */
export function stripForbiddenMentions(text: string): string {
  return text
    .replace(/(?:\+?84|0)(?:[\s.-]?)(?:\d[\s.-]?){8,10}\d/g, '')
    .replace(
      // "4tr5", "3tr", "4.5 triệu", "500 nghìn", "20k" — nhưng KHÔNG khớp "20 km"
      /\d+(?:[.,]\d+)?\s*(?:triệu|tr|nghìn|ngàn|k)\d*(?=[^\p{L}]|$)\s*(?:\/\s*(?:tháng|người))?/giu,
      '',
    )
    .replace(/\d{1,3}(?:[.,]\d{3}){2,}\s*(?:đ|vnd|đồng)?/giu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Chỉ nhận một trong sáu loại phòng có trong enum `RoomType`. */
export function normalizeDraftType(value: unknown): RoomType | null {
  if (typeof value !== 'string') return null;
  const candidate = value.trim().toLowerCase() as RoomType;
  return (Object.values(RoomType) as string[]).includes(candidate)
    ? candidate
    : null;
}

/**
 * Diện tích: số nguyên trong dải hợp lý.
 *
 * Ngoài dải thì **bỏ**, không kẹp về biên: mô hình đoán 500 m² cho một phòng
 * trọ là đoán sai, và kẹp thành 200 chỉ làm con số sai trông như thật.
 */
export function normalizeDraftArea(value: unknown): number | null {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseFloat(value.replace(',', '.'))
        : Number.NaN;
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed);
  if (rounded < MIN_DRAFT_AREA || rounded > MAX_DRAFT_AREA) return null;
  return rounded;
}

/**
 * Ánh xạ tên tiện nghi mô hình nói về **danh mục thật**.
 *
 * So không phân biệt hoa/thường và bỏ khoảng trắng thừa; tên không có trong
 * danh mục thì bỏ — web không có `amenityId` nào để gắn.
 */
export function matchAmenities(
  value: unknown,
  catalog: AmenityCatalogEntry[],
): string[] {
  if (!Array.isArray(value)) return [];

  const byName = new Map(
    catalog.map((item) => [item.name.trim().toLowerCase(), item.name]),
  );
  const matched = new Set<string>();

  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const key = raw
      .trim()
      .toLowerCase()
      .replace(/\s{2,}/g, ' ');
    const canonical = byName.get(key);
    if (canonical) matched.add(canonical);
  }

  return [...matched];
}

/** Cắt chuỗi về độ dài tối đa, ưu tiên cắt ở ranh giới từ. */
function clampText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
}

/**
 * Ghép những gì AI trả về thành bản nháp an toàn để trả cho web.
 *
 * `BR-ROOM-013`: mỗi trường ra đây đều `suggested` + `needsConfirmation`.
 * `BR-ROOM-014`: `price`/`address`/`deposit` của mô hình bị **vứt**, và mọi mức
 * giá hay số điện thoại lọt vào tiêu đề/mô tả đều bị xoá.
 */
export function toRoomDraft(
  raw: RawDraft | null,
  catalog: AmenityCatalogEntry[],
): RoomDraft {
  const fields: DraftField[] = [];

  // `BR-ROOM-014`: luôn nói rõ trường nào hệ thống cố ý không điền.
  const withheld: WithheldField[] = FORBIDDEN_DRAFT_FIELDS.map((field) => ({
    field,
    label: FORBIDDEN_FIELD_LABELS[field],
    reason:
      field === 'address'
        ? 'Máy không đọc được địa chỉ từ ảnh. Bạn tự điền để người thuê tìm đúng khu vực.'
        : 'Máy không được đoán tiền. Bạn tự điền để không ai bị báo sai giá.',
  }));

  const title =
    typeof raw?.title === 'string'
      ? clampText(stripForbiddenMentions(raw.title), MAX_DRAFT_TITLE)
      : '';
  if (title.length >= 10) {
    fields.push(fieldOf('title', title));
  }

  const description =
    typeof raw?.description === 'string'
      ? clampText(
          stripForbiddenMentions(raw.description),
          MAX_DRAFT_DESCRIPTION,
        )
      : '';
  if (description.length >= 30) {
    fields.push(fieldOf('description', description));
  }

  const type = normalizeDraftType(raw?.type);
  if (type) {
    fields.push(fieldOf('type', type));
  }

  const area = normalizeDraftArea(raw?.area);
  if (area !== null) {
    fields.push(fieldOf('area', area));
  }

  const amenities = matchAmenities(raw?.amenities, catalog);
  if (amenities.length > 0) {
    fields.push(fieldOf('amenities', amenities));
  }

  return {
    fields,
    withheld,
    aiUsed: fields.length > 0,
    notice: DRAFT_DATA_NOTICE,
  };
}

/** Một trường gợi ý — mọi lần tạo đều gắn đủ hai cờ của `BR-ROOM-013`. */
function fieldOf(
  field: DraftFieldName,
  value: string | number | string[],
): DraftField {
  return {
    field,
    label: DRAFT_FIELD_LABELS[field],
    value,
    suggested: true,
    needsConfirmation: true,
  };
}

/** Bản nháp rỗng khi AI không dùng được — vẫn kèm lý do và câu thông báo. */
export function emptyDraft(): RoomDraft {
  return {
    fields: [],
    withheld: FORBIDDEN_DRAFT_FIELDS.map((field) => ({
      field,
      label: FORBIDDEN_FIELD_LABELS[field],
      reason: 'Máy không điền trường này. Bạn tự điền giúp.',
    })),
    aiUsed: false,
    notice: DRAFT_DATA_NOTICE,
  };
}
