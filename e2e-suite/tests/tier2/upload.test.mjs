import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertErrorStatus } from '../../lib/assert.mjs';
import { buildMinimalPngBuffer, registerAndLogin } from '../../lib/fixtures.mjs';
import { apiMultipart } from '../../lib/http.mjs';

function buildSinglePngForm(fieldName = 'files') {
  const form = new FormData();
  form.append(fieldName, new Blob([buildMinimalPngBuffer(1, 2, 3)], { type: 'image/png' }), 'a.png');
  return form;
}

describe('E2E Tier 2 - Upload (AuthZ, Limits & Validation)', () => {
  test(
    '[T2] [AC-UPLOAD-001] POST /upload/images rejects unauthenticated request with 401',
    async () => {
      const res = await apiMultipart('/upload/images', buildSinglePngForm());
      assertErrorStatus(res, 401);
    },
  );

  test(
    '[T2] [AC-UPLOAD-001/LC-001] POST /upload/images rejects invalid token (401) and enforces capability contract',
    async () => {
      const badTokenRes = await apiMultipart(
        '/upload/images',
        buildSinglePngForm(),
        'bogus.jwt.token',
      );
      assertErrorStatus(badTokenRes, 401);

      const renter = await registerAndLogin({ role: 'RENTER' });
      const renterRes = await apiMultipart(
        '/upload/images',
        buildSinglePngForm(),
        renter.accessToken,
      );
      assert.ok(
        [201, 403].includes(renterRes.status),
        `Expected 201 (JwtGuard) or 403 (LandlordGuard) for RENTER, got ${renterRes.status}`,
      );
    },
  );

  test(
    '[T2] [FR-UPLOAD-003/AC-UPLOAD-002] POST /upload/images rejects .gif and text/plain MIME types with 400',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const badFiles = [
        ['anim.gif', Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00', 'binary'), 'image/gif'],
        ['note.txt', Buffer.from('hello world', 'utf8'), 'text/plain'],
      ];

      for (const [name, buf, type] of badFiles) {
        const form = new FormData();
        form.append('files', new Blob([buf], { type }), name);
        const res = await apiMultipart('/upload/images', form, landlord.accessToken);
        assertErrorStatus(res, 400);
      }
    },
  );

  test(
    '[T2] [FR-UPLOAD-002/AC-UPLOAD-003] POST /upload/images rejects file exceeding 5 MB with 400 or 413',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const huge = Buffer.alloc(5 * 1024 * 1024 + 1, 0);
      const form = new FormData();
      form.append('files', new Blob([huge], { type: 'image/png' }), 'huge.png');

      const res = await apiMultipart('/upload/images', form, landlord.accessToken);
      assertErrorStatus(res, [400, 413]);
    },
  );

  test(
    '[T2] [FR-UPLOAD-001/AC-UPLOAD-004] POST /upload/images rejects 11 files in one request with 400 or 413',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const form = new FormData();
      for (let i = 0; i < 11; i += 1) {
        const buf = buildMinimalPngBuffer(i * 15, 50, 90);
        form.append('files', new Blob([buf], { type: 'image/png' }), `img-${i + 1}.png`);
      }

      const res = await apiMultipart('/upload/images', form, landlord.accessToken);
      assertErrorStatus(res, [400, 413]);
    },
  );

  test(
    '[T2] [FR-UPLOAD-001] POST /upload/images rejects empty multipart body or wrong field name with 400',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const emptyRes = await apiMultipart('/upload/images', new FormData(), landlord.accessToken);
      assertErrorStatus(emptyRes, 400);

      const wrongFieldRes = await apiMultipart(
        '/upload/images',
        buildSinglePngForm('avatar'),
        landlord.accessToken,
      );
      assertErrorStatus(wrongFieldRes, 400);
    },
  );
});
