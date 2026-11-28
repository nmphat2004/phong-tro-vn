import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  assertCapabilities,
  assertDecimalString,
  assertErrorStatus,
  assertNoSecretLeak,
  assertUtcIso,
} from '../../lib/assert.mjs';
import { createCleanRooms, registerAndLogin } from '../../lib/fixtures.mjs';
import { apiJson } from '../../lib/http.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('E2E Tier 1 - Users (Happy Path)', () => {
  test(
    '[T1] [FR-USER-001/AC-USER-003/LC-001] GET /users/me returns safe profile, capabilities, and UTC createdAt',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER', fullName: 'Profile Renter' });
      const res = await apiJson('/users/me', { token: reg.accessToken });

      assert.equal(res.status, 200, `Expected 200, got ${res.status}: ${res.rawText}`);
      assert.equal(res.data?.id, reg.user.id);
      assert.equal(res.data?.email, reg.email);
      assert.equal(res.data?.fullName, 'Profile Renter');
      assert.equal(res.data?.role, 'RENTER');
      assertCapabilities(res.data, []);
      assertUtcIso(res.data?.createdAt, 'user.createdAt');
      assertNoSecretLeak(res.data);
    },
  );

  test(
    '[T1] [FR-USER-002/FR-USER-003/AC-USER-002] PUT /users/me updates profile fields and switches RENTER <-> LANDLORD',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const up1 = await apiJson('/users/me', {
        method: 'PUT',
        token: reg.accessToken,
        body: {
          fullName: 'Nguyen E2E',
          phone: '0901234567',
          avatarUrl: 'https://example.com/a.png',
          role: 'LANDLORD',
        },
      });
      assert.equal(up1.status, 200, `Expected 200, got ${up1.status}: ${up1.rawText}`);
      assertNoSecretLeak(up1.data);

      const me1 = await apiJson('/users/me', { token: reg.accessToken });
      assert.equal(me1.status, 200);
      assert.equal(me1.data?.fullName, 'Nguyen E2E');
      assert.equal(me1.data?.phone, '0901234567');
      assert.equal(me1.data?.avatarUrl, 'https://example.com/a.png');
      assert.equal(me1.data?.role, 'LANDLORD');

      const up2 = await apiJson('/users/me', {
        method: 'PUT',
        token: reg.accessToken,
        body: { role: 'RENTER' },
      });
      assert.equal(up2.status, 200);
      const me2 = await apiJson('/users/me', { token: reg.accessToken });
      assert.equal(me2.data?.role, 'RENTER');
    },
  );

  test(
    '[T1] [FR-USER-004/AC-USER-003] PUT /users/change-password updates hash without leaking passwordHash',
    async () => {
      const reg = await registerAndLogin({ role: 'RENTER' });
      const newPassword = 'NewPassword456!';
      const chg = await apiJson('/users/change-password', {
        method: 'PUT',
        token: reg.accessToken,
        body: { currentPassword: reg.password, newPassword },
      });
      assert.equal(chg.status, 200, `Expected 200, got ${chg.status}: ${chg.rawText}`);
      assertNoSecretLeak(chg.data);

      const oldLogin = await apiJson('/auth/login', {
        method: 'POST',
        body: { email: reg.email, password: reg.password },
      });
      assertErrorStatus(oldLogin, 401);

      const newLogin = await apiJson('/auth/login', {
        method: 'POST',
        body: { email: reg.email, password: newPassword },
      });
      assert.equal(newLogin.status, 200);
      assertNoSecretLeak(newLogin.data);
    },
  );

  test(
    '[T1] [FR-USER-006/FR-USER-009/AC-USER-008] POST /users/saved-rooms/:roomId is idempotent and GET is true',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const [room] = await createCleanRooms(landlord.accessToken, 1);
      const renter = await registerAndLogin({ role: 'RENTER' });

      const s1 = await apiJson(`/users/saved-rooms/${room.id}`, {
        method: 'POST',
        token: renter.accessToken,
      });
      assert.ok(s1.status === 200 || s1.status === 201);
      assert.equal(s1.data?.saved, true);

      const s2 = await apiJson(`/users/saved-rooms/${room.id}`, {
        method: 'POST',
        token: renter.accessToken,
      });
      assert.ok(s2.status === 200 || s2.status === 201);
      assert.equal(s2.data?.saved, true);

      const check = await apiJson(`/users/saved-rooms/${room.id}`, { token: renter.accessToken });
      assert.equal(check.status, 200);
      assert.equal(check.data?.saved, true);

      const notifs = await apiJson('/notifications', { token: landlord.accessToken });
      assert.equal(notifs.status, 200);
      const savedNotifs = (notifs.data || []).filter(
        (n) => n.type === 'SAVED_ROOM' && n.link === `/rooms/${room.id}`,
      );
      assert.ok(savedNotifs.length >= 1, 'Expected SAVED_ROOM notification for landlord');
    },
  );

  test(
    '[T1] [FR-USER-008/AC-USER-010] GET /users/saved-rooms returns newest-first with decimal price and phone',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      await apiJson('/users/me', {
        method: 'PUT',
        token: landlord.accessToken,
        body: { phone: '0909111222' },
      });
      const [r1, r2] = await createCleanRooms(landlord.accessToken, 2);
      const renter = await registerAndLogin({ role: 'RENTER' });

      await apiJson(`/users/saved-rooms/${r1.id}`, { method: 'POST', token: renter.accessToken });
      await sleep(30);
      await apiJson(`/users/saved-rooms/${r2.id}`, { method: 'POST', token: renter.accessToken });

      const list = await apiJson('/users/saved-rooms', { token: renter.accessToken });
      assert.equal(list.status, 200);
      assert.equal(list.data?.length, 2);
      assert.equal(list.data[0].id, r2.id);
      assert.equal(list.data[1].id, r1.id);
      assertDecimalString(list.data[0].price, '3500000.00', 'savedRoom.price');
      assert.equal(typeof list.data[0].owner?.phone, 'string');
      assertNoSecretLeak(list.data);
    },
  );

  test(
    '[T1] [FR-USER-005/FR-USER-007/AC-USER-007] DELETE /users/saved-rooms/:id unsaves and DELETE /users/me deletes',
    async () => {
      const landlord = await registerAndLogin({ role: 'LANDLORD' });
      const [room] = await createCleanRooms(landlord.accessToken, 1);
      const renter = await registerAndLogin({ role: 'RENTER' });

      await apiJson(`/users/saved-rooms/${room.id}`, { method: 'POST', token: renter.accessToken });
      const unsave = await apiJson(`/users/saved-rooms/${room.id}`, {
        method: 'DELETE',
        token: renter.accessToken,
      });
      assert.equal(unsave.status, 200);
      assert.equal(unsave.data?.saved, false);

      const del = await apiJson('/users/me', { method: 'DELETE', token: renter.accessToken });
      assert.equal(del.status, 200);
      assertNoSecretLeak(del.data);

      const afterMe = await apiJson('/users/me', { token: renter.accessToken });
      assert.ok(afterMe.status !== 500, `Unexpected 500 after soft-delete: ${afterMe.rawText}`);
      assert.ok(afterMe.status === 200 || afterMe.status === 401);
      if (afterMe.status === 200) {
        assert.ok(afterMe.data === null || afterMe.rawText === '');
      }
    },
  );
});
