// SCR-REC-03 — tìm người ở ghép (FR-REC-007)
// REQ: BR-REC-001 (chỉ cả hai cùng quan tâm mới thấy nhau),
//      BR-DATA-010 (không hiện dữ liệu nhạy cảm của người khác).
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, MessageCircle, Heart, Loader2, Lock, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/money-format';
import {
	blockRoommate,
	expressRoommateInterest,
	getMyRoommateBlocks,
	getMyRoommateProfile,
	openRoommateConversation,
	getRoommateSuggestions,
	unblockRoommate,
	upsertRoommateProfile,
	type RoommateSuggestion,
} from '@/lib/api/room.api';
import { ROOMMATE_MESSAGES as M } from '@/lib/messages/roommate';
import { RoommateChatPanel } from './roommate-chat-panel';

const SCHEDULE_LABELS = {
	EARLY_BIRD: M.earlyBird,
	NIGHT_OWL: M.nightOwl,
	FLEXIBLE: M.flexible,
} as const;

const GENDER_LABELS = {
	MALE: M.genderMale,
	FEMALE: M.genderFemale,
	OTHER: M.genderOther,
} as const;

/**
 * REQ: `FR-REC-007`. Sinh viên cần ở ghép nhưng không biết ghép với ai; ở ghép là
 * nguồn gian lận và tranh chấp lớn.
 *
 * Web **không** tự tính điểm phù hợp — backend tính và đã bỏ dữ liệu nhạy cảm
 * khỏi gợi ý (`BR-DATA-010`).
 */
export function RoommateFinder() {
	const queryClient = useQueryClient();
	const [editing, setEditing] = useState(false);
	/**
	 * Cuộc trò chuyện đang mở (`ENG-036`). `null` = chưa mở.
	 *
	 * Giữ trong state thay vì đẩy sang `/chat`: màn đó chỉ hiểu `?roomId=`
	 * (chat theo tin), nên đẩy sang sẽ ra màn trống.
	 */
	const [activeConversation, setActiveConversation] = useState<string | null>(
		null
	);
	// Lọc giới tính (`FR-REC-007`) — mặc định TẮT: áp đặt "phải cùng giới" là
	// quyết định thay người dùng, nên chỉ lọc khi họ chủ động chọn.
	const [sameGenderOnly, setSameGenderOnly] = useState(false);

	const { data: profile, isLoading } = useQuery({
		queryKey: ['roommate-profile'],
		queryFn: getMyRoommateProfile,
	});

	const { data: suggestions = [], isLoading: loadingSuggestions } = useQuery({
		queryKey: ['roommate-suggestions', sameGenderOnly],
		queryFn: () => getRoommateSuggestions({ sameGenderOnly }),
		// Chưa có hồ sơ thì backend từ chối — không gọi
		enabled: Boolean(profile),
		retry: false,
	});

	const interestMutation = useMutation({
		mutationFn: (userId: string) => expressRoommateInterest(userId),
		onSuccess: (result) => {
			queryClient.invalidateQueries({ queryKey: ['roommate-suggestions'] });
			toast.success(result.matched ? M.matched : M.interestSent);
		},
		onError: () => toast.error(M.interestFailed),
	});

	// REQ: BR-REC-002 — hỏi trước khi chặn: chặn ẩn cả hai chiều, khó lấy lại
	const blockMutation = useMutation({
		mutationFn: (userId: string) => blockRoommate(userId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['roommate-suggestions'] });
			queryClient.invalidateQueries({ queryKey: ['roommate-blocks'] });
			toast.success(M.blocked);
		},
		onError: () => toast.error(M.blockFailed),
	});

	/**
	 * `ENG-036`: mở cuộc trò chuyện với người đã ghép.
	 *
	 * Trước đây `expressInterest()` trả `matched: true` và comment ghi "giờ mới
	 * được mở chat" — nhưng **không có gì mở chat**. Hai người ghép được vẫn
	 * không nói chuyện được trong hệ thống.
	 */
	const chatMutation = useMutation({
		mutationFn: (userId: string) => openRoommateConversation(userId),
		onSuccess: (conversation) => {
			// Ở lại /roommates và mở khung chat ngay dưới danh sách: /chat chỉ
			// hiểu ?roomId= (chat theo tin), nên đẩy sang đó sẽ ra màn trống.
			setActiveConversation(conversation.id);
		},
		onError: () => toast.error(M.chatFailed),
	});

	const handleBlock = (userId: string) => {
		if (confirm(M.blockConfirm)) blockMutation.mutate(userId);
	};

	if (isLoading) {
		return (
			<div className='space-y-3'>
				<Skeleton className='h-32 w-full' />
				<Skeleton className='h-32 w-full' />
			</div>
		);
	}

	return (
		<div className='space-y-5'>
			{/* BR-DATA-010: nói rõ dữ liệu nhạy cảm không hiện cho người khác */}
			<p className='flex items-start gap-2 text-[12px] text-muted-foreground'>
				<Lock className='w-4 h-4 shrink-0 mt-0.5' />
				<span>{M.privacyNote}</span>
			</p>

			<ProfileForm
				profile={profile ?? null}
				open={editing || !profile}
				onToggle={() => setEditing((value) => !value)}
			/>

			{profile && (
				<section>
					<div className='flex flex-wrap items-start justify-between gap-2 mb-2'>
						<h2 className='font-bold'>{M.suggestionsTitle}</h2>
						{/* REQ: FR-REC-007 — lọc giới tính là lựa chọn an toàn của
						    người dùng, không phải mặc định */}
						<label className='flex items-center gap-2 text-xs text-muted-foreground'>
							<input
								type='checkbox'
								checked={sameGenderOnly}
								onChange={(event) => setSameGenderOnly(event.target.checked)}
								className='w-3.5 h-3.5'
							/>
							{M.sameGenderOnly}
						</label>
						{/*
						 * `ENG-036`: nói rõ bộ lọc không áp dụng khi giới tính là "Khác".
						 * Backend bỏ qua bộ lọc trong trường hợp này (xem `listSuggestions`);
						 * im lặng thì người dùng tưởng tính năng hỏng.
						 */}
						{sameGenderOnly && profile?.gender === 'OTHER' && (
							<p className='text-[11px] text-muted-foreground'>
								{M.sameGenderOnlyIgnoredOther}
							</p>
						)}
					</div>
					{loadingSuggestions ? (
						<Skeleton className='h-24 w-full' />
					) : suggestions.length === 0 ? (
						<p className='text-sm text-muted-foreground'>
							{M.suggestionsEmpty}
						</p>
					) : (
						<ul className='space-y-2'>
							{suggestions.map((suggestion) => (
								<SuggestionRow
									key={suggestion.userId}
									suggestion={suggestion}
									onInterest={() =>
										interestMutation.mutate(suggestion.userId)
									}
									onBlock={() => handleBlock(suggestion.userId)}
						chat={() => chatMutation.mutate(suggestion.userId)}
									busy={interestMutation.isPending || blockMutation.isPending}
								/>
							))}
						</ul>
					)}
				</section>
			)}

			{/* REQ: BR-REC-002 — bỏ chặn được. Không có khối này thì chặn là
			    vĩnh viễn: người dùng bấm nhầm không có đường lấy lại. */}
			{profile && <BlockedList />}

			{/* REQ: ENG-036 — khung chat với người đã ghép. Chỉ hiện sau khi bấm
			    "Nhắn tin" để không chiếm chỗ khi chưa cần. */}
			{activeConversation && (
				<RoommateChatPanel
					conversationId={activeConversation}
					onClose={() => setActiveConversation(null)}
				/>
			)}
		</div>
	);
}

/** Người tôi đã chặn, kèm nút bỏ chặn (`BR-REC-002`). */
function BlockedList() {
	const queryClient = useQueryClient();

	const { data: blocks = [] } = useQuery({
		queryKey: ['roommate-blocks'],
		queryFn: getMyRoommateBlocks,
		retry: false,
	});

	const unblockMutation = useMutation({
		mutationFn: (blockedId: string) => unblockRoommate(blockedId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['roommate-blocks'] });
			queryClient.invalidateQueries({ queryKey: ['roommate-suggestions'] });
			toast.success(M.unblocked);
		},
	});

	if (blocks.length === 0) return null;

	return (
		<section>
			<h2 className='font-bold mb-2'>{M.blocksTitle}</h2>
			<ul className='space-y-2'>
				{blocks.map((block) => (
					<li
						key={block.blockedId}
						className='p-3 rounded-xl border border-border/60 flex items-center justify-between gap-3'>
						<span className='text-sm'>{block.fullName}</span>
						<Button
							size='sm'
							variant='outline'
							disabled={unblockMutation.isPending}
							onClick={() => unblockMutation.mutate(block.blockedId)}>
							{M.unblock}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}

/** Form hồ sơ — chỉ trường cần để ghép, không có mô tả tự do. */
function ProfileForm({
	profile,
	open,
	onToggle,
}: {
	profile: { gender: string; schedule: string; hasPets: boolean; smokes: boolean; budgetMin: string; budgetMax: string; districts: string[]; visible: boolean } | null;
	open: boolean;
	onToggle: () => void;
}) {
	const queryClient = useQueryClient();
	const [gender, setGender] = useState(profile?.gender ?? 'OTHER');
	const [schedule, setSchedule] = useState(profile?.schedule ?? 'FLEXIBLE');
	const [hasPets, setHasPets] = useState(profile?.hasPets ?? false);
	const [smokes, setSmokes] = useState(profile?.smokes ?? false);
	const [budgetMin, setBudgetMin] = useState(profile?.budgetMin ?? '2000000');
	const [budgetMax, setBudgetMax] = useState(profile?.budgetMax ?? '4000000');
	const [districts, setDistricts] = useState(
		(profile?.districts ?? []).join(', ')
	);

	const mutation = useMutation({
		mutationFn: () =>
			upsertRoommateProfile({
				gender,
				schedule,
				hasPets,
				smokes,
				budgetMin,
				budgetMax,
				districts: districts
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['roommate-profile'] });
			queryClient.invalidateQueries({ queryKey: ['roommate-suggestions'] });
			toast.success(M.saved);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.saveFailed;
			toast.error(message);
		},
	});

	return (
		<section className='p-5 rounded-2xl border border-border bg-card'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<h2 className='font-bold'>{M.profileTitle}</h2>
				{profile && (
					<Button size='sm' variant='outline' onClick={onToggle}>
						{open ? M.save : 'Sửa'}
					</Button>
				)}
			</div>

			{!open && profile ? (
				<div className='flex flex-wrap gap-2 text-[12px]'>
					<Tag>{GENDER_LABELS[profile.gender as keyof typeof GENDER_LABELS]}</Tag>
					<Tag>{SCHEDULE_LABELS[profile.schedule as keyof typeof SCHEDULE_LABELS]}</Tag>
					<Tag>
						{formatMoney(profile.budgetMin)} – {formatMoney(profile.budgetMax)}
					</Tag>
					{profile.districts.map((district) => (
						<Tag key={district}>{district}</Tag>
					))}
				</div>
			) : (
				<div className='space-y-2'>
					<Field label={M.gender}>
						<select
							value={gender}
							onChange={(event) => setGender(event.target.value)}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
							{(Object.keys(GENDER_LABELS) as (keyof typeof GENDER_LABELS)[]).map(
								(key) => (
									<option key={key} value={key}>
										{GENDER_LABELS[key]}
									</option>
								)
							)}
						</select>
					</Field>

					<Field label={M.schedule}>
						<select
							value={schedule}
							onChange={(event) => setSchedule(event.target.value)}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
							{(Object.keys(SCHEDULE_LABELS) as (keyof typeof SCHEDULE_LABELS)[]).map(
								(key) => (
									<option key={key} value={key}>
										{SCHEDULE_LABELS[key]}
									</option>
								)
							)}
						</select>
					</Field>

					<div className='flex flex-wrap gap-4 text-sm'>
						<label className='flex items-center gap-2'>
							<input
								type='checkbox'
								checked={hasPets}
								onChange={(event) => setHasPets(event.target.checked)}
							/>
							{M.hasPets}
						</label>
						<label className='flex items-center gap-2'>
							<input
								type='checkbox'
								checked={smokes}
								onChange={(event) => setSmokes(event.target.checked)}
							/>
							{M.smokes}
						</label>
					</div>

					<Field label={`${M.budgetMin} / ${M.budgetMax}`}>
						<div className='flex gap-2'>
							<Input
								value={budgetMin}
								onChange={(event) => setBudgetMin(event.target.value)}
								placeholder='2000000'
							/>
							<Input
								value={budgetMax}
								onChange={(event) => setBudgetMax(event.target.value)}
								placeholder='4000000'
							/>
						</div>
					</Field>

					<Field label={M.districts}>
						<Input
							value={districts}
							onChange={(event) => setDistricts(event.target.value)}
							placeholder='quan-1, quan-3'
						/>
					</Field>

					<Button
						size='sm'
						disabled={mutation.isPending}
						onClick={() => mutation.mutate()}>
						{mutation.isPending ? (
							<Loader2 className='w-3.5 h-3.5 animate-spin' />
						) : (
							M.save
						)}
					</Button>
				</div>
			)}
		</section>
	);
}

/** Một gợi ý — chỉ hiện thông tin không nhạy cảm (`BR-DATA-010`). */
function SuggestionRow({
	suggestion,
	onInterest,
	onBlock,
	chat,
	busy,
}: {
	suggestion: RoommateSuggestion;
	onInterest: () => void;
	onBlock: () => void;
	/** `ENG-036`: mở chat — chỉ truyền khi đã ghép. */
	chat?: () => void;
	busy: boolean;
}) {
	const alreadyInterested = suggestion.reasons.some((reason) =>
		reason.includes('đã bày tỏ')
	);

	return (
		<li className='p-3 rounded-xl border border-border/60 flex items-start justify-between gap-3'>
			<div className='min-w-0'>
				<div className='flex items-center gap-2'>
					<p className='text-sm font-bold'>{suggestion.displayName}</p>
					<span className='text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary'>
						{suggestion.matchScore}% {M.matchScore}
					</span>
				</div>

				{/* Lý do CHUNG, không nêu giá trị cụ thể của người khác */}
				{suggestion.reasons.length > 0 && (
					<p className='text-[11px] text-muted-foreground mt-1'>
						{suggestion.reasons.join(' · ')}
					</p>
				)}

				{suggestion.sharedBudgetRange && (
					<p className='text-[11px] text-muted-foreground'>
						{M.sharedBudget}: {formatMoney(suggestion.sharedBudgetRange.min)} –{' '}
						{formatMoney(suggestion.sharedBudgetRange.max)}
					</p>
				)}
			</div>

			<Button
				size='sm'
				variant={alreadyInterested ? 'outline' : 'default'}
				disabled={busy || alreadyInterested}
				onClick={onInterest}>
				{alreadyInterested ? (
					<>
						<UserCheck className='w-3.5 h-3.5 mr-1.5' />
						{M.interested}
					</>
				) : (
					<>
						<Heart className='w-3.5 h-3.5 mr-1.5' />
						{M.interest}
					</>
				)}
			</Button>

			{/* REQ: ENG-036 — chỉ người ĐÃ GHÉP mới thấy nút nhắn tin: hiện cho
			    người chưa ghép là hứa một việc sẽ bị từ chối (403) */}
			{chat && suggestion.matched && (
				<Button size='sm' variant='outline' disabled={busy} onClick={chat}>
					<MessageCircle className='w-3.5 h-3.5 mr-1.5' />
					{M.chat}
				</Button>
			)}

			{/* REQ: BR-REC-002 — chặn người quấy rối. Gợi ý ẩn cả hai chiều, nên
			    đây là cách duy nhất để ngừng thấy một người cụ thể. */}
			<Button
				size='sm'
				variant='ghost'
				className='h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive'
				disabled={busy}
				onClick={onBlock}>
				<Ban className='w-3.5 h-3.5 mr-1' />
				{M.block}
			</Button>
		</li>
	);
}

function Field({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div>
			<p className='text-[11px] font-medium mb-1 text-muted-foreground'>
				{label}
			</p>
			{children}
		</div>
	);
}

function Tag({ children }: { children: React.ReactNode }) {
	return (
		<span className='px-2 py-0.5 rounded-full bg-secondary text-[11px]'>
			{children}
		</span>
	);
}
