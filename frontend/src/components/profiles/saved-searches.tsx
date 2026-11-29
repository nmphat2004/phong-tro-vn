// Tab "Bộ lọc đã lưu" trong trang cá nhân (FR-REC-008)
// REQ: BR-REC-003 — cảnh báo GỘP, tối đa một lần mỗi ngày cho mỗi bộ lọc.
'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Bell, BellOff, Loader2, Trash2 } from 'lucide-react';
import { formatDateTime } from '@/lib/time-format';
import {
	deleteSavedSearch,
	getSavedSearches,
	toggleSavedSearch,
} from '@/lib/api/room.api';
import { SAVED_SEARCH_MESSAGES as M } from '@/lib/messages/saved-search';

/**
 * REQ: `FR-REC-008`. Danh sách bộ lọc người dùng đã lưu, bật/tắt cảnh báo và
 * xoá.
 *
 * Hiện **mốc báo gần nhất** để người dùng biết job có chạy hay không — im lặng
 * không nói gì thì họ tưởng tính năng hỏng.
 */
export default function SavedSearches() {
	const queryClient = useQueryClient();

	const { data: searches = [], isLoading } = useQuery({
		queryKey: ['saved-searches'],
		queryFn: getSavedSearches,
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['saved-searches'] });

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

	if (isLoading) {
		return (
			<div className='flex justify-center py-8'>
				<Loader2 className='w-5 h-5 animate-spin text-muted-foreground' />
			</div>
		);
	}

	if (searches.length === 0) {
		return (
			<div className='text-center py-10'>
				<p className='text-sm text-muted-foreground'>{M.empty}</p>
				<p className='text-xs text-muted-foreground mt-1'>{M.emptyHint}</p>
			</div>
		);
	}

	return (
		<div>
			<ul className='space-y-3'>
				{searches.map((search) => (
					<li
						key={search.id}
						className='p-3 rounded-xl border border-border/60 flex items-start justify-between gap-3'>
						<div className='min-w-0'>
							<p className='text-sm font-bold'>{search.name}</p>
							<p className='text-[11px] text-muted-foreground mt-0.5'>
								{search.lastNotifiedAt
									? `${M.lastNotified} ${formatDateTime(search.lastNotifiedAt)}`
									: M.neverNotified}
							</p>
							<p className='text-[11px] text-muted-foreground mt-0.5'>
								{search.notifyEnabled ? M.toggleOn : M.toggleOff}
							</p>
						</div>
						<div className='flex items-center gap-1 shrink-0'>
							<button
								type='button'
								onClick={() =>
									toggleMutation.mutate({
										id: search.id,
										enabled: !search.notifyEnabled,
									})
								}
								className='p-2 rounded-lg hover:bg-secondary'>
								{search.notifyEnabled ? (
									<Bell className='w-4 h-4 text-primary' />
								) : (
									<BellOff className='w-4 h-4 text-muted-foreground' />
								)}
							</button>
							<button
								type='button'
								onClick={() => removeMutation.mutate(search.id)}
								className='p-2 rounded-lg hover:bg-secondary'>
								<Trash2 className='w-4 h-4 text-muted-foreground' />
							</button>
						</div>
					</li>
				))}
			</ul>
			{/* BR-REC-003: nói rõ nhịp báo để người dùng không chờ realtime */}
			<p className='text-[11px] text-muted-foreground mt-3'>{M.notifyHint}</p>
		</div>
	);
}
