#!/usr/bin/env node
/**
 * Kiểm tài liệu của repo: link tương đối, khối tóm tắt, độ dài file luật và tiến độ,
 * mã việc trùng, ngày tháng trong `docs/progress/`.
 *
 * Luật gốc: docs/conventions/docs-rules.md (mục 1, 3, 4) và
 * docs/progress/update-rules.md (mục 5). Công cụ không tự đặt luật mới.
 *
 *   node tools/check-docs.ts            # in mọi lỗi + dòng tổng kết
 *   node tools/check-docs.ts --quiet    # chỉ in lỗi
 *
 * Chỉ dùng thư viện chuẩn của Node; cần Node >= 22.18 (bóc kiểu TypeScript).
 * Exit code 1 khi có lỗi.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const QUIET = process.argv.includes('--quiet');

/** Thư mục không quét: mã sinh, phụ thuộc, đầu ra build. */
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.next', '.cache', 'coverage']);

/**
 * Tài liệu bên thứ ba, không thuộc bộ `docs/` của dự án: không sửa tay,
 * nên miễn khối tóm tắt (giống file sinh tự động ở docs-rules.md mục 1).
 */
const THIRD_PARTY = ['frontend/.agents/skills/'];

const SUMMARY_LABELS = ['**Tóm tắt:**', '**Đọc khi:**', '**Không cần đọc nếu:**'];
/** Khối tóm tắt phải nằm trong đoạn đầu file này (tính cả tiêu đề và dòng trống). */
const SUMMARY_WINDOW = 12;

const LINK_IGNORE_START = '<!-- check-docs:links-ignored -->';
const LINK_IGNORE_END = '<!-- /check-docs:links-ignored -->';

/** Mã việc được định nghĩa một lần (docs-rules.md mục 3). */
const ID_RE = /\b(ENG|API|WEB|DOC|LC|PIT)-\d{3}\b/;
/** Ngày `dd/mm/yyyy` — không ghi ngày trong tiến độ (docs-rules.md mục 4). */
const DATE_RE = /(^|[^\d/])\d{1,2}\/\d{1,2}\/\d{4}(?![\d/])/;
/** Link/ảnh markdown; nhóm 1 là đích, nhóm 2 là phần tiêu đề tùy chọn. */
const LINK_RE = /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const SKIP_SCHEME_RE = /^(?:https?:|mailto:|file:|tel:|data:|#)/i;

const errors: string[] = [];
let fileCount = 0;

function fail(file: string, line: number, message: string): void {
  errors.push(`${file}:${line}: ${message}`);
}

function toPosix(path: string): string {
  return path.split(sep).join('/');
}

/** Đường dẫn tương đối từ gốc repo, dạng `/`. */
function relOf(abs: string): string {
  return toPosix(relative(ROOT, abs));
}

/** Liệt kê mọi file `.md` của repo, bỏ thư mục sinh và phụ thuộc. */
function listMarkdown(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      listMarkdown(join(dir, entry.name), out);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

function readLines(abs: string): string[] {
  const lines = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n').split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Dòng nằm trong khối mã ``` … ``` không phải nội dung thật. */
function fenceMask(lines: string[]): boolean[] {
  const flags: boolean[] = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    flags.push(inFence);
  }
  return flags;
}

/** Bỏ khối mã ``` … ``` và code trong dấu ` — chúng không phải link thật. */
function stripCode(lines: string[]): string[] {
  const fenced = fenceMask(lines);
  return lines.map((line, i) => (fenced[i] ? '' : line.replace(/`[^`]*`/g, '`code`')));
}

/** Đánh dấu các dòng nằm trong khối `check-docs:links-ignored`. */
function ignoredLines(lines: string[]): boolean[] {
  const flags = lines.map(() => false);
  let on = false;
  lines.forEach((line, i) => {
    if (!on && line.includes(LINK_IGNORE_START)) {
      on = true;
      flags[i] = true;
      return;
    }
    flags[i] = on;
    if (on && line.includes(LINK_IGNORE_END)) on = false;
  });
  return flags;
}

/** Kiểm mọi link tương đối trong một file có trỏ tới đường dẫn tồn tại. */
function checkLinks(file: string, abs: string, lines: string[]): void {
  const text = stripCode(lines);
  const skip = ignoredLines(lines);
  text.forEach((line, i) => {
    if (skip[i]) return;
    for (const match of line.matchAll(LINK_RE)) {
      const target = match[1];
      if (!target || SKIP_SCHEME_RE.test(target)) continue;
      const clean = decodeSafe(target.split('#')[0].split('?')[0]);
      if (!clean) continue;
      const base = clean.startsWith('/') ? ROOT : dirname(abs);
      const resolved = resolve(base, clean.replace(/^\//, ''));
      if (!exists(resolved)) {
        fail(file, i + 1, `link hỏng: \`${target}\` không trỏ tới file nào`);
      }
    }
  });
}

function decodeSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function exists(path: string): boolean {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

/** File > 150 dòng phải có ba nhãn khối tóm tắt gần đầu (docs-rules.md mục 1). */
function checkSummary(file: string, abs: string, lines: string[]): void {
  if (lines.length <= 150) return;
  if (THIRD_PARTY.some((prefix) => file.startsWith(prefix))) return;
  const head = lines.slice(0, SUMMARY_WINDOW);
  if (file === 'AGENTS.md' || file.endsWith('/AGENTS.md')) {
    const hasReadFirst = lines.some((line) => /^##\s.*Đọc trước/.test(line));
    if (hasReadFirst) return;
  }
  const missing = SUMMARY_LABELS.filter((label) => !head.some((line) => line.includes(label)));
  if (missing.length > 0) {
    fail(file, 1, `thiếu khối tóm tắt (${missing.join(', ')}) cho file ${lines.length} dòng`);
  }
}

interface LengthRule {
  test: (file: string) => boolean;
  max: number;
  label: string;
}

const LENGTH_RULES: LengthRule[] = [
  { test: (f) => f === 'AGENTS.md', max: 300, label: 'AGENTS.md gốc' },
  { test: (f) => f.endsWith('/AGENTS.md'), max: 60, label: 'AGENTS.md con' },
  { test: (f) => /^docs\/progress\/todo\//.test(f), max: 300, label: 'file todo' },
  { test: (f) => /^docs\/progress\/pending\//.test(f), max: 300, label: 'file pending' },
  { test: (f) => /^docs\/progress\/done\//.test(f), max: 400, label: 'file done' },
];

/** Kiểm trần dòng theo docs-rules.md mục 4 và update-rules.md mục 5. */
function checkLength(file: string, lines: string[]): void {
  const rule = LENGTH_RULES.find((item) => item.test(file));
  if (!rule || lines.length <= rule.max) return;
  fail(file, rule.max + 1, `${rule.label} vượt trần: ${lines.length} dòng > ${rule.max}`);
}

/**
 * Nơi **cấp** mã việc: bảng todo của từng khu vực (docs/README.md mục đầu:
 * "Số hiệu `ENG-` và `LC-` chỉ cấp hai nơi"; `docs/architecture/system-overview.md`
 * mục 7). Bảng ở `docs/domains/*`, `system-overview.md` và `todo/README.md` chỉ
 * **dẫn** mã đã cấp nên không tính là định nghĩa.
 */
function issuesIds(file: string): boolean {
  return /^docs\/progress\/todo\/[^/]+\.md$/.test(file) && !file.endsWith('/README.md');
}

/** Ô bảng hoặc tiêu đề có phải chỗ định nghĩa mã việc không. */
function definedId(line: string, issuer: boolean): string | null {
  const heading = line.match(/^#{2,6}\s+(?:`|\*{0,2})?([A-Z]{2,3}-\d{3})\b/);
  if (heading) return heading[1];
  if (!issuer) return null;
  const row = line.trim();
  if (!row.startsWith('|')) return null;
  const first = row.split('|')[1] ?? '';
  const cell = first.replace(/[`*_\s]/g, '');
  return cell.match(ID_RE)?.[0] === cell ? cell : null;
}

/** Mã việc chỉ được định nghĩa một lần trong toàn repo. */
function checkIds(defs: Map<string, string[]>, file: string, lines: string[]): void {
  const fenced = fenceMask(lines);
  const issuer = issuesIds(file);
  lines.forEach((line, i) => {
    if (fenced[i]) return;
    const id = definedId(line, issuer);
    if (!id) return;
    const places = defs.get(id) ?? [];
    if (places.length > 0) {
      fail(file, i + 1, `mã \`${id}\` định nghĩa trùng, đã có ở ${places[0]}`);
    }
    places.push(`${file}:${i + 1}`);
    defs.set(id, places);
  });
}

/** Không ghi ngày `dd/mm/yyyy` trong tiến độ (docs-rules.md mục 4, update-rules.md). */
function checkDates(file: string, lines: string[]): void {
  if (!file.startsWith('docs/progress/')) return;
  const fenced = fenceMask(lines);
  lines.forEach((line, i) => {
    if (!fenced[i] && DATE_RE.test(line)) {
      fail(file, i + 1, 'có ngày dạng dd/mm/yyyy trong tiến độ');
    }
  });
}

function main(): void {
  const files = listMarkdown(ROOT)
    .map((abs) => ({ abs, file: relOf(abs) }))
    .sort((a, b) => a.file.localeCompare(b.file));
  const defs = new Map<string, string[]>();

  for (const { abs, file } of files) {
    fileCount += 1;
    const lines = readLines(abs);
    if (lines.length === 0) continue;
    checkLinks(file, abs, lines);
    checkSummary(file, abs, lines);
    checkLength(file, lines);
    checkIds(defs, file, lines);
    checkDates(file, lines);
  }

  for (const error of errors) console.error(error);
  const head = `${fileCount} file, ${errors.length} lỗi`;
  if (errors.length > 0) {
    console.error(head);
    process.exitCode = 1;
  } else if (!QUIET) {
    console.log(`Đạt: ${head}`);
  }
}

main();
