// SCR-ROOM-02 — cụm bộ lọc bổ sung: lưu tìm kiếm, thời gian đi làm, gần trường
// REQ: FR-REC-008 (lưu bộ lọc), FR-SEARCH-001 (thời gian đi làm),
//      FR-SEARCH-002 + ENG-033 (chọn trường)
'use client';
import { SaveSearchBlock } from '@/components/room/save-search-block';
import { CommuteFilterBlock } from './commute-filter-block';
import { SchoolFilterBlock } from './school-filter-block';

interface RoomFilterExtrasProps {
	/** Bộ lọc hiện tại để lưu thành tìm kiếm (`FR-REC-008`). */
	filters: Record<string, unknown>;
	/** Chỉ hiện nút lưu khi đã đăng nhập. */
	canSaveSearch: boolean;
	commute: { lat: number; lng: number; maxMinutes: number } | null;
	onCommuteChange: (
		value: { lat: number; lng: number; maxMinutes: number } | null
	) => void;
	selectedSchool: { osmId: string; name: string } | null;
	onSchoolChange: (value: { osmId: string; name: string } | null) => void;
}

/**
 * REQ: `FR-REC-008`, `FR-SEARCH-001`, `FR-SEARCH-002`/`ENG-033`.
 *
 * Tách khỏi `page.tsx` khi file vượt trần 500 dòng (`WEB-002`): ba khối này chỉ
 * phụ thuộc props, không cần state bên trong trang.
 */
export function RoomFilterExtras({
	filters,
	canSaveSearch,
	commute,
	onCommuteChange,
	selectedSchool,
	onSchoolChange,
}: RoomFilterExtrasProps) {
	return (
		<>
			{/* REQ: FR-REC-008 — lưu bộ lọc hiện tại, job đêm báo phòng mới MỘT
			    lần/ngày (BR-REC-003) */}
			<div className='mb-4'>
				<SaveSearchBlock filters={filters} enabled={canSaveSearch} />
			</div>

			{/* REQ: FR-SEARCH-001 — lọc tin trong X phút đi làm từ nơi làm */}
			<div className='mb-4'>
				<CommuteFilterBlock value={commute} onChange={onCommuteChange} />
			</div>

			{/* REQ: FR-SEARCH-002, ENG-033 — chọn trường để lọc tin gần trường */}
			<div className='mb-4'>
				<SchoolFilterBlock selected={selectedSchool} onSelect={onSchoolChange} />
			</div>
		</>
	);
}
