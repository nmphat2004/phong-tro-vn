# 🏠 Phòng trọ VN — Transparent Room Rental & Review Platform

A full-stack web platform for searching, listing, and reviewing rental rooms in Vietnam — built with Next.js, NestJS, and AI-powered features for transparent, trustworthy rental experiences.

> **Tóm tắt:** README mô tả ý tưởng, tính năng, công nghệ và cách chạy của nền tảng cho thuê trọ Phòng trọ VN (Next.js + NestJS + Prisma).
> **Đọc khi:** Cần hiểu sản phẩm làm gì, chạy thử lần đầu, hoặc đối chiếu README với code.
> **Không cần đọc nếu:** Đã biết dự án và chỉ cần luật, kiến trúc, quy ước — đọc [docs/README.md](docs/README.md).

---

## Tài liệu

Bộ tài liệu của dự án nằm ở `docs/`, bắt đầu từ [docs/README.md](docs/README.md).
README này là **bản mô tả ý tưởng sản phẩm**, **không phải nguồn luật** — chỗ nào README lệch với code thì code đúng.
Nguồn sự thật là **code** cùng các quyết định ở [docs/architecture/decisions.md](docs/architecture/decisions.md); quy tắc nghiệp vụ có mã ở [docs/business-rules.md](docs/business-rules.md).
Agent đọc nhanh: [docs/agent-start/api.md](docs/agent-start/api.md) (backend), [docs/agent-start/web.md](docs/agent-start/web.md) (frontend).

---

## 📋 Table of Contents

- [Tài liệu](#tài-liệu)
- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Database Schema](#database-schema)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)

---

## Overview

Phòng trọ VN solves a real problem in the Vietnamese rental market: the lack of transparency and honest reviews. Unlike existing platforms (Phongtro123, Chotot) that focus only on listings, Phòng trọ VN puts verified reviews at the center — so renters can make informed decisions and landlords are incentivized to maintain quality.

### Target Users:
- 🧑‍🎓 **Students and young professionals** looking for rental rooms
- 🏘️ **Landlords** wanting to reach verified renters
- 👨‍💼 **Admins** managing platform quality and trust

---

## Features

### For Renters
- 🔍 **Advanced search** with filters (price, area, district, amenities, rating)
- 🗺️ **Map-based search** on OpenStreetMap (Leaflet map, Nominatim geocoding, Overpass for nearby amenities)
- ⭐ **Read verified reviews** across 5 categories (cleanliness, security, location, landlord, value)
- 💬 **Real-time chat** with landlords via WebSocket
- ❤️ **Save favorite rooms**
- 📝 **Write reviews** (only after verified contact with landlord)

### For Landlords
- 📢 **Create and manage room listings** with photo upload
- 📊 **Dashboard** with views, contact stats, and review scores
- 💬 **Real-time messaging inbox**
- 🔔 **In-app notifications** for new messages and reviews (stored in the database; no notification emails are sent)

### AI-Powered Features
- 🤖 **Sentiment analysis** on reviews (positive / negative / neutral)
- 🚨 **Fake listing and spam review detection**
- 💡 **Similar room recommendations** based on browsing history
- 📝 **AI-generated review summaries** per room

---

## Tech Stack

### Frontend
| Technology | Purpose |
| :--- | :--- |
| **Next.js 16 (App Router), React 19** | React framework with SSR/SSG |
| **TailwindCSS** | Utility-first styling |
| **ShadcnUI** | Component library |
| **React Query (TanStack)** | Server state management |
| **Zustand** | Client state management |
| **Socket.io-client** | Real-time chat |
| **Leaflet + OpenStreetMap** | Map display; geocoding via Nominatim (no Google Maps SDK) |

### Backend
| Technology | Purpose |
| :--- | :--- |
| **NestJS** | Node.js framework (modular architecture) |
| **PostgreSQL** | Primary relational database |
| **Prisma ORM** | Type-safe database access |
| **Redis** | Caching and session storage (planned — not in use yet) |
| **Socket.io** | WebSocket for real-time chat |
| **JWT + Refresh Token** | Authentication |
| **Passport.js** | Auth strategies |

### External Services
| Service | Purpose |
| :--- | :--- |
| **OpenStreetMap (Nominatim / Overpass)** | Geocoding (also parses pasted Google Maps links) + nearby amenities |
| **Cloudinary** | Image upload and CDN |
| **Gemini API (free tier)** | AI sentiment + recommendations |
| **Gmail SMTP (`nodemailer`)** | Password-reset code emails only |
| **VNPay / MoMo** | Payment gateway (planned) |

### DevOps
| Technology | Purpose |
| :--- | :--- |
| **Docker + Docker Compose** | Local development environment (PostgreSQL only) |
| **Railway** | Cloud deployment (planned — no config in repo yet) |
| **GitHub Actions** | CI/CD pipeline (planned — no workflow in repo yet) |

---

## System Architecture

```text
┌─────────────────────────────────────────────────┐
│               Next.js Frontend (Vercel)         │
│   Search │ Room Detail │ Chat │ Dashboard       │
└────────────────────┬────────────────────────────┘
                     │ REST API + WebSocket
┌────────────────────▼────────────────────────────┐
│              NestJS Backend (Railway)           │
│  Auth │ Room │ Review │ Chat │ AI │ Notification│
└──┬──────────┬──────────┬──────────┬─────────────┘
   │          │          │          │
PostgreSQL  Redis*   Cloudinary  Gemini API
(Prisma)   (unused)   (Images)     (AI)
```

> `*` Redis is planned only: the backend has no Redis client, sessions are JWT tokens, and `docker-compose.yml` starts PostgreSQL alone.
> Hosting labels above (Vercel / Railway) are planned targets, not current state — the repo has no deployment configuration yet.

---

## Database Schema

```text
User ──────── Room ──────── RoomImage
  │             │
  ├── Review    ├── RoomAmenity ── Amenity
  │             │
  ├── Report    ├── Review
  │             │
  ├── SavedRoom ├── Conversation ── Message
  │             │
  └── Message   └── Report
```

### Key Tables

| Table | Description |
| :--- | :--- |
| **users** | All platform users (Admin / Landlord / Renter) |
| **rooms** | Room listings with location, price, status |
| **room_images** | Multiple images per room |
| **amenities** | Master list of amenities (WiFi, AC, etc.) |
| **room_amenities** | Many-to-many: rooms ↔ amenities |
| **reviews** | Verified reviews with 5-category ratings |
| **conversations** | Chat threads between renter and landlord |
| **messages** | Individual messages in a conversation |
| **saved_rooms** | User's saved/favorited rooms |
| **reports** | User reports on listings or reviews |

---

## Getting Started

### Prerequisites
- Node.js >= 20 (`next` 16.1.6 requires `>=20.9.0` in `frontend/node_modules/next/package.json`; `@nestjs/core` 11 requires `>= 20` in `backend/node_modules/@nestjs/core/package.json`)
- PostgreSQL >= 15
- Docker (recommended)

### 1. Clone the repository
```bash
git clone https://github.com/yourusername/phong-tro-vn.git
cd phong-tro-vn
```

### 2. Start with Docker Compose (recommended)
```bash
docker compose up -d
```
This starts PostgreSQL only; the NestJS backend and the Next.js frontend are started with `npm` as shown below.

### 3. Manual Setup (Alternative)

#### Backend:
```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev
```

#### Frontend:
```bash
cd frontend
npm install
npm run dev
```

### 4. Access the App
| Service | URL |
| :--- | :--- |
| **Frontend** | [http://localhost:3000](http://localhost:3000) |
| **Backend API** | [http://localhost:8080](http://localhost:8080) |
| **API Docs (Swagger)** | [http://localhost:8080/api/docs](http://localhost:8080/api/docs) |
| **Prisma Studio** | [http://localhost:5555](http://localhost:5555) |

---

## Environment Variables

### Backend (`/backend/.env`)

Only the variables below are read by the code. Placeholder values — never commit real secrets.

```env
# App port (defaults to 8080 when unset)
PORT=8080
# Public origin of the web app, used for CORS
FRONTEND_URL=http://localhost:3000

# Database (read by Prisma)
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/phong_tro_vn

# JWT (token lifetimes are hardcoded: 15m access / 7d refresh)
JWT_SECRET=your_jwt_secret_here
JWT_REFRESH_SECRET=your_refresh_secret_here

# Google sign-in
GOOGLE_CLIENT_ID=your_google_client_id

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Gemini AI (backup key optional)
GEMINI_API_KEY=your_gemini_api_key
GEMINI_API_KEY_BACKUP=your_backup_gemini_key

# Gmail SMTP for password-reset codes
MAIL_USER=your_gmail_address@gmail.com
MAIL_PASS=your_gmail_app_password
```

### Frontend (`/frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
```

---

## Project Structure

```text
phong-tro-vn/
├── frontend/                  # Next.js application
│   ├── app/                   # App Router pages
│   │   ├── (auth)/            # Login, Register pages
│   │   ├── (main)/            # Main layout pages
│   │   │   ├── page.tsx       # Homepage
│   │   │   ├── rooms/         # Search results
│   │   │   ├── rooms/[id]/    # Room detail
│   │   │   ├── post/          # Post a listing
│   │   │   ├── dashboard/     # Landlord dashboard
│   │   │   └── messages/      # Chat inbox
│   ├── components/
│   │   ├── ui/                # ShadcnUI base components
│   │   ├── room/              # Room-specific components
│   │   ├── review/            # Review components
│   │   ├── chat/              # Chat components
│   │   └── map/               # Map components
│   ├── hooks/                 # Custom React hooks
│   ├── data/                  # Static catalog data
│   ├── lib/                   # Utilities, API client
│   ├── stores/                # Zustand stores
│   └── types/                 # TypeScript types
│
├── backend/                   # NestJS application
│   ├── src/
│   │   ├── auth/              # JWT auth, guards, strategies
│   │   ├── users/             # User management
│   │   ├── rooms/             # Room CRUD + search
│   │   ├── reviews/           # Review system
│   │   ├── chat/              # WebSocket chat gateway
│   │   ├── analytics/         # Gemini AI + geocoding/neighborhood
│   │   ├── recommendation/    # Similar-room suggestions
│   │   ├── fraud/             # Fake-listing / spam detection
│   │   ├── admin/             # Admin endpoints
│   │   ├── notifications/     # In-app notifications (database)
│   │   ├── upload/            # Cloudinary upload
│   │   └── prisma/            # Prisma service
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema
│   │   ├── migrations/        # Prisma migrations
│   │   └── seed.ts            # Seed data
│   └── test/                  # E2E tests
│
├── docker-compose.yml
└── README.md
```

---

## API Documentation

Full Swagger documentation is available at `/api/docs` when running the backend.

Endpoint contracts verified against each NestJS controller (`backend/src/<module>/*.controller.ts`) live in section 8 of every module's domain doc under `docs/domains/<module>/domain.md` (see [docs/README.md](docs/README.md#miền-nghiệp-vụ)):
`auth`, `users`, `rooms`, `reviews`, `chat`, `notifications`, `upload`, `fraud`, `analytics`, `recommendation`, `admin`.
WebSocket events (`chat` namespace) are documented in [docs/domains/chat/domain.md](docs/domains/chat/domain.md).

---

## Deployment

> **Current state:** none of the deployment setups below exist in the repo yet — there is no Railway config, no `docker-compose.prod.yml`, and no `.github/workflows/`. Only `backend/dockerfile` (lowercase name) exists. The steps describe the intended path.

### Deploy to Railway (planned, recommended)
1. Push code to GitHub.
2. Connect Railway to your GitHub repo.
3. Add environment variables in the Railway dashboard.
4. Point Railway at `backend/dockerfile` (it is not auto-detected by default) and deploy.

### Deploy with Docker (planned)
```bash
# Build and run production containers (file does not exist yet)
docker-compose -f docker-compose.prod.yml up -d
```

### CI/CD Pipeline (planned, GitHub Actions)
No workflow files exist yet. Intended pipeline:
- Run tests on every pull request.
- Build Docker images on merge to `main`.
- Deploy to Railway on a successful build.
