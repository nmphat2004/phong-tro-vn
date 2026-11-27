# Đã làm — frontend — home & tìm phòng

Mới nhất ở trên. Mẫu mục ở [update-rules.md](../../update-rules.md) mục 6.

<!-- Thêm mục mới ngay dưới dòng này. -->

### Chuyển `src/data/data.ts` sang `src/lib/catalog/` và tách `rooms/page.tsx` (Antigravity)

- Việc: tách `src/data/data.ts` thành `src/lib/catalog/{districts,price-ranges,room-types,index}.ts` và xóa `data.ts` (`WEB-008`); tách `rooms/page.tsx` (808 dòng) xuống còn < 300 dòng với `_components/{rooms-constants.ts,district-ward-modal.tsx,rooms-filter-dropdown.tsx,rooms-filter-bar.tsx}`, gắn `// SCR:ROOM-02` (`WEB-002`).
- Mã: `WEB-008`, `WEB-002`; `SCR-ROOM-01`, `SCR-ROOM-02`, `FR-ROOM-003`, `PIT-203`, `PIT-211`
- File: `frontend/src/lib/catalog/*`, `frontend/src/app/(main)/page.tsx`, `frontend/src/app/(main)/rooms/page.tsx`, `frontend/src/app/(main)/rooms/_components/*`, `frontend/AGENTS.md`
- Kiểm: `npx eslint` các file đã sửa đạt (0 lỗi); `npm run build` trong `frontend/` đạt (exit 0)
- Commit: chưa commit
- Còn lại: `WEB-002` còn `post/page.tsx`, `post/[id]/page.tsx`, `rooms/[id]/page.tsx`, `chat/page.tsx`; chưa mở trình duyệt kiểm trực tiếp trên `npm run dev`
