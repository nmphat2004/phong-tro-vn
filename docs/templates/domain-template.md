# Mẫu `domain.md` cho một module backend

> **Tóm tắt:** Khuôn 16 mục cho `docs/domains/<module>/domain.md` của phong-tro-vn. Nguồn sự thật là code + ADR + mã BR, không có SRS. Người sinh tài liệu miền điền từ code đang chạy và ghi rõ chỗ chưa có.
> **Đọc khi:** Viết mới một `domain.md`, rà lại tài liệu miền sau khi module đổi.
> **Không cần đọc nếu:** Chỉ tra cứu quy tắc nghiệp vụ ([business-rules.md](../business-rules.md)) hoặc kiến trúc ([system-overview.md](../architecture/system-overview.md)).

## Cách dùng mẫu

- Đặt file ở `docs/domains/<module>/domain.md`, `<module>` đúng tên thư mục code: `auth`, `users`, `rooms`, `reviews`, `chat`, `notifications`, `upload`, `fraud`, `analytics`, `recommendation`, `admin`.
- Đọc code trước khi viết: `backend/src/<module>/`, phần model liên quan trong `backend/prisma/schema.prisma`, route tương ứng trong `frontend/src/app/`.
- **Không bịa.** Không có endpoint thì ghi "không có". Chưa xác minh thì ghi "chưa xác minh". Mọi khẳng định kèm đường dẫn file.
- Mọi mục có số đều phải có, kể cả rỗng (ghi "không có"). Xoá dòng hướng dẫn bắt đầu bằng `>` khi điền xong.
- Mã dùng đúng bộ trong [decisions.md](../architecture/decisions.md): `ADR-NNN`, `LC-NNN`, `BR-<MODULE>-NNN`, `FR-<MODULE>-NNN`, `AC-<MODULE>-NNN`, `SCR-<MODULE>-NN`, `ENG-00x`. Cấp mã mới tuần tự, không dùng lại số.
- Luật và mã nghiệp vụ đã có ở [business-rules.md](../business-rules.md); ở đây chỉ **dẫn** mã, không chép nguyên văn luật.
- File > 150 dòng phải mở đầu bằng ba dòng khối `> **Tóm tắt:**`, `> **Đọc khi:**`, `> **Không cần đọc nếu:**`.

---

# 0. Thẻ module

> Khối YAML máy đọc được. Giữ đúng bảy khóa dưới, không thêm. `module` lấy từ `backend/src/app.module.ts`.

```yaml
module: <module>                      # <module>
thu_muc: backend/src/<module>/
so_huu:                               # model/khái niệm module là nơi ghi duy nhất
  - <Model>
khong_so_huu:                         # model module chỉ đọc, ghi rõ ai ghi
  - <Model>                           # <module sở hữu>
api:                                  # tiền tố controller + danh sách endpoint chính
  - <METHOD> /<route>
su_kien_ws:                           # "không có" nếu module không dùng Socket.io
  - <tên sự kiện>                     # namespace chat
man_hinh:                             # route Next.js thuộc module, kèm mã SCR
  - <SCR-...>: /<route>
phu_thuoc:                            # module khác gọi trực tiếp bằng service
  - <module>
```

---

# 1. Tổng quan

> 2–4 câu: module giải bài toán gì cho người thuê hay chủ phòng, và nó **không** làm gì (việc của module khác).

- **Bài toán:**
- **Mục tiêu đo được:** (ví dụ thời gian phản hồi, số lỗi; hoặc "chưa có số")
- **Phạm vi:**
- **Ngoài phạm vi:**

---

# 2. Phân rã tính năng

> Gom mọi việc module đang làm thành tính năng. Cột "Trạng thái" chỉ nhận `hiện có` hoặc `đề xuất`; tính năng đề xuất phải có dòng trong `docs/proposals/features-roadmap.md` hoặc một `LC-NNN`.

| Mã FR | Tính năng | Trạng thái | Code / nguồn |
|---|---|---|---|
| `FR-<MODULE>-001` | <tên tính năng> | hiện có / đề xuất | `backend/src/<module>/<file>.ts` |

> Tính năng đề xuất dẫn tới [features-roadmap.md](../proposals/features-roadmap.md).

---

# 3. Ngôn ngữ thống nhất

> Thuật ngữ nghiệp vụ ↔ tên trong code/CSDL. Mỗi dòng một khái niệm; không trùng với mục 2.

| Thuật ngữ (người dùng) | Tên trong code/CSDL | Nghĩa | Nguồn |
|---|---|---|---|
| | | | `backend/prisma/schema.prisma` |

---

# 4. Ranh giới và quyết định

> Module ghi model nào, chỉ đọc model nào, gọi service nào của module khác. Dẫn ADR liên quan, không giải thích lại.

- **Sở hữu (ghi):**
- **Không bao giờ sở hữu:**
- **Gọi trực tiếp:** `<module>` — vì sao.
- **Đường CSDL:** chỉ qua `PrismaService`; không `$queryRaw` (ADR-007).

| Quyết định | Mã | Lý do | Ảnh hưởng tới module |
|---|---|---|---|
| | `ADR-NNN` / `LC-NNN` | | |

---

# 5. Mô hình miền

> Chỉ thực thể module đụng tới. Chi tiết cột và ràng buộc ở [data-model.md](../architecture/data-model.md) — không chép lại.

```mermaid
erDiagram
    <ModelA> ||--o{ <ModelB> : has
    <ModelA> {
        string id PK
        string status
    }
    <ModelB> {
        string id PK
        string <modelA>Id FK
    }
```

| Thực thể | Bảng | Vai trò với module (ghi / đọc) | Trạng thái | Chi tiết |
|---|---|---|---|---|
| | | | | [data-model.md](../architecture/data-model.md) mục 2 |

---

# 6. Luồng nghiệp vụ

> Mỗi luồng chính một sơ đồ sequence. Ghi thật chuỗi **Next.js → API → service → Prisma → CSDL**, kèm nhánh lỗi chính. Module có chat thì thêm sơ đồ Socket.io.

## 6.1 <Tên luồng>

```mermaid
sequenceDiagram
    autonumber
    actor U as Người dùng
    participant W as Next.js /<route>
    participant C as <Controller>
    participant S as <Service>
    participant P as Prisma
    participant D as PostgreSQL
    U->>W: thao tác
    W->>C: <METHOD> /<route>
    C->>S: <hàm service>
    S->>P: <truy vấn>
    P->>D: SQL
    D-->>P: kết quả
    P-->>S: bản ghi
    S-->>C: kết quả
    C-->>W: JSON
```

| Bước | Ai | Việc | Điểm chặn / ném lỗi | Nguồn |
|---|---|---|---|---|
| | | | | `backend/src/<module>/<file>.ts` |

---

# 7. Quy tắc nghiệp vụ

> Dẫn mã `BR-…` đã có ở [business-rules.md](../business-rules.md) và thêm mã mới cho module nếu cần (cấp tiếp trong dải của module, không đụng dải module khác). Cột "Thi hành" giống file gốc.

| Mã BR | Ý chính | Code thi hành | Thi hành |
|---|---|---|---|
| `BR-<MODULE>-NNN` | | `backend/src/<module>/<file>.ts` `<hàm>` | chưa code / test / máy: … |

---

# 8. Hợp đồng API

> Đọc `backend/src/<module>/<module>.controller.ts` để lấy đúng method, đường dẫn, guard, DTO. Ghi "không có" nếu module không mở endpoint riêng (ví dụ `prisma`).

| Method và đường dẫn | Việc | Guard | DTO vào | Mã lỗi | Gọi từ web |
|---|---|---|---|---|---|
| `GET /<route>` | | không / `JwtGuard` / `JwtGuard, LandlordGuard` / `JwtGuard, AdminGuard` | | | `frontend/src/lib/api/<file>.ts` |

Sự kiện Socket.io (`backend/src/chat/chat.gateway.ts` là nguồn duy nhất):

| Sự kiện | Chiều | Payload | Điều kiện |
|---|---|---|---|
| | vào / ra | | |

---

# 9. Phân quyền

> Hiện dùng `Role` enum (`ADMIN`, `LANDLORD`, `RENTER`) — ADR-011. Ghi từng chỗ module kiểm vai trò; đó là nợ khi chuyển sang năng lực (`LC-001`).

| Vai trò | Được làm | Chỗ kiểm | Tách nhiệm |
|---|---|---|---|
| `RENTER` | | `backend/src/<module>/…` | |
| `LANDLORD` | | | |
| `ADMIN` | | | |

Trường dữ liệu cần che (dẫn mã `BR-DATA-NNN` trong [business-rules.md](../business-rules.md) mục 11):

| Trường | Ai thấy | Ai không thấy | Mã BR |
|---|---|---|---|
| | | | |

---

# 10. AI (nếu có)

> Chỉ điền cho `fraud`, `analytics`, `recommendation`. Module khác ghi "không có". Ghi rõ dữ liệu gửi ra ngoài (Gemini) và giới hạn máy không được tự vượt.

| Thành phần | Dùng cho | Đầu vào / đầu ra | Giới hạn an toàn | Mã BR / ADR |
|---|---|---|---|---|
| | | | | |

---

# 11. Màn hình

> Mỗi màn một hàng, đường dẫn thật trong `frontend/src/app/`. Chi tiết bố cục ở [docs/frontend/screen-map.md](../frontend/screen-map.md).

| Mã SCR | Màn | Route | Vai trò dùng | Dữ liệu gọi từ |
|---|---|---|---|---|
| `SCR-<MODULE>-NN` | | `/(main)/<route>` | | `frontend/src/lib/api/<file>.ts` |

---

# 12. Phi chức năng

> Ngưỡng thật đọc được từ code; chưa có thì ghi "chưa đặt". Không hứa SLA chưa đo.

| Loại | Ngưỡng / hiện trạng | Cách kiểm | Nguồn |
|---|---|---|---|
| Hiệu năng | | | |
| Giới hạn dữ liệu | (ví dụ `take`, phân trang mặc định) | | |
| Bảo mật / dữ liệu cá nhân | | | |

---

# 13. Nợ kỹ thuật và điểm lệch

> Ghi trung thực mọi thứ đang chạy không đúng khuôn: file quá dài, luật ESLint bị tắt, hàm chép hai nơi, mã không dùng. Mỗi dòng có mã `ENG-00x` hoặc `LC-NNN`.

| Mã | Nội dung | Ảnh hưởng | Đề xuất |
|---|---|---|---|
| `ENG-00x` | | | |

---

# 14. Kiểm thử

> Hiện **không có test nào** trong `backend/src` và `frontend/` (ADR-016). Ghi danh sách test cần viết theo mã `AC-<MODULE>-NNN`.

| Mã AC | Kịch bản | Mức (đơn vị / tích hợp / e2e) | Đã có |
|---|---|---|---|
| `AC-<MODULE>-001` | | đơn vị | chưa |

---

# 15. Truy vết

> Bảng tổng: tính năng (mục 2) ↔ quy tắc (mục 7) ↔ test (mục 14) ↔ mã nợ (mục 13). Đếm bằng tay, ghi số thật.

| Tính năng (mục 2) | Mã BR | Mã AC | ADR / LC | Nợ |
|---|---|---|---|---|
| | | | | |

---

# Quy tắc đầu ra

- Đủ 16 mục 0–15, đúng thứ tự; mục 0 là khối YAML đủ bảy khóa.
- Không chép nguyên văn luật từ `business-rules.md` hay bảng từ `data-model.md`; dẫn mã và link.
- Mọi khẳng định kèm đường dẫn file. Câu chưa kiểm được phải ghi "chưa xác minh".
- Điền xong: rà dấu tiếng Việt, đếm số dòng (mục này cộng mục 0 đến 15 ≤ 500), và kiểm mọi link tương đối trỏ đúng file có thật.
