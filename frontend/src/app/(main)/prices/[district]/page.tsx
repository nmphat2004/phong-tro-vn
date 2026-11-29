// SCR:ANALYTICS-04
// REQ: FR-MONEY-003 (chuẩn đơn giá điện nước theo quận), BR-MONEY-011 (chỉ công
// bố khi n≥30 hộ), BR-DATA-009 (số tổng hợp, không truy ngược về hộ nào),
// ADR-012 (máy chỉ cho số tham khảo — người dùng tự quyết)
import Link from 'next/link';
import type { Metadata } from 'next';
import { ElectricityPriceCard, WaterPriceCard } from './_components/price-cards';

/**
 * Mặt bằng giá và điện nước theo quận (`SCR-ANALYTICS-04`).
 *
 * **Vì sao cần màn này:** `GET /analytics/utility-benchmark` đã có từ lâu và công
 * khai (không cần đăng nhập), nhưng **không có trang nào hiện nó**. Người thuê
 * phải tin lời chủ phòng về đơn giá điện nước — đúng thứ mà `FR-MONEY-003` muốn
 * chấm dứt: biết mặt bằng **trước khi** hỏi.
 *
 * Trang công khai, không cần đăng nhập: người đang tìm phòng cần thấy con số này
 * trước khi liên hệ. Yêu cầu đăng nhập chỉ làm họ bỏ đi.
 */
interface PricesPageProps {
	params: Promise<{ district: string }>;
}

export async function generateMetadata({
	params,
}: PricesPageProps): Promise<Metadata> {
	const { district } = await params;
	const name = decodeURIComponent(district);
	return {
		title: `Mặt bằng giá điện nước ${name}`,
		description: `Đơn giá điện, nước phổ biến tại ${name} để so trước khi thuê phòng.`,
	};
}

export default async function PricesPage({ params }: PricesPageProps) {
	const { district } = await params;
	// Tên quận trên URL đã mã hoá (có dấu cách, dấu tiếng Việt)
	const districtName = decodeURIComponent(district);

	return (
		<div className='mx-auto max-w-4xl px-4 py-8'>
			<div className='mb-6'>
				<h1 className='text-2xl font-bold'>{districtName}</h1>
				<p className='mt-1 text-sm text-muted-foreground'>
					Xem mặt bằng giá điện và nước của quận này để so trước khi hỏi chủ
					phòng.
				</p>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<ElectricityPriceCard district={districtName} />
				<WaterPriceCard district={districtName} />
			</div>

			<div className='mt-6 flex flex-wrap gap-3'>
				<Link
					href='/rooms'
					className='inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90'>
					Xem tin đang cho thuê
				</Link>
				<Link
					href='/rooms'
					className='inline-flex h-9 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary'>
					Tìm phòng ở quận khác
				</Link>
			</div>
		</div>
	);
}
