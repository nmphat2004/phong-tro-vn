// Khối lưu bộ lọc tìm kiếm (FR-REC-008)
// REQ: BR-REC-003 (tối đa 1 thông báo/ngày/bộ lọc, gộp nhiều phòng),
//      BR-REC-004 (chỉ báo tin đã duyệt — backend lo).
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, BellOff, Bookmark, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/time-format';
import {
	createSavedSearch,
	deleteSavedSearch,
	getSavedSearches,
	toggleSavedSearch,
} from '@/lib/api/room.api';
import { SAVED_SEARCH_MESSAGES as M } from '@/lib/messages/saved-search';

interface SaveSearchBlockProps {
	/** Bộ lọc hiện tại trên trang tìm kiếm — lưu nguyên trạng. */
	filters: Record<string, unknown>;
	/** Chỉ hiện khi đã đăng nhập. */
	enabled?: boolean;
}

/**
 * REQ: `FR-REC-008`. Người thuê lặp lại cùng bộ lọc mỗi ngày; phòng tốt mới đăng
 * bị người khác lấy trước — họ chỉ biết khi đã muộn.
 *
 * Web **không** tự quyết khi nào báo: `BR-REC-003` (một lần/ngày, gộp) do job
 * đêm và service backend lo.
 */
export function SaveSearchBlock({
	filters,
	enabled = true,
}: SaveSearchBlockProps) {
	const [name, setName] = useState('');
	const [open, setOpen] = useState(false);
	const queryClient = useQueryClient();

	const { data: searches = [] } = useQuery({
		queryKey: ['saved-searches'],
		queryFn: getSavedSearches,
		enabled,
		retry: false,
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['saved-searches'] });

	const createMutation = useMutation({
		mutationFn: () => createSavedSearch({ name, filters }),
		onSuccess: () => {
			invalidate();
			toast.success(M.saved);
			setName('');
			setOpen(false);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.saveFailed;
			toast.error(message);
		},
	});

	const removeMutation = useMutation({
		mutationFn: (id: string) => deleteSavedSearch(id),
		onSuccess: () => {
			invalidate();
			toast.success(M.removed);
		},
	});

	const toggleMutation = useMutation({
		mutationFn: (input: { id: string; enabled: boolean }) =>
			toggleSavedSearch(input.id, input.enabled),
		onSuccess: invalidate,
	});

	if (!enabled) return null;

	return (
		<div className='p-4 rounded-xl border border-border bg-card text-left'>
			<div className='flex items-center justify-between gap-3 mb-2'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
					<Bookmark className='w-3.5 h-3.5' />
					{M.title}
				</p>
				<Button
					size='sm'
					variant='outline'
					onClick={() => setOpen((value) => !value)}>
					{M.save}
				</Button>
			</div>

			{open && (
				<div className='flex gap-2 mb-3'>
					<Input
						value={name}
						onChange={(event) => setName(event.target.value)}
						placeholder={M.namePlaceholder}
					/>
					<Button
						size='sm'
						disabled={!name.trim() || createMutation.isPending}
						onClick={() => createMutation.mutate()}>
						{createMutation.isPending ? (
							<Loader2 className='w-3.5 h-3.5 animate-spin' />
						) : (
							M.save
						)}
					</Button>
				</div>
			)}

			{searches.length === 0 ? (
				<>
					<p className='text-sm text-muted-foreground'>{M.empty}</p>
					<p className='text-[11px] text-muted-foreground mt-1'>
						{M.emptyHint}
					</p>
				</>
			) : (
				<ul className='space-y-2'>
					{searches.map((search) => (
						<li
							key={search.id}
							className='flex items-start justify-between gap-3 text-sm'>
							<div className='min-w-0'>
								<p className='font-medium'>{search.name}</p>
								<p className='text-[11px] text-muted-foreground'>
									{search.lastNotifiedAt
										? `${M.lastNotified} ${formatDateTime(search.lastNotifiedAt)}`
										: M.neverNotified}
								</p>
							</div>
							<div className='flex items-center gap-1 shrink-0'>
								<button
									type='button'
									title={
										search.notifyEnabled ? M.toggleOn : M.toggleOff
									}
									onClick={() =>
										toggleMutation.mutate({
											id: search.id,
											enabled: !search.notifyEnabled,
										})
									}
									className='p-1.5 rounded-lg hover:bg-secondary'>
									{search.notifyEnabled ? (
										<Bell className='w-3.5 h-3.5 text-primary' />
									) : (
										<BellOff className='w-3.5 h-3.5 text-muted-foreground' />
									)}
								</button>
								<button
									type='button'
									title={M.remove}
									onClick={() => removeMutation.mutate(search.id)}
									className='p-1.5 rounded-lg hover:bg-secondary'>
									<Trash2 className='w-3.5 h-3.5 text-muted-foreground' />
								</button>
							</div>
						</li>
					))}
				</ul>
			)}

			<p className='text-[11px] text-muted-foreground mt-2'>{M.notifyHint}</p>
		</div>
	);
}
