# Sổ lỗi — Backend và API

> **Tóm tắt:** Lỗi đã xảy ra thật trong `backend/src`: tắt luật ESLint rồi `console.log`, nuốt lỗi bằng `catch {}` và `console.error`, controller tự `parseFloat`, kiểm nghiệp vụ trong controller, hai bản sao hàm tính điểm. Mỗi dòng dẫn `file:dòng` đã kiểm.
> **Đọc khi:** Sửa `backend/src/**`, DTO, guard, gateway, controller.
> **Không cần đọc nếu:** Chỉ sửa tài liệu hoặc `frontend/`.

Cách ghi dòng mới, ý nghĩa cột "Thi hành" và "Gặp lại": [README.md](README.md). Mã trong dải `PIT-101…199`.

## Gateway, Socket.io và logging

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-101 | `chat.gateway.ts` từng tắt 5 luật ESLint ngay đầu file (`no-floating-promises`, `no-unsafe-argument`, `no-unsafe-member-access`, `require-await`, `no-unsafe-assignment`) rồi dùng `console.log` cho kết nối, ngắt và join phòng; `chat.service.ts` từng tắt 4 luật | Lỗi kiểu dữ liệu của `payload` JWT và `message` lọt qua linter; log ra stdout không có ngữ cảnh, không mức, không tắt được ở production | Gõ kiểu `payload` (`ChatJwtPayload`), dùng `Logger` của Nest, gỡ `/* eslint-disable */`. **Đã sửa ở `ENG-005`**: không còn directive nào, `npx eslint src --max-warnings=0` sạch | `backend/src/chat/chat.gateway.ts`; `chat.service.ts` | máy: eslint `--max-warnings=0` chặn tái phát | 1 |
| PIT-102 | `catch {}` trống trong `handleConnection`: verify JWT lỗi thì `client.disconnect()` ngay, không ghi log, không báo client | Người dùng mất chat mà không biết vì sao (token hết hạn, thiếu `JWT_SECRET`); phía web `useSocket` chỉ `console.log('Socket Connected!')` khi thành công, không bắt `connect_error` | Bắt `error`, ghi `logger.warn` với lý do rút gọn (không in token), `client.emit('auth_error', { code })` trước khi ngắt; web hiện thông báo "phiên hết hạn, đăng nhập lại" | `backend/src/chat/chat.gateway.ts:37-77`; `frontend/src/hooks/useSocket.ts:33` | ghi | 0 |
| PIT-103 | Handler sự kiện không kiểm socket đã xác thực: `handleLeave`, `handleTyping`, `handleStopTyping` đọc `client.data.userId` có thể `undefined`; `handleJoin` gọi DB với `userId` rỗng | Socket bị ngắt ở `handleConnection` vẫn có thể join room hoặc gọi DB mỗi lần; không có dấu vết | Đặt cờ `client.data.authenticated` lúc verify; đầu mọi handler `if (!client.data.authenticated) return { success: false, error: 'UNAUTHENTICATED' }` | `backend/src/chat/chat.gateway.ts:97-126`, `:177-197` | ghi | 0 |

## Nuốt lỗi, hai bản sao

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-104 | Chấm gian lận tin đăng bị bọc `try { … } catch (error) { console.error(…) }`: lỗi phân tích bị bỏ, hàm vẫn trả phòng | Tin có dấu hiệu gian lận vẫn `AVAILABLE`; người thuê thấy tin giả mà hệ thống "không biết"; log không vào hệ thống log chung | Đổi sang `Logger.warn` có `roomId`; ghi cột `fraudAnalyzedAt` để biết lần nào chấm hỏng; hoặc đẩy phân tích sang hàng đợi và để phòng `PENDING` khi chưa chấm xong | `backend/src/rooms/rooms.write.ts:65-69` (create), `:139-143` (update) | ghi | 0 |
| PIT-105 | Hàm tính lại `avgRating`/`reviewCount` chép nguyên ở hai nơi (`reviews.service.ts` và `admin.service.ts`) | Sửa công thức một chỗ làm hai màn hiển thị khác nhau; admin duyệt review tính theo bản sao có thể lệch | Gộp một hàm dùng chung, hai chỗ gọi vào; một test cho cả hai đường | `backend/src/reviews/reviews.service.ts:346-360`; `backend/src/admin/admin.service.ts:242-256` | ghi | 0 |
| PIT-106 | Phân tích cảm xúc chạy nền bằng `.catch(console.error)`, bên trong hàm còn `catch` riêng ghi `console.log('Sentinent analysis failed')` | Gọi Gemini lỗi thì lặng im; không biết bao nhiêu review thiếu `sentiment`; log sai chính tả không grep được | `Logger` + đếm lỗi (cột `sentimentErrorAt` hoặc bảng đếm); `void` có comment lý do nếu cố ý chạy nền | `backend/src/reviews/reviews.service.ts:240-241`, `:325-327`, `:376-378` | ghi | 0 |

## DTO và tham số vào

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-107 | Controller `analytics` nhận query dạng `string` rồi tự `parseFloat`/`parseInt` thay vì DTO có `class-validator`; `@Query('address')` không bắt buộc nên `undefined` lọt vào `geocode` | `lat=abc` ra `NaN`, dịch vụ trả khoảng giá vô nghĩa thay vì `400`; tiền (`currentPrice`, `deposit`) đổi sang số thực, mất phần lẻ | Tạo `PriceEstimateQueryDto` với `@Type(() => Number) @IsNumber()` cho toạ độ/diện tích, chuỗi cho tiền; `transform: true` đã bật ở `main.ts` là đủ | `backend/src/analytics/analytics.controller.ts:28-29`, `:47-60`, `:67`; cùng kiểu ở `admin.controller.ts:33-36`, `:60-61` | ghi | 0 |
| PIT-108 | Mặc định đặt hai chỗ: DTO khai `page?: number = 1`, `limit?: number = 10`, `sortBy?: string = 'newest'` nhưng service tự đặt lại trong destructuring | Sửa mặc định ở DTO không có tác dụng; `sortBy` lạ lọt xuống `orderBy` fallback im lặng | Chỉ đặt mặc định một chỗ (DTO), service tin DTO; `sortBy` khai `@IsIn(['newest','price_asc','price_desc','rating'])`. **Đã sửa ở `ENG-011`**: `rooms.search.ts` dùng `dto.page ?? 1` | `backend/src/rooms/dto/room.dto.ts:276-295`; `rooms/rooms.search.ts` (mặc định `page`/`limit`/`sortBy`), `:151-160` (`orderBy`) | máy: `npm test` (rooms) | 1 |
| PIT-109 | Tiền trong DTO dùng `@Type(() => Number)` cho `price`, `electricityCost`, `waterCost`, `deposit` rồi gán thẳng vào cột `Decimal` | `Number` mất độ chính xác với số lẻ (điện `3.567` đ/kWh); `"3,5tr"` ra `NaN` lọt tới Prisma | DTO nhận chuỗi `@IsDecimal()`, service tạo `new Prisma.Decimal(value)`, trả chuỗi ra API | `backend/src/rooms/dto/room.dto.ts:32-54`; [database.md](database.md) PIT-301 | ghi | 0 |
| PIT-110 | Controller giữ nghiệp vụ: `RoomsController.reportRoom` chặn `req.user.role === 'ADMIN'` trong controller thay vì service | Chặn bị bỏ qua nếu có thêm đường gọi service (admin, job); luật nằm ngoài service khó test | Chuyển xuống `RoomsService.reportRoom`; controller chỉ gọi | `backend/src/rooms/rooms.controller.ts:81-90` | ghi | 0 |

## Bảo mật DTO (đọc code, chưa chạy thử)

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-111 | `ValidationPipe` toàn cục bật `transformOptions: { enableImplicitConversion: true }`, nên mọi trường có khai kiểu `number`/`boolean` được tự chuyển từ chuỗi, kể cả khi thiếu `@Type` | Bỏ `@Type` ở một trường sẽ **không** báo lỗi kiểu như tưởng; `"abc"` ra `NaN` và `@IsNumber()` chặn được, nhưng `""` ra `0` (không ai kiểm) | Loại bỏ `@IsOptional()` kèm `Number("")=0`: dùng `@Transform(({value}) => value === '' ? undefined : value)` trước `@IsOptional`; hoặc tắt `enableImplicitConversion` và khai `@Type` tường minh mọi trường | `backend/src/main.ts:10-16` | ghi | 0 |

## Dependency injection và module

| Mã | Lỗi | Hậu quả | Cách tránh | Nguồn | Thi hành | Gặp lại |
|---|---|---|---|---|---|---|
| PIT-112 | `RedisModule` khai provider `REDIS_CLIENT` nhưng **không** `@Global()`, còn `JwtStrategy` inject nó với `@Optional()`. Module `RedisModule` chỉ được import ở `AppModule` nên `AuthModule` **không** thấy provider. | `REDIS_CLIENT` thành `null` **mà không có lỗi nào**: Redis chạy, backend kết nối được, khoá `throttle:*` xuất hiện (vì `AppModule` thấy provider), nhưng cache trạng thái tài khoản vẫn nằm trong bộ nhớ. Nhìn log thấy "RedisModule dependencies initialized" nên rất dễ tưởng đã xong. | Provider dùng chung cho nhiều module phải `@Global()`, **hoặc** import module đó ở từng module cần. `@Optional()` che mất lỗi thiếu provider — chỉ dùng khi thật sự có đường chạy không cần nó, và phải **kiểm bằng chứng** (khoá xuất hiện trong Redis) chứ không chỉ thấy app khởi động được. | `backend/src/common/redis.module.ts`; `backend/src/auth/strategies/jwt.strategy.ts` | máy: `AC-AUTH-050…054`; kiểm thật bằng `redis-cli KEYS "account-state:*"` | 1 |

## Chưa xác minh

- Mức ảnh hưởng thật của PIT-103 (socket chưa xác thực vẫn gọi handler): ghi theo đọc code, chưa chạy thử. Rủi ro thấp vì `handleConnection` ngắt ngay khi thiếu token.
- PIT-111: `Number('')` là `0` theo ECMAScript; ảnh hưởng tới từng DTO chưa đọc hết mọi trường.
