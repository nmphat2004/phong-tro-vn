/**
 * Test của gói dùng chung. Chạy bằng `npm test` trong `packages/shared-types/`
 * (build rồi chạy `node dist/index.test.js`) — gói không kéo thêm framework test
 * nào (`ENG-008`).
 */
import {
  ROLE_LABELS,
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  ROLES,
  isMoneyString,
  isRole,
  isRoomStatus,
  moneyToStatNumber,
} from './index';

// Gói không kéo `@types/node` (luật: dependencies tối thiểu); chỉ khai phần
// đang dùng để thoát mã lỗi.
declare const process: { exit(code: number): never };

let failed = 0;

function check(name: string, condition: boolean): void {
  if (condition) {
    console.log(`  ok  ${name}`);
  } else {
    console.error(`  FAIL ${name}`);
    failed += 1;
  }
}

// Giá trị phải khớp enum Prisma (schema.prisma)
check('ROLES khớp enum Prisma Role', ROLES.join(',') === 'ADMIN,LANDLORD,RENTER');
check(
  'ROOM_STATUSES khớp enum Prisma RoomStatus',
  ROOM_STATUSES.join(',') === 'AVAILABLE,RENTED,HIDDEN,PENDING',
);

check('mỗi vai trò có nhãn tiếng Việt', ROLES.every((r) => Boolean(ROLE_LABELS[r])));
check(
  'mỗi trạng thái có nhãn tiếng Việt',
  ROOM_STATUSES.every((s) => Boolean(ROOM_STATUS_LABELS[s])),
);

check('isRole nhận ADMIN', isRole('ADMIN'));
check('isRole từ chối chuỗi lạ', !isRole('MODERATOR'));
check('isRoomStatus nhận PENDING', isRoomStatus('PENDING'));
check('isRoomStatus từ chối số', !isRoomStatus(1));

// BR-MONEY-002: tiền là chuỗi thập phân
check('isMoneyString nhận "3500000.00"', isMoneyString('3500000.00'));
check('isMoneyString nhận "0"', isMoneyString('0'));
check('isMoneyString từ chối số', !isMoneyString(3500000));
check('isMoneyString từ chối dấu phân cách nghìn', !isMoneyString('3.500.000'));
check('isMoneyString từ chối 3 phần lẻ', !isMoneyString('100.123'));

check(
  'moneyToStatNumber đọc chuỗi Prisma',
  moneyToStatNumber('3500000.00') === 3500000,
);
check('moneyToStatNumber rỗng trả 0', moneyToStatNumber(null) === 0);
check('moneyToStatNumber hỏng trả 0', moneyToStatNumber('abc') === 0);

if (failed > 0) {
  console.error(`\n${failed} test lỗi`);
  process.exit(1);
}
console.log('\nTất cả test đạt');
