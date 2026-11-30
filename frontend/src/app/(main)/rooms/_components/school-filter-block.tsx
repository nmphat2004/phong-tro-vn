// SCR-ROOM-02 — chọn trường để lọc tin gần trường (FR-SEARCH-002, ENG-033)
// REQ: BR-SEARCH-003 (dữ liệu OpenStreetMap, ghi nguồn), BR-SEARCH-004 (tin thiếu
// toạ độ bị loại — backend quyết, web không tự lọc)
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getNearbySchools, geocodeAddress } from '@/lib/api/room.api';
import { SCHOOL_FILTER_MESSAGES as M } from '@/lib/messages/school-filter';

interface SelectedSchool {
	osmId: string;
	name: string;
}

interface SchoolFilterBlockProps {
	selected: SelectedSchool | null;
	onSelect: (school: SelectedSchool | null) => void;
}

/**
 * REQ: `FR-SEARCH-002`, `ENG-033`.
 *
 * **Vì sao cần:** bộ lọc `nearSchoolId` ở backend đã xong, nhưng `osmId` **không
 * hiện ở đâu khác** ngoài link trên khối trường gần của **từng trang chi tiết
 * phòng**. Nghĩa là muốn lọc theo trường, người dùng phải mở một phòng bất kỳ
 * gần trường đó rồi bấm link — không ai làm thế.
 *
 * Cách làm: người dùng nhập tên trường hoặc địa chỉ → geocode → `GET
 * /analytics/schools` quanh toạ độ đó (`src/analytics/schools.service.ts` đã có
 * cache `poi_schools`). Không bắt nhập `osmId`.
 */
export function SchoolFilterBlock({
	selected,
	onSelect,
}: SchoolFilterBlockProps) {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState('');
	const [searchPoint, setSearchPoint] = useState<{
		lat: number;
		lng: number;
	} | null>(null);
	const [resolving, setResolving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const { data, isLoading } = useQuery({
		queryKey: ['schools-near', searchPoint],
		queryFn: () =>
			getNearbySchools(searchPoint!.lat, searchPoint!.lng, 8),
		enabled: Boolean(searchPoint),
		retry: false,
	});

	const search = async () => {
		if (query.trim().length < 3) {
			setError(M.needQuery);
			return;
		}

		try {
			setResolving(true);
			setError(null);
			const point = await geocodeAddress(query.trim());
			if (!point) {
				setError(M.notFound);
				return;
			}
			setSearchPoint(point);
		} catch {
			setError(M.notFound);
		} finally {
			setResolving(false);
		}
	};

	// Đang lọc: hiện nhãn + nút bỏ
	if (selected) {
		return (
			<div className='flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2'>
				<GraduationCap className='w-4 h-4 text-primary' />
				<span className='text-sm font-medium'>
					{M.withinRadius} {selected.name}
				</span>
				<Button
					size='sm'
					variant='ghost'
					className='h-7 px-2 text-xs'
					onClick={() => {
						onSelect(null);
						setQuery('');
						setSearchPoint(null);
					}}>
					<X className='w-3.5 h-3.5' />
					<span className='ml-1'>{M.clear}</span>
				</Button>
			</div>
		);
	}

	return (
		<div className='rounded-xl border border-border bg-card px-3 py-2'>
			<button
				type='button'
				onClick={() => setOpen((current) => !current)}
				className='flex items-center gap-1.5 text-sm font-medium'>
				<GraduationCap className='w-4 h-4 text-muted-foreground' />
				{open ? M.pickHint : M.openLabel}
			</button>

			{open && (
				<div className='mt-2 space-y-2'>
					<div className='flex flex-wrap gap-2'>
						<Input
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							onKeyDown={(event) => {
								if (event.key === 'Enter') void search();
							}}
							placeholder={M.placeholder}
							className='text-sm flex-1 min-w-[220px]'
						/>
						<Button size='sm' disabled={resolving} onClick={search}>
							{resolving ? (
								<>
									<Loader2 className='w-3.5 h-3.5 mr-1.5 animate-spin' />
									{M.resolving}
								</>
							) : (
								M.search
							)}
						</Button>
					</div>

					{error && <p className='text-[11px] text-destructive'>{error}</p>}

					{isLoading && (
						<p className='flex items-center gap-1.5 text-[11px] text-muted-foreground'>
							<Loader2 className='w-3 h-3 animate-spin' />
							{M.loadingSchools}
						</p>
					)}

					{data && data.schools.length > 0 && (
						<>
							<ul className='flex flex-wrap gap-1.5'>
								{data.schools.map((school) => (
									<li key={school.osmId}>
										<button
											type='button'
											onClick={() =>
												onSelect({
													osmId: school.osmId,
													name: school.name,
												})
											}
											className='rounded-lg border border-border px-2 py-1 text-xs hover:bg-secondary'>
											{school.name}
											<span className='ml-1 text-muted-foreground'>
												{school.distanceKm.toFixed(1)} km
											</span>
										</button>
									</li>
								))}
							</ul>
							{/* BR-SEARCH-003: ghi nguồn dữ liệu — không thì người dùng
							    tưởng hệ thống tự khảo sát */}
							<p className='text-[11px] text-muted-foreground'>
								{M.source}: {data.source}
							</p>
						</>
					)}

					{data && data.schools.length === 0 && (
						<p className='text-[11px] text-muted-foreground'>{M.noSchools}</p>
					)}
				</div>
			)}
		</div>
	);
}
