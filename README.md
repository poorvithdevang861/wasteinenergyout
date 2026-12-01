# BioSetu — Supplier-First Organic Feedstock Marketplace

B2B organic waste-to-biogas/CBG marketplace connecting waste generators in **Pune and PCMC** with verified commercial biogas and CBG plants.

## Architecture

- **Monorepo (`npm` workspaces)**:
  - `apps/api`: Node.js + NestJS + PostgreSQL/PostGIS (`pg` + SQL migrations + Swagger `/api/docs`)
  - `apps/web`: React 19 + TypeScript + Vite + Tailwind CSS + React Router + TanStack Query
  - `packages/shared`: Shared Zod schemas, enums, quantity reconciliation & financial settlement logic

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and adjust credentials if needed:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL + PostGIS via Docker Compose:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, run migrations, and seed Pune/PCMC pilot data:
   ```bash
   npm install
   npm run db:migrate
   npm run db:seed
   ```
4. Start both API and Web dev servers together with one command:
   ```bash
   npm run dev
   ```
   - Web UI: `http://localhost:5180`
   - API Base: `http://localhost:4100/api/v1`
   - OpenAPI / Swagger Docs: `http://localhost:4100/api/docs`

## Development Seed Accounts & Dedicated Workflow Portals

Password for seeded accounts: `BioSetu@2026`

- **Supplier Workflow** (`/login`, `/register`, `/supplier`): `hotel.wakad@biosetu.in`, `mandi.gultekdi@biosetu.in`, `dairy.talegaon@biosetu.in`
- **Plant Workflow** (`/plant/login`, `/register/plant`, `/plant`): `chakan.plant@biosetu.in`, `bhosari.plant@biosetu.in`
- **Admin & Field Ops Workflow** (`/admin/login`, `/admin`): `admin@biosetu.in`, `ops@biosetu.in`

## Testing & Verification

```bash
npm run build
npm --workspace=@biosetu/shared run test
npm --workspace=@biosetu/web run test
DATABASE_URL=postgresql://biosetu:biosetu_dev_pw@localhost:5432/biosetu npm --workspace=@biosetu/api run test
```
