// SCR:ROOM-03 — khối điểm trung bình, danh sách đánh giá và form viết đánh giá
'use client';
import ReviewForm from '@/components/review/review-form';
import { ReviewQaBlock } from '@/components/room/review-qa-block';
import { StarRating } from '@/components/room/star-rating';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/time-format';
import { CAPABILITIES, can } from '@/lib/auth/capabilities';
import type { Review, User } from '@/types';
import { AlertCircle, Pencil, ShieldCheck, Trash2 } from 'lucide-react';

/** Nhãn tiếng Việt của từng điểm thành phần trong một đánh giá. */
const SCORE_LABELS: Record<string, string> = {
	cleanRating: 'Sạch sẽ',
	securityRating: 'An ninh',
	locationRating: 'Vị trí',
	landlordRating: 'Chủ nhà',
	rating: 'Tổng quan',
};

/** Nhãn + lớp màu của badge cảm xúc đánh giá. */
function sentimentStyle(sentiment: string): { label: string; classes: string } {
	if (sentiment === 'positive') {
		return {
			label: 'TÍCH CỰC',
			classes: 'bg-green-100 text-green-700 hover:bg-green-100',
		};
	}
	if (sentiment === 'negative') {
		return {
			label: 'TIÊU CỰC',
			classes: 'bg-red-100 text-red-700 hover:bg-red-100',
		};
	}
	return {
		label: 'TRUNG LẬP',
		classes: 'bg-gray-100 text-gray-700 hover:bg-gray-100',
	};
}

export interface RoomReviewScores {
	rating: number;
	cleanRating: number;
	securityRating: number;
	locationRating: number;
	landlordRating: number;
}

interface RoomReviewsSectionProps {
	roomId: string;
	ownerId: string;
	avgRating: number;
	reviewCount: number;
	reviews: Review[];
	scores: RoomReviewScores;
	user: User | null;
	eligibility?: { eligible: boolean; reason?: string } | null;
	onEditReview: (review: Review) => void;
	onDeleteReview: (reviewId: string) => void;
}

/**
 * REQ: BR-REVIEW-001 (chủ phòng không tự đánh giá), BR-REVIEW-005 (chỉ người
 * có hội thoại mới đánh giá được), `ADR-011` (quyền sửa/xoá theo năng lực)
 */
export function RoomReviewsSection({
	roomId,
	ownerId,
	avgRating,
	reviewCount,
	reviews,
	scores,
	user,
	eligibility,
	onEditReview,
	onDeleteReview,
}: RoomReviewsSectionProps) {
	const canModerate = can(user, CAPABILITIES.REVIEW_MODERATE);

	return (
		<div className='space-y-8 py-4'>
			<div className='flex flex-col md:flex-row md:items-center gap-8'>
				<div className='flex flex-col items-center justify-center p-6 bg-primary/5 rounded-2xl border border-primary/10 w-full md:w-48'>
					<span className='text-5xl font-black text-primary'>
						{Number(avgRating).toFixed(1)}
					</span>
					<StarRating rating={avgRating} size='md' />
					<p className='text-xs text-muted-foreground mt-2 font-medium'>
						{reviewCount} ĐÁNH GIÁ
					</p>
				</div>
				<div className='flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3'>
					{Object.entries(scores).map(([key, value]) => (
						<div
							key={key}
							className='flex items-center justify-between py-2 border-b border-border/40 text-left'>
							<span className='text-xs font-bold uppercase text-muted-foreground tracking-wider'>
								{SCORE_LABELS[key] ?? key}
							</span>
							<span className='text-xs font-extrabold text-primary bg-primary/8 px-2 py-0.5 rounded-md'>
								{Number(value).toFixed(1)} / 5.0
							</span>
						</div>
					))}
				</div>
			</div>

			<div className='grid grid-cols-1 md:grid-cols-2 gap-6'>
				{reviews.map((review) => {
					const sentiment = review.sentiment
						? sentimentStyle(review.sentiment)
						: null;
					const isAuthor = user?.id === review.reviewer.id;

					return (
						<div
							key={review.id}
							className='p-5 rounded-2xl border bg-card hover:shadow-md transition-shadow flex flex-col gap-4'>
							<div className='flex items-center justify-between'>
								<div className='flex items-center gap-3'>
									<Avatar className='border-2 border-primary/10'>
										<AvatarImage
											src={review.reviewer.avatarUrl}
											alt={review.reviewer.fullName}
										/>
										<AvatarFallback>
											{review.reviewer.fullName?.charAt(0)}
										</AvatarFallback>
									</Avatar>
									<div>
										<p className='font-bold text-sm'>
											{review.reviewer.fullName}
										</p>
										<p className='text-[10px] text-muted-foreground uppercase tracking-widest'>
											{formatDate(review.createdAt)}
										</p>
									</div>
								</div>
								<div className='flex items-center gap-2'>
									{/* REQ: BR-TRUST-002/003 — mức 2–3 và CHƯA bị thu hồi mới có huy hiệu */}
									{!review.revokedAt &&
										(review.rentalVerification === 'LANDLORD_CONFIRMED' ||
											review.rentalVerification === 'BOTH_CONFIRMED') && (
										<Badge
											variant='secondary'
											className='text-[10px] font-bold bg-emerald-100 text-emerald-700 hover:bg-emerald-100 gap-1'>
											<ShieldCheck className='w-3 h-3' />
											Đã thuê
										</Badge>
									)}
									<div className='px-2 py-1 bg-primary/10 rounded-lg'>
										<StarRating rating={review.rating} size='sm' />
									</div>
								</div>
							</div>
							<p className='text-sm text-foreground/80 italic line-clamp-3'>
								&quot;{review.comment}&quot;
							</p>
							{sentiment && (
								<Badge
									variant='secondary'
									className={`w-fit text-[10px] font-bold ${sentiment.classes}`}>
									{sentiment.label}
								</Badge>
							)}
							{(isAuthor || canModerate) && (
								<div className='flex items-center gap-2 pt-2 border-t border-border/50'>
									{isAuthor && (
										<button
											onClick={() => onEditReview(review)}
											className='flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors'>
											<Pencil className='w-3.5 h-3.5' />
											Chỉnh sửa
										</button>
									)}
									<button
										onClick={() => {
											if (
												confirm('Bạn có chắc chắn muốn xóa đánh giá này không?')
											) {
												onDeleteReview(review.id);
											}
										}}
										className='flex items-center gap-1.5 text-xs text-muted-foreground hover:text-red-500 transition-colors'>
										<Trash2 className='w-3.5 h-3.5' />
										Xóa
									</button>
								</div>
							)}

							{/* REQ: FR-REVIEW-011 — người đọc đánh giá còn thắc mắc thì hỏi
							    ngay dưới đánh giá, thay vì mở chat riêng cho một người.
							    Chỉ người viết đánh giá hoặc chủ phòng được trả lời. */}
							<ReviewQaBlock
								reviewId={review.id}
								canAnswer={isAuthor || user?.id === ownerId}
							/>
						</div>
					);
				})}
			</div>

			{/* Review Form — chủ phòng không tự đánh giá phòng mình (BR-REVIEW-001) */}
			{user && user.id !== ownerId && (
				<div className='pt-6 border-t'>
					<h3 className='text-lg font-bold mb-4'>Viết đánh giá</h3>
					{eligibility?.eligible === false ? (
						<div className='flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl'>
							<AlertCircle className='w-5 h-5 text-amber-500 shrink-0 mt-0.5' />
							<div>
								<p className='text-sm font-medium text-amber-800'>
									Không thể đánh giá
								</p>
								<p className='text-xs text-amber-600 mt-1'>
									{eligibility.reason}
								</p>
							</div>
						</div>
					) : (
						<ReviewForm roomId={roomId} />
					)}
				</div>
			)}
		</div>
	);
}
