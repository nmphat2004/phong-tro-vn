// SCR-ROOM-02 — lọc theo thời gian đi làm (FR-SEARCH-001)
// REQ: BR-SEARCH-001 (số phút là ƯỚC LƯỢNG theo đường chim bay, phải ghi rõ),
//      BR-SEARCH-002 (chỉ lọc khi có toạ độ nơi làm)
'use client';
import { useState } from 'react';
import { Briefcase, MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { geocodeAddress } from '@/lib/api/room.api';
import { ROOMS_COMMUTE_MESSAGES as M } from '@/lib/messages/rooms-commute';

/** Số phút tối đa cho người dùng chọn — khớp `@Max(240)` của backend. */
const MINUTE_OPTIONS = [15, 20, 30, 45, 60];

export interface CommuteFilterValue {
	lat: number;
	lng: number;
	maxMinutes: number;
}

interface CommuteFilterBlockProps {
	value: CommuteFilterValue | null;
	onChange: (value: CommuteFilterValue | null) => void;
}

/**
 * REQ: `FR-SEARCH-001`. Backend đã tính được thời gian đi làm từ toạ độ tới nơi
 * làm (`GET /rooms` nhận `workplaceLat`/`workplaceLng`/`maxCommute`) nhưng **web
 * không có chỗ nào gửi ba tham số đó** — tính năng chỉ tồn tại trong tài liệu.
 *
 * Người dùng không nhập toạ độ: họ dán link Google Maps, web gọi geocode. Bắt
 * nhập số thập phân toạ độ là cách chắc chắn nhất để không ai dùng.
 *
 * `BR-SEARCH-001`: số phút là **ước lượng** theo đường chim bay, không phải giờ
 * thực tế theo đường đi — ghi rõ ngay dưới ô nhập.
 */
export function CommuteFilterBlock({
	value,
	onChange,
}: CommuteFilterBlockProps) {
	const [open, setOpen] = useState(false);
	const [link, setLink] = useState('');
	const [minutes, setMinutes] = useState(30);
	const [resolving, setResolving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const apply = async () => {
		if (link.trim().length < 5) {
			setError(M.needLink);
			return;
		}

		try {
			setResolving(true);
			setError(null);
			const point = await geocodeAddress(link.trim());

			if (!point) {
				setError(M.notFound);
				return;
			}

			onChange({
				lat: point.lat,
				lng: point.lng,
				maxMinutes: minutes,
			});
			setOpen(false);
			setLink('');
		} catch {
			setError(M.notFound);
		} finally {
			setResolving(false);
		}
	};

	// Đang lọc: hiện nhãn + nút bỏ, không hiện form
	if (value) {
		return (
			<div className='flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2'>
				<Briefcase className='w-4 h-4 text-primary' />
				<span className='text-sm font-medium'>
					{M.withinMinutes} {value.maxMinutes} {M.minutes}
				</span>
				<Button
					size='sm'
					variant='ghost'
					className='h-7 px-2 text-xs'
					onClick={() => onChange(null)}>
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
				<Briefcase className='w-4 h-4 text-muted-foreground' />
				{open ? M.pickHint : M.openLabel}
			</button>

			{open && (
				<div className='mt-2 space-y-2'>
					<div>
						<label className='block mb-1 text-[11px] text-muted-foreground'>
							{M.linkLabel}
						</label>
						<div className='flex gap-2'>
							<Input
								value={link}
								onChange={(event) => setLink(event.target.value)}
								placeholder={M.linkPlaceholder}
								className='text-sm'
							/>
						</div>
					</div>

					<div className='flex flex-wrap items-center gap-2'>
						<span className='text-[11px] text-muted-foreground'>
							{M.maxLabel}
						</span>
						{MINUTE_OPTIONS.map((option) => (
							<button
								key={option}
								type='button'
								onClick={() => setMinutes(option)}
								className={`px-2 py-0.5 rounded-lg text-xs border transition-colors ${
									minutes === option
										? 'border-primary bg-primary/10 text-primary font-semibold'
										: 'border-border hover:bg-secondary'
								}`}>
								{option} {M.minutes}
							</button>
						))}
					</div>

					<div className='flex items-center gap-2'>
						<Button size='sm' disabled={resolving} onClick={apply}>
							{resolving ? M.resolving : M.apply}
						</Button>
						<span className='text-[11px] text-muted-foreground flex items-center gap-1'>
							<MapPin className='w-3 h-3' />
							{M.estimateNote}
						</span>
					</div>

					{error && <p className='text-[11px] text-destructive'>{error}</p>}
				</div>
			)}
		</div>
	);
}
