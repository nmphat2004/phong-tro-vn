// Khối hỏi đáp dưới đánh giá (FR-REVIEW-011)
// REQ: BR-REVIEW-013 (câu hỏi/đáp qua kiểm duyệt — chỉ hiện sau khi duyệt),
//      BR-REVIEW-012 (không số điện thoại/giá trong nội dung công khai — backend chặn).
'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { HelpCircle, Loader2, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDateTime } from '@/lib/time-format';
import {
	answerReviewQuestion,
	askReviewQuestion,
	getReviewQuestions,
} from '@/lib/api/review.api';
import { useAuthStore } from '@/stores/auth.store';
import { REVIEW_QA_MESSAGES as M } from '@/lib/messages/review-qa';

interface ReviewQaBlockProps {
	reviewId: string;
	/** Người xem có phải người viết đánh giá hoặc chủ phòng (được trả lời). */
	canAnswer: boolean;
}

/**
 * REQ: `FR-REVIEW-011`. Người đọc đánh giá còn thắc mắc nhưng không có chỗ hỏi;
 * hỏi trong chat thì **chỉ một người biết**.
 *
 * `BR-REVIEW-013`: chỉ hiện câu hỏi/đáp **đã duyệt** — backend lọc, web không
 * tự lọc lại (một nguồn luật).
 */
export function ReviewQaBlock({ reviewId, canAnswer }: ReviewQaBlockProps) {
	const { user } = useAuthStore();
	const [question, setQuestion] = useState('');
	const [answeringId, setAnsweringId] = useState<string | null>(null);
	const [answerText, setAnswerText] = useState('');
	const queryClient = useQueryClient();

	const { data: questions = [] } = useQuery({
		queryKey: ['review-questions', reviewId],
		queryFn: () => getReviewQuestions(reviewId),
		retry: false,
	});

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: ['review-questions', reviewId] });

	const askMutation = useMutation({
		mutationFn: () => askReviewQuestion(reviewId, question),
		onSuccess: () => {
			invalidate();
			toast.success(M.sent);
			setQuestion('');
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.sentFailed;
			toast.error(message);
		},
	});

	const answerMutation = useMutation({
		mutationFn: (input: { questionId: string; content: string }) =>
			answerReviewQuestion(input.questionId, input.content),
		onSuccess: () => {
			invalidate();
			toast.success(M.answerSent);
			setAnsweringId(null);
			setAnswerText('');
		},
		onError: (error: unknown) => {
			const message =
				(error as { response?: { data?: { message?: string } } })?.response
					?.data?.message ?? M.answerFailed;
			toast.error(message);
		},
	});

	return (
		<div className='p-4 rounded-xl border border-border bg-card text-left'>
			<p className='text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-2'>
				<HelpCircle className='w-3.5 h-3.5' />
				{M.title}
			</p>

			{questions.length === 0 ? (
				<p className='text-sm text-muted-foreground'>{M.empty}</p>
			) : (
				<ul className='space-y-3'>
					{questions.map((item) => (
						<li key={item.id} className='space-y-1.5'>
							<div className='flex items-start gap-2'>
								<MessageSquare className='w-3.5 h-3.5 shrink-0 mt-1 text-muted-foreground' />
								<div className='min-w-0'>
									<p className='text-sm'>{item.content}</p>
									<p className='text-[11px] text-muted-foreground'>
										{item.author.fullName} · {formatDateTime(item.createdAt)}
									</p>
								</div>
							</div>

							{item.answers.length > 0 && (
								<ul className='ml-6 space-y-1.5 border-l border-border/50 pl-3'>
									{item.answers.map((answer) => (
										<li key={answer.id}>
											<p className='text-sm text-foreground/80'>
												{answer.content}
											</p>
											<p className='text-[11px] text-muted-foreground'>
												{answer.author.fullName} ·{' '}
												{formatDateTime(answer.createdAt)}
											</p>
										</li>
									))}
								</ul>
							)}

							{/* Chỉ người viết đánh giá hoặc chủ phòng trả lời được */}
							{canAnswer && answeringId !== item.id && (
								<button
									type='button'
									onClick={() => setAnsweringId(item.id)}
									className='ml-6 text-[11px] font-semibold text-primary'>
									{M.answer}
								</button>
							)}

							{answeringId === item.id && (
								<div className='ml-6 flex gap-2'>
									<Input
										value={answerText}
										onChange={(event) => setAnswerText(event.target.value)}
										placeholder={M.answerPlaceholder}
									/>
									<Button
										size='sm'
										disabled={!answerText.trim() || answerMutation.isPending}
										onClick={() =>
											answerMutation.mutate({
												questionId: item.id,
												content: answerText,
											})
										}>
										{answerMutation.isPending ? (
											<Loader2 className='w-3.5 h-3.5 animate-spin' />
										) : (
											M.answer
										)}
									</Button>
								</div>
							)}
						</li>
					))}
				</ul>
			)}

			{/* Đặt câu hỏi mới */}
			{user ? (
				<div className='mt-3 pt-3 border-t border-border/50'>
					<div className='flex gap-2'>
						<Input
							value={question}
							onChange={(event) => setQuestion(event.target.value)}
							placeholder={M.askPlaceholder}
						/>
						<Button
							size='sm'
							disabled={!question.trim() || askMutation.isPending}
							onClick={() => askMutation.mutate()}>
							{askMutation.isPending ? (
								<Loader2 className='w-3.5 h-3.5 animate-spin' />
							) : (
								M.ask
							)}
						</Button>
					</div>
					{/* BR-REVIEW-012 + BR-REVIEW-013: nói trước để người dùng không
					    gõ số điện thoại rồi bị từ chối */}
					<p className='text-[11px] text-muted-foreground mt-1.5'>
						{M.contactWarning} {M.pendingNote}
					</p>
				</div>
			) : (
				<p className='text-[11px] text-muted-foreground mt-2'>
					{M.loginToAsk}
				</p>
			)}
		</div>
	);
}
