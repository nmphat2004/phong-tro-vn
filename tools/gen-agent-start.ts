#!/usr/bin/env node
/**
 * Sinh tệp khởi động ngắn cho agent: docs/agent-start/web.md và docs/agent-start/api.md.
 *
 * Nguồn: AGENTS.md gốc (luật cứng, lệnh chung) + frontend|backend/AGENTS.md.
 * Không sửa tay đầu ra; sửa file nguồn rồi chạy lại:
 *
 *   node tools/gen-agent-start.ts
 *   node tools/gen-agent-start.ts --check   # lỗi nếu đầu ra đã cũ, dùng trong CI
 *
 * Chỉ dùng thư viện chuẩn của Node; cần Node >= 22.18 (bóc kiểu TypeScript).
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const LIMIT_BYTES = 8 * 1024;

/** Bỏ khối mã mermaid/ảnh và cắt khoảng trắng cuối dòng. */
function tidy(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Lấy đoạn giữa hai dấu <!-- start:x --> và <!-- end:x -->. */
function between(text, tag) {
  const start = text.indexOf(`<!-- start:${tag} -->`);
  const end = text.indexOf(`<!-- end:${tag} -->`);
  if (start === -1 || end === -1 || end < start) return '';
  return text.slice(start + `<!-- start:${tag} -->`.length, end);
}

/** Lấy một mục `## Tiêu đề…` tới mục `## ` kế tiếp. So khớp theo tiền tố. */
function section(text, headingPrefix) {
  const lines = text.split('\n');
  const out = [];
  let on = false;
  for (const line of lines) {
    if (/^## /.test(line)) {
      if (on) break;
      on = line.startsWith(`## ${headingPrefix}`);
      if (on) continue;
    }
    if (on) out.push(line);
  }
  return out.join('\n').trim();
}

function read(path) {
  return readFileSync(join(ROOT, path), 'utf8');
}

/**
 * Đổi link tương đối trong đoạn trích từ `sourceDir` sang vị trí `docs/agent-start/`,
 * để bản sinh ra không có link hỏng.
 */
function fixLinks(markdown, sourceDir) {
  return markdown.replace(
    /\]\((?!https?:|#|mailto:)([^)\s]+)(\s+"[^"]*")?\)/g,
    (whole, target, title = '') => {
      const clean = target.replace(/^\.\//, '');
      const abs = sourceDir === '.' ? clean : join(sourceDir, clean);
      const rel = relative(join('docs', 'agent-start'), abs).replace(/\\/g, '/');
      return `](${rel}${title})`;
    },
  );
}

function extract(markdown, sourceDir, tag) {
  return fixLinks(tidy(between(markdown, tag)), sourceDir);
}

function extractSection(markdown, sourceDir, headingPrefix) {
  return fixLinks(section(markdown, headingPrefix), sourceDir);
}

function build(area) {
  const rootAgents = read('AGENTS.md');
  const areaFile = `${area}/AGENTS.md`;
  const areaAgents = read(areaFile);
  const label = area === 'frontend' ? 'web' : 'api';
  const stack =
    area === 'frontend'
      ? 'Next.js 16 (App Router), React 19, TanStack Query, Zustand, Tailwind 4, shadcn/ui'
      : 'NestJS 11, Prisma, PostgreSQL, JWT, Socket.io, Cloudinary, Gemini';

  const parts = [
    `# Khởi động nhanh — ${label} (${area}/)`,
    '',
    '> Tệp này **sinh tự động** từ `AGENTS.md` gốc và `' + areaFile + '` bằng',
    '> `node tools/gen-agent-start.ts`. Không sửa tay: sửa file nguồn rồi chạy lại.',
    `> Đọc khi mở phiên làm việc trong \`${area}/\`. Bản đầy đủ: [${areaFile}](../../${areaFile}).`,
    '',
    `**Stack:** ${stack}. Một backend, một frontend, không microservice ([ADR-001](../architecture/decisions.md)).`,
    '',
    '## Luật cứng chung',
    '',
    extract(rootAgents, '.', 'hard-rules'),
    '',
    `## Luật cứng — ${area}`,
    '',
    extract(areaAgents, area, 'hard-rules'),
    '',
    '## File đang vượt trần',
    '',
    extractSection(areaAgents, area, 'File đang vượt trần'),
    '',
    '## Lệnh',
    '',
    extractSection(areaAgents, area, 'Lệnh'),
    '',
    '## Bẫy hay gặp',
    '',
    extractSection(areaAgents, area, 'Bẫy hay gặp'),
    '',
    '## Báo xong',
    '',
    extractSection(areaAgents, area, 'Báo xong'),
    '',
    '## Đọc tiếp',
    '',
    `- Chỉ mục tài liệu: [docs/README.md](../README.md).`,
    `- Luật nghiệp vụ: [business-rules.md](../business-rules.md).`,
    `- Sổ lỗi khu vực: [pitfalls/${area === 'frontend' ? 'frontend' : 'backend'}.md](../pitfalls/${area === 'frontend' ? 'frontend' : 'backend'}.md).`,
    `- Việc đang làm: [progress/todo/${area === 'frontend' ? 'frontend' : 'backend'}.md](../progress/todo/${area === 'frontend' ? 'frontend' : 'backend'}.md).`,
  ];
  return tidy(parts.join('\n')) + '\n';
}

let failed = false;
for (const area of ['frontend', 'backend']) {
  const label = area === 'frontend' ? 'web' : 'api';
  const target = `docs/agent-start/${label}.md`;
  const full = join(ROOT, target);
  const next = build(area);

  if (Buffer.byteLength(next, 'utf8') > LIMIT_BYTES) {
    console.error(`${target}: vượt 8 KB (${Buffer.byteLength(next, 'utf8')} byte)`);
    failed = true;
    continue;
  }

  if (CHECK) {
    const current = existsSync(full) ? readFileSync(full, 'utf8').replace(/\r\n/g, '\n') : '';
    if (current !== next) {
      console.error(`${target}: đầu ra đã cũ, chạy lại node tools/gen-agent-start.ts`);
      failed = true;
    }
    continue;
  }

  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, next, 'utf8');
  console.log(`${target}: ${Buffer.byteLength(next, 'utf8')} byte`);
}

if (failed) process.exit(1);
