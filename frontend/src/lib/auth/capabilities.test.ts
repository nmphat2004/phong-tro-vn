/**
 * `WEB-007` / `ADR-011` — kiểm `can()` thay cho rẽ nhánh theo `role`.
 *
 * **Vì sao cần test:** `can()` đang được dùng ở `(main)/layout.tsx`,
 * `(admin)/layout.tsx` và `header.tsx` để **ẩn/hiện lối vào khu quản trị**. Nếu
 * nó sai một chiều thì hoặc người thuê thấy menu quản trị (bấm vào bị 403, tưởng
 * hệ thống lỗi), hoặc admin không thấy đường vào (không làm được việc). Cả hai
 * đều không ai phát hiện bằng cách đọc code.
 *
 * Chạy bằng `node`, không cần framework (web chưa có test runner — `WEB-003`
 * phần unit vẫn để ngỏ).
 */
import { CAPABILITIES, can, canAny, capabilitiesOf } from './capabilities';

let failed = 0;

function check(name: string, condition: boolean) {
	if (condition) {
		console.log(`  ok  ${name}`);
	} else {
		console.log(`  FAIL ${name}`);
		failed += 1;
	}
}

const renter = { role: 'RENTER' };
const landlord = { role: 'LANDLORD' };
const admin = { role: 'ADMIN' };

console.log('WEB-007: quyền theo năng lực');

// Người thuê: đăng được đánh giá, báo cáo tin; KHÔNG đăng tin, KHÔNG kiểm duyệt
check(
	'AC-WEB-001 người thuê đánh giá được',
	can(renter, CAPABILITIES.REVIEW_CREATE)
);
check(
	'AC-WEB-002 người thuê báo cáo tin được',
	can(renter, CAPABILITIES.ROOM_REPORT)
);
check(
	'AC-WEB-003 người thuê KHÔNG đăng tin được',
	!can(renter, CAPABILITIES.ROOM_CREATE)
);
check(
	'AC-WEB-004 người thuê KHÔNG vào khu quản trị',
	!can(renter, CAPABILITIES.ROOM_MODERATE)
);

// Chủ phòng: thêm quyền với tin của mình, vẫn KHÔNG kiểm duyệt
check(
	'AC-WEB-005 chủ phòng đăng tin được',
	can(landlord, CAPABILITIES.ROOM_CREATE)
);
check(
	'AC-WEB-006 chủ phòng đổi trạng thái tin mình được',
	can(landlord, CAPABILITIES.ROOM_CHANGE_OWN_STATUS)
);
check(
	'AC-WEB-007 chủ phòng KHÔNG xoá tin người khác',
	!can(landlord, CAPABILITIES.ROOM_DELETE_ANY)
);
check(
	'AC-WEB-008 chủ phòng KHÔNG khoá người dùng',
	!can(landlord, CAPABILITIES.USER_BAN)
);

// Admin: đủ quyền quản trị
check(
	'AC-WEB-009 admin kiểm duyệt tin được',
	can(admin, CAPABILITIES.ROOM_MODERATE)
);
check('AC-WEB-010 admin khoá người dùng được', can(admin, CAPABILITIES.USER_BAN));
check('AC-WEB-011 admin đọc thống kê được', can(admin, CAPABILITIES.STATS_READ));

// Cột `capabilities` thật (khi backend trả) THẮNG `role` — đây là đường
// `ADR-011` muốn: một người có thể vừa thuê vừa cho thuê.
check(
	'AC-WEB-012 capabilities thật thắng role',
	can(
		{ role: 'RENTER', capabilities: ['room.moderate'] },
		CAPABILITIES.ROOM_MODERATE
	) && !can({ role: 'RENTER', capabilities: ['room.moderate'] }, CAPABILITIES.ROOM_CREATE)
);

// Chưa đăng nhập / null: không có quyền gì (không được mặc định là người thuê
// theo nghĩa "có quyền báo cáo")
check('AC-WEB-013 null không có năng lực nào', capabilitiesOf(null).length === 0);
check(
	'AC-WEB-014 null KHÔNG đánh giá được',
	!can(null, CAPABILITIES.REVIEW_CREATE)
);

// Vai trò lạ không được rơi vào admin
check(
	'AC-WEB-015 vai trò lạ không có quyền quản trị',
	!can({ role: 'SOMETHING' }, CAPABILITIES.ROOM_MODERATE)
);

// canAny: ít nhất một
check(
	'AC-WEB-016 canAny đúng khi có một quyền',
	canAny(admin, [CAPABILITIES.USER_BAN, CAPABILITIES.ROOM_CREATE])
);
check(
	'AC-WEB-017 canAny sai khi không có quyền nào',
	!canAny(renter, [CAPABILITIES.USER_BAN, CAPABILITIES.ROOM_MODERATE])
);

console.log(failed === 0 ? 'Tất cả test đạt' : `${failed} test hỏng`);
if (failed > 0) process.exit(1);
