# Sync Blocks

> Multi-home meanings tracked by `AGENTS.md` §19. Changing any home updates every row in the same block in the same change.

## 1. Locked 16-Category Taxonomy

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/taxonomy.md` | L1–L65 | Authoritative 4 departments × 4 categories (16 `snake_case` keys + EN/AR labels) |
| `packages/core/src/taxonomy/index.ts` | L1–end | TypeScript `as const` department/category unions + localized lookup maps |
| `apps/backend/alembic/versions/` | seed migration | Idempotent PostgreSQL seed rows (`ON CONFLICT DO NOTHING`) |

## 2. API & Worker Wire Contracts

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/contracts.md` | L8–L136 | HTTP wire shapes (`POST /complaints`, `GET /tracking/{ticket_id}`, `/internal/jobs/*`, staff Bearer JWT) |
| `packages/core/src/schemas/` | L1–end | Single-declaration Zod v4 schemas + branded types consumed by `apps/portal` & `apps/admin` |
| `apps/backend/app/schemas/` | L1–end | Pydantic v2 FastAPI request/response models |
| `apps/backend/app/schemas/portal.py` (`ComplaintLocationIn.governorate`) + `packages/core/src/schemas/index.ts` (`ComplaintLocationSchema.governorate`) + `docs/tech/contracts.md` `location.governorate` | `portal.py` L63; `index.ts` L119–L120; `contracts.md` L20, L31–L34 | Optional two-digit National-ID governorate code (`EGYPTIAN_GOVERNORATES`: 27 governorates + `88` Outside Egypt) carried as its own field, stored verbatim on `tickets.governorate`, never folded into `address_text` |

## 3. Ticket Lifecycle State Machine

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/ticket-workflow.md` | L1–end | Internal job statuses, visible lifecycle states, and legal transitions |
| `apps/backend/app/domain/state_machine.py` | L1–end | Pure Python transition validator & `audit_log` invariant |
| `packages/core/src/types/` | L1–end | TypeScript `TicketStatus` & `SeverityLevel` closed unions |

## 4. Environment Variables (Env SSOT)

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/deployment.md` | Configuration section | Canonical list of required variables (`CCS_ENV`, `NEXT_PUBLIC_CCS_ENV`, `SUPABASE_URL`, `*_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`) |
| `.env.example`, `.env.{dev,test,staging,production}.example` | L1–end | Mode-scoped developer placeholder templates (never legacy `anon`/`service_role`) |
| `packages/core/src/env/` (`index`, `modes`, `registry`, `nextPublicSeam`, `shorthands`) | L1–end | Zod-validated frontend `Env` SSOT (`NEXT_PUBLIC_*`, `CCS_ENV` modes, registry) |
| `apps/backend/app/config.py` | L1–end | `pydantic-settings` backend `Settings` SSOT (`ccs_env` modes + non-dev fail-fast validator) |
| `apps/backend/app/config.py` (`DEFAULT_CORS_ORIGINS`) + `apps/backend/.env.example` `CORS_ORIGINS` | `config.py` L54–L57; `.env.example` L38 | Allowed browser origins: portal `3000` and admin `3001` (loopback + `localhost`); legacy portal `3200` removed 2026-12-07 |
| `scripts/gates/gate-environment-ssot.ts` | L1–end | Static gate (`GATE-ENV-SSOT`) enforcing `Env` SSOT, loopback allowlist, and `.env.*.example` parity |

## 5. Typed Routing & API Contracts

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/contracts.md` | L8–L136 | Authoritative `/api/v1/*` endpoint paths & `complaints`/`proofs` storage bucket names |
| `packages/core/src/routing/apiRoutes.ts` | L1–end | `API_ROUTES`, `API_ENDPOINTS`, `API_ROUTE_PATTERNS`, `STORAGE_BUCKETS`, typed URL builders |
| `packages/core/src/routing/portalPaths.ts` | L1–end | Branded `PortalRoutePath` & `portalPaths` route builders |
| `packages/core/src/routing/adminPaths.ts` | L1–end | Branded `AdminRoutePath` & `adminPaths` route builders (`v1 MVP` allowlist) |
| `apps/backend/app/routers/` & `apps/backend/app/api/` | L1–end | FastAPI HTTP routers implementing `/api/v1/*` routes |
| `scripts/gates/gate-no-string-routing.ts` | L1–end | Static gate (`GATE-NO-STRING-ROUTING`) banning raw internal path literals outside `@ccs/core/routing` |

## 6. Pages Inventory

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/pages/index.md` | L1–end | Root route-mirroring map, redirects, splits, modals, exclusions, and open decisions |
| `docs/pages/portal/index.md` & `docs/pages/portal/**` | L1–end | Citizen portal route specs (`/`, `/home`, `/submit`, `/track`, `/tickets`, `/tickets/[id]`, `/login`, `/register`, `/profile`) |
| `docs/pages/admin/index.md` & `docs/pages/admin/**` | L1–end | Staff admin route specs (`/`, `/tickets/[id]`, `/maintenance`, `/login`) |
| `apps/portal/src/app/**/page.tsx` | L1–end | Next.js portal route entrypoints |
| `apps/admin/src/app/**/page.tsx` | L1–end | Next.js admin route entrypoints |

## 7. Arabic Typography & Font Loading

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/frontend-ui-architecture.md` | § Token & Mantine Theme Bridge, § Next.js 16 App Router Setup | Narrative rule: shared `RB` Arabic face, Arabic-only `unicode-range`, Latin stack retained |
| `docs/tech/localization.md` | Fonts bullet | Arabic-vs-Latin script split and shaping-table requirement |
| `packages/ui/src/tokens/values.css` | `--ccs-raw-ar-fs-*`, `--ccs-raw-ar-lh-*` | Arabic size/line-height primitives |
| `packages/ui/src/tokens/tokens.css` | `--ccs-font-arabic`, `:root:lang(ar)` overrides | Semantic Arabic family alias and locale-scoped token swap |
| `packages/ui/src/tokens/base.css` | `:lang(ar)`, `:where(bdi, [dir="auto"])` | Document-level Arabic family/leading and bidi-content leading |
| `apps/portal/src/app/portal.css` | `:root` font bridge | Portal mapping of `next/font` variables into `--ccs-font-*` |
| `apps/admin/src/app/admin.css` | `:root` font bridge | Admin mapping of `next/font` variables into `--ccs-font-*` |
| `apps/portal/src/app/layout.tsx` & `apps/admin/src/app/layout.tsx` | `localFont({...})`, `<html className>` | `RB` Regular/Bold loading, `unicode-range`, family variable registration |
| `packages/ui/src/assets/fonts/arabic/RB-Regular.ttf`, `RB-Bold.ttf` | n/a | Purchased binary assets (weight 400/700, `RB` family, GSUB/GPOS `arab`) |

