import { extractDistrict } from './rooms.district';

/**
 * Tách quận từ địa chỉ tự do (`FR-MONEY-003`).
 *
 * **Vì sao phải cẩn thận:** gán sai quận thì so sai mặt bằng điện nước — người
 * thuê ở Quận 1 bị so với giá ở Gò Vấp (rẻ hơn nhiều) và tưởng mình bị thu cao
 * oan, hoặc ngược lại. Không đoán được thì trả `null`, **không đoán bừa**.
 */
describe('extractDistrict (FR-MONEY-003)', () => {
  it('AC-DISTRICT-001: tách được "Quận 1" trong địa chỉ đầy đủ', () => {
    expect(extractDistrict('52 Nam Kỳ Khởi Nghĩa, Quận 1, TP.HCM')).toBe(
      'Quận 1',
    );
  });

  it('tách được quận có tên chữ', () => {
    expect(extractDistrict('123 Đường số 7, Quận Gò Vấp, TP.HCM')).toBe(
      'Quận Gò Vấp',
    );
  });

  it('tách được "Huyện"', () => {
    expect(extractDistrict('Ấp 3, Huyện Bình Chánh, TP.HCM')).toBe(
      'Huyện Bình Chánh',
    );
  });

  it('tách được "Thị xã"', () => {
    expect(extractDistrict('Khu phố 2, Thị xã Dĩ An, Bình Dương')).toBe(
      'Thị xã Dĩ An',
    );
  });

  // Địa chỉ không có quận thì không đoán
  it('AC-DISTRICT-002: địa chỉ không có quận thì trả null', () => {
    expect(extractDistrict('123 Đường Lê Lợi, TP.HCM')).toBeNull();
  });

  // Cấp thành phố không dùng làm đơn vị so mặt bằng — nó quá rộng
  it('AC-DISTRICT-003: "Thành phố Hồ Chí Minh" ở cuối KHÔNG bị lấy làm quận', () => {
    expect(
      extractDistrict(
        '52 Nam Kỳ Khởi Nghĩa, Phường Bến Nghé, Thành phố Hồ Chí Minh',
      ),
    ).toBeNull();
  });

  it('địa chỉ rỗng hoặc null thì trả null', () => {
    expect(extractDistrict(null)).toBeNull();
    expect(extractDistrict('')).toBeNull();
    expect(extractDistrict('   ')).toBeNull();
  });

  // "Quận" đứng ngay đầu chuỗi vẫn phải tách được
  it('quận ở đầu địa chỉ vẫn tách được', () => {
    expect(extractDistrict('Quận 3, TP.HCM')).toBe('Quận 3');
  });

  it('chuẩn hoá khoảng trắng thừa', () => {
    expect(extractDistrict('12 Lê Lợi,  Quận   1 , TP.HCM')).toBe('Quận 1');
  });

  it('tách được "Thành phố Thủ Đức" (thành phố thuộc TP.HCM)', () => {
    // Thủ Đức là cấp quận của TP.HCM, không phải cấp thành phố trực thuộc TW
    const result = extractDistrict('45 Võ Văn Ngân, Thành phố Thủ Đức, TP.HCM');
    expect(result).toBe('Thành phố Thủ Đức');
  });
});
