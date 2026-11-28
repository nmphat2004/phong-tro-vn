import { moneyListToStatNumbers, moneyToStatNumber } from './money-stat';

/**
 * ENG-004 phần 2: quy đổi tiền sang số **chỉ để tính thống kê**, không dùng
 * cho số tiền ghi CSDL hay trả ra API (`BR-MONEY-001`, `BR-MONEY-002`).
 */
describe('money-stat (ENG-004)', () => {
  it('đọc được chuỗi thập phân Prisma trả ra', () => {
    expect(moneyToStatNumber('3500000.00')).toBe(3500000);
    expect(moneyToStatNumber('1234567.89')).toBe(1234567.89);
  });

  it('nhận cả số và chuỗi không phần lẻ', () => {
    expect(moneyToStatNumber(4000)).toBe(4000);
    expect(moneyToStatNumber('850000')).toBe(850000);
  });

  it('giá trị rỗng hoặc hỏng trả 0 thay vì NaN', () => {
    expect(moneyToStatNumber(null)).toBe(0);
    expect(moneyToStatNumber(undefined)).toBe(0);
    expect(moneyToStatNumber('')).toBe(0);
    expect(moneyToStatNumber('khong-phai-so')).toBe(0);
    expect(moneyToStatNumber('Infinity')).toBe(0);
  });

  it(' danh sách bỏ giá trị 0 và không hợp lệ', () => {
    expect(
      moneyListToStatNumbers(['3500000.00', 0, '0.00', null, '850000']),
    ).toEqual([3500000, 850000]);
  });

  it('không làm tròn: giữ nguyên phần lẻ để tính trung bình', () => {
    expect(moneyToStatNumber('0.01')).toBe(0.01);
  });
});
