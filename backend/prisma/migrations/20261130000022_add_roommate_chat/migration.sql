-- `ENG-036`: trò chuyện giữa hai người đã ghép ở ghép.
--
-- Vì sao bảng riêng thay vì dùng `conversations`: bảng đó BẮT BUỘC có `roomId`
-- vì nó là "người thuê hỏi về một tin". Hai người ghép ở ghép không có tin nào
-- làm chủ đề; nhét họ vào một phòng bất kỳ là nói sai nghiệp vụ, còn làm
-- `roomId` nullable thì mọi chỗ đang đọc `conversation.room` phải xử lý thêm
-- một trường hợp không có thật.
--
-- `pairKey` = hai `userId` sắp xếp tăng dần nối bằng ':', UNIQUE. Nhờ vậy một
-- cặp chỉ có MỘT cuộc dù ai mở trước; thiếu nó thì hai người có thể tạo hai
-- cuộc song song và mỗi người chỉ thấy một nửa câu chuyện.

CREATE TABLE "roommate_conversations" (
    "id" TEXT NOT NULL,
    "pairKey" TEXT NOT NULL,
    "userAId" TEXT NOT NULL,
    "userBId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roommate_conversations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "roommate_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roommate_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roommate_conversations_pairKey_key"
    ON "roommate_conversations"("pairKey");

CREATE INDEX "roommate_conversations_userAId_idx"
    ON "roommate_conversations"("userAId");

CREATE INDEX "roommate_conversations_userBId_idx"
    ON "roommate_conversations"("userBId");

CREATE INDEX "roommate_messages_conversationId_sentAt_idx"
    ON "roommate_messages"("conversationId", "sentAt");

ALTER TABLE "roommate_conversations"
    ADD CONSTRAINT "roommate_conversations_userAId_fkey"
    FOREIGN KEY ("userAId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "roommate_conversations"
    ADD CONSTRAINT "roommate_conversations_userBId_fkey"
    FOREIGN KEY ("userBId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "roommate_messages"
    ADD CONSTRAINT "roommate_messages_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "roommate_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "roommate_messages"
    ADD CONSTRAINT "roommate_messages_senderId_fkey"
    FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hai người trong một cuộc phải khác nhau. Chặn ở CSDL chứ không chỉ ở code:
-- mọi đường ghi đều phải tuân, kể cả sửa tay.
ALTER TABLE "roommate_conversations"
    ADD CONSTRAINT "roommate_conversations_distinct_users_check"
    CHECK ("userAId" <> "userBId");
