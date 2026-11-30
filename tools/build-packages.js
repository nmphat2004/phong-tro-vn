// Build các gói trong `packages/*` và bảo đảm `node_modules/@phongtro/*` có `dist`.
//
// VÌ SAO CẦN:
// `packages/*` khai `main: dist/index.js` nhưng `dist/` bị gitignore. Trên máy dev
// thì `dist` có sẵn nên mọi thứ chạy; trên Vercel thì clone repo **không có**
// `dist`, nên `next build` báo:
//   Module not found: Can't resolve '@phongtro/shared-types'
//
// Và chỉ build gói là chưa đủ: `frontend/.npmrc` đặt `install-links=true` (cần cho
// Windows — Turbopack của Next 16 không đi theo junction), nghĩa là npm **copy**
// gói vào `node_modules` lúc `install`. Bản copy đó không tự cập nhật khi ta build
// lại `packages/*/dist` sau đó. Vì vậy script này build xong thì **chép `dist`
// sang bản copy** trong `node_modules`.
//
// Chạy ở `prebuild` của frontend và trong CI, KHÔNG phải việc của dev hằng ngày
// (dev server đọc `dist` có sẵn trên máy).
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const PACKAGES = ['shared-types', 'money'];

/**
 * Đường dẫn tới **script JS** của `tsc` (không phải file `.cmd`).
 *
 * Vì sao: gói chưa khai `typescript` (xem packages/AGENTS.md) nên phải dùng
 * `typescript` của `frontend` hoặc `backend`. Nhưng gọi thẳng `tsc.cmd` bằng
 * `spawnSync` bị Node ≥ 20 chặn (`EINVAL`) vì lý do bảo mật khi spawn `.cmd` trên
 * Windows. Gọi `node .../typescript/bin/tsc` thì chạy được trên mọi nền tảng.
 */
function tscScript() {
  const candidates = [
    path.join(root, 'frontend', 'node_modules', 'typescript', 'bin', 'tsc'),
    path.join(root, 'backend', 'node_modules', 'typescript', 'bin', 'tsc'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error('Không tìm thấy typescript: hãy npm install ở frontend hoặc backend');
}

/** Chép `dist` của gói vào bản copy trong `node_modules` (nếu là bản copy). */
function syncIntoNodeModules(pkg, distDir) {
  for (const app of ['frontend', 'backend']) {
    const target = path.join(root, app, 'node_modules', '@phongtro', pkg);
    if (!fs.existsSync(target)) continue;

    let isLink = false;
    try {
      isLink = fs.lstatSync(target).isSymbolicLink();
    } catch {
      continue;
    }
    // Symlink (Linux/Vercel hoặc backend trên Windows): trỏ thẳng về
    // packages/<pkg> nên `dist` mới build đã hiện, không cần chép.
    if (isLink) {
      console.log(`  ${app}: symlink — không cần chép`);
      continue;
    }

    const dest = path.join(target, 'dist');
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(distDir, dest, { recursive: true });
    console.log(`  ${app}: đã chép dist vào bản copy`);
  }
}

const tsc = tscScript();
console.log(`Build packages dùng ${path.relative(root, tsc)}`);

for (const pkg of PACKAGES) {
  const dir = path.join(root, 'packages', pkg);
  if (!fs.existsSync(dir)) {
    console.warn(`Bỏ qua packages/${pkg} (không tồn tại)`);
    continue;
  }
  console.log(`- packages/${pkg}`);
  // Chạy bằng chính `node` đang chạy script: tránh hoàn toàn vấn đề spawn `.cmd`
  execFileSync(process.execPath, [tsc, '-p', path.join(dir, 'tsconfig.json')], {
    stdio: 'inherit',
    cwd: dir,
  });
  syncIntoNodeModules(pkg, path.join(dir, 'dist'));
}

console.log('Xong build packages');
