# Đã làm — docs — architecture

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Chốt `LC-001…LC-012`, cập nhật ADR, quy tắc nghiệp vụ và tài liệu liên quan (Antigravity)

- Việc: chốt `LC-001…LC-012` ở `pending/{tech,product}.md`; cập nhật `ADR-001..016` và thêm `ADR-017..019`; bổ sung `BR-ROOM-012`, `BR-PRICE-009`, `BR-TRUST-001..003`, chốt nhóm `MONEY`/`DATA`; đồng bộ `AGENTS.md`, `domain.md`, `features-roadmap.md`, `tech-stack.md`, `data-model.md`, `system-overview.md`.
- Mã: `LC-001…LC-012`, `ADR-001…ADR-019`, `BR-ROOM-008`, `BR-ROOM-012`, `BR-PRICE-009`, `BR-MONEY-001…006`, `BR-DATA-002/004/008`, `BR-TRUST-001…003`
- File: `docs/progress/pending/{tech,product}.md`, `docs/architecture/{decisions,data-model,system-overview}.md`, `docs/business-rules.md`, `AGENTS.md`, `backend/AGENTS.md`, `frontend/AGENTS.md`, `docs/agent-start/{api,web}.md`
- Kiểm: `node tools/gen-agent-start.ts --check` (exit `0`), `node tools/check-docs.ts` (`Đạt: 70 file, 0 lỗi`)
- Commit: chưa commit (đợi kiểm cổng M1)
- Còn lại: không
