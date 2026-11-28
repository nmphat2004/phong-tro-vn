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
import { assertDecimalString, assertPagedMeta, assertUtcIso } from '../../lib/assert.mjs';

async function createFilterPairRooms(token) {
  const tag = `e2eflt-${crypto.randomUUID().slice(0, 8)}`;
  const amenRes = await apiJson('/rooms/amenities');
  assert.equal(amenRes.status, 200);
  const ac = amenRes.data.find((a) => a.value === 'ac');
  const parking = amenRes.data.find((a) => a.value === 'parking');
  assert.ok(ac && parking, 'Seeded amenities ac and parking must exist');

  const [q10Room] = await createCleanRooms(token, 1, {
    title: `${tag} Phòng Q10 có máy lạnh`,
    address: '268 Lý Thường Kiệt, Quận 10, TP. Hồ Chí Minh',
    price: '2500000.00',
    area: 22,
    amenityIds: [ac.id],
  });
  const [q1Room] = await createCleanRooms(token, 1, {
    title: `${tag} Phòng Q1 giữ xe`,
    address: '123 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    price: '4500000.00',
    area: 35,
    amenityIds: [parking.id],
  });
  return { tag, q10Room, q1Room };
}

async function verifyPreservedEvidence({ roomId, tag, reportId, convId, msgId, renterToken }) {
  const adminToken = await ensureAdminToken();
  const pubRes = await apiJson('/rooms', { query: { keyword: tag, limit: 50 } });
  assert.equal(pubRes.status, 200);
  assert.equal(pubRes.data.data.some((r) => r.id === roomId), false);

  const admRooms = await apiJson('/admin/rooms', {
    token: adminToken,
    query: { status: 'HIDDEN', limit: 100 },
  });
  assert.equal(admRooms.status, 200);
  const hidden = admRooms.data.data.find((r) => r.id === roomId);
  assert.ok(hidden, 'Soft-hidden room must remain visible to admin');
  assert.equal(hidden.status, 'HIDDEN');
  assert.ok(hidden.deletedAt, 'Soft-hidden room must record deletedAt');

  const admReports = await apiJson('/admin/reports', {
    token: adminToken,
    query: { limit: 100 },
  });
  assert.equal(admReports.status, 200);
  assert.ok(admReports.data.data.some((rp) => rp.id === reportId));

  const msgRes = await apiJson(`/chat/conversations/${convId}/messages`, {
    token: renterToken,
    query: { page: 1, limit: 20 },
  });
  assert.equal(msgRes.status, 200);
  assert.ok(msgRes.data.data.some((m) => m.id === msgId));
}

describe('Tier 1 — Rooms Core Lifecycle', () => {
  test(
    '[T1] [FR-ROOM-001/LC-006/ENG-004] POST /rooms creates AVAILABLE room ' +
      'with decimal string money fields',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const payload = buildRoomPayload({
        price: '3500000.00',
        electricityCost: '3567.50',
        waterCost: '15000.00',
        deposit: '3500000.00',
      });
      const res = await apiJson('/rooms', {
        method: 'POST',
        token: landlord.accessToken,
        body: payload,
      });

      assert.equal(res.status, 201, res.rawText);
      assert.equal(res.data.status, 'AVAILABLE');
      assertDecimalString(res.data.price, '3500000.00', 'price');
      assertDecimalString(res.data.electricityCost, '3567.50', 'electricityCost');
      assertDecimalString(res.data.waterCost, '15000.00', 'waterCost');
      assertDecimalString(res.data.deposit, '3500000.00', 'deposit');
      assert.ok(res.data.owner, 'owner object must be returned');
      assert.equal('email' in res.data.owner, false, 'owner.email must be masked');
      assertUtcIso(res.data.createdAt, 'room.createdAt');
    },
  );

  test(
    '[T1] [FR-ROOM-009] GET /rooms/amenities returns seeded amenities ordered by name ascending',
    async () => {
      const res = await apiJson('/rooms/amenities');
      assert.equal(res.status, 200, res.rawText);
      assert.ok(Array.isArray(res.data), 'amenities response must be an array');
      assert.ok(res.data.length >= 11, `expected >= 11 amenities, got ${res.data.length}`);
      assert.ok(res.data.some((a) => a.value === 'ac'), 'seeded ac amenity missing');

      for (let i = 1; i < res.data.length; i += 1) {
        const prev = res.data[i - 1].name;
        const curr = res.data[i].name;
        assert.ok(
          prev.localeCompare(curr) <= 0,
          `Amenities not sorted ascending: "${prev}" before "${curr}"`,
        );
      }
    },
  );

  test(
    '[T1] [FR-ROOM-004/BR-ROOM-007/BR-DATA-001] GET /rooms/:id returns details, ' +
      'masks owner.email, increments viewCount by 1',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const profileRes = await apiJson('/users/me', {
        method: 'PUT',
        token: landlord.accessToken,
        body: { phone: '0909123456' },
      });
      assert.equal(profileRes.status, 200, profileRes.rawText);
      const [room] = await createCleanRooms(landlord.accessToken, 1);

      const r1 = await apiJson(`/rooms/${room.id}`);
      const r2 = await apiJson(`/rooms/${room.id}`);

      assert.equal(r1.status, 200, r1.rawText);
      assert.equal(r2.status, 200, r2.rawText);
      assert.equal(r2.data.viewCount, r1.data.viewCount + 1);
      assert.equal(typeof r1.data.owner.phone, 'string');
      assert.equal('email' in r1.data.owner, false, 'owner.email must not be exposed');
      assertDecimalString(r1.data.price, '3500000.00', 'room.price');
    },
  );

  test(
    '[T1] [FR-ROOM-003/FR-ROOM-010/BR-ROOM-011] GET /rooms filters by keyword, ' +
      'district alias, price/area, amenities, and sorts',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const { tag, q10Room, q1Room } = await createFilterPairRooms(landlord.accessToken);

      const res = await apiJson('/rooms', {
        query: {
          keyword: tag,
          selectedDistrict: 'Q10',
          minPrice: 2000000,
          maxPrice: 3000000,
          minArea: 20,
          maxArea: 30,
          amenities: 'ac',
          sortBy: 'price_asc',
          page: 1,
          limit: 10,
        },
      });

      assert.equal(res.status, 200, res.rawText);
      assertPagedMeta(res.data.meta);
      assert.equal(res.data.meta.page, 1);
      assert.equal(res.data.meta.limit, 10);
      assert.ok(res.data.data.some((r) => r.id === q10Room.id));
      assert.equal(res.data.data.some((r) => r.id === q1Room.id), false);
      for (const item of res.data.data) {
        assert.equal(item.status, 'AVAILABLE');
      }
    },
  );

  test(
    '[T1] [FR-ROOM-005/FR-ROOM-006/ENG-010/BR-ROOM-005] Landlord updates fields, ' +
      'transitions AVAILABLE <-> HIDDEN -> RENTED, and sees all in my-rooms',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const tag = `e2eupd-${crypto.randomUUID().slice(0, 8)}`;
      const [room] = await createCleanRooms(landlord.accessToken, 1, {
        title: `${tag} Phòng ban đầu`,
      });
      const newTitle = `${tag} Phòng đã cập nhật`;

      const u1 = await apiJson(`/rooms/${room.id}`, {
        method: 'PUT',
        token: landlord.accessToken,
        body: { title: newTitle, price: '3600000.00' },
      });
      assert.equal(u1.status, 200, u1.rawText);
      assert.equal(u1.data.title, newTitle);
      assertDecimalString(u1.data.price, '3600000.00', 'updated price');

      for (const nextStatus of ['HIDDEN', 'AVAILABLE', 'RENTED']) {
        const tr = await apiJson(`/rooms/${room.id}`, {
          method: 'PUT',
          token: landlord.accessToken,
          body: { status: nextStatus },
        });
        assert.equal(tr.status, 200, tr.rawText);
        assert.equal(tr.data.status, nextStatus);
      }

      const myRes = await apiJson('/rooms/my-rooms', { token: landlord.accessToken });
      assert.equal(myRes.status, 200, myRes.rawText);
      const mine = myRes.data.find((r) => r.id === room.id);
      assert.ok(mine && mine.status === 'RENTED');

      const pubRes = await apiJson('/rooms', { query: { keyword: tag } });
      assert.equal(pubRes.status, 200);
      assert.equal(pubRes.data.data.some((r) => r.id === room.id), false);
    },
  );

  test(
    '[T1] [FR-ROOM-007/LC-011/BR-ROOM-008] DELETE /rooms/:id soft-hides room ' +
      '(HIDDEN + deletedAt) while preserving reports and chat',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const renter = await registerAndLogin('RENTER');
      const tag = `e2edel-${crypto.randomUUID().slice(0, 8)}`;
      const [room] = await createCleanRooms(landlord.accessToken, 1, {
        title: `${tag} Phòng kiểm tra xóa mềm`,
      });

      const repRes = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: renter.accessToken,
        body: { reason: 'E2E evidence check' },
      });
      assert.equal(repRes.status, 201, repRes.rawText);

      const convRes = await apiJson('/chat/conversations', {
        method: 'POST',
        token: renter.accessToken,
        body: { roomId: room.id },
      });
      assert.equal(convRes.status, 201, convRes.rawText);

      const msgRes = await apiJson(`/chat/conversations/${convRes.data.id}/messages`, {
        method: 'POST',
        token: renter.accessToken,
        body: { content: `Chứng cứ chat ${tag}` },
      });
      assert.equal(msgRes.status, 201, msgRes.rawText);

      const delRes = await apiJson(`/rooms/${room.id}`, {
        method: 'DELETE',
        token: landlord.accessToken,
      });
      assert.equal(delRes.status, 200, delRes.rawText);

      await verifyPreservedEvidence({
        roomId: room.id,
        tag,
        reportId: repRes.data.id,
        convId: convRes.data.id,
        msgId: msgRes.data.id,
        renterToken: renter.accessToken,
      });
    },
  );

  test(
    '[T1] [FR-ROOM-008/BR-ROOM-009] POST /rooms/:id/report creates pending report ' +
      'by non-owner renter',
    async () => {
      const landlord = await registerAndLogin('LANDLORD');
      const renter = await registerAndLogin('RENTER');
      const [room] = await createCleanRooms(landlord.accessToken, 1);

      const res = await apiJson(`/rooms/${room.id}/report`, {
        method: 'POST',
        token: renter.accessToken,
        body: { reason: 'Ảnh không đúng thực tế' },
      });

      assert.equal(res.status, 201, res.rawText);
      assert.equal(res.data.roomId, room.id);
      assert.equal(String(res.data.status).toUpperCase(), 'PENDING');
    },
  );
});
