// SCR-COMMON-02 — ngăn kéo menu trên điện thoại của header
'use client';
import Link from 'next/link';
import {
	Bookmark,
	Home,
	LayoutDashboard,
	LogOut,
	PlusCircle,
	Search,
	Upload as UploadIcon,
	User,
	X,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { CAPABILITIES, can } from '@/lib/auth/capabilities';
import type { User as AuthUser } from '@/types';
import { HEADER_MESSAGES } from '@/lib/messages/header';
import { ROLE_LABELS } from '@phongtro/shared-types';

const ROLE_COLOR: Record<string, string> = {
	ADMIN: 'bg-purple-100 text-purple-700',
	LANDLORD: 'bg-blue-100 text-blue-700',
	RENTER: 'bg-green-100 text-green-700',
};

interface MobileMenuDrawerProps {
	user: AuthUser | null;
	searchKeyword: string;
	onSearchKeywordChange: (value: string) => void;
	onSearchSubmit: (event: React.FormEvent) => void;
	onClose: () => void;
	onLogout: () => void;
}

/** Một link điều hướng trong ngăn kéo; bấm là đóng ngăn kéo. */
function DrawerLink({
	href,
	icon,
	label,
	onClose,
}: {
	href: string;
	icon: React.ReactNode;
	label: string;
	onClose: () => void;
}) {
	return (
		<Link
			href={href}
			className='flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-secondary text-sm font-medium transition-colors'
			onClick={onClose}>
			{icon}
			{label}
		</Link>
	);
}

/**
 * REQ: `ADR-011` (quyền hiển thị mục "Đăng tin mới" hỏi bằng `can()`, không so
 * tên vai trò)
 */
export function MobileMenuDrawer({
	user,
	searchKeyword,
	onSearchKeywordChange,
	onSearchSubmit,
	onClose,
	onLogout,
}: MobileMenuDrawerProps) {
	return (
		<div className='fixed inset-0 z-50 md:hidden'>
			<div
				className='fixed inset-0 bg-black/55 backdrop-blur-xs transition-opacity duration-300'
				onClick={onClose}
			/>
			<div className='fixed inset-y-0 right-0 w-full max-w-[280px] bg-background border-l border-border p-5 shadow-2xl flex flex-col justify-between z-50 animate-in slide-in-from-right duration-350 ease-out'>
				<div>
					{/* Header */}
					<div className='flex items-center justify-between pb-4 border-b border-border'>
						<Link href='/' className='flex items-center gap-2' onClick={onClose}>
							<div className='w-7 h-7 bg-linear-to-br from-primary to-blue-600 rounded-lg flex items-center justify-center shadow-md'>
								<Home className='w-3.5 h-3.5 text-white' />
							</div>
							<span className='text-lg font-bold bg-linear-to-r from-primary to-blue-600 bg-clip-text text-transparent'>
								Phòng trọ VN
							</span>
						</Link>
						<Button
							variant='ghost'
							size='icon'
							onClick={onClose}
							className='rounded-xl h-8 w-8'>
							<X className='w-4 h-4' />
						</Button>
					</div>

					{/* Search */}
					<div className='pt-4'>
						<form
							onSubmit={(event) => {
								onSearchSubmit(event);
								onClose();
							}}
							className='relative w-full'>
							<Search className='absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground' />
							<input
								type='text'
								value={searchKeyword}
								onChange={(event) => onSearchKeywordChange(event.target.value)}
								placeholder={HEADER_MESSAGES.searchPlaceholder}
								className='w-full pl-10 pr-4 py-2 rounded-xl border border-border bg-secondary/50 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all'
							/>
						</form>
					</div>

					{/* Navigation */}
					<div className='flex flex-col gap-1 py-4'>
						<DrawerLink
							href='/rooms'
							icon={<Search className='w-4 h-4 text-muted-foreground' />}
							label={HEADER_MESSAGES.drawerFindRooms}
							onClose={onClose}
						/>

						{user ? (
							<>
								<DrawerLink
									href='/profile'
									icon={<User className='w-4 h-4 text-muted-foreground' />}
									label={HEADER_MESSAGES.drawerProfile}
									onClose={onClose}
								/>
								<DrawerLink
									href='/profile?tab=saved'
									icon={<Bookmark className='w-4 h-4 text-muted-foreground' />}
									label={HEADER_MESSAGES.drawerSaved}
									onClose={onClose}
								/>

								{can(user, CAPABILITIES.ROOM_CREATE) && (
									<>
										<div className='h-px bg-border my-2' />
										<DrawerLink
											href='/dashboard'
											icon={
												<LayoutDashboard className='w-4 h-4 text-muted-foreground' />
											}
											label={HEADER_MESSAGES.drawerDashboard}
											onClose={onClose}
										/>
										<DrawerLink
											href='/post'
											icon={
												<UploadIcon className='w-4 h-4 text-muted-foreground' />
											}
											label={HEADER_MESSAGES.drawerPost}
											onClose={onClose}
										/>
									</>
								)}
							</>
						) : (
							<>
								<DrawerLink
									href='/login'
									icon={<User className='w-4 h-4 text-muted-foreground' />}
									label={HEADER_MESSAGES.drawerLogin}
									onClose={onClose}
								/>
								<DrawerLink
									href='/register'
									icon={<PlusCircle className='w-4 h-4 text-muted-foreground' />}
									label={HEADER_MESSAGES.drawerRegister}
									onClose={onClose}
								/>
							</>
						)}
					</div>
				</div>

				{/* Footer */}
				<div className='pt-4 border-t border-border'>
					{user ? (
						<div className='flex flex-col gap-3'>
							<div className='flex items-center gap-3 px-2'>
								<Avatar className='w-10 h-10 ring-2 ring-primary/20'>
									<AvatarImage src={user.avatarUrl} />
									<AvatarFallback className='bg-linear-to-br from-primary to-indigo-600 text-white font-bold'>
										{user.fullName?.charAt(0).toUpperCase()}
									</AvatarFallback>
								</Avatar>
								<div className='flex-1 min-w-0'>
									<p className='font-semibold text-xs text-foreground truncate'>
										{user.fullName}
									</p>
									<span
										className={`inline-flex items-center gap-0.5 mt-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wide ${
											ROLE_COLOR[user.role] ?? 'bg-gray-100 text-gray-600'
										}`}>
										{ROLE_LABELS[user.role] ?? user.role}
									</span>
								</div>
							</div>
							<Button
								variant='destructive'
								onClick={() => {
									onLogout();
									onClose();
								}}
								className='w-full rounded-xl gap-2 text-xs h-9'>
								<LogOut className='w-3.5 h-3.5' />
								{HEADER_MESSAGES.drawerLogout}
							</Button>
						</div>
					) : (
						<div className='flex flex-col gap-2'>
							<Link href='/login' onClick={onClose}>
								<Button variant='outline' className='w-full rounded-xl text-xs h-9'>
									{HEADER_MESSAGES.drawerLogin}
								</Button>
							</Link>
							<Link href='/register' onClick={onClose}>
								<Button className='w-full rounded-xl text-xs h-9 bg-primary text-white hover:bg-primary/90'>
									Đăng ký
								</Button>
							</Link>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
