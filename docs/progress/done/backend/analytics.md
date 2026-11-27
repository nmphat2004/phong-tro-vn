# Đã làm — backend — analytics

Mục mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### `AiService` không làm sập backend khi thiếu `GEMINI_API_KEY` (Antigravity)

- Việc: bỏ `throw new Error` trong hàm dựng `AiService` khi thiếu `GEMINI_API_KEY`/`GEMINI_API_KEY_BACKUP` (đổi sang `logger.warn`), `generateText` trả `''` an toàn; viết unit test TDD `ai.service.spec.ts` (đỏ → xanh).
- Mã: `ENG-012`
- File: `backend/src/analytics/ai.service.ts`, `backend/src/analytics/ai.service.spec.ts`
- Kiểm: `npm test` (2/2 test `ai.service.spec.ts`, 24/24 toàn suite đạt); `npx eslint` đạt; `npm run build` đạt
- Commit: chưa commit

### Viết unit test cho `PriceEstimatorService` (Antigravity)

- Việc: viết `price-estimator.service.spec.ts` kiểm tra ngưỡng 5 mẫu OLS, lọc ngoại lệ `1.5*IQR`, kẹp AI ±30%, chặn biên 500.000–50.000.000 đ, và phân loại `low`/`fair`/`high`/`very_high`.
- Mã: `ENG-003`; `BR-PRICE-001…006`, `AC-ANALYTICS-001…005`
- File: `backend/src/analytics/price-estimator.service.spec.ts`
- Kiểm: `npm test` (5/5 test `price-estimator.service.spec.ts` đạt); `npx eslint` đạt; `npm run build` đạt
- Commit: chưa commit
- Còn lại: `AC-ANALYTICS-006` (`AiService`), `AC-ANALYTICS-007` (`NeighborhoodService`)
