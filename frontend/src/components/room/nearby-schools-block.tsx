// SCR-ROOM-10 — trường học gần phòng (FR-SEARCH-002)
// REQ: BR-SEARCH-003 — dữ liệu từ OpenStreetMap, GHÉP NGUỒN trong giao diện.
'use client';
import { useQuery } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { getNearbySchools } from '@/lib/api/room.api';
import { SCHOOL_MESSAGES as M } from '@/lib/messages/schools';

interface NearbySchoolsBlockProps {
	roomLat: number | null;
	roomLng: number | null;
}

/**
 * REQ: `FR-SEARCH-002`. Phụ huynh và sinh viên tìm theo **trường**, không theo
 * quận — khối này trả lời câu hỏi "chỗ này có gần trường không".
 *
 * `BR-SEARCH-003`: hiện **nguồn OpenStreetMap** ngay dưới danh sách. Không ghi
 * nguồn thì người dùng tưởng hệ thống tự khảo sát, và không biết vì sao thiếu
 * một trường họ biết là có thật.
 *
 * Số phút đi bộ là **ước lượng** theo đường chim bay (`BR-SEARCH-001`) — ghi rõ.
 */
export function NearbySchoolsBlock({
	roomLat,
	roomLng,
}: NearbySchoolsBlockProps) {
	const hasCoord = roomLat !== null && roomLng !== null;

	const { data } = useQuery({
		queryKey: ['schools', roomLat, roomLng],
		queryFn: () => getNearbySchools(roomLat!, roomLng!, 5),
		enabled: hasCoord,
		retry: false,
		// Overpass hay quá tải; không thử lại nhiều lần cho một khối gợi ý
		staleTime: 24 * 60 * 60 * 1000,
	});

	if (!hasCoord || !data || data.schools.length === 0) return null;

	return (
		<div className='p-4 rounded-xl border border-border bg-card text-left'>
			<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-2'>
				<GraduationCap className='w-3.5 h-3.5' />
				{M.title}
			</p>

			<ul className='space-y-1.5'>
				{data.schools.map((school) => (
					<li
						key={school.osmId}
						className='flex items-baseline justify-between gap-3 text-sm'>
						<span className='min-w-0'>
							<span className='font-medium'>{school.name}</span>
							{school.address && (
								<span className='block text-[11px] text-muted-foreground truncate'>
									{school.address}
								</span>
							)}
						</span>
						<span className='text-[11px] text-muted-foreground whitespace-nowrap'>
							{school.distanceKm} km · {M.approx} {school.walkMinutes} {M.minutes}
						</span>
					</li>
				))}
			</ul>

			{/* BR-SEARCH-003: ghi nguồn. BR-SEARCH-001: số phút là ước lượng. */}
			<p className='text-[11px] text-muted-foreground mt-2'>
				{M.sourceNote} {data.source}. {M.estimateNote}
			</p>
		</div>
	);
}
