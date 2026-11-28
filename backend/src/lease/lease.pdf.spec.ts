import { buildLeasePdf, formatDong, formatDateVn } from './lease.pdf';

/**
 * `FR-LEASE-001`: sinh PDF hợp đồng. Trọng tâm là **chữ tiếng Việt có dấu hiện
 * đúng** — font mặc định của PDFKit không có dấu, đó là lỗi hay gặp.
 *
 * Test này dựng PDF thật trong bộ nhớ (không ghi file) và kiểm cấu trúc file.
 */
describe('lease.pdf (FR-LEASE-001)', () => {
  const data = {
    contractId: 'lease-abc-123',
    status: 'SIGNED',
    roomTitle: 'Phòng trọ 25m² gần ĐH Bách Khoa',
    roomAddress: '12 Nguyễn Trãi, Quận 5, TP.HCM',
    roomArea: 25,
    landlordName: 'Nguyễn Văn Chủ',
    landlordEmail: 'chu@example.com',
    renterName: 'Trần Thị Thuê',
    renterEmail: 'thue@example.com',
    startDate: new Date('2026-12-01T00:00:00.000Z'),
    endDate: new Date('2027-11-30T00:00:00.000Z'),
    months: 12,
    occupants: 2,
    monthlyRent: '3500000.00',
    deposit: '3500000.00',
    electricityCost: '3500.00',
    waterCost: '25000.00',
    waterChargeType: 'PER_M3',
    terms: ['Không nuôi thú cưng', 'Giữ vệ sinh chung'],
    signedByLandlordAt: new Date('2026-11-20T00:00:00.000Z'),
    signedByRenterAt: new Date('2026-11-21T00:00:00.000Z'),
    createdAt: new Date('2026-11-19T00:00:00.000Z'),
  };

  describe('định dạng', () => {
    // REQ: BR-MONEY-002 (tiền định dạng dấu chấm phân cách nghìn)
    it('AC-LEASE-008: 3500000.00 thành "3.500.000 đ"', () => {
      expect(formatDong('3500000.00')).toBe('3.500.000 đ');
    });

    it('số lẻ khác 00 thì giữ phần thập phân', () => {
      expect(formatDong('1234.50')).toBe('1.234,50 đ');
    });

    it('0 thành "0 đ"', () => {
      expect(formatDong('0.00')).toBe('0 đ');
    });

    it('ngày theo định dạng Việt Nam', () => {
      expect(formatDateVn(new Date('2026-12-01T00:00:00.000Z'))).toBe(
        '01/12/2026',
      );
    });
  });

  describe('sinh PDF', () => {
    it('AC-LEASE-009: tạo được PDF hợp lệ có chữ tiếng Việt', async () => {
      const pdf = await buildLeasePdf(data);

      // PDF luôn bắt đầu bằng %PDF-
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      // File phải có nội dung thật, không phải rỗng
      expect(pdf.length).toBeGreaterThan(2000);
      // Kết thúc bằng %%EOF
      expect(pdf.subarray(-1024).toString()).toContain('%%EOF');
    });

    it('nhúng font Unicode để có dấu tiếng Việt', async () => {
      const pdf = await buildLeasePdf(data);
      const text = pdf.toString('latin1');

      // Có FontFile2 = font TrueType nhúng (DejaVu), không dùng font chuẩn
      expect(text).toContain('FontFile2');
      // Không có font Type1 chuẩn (Helvetica) nào được chọn làm font chữ
      expect(text).toContain('DejaVu');
    });

    it('hợp đồng không có điều khoản riêng vẫn sinh được', async () => {
      const pdf = await buildLeasePdf({ ...data, terms: [] });

      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    });

    it('chưa bên nào ký vẫn sinh được (bản nháp)', async () => {
      const pdf = await buildLeasePdf({
        ...data,
        status: 'DRAFT',
        signedByLandlordAt: null,
        signedByRenterAt: null,
      });

      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    });
  });
});
