# ShopVerse — Explorable 3D E-Commerce Platform

ShopVerse is a production-structured 3D e-commerce monorepo where shoppers fly into a stylized low-poly city, travel across six themed districts (**Fashion, Electronics, Home, Books, Food, Gaming**), enter interactive boutiques, inspect products in 3D, chat with a bilingual **English & Bangla AI Shopping Guide**, shop with friends over **Socket.IO**, complete quests & flash sales, and check out via a clean 2D overlay with verified payment webhooks.

## Tech Stack
- **Frontend (`apps/web`):** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, React Three Fiber v9, Three.js, Drei v10, Rapier, GSAP, Zustand, TanStack Query, `next-intl` (`en` / `bn`), Socket.IO Client
- **Backend (`apps/api`):** NestJS 11 (REST `/api/v1` + Swagger `/api/docs` + Socket.IO `/room`), Prisma ORM, MySQL 8 / MariaDB 10.4+, Redis (with automatic in-memory TTL fallback in local dev)
- **Shared Packages:** `@shopverse/shared-types` (Zod schemas & DTOs), `@shopverse/database` (Prisma schema & seeds), `@shopverse/config`
- **Infra (`docker/`):** Multi-stage Dockerfiles, `docker-compose.yml` (MySQL, Redis, MinIO S3, API, Web, Nginx reverse proxy with WebSocket upgrades)

## Quick Start (Local Development)

### 1. Database Setup
Ensure MySQL / MariaDB is running (`127.0.0.1:3306`) with a database named `shopverse`:
```powershell
npm run db:generate
npm run db:push
npm run db:seed
npx tsx packages/database/prisma/seed-phase5.ts
```

### 2. Start API & Web
```powershell
# Terminal 1 — NestJS API (http://localhost:4000/api/v1 | Swagger: http://localhost:4000/api/docs)
npm run dev:api

# Terminal 2 — Next.js Web (http://localhost:3000/en or http://localhost:3000/bn)
npm run dev:web
```

### Seeded Demo Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@shopverse.local` | `Admin1234!` |
| **Seller** | `seller@shopverse.local` | `Seller1234!` |
| **Customer** | `customer@shopverse.local` | `Customer1234!` |

## Key Routes
- `/en`, `/bn` — Landing hub with live API health & all 6 districts
- `/en/district/[slug]` — 3D World (`fashion`, `electronics`, `home`, `books`, `food`, `gaming`) with intro fly-in, reversible scroll spline, free roam (WASD + mobile joystick), weather/time controls, ambient audio toggle, auto quality + 2D fallback, mini-map & teleport map
- `/en/shop/[slug]` — 3D boutique interior + accessible 2D product grid
- `/en/product/[slug]` — 360° 3D Product Inspector, variant switching, wishlist, verified-purchase reviews, Add to Cart + Schema.org JSON-LD
- `/en/map` — Full-screen searchable world map & teleport directory
- `/en/checkout` & `/en/orders` — 2D checkout overlay (SSLCommerz, bKash, Nagad, Card, COD), atomic stock reservation, HMAC-verified webhooks, order tracking, printable HTML invoices & refund requests
- `/en/quests` — Central Plaza live flash-sale countdown, daily quests, treasure hunts, coin rewards & personalized recommendations
- `/en/room` & `/en/room/[code]` — "Shop with Friends" live Socket.IO avatars & chat rooms
- `/en/seller` — Multi-vendor seller portal (onboarding, shop template picker, product & validated `.glb`/image upload, inventory, fulfillment & sales analytics)
- `/en/admin` & `/en/admin/world-editor` — Admin command center (analytics & conversion funnel, sellers, orders, coupons, themes/weather, audit logs) + **Visual 3D World Editor** (`TransformControls` gizmos persisted to MySQL)

## Verification & Tests
```powershell
npm run typecheck --workspace=@shopverse/api
npm run typecheck --workspace=@shopverse/web
npm run test:api
```

## 3D Asset Optimization Pipeline
Optimize `.glb` models with Meshopt compression and WebP texture resizing before uploading via Seller/Admin panels:
```powershell
node scripts/optimize-assets.mjs ./raw-models ./apps/web/public/models
```

## Production Docker Deployment
```bash
docker compose -f docker/docker-compose.yml up -d --build
```
Set strong secrets for `MYSQL_ROOT_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `OTP_PEPPER`, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, and payment gateway webhook secrets (`SSLCOMMERZ_WEBHOOK_SECRET`, `BKASH_WEBHOOK_SECRET`, `NAGAD_WEBHOOK_SECRET`, `CARD_WEBHOOK_SECRET`).
