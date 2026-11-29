// SCR-ROOM-03 — ước lượng thời gian đi làm tới nơi làm của người xem
// (FR-SEARCH-001, BR-SEARCH-001: LUÔN ghi là ước lượng kèm phương pháp).
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, MapPin } from 'lucide-react';
import { getCommute } from '@/lib/api/room.api';
import { COMMUTE_MESSAGES as M } from '@/lib/messages/commute';

/** Nơi làm người dùng tự nhập, lưu trên máy — không gửi đi đâu ngoài toạ độ. */
const WORKPLACE_KEY = 'phongtro.workplace';

interface Workplace {
	lat: number;
	lng: number;
	label: string;
}

interface CommuteBlockProps {
	roomLat: number | null;
	roomLng: number | null;
}

/**
 * Đọc nơi làm đã lưu. Dùng hàm khởi tạo state thay vì `useEffect` + `setState`:
 * setState đồng bộ trong effect gây render dây chuyền (lint chặn), và ở đây chỉ
 * cần đọc một lần.
 */
function readSavedWorkplace(): Workplace | null {
	if (typeof window === 'undefined') return null;

	const raw = window.localStorage.getItem(WORKPLACE_KEY);
	if (!raw) return null;

	try {
		return JSON.parse(raw) as Workplace;
	} catch {
		// Dữ liệu hỏng thì xoá, không làm sập trang
		window.localStorage.removeItem(WORKPLACE_KEY);
		return null;
	}
}

/**
 * REQ: `FR-SEARCH-001`. Người thuê làm ở Quận 1 nhưng tìm phòng theo giá, rồi
 * **phát hiện đi làm 50 phút sau khi đã dọn vào**. Khối này cho họ biết trước.
 *
 * `BR-SEARCH-001`: web **bắt buộc** hiện chữ "khoảng" và câu giải thích phương
 * pháp — con số phút mà không nói là ước lượng là hứa điều hệ thống không biết.
 */
export function CommuteBlock({ roomLat, roomLng }: CommuteBlockProps) {
	const [workplace, setWorkplace] = useState<Workplace | null>(
		readSavedWorkplace,
	);
	const [editing, setEditing] = useState(false);
	const [latInput, setLatInput] = useState('');
	const [lngInput, setLngInput] = useState('');

	const hasRoomCoord = roomLat !== null && roomLng !== null;

	const { data } = useQuery({
		queryKey: ['commute', roomLat, roomLng, workplace?.lat, workplace?.lng],
		queryFn: () =>
			getCommute(roomLat!, roomLng!, workplace!.lat, workplace!.lng),
		enabled: hasRoomCoord && workplace !== null,
		retry: false,
	});

	if (!hasRoomCoord) return null;

	const save = () => {
		const lat = Number(latInput);
		const lng = Number(lngInput);
		if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

		const next = { lat, lng, label: M.savedLabel };
		window.localStorage.setItem(WORKPLACE_KEY, JSON.stringify(next));
		setWorkplace(next);
		setEditing(false);
	};

	return (
		<div className='p-4 rounded-xl border border-border bg-card text-left'>
			<div className='flex items-center justify-between gap-3 mb-2'>
				<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5'>
					<Clock className='w-3.5 h-3.5' />
					{M.title}
				</p>
				<button
					type='button'
					className='text-[11px] text-primary font-semibold'
					onClick={() => setEditing((open) => !open)}>
					{workplace ? M.change : M.setWorkplace}
				</button>
			</div>

			{editing && (
				<div className='space-y-2 mb-2'>
					<p className='text-[11px] text-muted-foreground'>
						{M.howToSet}
					</p>
					<div className='flex gap-2'>
						<input
							value={latInput}
							onChange={(event) => setLatInput(event.target.value)}
							placeholder={M.latPlaceholder}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'
						/>
						<input
							value={lngInput}
							onChange={(event) => setLngInput(event.target.value)}
							placeholder={M.lngPlaceholder}
							className='w-full h-9 rounded-lg border border-border bg-input-background px-2 text-sm'
						/>
					</div>
					<button
						type='button'
						onClick={save}
						className='h-9 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-semibold'>
						{M.save}
					</button>
				</div>
			)}

			{!workplace && !editing && (
				<p className='flex items-start gap-1.5 text-[11px] text-muted-foreground'>
					<MapPin className='w-3.5 h-3.5 shrink-0 mt-0.5' />
					<span>{M.prompt}</span>
				</p>
			)}

			{data && (
				<div className='space-y-1'>
					{/* BR-SEARCH-001: chữ "khoảng" không được bỏ */}
					<p className='text-lg font-extrabold text-primary'>
						{M.approx} {data.minutes} {M.minutes}
					</p>
					<p className='text-[11px] text-muted-foreground leading-relaxed'>
						{data.note}
					</p>
				</div>
			)}
		</div>
	);
}
