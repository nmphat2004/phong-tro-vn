// SCR:ROOM-03
// REQ: FR-ROOM-004 (chi tiết phòng), FR-REVIEW-011 (hỏi đáp dưới đánh giá),
// BR-DATA-004 (số điện thoại mở qua nút), BR-REC-005 (tin gợi ý báo rõ khi mất)
"use client";
import NeighborhoodWidget from "@/components/analytics/neighborhood-widget";
import DetailImageGallery from "@/components/room/detail-image-gallery";
import FeaturedSidebarList from "@/components/room/featured-sidebar-list";
import RelatedRoomCard from "@/components/room/related-room-card";
import { RoomSummary } from "./_components/room-summary";
import { RoomDetails } from "./_components/room-details";
import { RoomReviewsSection } from "./_components/room-reviews-section";
import { RoomOwnerCard } from "./_components/room-owner-card";
import { RoomMobileActionBar } from "./_components/room-mobile-action-bar";
import { RoomCostForm } from "@/components/room/room-cost-form";
import { LandlordTrustBlock } from "@/components/room/landlord-trust-block";
import { RentalLedgerBlock } from "@/components/room/rental-ledger-block";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  getReviews,
  checkReviewEligibility,
  deleteReview,
} from "@/lib/api/review.api";
import { getRoomById, getRooms } from "@/lib/api/room.api";
import api from "@/lib/axios";
import { getSavedRoomStatus, saveRoom, unsaveRoom } from "@/lib/api/user.api";
import { useAuthStore } from "@/stores/auth.store";
import useChatStore from "@/stores/chat.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import ReportDialog from "@/components/room/report-dialog";
import EditReviewDialog from "@/components/review/edit-review-dialog";

const RoomMap = dynamic(() => import("@/components/room/room-map"), {  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-xl mt-4" />,
});

/** Tách quận từ địa chỉ tự do (mảnh áp chót của chuỗi ngăn bằng dấu phẩy). */
const inferDistrict = (address?: string) => {
  if (!address) return "";
  const chunks = address
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (chunks.length < 2) return "";
  return chunks[chunks.length - 2];
};

/** Khối danh sách tin gợi ý cuối trang — cùng khu vực / mới cập nhật. */
function RelatedRoomsSection({
  title,
  note,
  rooms,
}: {
  title: string;
  note?: string;
  rooms: React.ComponentProps<typeof RelatedRoomCard>["room"][];
}) {
  if (rooms.length === 0) return null;
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-5 overflow-hidden">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        {note && <span className="text-sm text-muted-foreground">{note}</span>}
      </div>
      <div className="flex md:grid overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 snap-x snap-mandatory md:grid-cols-2 lg:grid-cols-4 gap-4">
        {rooms.map((relatedRoom) => (
          <div
            key={relatedRoom.id}
            className="w-[260px] sm:w-[280px] md:w-auto shrink-0 snap-start"
          >
            <RelatedRoomCard room={relatedRoom} />
          </div>
        ))}
      </div>
    </section>
  );
}

const RoomDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuthStore();
  const { onlineUsers } = useChatStore();
  const queryClient = useQueryClient();
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [editingReview, setEditingReview] = useState<any>(null);

  const { data: room, isLoading } = useQuery({
    queryKey: ["room", id],
    queryFn: () => getRoomById(id as string),
  });

  const { data: reviewData } = useQuery({
    queryKey: ["reviews", id],
    queryFn: () => getReviews(id as string),
    enabled: !!id,
  });

  const { data: reviewEligibility } = useQuery({
    queryKey: ["review-eligibility", id, user?.id],
    queryFn: () => checkReviewEligibility(id as string),
    enabled: Boolean(id) && Boolean(user) && user?.id !== room?.owner?.id,
  });
  const { data: savedRoomStatus } = useQuery({
    queryKey: ["saved-room-status", id, user?.id],
    queryFn: () => getSavedRoomStatus(id as string),
    enabled: Boolean(id) && Boolean(user),
  });

  const district = inferDistrict(room?.address);
  const { data: featuredRoomsData } = useQuery({
    queryKey: ["room-detail-featured", id],
    queryFn: () => getRooms({ sortBy: "rating", page: 1, limit: 10 }),
    enabled: Boolean(room?.id),
  });

  const { data: sameAreaRoomsData } = useQuery({
    queryKey: ["room-detail-same-area", id, district],
    queryFn: () =>
      getRooms({
        selectedDistrict: district || undefined,
        sortBy: "newest",
        page: 1,
        limit: 10,
      }),
    enabled: Boolean(room?.id),
  });

  const { data: latestRoomsData } = useQuery({
    queryKey: ["room-detail-latest", id],
    queryFn: () => getRooms({ sortBy: "newest", page: 1, limit: 10 }),
    enabled: Boolean(room?.id),
  });
  const shouldGeocode = Boolean(room?.address);
  const {
    data: geocodeResult,
    isLoading: isGeocoding,
    isError: geocodeError,
  } = useQuery({
    queryKey: ["room-detail-geocode", room?.id, room?.address],
    queryFn: async () => {
      const res = await api.get<{ lat: number; lng: number }>(
        "/analytics/geocode",
        {
          params: { address: room?.address },
        },
      );
      return res.data;
    },
    enabled: shouldGeocode,
  });

  const { mutate: toggleSavedRoom, isPending: isSaving } = useMutation({
    mutationFn: (saved: boolean) =>
      saved ? unsaveRoom(id as string) : saveRoom(id as string),
    onSuccess: (_, saved) => {
      queryClient.invalidateQueries({
        queryKey: ["saved-room-status", id, user?.id],
      });
      queryClient.invalidateQueries({ queryKey: ["saved-rooms"] });
      toast.success(saved ? "Đã bỏ lưu phòng" : "Đã lưu phòng thành công");
    },
    onError: () => {
      toast.error("Không thể cập nhật phòng đã lưu, vui lòng thử lại");
    },
  });

  const { mutate: handleDeleteReview } = useMutation({
    mutationFn: (reviewId: string) => deleteReview(id as string, reviewId),
    onSuccess: () => {
      toast.success("Đã xóa đánh giá thành công");
      queryClient.invalidateQueries({ queryKey: ["reviews", id] });
      queryClient.invalidateQueries({ queryKey: ["room", id] });
      queryClient.invalidateQueries({
        queryKey: ["review-eligibility", id, user?.id],
      });
    },
    onError: () => {
      toast.error("Không thể xóa đánh giá");
    },
  });

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Skeleton className="h-64 md:h-96 w-full rounded-xl mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
          <Skeleton className="h-64 rounded-xl hidden lg:block" />
        </div>
      </div>
    );
  }

  if (!room) return null;

  const reviews = reviewData?.data || [];
  const saved = Boolean(savedRoomStatus?.saved);
  const scores = reviewData?.avgScores || {
    cleanRating: 0,
    securityRating: 0,
    locationRating: 0,
    landlordRating: 0,
    rating: 0,
  };
  const featuredRooms =
    featuredRoomsData?.data?.filter((item) => item.id !== room.id).slice(0, 4) ||
    [];
  const sameAreaRooms =
    sameAreaRoomsData?.data
      ?.filter((item) => item.id !== room.id)
      .slice(0, 4) || [];
  const latestRooms =
    latestRoomsData?.data?.filter((item) => item.id !== room.id).slice(0, 4) ||
    [];

  const mapLat = room?.lat ?? geocodeResult?.lat;
  const mapLng = room?.lng ?? geocodeResult?.lng;
  const hasMapCoordinates = Number.isFinite(mapLat) && Number.isFinite(mapLng);
  const isOwner = Boolean(user && user.id === room.owner.id);

  return (
    <div className="bg-background min-h-screen pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 py-6 md:py-10 text-pretty">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            <DetailImageGallery
              title={room.title}
              images={room.images.map((image) => ({
                id: image.id,
                url: image.url,
              }))}
            />

            <RoomSummary room={room} />

            {/* REQ: FR-MONEY-001 — chủ phòng khai đủ khoản chi phí của tin */}
            <RoomCostForm roomId={room.id} isOwner={isOwner} />

            <Separator />

            <RoomDetails room={room} />

            <Separator />

            <div id="room-map" className="space-y-4">
              <h2 className="text-xl font-bold">Bản đồ vị trí</h2>
              <RoomMap address={room.address} lat={room.lat} lng={room.lng} />
            </div>

            {isGeocoding ? (
              <Skeleton className="h-36 w-full rounded-xl" />
            ) : hasMapCoordinates ? (
              <NeighborhoodWidget
                lat={mapLat as number}
                lng={mapLng as number}
              />
            ) : geocodeError ? (
              <p className="text-xs text-muted-foreground p-3 rounded-lg border border-dashed">
                Không phân tích được khu vực từ địa chỉ này.
              </p>
            ) : null}

            <Separator />

            {/*
              * REQ: ENG-020 (`SCR-ROOM-07`) — sổ xác minh "đã thuê" đặt NGAY TRƯỚC
              * danh sách đánh giá: người đọc cần biết trong 10 đánh giá kia có bao
              * nhiêu cái đã xác minh thật, rồi mới đọc từng cái.
              */}
            <RentalLedgerBlock roomId={room.id} />

            <RoomReviewsSection
              roomId={room.id}
              ownerId={room.owner.id}
              avgRating={room.avgRating}
              reviewCount={room.reviewCount}
              reviews={reviews}
              scores={scores}
              user={user}
              eligibility={reviewEligibility}
              onEditReview={setEditingReview}
              onDeleteReview={handleDeleteReview}
            />

            <RelatedRoomsSection
              title="Tin đăng cùng khu vực"
              note={district}
              rooms={sameAreaRooms}
            />

            <RelatedRoomsSection
              title="Tin đăng mới cập nhật"
              rooms={latestRooms}
            />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <aside className="sticky top-24 space-y-6">
              <RoomOwnerCard
                room={room}
                user={user}
                onlineUsers={onlineUsers}
                saved={saved}
                isSaving={isSaving}
                phoneRevealed={phoneRevealed}
                onRevealPhone={() => setPhoneRevealed(true)}
                onToggleSaved={() => toggleSavedRoom(saved)}
                onReport={() => setShowReportDialog(true)}
              />
              {/* REQ: FR-TRUST-003 (`SCR-USER-02`) — người thuê xem được uy tín
                  chủ phòng trước khi liên hệ; dưới 3 mẫu thì không hiện số */}
              <LandlordTrustBlock landlordId={room.owner.id} />
              <FeaturedSidebarList rooms={featuredRooms} />
            </aside>
          </div>
        </div>
      </div>

      {showReportDialog && (
        <ReportDialog
          roomId={room.id}
          onClose={() => setShowReportDialog(false)}
        />
      )}
      {editingReview && (
        <EditReviewDialog
          review={editingReview}
          roomId={room.id}
          onClose={() => setEditingReview(null)}
        />
      )}

      <RoomMobileActionBar
        room={room}
        isOwner={isOwner}
        isLoggedIn={Boolean(user)}
        saved={saved}
        isSaving={isSaving}
        phoneRevealed={phoneRevealed}
        onRevealPhone={() => setPhoneRevealed(true)}
        onToggleSaved={() => toggleSavedRoom(saved)}
      />
    </div>
  );
};

export default RoomDetailPage;
