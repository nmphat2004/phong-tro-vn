import { CAPABILITIES, can, canAny, capabilitiesOf } from './capabilities';

/**
 * ENG-009: phân quyền theo năng lực (`ADR-011`). `Role` chỉ là nguồn cấp năng
 * lực mặc định cho tới khi `User.capabilities` có cột trong CSDL.
 */
describe('capabilities (ENG-009)', () => {
  it('AC-AUTH-005: người thuê không có năng lực đăng tin', () => {
    const renter = { role: 'RENTER' };

    expect(can(renter, CAPABILITIES.ROOM_REPORT)).toBe(true);
    expect(can(renter, CAPABILITIES.REVIEW_CREATE)).toBe(true);
    expect(can(renter, CAPABILITIES.ROOM_CREATE)).toBe(false);
    expect(can(renter, CAPABILITIES.ROOM_MODERATE)).toBe(false);
  });

  it('chủ phòng đăng/sửa/xoá được tin của mình nhưng không kiểm duyệt', () => {
    const landlord = { role: 'LANDLORD' };

    expect(can(landlord, CAPABILITIES.ROOM_CREATE)).toBe(true);
    expect(can(landlord, CAPABILITIES.ROOM_UPDATE_OWN)).toBe(true);
    expect(can(landlord, CAPABILITIES.ROOM_CHANGE_OWN_STATUS)).toBe(true);
    expect(can(landlord, CAPABILITIES.ROOM_DELETE_ANY)).toBe(false);
    expect(can(landlord, CAPABILITIES.USER_BAN)).toBe(false);
  });

  it('quản trị có toàn bộ năng lực kiểm duyệt', () => {
    const admin = { role: 'ADMIN' };

    expect(can(admin, CAPABILITIES.ROOM_MODERATE)).toBe(true);
    expect(can(admin, CAPABILITIES.REVIEW_MODERATE)).toBe(true);
    expect(can(admin, CAPABILITIES.USER_BAN)).toBe(true);
    expect(can(admin, CAPABILITIES.ROOM_DELETE_ANY)).toBe(true);
  });

  // ADR-011: cột capabilities thắng Role khi đã có
  it('AC-AUTH-006: cột capabilities được ưu tiên hơn Role', () => {
    const moderator = {
      role: 'RENTER',
      capabilities: [CAPABILITIES.ROOM_MODERATE],
    };

    expect(can(moderator, CAPABILITIES.ROOM_MODERATE)).toBe(true);
    expect(can(moderator, CAPABILITIES.ROOM_REPORT)).toBe(false);
  });

  it('mảng capabilities rỗng thì rơi về Role', () => {
    const user = { role: 'LANDLORD', capabilities: [] };

    expect(capabilitiesOf(user)).toContain(CAPABILITIES.ROOM_CREATE);
  });

  it('thiếu role coi như người thuê, không ném lỗi', () => {
    expect(can({}, CAPABILITIES.ROOM_REPORT)).toBe(true);
    expect(can({}, CAPABILITIES.ROOM_MODERATE)).toBe(false);
    expect(can({ role: null }, CAPABILITIES.ROOM_CREATE)).toBe(false);
  });

  it('canAny đúng khi chỉ cần một trong các năng lực', () => {
    const landlord = { role: 'LANDLORD' };

    expect(
      canAny(landlord, [CAPABILITIES.ROOM_CREATE, CAPABILITIES.USER_BAN]),
    ).toBe(true);
    expect(
      canAny(landlord, [CAPABILITIES.USER_BAN, CAPABILITIES.STATS_READ]),
    ).toBe(false);
  });
});
