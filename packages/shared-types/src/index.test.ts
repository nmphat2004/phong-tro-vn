/**
 * Test của gói dùng chung. Chạy bằng `npm test` trong `packages/shared-types/`
 * (build rồi chạy `node dist/index.test.js`) — gói không kéo thêm framework test
 * nào (`ENG-008`).
 */
import {
  CHAT_NOTIFICATION_TYPE,
  NOTIFICATION_TYPES,
  REPORT_STATUSES,
  REPORT_STATUS_LABELS,
  ROLE_LABELS,
  ROOM_STATUSES,
  ROOM_STATUS_LABELS,
  ROLES,
  isMoneyString,
  isNotificationType,
  isReportStatus,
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

// API-002: enum trạng thái báo cáo và loại thông báo dùng chung hai app
check(
  'REPORT_STATUSES khớp enum Prisma',
  REPORT_STATUSES.join(',') === 'pending,resolved,dismissed',
);
check(
  'mỗi trạng thái báo cáo có nhãn tiếng Việt',
  REPORT_STATUSES.every((s) => Boolean(REPORT_STATUS_LABELS[s])),
);
check('isReportStatus nhận resolved', isReportStatus('resolved'));
check('isReportStatus từ chối chuỗi lạ', !isReportStatus('closed'));

check(
  'NOTIFICATION_TYPES có ROOM_FLAGGED_FRAUD (dữ liệu cũ)',
  (NOTIFICATION_TYPES as readonly string[]).includes('ROOM_FLAGGED_FRAUD'),
);
check('isNotificationType nhận SAVED_ROOM', isNotificationType('SAVED_ROOM'));
check('isNotificationType từ chối chuỗi lạ', !isNotificationType('SPAM'));
check(
  'loại thông báo tin nhắn là NEW_MESSAGE (BR-CHAT-007)',
  CHAT_NOTIFICATION_TYPE === 'NEW_MESSAGE',
);

if (failed > 0) {
  console.error(`\n${failed} test lỗi`);
  process.exit(1);
}
console.log('\nTất cả test đạt');
