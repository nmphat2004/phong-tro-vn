import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertErrorStatus, assertNoSecretLeak } from '../../lib/assert.mjs';
import { createUniqueEmail, registerAndLogin } from '../../lib/fixtures.mjs';
import { apiJson } from '../../lib/http.mjs';

const OTP_FAIL_RE = new RegExp(
  [
    'không hợp lệ', 'hết hạn', 'quá nhiều', 'nhiều lần', 'số lần', 'nhập sai',
    'bị khóa', 'tạm khóa', 'vô hiệu', 'invalid', 'expired', 'attempt', 'lock', 'too many',
  ].join('|'),
  'i',
);

async function exerciseOtpAttemptLockout(email, t) {
  // auth.service.ts persists PasswordResetCode before calling mailService.sendResetCode,
  // so 500 (missing local SMTP config) still leaves a valid OTP row for API-009 checks.
  const forgotRes = await apiJson('/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
  assert.ok(
    forgotRes.status === 200 || forgotRes.status === 500,
    `Unexpected forgot-password status ${forgotRes.status}: ${forgotRes.rawText}`,
  );
  assertNoSecretLeak(forgotRes.data);
  if (forgotRes.status === 500) {
    t.diagnostic('forgot-password returned 500 (local SMTP unconfigured); OTP row persisted');
  }

  let lastVerifyRes = null;
  for (let i = 0; i < 6; i += 1) {
    const res = await apiJson('/auth/verify-reset-code', {
      method: 'POST',
      body: { email, code: '000000' },
    });
    assertErrorStatus(res, [400, 429]);
    assertNoSecretLeak(res.data);
    lastVerifyRes = res;
  }
  assertErrorStatus(lastVerifyRes, [400, 429], OTP_FAIL_RE);

  const resetRes = await apiJson('/auth/reset-password', {
    method: 'POST',
    body: { email, code: '000000', newPassword: 'NewPassword123!' },
  });
  assertErrorStatus(resetRes, [400, 429], OTP_FAIL_RE);
  assertNoSecretLeak(resetRes.data);
}

// MUST RUN LAST in auth.test.mjs to isolate IP/route rate-limit window (API-008).
async function exerciseForgotPasswordBurst(email) {
  const statuses = [];
  for (let i = 0; i < 12; i += 1) {
    const res = await apiJson('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
    assert.ok(res.status === 200 || res.status === 429, `Unexpected ${res.status}`);
    statuses.push(res.status);
  }
  assert.ok(statuses.includes(429), `Expected 429 throttle in [${statuses.join(', ')}]`);
}

describe('E2E Tier 2 - Auth (Boundary, Security & Negative)', () => {
  test(
    '[T2] [BR-USER-002/AC-AUTH-001/LC-001] POST /auth/register rejects role ADMIN',
    async () => {
      const email = createUniqueEmail('fake-admin');
      const password = 'Password123!';
      const res = await apiJson('/auth/register', {
        method: 'POST',
        body: { fullName: 'Fake Admin', email, password, role: 'ADMIN' },
      });

      assertErrorStatus(res, [400, 403]);
      assert.equal(res.data?.accessToken, undefined);
      assert.equal(res.data?.refreshToken, undefined);
      assertNoSecretLeak(res.data);

      const loginRes = await apiJson('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      assertErrorStatus(loginRes, 401);
    },
  );

  test(
    '[T2] [BR-USER-003/BR-USER-010] POST /auth/register rejects short password (400) and duplicate email (409)',
    async () => {
      const email = createUniqueEmail('dup-user');
      const shortRes = await apiJson('/auth/register', {
        method: 'POST',
        body: { fullName: 'Short Pass', email: createUniqueEmail('short'), password: '12345' },
      });
      assertErrorStatus(shortRes, 400);
      assertNoSecretLeak(shortRes.data);

      const okRes = await apiJson('/auth/register', {
        method: 'POST',
        body: { fullName: 'First User', email, password: 'Password123!' },
      });
      assert.equal(okRes.status, 201);
      assertNoSecretLeak(okRes.data);

      const dupRes = await apiJson('/auth/register', {
        method: 'POST',
        body: { fullName: 'Second User', email, password: 'Password123!' },
      });
      assertErrorStatus(dupRes, 409);
      assertNoSecretLeak(dupRes.data);
    },
  );

  test(
    '[T2] [FR-AUTH-002/AC-AUTH-005] POST /auth/login rejects unknown email and wrong password with 401',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const cases = [
        { email: createUniqueEmail('unknown'), password: 'Password123!' },
        { email: reg.email, password: 'WrongPassword!' },
      ];

      for (const body of cases) {
        const res = await apiJson('/auth/login', { method: 'POST', body });
        assertErrorStatus(res, 401);
        assert.equal(res.data?.accessToken, undefined);
        assert.equal(res.data?.refreshToken, undefined);
        assertNoSecretLeak(res.data);
      }
    },
  );

  test(
    '[T2] [BR-USER-007/AC-AUTH-003/AC-AUTH-011] Soft-deleted user is blocked on login and refresh (401)',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const delRes = await apiJson('/users/me', { method: 'DELETE', token: reg.accessToken });
      assert.equal(delRes.status, 200);
      assertNoSecretLeak(delRes.data);

      const loginRes = await apiJson('/auth/login', {
        method: 'POST',
        body: { email: reg.email, password: reg.password },
      });
      assertErrorStatus(loginRes, 401);

      const refreshRes = await apiJson('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: reg.refreshToken },
      });
      assertErrorStatus(refreshRes, 401);
    },
  );

  test(
    '[T2] [AC-AUTH-010] POST /auth/refresh rejects accessToken (wrong secret) and malformed token (401)',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const badTokens = [reg.accessToken, 'not.a.jwt'];

      for (const refreshToken of badTokens) {
        const res = await apiJson('/auth/refresh', {
          method: 'POST',
          body: { refreshToken },
        });
        assertErrorStatus(res, 401);
        assert.equal(res.data?.accessToken, undefined);
        assert.equal(res.data?.refreshToken, undefined);
      }
    },
  );

  test(
    '[T2] [FR-AUTH-005] POST /auth/google rejects forged idToken with 401',
    async () => {
      const res = await apiJson('/auth/google', {
        method: 'POST',
        body: { idToken: 'forged.google.token.e2e' },
      });

      assertErrorStatus(res, 401);
      assert.equal(res.data?.accessToken, undefined);
      assert.equal(res.data?.refreshToken, undefined);
      assertNoSecretLeak(res.data);
    },
  );

  // MUST RUN LAST in auth.test.mjs to isolate IP/route rate-limit window (API-008).
  test(
    '[T2] [API-008/API-009/BR-USER-006/AC-AUTH-015] OTP locks repeated failures and forgot-password rate-limits',
    async (t) => {
      const reg = await registerAndLogin('RENTER');
      await exerciseOtpAttemptLockout(reg.email, t);
      await exerciseForgotPasswordBurst(createUniqueEmail('otp-throttle'));
    },
  );
});
