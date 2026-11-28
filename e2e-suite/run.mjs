import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  assertCapabilities,
  assertDecimalString,
  assertErrorStatus,
  assertNoSecretLeak,
  assertPagedMeta,
  assertUtcIso,
  decodeJwtPayload,
} from './lib/assert.mjs';
import { CONFIG } from './lib/config.mjs';
import {
  buildJpegWithExifBuffer,
  buildMinimalPngBuffer,
  buildMinimalWebpBuffer,
  buildStrippedJpegBuffer,
  createCleanRooms,
  ensureAdminToken,
  registerAndLogin,
} from './lib/fixtures.mjs';
import { apiJson, apiMultipart, apiRequest, checkServerHealth, webFetch } from './lib/http.mjs';
import { assertCoverageThresholds, scanAndValidateTests } from './lib/registry.mjs';
import { startSmokeServer } from './lib/smoke-server.mjs';
import { connectChatSocket } from './lib/ws.mjs';

const E2E_ROOT = path.dirname(fileURLToPath(import.meta.url));
const FORBIDDEN_IMPORT_RE =
  /(?:from|import\s*\(|require\s*\()\s*['"][^'"]*(?:backend\/src|frontend\/src|packages\/)/;

function collectMjsFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectMjsFiles(full, acc);
    else if (entry.isFile() && entry.name.endsWith('.mjs')) acc.push(full);
  }
  return acc.sort();
}

function runCheck(strict) {
  const files = collectMjsFiles(E2E_ROOT);
  for (const file of files) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    const src = fs.readFileSync(file, 'utf8');
    if (FORBIDDEN_IMPORT_RE.test(src)) {
      throw new Error(`Opaque-box violation: forbidden cross-app import in ${file}`);
    }
  }
  const scan = scanAndValidateTests(E2E_ROOT);
  assertCoverageThresholds(scan, { strict });
  console.log(
    `[CHECK] Syntax OK (${files.length} .mjs files), zero cross-app imports, ` +
      `tests T1=${scan.tiers[1]}/160 T2=${scan.tiers[2]}/160 T3=${scan.tiers[3]}/32 ` +
      `T4=${scan.tiers[4]}/16 total=${scan.total}/368 (strict=${strict})`,
  );
}

function verifyBinaryHeaders() {
  const png = buildMinimalPngBuffer(12, 34, 56);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const webp = buildMinimalWebpBuffer(2);
  assert.equal(webp.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(webp.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.equal(webp.subarray(12, 16).toString('ascii'), 'VP8L');
  assert.equal(webp[20], 0x2f);
  const stripped = buildStrippedJpegBuffer(3);
  assert.equal(stripped.readUInt16BE(0), 0xffd8);
  assert.equal(stripped.indexOf(Buffer.from('Exif\0\0', 'ascii')), -1);
  const exif = buildJpegWithExifBuffer({ make: 'Apple', model: 'iPhone 15' });
  assert.equal(exif.readUInt16BE(0), 0xffd8);
  assert.equal(exif.readUInt16BE(2), 0xffe1);
  assert.ok(exif.indexOf(Buffer.from('Exif\0\0II*\0', 'ascii')) > 0);
  assert.ok(exif.includes(Buffer.from([0x03, 0x90]))); // 0x9003 DateTimeOriginal
  assert.ok(exif.includes(Buffer.from([0x25, 0x88]))); // 0x8825 GPSIFD
  return { png, webp, stripped, exif };
}

function verifyAssertHelpers(token) {
  assertDecimalString('3500000.00', '3500000.00', 'price');
  assertDecimalString('3500000', '3500000.00', 'priceInt');
  assert.throws(() => assertDecimalString(3500000, '3500000.00', 'floatReject'));
  assertUtcIso('2026-11-27T10:00:00.000Z', 'createdAt');
  assert.throws(() => assertUtcIso('2026-11-27T10:00:00+07:00', 'nonUtc'));
  assertErrorStatus({ status: 404, data: { message: 'Room not found' }, rawText: '' }, 404, 'not found');
  assertNoSecretLeak({ id: 'u1', owner: { fullName: 'A' } });
  assert.throws(() => assertNoSecretLeak({ nested: { passwordHash: 'x' } }));
  assertCapabilities({ capabilities: ['ROOM_READ', 'ROOM_CREATE'] }, ['ROOM_READ']);
  assertPagedMeta({ total: 10, page: 1, limit: 5, totalPages: 2 });
  assertPagedMeta({ total: 10, page: 1, limit: 5, totalPage: 2 });
  const jwt = decodeJwtPayload(token);
  assert.equal(jwt.sub, 'u-smoke-1');
}

async function verifySmokeSocket(token, server) {
  const sock = await connectChatSocket(token, { baseUrl: server.baseUrl });
  try {
    const online = await sock.waitForEvent('online_users', 2000);
    assert.deepEqual(online, ['u-smoke-1']);
    const joinAck = await sock.emitWithAck('join_conversation', 'conv-1', 2000);
    assert.equal(joinAck.success, true);
    const sendAck = await sock.emitWithAck('send_message', { conversationId: 'conv-1', content: 'Chào bạn' }, 2000);
    assert.equal(sendAck.success, true);
    const pushed = await sock.waitForEvent('new_message', 2000);
    assert.equal(pushed.content, 'Chào bạn');
    assert.ok(server.stats.pongsReceived >= 1, 'Expected Engine.IO 2 PING -> 3 PONG');
  } finally {
    sock.close();
  }

  const badSock = await connectChatSocket('invalid-token', { baseUrl: server.baseUrl });
  const disc = await badSock.waitForDisconnect(2000);
  assert.equal(disc.disconnected, true);
}

async function verifySmokeMultipart(token) {
  const imgs = verifyBinaryHeaders();
  const form = new FormData();
  const entries = [
    ['a.png', imgs.png, 'image/png'],
    ['b.jpg', imgs.exif, 'image/jpeg'],
    ['c.jpg', imgs.stripped, 'image/jpeg'],
    ['d.webp', imgs.webp, 'image/webp'],
  ];
  for (const [name, buf, type] of entries) {
    form.append('files', new Blob([buf], { type }), name);
  }
  const up = await apiMultipart('/upload/images', form, token);
  assert.equal(up.status, 201);
  assert.equal(up.data.urls.length, 4);
  assert.equal(up.data.hashes.length, 4);
  entries.forEach(([, buf], i) => {
    const expectedHash = crypto.createHash('sha256').update(buf).digest('hex');
    assert.equal(typeof up.data.urls[i], 'string');
    assert.ok(up.data.urls[i].length > 0);
    assert.equal(up.data.hashes[i], expectedHash);
  });
}

async function runSmoke() {
  const server = await startSmokeServer();
  const prevEnv = {
    E2E_BASE_URL: process.env.E2E_BASE_URL,
    E2E_WEB_URL: process.env.E2E_WEB_URL,
    E2E_ADMIN_EMAIL: process.env.E2E_ADMIN_EMAIL,
    E2E_ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD,
  };
  process.env.E2E_BASE_URL = server.baseUrl;
  process.env.E2E_WEB_URL = server.webUrl;
  process.env.E2E_ADMIN_EMAIL = 'admin@smoke.test';
  process.env.E2E_ADMIN_PASSWORD = 'SmokePassword123!';

  try {
    await checkServerHealth(2000, server.baseUrl);
    const auth = await registerAndLogin({ role: 'LANDLORD' });
    assert.ok(await ensureAdminToken());

    const [room] = await createCleanRooms(auth.accessToken, 1);
    assertDecimalString(room.price, '3500000.00', 'room.price');
    assertErrorStatus(await apiJson('/rooms/missing-id', { token: auth.accessToken }), 404, 'not found');

    const pdf = await apiRequest('/binary-sample', { binary: true });
    assert.equal(pdf.status, 200);
    assert.equal(pdf.rawBuffer.toString('ascii'), '%PDF-1.4\n');

    await verifySmokeMultipart(auth.accessToken);
    const web = await webFetch('/');
    assert.equal(web.status, 200);
    assert.ok(web.rawText.includes('Phòng Trọ VN'));

    verifyAssertHelpers(auth.accessToken);
    await verifySmokeSocket(auth.accessToken, server);
    console.log('[SMOKE] All HTTP, multipart, EXIF/PNG/WebP, WebSocket EIO v4/SIO v4, and assert checks passed');
  } finally {
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await server.close();
  }
}

async function runTests(tiers) {
  await checkServerHealth(CONFIG.timeoutMs, CONFIG.baseUrl);
  const testFiles = [];
  for (const tier of tiers) {
    const dir = path.join(E2E_ROOT, 'tests', `tier${tier}`);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.test.mjs')) {
        testFiles.push(path.join(dir, entry.name));
      }
    }
  }
  testFiles.sort();
  if (testFiles.length === 0) {
    throw new Error(`No test files found for tier(s): ${tiers.join(', ')}`);
  }

  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--test', '--test-concurrency=1', '--test-reporter=spec', ...testFiles],
      { cwd: E2E_ROOT, stdio: 'inherit' },
    );
    child.on('error', reject);
    child.on('exit', (code) => resolve(code ?? 1));
  });
  process.exitCode = exitCode;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--check')) {
    runCheck(args.includes('--strict-coverage'));
    return;
  }
  if (args.includes('--smoke')) {
    await runSmoke();
    return;
  }
  if (args.includes('--all')) {
    await runTests([1, 2, 3, 4]);
    return;
  }
  const tierIdx = args.indexOf('--tier');
  if (tierIdx >= 0) {
    const tier = Number.parseInt(args[tierIdx + 1], 10);
    if (![1, 2, 3, 4].includes(tier)) throw new Error(`Invalid --tier value: ${args[tierIdx + 1]}`);
    await runTests([tier]);
    return;
  }
  console.error('Usage: node run.mjs [--check [--strict-coverage] | --smoke | --tier <1..4> | --all]');
  process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[E2E-RUNNER ERROR] ${err.message}`);
  process.exitCode = 1;
});
