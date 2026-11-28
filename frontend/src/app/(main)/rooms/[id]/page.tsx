"use client";
import NeighborhoodWidget from "@/components/analytics/neighborhood-widget";
import DetailImageGallery from "@/components/room/detail-image-gallery";
import FeaturedSidebarList from "@/components/room/featured-sidebar-list";
import RelatedRoomCard from "@/components/room/related-room-card";
import { RoomSummary } from "./_components/room-summary";
import { RoomDetails } from "./_components/room-details";
import { RoomReviewsSection } from "./_components/room-reviews-section";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getReviews,
  checkReviewEligibility,
  deleteReview,
} from "@/lib/api/review.api";
import { getRoomById, getRooms } from "@/lib/api/room.api";
import api from "@/lib/axios";
import { formatDate } from "@/lib/time-format";
import { getSavedRoomStatus, saveRoom, unsaveRoom } from "@/lib/api/user.api";
import { useAuthStore } from "@/stores/auth.store";
import useChatStore from "@/stores/chat.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Flag, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import dynamic from "next/dynamic";
import ReportDialog from "@/components/room/report-dialog";
import EditReviewDialog from "@/components/review/edit-review-dialog";

const RoomMap = dynamic(() => import("@/components/room/room-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-xl mt-4" />,
});

const inferDistrict = (address?: string) => {
  if (!address) return "";
  const chunks = address
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (chunks.length < 2) return "";
  return chunks[chunks.length - 2];
};

const RoomDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuthStore();
  const { onlineUsers } = useChatStore();
  const router = useRouter();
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
    featuredRoomsData?.data
      ?.filter((item) => item.id !== room.id)
      .slice(0, 4) || [];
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

            {sameAreaRooms.length > 0 && (
              <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-5 overflow-hidden">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold">Tin đăng cùng khu vực</h2>
                  <span className="text-sm text-muted-foreground">
                    {district}
                  </span>
                </div>
                <div className="flex md:grid overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 snap-x snap-mandatory md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {sameAreaRooms.map((relatedRoom) => (
                    <div
                      key={relatedRoom.id}
                      className="w-[260px] sm:w-[280px] md:w-auto shrink-0 snap-start"
                    >
                      <RelatedRoomCard room={relatedRoom} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {latestRooms.length > 0 && (
              <section className="space-y-4 rounded-2xl border border-border bg-card p-4 md:p-5 overflow-hidden">
                <h2 className="text-xl font-bold">Tin đăng mới cập nhật</h2>
                <div className="flex md:grid overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 snap-x snap-mandatory md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {latestRooms.map((latestRoom) => (
                    <div
                      key={latestRoom.id}
                      className="w-[260px] sm:w-[280px] md:w-auto shrink-0 snap-start"
                    >
                      <RelatedRoomCard room={latestRoom} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <aside className="sticky top-24 space-y-6">
              {/* Landlord Card */}
              <div className="bg-card border border-border rounded-3xl p-8">
                <div className="flex flex-col items-center text-center space-y-4 mb-8">
                  <div className="relative">
                    <Avatar className="w-24 h-24 border-4 border-white shadow-xl">
                      <AvatarImage src={room.owner.avatarUrl} />
                      <AvatarFallback className="bg-linear-to-br from-blue-500 to-indigo-600 text-white text-3xl font-bold">
                        {room.owner.fullName?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    {onlineUsers.includes(room.owner.id) ? (
                      <div
                        className="absolute bottom-1 right-1 w-6 h-6 bg-green-500 border-4 border-white rounded-full animate-pulse"
                        title="Đang hoạt động"
                      />
                    ) : (
                      <div
                        className="absolute bottom-1 right-1 w-6 h-6 bg-slate-300 border-4 border-white rounded-full"
                        title="Ngoại tuyến"
                      />
                    )}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">{room.owner.fullName}</h3>
                    {room.owner.isVerified && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <BadgeCheck className="w-4 h-4 text-green-500" />
                        <span className="text-sm font-semibold text-green-600">
                          Môi giới xác thực
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      Thành viên từ{" "}
                      {formatDate(room.owner.createdAt)}
                    </p>
                  </div>
                </div>

                {user && user.id === room.owner.id ? (
                  <div className="space-y-3">
                    <Link href="/dashboard" className="block">
                      <Button
                        variant="default"
                        className="w-full h-12 rounded-xl text-sm font-bold hover:bg-primary/90 transition-all"
                      >
                        QUẢN LÝ TIN ĐĂNG
                      </Button>
                    </Link>
                    <Link href={`/post/${room.id}`} className="block">
                      <Button
                        variant="outline"
                        className="w-full h-12 rounded-xl text-sm font-bold border border-primary text-primary hover:bg-primary/5 transition-all"
                      >
                        CHỈNH SỬA PHÒNG
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="group relative overflow-hidden p-px rounded-xl border border-primary/20 bg-primary/5">
                      <div className="bg-card rounded-xl p-3 text-center">
                        {phoneRevealed ? (
                          <p className="text-xl font-extrabold text-primary tracking-tighter">
                            {room.owner.phone}
                          </p>
                        ) : (
                          <button
                            onClick={() => setPhoneRevealed(true)}
                            className="w-full text-sm font-bold text-primary cursor-pointer"
                          >
                            HIỆN SỐ ĐIỆN THOẠI
                          </button>
                        )}
                      </div>
                    </div>

                    <Link href={`/chat?roomId=${room.id}`} className="block">
                      <Button
                        variant="default"
                        className="w-full h-12 rounded-xl text-sm font-bold hover:bg-primary/90 transition-all gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" />
                        NHẮN TIN NGAY
                      </Button>
                    </Link>

                    <div className="pt-4 items-center justify-center flex gap-3">
                      <Button
                        variant="ghost"
                        className={`rounded-xl text-xs font-bold border transition-colors flex-1 ${saved ? "border-red-200 bg-red-50 text-red-600" : "hover:bg-secondary"}`}
                        disabled={isSaving}
                        onClick={() => {
                          if (!user) {
                            toast.error("Vui lòng đăng nhập để lưu phòng");
                            router.push("/login");
                            return;
                          }
                          toggleSavedRoom(saved);
                        }}
                      >
                        <Heart
                          className={`w-4 h-4 mr-2 ${saved ? "fill-red-500 text-red-500" : ""}`}
                        />
                        {saved ? "ĐÃ LƯU" : "LƯU PHÒNG"}
                      </Button>
                      {user &&
                        user.id !== room.owner.id &&
                        user.role !== "ADMIN" && (
                          <Button
                            variant="ghost"
                            className="rounded-xl text-xs font-bold border hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors flex-1"
                            onClick={() => setShowReportDialog(true)}
                          >
                            <Flag className="w-4 h-4 mr-2" />
                            BÁO XẤU
                          </Button>
                        )}
                    </div>
                  </div>
                )}
              </div>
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

      {/* Sticky Bottom Contact Bar for Mobile */}
      {user && user.id === room.owner.id ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border p-3 flex gap-3 shadow-xl md:hidden">
          <Link href="/dashboard" className="flex-1">
            <Button className="w-full h-11 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white">
              QUẢN LÝ TIN
            </Button>
          </Link>
          <Link href={`/post/${room.id}`} className="flex-1">
            <Button
              variant="outline"
              className="w-full h-11 rounded-xl text-xs font-bold border border-primary text-primary bg-background hover:bg-primary/5"
            >
              SỬA TIN
            </Button>
          </Link>
        </div>
      ) : (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border px-4 py-3 flex items-center justify-between gap-3 shadow-xl md:hidden">
          <Button
            variant="outline"
            size="icon"
            className={`h-11 w-11 rounded-xl border shrink-0 ${saved ? "border-red-200 bg-red-50 text-red-600" : ""}`}
            disabled={isSaving}
            onClick={() => {
              if (!user) {
                toast.error("Vui lòng đăng nhập để lưu phòng");
                router.push("/login");
                return;
              }
              toggleSavedRoom(saved);
            }}
          >
            <Heart
              className={`w-5 h-5 ${saved ? "fill-red-500 text-red-500" : ""}`}
            />
          </Button>

          <div className="flex-1 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (!phoneRevealed) {
                  setPhoneRevealed(true);
                } else {
                  window.location.href = `tel:${room.owner.phone}`;
                }
              }}
              className="flex-1 h-11 rounded-xl text-xs font-bold border-primary text-primary bg-background hover:bg-primary/5"
            >
              {phoneRevealed ? room.owner.phone : "GỌI ĐIỆN"}
            </Button>

            <Link href={`/chat?roomId=${room.id}`} className="flex-1">
              <Button className="w-full h-11 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white gap-1.5">
                <MessageCircle className="w-4 h-4 font-bold" />
                NHẮN TIN
              </Button>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoomDetailPage;
