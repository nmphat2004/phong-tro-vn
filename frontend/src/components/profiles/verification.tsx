// SCR-USER-01 — xác minh tài khoản trong /profile (ENG-039, BR-ROOM-012)
// REQ: BR-ROOM-012 (xác minh xong hạn mức tin từ 3 lên 10),
//      BR-DATA-001 (chỉ hiện email đã che, backend che sẵn)
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BadgeCheck, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
	confirmVerification,
	getVerificationStatus,
	requestVerificationCode,
} from '@/lib/api/verification.api';
import { VERIFICATION_MESSAGES as M } from '@/lib/messages/verification';

/** Độ dài mã xác minh — khớp `@Length(6, 6)` của backend. */
const CODE_LENGTH = 6;

/**
 * REQ: `ENG-039`, `BR-ROOM-012`. Backend đã có 3 endpoint xác minh nhưng **web
 * không có chỗ nào gọi**, nên mọi chủ phòng mới bị kẹt ở hạn mức 3 tin mà không
 * biết vì sao — trong khi thông điệp lỗi `409` lại bảo họ "hãy xác minh".
 */
export function VerificationPanel() {
	const queryClient = useQueryClient();
	const [code, setCode] = useState('');
	const [codeSent, setCodeSent] = useState(false);

	const { data, isLoading, isError } = useQuery({
		queryKey: ['verification-status'],
		queryFn: getVerificationStatus,
		retry: false,
	});

	const requestMutation = useMutation({
		mutationFn: requestVerificationCode,
		onSuccess: () => {
			setCodeSent(true);
			toast.success(M.codeSent);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.sendFailed;
			toast.error(message);
		},
	});

	const confirmMutation = useMutation({
		mutationFn: () => confirmVerification(code.trim()),
		onSuccess: () => {
			// Đổi trạng thái xác minh ảnh hưởng hạn mức và `/post`, nên làm mới cả hai
			queryClient.invalidateQueries({ queryKey: ['verification-status'] });
			queryClient.invalidateQueries({ queryKey: ['room-quota'] });
			toast.success(M.confirmed);
			setCode('');
			setCodeSent(false);
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.confirmFailed;
			toast.error(message);
		},
	});

	if (isLoading) {
		return (
			<div className='flex items-center gap-2 text-sm text-muted-foreground'>
				<Loader2 className='w-4 h-4 animate-spin' />
				{M.loading}
			</div>
		);
	}

	if (isError || !data) {
		return <p className='text-sm text-destructive'>{M.loadFailed}</p>;
	}

	// Đã xác minh: chỉ nói kết quả, không hiện form thừa
	if (data.isVerified) {
		return (
			<div className='space-y-3'>
				<div className='flex items-start gap-3 p-4 rounded-xl border border-emerald-200 bg-emerald-50'>
					<BadgeCheck className='w-5 h-5 text-emerald-600 shrink-0 mt-0.5' />
					<div>
						<p className='text-sm font-semibold text-emerald-800'>
							{M.verifiedTitle}
						</p>
						<p className='text-xs text-emerald-700 mt-1'>{M.verifiedHint}</p>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className='space-y-4'>
			<div className='p-4 rounded-xl border border-border bg-card'>
				<div className='flex items-start gap-3'>
					<ShieldCheck className='w-5 h-5 text-primary shrink-0 mt-0.5' />
					<div>
						<h3 className='font-semibold'>{M.title}</h3>
						<p className='text-sm text-muted-foreground mt-1'>{M.hint}</p>
						<p className='text-[11px] text-muted-foreground mt-1'>
							{M.whyHint}
						</p>
					</div>
				</div>

				<div className='flex flex-wrap items-center gap-2 mt-3 text-sm'>
					<span className='text-muted-foreground'>{M.currentLimit}:</span>
					<span className='font-bold text-primary'>
						{data.limit} {M.limitUnit}
					</span>
				</div>
			</div>

			<div className='p-4 rounded-xl border border-border bg-card space-y-3'>
				<div>
					<Label className='block mb-1 text-xs'>{M.emailLabel}</Label>
					<div className='flex items-center gap-2 text-sm'>
						<Mail className='w-4 h-4 text-muted-foreground' />
						<span>{data.email}</span>
					</div>
				</div>

				<Button
					size='sm'
					variant='outline'
					disabled={requestMutation.isPending}
					onClick={() => requestMutation.mutate()}>
					{requestMutation.isPending ? (
						<>
							<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
							{M.sending}
						</>
					) : (
						M.sendCode
					)}
				</Button>

				{codeSent && (
					<div className='pt-3 border-t border-border/50 space-y-2'>
						<div>
							<Label className='block mb-1 text-xs'>{M.codeLabel}</Label>
							<Input
								value={code}
								onChange={(event) =>
									setCode(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))
								}
								inputMode='numeric'
								placeholder='123456'
								className='w-32 tracking-widest'
							/>
						</div>
						<Button
							size='sm'
							disabled={
								code.trim().length !== CODE_LENGTH || confirmMutation.isPending
							}
							onClick={() => {
								if (code.trim().length !== CODE_LENGTH) {
									toast.error(M.needCode);
									return;
								}
								confirmMutation.mutate();
							}}>
							{confirmMutation.isPending ? (
								<>
									<Loader2 className='w-3.5 h-3.5 mr-2 animate-spin' />
									{M.confirming}
								</>
							) : (
								M.confirm
							)}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
