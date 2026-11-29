/**
 * Danh mục tĩnh của form đăng tin (`SCR-ROOM-04`).
 *
 * Đặt ở `src/lib/catalog/` theo luật frontend: danh mục tìm kiếm/tĩnh không nằm
 * trong component. Tên phải khớp `Amenity.name` mà backend seed
 * (`prisma/seed.ts`) — lệch tên là tiện nghi chọn xong bị bỏ khi gửi lên.
 */

/** Loại phòng — khớp enum `RoomType` (`API-002`). */
export const ROOM_TYPES: { value: string; label: string; icon: string }[] = [
	{ value: 'room', label: 'Phòng trọ', icon: '🏠' },
	{ value: 'house', label: 'Nhà riêng', icon: '🏡' },
	{ value: 'shared', label: 'Ký túc xá', icon: '🏫' },
	{ value: 'apartment', label: 'Căn hộ chung cư', icon: '🏢' },
	{ value: 'mini', label: 'Căn hộ mini', icon: '🏘️' },
	{ value: 'service', label: 'Căn hộ dịch vụ', icon: '🏗️' },
];

/**
 * Tiện nghi chọn nhanh trong form.
 *
 * `label` giữ tên icon của bộ icon dùng chung; `value` là tên hiển thị và cũng
 * là khoá đối chiếu với `Amenity.name`.
 */
export const AMENITIES_LIST: { value: string; label: string }[] = [
	{ value: 'Điều hòa', label: 'AirVent' },
	{ value: 'Giữ xe', label: 'Car' },
	{ value: 'Thang máy', label: 'Building2' },
	{ value: 'An ninh', label: 'Shield' },
	{ value: 'Kệ bếp', label: 'ChefHat' },
	{ value: 'Máy giặt', label: 'WashingMachine' },
	{ value: 'Đầy đủ nội thất', label: 'Sofa' },
	{ value: 'Có gác', label: 'ArrowUp' },
	{ value: 'Tủ lạnh', label: 'Refrigerator' },
	{ value: 'Không chung chủ', label: 'UserX' },
	{ value: 'Giờ giấc tự do', label: 'Clock' },
];
