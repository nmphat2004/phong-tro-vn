/**
 * Kiểu phản hồi chat dùng chung (`ENG-008`, `API-002`).
 *
 * **Vì sao đưa vào gói:** `Conversation` và `ChatMessage` được cả backend (khi dựng
 * phản hồi) và web (khi đọc) dùng. Trước đây web tự khai lại, nên backend đổi tên
 * trường thì web không biết — TypeScript chỉ báo lỗi ở nơi có test, còn chỗ khác
 * im lặng trả `undefined` cho tới khi người dùng thấy giao diện trống.
 *
 * **Tiền là `string`, không phải `number`:** `BR-MONEY-002` cấm dùng số thực cho
 * tiền. API trả `Decimal` dạng chuỗi thập phân, nên kiểu dùng chung phải là chuỗi
 * — nếu để `number`, web sẽ có cớ bọc `Number()` rồi tính, đúng thứ luật cấm.
 */
export interface ChatParticipant {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
}

export interface ChatMessageResponse {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  /** ISO 8601, UTC — web đổi sang giờ Việt Nam ở tầng hiển thị. */
  sentAt: string;
  /**
   * Người gửi. Có thể thiếu khi backend chỉ trả `senderId` (ví dụ tin vừa gửi
   * xong), nên để tuỳ chọn thay vì buộc web kiểm tra `!`.
   */
  sender?: ChatParticipant;
}

export interface ChatRoomSummary {
  id: string;
  title: string;
  /** Chuỗi thập phân VND — xem ghi chú đầu file. */
  price: string;
  images?: { id: string; url: string; isPrimary: boolean }[];
}

export interface ConversationResponse {
  id: string;
  roomId: string;
  renterId: string;
  ownerId: string;
  room: ChatRoomSummary;
  renter: ChatParticipant;
  owner: ChatParticipant;
  /** Tin mới nhất trước, theo hợp đồng `GET /chat/conversations`. */
  messages: ChatMessageResponse[];
}
