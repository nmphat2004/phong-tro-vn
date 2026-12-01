// SCR-LEASE-01 — phiếu sửa chữa trong hợp đồng (FR-LEASE-004)
// REQ: BR-LEASE-012 (khẩn mới có hạn 24 giờ), BR-LEASE-011 (mọi đổi trạng thái
// có nhật ký — backend ghi). Web KHÔNG tự tính hạn hay tự đổi trạng thái.
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, Check, Loader2, Wrench } from 'lucide-react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImageUploader } from '@/components/common/image-uploader';
import { ImageLightbox } from '@/components/common/image-lightbox';
import { formatDateTime } from '@/lib/time-format';
import {
	changeTicketStatus,
	getTickets,
	openTicket,
	type MaintenanceTicket,
	type TicketSeverity,
	type TicketStatus,
} from '@/lib/api/lease-lifecycle.api';
import { LEASE_LIFECYCLE_MESSAGES as M } from '@/lib/messages/lease-lifecycle';

const STATUS_LABELS: Record<TicketStatus, string> = {
	OPEN: 'Chờ chủ phòng nhận',
	ACKED: 'Chủ phòng đã nhận',
	IN_PROGRESS: 'Đang sửa',
	DONE: 'Đã sửa xong',
	DISPUTED: 'Đang tranh chấp',
};

const SEVERITY_LABELS: Record<TicketSeverity, string> = {
	LOW: M.severityLow,
	NORMAL: M.severityNormal,
	URGENT: M.severityUrgent,
};

interface TicketListProps {
	leaseId: string;
	/** Người xem có phải chủ phòng — quyết định nút nào hiện. */
	isLandlord: boolean;
}

/**
 * REQ: `FR-LEASE-004`. Chỉ người thuê mở phiếu (chủ tự mở thì hạn phản hồi
 * thành trò tự chấm); chỉ chủ đánh dấu nhận việc/sửa xong, nhưng người thuê
 * mở tranh chấp được — đó là quyền của họ.
 */
export function TicketList({ leaseId, isLandlord }: TicketListProps) {
	const [showForm, setShowForm] = useState(false);
	const [title, setTitle] = useState('');
	const [description, setDescription] = useState('');
	// Ảnh hiện trạng (`BR-LEASE-009`) — tải trực tiếp, không bắt dán link
	const [imageUrls, setImageUrls] = useState<string[]>([]);
	/**
	 * `WEB-009`: ảnh đang xem phóng to.
	 *
	 * Giữ **cả danh sách ảnh và vị trí** chứ không chỉ một URL: người dùng đang so
	 * sánh ảnh trước/sau thì phải đi tiếp được giữa các ảnh của **cùng** phiếu, nên
	 * lightbox cần biết cả bộ. Đặt ở đây (không trong từng phiếu) để chỉ có một
	 * lightbox mở tại một thời điểm.
	 */
	const [lightbox, setLightbox] = useState<{
		urls: string[];
		index: number;
	} | null>(null);
	const [severity, setSeverity] = useState<TicketSeverity>('NORMAL');
	const queryClient = useQueryClient();

	const { data: tickets = [], isLoading } = useQuery({
		queryKey: ['tickets', leaseId],
		queryFn: () => getTickets(leaseId),
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['tickets', leaseId] });

	const createMutation = useMutation({
		mutationFn: () =>
			openTicket(leaseId, {
				title,
				description,
				severity,
				imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
			}),
		onSuccess: () => {
			invalidate();
			toast.success(M.ticketCreated);
			setShowForm(false);
			setTitle('');
			setDescription('');
			setImageUrls([]);
			setSeverity('NORMAL');
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.ticketError;
			toast.error(message);
		},
	});

	const statusMutation = useMutation({
		mutationFn: (input: { id: string; status: TicketStatus }) =>
			changeTicketStatus(input.id, { status: input.status }),
		onSuccess: () => {
			invalidate();
			toast.success(M.ticketStatusUpdated);
		},
		onError: () => toast.error(M.ticketStatusError),
	});

	if (isLoading) return null;

	return (
		<>
			<section className='p-5 rounded-2xl border border-border bg-card'>
			<div className='flex items-center justify-between gap-3 mb-3'>
				<h2 className='font-bold flex items-center gap-2'>
					<Wrench className='w-4 h-4' />
					{M.ticketsTitle}
				</h2>
				{!isLandlord && (
					<Button
						size='sm'
						variant='outline'
						onClick={() => setShowForm((open) => !open)}>
						{M.ticketNew}
					</Button>
				)}
			</div>

			{showForm && !isLandlord && (
				<div className='mb-4 p-3 rounded-xl bg-secondary/30 space-y-2'>
					<div>
						<Label className='block mb-1 text-xs'>{M.ticketTitle}</Label>
						<Input
							value={title}
							onChange={(event) => setTitle(event.target.value)}
							placeholder='Máy lạnh không lạnh'
						/>
					</div>
					<div>
						<Label className='block mb-1 text-xs'>{M.ticketDescription}</Label>
						<Textarea
							rows={3}
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							placeholder='Máy chạy nhưng không ra hơi lạnh từ hôm qua.'
						/>
					</div>
					<div>
						<Label className='block mb-1 text-xs'>{M.ticketSeverity}</Label>
						<select
							value={severity}
							onChange={(event) =>
								setSeverity(event.target.value as TicketSeverity)
							}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
							{(Object.keys(SEVERITY_LABELS) as TicketSeverity[]).map((key) => (
								<option key={key} value={key}>
									{SEVERITY_LABELS[key]}
								</option>
							))}
						</select>
						{severity === 'URGENT' && (
							<p className='text-[11px] text-amber-600 mt-1'>
								{M.ticketUrgentHint}
							</p>
						)}
					</div>

					{/* REQ: BR-LEASE-009 — ảnh hiện trạng là bằng chứng mạnh nhất khi
					    tranh chấp "sửa rồi hay chưa". Tải trực tiếp thay vì dán link. */}
					<div>
						<Label className='block mb-1 text-xs'>{M.ticketPhotos}</Label>
						<ImageUploader
							value={imageUrls}
							onChange={setImageUrls}
							max={4}
							label={M.ticketUploadImage}
						/>
					</div>
					<Button
						size='sm'
						disabled={
							!title.trim() || !description.trim() || createMutation.isPending
						}
						onClick={() => createMutation.mutate()}>
						{createMutation.isPending ? (
							<>
								<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
								{M.ticketSubmitting}
							</>
						) : (
							M.ticketSubmit
						)}
					</Button>
				</div>
			)}

			{tickets.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.ticketsEmpty}</p>
			) : (
				<ul className='space-y-3'>
					{tickets.map((ticket) => (
						<TicketRow
							key={ticket.id}
							ticket={ticket}
							isLandlord={isLandlord}
							onChange={(status) =>
								statusMutation.mutate({ id: ticket.id, status })
							}
							busy={statusMutation.isPending}
							onOpenImage={(index) =>
								setLightbox({ urls: ticket.imageUrls ?? [], index })
							}
						/>
					))}
				</ul>
			)}
			</section>

			{/* `WEB-009`: một lightbox cho cả danh sách, không phải mỗi phiếu một cái */}
			{lightbox && (
				<ImageLightbox
					urls={lightbox.urls}
					initialIndex={lightbox.index}
					onClose={() => setLightbox(null)}
				/>
			)}
		</>
	);
}

/** Một phiếu, kèm nút hành động theo vai người xem. */
function TicketRow({
	ticket,
	isLandlord,
	onChange,
	busy,
	onOpenImage,
}: {
	ticket: MaintenanceTicket;
	isLandlord: boolean;
	onChange: (status: TicketStatus) => void;
	onOpenImage: (index: number) => void;
	busy: boolean;
}) {
	return (
		<li className='p-3 rounded-xl border border-border/60 space-y-1.5'>
			<div className='flex items-start justify-between gap-3'>
				<p className='text-sm font-bold'>{ticket.title}</p>
				<span className='text-[11px] text-muted-foreground whitespace-nowrap'>
					{STATUS_LABELS[ticket.status]}
				</span>
			</div>
			<p className='text-sm text-muted-foreground'>{ticket.description}</p>

			{/* REQ: BR-LEASE-009 — ảnh hiện trạng hiện ngay trong phiếu: đây là
			    bằng chứng chính khi tranh chấp "sửa rồi hay chưa", mà trước đó chỉ
			    hiện số lượng nên hai bên vẫn phải mở link ra xem. */}
			{ticket.imageUrls && ticket.imageUrls.length > 0 && (
				<ul className='flex flex-wrap gap-1.5 pt-1'>
					{ticket.imageUrls.map((url, index) => (
						<li key={url}>
							{/*
							 * `WEB-009`: mở lightbox tại chỗ thay vì tab mới. Ảnh này là
							 * **bằng chứng** khi tranh chấp "sửa rồi hay chưa"; mở tab mới
							 * thì mất ngữ cảnh đúng lúc đang cần đối chiếu nhiều ảnh.
							 */}
							<button
								type='button'
								onClick={() => onOpenImage(index)}
								className='block cursor-zoom-in'>
								<Image
									src={url}
									width={64}
									height={64}
									alt={M.ticketPhotoAlt}
									className='w-16 h-16 object-cover rounded-lg border border-border'
								/>
							</button>
						</li>
					))}
				</ul>
			)}

			<div className='flex flex-wrap items-center gap-2 text-[11px]'>
				<span className='px-2 py-0.5 rounded-full bg-secondary'>
					{SEVERITY_LABELS[ticket.severity]}
				</span>
				{/* REQ: BR-LEASE-012 — quá hạn do backend tính, web chỉ hiện */}
				{ticket.overdue && (
					<span className='flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 font-bold'>
						<AlertTriangle className='w-3 h-3' />
						{M.ticketOverdue} {ticket.overdueHours} {M.ticketOverdueHours}
					</span>
				)}
				<span className='text-muted-foreground'>
					{formatDateTime(ticket.createdAt)}
				</span>
			</div>

			<div className='flex flex-wrap gap-2 pt-1'>
				{isLandlord && ticket.status === 'OPEN' && (
					<Button
						size='sm'
						variant='outline'
						disabled={busy}
						onClick={() => onChange('ACKED')}>
						{M.ticketAck}
					</Button>
				)}
				{isLandlord && ticket.status === 'ACKED' && (
					<Button
						size='sm'
						variant='outline'
						disabled={busy}
						onClick={() => onChange('IN_PROGRESS')}>
						{M.ticketStart}
					</Button>
				)}
				{isLandlord && ticket.status === 'IN_PROGRESS' && (
					<Button
						size='sm'
						disabled={busy}
						onClick={() => onChange('DONE')}>
						<Check className='w-3.5 h-3.5 mr-1.5' />
						{M.ticketDone}
					</Button>
				)}
				{!isLandlord &&
					(ticket.status === 'DONE' || ticket.status === 'IN_PROGRESS') && (
						<Button
							size='sm'
							variant='outline'
							disabled={busy}
							onClick={() => onChange('DISPUTED')}>
							{M.ticketDispute}
						</Button>
					)}
			</div>
		</li>
	);
}
