# Citizen Complaint Management System

AI-assisted, human-in-the-loop municipal complaint management monorepo for citizen intake, authority consistency checks, department-scoped review, maintenance dispatch, and verification.

## Documentation

- [Master docs map](docs/README.md)
- [Monorepo structure](docs/structure.md)
- [Layer ownership contracts](docs/contract/index.md)
- [Page & route inventory](docs/pages/index.md)
- [Implementation plan (v4.0)](docs/plan.md)
- [System architecture](docs/tech/architecture.md)
- [Frontend typing & stack](docs/tech/frontend-typing-and-stack.md)
- [Frontend UI architecture (Mantine, PVC, States, Styling)](docs/tech/frontend-ui-architecture.md)
- [Deployment & environment runbook](docs/tech/deployment.md)
- [Contributing guide](CONTRIBUTING.md)

## Monorepo Layout

- `apps/portal/` — Citizen complaint submission, tracking, and inquiry portal (Next.js 16, Arabic-first RTL; `http://127.0.0.1:3000`)
- `apps/admin/` — Staff operations dashboard with CASL RBAC (`/` Department Queue, `/tickets` → `/tickets/[id]` Report Details & Approval, `/maintenance` Maintenance Tasks, `/login`; Next.js 16, English-only LTR; `http://127.0.0.1:3001`)
- `apps/backend/` — FastAPI backend (`http://127.0.0.1:8000`), SQLAlchemy 3NF + `pgvector` models, Alembic migrations, multi-provider AI gateway (`gemini`, `groq`, `openai_compat`), LangGraph `orchestrator` + `complaint_agent` + `rag_agent`, and `ErrorEnvelope` contracts
- `packages/core/` (`@ccs/core`) — Shared TypeScript brands, Zod v4 schemas, Effect v4 API client/errors, CASL ability builder (`defineStaffAbility`), typed routes (`API_ROUTES`, `adminPaths`, `portalPaths`), i18n, and `/states` hooks
- `packages/ui/` (`@ccs/ui`) — Shared Mantine 9 UI seam (`base/` → `adaptive/`), CSS token chain, operational state banners, dev traceback debugger, and RTL/LTR providers
- `packages/agents/` (`ccs-agents`) — Workspace package for standalone agent worker packaging (`apps/backend/app/agents/` hosts the active in-process LangGraph `orchestrator`, `complaint_agent`, and `rag_agent`)
- `scripts/` — Bun operational scripts (`seed.ts`, `create-user.ts`, `delete-user.ts`, `with-env.ts`, `test-contracts.ts`) and static enforcement gates (`check.ts`)
- `supabase/` — Supabase Local configuration (Auth + Postgres + `complaints`/`proofs` Storage buckets)

## Tooling

- **JavaScript / TypeScript:** `bun` (`1.4.4`), `bunx`, `turbo`, and `biome` exclusively (never `npm`, `npx`, `yarn`, `pnpm`, `eslint`, or `prettier`).
- **Python (`apps/backend/`):** `uv` + `hatchling` (`.venv`) exclusively.
- **Container Runtime for Supabase Local:** Docker Desktop **or** Podman (`podman machine init` + `podman machine start`).

## Run Locally

### 1. Start Supabase Local (Docker or Podman)
If using Podman on Windows without Docker Desktop, start the Podman machine first (`podman machine start`), then run:

```powershell
bunx supabase start --agent no
bunx supabase status --agent no -o env
```

Copy `.env.example` → `.env` (plus `apps/backend/.env.example` → `apps/backend/.env`, `apps/portal/.env.example` → `apps/portal/.env.local`, `apps/admin/.env.example` → `apps/admin/.env.local`) and populate:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`), `SUPABASE_SECRET_KEY` (`sb_secret_...`), and `DATABASE_URL`
- `GEMINI_API_KEY` / `GEMINI_API_KEYS` (and/or `GROQ_API_KEY`, `GROQ_API_KEYS`, or `LLM_KEYS_JSON` for multi-provider rotation; default Gemini model is `gemini-3.5-flash-lite`)
- `CCS_SEED_MODE` (`demo` | `minimal` | `fresh`) and `CCS_SEED_PASSWORD` for local seeded accounts

Never use legacy `anon` or `service_role` keys.

### 2. Backend Setup, Migrations & Server (`apps/backend/`)
```powershell
uv --directory apps/backend sync
uv --directory apps/backend run alembic upgrade head
uv --directory apps/backend run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Key backend endpoints:
- System & health: `GET /`, `GET /health`, `GET /ready`, `GET /healths/details`, `GET /api/v1/admin/llm-usage` (staff Bearer JWT)
- Public portal: `GET /api/v1/departments`, `POST /api/v1/complaints`, `GET /api/v1/tracking/{ticket_id}`
- Staff & maintenance: `GET /api/v1/staff/me`, `/api/v1/staff/tickets*`, `/api/v1/staff/teams`, `/api/v1/staff/maintenance/tasks*`

### 3. Install Workspace Dependencies & Seed Demo Data
```powershell
bun install
bun run seed -- --profile=demo
```

Demo seed creates 4 departments, 16 categories, 4 maintenance teams, 8 sample complaints, and 9 staff accounts (password from `CCS_SEED_PASSWORD`):
- **Super Admin:** `superadmin@civic.local`
- **Department Reviewers:** `water.reviewer@civic.local`, `electricity.reviewer@civic.local`, `roads.reviewer@civic.local`, `garbage.reviewer@civic.local`
- **Maintenance Crew:** `water.crew@civic.local`, `electricity.crew@civic.local`, `roads.crew@civic.local`, `garbage.crew@civic.local`

Manage custom accounts anytime with `bun run user:create` and `bun run user:delete`.

### 4. Start Frontend Apps (`apps/portal/` & `apps/admin/`)
```powershell
bun run dev
```
Or run one app at a time:
```powershell
bun run dev:portal
bun run dev:admin
```

- Citizen Portal: `http://127.0.0.1:3000`
- Staff Admin Dashboard: `http://127.0.0.1:3001`
- Backend API: `http://127.0.0.1:8000`
- Supabase Studio: `http://127.0.0.1:54323`

## Verification Commands

```powershell
# Biome lint/format + 4 static gates (GATE-ENV-SSOT, GATE-UI-SEAM, GATE-NO-STRING-ROUTING, GATE-NO-MOCK-DATA)
bun run check

# Production TypeScript & Next.js builds across all 4 workspace packages
bun run build

# Backend linting & full pytest suite (unit + Postgres/pgvector + contract integration tests)
uv --directory apps/backend run ruff check
uv --directory apps/backend run pytest -q

# Live HTTP + Supabase Auth + Zod v4 contract check (requires Supabase Local + uvicorn on :8000)
bun run test:contracts
```
