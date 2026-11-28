import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { apiJson } from '../../lib/http.mjs';
import {
  buildRoomPayload,
  createCleanRooms,
  ensureAdminToken,
  registerAndLogin,
} from '../../lib/fixtures.mjs';
import { assertErrorStatus, assertPagedMeta } from '../../lib/assert.mjs';

describe('Tier 2 — Rooms Boundary & Negative Cases', () => {
  test(
    '[T2] [FR-ROOM-001/BR-ROOM-002] Unauthenticated (401) and RENTER (403) ' +
      'blocked from landlord room routes',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const renter = await registerAndLogin('RENTER');
      const [room] = await createCleanRooms(landlord.accessToken, 1);

      const routes = [
        { method: 'POST', path: '/rooms', body: buildRoomPayload() },
        { method: 'GET', path: '/rooms/my-rooms' },
        { method: 'PUT', path: `/rooms/${room.id}`, body: { title: 'Blocked Update' } },
        { method: 'DELETE', path: `/rooms/${room.id}` },
      ];

      for (const route of routes) {
        const unauth = await apiJson(route.path, { method: route.method, body: route.body });
        assertErrorStatus(unauth, 401);
        const asRenter = await apiJson(route.path, {
          method: route.method,
          token: renter.accessToken,
          body: route.body,
        });
        assertErrorStatus(asRenter, 403);
      }
    },
  );

  test(
    "[T2] [BR-ROOM-003/AC-ROOM-001] Landlord B cannot update or delete Landlord A's room (403)",
    async () => {
      const landlordA = await registerAndLogin('LANDLORD');
      const landlordB = await registerAndLogin('LANDLORD');
      const [room] = await createCleanRooms(landlordA.accessToken, 1);

      const putRes = await apiJson(`/rooms/${room.id}`, {
        method: 'PUT',
        token: landlordB.accessToken,
        body: { title: 'Hijack Attempt' },
      });
      assertErrorStatus(putRes, 403);

      const delRes = await apiJson(`/rooms/${room.id}`, {
        method: 'DELETE',
        token: landlordB.accessToken,
      });
      assertErrorStatus(delRes, 403);

      const check = await apiJson(`/rooms/${room.id}`);
      assert.equal(check.status, 200);
      assert.equal(check.data.title, room.title);
    },
  );

  test(
    '[T2] [FR-ROOM-001/LC-006/ENG-004/BR-MONEY-003] POST /rooms rejects zero price, ' +
      'negative money, and non-numeric strings (400)',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const invalidCases = [
        { price: '0.00' },
        { price: '-100.00' },
        { deposit: '-1.00' },
        { electricityCost: '3.5tr' },
        { waterCost: 'abc' },
      ];

      for (const overrides of invalidCases) {
        const res = await apiJson('/rooms', {
          method: 'POST',
          token: landlord.accessToken,
          body: buildRoomPayload(overrides),
        });
        assertErrorStatus(res, 400);
      }
    },
  );

  test(
    '[T2] [ENG-010/BR-ROOM-004/BR-ROOM-005/AC-ROOM-002] PUT /rooms/:id rejects ' +
      'forbidden transitions (RENTED -> AVAILABLE, -> PENDING)',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const [room] = await createCleanRooms(landlord.accessToken, 1);

      const rentRes = await apiJson(`/rooms/${room.id}`, {
        method: 'PUT',
        token: landlord.accessToken,
        body: { status: 'RENTED' },
      });
      assert.equal(rentRes.status, 200, rentRes.rawText);
      assert.equal(rentRes.data.status, 'RENTED');

      for (const badStatus of ['AVAILABLE', 'PENDING']) {
        const res = await apiJson(`/rooms/${room.id}`, {
          method: 'PUT',
          token: landlord.accessToken,
          body: { status: badStatus },
        });
        assertErrorStatus(res, [400, 403]);
      }

      const myRes = await apiJson('/rooms/my-rooms', { token: landlord.accessToken });
      assert.equal(myRes.status, 200);
      const stored = myRes.data.find((r) => r.id === room.id);
      assert.ok(stored && stored.status === 'RENTED');
    },
  );

  test(
    '[T2] [ENG-011/AC-ROOM-003/BR-ROOM-011] GET /rooms rejects out-of-range query params ' +
      '(400) and falls back unknown sortBy (200)',
    async () => {
      const invalidQueries = [
        { limit: 101 },
        { limit: 0 },
        { page: 0 },
        { minPrice: -1 },
      ];

      for (const query of invalidQueries) {
        const res = await apiJson('/rooms', { query });
        assertErrorStatus(res, 400);
      }

      const fallbackRes = await apiJson('/rooms', { query: { sortBy: 'bogus_sort' } });
      assert.equal(fallbackRes.status, 200, fallbackRes.rawText);
      assert.ok(Array.isArray(fallbackRes.data.data));
      assertPagedMeta(fallbackRes.data.meta);
    },
  );

  test(
    '[T2] [BR-ROOM-009/BR-ADMIN-003/API-005/AC-ROOM-006] Report blocks owner (403), ' +
      'ADMIN (403), and duplicate renter report (409)',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const renter = await registerAndLogin('RENTER');
      const adminToken = await ensureAdminToken();
      const [room] = await createCleanRooms(landlord.accessToken, 1);

      const ownerRep = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: landlord.accessToken,
        body: { reason: 'Self report attempt' },
      });
      assertErrorStatus(ownerRep, 403);

      const adminRep = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: adminToken,
        body: { reason: 'Admin report attempt' },
      });
      assertErrorStatus(adminRep, 403);

      const first = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: renter.accessToken,
        body: { reason: 'Test report reason' },
      });
      assert.equal(first.status, 201, first.rawText);

      const second = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: renter.accessToken,
        body: { reason: 'Duplicate report reason' },
      });
      assertErrorStatus(second, 409);
    },
  );

  test(
    '[T2] [BR-DATA-007/AC-ROOM-004] GET /rooms returns 404 for unknown id and excludes ' +
      'HIDDEN, PENDING, RENTED, and deleted-owner rooms',
    async () => {
      const missing = await apiJson('/rooms/00000000-0000-4000-8000-000000000000');
      assertErrorStatus(missing, 404);

      const tag = `e2evis-${crypto.randomUUID().slice(0, 8)}`;
      const owner1 = await registerAndLogin('LANDLORD');
      const owner2 = await registerAndLogin('LANDLORD');
      const [hiddenRoom, rentedRoom] = await createCleanRooms(owner1.accessToken, 2, (i) => ({
        title: `${tag} Room ${i}`,
      }));

      const hideRes = await apiJson(`/rooms/${hiddenRoom.id}`, {
        method: 'PUT',
        token: owner1.accessToken,
        body: { status: 'HIDDEN' },
      });
      assert.equal(hideRes.status, 200, hideRes.rawText);
      assert.equal(hideRes.data.status, 'HIDDEN');

      const rentRes = await apiJson(`/rooms/${rentedRoom.id}`, {
        method: 'PUT',
        token: owner1.accessToken,
        body: { status: 'RENTED' },
      });
      assert.equal(rentRes.status, 200, rentRes.rawText);
      assert.equal(rentRes.data.status, 'RENTED');

      const pendingPayload = buildRoomPayload({
        title: `${tag} Phòng trọ siêu rẻ`,
        description: 'Mô tả ngắn',
        imageUrls: ['https://cdn.example.test/rooms/single-only.jpg'],
        imageHashes: [crypto.randomUUID()],
        lat: undefined,
        lng: undefined,
      });
      const pendRes = await apiJson('/rooms', {
        method: 'POST',
        token: owner1.accessToken,
        body: pendingPayload,
      });
      assert.equal(pendRes.status, 201, pendRes.rawText);
      assert.equal(pendRes.data.status, 'PENDING');

      const [deletedOwnerRoom] = await createCleanRooms(owner2.accessToken, 1, {
        title: `${tag} Owner Deleted`,
      });
      const delOwner = await apiJson('/users/me', {
        method: 'DELETE',
        token: owner2.accessToken,
      });
      assert.equal(delOwner.status, 200, delOwner.rawText);

      const search = await apiJson('/rooms', { query: { keyword: tag, limit: 50 } });
      assert.equal(search.status, 200, search.rawText);
      const ids = new Set(search.data.data.map((r) => r.id));
      for (const excludedId of [hiddenRoom.id, rentedRoom.id, pendRes.data.id, deletedOwnerRoom.id]) {
        assert.equal(ids.has(excludedId), false, `Room ${excludedId} must not be public`);
      }
    },
  );
});
