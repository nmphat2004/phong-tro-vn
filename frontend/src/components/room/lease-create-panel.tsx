// SCR-DASH-01 — form tạo hợp đồng thuê cho một tin đăng
// (FR-LEASE-001). Tiền KHÔNG nhập tay: backend chép từ Room (BR-LEASE-008).
'use client';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createLease } from '@/lib/api/lease.api';
import { getConversations } from '@/lib/api/chat.api';
import { LEASE_CREATE_MESSAGES as M } from '@/lib/messages/lease-create';
import { Loader2 } from 'lucide-react';

interface LeaseCreatePanelProps {
	roomId: string;
	/** Tiền cọc / tiền thuê dạng chuỗi để cảnh báo luật cọc, không để tính. */
	monthlyRent: string;
	deposit: string;
	onClose: () => void;
}

/** Ngày mai dạng `YYYY-MM-DD` theo giờ máy người dùng. */
function tomorrow(): string {
	const date = new Date();
	date.setDate(date.getDate() + 1);
	return date.toISOString().slice(0, 10);
}

/**
 * REQ: FR-LEASE-001 (lập hợp đồng từ tin đăng),
 * BR-LEASE-002 (cọc trên 2 tháng phải có lý do),
 * BR-LEASE-008 (tiền chép từ Room, form không có ô tiền)
 */
export function LeaseCreatePanel({
	roomId,
	monthlyRent,
	deposit,
	onClose,
}: LeaseCreatePanelProps) {
	const [renterId, setRenterId] = useState('');
	const [startDate, setStartDate] = useState(tomorrow);
	const [months, setMonths] = useState('12');
	const [occupants, setOccupants] = useState('1');
	const [termsText, setTermsText] = useState('');
	const router = useRouter();
	const queryClient = useQueryClient();

	// Người thuê khả dĩ = người đã nhắn tin cho phòng này
	const { data: conversations = [], isLoading } = useQuery({
		queryKey: ['chat-conversations'],
		queryFn: getConversations,
	});

	const renters = useMemo(() => {
		const seen = new Set<string>();
		return conversations
			.filter((conversation) => conversation.roomId === roomId)
			.filter((conversation) => {
				if (seen.has(conversation.renterId)) return false;
				seen.add(conversation.renterId);
				return true;
			})
			.map((conversation) => ({
				id: conversation.renterId,
				name:
					conversation.renter?.fullName ?? conversation.renterId.slice(0, 8),
			}));
	}, [conversations, roomId]);

	// Cảnh báo sớm cho BR-LEASE-002: cọc trên 2 tháng cần lý do.
	// Chỉ so sánh chuỗi đã đổi sang số để hiện cảnh báo — không dùng để tính tiền.
	const depositMonths =
		Number(monthlyRent) > 0 ? Number(deposit) / Number(monthlyRent) : 0;
	const needsReason = depositMonths > 2;

	const mutation = useMutation({
		mutationFn: () =>
			createLease({
				roomId,
				renterId,
				startDate,
				months: Number(months),
				occupants: Number(occupants),
				terms: termsText
					.split('\n')
					.map((line) => line.trim())
					.filter(Boolean),
			}),
		onSuccess: (contract) => {
			queryClient.invalidateQueries({ queryKey: ['admin-leases'] });
			toast.success(M.success);
			router.push(`/lease/${contract.id}`);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.error;
			toast.error(message);
		},
	});

	const canSubmit =
		renterId !== '' &&
		startDate !== '' &&
		Number(months) >= 1 &&
		!mutation.isPending;

	return (
		<div className='mt-3 p-4 rounded-xl border border-border bg-secondary/20 space-y-3'>
			<div className='flex items-center justify-between'>
				<p className='text-sm font-bold'>{M.dialogTitle}</p>
				<Button variant='ghost' size='sm' onClick={onClose}>
					{M.cancel}
				</Button>
			</div>

			{isLoading ? (
				<p className='text-sm text-muted-foreground'>…</p>
			) : renters.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.noRenters}</p>
			) : (
				<>
					<div>
						<Label className='block mb-1 text-xs'>{M.pickRenter}</Label>
						<select
							value={renterId}
							onChange={(event) => setRenterId(event.target.value)}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'>
							<option value=''>{M.renterPlaceholder}</option>
							{renters.map((renter) => (
								<option key={renter.id} value={renter.id}>
									{renter.name}
								</option>
							))}
						</select>
					</div>

					<div className='grid grid-cols-1 sm:grid-cols-3 gap-3'>
						<div>
							<Label className='block mb-1 text-xs'>{M.startDate}</Label>
							<Input
								type='date'
								value={startDate}
								onChange={(event) => setStartDate(event.target.value)}
							/>
						</div>
						<div>
							<Label className='block mb-1 text-xs'>{M.months}</Label>
							<Input
								type='number'
								min={1}
								max={120}
								value={months}
								onChange={(event) => setMonths(event.target.value)}
							/>
						</div>
						<div>
							<Label className='block mb-1 text-xs'>{M.occupants}</Label>
							<Input
								type='number'
								min={1}
								max={50}
								value={occupants}
								onChange={(event) => setOccupants(event.target.value)}
							/>
						</div>
					</div>

					<div>
						<Label className='block mb-1 text-xs'>{M.terms}</Label>
						<Textarea
							rows={3}
							placeholder={M.termsPlaceholder}
							value={termsText}
							onChange={(event) => setTermsText(event.target.value)}
						/>
					</div>

					<p className='text-[11px] text-muted-foreground'>
						{M.monthlyRentHint}
						{needsReason && (
							<span className='block mt-1 text-amber-600'>
								{M.depositWarning}
							</span>
						)}
					</p>

					<Button
						size='sm'
						disabled={!canSubmit}
						onClick={() => mutation.mutate()}>
						{mutation.isPending ? (
							<>
								<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
								{M.submitting}
							</>
						) : (
							M.submit
						)}
					</Button>
				</>
			)}
		</div>
	);
}
