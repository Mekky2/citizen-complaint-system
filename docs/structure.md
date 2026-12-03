# Repository structure

> Monorepo layout, unit boundaries, allowed dependency directions, and extension rules. Decisions live in
> [ADR-0002](decisions/0002-four-part-code-structure.md), [ADR-0011](decisions/0011-nextjs-for-both-frontends.md),
> [ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md), and
> [ADR-0014](decisions/0014-shared-core-ui-mantine-effect-zod-biome.md); frontend specs live in
> [tech/frontend-typing-and-stack.md](tech/frontend-typing-and-stack.md) and
> [tech/frontend-ui-architecture.md](tech/frontend-ui-architecture.md).

## Monorepo tree

```text
citizen-complaint-system/
├── apps/
│   ├── portal/          # @ccs/portal — Next.js 16 citizen portal (Arabic-first RTL, react-leaflet)
│   ├── admin/           # @ccs/admin  — Next.js 16 staff dashboard (English LTR, 3 MVP views)
│   └── backend/         # complaint-system-backend — FastAPI HTTP API, Alembic, Postgres owner
├── packages/
│   ├── core/            # @ccs/core   — Shared brands, Zod v4 schemas, Effect v4 workflows, Env, routing, i18n
│   ├── ui/              # @ccs/ui     — Shared Mantine 9 seam (base -> adaptive), DESIGN.md tokens
│   └── agents/          # ccs-agents  — LangGraph StateGraph library + standalone worker loop
├── scripts/             # Bun operational & CI tools (with-env, seed, create/delete-user, static gates)
├── supabase/            # Supabase Local config.toml, storage bucket rules, seed.sql
├── docs/                # System documentation (single source of truth per concern; pages/ route specs)
├── .github/             # CI workflows, templates, code owners
├── package.json         # Bun 1.4.4 + Turborepo workspace root & shared scripts
├── turbo.json           # Workspace build/typecheck/test/dev task graph
├── tsconfig.base.json   # Strict shared TypeScript compiler baseline
└── biome.json           # Unified Biome 2.6.10 linter, formatter, and import organizer
```

Legacy `database/` is deleted (`supabase/` + `apps/backend/alembic/` own all schema DDL and seeds). Legacy `frontend/` is superseded by `apps/portal`, `apps/admin`, `packages/core`, and `packages/ui`.

## Dependency direction

```mermaid
flowchart LR
    Portal["apps/portal (@ccs/portal)"] --> UI["packages/ui (@ccs/ui)"]
    Portal --> Core["packages/core (@ccs/core)"]
    Admin["apps/admin (@ccs/admin)"] --> UI
    Admin --> Core
    UI --> Core
    Backend["apps/backend (FastAPI)"] --> Agents["packages/agents (ccs-agents)"]

    Portal -. "complaints bucket" .-> Storage["Supabase Storage"]
    Portal -. "POST /complaints, GET /tracking" .-> Backend
    Admin -. "JWT Auth" .-> Auth["Supabase Auth"]
    Admin -. "proofs bucket" .-> Storage
    Admin -. "Bearer JWT HTTP" .-> Backend
    Agents -. "/internal/jobs/* (worker)" .-> Backend
    Backend -. "DATABASE_URL (sole DB owner)" .-> DB[("Supabase Postgres")]
```

Arrows are strict. `packages/agents` never imports `apps/backend`. `@ccs/core` never imports `@ccs/ui`, React UI primitives, or app modules. `apps/portal` and `apps/admin` never import from each other.

## Unit rules (WHAT / WHY / MEMBERSHIP / EXTENSION)

### `apps/portal` (`@ccs/portal`)
- **WHAT:** Next.js 16 citizen complaint submission and Ticket-ID tracking app.
- **WHY:** Keeps anonymous public intake isolated from authenticated staff workflows and enables Arabic-first RTL layout.
- **MEMBERSHIP:** **Contains ONLY citizen portal code** (`app/` routes, `features/` views/components, `react-leaflet` dynamic pin map, `complaints` bucket upload). **Zero** dashboard, supervisor, reviewer, maintenance technician, or admin code is permitted here.
- **EXTENSION:** Add citizen-only routes/views under `apps/portal/src/`; promote reusable domain schemas to `@ccs/core` and reusable primitives to `@ccs/ui`.

### `apps/admin` (`@ccs/admin`)
- **WHAT:** Next.js 16 English-only LTR municipal operations dashboard (Department Queue + 4 KPIs, Ticket Detail & Verification, Maintenance Tasks).
- **WHY:** Enforces staff auth boundaries and isolates foreign-direction citizen text inside English operational tables.
- **MEMBERSHIP:** Staff login via Supabase Auth, Bearer-JWT calls to `apps/backend`, `proofs` bucket uploads, the 3 v1 MVP operational views, and `apps/admin/prototype/dashboard.html` (directional layout reference prototype only, non-runtime). **Zero** citizen submission/tracking code or deferred `v1.1` reporting/CRUD screens.
- **EXTENSION:** Add staff views under `apps/admin/src/`; pull shared types/effects from `@ccs/core` and UI primitives from `@ccs/ui`.

### `apps/backend` (`complaint-system-backend`)
- **WHAT:** FastAPI HTTP API structured in **Repository + Service Clean Architecture**, plus Alembic migrations.
- **WHY:** Acts as the sole Postgres gateway so business rules, sync AI fail-closed validation, atomic `audit_log` writes, and JWT department/team scoping cannot be bypassed.
- **MEMBERSHIP:** Thin HTTP routers → stateless domain services (state machine, scoping, job lifecycle) → SQLAlchemy/SQL repositories → `alembic/` migrations and `pydantic-settings` `Env`. Imports `ccs_agents` only for the synchronous consistency check.
- **EXTENSION:** Add endpoints via router → service → repository; never duplicate `packages/agents` prompt text or open transactions across Groq LLM calls.

### `packages/core` (`@ccs/core`)
- **WHAT:** Shared pure TypeScript domain kernel (`types`, `schemas`, `taxonomy`, `errors`, `effects`, `env`, `routing`, `i18n`, `react`).
- **WHY:** Eliminates contract drift between `apps/portal` and `apps/admin` by providing one Zod v4 + Effect v4 source of truth.
- **MEMBERSHIP:** Branded primitives, Zod wire/form schemas, `decodeWithZod`, `Data.TaggedError` catalog, Effect HTTP/Supabase workflows, typed `Env` (`env/{modes,registry,nextPublicSeam,shorthands}`), typed route/API builders (`routing/{apiRoutes,portalPaths,adminPaths}`), locale dictionaries, and cancellable React Effect hooks. Zero `@mantine/*` imports or visual JSX.
- **EXTENSION:** Export new subpaths via `packages/core/package.json` `exports`; enforce Single-Declaration Law ([frontend-typing-and-stack.md](tech/frontend-typing-and-stack.md)).

### `packages/ui` (`@ccs/ui`)
- **WHAT:** Shared Mantine 9 design system seam (`base`, `adaptive`, `providers`, `tokens`).
- **WHY:** Seals `@mantine/*` and `lucide-react` behind a single upgradeable boundary while enforcing `docs/DESIGN.md` tokens and RTL/LTR rules.
- **MEMBERSHIP:** `ui/base` (sole legal import site for `@mantine/*` and `lucide-react`), `ui/adaptive` (skin/variants), `providers` (`AppColorSchemeScript`, `DirectionProvider`, Mantine theme wrapper), and `tokens` (`values.css`, `tokens.css`, `base.css`, `utilities.css`, `styles.css`, `theme.ts`). Zero business/API logic or feature-specific names.
- **EXTENSION:** Extend `ui/base` for missing Mantine primitives and `ui/adaptive` for reusable variants ([frontend-ui-architecture.md](tech/frontend-ui-architecture.md)).

### `packages/agents` (`ccs-agents`)
- **WHAT:** Installable Python (`uv` + `hatchling`) LangGraph `StateGraph` library and standalone polling worker.
- **WHY:** Shares the single Groq adapter, strict `json_schema` prompts, and PII-masking boundary between `apps/backend` (sync check) and the async worker without giving the worker DB access.
- **MEMBERSHIP:** Groq provider adapter (`SYNC_MODEL` / `PIPELINE_MODEL`), PII masker, fixed `StateGraph` steps, call/time budget guards, offline replay fixtures, and `python -m ccs_agents.worker`. Zero DB credentials or lifecycle-status writes.
- **EXTENSION:** Add/tune pipeline steps inside `ccs_agents/` and update offline Groq fixtures + PII boundary tests in lockstep.

### `supabase/`
- **WHAT:** Supabase Local (`bunx supabase`) runtime configuration (`config.toml`) and idempotent `seed.sql` (buckets, demo staff).
- **WHY:** Provides local Postgres, Auth, and Storage parity without cloud setup ([ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md)).
- **MEMBERSHIP:** `config.toml` (Data API disabled, `complaints` and `proofs` bucket rules) and local seed scripts. Schema DDL belongs in `apps/backend/alembic/`, never edited in Studio.
- **EXTENSION:** Update bucket/auth config in `config.toml`; express table/column changes as Alembic migrations.

### `scripts/` & `docs/pages/`
- **`scripts/`:** Bun operational CLI & static enforcement suite — `with-env.ts` (mode-isolated `.env.<mode>` runner), `seed.ts` (`minimal`/`demo` local Supabase seeding), `create-user.ts` / `delete-user.ts` (Auth + `user_profile` lifecycle), `check.ts` + `gates/` (4 static architectural gates), and `lib/` (`dotenvSeam`, `scriptEnv`, `supabaseAdmin`).
- **`docs/pages/`:** Route-mirroring screen inventory for `apps/portal` and `apps/admin` ([pages/index.md](pages/index.md)), defining active routes, redirects, splits, modals, and excluded/deferred screens.
