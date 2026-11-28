'use client';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
	useEffect,
	useLayoutEffect,
	useId,
	useState,
} from 'react';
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
	type RoomFormData,
	type UploadedImage,
} from './_components/room-form-schema';
import { StepImages } from './_components/step-images';
import { StepPreview } from './_components/step-preview';
import { StepBasics } from './_components/step-basics';

const PostMapPreview = dynamic(
	() => import('@/components/room/post-map-preview'),
	{
		ssr: false,
		loading: () => (
			<div className='h-[300px] w-full bg-secondary animate-pulse rounded-xl' />
		),
	},
);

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
		null,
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
					'Đã xác định vị trí! Bạn có thể kéo ghim để chỉnh sửa chính xác hơn.',
				);
			} else {
				toast.error(
					'Không tìm thấy vị trí chính xác. Vui lòng nhập địa chỉ chi tiết hơn.',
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
		getValues,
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

	const steps = [
		{ number: 1, title: 'Thông tin cơ bản' },
		{ number: 2, title: 'Mô tả & Tiện nghi' },
		{ number: 3, title: 'Hình ảnh' },
		{ number: 4, title: 'Xem trước & Đăng' },
	];

	const roomTypes = [
		{ value: 'room', label: 'Phòng trọ', icon: '🏠' },
		{ value: 'house', label: 'Nhà riêng', icon: '🏡' },
		{ value: 'shared', label: 'Ký túc xá', icon: '🏫' },
		{ value: 'apartment', label: 'Căn hộ chung cư', icon: '🏢' },
		{ value: 'mini', label: 'Căn hộ mini', icon: '🏘️' },
		{ value: 'service', label: 'Căn hộ dịch vụ', icon: '🏗️' },
	];

	const amenitiesList = [
		{ value: 'Điều hòa', label: 'AirVent' },
		{ value: 'Giữ xe', label: 'Car' },
		{ value: 'Thang máy', label: 'Building2' },
		{ value: 'An ninh', label: 'Shield' },
		{ value: 'Kệ bếp', label: 'ChefHat' },
		{ value: 'Máy giặt', label: 'WashingMachine' },
		{ value: 'Đầy đủ nội thất', label: 'Sofa' },
		{ value: 'Có gác', label: 'ArrowUp' },
		{ value: 'Tủ lạnh', label: 'Refrigerator' },
		{ value: 'Không chung chủ', label: 'UserX' },
		{ value: 'Giờ giấc tự do', label: 'Clock' },
	];

	const toggleAmenity = (amenity: string) => {
		const current = getValues('amenities') || [];
		if (current.includes(amenity)) {
			setValue(
				'amenities',
				current.filter((a) => a !== amenity),
			);
		} else {
			setValue('amenities', [...current, amenity]);
		}
	};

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
			for (const image of uploadedImages) {
				const result = await uploadImage(image.file);
				imageUrls.push(result.url);
				imageHashes.push(result.hash);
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
				<div className='mb-8'>
					<div className='flex items-center justify-between mb-4'>
						{steps.map((step, index) => (
							<div key={step.number} className='flex items-center flex-1 last:flex-none'>
								<div className='flex flex-col items-center shrink-0'>
									<div
										className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm ${currentStep >= step.number ? 'bg-primary text-white font-bold' : 'bg-secondary text-muted-foreground'}`}>
										{currentStep > step.number ?
											<Check className='w-5 h-5' />
										:	step.number}
									</div>
									<span className='text-xs sm:text-sm mt-2 hidden sm:block text-center font-medium max-w-[120px]'>{step.title}</span>
								</div>
								{index < steps.length - 1 && (
									<div
										className={`flex-1 h-0.5 sm:h-1 mx-2 sm:mx-4 ${currentStep > step.number ? 'bg-primary' : 'bg-secondary'}`}></div>
								)}
							</div>
						))}
					</div>
				</div>

				<form onSubmit={handleSubmit(onSubmit)}>
					<div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
						<div className='lg:col-span-2 bg-card border border-border rounded-xl p-6'>
							{currentStep === 1 && (
								<StepBasics
									register={register}
									errors={errors}
									setValue={setValue}
									formData={formData}
									roomTypes={roomTypes}
									coords={coords}
									onCoordsChange={setCoords}
									onGeocode={handleGeocode}
									MapPreview={PostMapPreview}
								/>
							)}
							{currentStep === 2 && (
								<div className='space-y-6'>
									<h2 className='text-2xl font-bold'>Mô tả và Tiện nghi</h2>

									<div>
										<Label className='block mb-3 text-lg'>
											Mô tả chi tiết *
										</Label>
										<Textarea
											className='w-full px-4 py-3 rounded-lg border border-border bg-input-background min-h-[200px]'
											placeholder='Mô tả chi tiết về phòng của bạn...'
											{...register('description')}
										/>
										<div className='flex items-center justify-between mt-2'>
											<p className='text-sm text-muted-foreground'>
												{formData.description?.length || 0} ký tự
											</p>
											{errors.description && (
												<p className='text-sm text-red-500'>
													{errors.description.message}
												</p>
											)}
										</div>
									</div>

									<div>
										<Label className='block mb-2'>Tiện nghi</Label>
										<div className='grid grid-cols-2 md:grid-cols-4 gap-3'>
											{amenitiesList.map((amenity) => (
												<Button
													type='button'
													variant='outline'
													size='lg'
													key={amenity.value}
													onClick={() => toggleAmenity(amenity.value)}
													className={`p-3 border rounded-lg transition-all ${formData.amenities?.includes(amenity.value) ? 'border-primary bg-primary/10 text-primary font-semibold dark:border-primary hover:bg-primary/20 hover:text-primary' : 'border-border hover:bg-secondary'}`}>
													{amenity.value}
												</Button>
											))}
										</div>
									</div>

									<div>
										<Label className='block mb-2'>Quy định nhà</Label>
										<Textarea
											className='w-full px-4 py-3 rounded-lg border border-border bg-input-background min-h-[120px]'
											placeholder='Ví dụ: Không nuôi thú cưng, không hút thuốc trong phòng...'
											{...register('rules')}
										/>
									</div>
								</div>
							)}

							{currentStep === 3 && (
								<StepImages
									dndId={dndId}
									images={uploadedImages}
									onUpload={handleImageUpload}
									onRemove={removeImage}
									onReorder={setUploadedImages}
								/>
							)}

							{currentStep === 4 && (
								<StepPreview
									formData={formData}
									roomTypes={roomTypes}
									amenitiesList={amenitiesList}
									coords={coords}
									onCoordsChange={setCoords}
									priceEstimate={priceEstimate}
									isPriceLoading={isPriceLoading}
									onRefetchPrice={fetchPriceEstimate}
									MapPreview={PostMapPreview}
								/>
							)}

							<div className='flex items-center justify-between mt-8 pt-6 border-t border-border'>
								{currentStep > 1 ?
									<Button
										type='button'
										variant='secondary'
										className='border-border dark:border-primary'
										onClick={() => setCurrentStep(currentStep - 1)}>
										Quay lại
									</Button>
								:	<div />}

								{currentStep < 4 ?
									<Button
										key='next-btn'
										type='button'
										variant='default'
										onClick={handleNextStep}>
										Tiếp tục
									</Button>
								:	<Button
										key='submit-btn'
										type='submit'
										disabled={isLoading}
										className='bg-accent hover:bg-accent/90'>
										{isLoading ? 'Đang đăng...' : 'Đăng tin'}
									</Button>
								}
							</div>
						</div>

						<div className='lg:col-span-1'>
							<div className='sticky top-24 bg-card border border-border rounded-xl p-6'>
								<h3 className='mb-4'>💡 Mẹo đăng tin hiệu quả</h3>
								<ul className='space-y-3 text-sm text-muted-foreground'>
									{currentStep === 1 && (
										<>
											<li>✓ Điền đầy đủ thông tin địa chỉ</li>
											<li>✓ Giá thuê phải chính xác</li>
											<li>✓ Diện tích phòng thực tế</li>
										</>
									)}
									{currentStep === 2 && (
										<>
											<li>✓ Mô tả chi tiết, rõ ràng</li>
											<li>✓ Nêu rõ tiện ích xung quanh</li>
											<li>✓ Quy định nhà rõ ràng</li>
										</>
									)}
									{currentStep === 3 && (
										<>
											<li>✓ Tối thiểu 3 ảnh chất lượng</li>
											<li>✓ Ảnh bìa nên là góc đẹp nhất</li>
											<li>✓ Chụp nhiều góc khác nhau</li>
										</>
									)}
									{currentStep === 4 && (
										<>
											<li>✓ Kiểm tra kỹ thông tin</li>
											<li>✓ Đảm bảo số điện thoại chính xác</li>
										</>
									)}
								</ul>

								<Separator className='my-4' />

								<div className='text-sm'>
									<p className='mb-2 font-semibold'>Tin đăng mẫu:</p>
									<div className='bg-secondary rounded-lg p-3'>
										<p className='text-xs text-muted-foreground'>
											&quot;Phòng trọ 25m² gần ĐH Bách Khoa, đầy đủ nội thất, an
											ninh tốt. Giá 4.5tr/tháng.&quot;
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>
				</form>
			</div>
		</div>
	);
};

export default PostRoomPage;
