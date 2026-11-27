-- Prevent concurrent requests from creating multiple reviews for one room.
CREATE UNIQUE INDEX "reviews_roomId_reviewerId_key"
ON "reviews"("roomId", "reviewerId");
