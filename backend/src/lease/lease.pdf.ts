import { existsSync } from 'node:fs';
import { join } from 'node:path';
import PDFDocument from 'pdfkit';

/**
 * Sinh PDF hợp đồng thuê tiếng Việt (`FR-LEASE-001`).
 *
 * Font: dùng DejaVu Sans đóng gói ở `backend/assets/fonts` (giấy phép tự do,
 * cho phép phân phối lại) thay vì font hệ thống — font hệ thống khác nhau giữa
 * Windows và Linux CI, và font mặc định của PDFKit **không có dấu tiếng Việt**.
 *
 * `BR-LEASE-007`: mẫu hợp đồng phải có câu nói rõ đây không thay thế tư vấn
 * pháp lý.
 * `BR-LEASE-008`: mọi số tiền lấy từ hợp đồng (đã chép từ `Room`), không nhận
 * từ tham số hàm này.
 */

const FONT_DIR = join(__dirname, '..', '..', 'assets', 'fonts');
const FONT_REGULAR = join(FONT_DIR, 'DejaVuSans.ttf');
const FONT_BOLD = join(FONT_DIR, 'DejaVuSans-Bold.ttf');

/** Câu miễn trừ bắt buộc trên mọi hợp đồng (`BR-LEASE-007`). */
export const LEGAL_DISCLAIMER =
  'Mẫu hợp đồng này do hệ thống Phòng Trọ VN cung cấp để tham khảo, ' +
  'KHÔNG thay thế tư vấn pháp lý. Hai bên tự chịu trách nhiệm về nội dung ' +
  'thoả thuận và nên tham khảo ý kiến luật sư trước khi ký.';

/** Câu ghi nhận nguyên tắc không giữ tiền (`ADR-019`, `BR-LEASE-006`). */
export const NO_ESCROW_NOTICE =
  'Phòng Trọ VN không giữ tiền cọc và không chuyển tiền. Việc đánh dấu "đã ký" ' +
  'chỉ ghi nhận hai bên đã thoả thuận, không phải bằng chứng thanh toán.';

export interface LeasePdfData {
  contractId: string;
  status: string;
  roomTitle: string;
  roomAddress: string;
  roomArea: number | null;
  landlordName: string;
  landlordEmail: string;
  renterName: string;
  renterEmail: string;
  startDate: Date;
  endDate: Date;
  months: number;
  occupants: number;
  /** Đã là chuỗi thập phân (`BR-MONEY-002`) — PDF không tự đổi đơn vị. */
  monthlyRent: string;
  deposit: string;
  electricityCost: string;
  waterCost: string;
  waterChargeType: string;
  terms: string[];
  signedByLandlordAt: Date | null;
  signedByRenterAt: Date | null;
  createdAt: Date;
}

/** `3.500.000 đ` từ chuỗi thập phân, không qua `Number()` để tính toán. */
export function formatDong(decimalString: string): string {
  const [whole, fraction = '00'] = decimalString.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return fraction === '00' ? `${grouped} đ` : `${grouped},${fraction} đ`;
}

/** `01/01/2026` theo `Asia/Ho_Chi_Minh`. */
export function formatDateVn(date: Date): string {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  return parts;
}

/** Đơn vị của tiền nước theo `WaterChargeType`. */
function waterUnit(waterChargeType: string): string {
  return waterChargeType === 'PER_MONTH' ? '/tháng' : '/m³';
}

/**
 * Vẽ nội dung hợp đồng lên `doc`. Tách khỏi phần tạo stream để test gọi được
 * mà không cần ghi file.
 */
export function renderLeasePdf(
  doc: PDFKit.PDFDocument,
  data: LeasePdfData,
): void {
  doc.font(FONT_REGULAR);

  // --- Tiêu đề ---
  doc.font(FONT_BOLD).fontSize(18).text('HỢP ĐỒNG THUÊ PHÒNG TRỌ', {
    align: 'center',
  });
  doc.moveDown(0.3);
  doc.font(FONT_REGULAR).fontSize(9).text(`Mã hợp đồng: ${data.contractId}`, {
    align: 'center',
  });
  doc.text(`Lập ngày ${formatDateVn(data.createdAt)}`, { align: 'center' });
  doc.moveDown(1);

  // --- Các bên ---
  doc.font(FONT_BOLD).fontSize(12).text('BÊN CHO THUÊ (BÊN A)');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.text(`Họ tên: ${data.landlordName}`);
  doc.text(`Email: ${data.landlordEmail}`);
  doc.moveDown(0.5);

  doc.font(FONT_BOLD).fontSize(12).text('BÊN THUÊ (BÊN B)');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.text(`Họ tên: ${data.renterName}`);
  doc.text(`Email: ${data.renterEmail}`);
  doc.moveDown(1);

  // --- Thông tin phòng ---
  doc.font(FONT_BOLD).fontSize(12).text('ĐIỀU 1. PHÒNG THUÊ');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.text(`Tên tin đăng: ${data.roomTitle}`);
  doc.text(`Địa chỉ: ${data.roomAddress}`);
  if (data.roomArea) doc.text(`Diện tích: ${data.roomArea} m²`);
  doc.text(`Số người ở theo hợp đồng: ${data.occupants}`);
  doc.moveDown(1);

  // --- Điều 2: Thời hạn ---
  doc.font(FONT_BOLD).fontSize(12).text('ĐIỀU 2. THỜI HẠN THUÊ');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.text(
    `Từ ngày ${formatDateVn(data.startDate)} đến ngày ${formatDateVn(data.endDate)} ` +
      `(tổng ${data.months} tháng).`,
  );
  doc.moveDown(1);

  // --- Điều 3: Tiền ---
  doc.font(FONT_BOLD).fontSize(12).text('ĐIỀU 3. GIÁ THUÊ VÀ TIỀN CỌC');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.text(`Tiền thuê: ${formatDong(data.monthlyRent)} mỗi tháng.`);
  doc.text(`Tiền cọc: ${formatDong(data.deposit)}.`);
  doc.text(`Đơn giá điện: ${formatDong(data.electricityCost)}/kWh.`);
  doc.text(
    `Đơn giá nước: ${formatDong(data.waterCost)}${waterUnit(data.waterChargeType)}.`,
  );
  doc.moveDown(0.5);
  doc.fontSize(9).text(NO_ESCROW_NOTICE, { align: 'justify' });
  doc.moveDown(1);

  // --- Điều 4: Điều khoản riêng ---
  if (data.terms.length > 0) {
    doc.font(FONT_BOLD).fontSize(12).text('ĐIỀU 4. ĐIỀU KHOẢN RIÊNG HAI BÊN');
    doc.font(FONT_REGULAR).fontSize(10);
    data.terms.forEach((term, index) => {
      doc.text(`${index + 1}. ${term}`);
    });
    doc.moveDown(1);
  }

  // --- Chữ ký ---
  doc.font(FONT_BOLD).fontSize(12).text('CHỮ KÝ');
  doc.font(FONT_REGULAR).fontSize(10);
  doc.moveDown(0.3);

  const landlordSigned = data.signedByLandlordAt
    ? `Đã xác nhận trên hệ thống ngày ${formatDateVn(data.signedByLandlordAt)}`
    : 'Chưa xác nhận trên hệ thống';
  const renterSigned = data.signedByRenterAt
    ? `Đã xác nhận trên hệ thống ngày ${formatDateVn(data.signedByRenterAt)}`
    : 'Chưa xác nhận trên hệ thống';

  doc.text(`Bên A (chủ phòng): ${data.landlordName}`);
  doc.fontSize(9).text(landlordSigned);
  doc.moveDown(1);
  doc.fontSize(10).text(`Bên B (người thuê): ${data.renterName}`);
  doc.fontSize(9).text(renterSigned);
  doc.moveDown(1.5);

  // --- Miễn trừ ---
  doc.fontSize(8).fillColor('#555555').text(LEGAL_DISCLAIMER, {
    align: 'justify',
  });
}

/** Sinh PDF vào bộ nhớ, trả `Buffer` để controller gửi thẳng. */
export function buildLeasePdf(data: LeasePdfData): Promise<Buffer> {
  if (!existsSync(FONT_REGULAR) || !existsSync(FONT_BOLD)) {
    throw new Error(
      `Thiếu font DejaVu tại ${FONT_DIR}. Chạy "npm install" để lấy dejavu-fonts-ttf.`,
    );
  }

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 60, right: 60 },
      info: {
        Title: 'Hợp đồng thuê phòng trọ',
        Author: 'Phòng Trọ VN',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      renderLeasePdf(doc, data);
      doc.end();
    } catch (error) {
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
