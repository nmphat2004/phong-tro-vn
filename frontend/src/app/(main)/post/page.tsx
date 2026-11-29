// SCR:ROOM-04
// REQ: FR-ROOM-001 (đăng tin), FR-ROOM-011 (hạn mức tin theo mức xác minh),
// FR-ROOM-012 (soạn bản nháp từ ảnh — máy đề xuất, người tự đăng),
// BR-ROOM-013, BR-ROOM-014, BR-DATA-011, ADR-012
'use client';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useId, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createRoom, getAmenities } from '@/lib/api/room.api';
import { uploadImage } from '@/lib/api/upload.api';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import dynamic from 'next/dynamic';
import api from '@/lib/axios';
import { CAPABILITIES, can } from '@/lib/auth/capabilities';
import {
	roomSchema,
	toMoneyString,
	filledDraftFields,
	type RoomFormData,
	type UploadedImage,
} from './_components/room-form-schema';
import { StepImages } from './_components/step-images';
import { StepPreview } from './_components/step-preview';
import { StepBasics } from './_components/step-basics';
import { StepDescription } from './_components/step-description';
import { StepIndicator, type PostStep } from './_components/step-indicator';
import { PostTipsPanel } from './_components/post-tips-panel';
import { PostQuotaBanner } from './_components/post-quota-banner';
import { DraftFromImagesPanel } from './_components/draft-from-images-panel';
import { ROOM_TYPES, AMENITIES_LIST } from '@/lib/catalog/room-form';

const PostMapPreview = dynamic(
	() => import('@/components/room/post-map-preview'),
	{
		ssr: false,
		loading: () => (
			<div className='h-[300px] w-full bg-secondary animate-pulse rounded-xl' />
		),
	}
);

const STEPS: PostStep[] = [
	{ number: 1, title: 'Thông tin cơ bản' },
	{ number: 2, title: 'Mô tả & Tiện nghi' },
	{ number: 3, title: 'Hình ảnh' },
	{ number: 4, title: 'Xem trước & Đăng' },
];

const PostRoomPage = () => {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user, isLoading: authLoading } = useAuthStore();
	const [currentStep, setCurrentStep] = useState(1);
	const [isLoading, setIsLoading] = useState(false);
	const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
	const dndId = useId();

	const { data: amenitiesData = [] } = useQuery({
		queryKey: ['amenities'],
		queryFn: getAmenities,
	});

	const [priceEstimate, setPriceEstimate] = useState<any>(null);
	const [isPriceLoading, setIsPriceLoading] = useState(false);
	const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
		null
	);
	const [, setIsGeocoding] = useState(false);

	const handleGeocode = async (address: string) => {
		if (!address || address.length < 5) return;
		try {
			setIsGeocoding(true);
			const res = await api.get('/analytics/geocode', { params: { address } });
			if (res.data) {
				setCoords(res.data);
				toast.success(
					'Đã xác định vị trí! Bạn có thể kéo ghim để chỉnh sửa chính xác hơn.'
				);
			} else {
				toast.error(
					'Không tìm thấy vị trí chính xác. Vui lòng nhập địa chỉ chi tiết hơn.'
				);
			}
		} catch (err) {
			console.error('Geocoding error:', err);
			toast.error('Lỗi khi định vị. Vui lòng thử lại.');
		} finally {
			setIsGeocoding(false);
		}
	};

	useLayoutEffect(() => {
		if (!authLoading && !can(user, CAPABILITIES.ROOM_CREATE)) {
			toast.error('Bạn cần có tài khoản Chủ trọ để truy cập trang này!');
			router.push('/');
		}
	}, [user, authLoading, router]);

	const {
		register,
		handleSubmit,
		watch,
		formState: { errors },
		setValue,
		trigger,
	} = useForm<RoomFormData>({
		resolver: zodResolver(roomSchema) as Resolver<RoomFormData>,
		mode: 'onBlur',
	});

	const formData = watch();

	// Dự báo giá phòng dựa trên toàn bộ thông tin đã nhập
	const fetchPriceEstimate = async () => {
		const price = formData.price;
		const area = formData.area;
		const address = formData.address;
		if (!price || !area || !address || address.length < 5) {
			setPriceEstimate(null);
			return;
		}
		try {
			setIsPriceLoading(true);
			const res = await api.get('/analytics/price-estimate', {
				params: {
					area,
					amenityCount: formData.amenities?.length || 0,
					floor: formData.floor || 1,
					address,
					currentPrice: price,
					type: formData.roomType,
					amenities: formData.amenities?.join(', ') || '',
					description: formData.description || '',
					electricityCost: formData.electricityCost || 0,
					waterCost: formData.waterCost || 0,
					deposit: formData.deposit || 0,
				},
			});
			setPriceEstimate(res.data);
		} catch {
			setPriceEstimate(null);
		} finally {
			setIsPriceLoading(false);
		}
	};

	// Gọi khi chuyển sang Step 4 (Xem trước) – lúc này đã có đủ thông tin
	useEffect(() => {
		if (currentStep === 4) {
			fetchPriceEstimate();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [currentStep]);

	const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (files) {
			const newImages = Array.from(files).map((file) => ({
				id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
				file,
				preview: URL.createObjectURL(file),
			}));
			setUploadedImages((prev) => [...prev, ...newImages]);
		}
	};

	const removeImage = (index: number) => {
		setUploadedImages((prev) => prev.filter((_, i) => i !== index));
	};

	const onSubmit = async (data: RoomFormData) => {
		try {
			setIsLoading(true);

			if (uploadedImages.length < 1) {
				toast.error('Vui lòng tải lên ít nhất 1 hình ảnh');
				setCurrentStep(3);
				return;
			}

			const imageUrls: string[] = [];
			const imageHashes: string[] = [];
			// BR-FRAUD-011: băm nội dung gốc — thiếu nó thì luật chống trùng ảnh không chạy
			const imageContentHashes: string[] = [];
			// FR-UPLOAD-007, BR-FRAUD-010: cờ thiếu EXIF cho điểm gian lận
			const imageExifMissing: boolean[] = [];
			for (const image of uploadedImages) {
				const result = await uploadImage(image.file);
				imageUrls.push(result.url);
				imageHashes.push(result.hash);
				imageContentHashes.push(result.contentHash);
				imageExifMissing.push(result.exifMissing);
			}

			// Map selection values to IDs
			const selectedAmenityIds = (data.amenities || [])
				.map((name) => amenitiesData.find((a: any) => a.name === name)?.id)
				.filter(Boolean) as string[];

			const roomData = {
				title: data.title,
				type: data.roomType,
				price: toMoneyString(data.price),
				electricityCost: toMoneyString(data.electricityCost),
				waterCost: toMoneyString(data.waterCost),
				waterChargeType: data.waterChargeType,
				deposit: toMoneyString(data.deposit),
				minStay: data.minStay || '',
				description: data.description,
				address: data.address,
				rule: data.rules,
				area: data.area,
				floor: data.floor || 0,
				lat: coords?.lat,
				lng: coords?.lng,
				imageUrls,
				imageHashes,
				imageContentHashes,
				imageExifMissing,
				primaryImageUrl: imageUrls[0],
				amenityIds: selectedAmenityIds,
			};

			await createRoom(roomData);
			// Invalidate rooms cache to show the new room
			await queryClient.invalidateQueries({ queryKey: ['rooms'] });
			toast.success('Tin đăng đã được tạo thành công!');
			router.push('/rooms');
		} catch (err: any) {
			const errorMessage =
				err.response?.data?.message || err.message || 'Có lỗi xảy ra';
			toast.error(errorMessage);
		} finally {
			setIsLoading(false);
		}
	};

	const handleNextStep = async () => {
		if (currentStep === 1) {
			const valid = await trigger([
				'title',
				'roomType',
				'address',
				'price',
				'area',
			]);
			if (!valid) {
				toast.error('Vui lòng điền đầy đủ thông tin bắt buộc');
				return;
			}
			setCurrentStep(currentStep + 1);
		} else if (currentStep === 2) {
			const valid = await trigger(['description']);
			if (!valid) {
				toast.error('Mô tả phải từ 10 ký tự trở lên');
				return;
			}
			setCurrentStep(currentStep + 1);
		} else if (currentStep === 3) {
			if (uploadedImages.length < 1) {
				toast.error('Vui lòng tải lên ít nhất 1 hình ảnh');
				return;
			}
			setCurrentStep(currentStep + 1);
		}
	};

	if (authLoading) {
		return (
			<div className='min-h-screen flex items-center justify-center bg-background'>
				<div className='flex flex-col items-center gap-4'>
					<div className='w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin'></div>
					<p className='text-muted-foreground animate-pulse'>
						Đang xác thực quyền truy cập...
					</p>
				</div>
			</div>
		);
	}

	if (!user || !can(user, CAPABILITIES.ROOM_CREATE)) {
		return null;
	}

	return (
		<div className='bg-background min-h-screen py-8'>
			<div className='max-w-5xl mx-auto px-4'>
				<StepIndicator steps={STEPS} currentStep={currentStep} />

				{/* REQ: FR-ROOM-011 (báo hạn mức TRƯỚC khi điền form) */}
				<PostQuotaBanner />

				<form onSubmit={handleSubmit(onSubmit)}>
					<div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
						<div className='lg:col-span-2 bg-card border border-border rounded-xl p-6'>
							{currentStep === 1 && (
								<StepBasics
									register={register}
									errors={errors}
									setValue={setValue}
									formData={formData}
									roomTypes={ROOM_TYPES}
									coords={coords}
									onCoordsChange={setCoords}
									onGeocode={handleGeocode}
									MapPreview={PostMapPreview}
								/>
							)}
							{currentStep === 2 && (
								<StepDescription
									register={register}
									errors={errors}
									setValue={setValue}
									formData={formData}
									amenitiesList={AMENITIES_LIST}
								/>
							)}

							{currentStep === 3 && (
								<div className='space-y-6'>
									{/* FR-ROOM-012: soạn bản nháp từ ảnh — máy đề xuất, người duyệt */}
									<DraftFromImagesPanel
										images={uploadedImages}
										amenitiesList={AMENITIES_LIST}
										filledFields={filledDraftFields(formData)}
										onApply={(patch) => {
											for (const [key, value] of Object.entries(patch)) {
												setValue(key as keyof RoomFormData, value as never, {
													shouldValidate: true,
												});
											}
										}}
									/>
									<StepImages
										dndId={dndId}
										images={uploadedImages}
										onUpload={handleImageUpload}
										onRemove={removeImage}
										onReorder={setUploadedImages}
									/>
								</div>
							)}

							{currentStep === 4 && (
								<StepPreview
									formData={formData}
									roomTypes={ROOM_TYPES}
									amenitiesList={AMENITIES_LIST}
									coords={coords}
									onCoordsChange={setCoords}
									priceEstimate={priceEstimate}
									isPriceLoading={isPriceLoading}
									onRefetchPrice={fetchPriceEstimate}
									MapPreview={PostMapPreview}
								/>
							)}

							<div className='flex items-center justify-between mt-8 pt-6 border-t border-border'>
								{currentStep > 1 ? (
									<Button
										type='button'
										variant='secondary'
										className='border-border dark:border-primary'
										onClick={() => setCurrentStep(currentStep - 1)}>
										Quay lại
									</Button>
								) : (
									<div />
								)}

								{currentStep < 4 ? (
									<Button
										key='next-btn'
										type='button'
										variant='default'
										onClick={handleNextStep}>
										Tiếp tục
									</Button>
								) : (
									<Button
										key='submit-btn'
										type='submit'
										disabled={isLoading}
										className='bg-accent hover:bg-accent/90'>
										{isLoading ? 'Đang đăng...' : 'Đăng tin'}
									</Button>
								)}
							</div>
						</div>

						<div className='lg:col-span-1'>
							<PostTipsPanel currentStep={currentStep} />
						</div>
					</div>
				</form>
			</div>
		</div>
	);
};

export default PostRoomPage;
