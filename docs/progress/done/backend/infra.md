# Đã làm — backend — infra

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Bỏ mật khẩu cứng khỏi Docker, tách `.env.example` và sửa cấu hình E2E backend (Antigravity)

- Việc: parameter hóa `docker-compose.yml`, tạo `backend/.env.example`, gỡ `backend/.env.supabase` khỏi git index, cập nhật `.gitignore`, và thêm `moduleNameMapper` + smoke test `GET /rooms` & `GET /rooms/amenities` ở `backend/test/`.
- Mã: `ENG-006`
- File: `.gitignore`, `docker-compose.yml`, `backend/.env.example`, `backend/test/jest-e2e.json`, `backend/test/app.e2e-spec.ts`
- Kiểm: `git ls-files -- '.env*' 'backend/.env*'` không còn `.env.supabase`; `npm run build`, `npm test` (24/24), `npm run test:e2e` (2/2) đạt với Postgres local
- Commit: chưa commit (đợi kiểm cổng M1)
- Còn lại: cập nhật `DATABASE_URL` trong `backend/.env` cục bộ của máy phát triển về `localhost:5432` nếu đang trỏ host Supabase cũ (`ENOTFOUND`)

### Dựng GitHub Actions CI cho tài liệu, backend và frontend (Antigravity)

- Việc: tạo `.github/workflows/ci.yml` chạy `check-docs.ts` + `gen-agent-start.ts --check`, `npm ci`/`prisma generate`/`lint`/`build`/`test` cho `backend/`, và `npm ci`/`lint`/`build` cho `frontend/`.
- Mã: `ENG-007`
- File: `.github/workflows/ci.yml`
- Kiểm: các lệnh `check-docs.ts`, `gen-agent-start.ts --check`, `backend/` `npm test` + `npm run build`, `frontend/` `npm run build` đã chạy cục bộ đạt
- Commit: chưa commit
- Còn lại: chưa cấu hình `prettier --check` vì chưa định dạng toàn repo
