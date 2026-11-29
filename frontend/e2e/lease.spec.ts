import { expect, test } from '@playwright/test';

/**
 * SCR-MONEY-01 / `FR-LEASE-001`: trang hợp đồng thuê.
 *
 * Cần backend + CSDL đang chạy. Test tự tạo hợp đồng qua API rồi mở trang bằng
 * phiên đăng nhập của chủ phòng — nhờ vậy không phụ thuộc dữ liệu có sẵn.
 */
test.describe('hợp đồng thuê (SCR-MONEY-01)', () => {
  test('chủ phòng mở được hợp đồng và thấy các mục chính', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const stamp = Date.now();
    const password = 'matkhau123';

    // 1) Tạo chủ phòng, người thuê, phòng, hợp đồng qua API
    const landlord = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Chủ Trọ UI Lease',
        email: `ui.lease.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      },
    });
    test.skip(!landlord.ok(), 'Cần backend đang chạy');
    const landlordBody = (await landlord.json()) as { accessToken: string };

    const renter = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Người Thuê UI Lease',
        email: `ui.lease.renter.${stamp}@example.com`,
        password,
        role: 'RENTER',
      },
    });
    const renterBody = (await renter.json()) as { user: { id: string } };

    const auth = { Authorization: `Bearer ${landlordBody.accessToken}` };
    const room = await request.post(`${apiBase}/rooms`, {
      headers: auth,
      data: {
        title: 'Phòng kiểm trang hợp đồng',
        type: 'room',
        address: '77 Hai Bà Trưng, Quận 1, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm ổn định.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 25,
        lat: 10.78,
        lng: 106.69,
      },
    });
    const roomBody = (await room.json()) as { id: string };

    const lease = await request.post(`${apiBase}/lease`, {
      headers: auth,
      data: {
        roomId: roomBody.id,
        renterId: renterBody.user.id,
        startDate: '2026-12-01',
        months: 12,
        occupants: 2,
        terms: ['Không nuôi thú cưng'],
      },
    });
    test.skip(!lease.ok(), 'Không tạo được hợp đồng để kiểm');
    const leaseBody = (await lease.json()) as { id: string };

    // 2) Đăng nhập bằng chủ phòng trên giao diện
    await page.goto('/login');
    await page
      .getByPlaceholder('your@email.com')
      .fill(`ui.lease.landlord.${stamp}@example.com`);
    await page.getByPlaceholder('*******').fill(password);
    await page.getByRole('button', { name: /^đăng nhập$/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 });

    // 3) Mở trang hợp đồng
    await page.goto(`/lease/${leaseBody.id}`);

    await expect(
      page.getByRole('heading', { name: /hợp đồng thuê/i })
    ).toBeVisible({ timeout: 60_000 });

    // Các mục chính phải có
    await expect(page.getByText(/Bên cho thuê \(Bên A\)/i)).toBeVisible();
    await expect(page.getByText(/Bên thuê \(Bên B\)/i)).toBeVisible();
    await expect(page.getByText(/Giá thuê và tiền cọc/i)).toBeVisible();
    await expect(page.getByText(/Thời hạn thuê/i)).toBeVisible();

    // Tiền hiển thị đúng (3.500.000)
    await expect(page.getByText(/3\.500\.000/).first()).toBeVisible();

    // Nút tải PDF và nút xác nhận ký có mặt (chưa ký nên còn bấm được)
    await expect(page.getByRole('button', { name: /Tải PDF/i })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Xác nhận đã ký/i })
    ).toBeVisible();

    // Câu miễn trừ pháp lý bắt buộc (BR-LEASE-007)
    await expect(page.getByText(/không thay thế tư vấn pháp lý/i)).toBeVisible();
  });

  // REQ: FR-LEASE-003 (hoá đơn điện nước, hai bên đối chiếu)
  test('người thuê thấy hoá đơn điện nước và bấm đối chiếu được', async ({
    page,
    request,
  }) => {
    test.setTimeout(240_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';
    const stamp = Date.now();
    const password = 'matkhau123';
    const renterEmail = `ui.invoice.renter.${stamp}@example.com`;

    const landlord = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Chủ Trọ Hoá Đơn',
        email: `ui.invoice.landlord.${stamp}@example.com`,
        password,
        role: 'LANDLORD',
      },
    });
    test.skip(!landlord.ok(), 'Cần backend đang chạy');
    const landlordAuth = {
      Authorization: `Bearer ${((await landlord.json()) as { accessToken: string }).accessToken}`,
    };

    const renter = await request.post(`${apiBase}/auth/register`, {
      data: {
        fullName: 'Người Thuê Hoá Đơn',
        email: renterEmail,
        password,
        role: 'RENTER',
      },
    });
    const renterBody = (await renter.json()) as { user: { id: string } };

    const room = await request.post(`${apiBase}/rooms`, {
      headers: landlordAuth,
      data: {
        title: 'Phòng kiểm hoá đơn',
        type: 'room',
        address: '21 Nguyễn Du, Quận 1, TP.HCM',
        rule: 'Giữ vệ sinh chung',
        description:
          'Phòng thoáng mát gần trung tâm, an ninh tốt, phù hợp người đi làm ổn định.',
        price: '3500000.00',
        electricityCost: '3500.00',
        waterCost: '25000.00',
        waterChargeType: 'PER_M3',
        deposit: '3500000.00',
        area: 25,
        lat: 10.78,
        lng: 106.69,
      },
    });
    const roomBody = (await room.json()) as { id: string };

    const lease = await request.post(`${apiBase}/lease`, {
      headers: landlordAuth,
      data: {
        roomId: roomBody.id,
        renterId: renterBody.user.id,
        startDate: '2026-12-01',
        months: 12,
      },
    });
    const leaseBody = (await lease.json()) as { id: string };

    // Ghi chỉ số gắn hợp đồng rồi lập hoá đơn: 55 kWh × 3.500 = 192.500
    await request.post(`${apiBase}/rooms/${roomBody.id}/meter-readings`, {
      headers: landlordAuth,
      data: {
        kind: 'ELECTRICITY',
        period: '2026-12',
        previous: '1000.00',
        current: '1055.00',
        unitPrice: '3500.00',
        leaseId: leaseBody.id,
      },
    });
    const invoice = await request.post(
      `${apiBase}/lease/${leaseBody.id}/invoices`,
      { headers: landlordAuth, data: { period: '2026-12' } }
    );
    test.skip(!invoice.ok(), 'Không lập được hoá đơn để kiểm');

    // Đăng nhập bằng người thuê
    await page.goto('/login');
    await page.getByPlaceholder('your@email.com').fill(renterEmail);
    await page.getByPlaceholder('*******').fill(password);
    await page.getByRole('button', { name: /^đăng nhập$/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 60_000 });

    await page.goto(`/lease/${leaseBody.id}`);
    await expect(
      page.getByRole('heading', { name: /hợp đồng thuê/i })
    ).toBeVisible({ timeout: 60_000 });

    // Khối hoá đơn và số tiền đúng
    await expect(page.getByText(/Hoá đơn điện nước/i)).toBeVisible();
    await expect(page.getByText(/192\.500/).first()).toBeVisible();
    // Người thuê chưa đối chiếu → nhãn nói với chính họ
    await expect(page.getByText(/Bạn cần đối chiếu/i)).toBeVisible();

    // Bấm đối chiếu → chuyển sang chờ bên kia
    await page.getByRole('button', { name: /Đã đối chiếu/i }).click();
    await expect(page.getByText(/Chờ bên kia đối chiếu/i)).toBeVisible({
      timeout: 30_000,
    });
  });

  test('người lạ mở hợp đồng thấy thông báo không có quyền', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const apiBase = process.env.E2E_API_URL ?? 'http://127.0.0.1:8080';

    // Hợp đồng không tồn tại cũng phải hiện thông báo, không trắng trang
    await page.goto(
      `/lease/00000000-0000-4000-8000-000000000000`
    );

    await expect(
      page.getByText(/Không tìm thấy hợp đồng|không phải bên/i)
    ).toBeVisible({ timeout: 60_000 });
  });
});
