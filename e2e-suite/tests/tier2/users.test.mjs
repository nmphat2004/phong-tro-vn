import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertErrorStatus, assertNoSecretLeak } from '../../lib/assert.mjs';
import {
  createCleanRooms,
  ensureAdminToken,
  registerAndLogin,
} from '../../lib/fixtures.mjs';
import { apiJson } from '../../lib/http.mjs';

const MISSING_UUID = '00000000-0000-4000-8000-000000000000';

describe('E2E Tier 2 - Users (AuthZ, Validation & Edge Cases)', () => {
  test(
    '[T2] [FR-USER-001..009] All /users/* routes reject missing or invalid Bearer token with 401',
    async () => {
      const routes = [
        ['GET', '/users/me', undefined],
        ['PUT', '/users/me', { fullName: 'X' }],
        ['DELETE', '/users/me', undefined],
        ['PUT', '/users/change-password', { currentPassword: 'a', newPassword: 'b' }],
        ['GET', '/users/saved-rooms', undefined],
        ['GET', `/users/saved-rooms/${MISSING_UUID}`, undefined],
        ['POST', `/users/saved-rooms/${MISSING_UUID}`, undefined],
        ['DELETE', `/users/saved-rooms/${MISSING_UUID}`, undefined],
      ];

      for (const [method, path, body] of routes) {
        const noAuth = await apiJson(path, { method, body });
        assertErrorStatus(noAuth, 401);
        const badAuth = await apiJson(path, { method, body, token: 'invalid.jwt.token' });
        assertErrorStatus(badAuth, 401);
      }
    },
  );

  test(
    '[T2] [BR-USER-001/AC-USER-001] PUT /users/me rejects role ADMIN and unknown role with 400',
    async () => {
      const renter = await registerAndLogin({ role: 'RENTER' });
      for (const badRole of ['ADMIN', 'MODERATOR_BOGUS']) {
        const res = await apiJson('/users/me', {
          method: 'PUT',
          token: renter.accessToken,
          body: { role: badRole },
        });
        assertErrorStatus(res, 400);
        assertNoSecretLeak(res.data);
      }

      const me = await apiJson('/users/me', { token: renter.accessToken });
      assert.equal(me.status, 200);
      assert.equal(me.data?.role, 'RENTER');
    },
  );

  test(
    '[T2] [BR-USER-003/AC-USER-004/AC-USER-012] PUT /users/change-password rejects wrong/same/<6-char passwords',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const cases = [
        { currentPassword: 'Wrong123!', newPassword: 'ValidNew123!', expected: 401 },
        { currentPassword: reg.password, newPassword: reg.password, expected: 400 },
        { currentPassword: reg.password, newPassword: '123', expected: 400 },
      ];

      for (const tc of cases) {
        const res = await apiJson('/users/change-password', {
          method: 'PUT',
          token: reg.accessToken,
          body: { currentPassword: tc.currentPassword, newPassword: tc.newPassword },
        });
        assertErrorStatus(res, tc.expected);
        assertNoSecretLeak(res.data);
      }

      const login = await apiJson('/auth/login', {
        method: 'POST',
        body: { email: reg.email, password: reg.password },
      });
      assert.equal(login.status, 200);
    },
  );

  test(
    '[T2] [FR-USER-005/AC-USER-006/BR-ADMIN-006] ADMIN cannot self-delete (403) or self-demote (400/403)',
    async () => {
      const adminToken = await ensureAdminToken();
      const delRes = await apiJson('/users/me', { method: 'DELETE', token: adminToken });
      assertErrorStatus(delRes, 403);

      const demoteRes = await apiJson('/users/me', {
        method: 'PUT',
        token: adminToken,
        body: { role: 'RENTER' },
      });
      assertErrorStatus(demoteRes, [400, 403]);

      const me = await apiJson('/users/me', { token: adminToken });
      assert.equal(me.status, 200);
      assert.equal(me.data?.role, 'ADMIN');
      assertNoSecretLeak(me.data);
    },
  );

  test(
    '[T2] [AC-USER-011/FR-USER-007] Save nonexistent room returns 404 and unsave nonexistent room is idempotent 200',
    async () => {
      const renter = await registerAndLogin({ role: 'RENTER' });
      const saveRes = await apiJson(`/users/saved-rooms/${MISSING_UUID}`, {
        method: 'POST',
        token: renter.accessToken,
      });
      assertErrorStatus(saveRes, 404);

      const unsaveRes = await apiJson(`/users/saved-rooms/${MISSING_UUID}`, {
        method: 'DELETE',
        token: renter.accessToken,
      });
      assert.equal(unsaveRes.status, 200);
      assert.equal(unsaveRes.data?.saved, false);
    },
  );

  test(
    '[T2] [BR-DATA-007/AC-USER-009] Self-save skips notification and saved-rooms hides deleted owners',
    async () => {
      const landlord1 = await registerAndLogin({ role: 'LANDLORD' });
      const landlord2 = await registerAndLogin({ role: 'LANDLORD' });
      const renter = await registerAndLogin({ role: 'RENTER' });
      const [r1] = await createCleanRooms(landlord1.accessToken, 1);
      const [r2] = await createCleanRooms(landlord2.accessToken, 1);

      await apiJson(`/users/saved-rooms/${r1.id}`, { method: 'POST', token: landlord1.accessToken });
      const notifs = await apiJson('/notifications', { token: landlord1.accessToken });
      assert.equal(notifs.status, 200);
      const selfAlerts = (notifs.data || []).filter((n) => n.type === 'SAVED_ROOM');
      assert.equal(selfAlerts.length, 0);

      await apiJson(`/users/saved-rooms/${r1.id}`, { method: 'POST', token: renter.accessToken });
      await apiJson(`/users/saved-rooms/${r2.id}`, { method: 'POST', token: renter.accessToken });
      const delOwner2 = await apiJson('/users/me', { method: 'DELETE', token: landlord2.accessToken });
      assert.equal(delOwner2.status, 200);

      const saved = await apiJson('/users/saved-rooms', { token: renter.accessToken });
      assert.equal(saved.status, 200);
      const ids = (saved.data || []).map((room) => room.id);
      assert.ok(ids.includes(r1.id), 'Expected active owner room in saved-rooms');
      assert.ok(!ids.includes(r2.id), 'Deleted owner room must be hidden (BR-DATA-007)');
    },
  );
});
