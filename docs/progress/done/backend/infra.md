# Đã làm — backend — infra

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Dựng GitHub Actions CI cho tài liệu, backend và frontend (Antigravity)

- Việc: tạo `.github/workflows/ci.yml` chạy `check-docs.ts` + `gen-agent-start.ts --check`, `npm ci`/`prisma generate`/`lint`/`build`/`test` cho `backend/`, và `npm ci`/`lint`/`build` cho `frontend/`.
- Mã: `ENG-007`
- File: `.github/workflows/ci.yml`
- Kiểm: các lệnh `check-docs.ts`, `gen-agent-start.ts --check`, `backend/` `npm test` + `npm run build`, `frontend/` `npm run build` đã chạy cục bộ đạt
- Commit: chưa commit
- Còn lại: chưa cấu hình `prettier --check` vì chưa định dạng toàn repo
