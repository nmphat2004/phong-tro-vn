// SCR:ANALYTICS-04 — thẻ đơn giá điện / nước của một quận
// REQ: FR-MONEY-003, BR-MONEY-011 (n≥30 mới công bố), BR-DATA-009 (số tổng hợp)
'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Droplets, Info, Loader2, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatMoney } from '@/lib/money-format';
import { formatDate } from '@/lib/time-format';
import {
	getUtilityBenchmark,
	type UtilityBenchmark,
} from '@/lib/api/room.api';
import { PRICES_MESSAGES as M } from '@/lib/messages/prices';

const POSITION_LABELS = {
	BELOW: M.positionBelow,
	WITHIN: M.positionWithin,
	ABOVE: M.positionAbove,
} as const;

const POSITION_CLASS = {
	BELOW: 'text-sky-600',
	WITHIN: 'text-emerald-600',
	ABOVE: 'text-amber-600',
} as const;

interface CardProps {
	district: string;
}

/** Đơn giá điện của quận. */
export function ElectricityPriceCard({ district }: CardProps) {
	return (
		<BenchmarkCard
			district={district}
			kind='ELECTRICITY'
			title={M.electricity}
			icon={Zap}
		/>
	);
}

/** Đơn giá nước của quận. */
export function WaterPriceCard({ district }: CardProps) {
	return (
		<BenchmarkCard district={district} kind='WATER' title={M.water} icon={Droplets} />
	);
}

interface BenchmarkCardProps extends CardProps {
	kind: 'ELECTRICITY' | 'WATER';
	title: string;
	icon: typeof Zap;
}

/**
 * Một thẻ chuẩn đơn giá, kèm ô kiểm đơn giá của người dùng (`FR-MONEY-003`).
 *
 * `BR-MONEY-011`: dưới 30 hộ thì backend trả `published: false` và **không kèm
 * số**. Web không được tự nội suy từ chỗ khác — hiện lý do thay vì đoán.
 */
function BenchmarkCard({ district, kind, title, icon: Icon }: BenchmarkCardProps) {
	const [price, setPrice] = useState('');
	const [checkedPrice, setCheckedPrice] = useState<string | undefined>();

	const { data, isLoading, isError } = useQuery({
		queryKey: ['utility-benchmark', district, kind, checkedPrice],
		queryFn: () => getUtilityBenchmark(district, kind, checkedPrice),
		retry: false,
	});

	return (
		<div className='rounded-xl border border-border bg-card p-4'>
			<div className='flex items-center gap-2 mb-3'>
				<Icon className='w-4 h-4 text-primary' />
				<h2 className='font-semibold'>{title}</h2>
			</div>

			{isLoading ? (
				<div className='flex items-center gap-2 text-sm text-muted-foreground'>
					<Loader2 className='w-4 h-4 animate-spin' />
					…
				</div>
			) : isError || !data ? (
				<p className='text-sm text-destructive'>{M.loadingFailed}</p>
			) : (
				<BenchmarkBody
					data={data}
					district={district}
					kind={kind}
					price={price}
					onPriceChange={setPrice}
					onCheck={() => setCheckedPrice(price.trim() || undefined)}
				/>
			)}
		</div>
	);
}

/** Phần thân: số liệu, hoặc lý do không công bố. */
function BenchmarkBody({
	data,
	district,
	kind,
	price,
	onPriceChange,
	onCheck,
}: {
	data: UtilityBenchmark;
	district: string;
	kind: 'ELECTRICITY' | 'WATER';
	price: string;
	onPriceChange: (value: string) => void;
	onCheck: () => void;
}) {
	// BR-MONEY-011: không công bố thì KHÔNG hiện số
	if (!data.published) {
		return (
			<div className='rounded-lg bg-secondary/40 p-3'>
				<p className='text-sm font-medium'>{M.notEnoughTitle}</p>
				<p className='mt-1 text-[11px] text-muted-foreground'>
					{data.hiddenReason ?? M.notEnoughHint}
				</p>
			</div>
		);
	}

	return (
		<div className='space-y-3'>
			<div>
				<p className='text-[11px] text-muted-foreground'>{M.median}</p>
				<p className='text-xl font-bold'>
					{data.median ? formatMoney(data.median) : '—'}
					<span className='text-xs font-normal text-muted-foreground'>
						{' '}
						/{data.unitLabel}
					</span>
				</p>
			</div>

			{data.p25 && data.p75 && (
				<div>
					<p className='text-[11px] text-muted-foreground'>{M.range}</p>
					<p className='text-sm'>
						{formatMoney(data.p25)} – {formatMoney(data.p75)}
					</p>
				</div>
			)}

			<div className='flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground'>
				<span>
					{M.samplePrefix} {data.sampleSize} {M.sampleSuffix}
				</span>
				{data.period && (
					<span>
						{M.period} {data.period}
					</span>
				)}
				{data.computedAt && (
					<span>
						{M.computedAt} {formatDate(data.computedAt)}
					</span>
				)}
			</div>

			{/* Kiểm đơn giá của chính người dùng — mục đích chính của tính năng */}
			<div className='pt-3 border-t border-border/50 space-y-2'>
				<p className='text-[11px] font-medium'>{M.checkPrice}</p>
				<div className='flex gap-2'>
					<Input
						value={price}
						onChange={(event) => onPriceChange(event.target.value)}
						placeholder={M.pricePlaceholder}
						inputMode='decimal'
						className='text-sm'
					/>
					<Button size='sm' onClick={onCheck}>
						{M.check}
					</Button>
				</div>
			</div>

			{data.position && data.explanation && (
				<div className='rounded-lg bg-secondary/40 p-2.5'>
					<p className='text-[11px] text-muted-foreground'>{M.positionTitle}</p>
					<p
						className={`text-sm font-semibold ${
							POSITION_CLASS[data.position]
						}`}>
						{POSITION_LABELS[data.position]}
					</p>
					<p className='mt-1 text-[11px] text-muted-foreground'>
						{data.explanation}
					</p>
				</div>
			)}

			{/* Ẩn nhãn "chưa đủ" nhưng giữ đường xem tin: người dùng vẫn cần bước tiếp theo */}
			<p className='text-[11px] text-muted-foreground flex items-start gap-1'>
				<Info className='w-3 h-3 mt-0.5 shrink-0' />
				<span>
					{district} · {kind === 'ELECTRICITY' ? M.electricity : M.water}
				</span>
			</p>
		</div>
	);
}
