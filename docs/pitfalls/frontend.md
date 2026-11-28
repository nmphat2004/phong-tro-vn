# Sổ lỗi — Frontend và giao diện

> **Tóm tắt:** Lỗi đã xảy ra thật trong `frontend/src`: chữ tiếng Việt viết cứng trong component, route một file 847–1.076 dòng, tiền định dạng tay ở 9 chỗ, chưa có màn lỗi/đang tải, `Number()` trên `Decimal`, rẽ nhánh vai trò. Mỗi dòng dẫn `file:dòng` đã kiểm.
> **Đọc khi:** Sửa `frontend/src/**`, route, component, form, màn chi tiết phòng.
> **Không cần đọc nếu:** Chỉ sửa `backend/` hoặc tài liệu.

Cách ghi dòng mới, bậc thi hành và "Gặp lại": [README.md](README.md). Mã trong dải `PIT-201…299`.

## Chữ viết cứng

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-201 | Chữ tiếng Việt viết cứng trong JSX của component dùng chung, không qua hằng hay file nhãn | Cùng một nhãn chép ở nhiều màn rồi lệch nhau ("Đăng tin miễn phí" ở header, "Đăng tin" ở nơi khác); không đổi được ngôn ngữ; sửa một câu phải grep cả repo | Tách hằng theo nhóm chức năng trong `src/lib/messages/<module>.ts` khi chạm màn đó (`WEB-001`); không thêm chuỗi mới viết cứng | `frontend/src/components/layouts/header.tsx:223` ("Trang cá nhân"), `:237` ("Phòng đã lưu"), `:269` ("Đăng tin mới"), `:289` ("Đăng xuất"), `:311-312`; `components/room/room-card.tsx:107`, `:180` ("Còn phòng"/"Đã thuê"/"Đã cho thuê") | ghi | 0 |
| PIT-202 | Cùng trạng thái phòng hiển thị hai chữ khác nhau ở hai nhánh của một component (`room-card.tsx` có hai đoạn JSX gần giống nhau, một câu "Đã thuê", một câu "Đã cho thuê") | Người dùng thấy hai nghĩa cho một trạng thái; đã là hai bản sao khối JSX nên sửa một chỗ sẽ lệch | Gom một component `RoomCard` duy nhất (đang có hai nhánh hiển thị lặp), chữ trạng thái qua một hằng `ROOM_STATUS_LABEL` | `frontend/src/components/room/room-card.tsx:107`, `:180` | ghi | 0 |

## File và component quá lớn

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-203 | Route `rooms/[id]/page.tsx` dài 847 dòng / 37 KB trong một file, chứa cả gallery, bản đồ, đánh giá, form đánh giá, nút chat, bảng giá | Không ai review nổi một thay đổi nhỏ; sửa một nút làm xung đột với mọi nhánh khác; trái trần 500 dòng | Tách theo khối: `_components/room-gallery.tsx`, `room-price-card.tsx`, `room-reviews.tsx`, `room-map-panel.tsx`; `page.tsx` chỉ ráp và lấy dữ liệu (`WEB-002`) | `frontend/src/app/(main)/rooms/[id]/page.tsx` (847 dòng, `Length` 37.166 byte); hàm `RoomDetailPage` từ `:63` đến `:846` | ghi | 0 |
| PIT-204 | Hàm component dài hàng trăm dòng: `PostRoomPage` từ `:140` đến `:1075`; `RoomDetailPage` từ `:63` đến `:846` | Không tách được state, mọi `useState` nằm chung; test không viết được | Trần component 200 dòng ([coding-rules.md](../conventions/coding-rules.md) mục 1); tách trước khi thêm chức năng | `frontend/src/app/(main)/post/page.tsx:140-1075`; `frontend/src/app/(main)/rooms/[id]/page.tsx:63-846` | ghi | 0 |
| PIT-205 | Form đăng tin và form sửa tin là hai file gần như giống nhau (`post/page.tsx` 1.076 dòng, `post/[id]/page.tsx` 889 dòng) | Sửa một trường của form phải sửa hai chỗ, chắc chắn lệch (ví dụ nhãn `đ/kWh` chỉ có ở bản sửa) | Gom một component `RoomForm` nhận `mode: 'create' | 'edit'`; hai route chỉ khác nhau ở lời gọi API | `frontend/src/app/(main)/post/page.tsx`; `frontend/src/app/(main)/post/[id]/page.tsx:698,730,740,750` | ghi | 0 |

## Tiền, ngày, số

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-206 | Tiền định dạng tay: `Number(x).toLocaleString('vi-VN')` rải ở nhiều màn, thêm `đ`, `/kWh`, `/tháng` viết cứng cạnh số; `formatCurrency` cũ chỉ dùng `Intl.NumberFormat` với `style: 'currency'`, còn chỗ thì dùng `Intl.NumberFormat('vi-VN').format` | Ba kiểu hiển thị tiền khác nhau ("3.500.000 ₫", "3.500.000đ", "3.500.000"); đổi đơn vị hay cách viết phải sửa 9 chỗ | Một hàm `formatMoney(value: string)` trong `src/lib/`; dùng chung cho mọi màn. **Đã sửa ở `WEB-006`**: `src/lib/money-format.ts`, `formatCurrency` đã xoá khỏi `src/lib/utils.ts` | `frontend/src/app/(main)/rooms/[id]/page.tsx:330`, `:343`; `post/page.tsx:785`, `:823`, `:836`, `:847`, `:944`, `:950`, `:954`; `post/[id]/page.tsx:698`, `:730`, `:740`, `:750`; `lib/utils.ts:8` | máy: `formatMoney` một chỗ, không còn `toLocaleString` trên tiền | 1 |
| PIT-207 | Bọc `Number()` lên giá trị Prisma `Decimal` (điện, nước trả dạng chuỗi hoặc đối tượng) rồi định dạng: `Number(room.electricityCost)` | Nếu backend đổi sang trả chuỗi thập phân (`"3500.00"`), `Number()` vẫn chạy nhưng cắt phần lẻ; đổi sang chuỗi có đơn vị thì ra `NaN` và hiện `NaN đ` | Nhận **chuỗi** từ API, không bọc `Number`; định dạng bằng `formatMoney` (`WEB-006`) | `frontend/src/app/(main)/rooms/[id]/page.tsx:330`, `:343`; `post/page.tsx:785,823,836,847` | ghi | 0 |
| PIT-208 | Ngày giờ định dạng tay bằng `new Date(x).toLocaleDateString()`/`toLocaleString('vi-VN')` ở 7 chỗ, không qua `src/lib/time-format.ts` (file đó chỉ có `formatRelativeTime`) | Múi giờ theo máy người dùng chứ không phải `Asia/Ho_Chi_Minh` (người thuê dùng VPN hay đi công tác thấy sai ngày); định dạng lệch nhau giữa các màn | Mở rộng `time-format.ts` thành `formatDate`, `formatDateTime` cố định `timeZone: 'Asia/Ho_Chi_Minh'`; thay mọi chỗ gọi tay (`WEB-006`) | `rooms/[id]/page.tsx:499`, `:673`; `chat/page.tsx:345`, `:490`; `components/profiles/personal.tsx:195`; `components/profiles/notification.tsx:197`; `admin/reviews/page.tsx:261`; `lib/time-format.ts:15` | ghi | 0 |
| PIT-209 | `formatRelativeTime` trả chuỗi tiếng Việt viết cứng ("Vừa xong", "phút trước") và dùng `toLocaleDateString('vi-VN')` cho mốc cũ | Cùng vấn đề PIT-201 (không đổi ngôn ngữ được) và PIT-208 (múi giờ) nhưng nằm trong hàm dùng chung nên lan mọi màn | Tham số hoá nhãn và múi giờ khi làm `WEB-006` | `frontend/src/lib/time-format.ts:10-15` | ghi | 0 |
| PIT-211 | Gói `packages/*` liên kết bằng `file:` tạo **junction** trong `node_modules`, Turbopack của Next 16 không đi theo junction trên Windows: `npm run build` báo `Module not found: Can't resolve '@phongtro/shared-types'`. `transpilePackages` và `turbopack.resolveAlias` đều không cứu (alias đường dẫn Windows còn báo `windows imports are not implemented yet`). Cài `--install-links` một lần cũng không bền: lần `npm install` sau (kể cả do `npm run lint` gọi tới) npm tạo lại junction và build hỏng lại | Build web hỏng hoàn toàn dù `tsc` và Jest của backend vẫn đạt — dễ tưởng lỗi TypeScript; lỗi quay lại sau mỗi lần cài gói | Đặt `install-links=true` trong `frontend/.npmrc` để **mọi** lần `npm install`/`npm ci` đều chép gói thay vì tạo junction; giữ `transpilePackages` | `frontend/.npmrc`, `frontend/next.config.ts`, `frontend/node_modules/@phongtro/shared-types` (`LinkType = Junction` là hỏng, rỗng là đúng) | máy: `npm install` rồi `npm run build` phải đạt | 1 |

## Dữ liệu và trạng thái màn

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-210 | Không có `loading.tsx`, `error.tsx`, `not-found.tsx` ở bất kỳ route nào trong `src/app` | Mạng chậm là màn trắng không phản hồi; API lỗi 500 thì Next hiện trang lỗi mặc định tiếng Anh; 404 phòng đã xóa hiện trang mặc định | Thêm ba file ở `src/app` (dùng chung) với component `LoadingState`, `ErrorState`, `EmptyState`; nút "Thử lại" gọi `reset()` của `error.tsx` (`WEB-004`) | `frontend/src/app/` không có `loading.tsx`/`error.tsx`/`not-found.tsx` (kiểm bằng `Get-ChildItem -Recurse`); `components/ui/skeleton.tsx` có nhưng ít dùng | ghi | 0 |
| PIT-211 | Danh mục tìm kiếm nằm ở `src/data/data.ts` (246 dòng: quận/phường, khoảng giá, loại phòng) trong khi `frontend/AGENTS.md` cấm import `@/data/data` | Luật và code mâu thuẫn; người sửa sau không biết tin cái nào; agent mới đọc luật thì không dám chạm, đọc code thì thấy đang chạy | Chuyển sang `src/lib/catalog/districts.ts`, `price-ranges.ts`, `room-types.ts` rồi sửa luật (`WEB-008`) | `frontend/src/app/(main)/rooms/page.tsx:8`; `frontend/src/app/(main)/page.tsx:6`; luật ở `frontend/AGENTS.md:22` | ghi | 0 |
| PIT-212 | Rẽ nhánh vai trò trong component: `user.role === 'LANDLORD'`, `!== 'ADMIN'` ở 12 chỗ, mỗi chỗ tự định nghĩa quyền xem/sửa | Đổi cách phân quyền (chuyển sang năng lực, `LC-001`) phải sửa 12 chỗ và dễ sót một chỗ thành lỗ hổng hiển thị | Gom một helper `can(capability)` khi backend có năng lực; hiện tại gom ít nhất vào `src/lib/permissions.ts` với tên nói việc (`canCreateListing`) | `app/(main)/layout.tsx:14`; `app/(main)/dashboard/page.tsx:40,73,80,83`; `app/(main)/post/page.tsx:203,425`; `app/(auth)/login/page.tsx:49,81,102`; `components/layouts/header.tsx:244,430` | ghi | 0 |

## Chưa xác minh

- PIT-206/PIT-207: chưa mở trang trong trình duyệt để xem số hiển thị thật là `NaN` hay chỉ lệch phần lẻ; ghi theo đọc code và kiểu Prisma `Decimal`.
- PIT-210: chưa xác minh Next 16 có tự sinh trang lỗi tiếng Anh mặc định hay dùng `not-found` của app; ghi theo việc không có file.
