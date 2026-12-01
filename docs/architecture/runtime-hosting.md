# Hạ tầng chạy nền và health check

> **Tóm tắt:** Dịch vụ chạy free tier (Render) **ngủ sau 15 phút không có request vào**. `@Cron` của NestJS chạy trong tiến trình nên **không bắn khi process ngủ** — job đêm không chạy. Đã thêm `/health` để cron ngoài ping, `/internal/cron/daily` để chạy job từ ngoài, và sửa lỗ `@UseGuards()` rỗng ở `/trust/recompute/:id`.
> **Đọc khi:** cấu hình cron/ping trên Render, Vercel, cron-job.org, hoặc khi job đêm có vẻ không chạy.
> **Không cần đọc nếu:** chỉ sửa nghiệp vụ trong module.

## 1. Vì sao cần đọc trang này

`@Cron(CronExpression.EVERY_DAY_AT_2AM)` trong `trust/maintenance.job.ts` chạy **trong tiến trình backend**. Nó chỉ bắn khi process còn sống:

- **Free tier Render** ngủ sau **15 phút** không có request vào → lúc 2:00 UTC process **không tồn tại** → job **không chạy**.
- Thư viện `cron` **không chạy bù** khung giờ bị lỡ. Lỡ hôm nào mất hôm đó.

Nghĩa là 6 việc sau **không bao giờ chạy** trên môi trường ngủ:

1. Tính lại điểm uy tín chủ phòng (`FR-TRUST-003`)
2. Ước lượng giá cho tin cũ hơn 30 ngày (`FR-PRICE-004`)
3. Cảnh báo phòng mới cho bộ lọc đã lưu (`FR-REC-008`)
4. Báo admin khiếu nại quá hạn 48 giờ (`BR-TRUST-007`)
5. Dọn `fraud_scores` + đối soát `avgRating` (`ENG-016`, `API-003`)
6. Tổng hợp chuẩn điện nước theo quận (`ENG-031`)

Hệ quả người dùng thấy: "chưa đủ dữ liệu" ở khối uy tín, không có huy hiệu giá, `/prices/[district]` trống, không nhận cảnh báo phòng mới.

## 2. Giờ chạy: 2:00 UTC = **9:00 giờ Việt Nam**

`EVERY_DAY_AT_2AM` **không** đặt `timeZone`, nên chạy theo giờ máy chủ; container mặc định UTC.

Khi chọn khung giờ ping để giữ service thức, **khung phải phủ 9:00 giờ Việt Nam**, nếu không job vẫn không chạy. Muốn chạy đúng 2:00 giờ Việt Nam thì phải thêm `{ timeZone: 'Asia/Ho_Chi_Minh' }` — nhưng khi đó 2:00 VN nằm **ngoài** khung 7:00–23:00 và job sẽ không chạy nếu ping tắt ban đêm.

## 3. Hai endpoint

| Endpoint | Dùng để | Bảo vệ |
|---|---|---|
| `GET /health` | Cron ngoài ping giữ service thức | Không cần auth, **không chạm CSDL** |
| `POST /internal/cron/daily` | Chạy job đêm từ ngoài (chạy tay khi nghi job lỡ) | Header `x-cron-secret`, so với env `CRON_SECRET` |

`/health` trả `{ status: 'ok', uptimeSeconds, timestamp }`. `uptimeSeconds` nhỏ = vừa cold start, giúp hiểu vì sao request đầu chậm ~30 giây.

**Vì sao `/health` không được chạm CSDL:** ping mỗi 10 phút, 16 giờ/ngày = ~2.900 lượt/tháng. Nếu ping vào `/rooms` thì đó là 2.900 truy vấn CSDL không phục vụ ai. Và health check mà phụ thuộc CSDL thì CSDL chậm sẽ làm bộ cân bằng tải tưởng service chết rồi khởi động lại một service vốn tốt.

**`/internal/cron/daily` chạy NỀN, trả `202` ngay.** Đã đo: job mất **508 giây (8,5 phút)**. Chạy đồng bộ thì Render (timeout ~100 s) và cron-job.org (~30 s) sẽ cắt request giữa chừng, và người gọi tưởng job hỏng nên gọi lại → chạy trùng. Endpoint có cờ `running` để chặn chạy trùng.

**`DISABLE_CRON=true` chỉ tắt lịch tự chạy, không tắt khả năng chạy job.** Endpoint gọi `runNightlyBody()`, **không** phải `runNightly()` — hàm sau có guard `DISABLE_CRON` và sẽ bỏ qua, làm endpoint vô dụng đúng lúc cần nhất.

## 4. Cấu hình khuyến nghị cho demo (free tier)

```
Ping GET /health mỗi 10 phút, khung 7:00–23:00 (giờ Việt Nam)
→ 16 giờ/ngày × 31 ngày = 496 giờ/tháng = 66% hạn mức 750 giờ
```

Vì sao **10 phút** chứ không phải 14: ngưỡng ngủ là 15 phút, ping 14 phút chỉ dư 1 phút — một lần mạng chậm là ngủ và lần ping sau phải cold start 30–60 giây. Ping 10 phút dư 5 phút, **cùng giá tiền**.

Vì sao **không ping 24/7**: 744 giờ/tháng trên hạn mức 750 → dư **6 giờ**. Mỗi lần deploy Render dựng instance mới trong khi instance cũ tắt dần; 5 lần deploy là chạm trần. Vượt trần thì Render **suspend đến hết chu kỳ** — không phải chậm mà là chết. Với demo phỏng vấn, đây là rủi ro không đáng đánh đổi.

Cron 9:00 giờ Việt Nam nằm trong khung 7:00–23:00 nên **job tự chạy**, không cần gọi `/internal/cron/daily` hằng ngày. Giữ endpoint đó để **chạy tay** khi nghi job lỡ (xem log Render không thấy `Xong job đêm`).

## 5. Lỗ bảo mật đã sửa: `@UseGuards()` rỗng

`TrustRecomputeController` từng khai `@UseGuards()` **không tham số** — decorator rỗng, **không chặn gì**. Bất kỳ ai trên Internet gọi được `GET /trust/recompute/<id bất kỳ>`, không cần đăng nhập, và mỗi lần gọi là một lần server **chạy mô hình tính điểm** (đọc đánh giá, tin nhắn, phiếu sửa chữa rồi ghi bảng). Một vòng lặp là đủ làm nghẽn dịch vụ.

Nay yêu cầu `JwtGuard` + `AdminGuard` (`ADR-011`: năng lực `room.moderate`). Test `AC-TRUST-030/031` giữ cho nó không tái phát.

**Bài học:** `@UseGuards()` rỗng trông như "đã có guard" khi đọc lướt. Kiểm bằng cách gọi endpoint mà không có token, không bằng cách đọc decorator.

## 6. Bản sửa cuối: bỏ `@Cron`, dùng "lazy cron" (`ENG-043`)

Ba ngày liền job 9:00 sáng đều lỡ. Nguyên nhân từng ngày một khác nhau, nhưng cùng gốc:

| Ngày | Nguyên nhân | Bằng chứng |
|---|---|---|
| Hôm kia | Dịch vụ ngủ lúc 9:00 | `computedAt` không đổi |
| Hôm qua | Dịch vụ ngủ lúc 9:00 | `503` từ 9:30, `uptime` tính ngược ra 10:16 |
| Hôm nay | **Render tự restart** lúc 10:16 (không deploy) | Log instance chỉ sống từ 03:16 UTC, không có `Bắt đầu job đêm` |

Kết luận: `@Cron` phụ thuộc **process sống đúng giây phút đó**, mà Render free không bảo đảm điều đó — và `cron` **không chạy bù** khung giờ bị lỡ.

### Cách làm mới

`GET /health` **kiêm chạy job khi quá hạn**:

1. Bảng `system_state` ghi `lastRunAt` + `runningSince`
2. Mỗi ping kiểm `isNightlyDue()`: quá **20 giờ** thì chạy job ở nền
3. `runningSince` chặn chạy trùng; quá **30 phút** thì coi là đã chết và cho chạy lại
4. `@Cron` **mặc định TẮT** (cần `ENABLE_INPROCESS_CRON=true` để bật, dùng cho VPS)

**Vì sao 20 giờ chứ không 24:** nếu lần trước chạy 10:20 thì 24 giờ sau là 10:20 hôm sau — trượt ra ngoài khung dịch vụ thức (7:00–23:00) là mất một ngày. 20 giờ cho khoảng dư để lần sau rơi vào buổi sáng. Mọi việc trong job đều idempotent nên chạy sớm hơn không sao.

**Vì sao không ghi `lastRunAt` khi job lỗi:** dữ liệu vẫn cũ, phải để lần ping sau thử lại. Nếu ghi thì job im lặng bỏ qua 20 giờ tiếp theo.

**`/health` trả trạng thái job.** Đây là bằng chứng duy nhất cho biết job có chạy hay không, không cần vào dashboard hosting:

```
GET /health
{
  "status": "ok",
  "uptimeSeconds": 546,
  "job": { "lastRunAt": "2026-12-01T04:36:58.340Z", "runningSince": null,
           "startedByThisPing": false }
}
```

### Kiểm thật (local, mô phỏng đúng luồng)

- Ping 1: `startedByThisPing: true` → job khởi động ở nền
- Ping 2 (ngay sau): `startedByThisPing: false`, `runningSince` có giá trị → cờ chặn trùng hoạt động
- Sau **546 giây**: `lastRunAt` có giá trị → job xong, ghi mốc
- Ping sau đó: `startedByThisPing: false` → không chạy lại

### Còn lại

- Nếu job lỗi liên tục, nó sẽ được thử lại mỗi 10 phút (mỗi lần ping). Lỗi có ghi log và có timeout 30 phút bảo vệ, nhưng **chưa có cảnh báo** khi job lỗi nhiều lần liên tiếp.
- `computedAt` của bảng uy tín chỉ là suy luận; nên xem `job.lastRunAt` ở `/health` là nguồn chính.