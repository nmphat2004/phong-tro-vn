import type { NextConfig } from 'next';

// next.config.ts
const nextConfig: NextConfig = {
	images: {
		remotePatterns: [
			{ protocol: 'https', hostname: 'images.unsplash.com' },
			{ protocol: 'https', hostname: 'res.cloudinary.com' }, // Thêm Cloudinary ở đây
		],
	},
	// Gói dùng chung nằm ngoài `frontend/` (`ENG-008`, `ADR-006`). `frontend/.npmrc`
	// đặt `install-links=true` để npm **chép** gói vào `node_modules` thay vì tạo
	// junction — Turbopack của Next 16 không đi theo junction trên Windows.
	// `transpilePackages` để Next biên dịch gói cùng ứng dụng.
	transpilePackages: ['@phongtro/shared-types'],
};

export default nextConfig;
