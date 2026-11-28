import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  buildJpegWithExifBuffer,
  buildMinimalPngBuffer,
  buildMinimalWebpBuffer,
  buildStrippedJpegBuffer,
  registerAndLogin,
} from '../../lib/fixtures.mjs';
import { apiMultipart } from '../../lib/http.mjs';

function buildUploadForm(entries) {
  const form = new FormData();
  for (const [name, buf, type] of entries) {
    form.append('files', new Blob([buf], { type }), name);
  }
  return form;
}

describe('E2E Tier 1 - Upload (Happy Path)', () => {
  test(
    '[T1] [FR-UPLOAD-003/FR-UPLOAD-005/AC-UPLOAD-005] POST /upload/images uploads valid PNG with url and hash',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const png = buildMinimalPngBuffer(255, 0, 0);
      const res = await apiMultipart(
        '/upload/images',
        buildUploadForm([['room1.png', png, 'image/png']]),
        landlord.accessToken,
      );

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.urls?.length, 1);
      assert.equal(res.data?.hashes?.length, 1);
      assert.ok(res.data.urls[0].startsWith('https://'));
      assert.ok(typeof res.data.hashes[0] === 'string' && res.data.hashes[0].length > 0);
    },
  );

  test(
    '[T1] [FR-UPLOAD-003/AC-UPLOAD-005] POST /upload/images accepts JPEG and WebP buffers',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const jpeg = buildStrippedJpegBuffer(1);
      const webp = buildMinimalWebpBuffer(1);
      const res = await apiMultipart(
        '/upload/images',
        buildUploadForm([
          ['room.jpg', jpeg, 'image/jpeg'],
          ['room.webp', webp, 'image/webp'],
        ]),
        landlord.accessToken,
      );

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.urls?.length, 2);
      assert.equal(res.data?.hashes?.length, 2);
      for (let i = 0; i < 2; i += 1) {
        assert.ok(res.data.urls[i].startsWith('https://'));
        assert.ok(typeof res.data.hashes[i] === 'string' && res.data.hashes[i].length > 0);
      }
    },
  );

  test(
    '[T1] [FR-UPLOAD-001/AC-UPLOAD-005] POST /upload/images accepts max batch of 10 PNG images',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const entries = Array.from({ length: 10 }, (_, idx) => [
        `room-${idx + 1}.png`,
        buildMinimalPngBuffer(idx * 25, 100, 200),
        'image/png',
      ]);
      const res = await apiMultipart('/upload/images', buildUploadForm(entries), landlord.accessToken);

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.urls?.length, 10);
      assert.equal(res.data?.hashes?.length, 10);
    },
  );

  test(
    '[T1] [FR-UPLOAD-007/FR-UPLOAD-005/BR-FRAUD-011] Identical PNG by two landlords returns same SHA-256 hash',
    async () => {
      const landlord1 = await registerAndLogin({ role: 'LANDLORD' });
      const landlord2 = await registerAndLogin({ role: 'LANDLORD' });
      const png = buildMinimalPngBuffer(12, 34, 56);

      const res1 = await apiMultipart(
        '/upload/images',
        buildUploadForm([['dup.png', png, 'image/png']]),
        landlord1.accessToken,
      );
      const res2 = await apiMultipart(
        '/upload/images',
        buildUploadForm([['dup.png', png, 'image/png']]),
        landlord2.accessToken,
      );

      assert.equal(res1.status, 201);
      assert.equal(res2.status, 201);
      assert.equal(res1.data?.urls?.length, 1);
      assert.equal(res2.data?.urls?.length, 1);
      assert.equal(res1.data.hashes[0], res2.data.hashes[0]);
      assert.match(res1.data.hashes[0], /^[a-f0-9]{64}$/i);
    },
  );

  test(
    '[T1] [FR-UPLOAD-007/FR-UPLOAD-005/BR-UPLOAD-001] JPEG with EXIF GPS succeeds without leaking GPS coords',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const exifJpeg = buildJpegWithExifBuffer({ lat: 10.77318, lng: 106.66577 });
      const res = await apiMultipart(
        '/upload/images',
        buildUploadForm([['exif.jpg', exifJpeg, 'image/jpeg']]),
        landlord.accessToken,
      );

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.urls?.length, 1);
      assert.equal(res.data?.hashes?.length, 1);

      const serialized = JSON.stringify(res.data).toLowerCase();
      for (const token of ['gps', 'latitude', 'longitude', '10.77318', '106.66577']) {
        assert.equal(serialized.includes(token), false, `Response leaked EXIF field: ${token}`);
      }
    },
  );
});
