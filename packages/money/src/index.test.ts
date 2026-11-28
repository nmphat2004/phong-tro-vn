/**
 * Test của `@phongtro/money`. Chạy bằng `node dist/index.test.js` sau khi build
 * (gói không kéo framework test nào).
 */
import {
  compareMoney,
  firstMonthTotal,
  fromDong,
  isMoneyString,
  multiplyMoney,
  subtractMoney,
  sumMoney,
  toDong,
} from './index';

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

// BR-MONEY-002: tiền là chuỗi thập phân
check('isMoneyString nhận "3500000.00"', isMoneyString('3500000.00'));
check('isMoneyString từ chối số', !isMoneyString(3500000));
check('isMoneyString từ chối 3 phần lẻ', !isMoneyString('1.234'));

// BR-MONEY-006: làm tròn nửa lên về đồng
check('toDong "3500000.00" = 3500000', toDong('3500000.00') === 3500000n);
check('toDong "0.49" làm tròn xuống', toDong('0.49') === 0n);
check('toDong "0.50" làm tròn lên', toDong('0.50') === 1n);
check('toDong "0.99" làm tròn lên', toDong('0.99') === 1n);
check('toDong "-0.50" = -1', toDong('-0.50') === -1n);
check('fromDong 3500000 = "3500000.00"', fromDong(3500000n) === '3500000.00');
check('fromDong -1 = "-1.00"', fromDong(-1n) === '-1.00');

let threw = false;
try {
  toDong('3.500.000');
} catch {
  threw = true;
}
check('toDong ném lỗi với chuỗi sai định dạng', threw);

// BR-MONEY-005: chỉ cộng cùng đơn vị (hàm không biết đơn vị, chỗ gọi tự lo)
check(
  'sumMoney cộng nhiều khoản',
  sumMoney(['3500000.00', '4000.00', '100000.00']) === '3604000.00',
);
check('sumMoney danh sách rỗng = "0.00"', sumMoney([]) === '0.00');
check(
  'subtractMoney 1000000 - 250000',
  subtractMoney('1000000.00', '250000.00') === '750000.00',
);
check(
  'multiplyMoney 500000 x 3 tháng',
  multiplyMoney('500000.00', 3) === '1500000.00',
);

threw = false;
try {
  multiplyMoney('500000.00', 1.5);
} catch {
  threw = true;
}
check('multiplyMoney từ chối số lần không nguyên', threw);

check('compareMoney bằng nhau = 0', compareMoney('1000.00', '1000.00') === 0);
check('compareMoney nhỏ hơn = -1', compareMoney('999.00', '1000.00') === -1);
check('compareMoney lớn hơn = 1', compareMoney('1001.00', '1000.00') === 1);

// FR-MONEY-001: tổng chi phí tháng đầu
check(
  'firstMonthTotal = thuê + điện + nước + cọc',
  firstMonthTotal({
    price: '3500000.00',
    electricityCost: '200000.00',
    waterCost: '100000.00',
    deposit: '3500000.00',
  }) === '7300000.00',
);
check(
  'firstMonthTotal bỏ khoản không có',
  firstMonthTotal({ price: '3000000.00' }) === '3000000.00',
);

// Số tiền lớn: number sẽ mất chính xác, bigint thì không
check(
  'cộng đúng với số tiền lớn',
  sumMoney(['999999999999.99', '0.01']) === '1000000000000.00',
);

if (failed > 0) {
  console.error(`\n${failed} test lỗi`);
  process.exit(1);
}
console.log('\nTất cả test đạt');
