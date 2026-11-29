import { RoomType } from '@prisma/client';
import {
  DRAFT_DATA_NOTICE,
  FORBIDDEN_DRAFT_FIELDS,
  MAX_DRAFT_IMAGES,
  buildDraftPrompt,
  emptyDraft,
  matchAmenities,
  normalizeDraftArea,
  normalizeDraftType,
  parseDraftJson,
  stripForbiddenMentions,
  toRoomDraft,
  type AmenityCatalogEntry,
} from './rooms.draft';

/**
 * `FR-ROOM-012` / `ENG-038`: AI soạn **bản nháp** tin đăng từ ảnh.
 *
 * Trọng tâm test không phải "AI viết hay không" mà là hai luật an toàn:
 * `BR-ROOM-013` (máy đề xuất, người xác nhận) và `BR-ROOM-014` (không đoán giá,
 * không đoán địa chỉ).
 */
describe('rooms.draft (FR-ROOM-012)', () => {
  const catalog: AmenityCatalogEntry[] = [
    { id: 'a1', name: 'Điều hòa', value: 'ac' },
    { id: 'a2', name: 'Máy giặt', value: 'washing' },
    { id: 'a3', name: 'Giữ xe', value: 'parking' },
  ];

  // REQ: BR-ROOM-013 (mọi trường AI điền đều mang nhãn "gợi ý" + cần xác nhận)
  it('AC-ROOM-027: mọi trường AI đề xuất đều gắn suggested + needsConfirmation', () => {
    const draft = toRoomDraft(
      {
        title: 'Phòng 20m2 có cửa sổ thoáng, gần chợ Bến Thành',
        description:
          'Phòng sạch sẽ, có cửa sổ lớn đón nắng sáng, nền gạch mới, có chỗ để xe trong nhà.',
        type: 'room',
        area: 20,
        amenities: ['Điều hòa'],
      },
      catalog,
    );

    expect(draft.fields.length).toBeGreaterThan(0);
    for (const field of draft.fields) {
      expect(field.suggested).toBe(true);
      expect(field.needsConfirmation).toBe(true);
      expect(field.label.length).toBeGreaterThan(0);
    }
    expect(draft.aiUsed).toBe(true);
  });

  // REQ: BR-ROOM-014 (AI không được đoán giá, cọc, địa chỉ)
  it('AC-ROOM-028: giá, cọc và địa chỉ do AI trả về bị vứt, và luôn có lý do', () => {
    const draft = toRoomDraft(
      {
        title: 'Phòng trọ mới sửa, thoáng mát',
        price: 3500000,
        deposit: 3500000,
        address: '123 Nguyễn Huệ, Quận 1',
      },
      catalog,
    );

    const names = draft.fields.map((field) => field.field);
    expect(names).not.toContain('price');
    expect(names).not.toContain('address');
    expect(names).not.toContain('deposit');

    expect(draft.withheld.map((item) => item.field).sort()).toEqual(
      [...FORBIDDEN_DRAFT_FIELDS].sort(),
    );
    for (const item of draft.withheld) {
      expect(item.reason.length).toBeGreaterThan(10);
      expect(item.label.length).toBeGreaterThan(0);
    }
  });

  // REQ: BR-ROOM-014 (giá lọt vào mô tả cũng phải xoá)
  it('AC-ROOM-029: mức giá và số điện thoại trong mô tả bị xoá khỏi bản nháp', () => {
    const draft = toRoomDraft(
      {
        title: 'Phòng rộng rãi thoáng mát có cửa sổ',
        description:
          'Phòng 25m2, giá 3 triệu 5 một tháng, có điều hoà. Liên hệ 090 123 4567 để xem phòng.',
      },
      catalog,
    );

    const description = draft.fields.find(
      (field) => field.field === 'description',
    );
    // Mô tả ngắn đi sau khi bỏ giá/số điện thoại nên có thể bị loại; nếu còn thì
    // tuyệt đối không chứa giá hay số điện thoại.
    if (description) {
      const text = String(description.value);
      expect(text).not.toMatch(/3\s*triệu/i);
      expect(text).not.toMatch(/090/);
    }
    expect(draft.withheld.map((item) => item.field)).toContain('price');
  });

  it('stripForbiddenMentions bỏ giá, số điện thoại và giữ phần còn lại', () => {
    expect(stripForbiddenMentions('Phòng 4tr5, gọi 0912345678')).not.toMatch(
      /4tr5|0912345678/,
    );
    expect(stripForbiddenMentions('Có điều hoà và máy giặt')).toBe(
      'Có điều hoà và máy giặt',
    );
  });

  // REQ: BR-ROOM-013 (máy không dùng được thì trả bản nháp rỗng, KHÔNG đoán bừa)
  it('AC-ROOM-030: AI không trả về gì thì bản nháp rỗng và aiUsed = false', () => {
    const draft = toRoomDraft(null, catalog);
    expect(draft.fields).toEqual([]);
    expect(draft.aiUsed).toBe(false);
    expect(draft.withheld.length).toBe(FORBIDDEN_DRAFT_FIELDS.length);
  });

  // REQ: BR-DATA-011 (phải nói rõ ảnh được gửi ra ngoài)
  it('AC-ROOM-031: bản nháp luôn kèm câu thông báo gửi ảnh ra ngoài', () => {
    expect(toRoomDraft(null, catalog).notice).toBe(DRAFT_DATA_NOTICE);
    expect(emptyDraft().notice).toBe(DRAFT_DATA_NOTICE);
    expect(DRAFT_DATA_NOTICE).toContain('Google');
    expect(DRAFT_DATA_NOTICE).toContain('tự bấm đăng');
  });

  it('parseDraftJson đọc được JSON bọc trong lời dẫn và trả null khi rác', () => {
    expect(
      parseDraftJson('Đây là kết quả:\n```json\n{"title":"A"}\n```'),
    ).toEqual({ title: 'A' });
    expect(parseDraftJson('không có json')).toBeNull();
    expect(parseDraftJson('[1,2,3]')).toBeNull();
    expect(parseDraftJson('')).toBeNull();
  });

  it('normalizeDraftType chỉ nhận sáu loại phòng có trong enum', () => {
    expect(normalizeDraftType('room')).toBe(RoomType.room);
    expect(normalizeDraftType(' APARTMENT ')).toBe(RoomType.apartment);
    expect(normalizeDraftType('biệt thự')).toBeNull();
    expect(normalizeDraftType(7)).toBeNull();
  });

  it('normalizeDraftArea bỏ diện tích vô lý thay vì kẹp về biên', () => {
    expect(normalizeDraftArea(20)).toBe(20);
    expect(normalizeDraftArea('18,5')).toBe(19);
    expect(normalizeDraftArea(500)).toBeNull();
    expect(normalizeDraftArea(1)).toBeNull();
    expect(normalizeDraftArea('không rõ')).toBeNull();
  });

  it('matchAmenities chỉ nhận tên có trong danh mục thật', () => {
    expect(matchAmenities(['điều hòa', 'MÁY GIẶT', 'bể bơi'], catalog)).toEqual(
      ['Điều hòa', 'Máy giặt'],
    );
    expect(matchAmenities('Điều hòa', catalog)).toEqual([]);
  });

  it('buildDraftPrompt cấm nêu giá và địa chỉ, kèm danh mục tiện nghi', () => {
    const prompt = buildDraftPrompt(catalog);
    expect(prompt).toContain('KHÔNG nêu giá thuê');
    expect(prompt).toContain('KHÔNG nêu địa chỉ');
    expect(prompt).toContain('Điều hòa, Máy giặt, Giữ xe');
    expect(MAX_DRAFT_IMAGES).toBeGreaterThan(0);
  });
});
