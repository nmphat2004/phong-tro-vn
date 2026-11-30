/**
 * Kiểu **phản hồi** dùng chung giữa backend và web (`ENG-008`).
 *
 * **Vì sao đưa vào gói:** web định nghĩa lại `Room`/`Review` trong
 * `src/types/index.ts`, backend trả object dựng tay ở service. Hai bên không có
 * gì ràng buộc nhau, nên đổi tên một trường ở backend là web **vỡ lúc chạy** chứ
 * không phải lúc build. Đưa kiểu vào gói thì `tsc` bắt được ngay.
 *
 * **Chỉ kiểu, không logic:** gói này không được import Prisma hay Nest
 * (`packages/AGENTS.md`). Vì vậy các trường ở đây là kiểu **đã serialize** —
 * tiền là chuỗi, ngày là chuỗi ISO — đúng thứ đi qua JSON, không phải kiểu CSDL.
 */
import type { MoneyString } from './money';
import type { RoomStatus } from './room-status';

/**
 * Phần lõi của tin đăng mà **cả hai bên** đều dùng.
 *
 * Cố ý không liệt kê hết mọi trường: chỉ những trường mà web thật sự đọc và
 * backend thật sự trả. Trường nội bộ (ví dụ `deletedAt`, `fraudScore`) không
 * thuộc kiểu công khai.
 */
export interface RoomResponse {
  id: string;
  title: string;
  address: string;
  description?: string;
  price: MoneyString;
  electricityCost: MoneyString;
  waterCost: MoneyString;
  waterChargeType?: 'PER_M3' | 'PER_MONTH';
  deposit: MoneyString;
  status: RoomStatus;
  ownerId: string;
  area?: number;
  floor?: number;
  lat?: number;
  lng?: number;
  avgRating: number;
  reviewCount: number;
  createdAt?: string;
}

/**
 * Mức xác minh "đã thuê" (`BR-TRUST-001…003`), khớp **đúng** enum
 * `RentalVerification` trong `backend/prisma/schema.prisma`.
 *
 * Không có `REVOKED`: thu hồi dùng cột `revokedAt` (giữ vết) chứ không phải một
 * mức mới — thêm một giá trị enum cho việc đó sẽ mất thông tin "đã từng xác
 * minh tới mức nào".
 */
export const RENTAL_VERIFICATIONS = [
  'CONTACTED',
  'LANDLORD_CONFIRMED',
  'BOTH_CONFIRMED',
] as const;
export type RentalVerification = (typeof RENTAL_VERIFICATIONS)[number];

/** Phần lõi của một đánh giá mà cả hai bên đều dùng. */
export interface ReviewResponseCore {
  id: string;
  roomId: string;
  reviewerId: string;
  rating: number;
  comment?: string | null;
  isVerified: boolean;
  rentalVerification: RentalVerification;
  /** Có giá trị = đã thu hồi xác minh (`BR-TRUST-003`), giữ vết để đối chiếu. */
  revokedAt?: string | null;
  createdAt: string;
}
