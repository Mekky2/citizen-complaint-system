# Citizen Complaint Management System

AI-driven, human-in-the-loop municipal complaint management monorepo.

## Documentation

- [Master docs map](docs/README.md)
- [Monorepo structure](docs/structure.md)
- [Implementation plan (v4.0)](docs/plan.md)
- [System architecture](docs/tech/architecture.md)
- [Frontend typing & stack](docs/tech/frontend-typing-and-stack.md)
- [Frontend UI architecture (Mantine, PVC, States, Styling)](docs/tech/frontend-ui-architecture.md)
- [Contributing guide](CONTRIBUTING.md)

## Monorepo Layout

- `apps/portal/` — Citizen complaint submission & tracking portal (Next.js 16, Arabic-first RTL)
- `apps/admin/` — Staff operations & verification dashboard (Next.js 16, English-only LTR)
- `apps/backend/` — FastAPI application, SQLAlchemy 3NF models, Alembic migrations, Repository + Service layer
- `packages/core/` (`@ccs/core`) — Shared TypeScript brands, Zod v4 contracts, Effect v4 API client/errors, i18n, and `/states` hooks
- `packages/ui/` (`@ccs/ui`) — Shared Mantine 9 UI seam (`base/` → `adaptive/`), CSS token chain, and RTL/LTR providers
- `packages/agents/` (`ccs-agents`) — Deterministic LangGraph analysis pipeline and worker entrypoint
- `supabase/` — Supabase Local configuration, Storage buckets (`complaints`, `proofs`), and seed script

## Run Locally

### 1. Start Supabase Local (Docker required)
```powershell
bunx supabase start --agent no
bunx supabase status --agent no -o env
```
Copy the printed `API_URL`, `PUBLISHABLE_KEY` (`sb_publishable_...`), and `SECRET_KEY` (`sb_secret_...`) into your local `.env` / `.env.local` files (see `.env.example` in root, `apps/portal/`, `apps/admin/`, and `apps/backend/`). Never use legacy `anon` or `service_role` keys.

### 2. Backend (`apps/backend/` via `uv`)
```powershell
cd apps/backend
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload
```

### 3. Frontends (`apps/portal/` & `apps/admin/` via Turbo + Bun)
```powershell
bun install
bun run dev
```
- Citizen Portal: `http://localhost:3000`
- Staff Admin Dashboard: `http://localhost:3001`
- Backend API: `http://127.0.0.1:8000`
