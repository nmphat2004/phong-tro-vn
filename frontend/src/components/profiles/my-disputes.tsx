// SCR-USER-03 — người dùng tự mở và theo dõi khiếu nại trong /profile
// REQ: FR-TRUST-001 (mở khiếu nại + theo dõi kết luận),
// BR-TRUST-007 (cam kết 48 giờ, cờ quá hạn do backend tính),
// BR-TRUST-008 (mô tả rõ + bắt buộc có căn cứ), BR-TRUST-009 (không xoá, chỉ đóng)
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Clock, Loader2, Plus, Scale } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/time-format';
import {
	MIN_DISPUTE_DESCRIPTION,
	getMyDisputes,
	openDispute,
	type DisputeCategory,
	type DisputeStatus,
} from '@/lib/api/dispute.api';
import { COMPLAINTS_MESSAGES as M } from '@/lib/messages/complaints';

const STATUS_LABELS: Record<DisputeStatus, string> = {
	OPEN: M.statusOpen,
	IN_REVIEW: M.statusInReview,
	RESOLVED: M.statusResolved,
	DISMISSED: M.statusDismissed,
};

const CATEGORY_LABELS: Record<DisputeCategory, string> = {
	DEPOSIT_NOT_RETURNED: M.categoryDeposit,
	ROOM_NOT_AS_DESCRIBED: M.categoryNotAsDescribed,
	LANDLORD_UNREACHABLE: M.categoryUnreachable,
	UNFAIR_DEDUCTION: M.categoryUnfairDeduction,
	SAFETY_OR_SECURITY: M.categorySafety,
	OTHER: M.categoryOther,
};

const CATEGORIES = Object.keys(CATEGORY_LABELS) as DisputeCategory[];

/**
 * Form mở khiếu nại (`SCR-USER-03`).
 *
 * Trước đây `POST /disputes` đã có nhưng **không có giao diện nào gọi tới**, nên
 * tính năng coi như không tồn tại: người bị giữ cọc không có đường khiếu nại.
 *
 * `BR-TRUST-008`: web chặn sớm mô tả ngắn và thiếu bằng chứng để người dùng biết
 * ngay, thay vì gửi xong mới nhận `400` từ backend. Backend vẫn là nơi quyết.
 */
function OpenDisputeForm({ onDone }: { onDone: () => void }) {
	const queryClient = useQueryClient();
	const [category, setCategory] = useState<DisputeCategory>('DEPOSIT_NOT_RETURNED');
	const [description, setDescription] = useState('');
	const [evidenceText, setEvidenceText] = useState('');
	const [roomId, setRoomId] = useState('');

	const mutation = useMutation({
		mutationFn: () =>
			openDispute({
				category,
				description: description.trim(),
				evidenceUrls: evidenceText
					.split('\n')
					.map((line) => line.trim())
					.filter(Boolean),
				...(roomId.trim() ? { roomId: roomId.trim() } : {}),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ['my-disputes'] });
			toast.success(M.openSuccess);
			onDone();
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.openFailed;
			toast.error(message);
		},
	});

	const handleSubmit = () => {
		if (description.trim().length < MIN_DISPUTE_DESCRIPTION) {
			toast.error(M.needDescription);
			return;
		}
		if (evidenceText.trim() === '') {
			toast.error(M.needEvidence);
			return;
		}
		mutation.mutate();
	};

	return (
		<div className='rounded-xl border border-border p-4 space-y-3'>
			<div>
				<h3 className='font-semibold'>{M.openTitle}</h3>
				<p className='text-xs text-muted-foreground mt-1'>{M.openHint}</p>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.openCategory}</Label>
				<select
					value={category}
					onChange={(event) =>
						setCategory(event.target.value as DisputeCategory)
					}
					className='h-9 w-full rounded-lg border border-border bg-input-background px-2 text-sm'>
					{CATEGORIES.map((item) => (
						<option key={item} value={item}>
							{CATEGORY_LABELS[item]}
						</option>
					))}
				</select>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.openDescription}</Label>
				<Textarea
					value={description}
					onChange={(event) => setDescription(event.target.value)}
					placeholder={M.openDescriptionPlaceholder}
					className='min-h-[100px]'
				/>
				<p className='text-[11px] text-muted-foreground mt-1'>
					{description.trim().length}/{MIN_DISPUTE_DESCRIPTION} ký tự tối thiểu
				</p>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.openEvidence}</Label>
				<Textarea
					value={evidenceText}
					onChange={(event) => setEvidenceText(event.target.value)}
					placeholder='https://...'
					className='min-h-[70px] text-xs'
				/>
				<p className='text-[11px] text-muted-foreground mt-1'>
					{M.openEvidenceHint}
				</p>
			</div>

			<div>
				<Label className='block mb-1 text-xs'>{M.openRoom}</Label>
				<Input
					value={roomId}
					onChange={(event) => setRoomId(event.target.value)}
					placeholder='uuid'
				/>
			</div>

			<div className='flex gap-2'>
				<Button size='sm' disabled={mutation.isPending} onClick={handleSubmit}>
					{mutation.isPending ? (
						<>
							<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
							{M.submittingOpen}
						</>
					) : (
						<>
							<Plus className='w-3.5 h-3.5 mr-2' />
							{M.submitOpen}
						</>
					)}
				</Button>
				<Button size='sm' variant='outline' onClick={onDone}>
					{M.closeForm}
				</Button>
			</div>
		</div>
	);
}

export function MyDisputes() {
	const [showForm, setShowForm] = useState(false);

	const { data: disputes = [], isLoading, isError } = useQuery({
		queryKey: ['my-disputes'],
		queryFn: getMyDisputes,
		retry: false,
	});

	return (
		<div className='space-y-4'>
			<div className='flex items-start justify-between gap-3'>
				<div>
					<h2 className='text-xl font-bold flex items-center gap-2'>
						<Scale className='w-5 h-5' />
						{M.myTitle}
					</h2>
					<p className='text-xs text-muted-foreground mt-1'>{M.myHint}</p>
				</div>
				{!showForm && (
					<Button size='sm' onClick={() => setShowForm(true)}>
						<Plus className='w-3.5 h-3.5 mr-2' />
						{M.openTitle}
					</Button>
				)}
			</div>

			{showForm && <OpenDisputeForm onDone={() => setShowForm(false)} />}

			{isLoading ? (
				<div className='space-y-2'>
					<Skeleton className='h-20 w-full rounded-xl' />
					<Skeleton className='h-20 w-full rounded-xl' />
				</div>
			) : isError ? (
				<p className='text-sm text-destructive'>{M.loadingFailed}</p>
			) : disputes.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.myEmpty}</p>
			) : (
				<ul className='space-y-3'>
					{disputes.map((dispute) => (
						<li
							key={dispute.id}
							className='rounded-xl border border-border bg-card p-4'>
							<div className='flex flex-wrap items-center gap-2'>
								<span className='font-semibold'>
									{CATEGORY_LABELS[dispute.category]}
								</span>
								<Badge variant='secondary' className='text-[10px]'>
									{STATUS_LABELS[dispute.status]}
								</Badge>
								{/* `BR-TRUST-007` — cờ do backend tính, web không tự so giờ */}
								{dispute.overdue && (
									<Badge
										variant='secondary'
										className='text-[10px] bg-rose-100 text-rose-700 hover:bg-rose-100 gap-1'>
										<AlertTriangle className='w-3 h-3' />
										{M.overdue}
									</Badge>
								)}
							</div>

							<p className='text-sm mt-2 whitespace-pre-line'>
								{dispute.description}
							</p>

							<div className='flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground mt-2'>
								<span className='flex items-center gap-1'>
									<Clock className='w-3 h-3' />
									{M.myOpenedAt}: {formatDateTime(dispute.createdAt)}
								</span>
								<span>{M.dueAt}: {formatDateTime(dispute.dueAt)}</span>
							</div>

							{dispute.resolution && (
								<p className='text-sm mt-2 p-2 rounded-lg bg-secondary/40'>
									<strong>{M.myConclusion}:</strong> {dispute.resolution}
								</p>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
