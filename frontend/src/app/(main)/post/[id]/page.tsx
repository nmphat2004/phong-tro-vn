// SCR:ROOM-05
// REQ: FR-ROOM-006 (sá»­a tin), FR-ROOM-012 (soáº¡n báº£n nhÃ¡p tá»« áº£nh â€” mÃ¡y Ä‘á» xuáº¥t,
// ngÆ°á»i tá»± cáº­p nháº­t), BR-ROOM-004 (chá»§ khÃ´ng tá»± Ä‘á»•i tráº¡ng thÃ¡i qua API sá»­a tin),
// BR-ROOM-013, BR-ROOM-014, BR-DATA-011
'use client';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getAmenities, getRoomById, updateRoom } from '@/lib/api/room.api';
import { uploadImage } from '@/lib/api/upload.api';
import { toast } from 'sonner';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/auth.store';
import dynamic from 'next/dynamic';
import api from '@/lib/axios';
import { AMENITIES_LIST, ROOM_TYPES } from '@/lib/catalog';
import { EditStepPreview } from './_components/edit-step-preview';
import { EditStepBasics } from './_components/edit-step-basics';
import { EditStepImages } from './_components/edit-step-images';
import { EditTipsPanel } from './_components/edit-tips-panel';
import { DraftFromImagesPanel } from '../_components/draft-from-images-panel';
import { StepIndicator } from '../_components/step-indicator';
import {
	roomSchema,
	toMoneyString,
	filledDraftFields,
	type RoomFormData,
} from '../_components/room-form-schema';
import { StepDescription } from '../_components/step-description';
import { EDIT_STEPS, type EditUploadedImage } from './_components/edit-form-types';

const PostMapPreview = dynamic(
	() => import('@/components/room/post-map-preview'),
	{
		ssr: false,
		loading: () => (
			<div className='h-[300px] w-full bg-secondary animate-pulse rounded-xl' />
		),
	}
);

const EditRoomPage = () => {
	const params = useParams();
	const roomId = params.id as string;
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user, isLoading: authLoading } = useAuthStore();
	const [currentStep, setCurrentStep] = useState(1);
	const [isUpdating, setIsUpdating] = useState(false);
	const [uploadedImages, setUploadedImages] = useState<EditUploadedImage[]>([]);
	const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
	const [, setIsGeocoding] = useState(false);

	const { data: room, isLoading: isLoadingRoom } = useQuery({
		queryKey: ['room', roomId],
		queryFn: () => getRoomById(roomId),
	});

	const {
		register,
		handleSubmit,
		watch,
		formState: { errors },
		setValue,
		reset,
		trigger,
	} = useForm<RoomFormData>({
		resolver: zodResolver(roomSchema) as Resolver<RoomFormData>,
		mode: 'onBlur',
	});

	useEffect(() => {
		if (room) {
			reset({
				title: room.title,
				roomType: room.type,
				address: room.address,
				price: Number(room.price),
				area: room.area || 0,
				floor: room.floor || 0,
				description: room.description || '',
				amenities: room.amenities?.map((a: any) => a.amenity.name) || [],
				rules: room.rule || '',
				electricityCost: Number(room.electricityCost) || 0,
				waterCost: Number(room.waterCost) || 0,
				waterChargeType: room.waterChargeType ?? 'PER_M3',
				deposit: Number(room.deposit) || 0,
				minStay: room.minStay || '',
			});
			if (room.images) {
				setUploadedImages(
					room.images.map((img: any) => ({
						id: img.id,
						preview: img.url,
						hash: img.hash,
						isNew: false,
					}))
				);
			}
			if (room.lat !== undefined && room.lng !== undefined) {
				setCoords({ lat: Number(room.lat), lng: Number(room.lng) });
			}
		}
	}, [room, reset]);

	const formData = watch();

	const handleGeocode = async (address: string) => {
		if (!address || address.length < 5) return;
		try {
			setIsGeocoding(true);
			const res = await api.get('/analytics/geocode', { params: { address } });
			if (res.data) {
				setCoords(res.data);
				toast.success(
					'ÄÃ£ xÃ¡c Ä‘á»‹nh vá»‹ trÃ­! Báº¡n cÃ³ thá»ƒ kÃ©o ghim Ä‘á»ƒ chá»‰nh sá»­a chÃ­nh xÃ¡c hÆ¡n.'
				);
			} else {
				toast.error(
					'KhÃ´ng tÃ¬m tháº¥y vá»‹ trÃ­ chÃ­nh xÃ¡c. Vui lÃ²ng nháº­p Ä‘á»‹a chá»‰ chi tiáº¿t hÆ¡n.'
				);
			}
		} catch (err) {
			console.error('Geocoding error:', err);
			toast.error('Lá»—i khi Ä‘á»‹nh vá»‹. Vui lÃ²ng thá»­ láº¡i.');
		} finally {
			setIsGeocoding(false);
		}
	};

	useLayoutEffect(() => {
		if (!authLoading && user?.role !== 'LANDLORD') {
			toast.error('Báº¡n cáº§n cÃ³ tÃ i khoáº£n Chá»§ trá» Ä‘á»ƒ truy cáº­p trang nÃ y!');
			router.push('/');
		}
	}, [user, authLoading, router]);

	const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (files) {
			const newImages: EditUploadedImage[] = Array.from(files).map(
				(file, index) => ({
					id: `new-${Date.now()}-${index}`,
					file,
					preview: URL.createObjectURL(file),
					isNew: true,
				})
			);
			setUploadedImages([...uploadedImages, ...newImages]);
		}
	};

	const removeImage = (index: number) => {
		setUploadedImages(uploadedImages.filter((_, i) => i !== index));
	};

	const { data: amenitiesData = [] } = useQuery({
		queryKey: ['amenities'],
		queryFn: getAmenities,
	});

	const onSubmit = async (data: RoomFormData) => {
		try {
			setIsUpdating(true);

			if (uploadedImages.length < 1) {
				toast.error('Vui lÃ²ng táº£i lÃªn Ã­t nháº¥t 1 hÃ¬nh áº£nh');
				setCurrentStep(3);
				return;
			}

			const imageUrls: string[] = [];
			const imageHashes: string[] = [];
			for (const image of uploadedImages) {
				if (image.isNew && image.file) {
					const result = await uploadImage(image.file);
					imageUrls.push(result.url);
					imageHashes.push(result.hash);
				} else {
					imageUrls.push(image.preview);
					imageHashes.push(image.hash || '');
				}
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

			await updateRoom(roomId, roomData);
			await queryClient.invalidateQueries({ queryKey: ['dashboard-my-rooms'] });
			await queryClient.invalidateQueries({ queryKey: ['room', roomId] });
			toast.success('Tin Ä‘Äƒng Ä‘Ã£ Ä‘Æ°á»£c cáº­p nháº­t thÃ nh cÃ´ng!');
			router.push('/dashboard');
		} catch (err: any) {
			const errorMessage =
				err.response?.data?.message || err.message || 'CÃ³ lá»—i xáº£y ra';
			toast.error(errorMessage);
		} finally {
			setIsUpdating(false);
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
				toast.error('Vui lÃ²ng Ä‘iá»n Ä‘áº§y Ä‘á»§ thÃ´ng tin báº¯t buá»™c');
				return;
			}
			setCurrentStep(currentStep + 1);
		} else if (currentStep === 2) {
			const valid = await trigger(['description']);
			if (!valid) {
				toast.error('MÃ´ táº£ pháº£i tá»« 10 kÃ½ tá»± trá»Ÿ lÃªn');
				return;
			}
			setCurrentStep(currentStep + 1);
		} else if (currentStep === 3) {
			if (uploadedImages.length < 1) {
				toast.error('Vui lÃ²ng táº£i lÃªn Ã­t nháº¥t 1 hÃ¬nh áº£nh');
				return;
			}
			setCurrentStep(currentStep + 1);
		}
	};

	if (authLoading || isLoadingRoom) {
		return (
			<div className='min-h-screen flex items-center justify-center bg-background'>
				<div className='flex flex-col items-center gap-4'>
					<Loader2 className='w-12 h-12 border-primary animate-spin' />
					<p className='text-muted-foreground animate-pulse'>
						Äang táº£i thÃ´ng tin phÃ²ng...
					</p>
				</div>
			</div>
		);
	}

	if (!user || user.role !== 'LANDLORD' || (room && room.ownerId !== user?.id)) {
		if (room && room.ownerId !== user?.id) {
			return (
				<div className='min-h-screen flex items-center justify-center'>
					<p>Báº¡n khÃ´ng cÃ³ quyá»n chá»‰nh sá»­a tin Ä‘Äƒng nÃ y.</p>
				</div>
			);
		}
		return null;
	}

	return (
		<div className='bg-background min-h-screen py-8'>
			<div className='max-w-5xl mx-auto px-4'>
				<StepIndicator steps={EDIT_STEPS} currentStep={currentStep} />

				<form onSubmit={handleSubmit(onSubmit)}>
					<div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
						<div className='lg:col-span-2 bg-card border border-border rounded-xl p-6'>
							{currentStep === 1 && (
								<EditStepBasics
									register={register}
									errors={errors}
									setValue={setValue}
									formData={formData}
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
									{/* FR-ROOM-012: mÃ¡y Ä‘á» xuáº¥t báº£n nhÃ¡p, chá»§ tá»± sá»­a vÃ  cáº­p nháº­t */}
									<DraftFromImagesPanel
										images={uploadedImages.map((image) => ({
											id: image.id,
											preview: image.preview,
											file: image.file,
										}))}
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
									<EditStepImages
										images={uploadedImages}
										onUpload={handleImageUpload}
										onRemove={removeImage}
									/>
								</div>
							)}

							{currentStep === 4 && (
								<EditStepPreview
									formData={formData}
									roomTypes={ROOM_TYPES}
									amenitiesList={AMENITIES_LIST}
									coords={coords}
									onCoordsChange={setCoords}
									MapPreview={PostMapPreview}
								/>
							)}

							<div className='flex items-center justify-between mt-8 pt-6 border-t border-border'>
								{currentStep > 1 ? (
									<Button
										type='button'
										variant='secondary'
										onClick={() => setCurrentStep(currentStep - 1)}>
										Quay láº¡i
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
										Tiáº¿p tá»¥c
									</Button>
								) : (
									<Button
										key='submit-btn'
										type='submit'
										disabled={isUpdating}
										className='bg-accent hover:bg-accent/90'>
										{isUpdating ? 'Äang cáº­p nháº­t...' : 'Cáº­p nháº­t tin'}
									</Button>
								)}
							</div>
						</div>

						<div className='lg:col-span-1'>
							<EditTipsPanel />
						</div>
					</div>
				</form>
			</div>
		</div>
	);
};

export default EditRoomPage;
