import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { apiJson } from '../../lib/http.mjs';
import {
  buildRoomPayload,
  createCleanRooms,
  ensureAdminToken,
  registerAndLogin,
} from '../../lib/fixtures.mjs';
import { assertErrorStatus } from '../../lib/assert.mjs';

describe('Tier 2 — Room Listing Quota Boundaries & AuthZ', () => {
  test(
    '[T2] [FR-ROOM-011/LC-009/BR-ROOM-012] Unverified landlord 4th AVAILABLE ' +
      'room is rejected with 409 Conflict',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      await createCleanRooms(landlord.accessToken, 3);

      const fourth = await apiJson('/rooms', {
        method: 'POST',
        token: landlord.accessToken,
        body: buildRoomPayload(),
      });
      assertErrorStatus(fourth, 409);
      assert.ok(String(fourth.data?.message || '').length > 0, '409 must explain quota limit');

      const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(quota.status, 200);
      assert.equal(quota.data.used, 3);
      assert.equal(quota.data.limit, 3);
    },
  );

  test(
    '[T2] [FR-ROOM-011/LC-009/BR-ROOM-012] Verified landlord 11th AVAILABLE ' +
      'room is rejected with 409 Conflict',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const adminToken = await ensureAdminToken();

      const verifyRes = await apiJson(`/admin/users/${landlord.user.id}/verify`, {
        method: 'PUT',
        token: adminToken,
      });
      assert.equal(verifyRes.status, 200, verifyRes.rawText);

      await createCleanRooms(landlord.accessToken, 10);

      const eleventh = await apiJson('/rooms', {
        method: 'POST',
        token: landlord.accessToken,
        body: buildRoomPayload(),
      });
      assertErrorStatus(eleventh, 409);

      const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(quota.status, 200);
      assert.equal(quota.data.used, 10);
      assert.equal(quota.data.limit, 10);
    },
  );

  test(
    '[T2] [FR-ROOM-011/LC-001] GET /rooms/quota rejects unauthenticated (401) and RENTER (403)',
    async () => {
      const renter = await registerAndLogin('RENTER');

      const unauth = await apiJson('/rooms/quota');
      assertErrorStatus(unauth, 401);

      const asRenter = await apiJson('/rooms/quota', { token: renter.accessToken });
      assertErrorStatus(asRenter, 403);
    },
  );

  test(
    '[T2] [FR-ROOM-011/LC-009] Quota is isolated per landlord',
    async () => {
      const landlordA = await registerAndLogin('LANDLORD');
      const landlordB = await registerAndLogin('LANDLORD');

      await createCleanRooms(landlordA.accessToken, 3);
      const overflowA = await apiJson('/rooms', {
        method: 'POST',
        token: landlordA.accessToken,
        body: buildRoomPayload(),
      });
      assertErrorStatus(overflowA, 409);

      const quotaB = await apiJson('/rooms/quota', { token: landlordB.accessToken });
      assert.equal(quotaB.status, 200, quotaB.rawText);
      assert.equal(quotaB.data.used, 0);
      assert.equal(quotaB.data.limit, 3);

      const [roomB] = await createCleanRooms(landlordB.accessToken, 1);
      assert.equal(roomB.status, 'AVAILABLE');
    },
  );

  test(
    '[T2] [FR-ROOM-011/LC-009] Revoking verification below existing count blocks ' +
      'new posts (409) without deleting active rooms',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const adminToken = await ensureAdminToken();

      const verifyOn = await apiJson(`/admin/users/${landlord.user.id}/verify`, {
        method: 'PUT',
        token: adminToken,
      });
      assert.equal(verifyOn.status, 200);
      assert.equal(verifyOn.data.isVerified, true);

      await createCleanRooms(landlord.accessToken, 4);

      const verifyOff = await apiJson(`/admin/users/${landlord.user.id}/verify`, {
        method: 'PUT',
        token: adminToken,
      });
      assert.equal(verifyOff.status, 200);
      assert.equal(verifyOff.data.isVerified, false);

      const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(quota.status, 200);
      assert.equal(quota.data.used, 4);
      assert.equal(quota.data.limit, 3);

      const fifth = await apiJson('/rooms', {
        method: 'POST',
        token: landlord.accessToken,
        body: buildRoomPayload(),
      });
      assertErrorStatus(fifth, 409);

      const myRes = await apiJson('/rooms/my-rooms', { token: landlord.accessToken });
      assert.equal(myRes.status, 200);
      const active = myRes.data.filter((r) => r.status === 'AVAILABLE');
      assert.equal(active.length, 4);
    },
  );
});
