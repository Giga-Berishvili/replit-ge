# Georgian Business Hub (AgroLink Georgia)

## Overview

Full-stack B2B agro-platform for Georgia, connecting farmers directly with restaurants and businesses. Built with pnpm workspaces monorepo using TypeScript.

## Completed Features

1. Listings with Georgian product categories, regional filters, verified badge
2. Admin moderation panel (approve/reject listings, user management)
3. Dual-mode verification (document upload + farm GPS visit)
4. Real-time WebSocket messaging (conversations, read receipts)
5. "შეთავაზება" negotiation system (contract lifecycle, revision flow)
6. Supplier Reliability Score badges (composite score from contracts + ratings)
7. Market Price Intelligence (29 price references, regional matching, admin CRUD)
8. Smart Search & Matching — `user_behavior_events` table, `/behavior-event` tracking, `/search-suggestions` autocomplete, `/recommendations` personalized scoring, Dashboard mode labels (Sparkles=personalized / Flame=popular), Listings search suggestions dropdown, ListingDetail similar listings panel
9. Demand Forecasting for restaurant users
10. Profile Trust Score — unified 0-100 metric; `/api/trust-score/:userId` (public endpoint); 5 weighted components: verification 25%, reliability 30%, rating 20%, completeness 15%, activity 10%; 4 labels (Highly Trusted/Trusted/Moderate/Low Trust); anti-abuse data-level gates (full/partial/minimal); `TrustScoreBadge` (compact, on listing cards + profile header), `TrustScoreBreakdown` (full ring + bar panel on PublicProfile)

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React 19 + Vite + Tailwind CSS v4
- **Routing**: Wouter
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Auth**: Replit Auth (OpenID Connect)
- **Object Storage**: Google Cloud Storage
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── agrolink/           # Main React+Vite frontend (Georgian B2B platform)
│   └── api-server/         # Express API server
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks + custom hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── object-storage-web/ # Object upload/storage UI lib
│   └── replit-auth-web/    # Replit Auth web hook
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.base.json      # Shared TS options
└── tsconfig.json           # Root TS project references
```

## Application Features

- **Landing page** — Georgian-language B2B agro marketplace
- **Dark mode** — System/manual dark mode toggle via ThemeProvider + `.dark` CSS class
- **Demo mode banner** — Amber banner shows site-wide when demo_mode=true (admin-controllable)
- **Role-based access** — Farmer, Restaurant/Business, Admin
- **Farmer onboarding** — Profile setup wizard with photo upload
- **Restaurant onboarding** — Business profile setup
- **Delivery pricing** — Farmers can set free or paid delivery per listing; paid option supports per-region tariffs (₾ per region); displayed on listing detail page
- **Photo gallery** — Farmers and restaurants can upload/delete up to 12 gallery photos; shown on own profile + public profile with lightbox
- **Listings** — Product listings with categories, regions, media; real-time filters (search, region, price, sort)
- **Marketplace** — Browse and filter listings with real-time search
- **Listing wizard** — 15-step creation wizard; supports edit mode (pre-populates from existing listing)
- **Messaging** — In-app chat between farmers and businesses
- **Post-chat ratings** — Star rating form appears in ChatDetail for eligible farmer-business pairs
- **Contracts** — Full AI contract workflow: natural language → Claude Sonnet analyzes → Georgian law-compliant HTML contract → professional A4-format document with legal articles, parties table, and signature blocks. Warns on illegal clauses. Includes print/send flow and AI disclaimer. Uses Replit AI Integrations (Anthropic/Claude Sonnet).
- **Reviews** — Rating and review system
- **Notifications** — In-app notifications panel
- **Verification** — KYC verification center with dual-mode upload:
  - **Desktop mode**: Direct file upload from computer using presigned URL storage
  - **QR code / mobile mode**: Generates a 30-min QR code; scanning opens `/verify-mobile/:token` (public route, no auth) where the user can take photos with camera or upload from gallery; desktop polls the session and auto-submits when both photos are ready
- **Market Prices** — Reference price data
- **Admin panel (full suite)** — All admin pages share a unified sidebar (`AdminLayout`) with persistent navigation:
  - `/admin` — Dashboard with real-time platform stats (users, listings, conversations, verifications, reports), demo mode toggle, subscription price editor
  - `/admin/users` — User management: search, moderation status (active/warned/suspended/banned), admin notes
  - `/admin/listings` — Listing moderation: approve/flag/remove, admin notes
  - `/admin/conversations` — Full chat control: browse all conversations, view messages, block/archive/re-open conversations, soft-delete individual messages
  - `/admin/verification` — KYC verification queue: approve, reject, send for retry, view ID and selfie photos, review history
  - `/admin/reports` — User reports/complaints queue with resolve/dismiss actions
  - `/admin/database` — Live database browser: browse any of 23 whitelisted tables, paginate, search, inline cell editing, row deletion with confirmation
  - `/admin/settings` — Platform settings (redirects to dashboard panel)
- **Analytics** — `/analytics` — Charts for category, region, price breakdown + personal stats
- **Public Profiles** — `/users/:userId` — Public farmer/business profile with listings and reviews
- **Saved Items** — Bookmark listings
- **Settings** — Account, notifications, subscription plans (9.99₾/29.99₾), privacy

## Database Tables

- `system_settings` — Key/value store: `demo_mode`, `farmer_subscription_price`, `business_subscription_price`
- `product_categories` — 15 Georgian agricultural categories with emoji icons (🥦🍎🌾🥛🥩🐟🌿🌰🍯🍷🥚🍄🌸🌱🌽), Georgian-only names (seeded)
- `products` — 51 Georgian agricultural products across all 15 categories (seeded)
- `regions` — 12 Georgian regions with `name_ka` Georgian names (seeded)
- `municipalities` — 18 municipalities seeded

## Database Schema

- `auth` — Session management
- `profiles` — Farmer/restaurant profiles  
- `listings` — Product listings with images/documents
- `products` + `regions` — Catalog data
- `conversations` + (messages via API) — Messaging
- `contracts` — Contract records
- `reviews` — Ratings/reviews
- `notifications` — In-app notifications
- `market` — Market price reference
- `verification` — KYC records + `verification_mobile_sessions` (token-based mobile upload sessions, 30-min TTL)
- `uploads` — File upload tracking
- `supplier_reliability_metrics` — Cached supplier reliability scores (composite 0-100, with sub-scores per dimension)
- `price_references` — Market price intelligence: min/avg/max per product+category+region+unit, seeded with 29 entries covering all major Georgian agri products; supports national and regional pricing

## Important Notes

- **API client structure**: `lib/api-client-react/src/custom-hooks.ts` must NOT re-export hooks or types that are already generated in `generated/api.ts` or `generated/api.schemas.ts`. After running codegen, check for conflicts using: `grep -n "^export" custom-hooks.ts | awk '{print $3}' | while read name; do grep -q "$name" generated/api.ts && echo "CONFLICT: $name"; done`
- **Listing wizard**: 15-step creation flow; creates draft on step 1→2 transition via POST /listings, then autosaves on each step. Draft ID stored in `createdId` state. Publish sends to pending_review status.
- **Admin check**: `checkAdmin()` in admin routes checks the `isAdmin` flag on the user record (set separately in DB, not just via role).

## Development Commands

- `pnpm --filter @workspace/agrolink run dev` — Frontend dev server
- `pnpm --filter @workspace/api-server run dev` — Backend dev server
- `pnpm --filter @workspace/db run push` — Push schema to DB
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json`. Run `pnpm run typecheck` from root for full type checking.
