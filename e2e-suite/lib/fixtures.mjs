import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { CONFIG } from './config.mjs';
import { apiJson } from './http.mjs';

let emailCounter = 0;

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Generates a collision-free unique email address for E2E test runs.
 */
export function createUniqueEmail(prefix = 'e2e') {
  emailCounter += 1;
  const rand = crypto.randomUUID().slice(0, 8);
  const stamp = Date.now().toString(36);
  return `${prefix}.${stamp}.${emailCounter}.${rand}@e2e.phongtro.test`;
}

/**
 * Builds a valid clean room creation payload with decimal money strings,
 * VN coordinates, >= 60 char description, and 3 unique image URLs + hashes.
 */
export function buildRoomPayload(overrides = {}) {
  const tag = crypto.randomUUID().slice(0, 8);
  const imageUrls = overrides.imageUrls || [
    `https://cdn.example.test/rooms/${tag}-1.jpg`,
    `https://cdn.example.test/rooms/${tag}-2.jpg`,
    `https://cdn.example.test/rooms/${tag}-3.jpg`,
  ];
  const imageHashes = overrides.imageHashes || imageUrls.map((u) => sha256Hex(u));

  return {
    title: `Phòng trọ cao cấp gần Bách Khoa ${tag}`,
    type: 'Phòng trọ',
    description:
      'Phòng trọ mới xây, thoáng mát, có gác lửng, wifi tốc độ cao, an ninh 24/7, ' +
      'gần trường đại học và bến xe buýt trung tâm.',
    price: '3500000.00',
    electricityCost: '3500.00',
    waterCost: '100000.00',
    deposit: '3500000.00',
    minStay: '3 tháng',
    rule: 'Giữ vệ sinh chung, không gây ồn sau 23h',
    address: '268 Lý Thường Kiệt, Quận 10, TP. Hồ Chí Minh',
    lat: 10.7725,
    lng: 106.6579,
    area: 25,
    floor: 2,
    amenityIds: [],
    imageUrls,
    imageHashes,
    primaryImageUrl: overrides.primaryImageUrl || imageUrls[0],
    ...overrides,
  };
}

/**
 * Creates `count` clean rooms as the authenticated landlord and returns created room payloads.
 */
export async function createCleanRooms(token, count = 1, overridesFn) {
  const created = [];
  for (let i = 0; i < count; i += 1) {
    const extra = typeof overridesFn === 'function' ? overridesFn(i) : overridesFn || {};
    const payload = buildRoomPayload(extra);
    const res = await apiJson('/rooms', { method: 'POST', token, body: payload });
    if (res.status !== 201 && res.status !== 200) {
      throw new Error(`createCleanRooms failed (${res.status}): ${res.rawText}`);
    }
    created.push(res.data);
  }
  return created;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makePngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Builds a valid 1x1 RGB PNG buffer (69 bytes). Varying (r, g, b) changes its SHA-256 hash.
 */
export function buildMinimalPngBuffer(r = 255, g = 0, b = 0) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(1, 0);
  ihdrData.writeUInt32BE(1, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  const idatData = zlib.deflateSync(Buffer.from([0x00, r & 0xff, g & 0xff, b & 0xff]));
  return Buffer.concat([
    sig,
    makePngChunk('IHDR', ihdrData),
    makePngChunk('IDAT', idatData),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function packLsbBits(items) {
  const bytes = [];
  let acc = 0;
  let bits = 0;
  for (const [val, width] of items) {
    for (let i = 0; i < width; i += 1) {
      acc |= ((val >>> i) & 1) << bits;
      bits += 1;
      if (bits === 8) {
        bytes.push(acc);
        acc = 0;
        bits = 0;
      }
    }
  }
  if (bits > 0) bytes.push(acc);
  return Buffer.from(bytes);
}

/**
 * Builds a valid 1x1 RIFF/WEBP VP8L lossless buffer with the 0x2f VP8L signature byte.
 */
export function buildMinimalWebpBuffer(variant = 1) {
  const green = variant & 0xff;
  const red = (variant * 37) & 0xff;
  const blue = (variant * 73) & 0xff;
  const bitstream = packLsbBits([
    [0, 3],
    [1, 1], [0, 1], [1, 1], [green, 8],
    [1, 1], [0, 1], [1, 1], [red, 8],
    [1, 1], [0, 1], [1, 1], [blue, 8],
    [1, 1], [0, 1], [1, 1], [255, 8],
    [1, 1], [0, 1], [1, 1], [0, 8],
  ]);
  const vp8lHeader = Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00]);
  const vp8lPayload = Buffer.concat([vp8lHeader, bitstream]);
  const pad = vp8lPayload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);

  const chunkHdr = Buffer.alloc(8);
  chunkHdr.write('VP8L', 0, 'ascii');
  chunkHdr.writeUInt32LE(vp8lPayload.length, 4);

  const riffBody = Buffer.concat([Buffer.from('WEBP', 'ascii'), chunkHdr, vp8lPayload, pad]);
  const riffHdr = Buffer.alloc(8);
  riffHdr.write('RIFF', 0, 'ascii');
  riffHdr.writeUInt32LE(riffBody.length, 4);
  return Buffer.concat([riffHdr, riffBody]);
}

/**
 * Builds a valid 1x1 baseline JPEG buffer with NO APP1 Exif segment.
 */
export function buildStrippedJpegBuffer(variant = 1) {
  const soi = Buffer.from([0xff, 0xd8]);
  const app0 = Buffer.from([
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00,
    0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);
  const dqtVal = (variant & 0xff) || 1;
  const dqt = Buffer.concat([
    Buffer.from([0xff, 0xdb, 0x00, 0x43, 0x00, dqtVal]),
    Buffer.alloc(63, 1),
  ]);
  const sof0 = Buffer.from([
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00,
  ]);
  const dhtDc = Buffer.concat([
    Buffer.from([0xff, 0xc4, 0x00, 0x14, 0x00, 0x01]),
    Buffer.alloc(15, 0),
    Buffer.from([0x00]),
  ]);
  const dhtAc = Buffer.concat([
    Buffer.from([0xff, 0xc4, 0x00, 0x14, 0x10, 0x01]),
    Buffer.alloc(15, 0),
    Buffer.from([0x00]),
  ]);
  const sosAndScan = Buffer.from([
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x3f, 0xff, 0xd9,
  ]);
  return Buffer.concat([soi, app0, dqt, sof0, dhtDc, dhtAc, sosAndScan]);
}

function writeIfdEntry(buf, offset, tag, type, count, valueOrOffset) {
  buf.writeUInt16LE(tag, offset);
  buf.writeUInt16LE(type, offset + 2);
  buf.writeUInt32LE(count, offset + 4);
  buf.writeUInt32LE(valueOrOffset >>> 0, offset + 8);
}

function degToDms(decimalDeg) {
  const abs = Math.abs(decimalDeg);
  const deg = Math.floor(abs);
  const minFloat = (abs - deg) * 60;
  const min = Math.floor(minFloat);
  const secHundredths = Math.round((minFloat - min) * 60 * 100);
  return [[deg, 1], [min, 1], [secHundredths, 100]];
}

function writeRationals(buf, offset, pairs) {
  let pos = offset;
  for (const [num, den] of pairs) {
    buf.writeUInt32LE(num >>> 0, pos);
    buf.writeUInt32LE(den >>> 0, pos + 4);
    pos += 8;
  }
  return pos;
}

function buildTiffExifBlock(opts) {
  const makeStr = Buffer.from(`${opts.make || 'Apple'}\0`, 'ascii');
  const modelStr = Buffer.from(`${opts.model || 'iPhone 15'}\0`, 'ascii');
  const dtStr = Buffer.from(`${opts.dateTimeOriginal || '2026:11:01 10:30:00'}\0`, 'ascii');
  const latRef = (opts.lat ?? 10.77318) >= 0 ? 0x4e : 0x53;
  const lngRef = (opts.lng ?? 106.66577) >= 0 ? 0x45 : 0x57;
  const latDms = degToDms(opts.lat ?? 10.77318);
  const lngDms = degToDms(opts.lng ?? 106.66577);

  const ifd0Offset = 8;
  const exifIfdOffset = ifd0Offset + 2 + 4 * 12 + 4;
  const gpsIfdOffset = exifIfdOffset + 2 + 1 * 12 + 4;
  let cursor = gpsIfdOffset + 2 + 5 * 12 + 4;

  const makeOffset = cursor;
  cursor += makeStr.length;
  const modelOffset = cursor;
  cursor += modelStr.length;
  const dtOffset = cursor;
  cursor += dtStr.length;
  const latOffset = cursor;
  cursor += 24;
  const lngOffset = cursor;
  cursor += 24;

  const tiff = Buffer.alloc(cursor);
  tiff.write('II', 0, 'ascii');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(ifd0Offset, 4);

  tiff.writeUInt16LE(4, ifd0Offset);
  writeIfdEntry(tiff, ifd0Offset + 2, 0x010f, 2, makeStr.length, makeOffset);
  writeIfdEntry(tiff, ifd0Offset + 14, 0x0110, 2, modelStr.length, modelOffset);
  writeIfdEntry(tiff, ifd0Offset + 26, 0x8769, 4, 1, exifIfdOffset);
  writeIfdEntry(tiff, ifd0Offset + 38, 0x8825, 4, 1, gpsIfdOffset);

  tiff.writeUInt16LE(1, exifIfdOffset);
  writeIfdEntry(tiff, exifIfdOffset + 2, 0x9003, 2, dtStr.length, dtOffset);

  tiff.writeUInt16LE(5, gpsIfdOffset);
  writeIfdEntry(tiff, gpsIfdOffset + 2, 0x0000, 1, 4, 0x00000302);
  writeIfdEntry(tiff, gpsIfdOffset + 14, 0x0001, 2, 2, latRef);
  writeIfdEntry(tiff, gpsIfdOffset + 26, 0x0002, 5, 3, latOffset);
  writeIfdEntry(tiff, gpsIfdOffset + 38, 0x0003, 2, 2, lngRef);
  writeIfdEntry(tiff, gpsIfdOffset + 50, 0x0004, 5, 3, lngOffset);

  makeStr.copy(tiff, makeOffset);
  modelStr.copy(tiff, modelOffset);
  dtStr.copy(tiff, dtOffset);
  writeRationals(tiff, latOffset, latDms);
  writeRationals(tiff, lngOffset, lngDms);
  return tiff;
}

/**
 * Builds a valid 1x1 JPEG buffer containing an APP1 Exif header with Make, Model,
 * DateTimeOriginal (0x9003), and GPSIFD (0x8825).
 */
export function buildJpegWithExifBuffer(opts = {}) {
  const tiff = buildTiffExifBlock(opts);
  const exifHeader = Buffer.from('Exif\0\0', 'ascii');
  const app1Len = 2 + exifHeader.length + tiff.length;
  const app1Head = Buffer.from([0xff, 0xe1, (app1Len >> 8) & 0xff, app1Len & 0xff]);
  const stripped = buildStrippedJpegBuffer(opts.variant ?? 1);
  return Buffer.concat([stripped.subarray(0, 2), app1Head, exifHeader, tiff, stripped.subarray(2)]);
}

/**
 * Registers a fresh user (or logs in if 409) and returns { user, accessToken, refreshToken, ... }.
 */
export async function registerAndLogin(arg = {}) {
  const opts = typeof arg === 'string' ? { role: arg } : arg;
  const role = opts.role || 'RENTER';
  const email = opts.email || createUniqueEmail(role.toLowerCase());
  const password = opts.password || 'Password123!';
  const fullName = opts.fullName || `E2E ${role} User`;

  let res = await apiJson('/auth/register', {
    method: 'POST',
    body: { fullName, email, password, role },
  });
  if (res.status === 409) {
    res = await apiJson('/auth/login', { method: 'POST', body: { email, password } });
  }
  if ((res.status !== 200 && res.status !== 201) || !res.data?.accessToken) {
    throw new Error(`registerAndLogin failed (${res.status}): ${res.rawText}`);
  }
  return {
    user: res.data.user,
    accessToken: res.data.accessToken,
    refreshToken: res.data.refreshToken,
    email,
    password,
  };
}

/**
 * Authenticates as the seeded admin using E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD and returns JWT.
 */
export async function ensureAdminToken() {
  if (!CONFIG.adminEmail || !CONFIG.adminPassword) {
    throw new Error('E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD must be set in environment');
  }
  const res = await apiJson('/auth/login', {
    method: 'POST',
    body: { email: CONFIG.adminEmail, password: CONFIG.adminPassword },
  });
  if ((res.status !== 200 && res.status !== 201) || !res.data?.accessToken) {
    throw new Error(`ensureAdminToken failed (${res.status}): ${res.rawText}`);
  }
  return res.data.accessToken;
}
