import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  assertCapabilities,
  assertNoSecretLeak,
  decodeJwtPayload,
} from '../../lib/assert.mjs';
import { createUniqueEmail, registerAndLogin } from '../../lib/fixtures.mjs';
import { apiJson } from '../../lib/http.mjs';

describe('E2E Tier 1 - Auth (Happy Path)', () => {
  test(
    '[T1] [FR-AUTH-001/BR-USER-004/LC-001] POST /auth/register creates RENTER with tokens and capabilities',
    async () => {
      const email = createUniqueEmail('t1-renter');
      const res = await apiJson('/auth/register', {
        method: 'POST',
        body: { fullName: 'E2E Renter', email, password: 'Password123!' },
      });

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.user?.email, email);
      assert.equal(res.data?.user?.role, 'RENTER');
      assertCapabilities(res.data.user, []);
      assert.ok(!res.data.user.capabilities.includes('room.create'));
      assert.equal(typeof res.data.accessToken, 'string');
      assert.ok(res.data.accessToken.length > 0);
      assert.equal(typeof res.data.refreshToken, 'string');
      assert.ok(res.data.refreshToken.length > 0);
      assertNoSecretLeak(res.data);
    },
  );

  test(
    '[T1] [FR-AUTH-001/AC-AUTH-001/LC-001] POST /auth/register accepts LANDLORD role and grants room.create capability',
    async () => {
      const email = createUniqueEmail('t1-landlord');
      const res = await apiJson('/auth/register', {
        method: 'POST',
        body: {
          fullName: 'E2E Landlord',
          email,
          password: 'Password123!',
          role: 'LANDLORD',
        },
      });

      assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.user?.role, 'LANDLORD');
      assertCapabilities(res.data.user, ['room.create']);
      assertNoSecretLeak(res.data);
    },
  );

  test(
    '[T1] [FR-AUTH-002/FR-AUTH-003/AC-AUTH-002] POST /auth/login issues 15m accessToken and 7d refreshToken',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER', fullName: 'Login Renter' });
      const res = await apiJson('/auth/login', {
        method: 'POST',
        body: { email: reg.email, password: reg.password },
      });

      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.user?.id, reg.user.id);
      assertCapabilities(res.data.user, []);
      assertNoSecretLeak(res.data);

      const accessPayload = decodeJwtPayload(res.data.accessToken);
      const refreshPayload = decodeJwtPayload(res.data.refreshToken);
      assert.equal(accessPayload.sub, reg.user.id);
      assert.equal(accessPayload.exp - accessPayload.iat, 900);
      assert.equal(refreshPayload.exp - refreshPayload.iat, 604800);

      const me = await apiJson('/users/me', { token: res.data.accessToken });
      assert.equal(me.status, 200);
    },
  );

  test(
    '[T1] [FR-AUTH-004/AC-AUTH-010] POST /auth/refresh rotates token pair for active user',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER', fullName: 'Refresh Renter' });
      const res = await apiJson('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: reg.refreshToken },
      });

      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${res.rawText}`);
      assert.equal(typeof res.data?.accessToken, 'string');
      assert.ok(res.data.accessToken.length > 0);
      assert.equal(typeof res.data?.refreshToken, 'string');
      assert.ok(res.data.refreshToken.length > 0);
      assertNoSecretLeak(res.data);

      const me = await apiJson('/users/me', { token: res.data.accessToken });
      assert.equal(me.status, 200);
      assert.equal(me.data?.id, reg.user.id);
    },
  );

  test(
    '[T1] [FR-AUTH-006/BR-USER-005/AC-AUTH-006] POST /auth/forgot-password returns neutral message for unknown email',
    async () => {
      const missingEmail = createUniqueEmail('missing');
      const res = await apiJson('/auth/forgot-password', {
        method: 'POST',
        body: { email: missingEmail },
      });

      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${res.rawText}`);
      assert.equal(
        res.data?.message,
        'Nếu email tồn tại, mã xác nhận đã được gửi.',
      );
      assert.equal('code' in res.data, false);
      assertNoSecretLeak(res.data);
    },
  );

  test(
    '[T1] [FR-AUTH-010/BR-USER-009/LC-001] Valid Bearer accessToken authenticates protected route',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER', fullName: 'Protected Renter' });
      const res = await apiJson('/users/me', { token: reg.accessToken });

      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.id, reg.user.id);
      assert.equal(res.data?.email, reg.email);
      assertCapabilities(res.data, []);
      assertNoSecretLeak(res.data);
    },
  );
});
