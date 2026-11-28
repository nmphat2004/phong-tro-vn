import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { apiJson } from '../../lib/http.mjs';
import {
  createCleanRooms,
  ensureAdminToken,
  registerAndLogin,
} from '../../lib/fixtures.mjs';

describe('Tier 1 — Room Listing Quota (FR-ROOM-011 / LC-009)', () => {
  test(
    '[T1] [FR-ROOM-011/LC-009] GET /rooms/quota returns 0/3 UNVERIFIED for fresh landlord',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const res = await apiJson('/rooms/quota', { token: landlord.accessToken });

      assert.equal(res.status, 200, res.rawText);
      assert.equal(res.data.used, 0);
      assert.equal(res.data.limit, 3);
      assert.equal(res.data.verificationLevel, 'UNVERIFIED');
    },
  );

  test(
    '[T1] [FR-ROOM-011/LC-009/BR-ROOM-012] Unverified landlord creates 3 AVAILABLE ' +
      'rooms and quota tracks 0 -> 1 -> 2 -> 3',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');

      for (let expectedUsed = 1; expectedUsed <= 3; expectedUsed += 1) {
        const [room] = await createCleanRooms(landlord.accessToken, 1);
        assert.equal(room.status, 'AVAILABLE');

        const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
        assert.equal(quota.status, 200, quota.rawText);
        assert.equal(quota.data.used, expectedUsed);
        assert.equal(quota.data.limit, 3);
      }
    },
  );

  test(
    '[T1] [FR-ROOM-011/LC-009] Admin verification upgrades landlord quota limit from 3 to 10',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const adminToken = await ensureAdminToken();

      const verifyRes = await apiJson(`/admin/users/${landlord.user.id}/verify`, {
        method: 'PUT',
        token: adminToken,
      });
      assert.equal(verifyRes.status, 200, verifyRes.rawText);
      assert.equal(verifyRes.data.isVerified, true);

      const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(quota.status, 200, quota.rawText);
      assert.equal(quota.data.limit, 10);
      assert.notEqual(quota.data.verificationLevel, 'UNVERIFIED');
    },
  );

  test(
    '[T1] [FR-ROOM-011/LC-009/BR-ROOM-012] Verified landlord creates 10 AVAILABLE rooms up to 10/10',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const adminToken = await ensureAdminToken();

      const verifyRes = await apiJson(`/admin/users/${landlord.user.id}/verify`, {
        method: 'PUT',
        token: adminToken,
      });
      assert.equal(verifyRes.status, 200, verifyRes.rawText);

      const rooms = await createCleanRooms(landlord.accessToken, 10);
      assert.equal(rooms.length, 10);
      for (const room of rooms) {
        assert.equal(room.status, 'AVAILABLE');
      }

      const quota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(quota.status, 200, quota.rawText);
      assert.equal(quota.data.used, 10);
      assert.equal(quota.data.limit, 10);
    },
  );

  test(
    '[T1] [FR-ROOM-011/LC-009] Soft-hiding or marking room RENTED frees active quota slot',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const rooms = await createCleanRooms(landlord.accessToken, 3);

      const delRes = await apiJson(`/rooms/${rooms[0].id}`, {
        method: 'DELETE',
        token: landlord.accessToken,
      });
      assert.equal(delRes.status, 200, delRes.rawText);
      const afterDel = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(afterDel.status, 200);
      assert.equal(afterDel.data.used, 2);

      const rentRes = await apiJson(`/rooms/${rooms[1].id}`, {
        method: 'PUT',
        token: landlord.accessToken,
        body: { status: 'RENTED' },
      });
      assert.equal(rentRes.status, 200, rentRes.rawText);
      const afterRent = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(afterRent.status, 200);
      assert.equal(afterRent.data.used, 1);

      const [replacement] = await createCleanRooms(landlord.accessToken, 1);
      assert.equal(replacement.status, 'AVAILABLE');
      const finalQuota = await apiJson('/rooms/quota', { token: landlord.accessToken });
      assert.equal(finalQuota.status, 200);
      assert.equal(finalQuota.data.used, 2);
      assert.equal(finalQuota.data.limit, 3);
    },
  );
});
