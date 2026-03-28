# Georgian Business Hub (AgroLink Georgia)

## Overview

Full-stack B2B agro-platform for Georgia, connecting farmers directly with restaurants and businesses. Built with pnpm workspaces monorepo using TypeScript.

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
- **Role-based access** — Farmer, Restaurant/Business, Admin
- **Farmer onboarding** — Profile setup wizard
- **Restaurant onboarding** — Business profile setup
- **Listings** — Product listings with categories, regions, media
- **Marketplace** — Browse and search listings
- **Messaging** — In-app chat between farmers and businesses
- **Contracts** — AI-assisted contract workflow
- **Reviews** — Rating and review system
- **Notifications** — In-app notifications
- **Verification** — KYC verification center
- **Market Prices** — Reference price data
- **Admin panel** — User/listing management
- **Saved Items** — Bookmark listings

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
- `verification` — KYC records
- `uploads` — File upload tracking

## Development Commands

- `pnpm --filter @workspace/agrolink run dev` — Frontend dev server
- `pnpm --filter @workspace/api-server run dev` — Backend dev server
- `pnpm --filter @workspace/db run push` — Push schema to DB
- `pnpm --filter @workspace/api-spec run codegen` — Regenerate API client

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json`. Run `pnpm run typecheck` from root for full type checking.
