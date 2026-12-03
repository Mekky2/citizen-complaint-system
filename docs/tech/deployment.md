# Run locally, deploy, and test

> How the six units (`apps/portal/`, `apps/admin/`, `packages/core/`, `packages/ui/`, `apps/backend/`,
> `packages/agents/`) plus Supabase Local run for the v1 demo, how they map to **Railway** if promoted to production,
> and how they are tested. Repository layout is [structure.md](../structure.md); database rules are in
> [data-platform.md](data-platform.md); frontend toolchain is [frontend-typing-and-stack.md](frontend-typing-and-stack.md).

## v1 Runtime topology (Local-first demo)

All components run locally on one developer machine via Supabase Local and four local processes:

```powershell
bunx supabase start --agent no
bunx supabase status --agent no -o env
bun install
bun run seed         # seed local Supabase Auth users, departments/categories, demo tickets
bun run dev          # turbo run dev -> apps/portal (3000) & apps/admin (3001)
bun run check        # biome check . && bun run scripts/check.ts (Biome + 4 static gates)
```

### Root operational scripts (`scripts/`)

| Command | Script | Purpose |
|---|---|---|
| `bun run env:run -- --env=<mode> -- <cmd>` | `scripts/with-env.ts` | Loads `.env.<mode>` (`dev \| test \| staging \| production`) in isolation and exports `CCS_ENV` + `NEXT_PUBLIC_CCS_ENV` |
| `bun run seed` | `scripts/seed.ts` | Idempotently seeds Supabase Local Auth users, `user_profile`, taxonomy, and `minimal` / `demo` data |
| `bun run user:create` | `scripts/create-user.ts` | Creates/updates a Supabase Auth user (`SUPABASE_SECRET_KEY`) and syncs `user_profile` |
| `bun run user:delete` | `scripts/delete-user.ts` | Soft-deactivates (`user_profile.is_active = false`) or `--hard` deletes a Supabase Auth user |
| `bun run check` | `biome check .` + `scripts/check.ts` | Runs Biome formatting/linting plus `GATE-ENV-SSOT`, `GATE-UI-SEAM`, `GATE-NO-STRING-ROUTING`, and `GATE-NO-MOCK-DATA` |

| Service / Process | Stack | Default local port | Role |
|---|---|---|---|
| **Supabase Local** | Docker (`bunx supabase start --agent no`) | Postgres `54322`, Studio `54323`, Auth/Storage `54321` | Relational DB, staff Auth (JWT), `complaints` & `proofs` Storage buckets (`[api] enabled = false`) |
| **api (`apps/backend/`)** | FastAPI (Python 3.12, `uv run uvicorn app.main:app --port 8000`) | `8000` | HTTP API, JWT verification, sync AI validation, Repository+Service state machine, `audit_log`, `/internal/jobs/*` |
| **worker (`packages/agents/`)** | Python 3.12 (`uv run python -m ccs_agents.worker`) | — (polls `localhost:8000`) | LangGraph 3-step async pipeline; holds no DB credentials |
| **portal (`apps/portal/`)** | Next.js 16 (Bun + Turbo, `@ccs/core`, `@ccs/ui`) | `3000` | Arabic-first RTL citizen submission (`react-leaflet`) & tracking |
| **dashboard (`apps/admin/`)** | Next.js 16 (Bun + Turbo, `@ccs/core`, `@ccs/ui`) | `3001` | English LTR 3-screen staff triage, maintenance & verification UI |

## Future production target (Railway)

If the project moves past the local course demo into production ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)):
* Deploy **api** (`apps/backend/` + `packages/agents/`) and **worker** (`packages/agents/`) as two Railway services built
  from **repository-root Docker build context** so both share the exact same `packages/agents/` commit.
* Deploy **portal** (`apps/portal/`) and **dashboard** (`apps/admin/`) as Next.js services on Railway built from
  **repository-root Docker build context** so workspace dependencies (`packages/core/`, `packages/ui/`, root
  `package.json`, `turbo.json`, `tsconfig.base.json`, `bun.lock`) resolve cleanly; allowlist their production URLs in
  FastAPI `CORSMiddleware`.
* Point `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` to
  a hosted Supabase instance (or self-hosted Supabase reachable from Railway) and enable pre-production hardening
  ([OQ-3](../decisions/open-questions.md), [OQ-7](../decisions/open-questions.md), [OQ-8](../decisions/open-questions.md)).

## CI jobs

| Job | Runs | Triggers |
|---|---|---|
| `backend` | `uv run ruff check .`, `uv run mypy`, `uv run pytest` (state machine, scoping, JWT, endpoints) | `apps/backend/`, `packages/agents/`, `uv.lock` |
| `agents` | `uv run pytest` offline replay fixtures + PII-boundary test | `packages/agents/` |
| `frontend` | `bun run check` (`biome check .` + 4 static gates), `turbo run build` (plus `turbo run typecheck`) | `apps/portal/`, `apps/admin/`, `packages/core/`, `packages/ui/`, `scripts/`, `package.json`, `turbo.json`, `biome.json`, `bun.lock` |

## Testing strategy

| Layer | Tooling | What it proves |
|---|---|---|
| **Unit (`apps/backend/`)** | `uv run pytest` | State machine rejects invalid transitions; department/category membership; 14-digit National ID structural + date validation. |
| **Integration (`apps/backend/`)** | `uv run pytest` + ASGI client against local Postgres | Status codes (`201`, `409`, `422`, `503`), in-transaction `audit_log`, JWT + `user_profile` department/team isolation, `/internal/jobs/*` claiming & lease expiry. |
| **Pipeline (`packages/agents/`)** | Offline recorded Groq fixtures | Enum-constrained JSON outputs, call/time budget enforcement, loop guard, circuit breaker, `Failed` degradation without raising. |
| **Privacy boundary (`packages/agents/`)** | Outbound HTTP transport mock | Zero raw citizen names or national IDs appear in any outbound Groq request body (sync or async). |
| **Frontend quality (`apps/portal/`, `apps/admin/`, `packages/*`)** | `bun run check` + `turbo run build` | Zero Biome lint/format errors, all 4 static gates pass (`GATE-ENV-SSOT`, `GATE-UI-SEAM`, `GATE-NO-STRING-ROUTING`, `GATE-NO-MOCK-DATA`), strict TypeScript compilation, valid Next.js 16 production bundles. |
| **Demo E2E rehearsal** | Manual / Playwright walkthrough | Happy path (`Received → Done`), sync `409` decline, `Dismissed`, `Needs manual review` override, and `Verifying → In Progress` rework loop. |

## Configuration

Every tunable value is read exclusively through one centralized typed `Env` module per unit (`pydantic-settings` `Settings`/`Env`
in Python; typed `Env` in `@ccs/core/env`), failing fast at boot. Runtime mode is governed by `CCS_ENV` / `NEXT_PUBLIC_CCS_ENV`
(`dev | test | staging | production`): in `staging` and `production`, both `@ccs/core/env` and `apps/backend/app/config.py` reject
placeholder secrets (`jwt_secret_key == 'change-me'`), missing Supabase keys, and loopback URLs (`localhost` / `127.0.0.1`).
Never use legacy Supabase `anon` or `service_role` keys anywhere — retrieve modern `sb_publishable_...` and `sb_secret_...` keys
via `bunx supabase status --agent no -o env`.

| Variable | Unit(s) | Purpose |
|---|---|---|
| `CCS_ENV` | `apps/backend/`, `packages/agents/`, `scripts/` | Canonical server runtime mode (`dev \| test \| staging \| production`) |
| `NEXT_PUBLIC_CCS_ENV` | `apps/portal/`, `apps/admin/`, `@ccs/core` | Client-inlined runtime mode synchronized with `CCS_ENV` |
| `NEXT_PUBLIC_API_URL` | `apps/portal/`, `apps/admin/` | FastAPI base URL (`http://127.0.0.1:8000/api/v1`) |
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/portal/`, `apps/admin/` | Supabase Local Auth/Storage URL (`http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/portal/`, `apps/admin/` | Supabase Publishable key (`sb_publishable_...`; **no** legacy `anon` key) |
| `DATABASE_URL` | `apps/backend/` | Postgres connection string (`localhost:54322`) |
| `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `JWT_SECRET_KEY` | `apps/backend/` | Supabase endpoint and JWT signing/verification secrets (`change-me` rejected in `staging`/`production`) |
| `SUPABASE_PUBLISHABLE_KEY` | `apps/backend/` | Supabase Publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | `apps/backend/` | Supabase Secret key (`sb_secret_...`; **no** legacy `service_role` key) |
| `GROQ_API_KEY`, `SYNC_MODEL`, `PIPELINE_MODEL` | `apps/backend/`, `packages/agents/` | Groq API credentials and two-tier model names |
| `SYNC_TIMEOUT_SECONDS` (`5`), `PIPELINE_TIMEOUT_SECONDS` (`30`), `STEP_TIMEOUT_SECONDS` (`10`) | `apps/backend/`, `packages/agents/` | Hard timeout budgets |
| `MAX_CALLS_PER_TICKET` (`6`), `MAX_CALLS_PER_STEP` (`2`), `JOB_LEASE_SECONDS` (`90`), `MAX_JOB_ATTEMPTS` (`2`) | `apps/backend/`, `packages/agents/` | Call budgets and Postgres job lease policy |
| `WORKER_SHARED_SECRET`, `CORS_ORIGINS` | `apps/backend/`, `packages/agents/` | Internal worker auth header and allowed frontend origins |

Secrets stay in git-ignored `.env` / `.env.<mode>` files only (templates live in `.env.example` and `.env.{dev,test,staging,production}.example`).
