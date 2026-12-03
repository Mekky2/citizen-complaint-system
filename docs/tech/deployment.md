# Run locally, deploy, and test

> How the four units plus Supabase Local run for the v1 demo, how they map to **Railway** if promoted to production,
> and how they are tested. Repository layout is [structure.md](../structure.md); database rules are in
> [data-platform.md](data-platform.md).

## v1 Runtime topology (Local-first demo)

All components run locally on one developer machine via `supabase start` and four local processes (or Docker Compose):

| Service / Process | Stack | Default local port | Role |
|---|---|---|---|
| **Supabase Local** | Docker (`supabase start`) | Postgres `54322`, Studio `54323`, API/Auth/Storage `54321` | Relational DB, staff Auth (JWT), `complaints` & `proofs` Storage buckets |
| **api (`backend/`)** | FastAPI (Python 3.12, `uvicorn`) | `8000` | HTTP API, JWT verification, sync AI validation, state machine, audit log, `/internal/jobs/*` |
| **worker (`agents/`)** | Python 3.12 (`python -m agents.worker`) | — (polls `localhost:8000`) | LangGraph 3-step async pipeline; holds no DB credentials |
| **portal (`client-web/`)** | Next.js (Node 20+) | `3000` | Arabic-first RTL citizen submission (`react-leaflet`) & tracking |
| **dashboard (`admin-web/`)** | Next.js (Node 20+) | `3001` | English LTR 3-screen staff triage, maintenance & verification UI |

## Future production target (Railway)

If the project moves past the local course demo into production ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)):
* Deploy **api** (`backend/` + `agents/`) and **worker** (`agents/`) as two Railway services built from repository-root
  context so both share the exact same `agents/` package commit.
* Deploy `client-web/` and `admin-web/` as Next.js services on Railway (or static/edge hosts) with FastAPI
  `CORSMiddleware` allowlisting their production URLs.
* Point `DATABASE_URL`, Supabase Auth URL/JWT secret, and Storage endpoints to a hosted Supabase instance (or self-hosted
  Supabase reachable from Railway) and enable pre-production hardening ([OQ-3](../decisions/open-questions.md),
  [OQ-7](../decisions/open-questions.md), [OQ-8](../decisions/open-questions.md)).

## CI jobs

| Job | Runs | Triggers |
|---|---|---|
| `backend` | `ruff` lint/format, `mypy`, `pytest` (state machine, scoping, JWT, endpoints) | `backend/`, `agents/`, lockfile |
| `agents` | `pytest` offline replay fixtures + PII-boundary test | `agents/` |
| `client-web` | TypeScript check, lint, `next build` | `client-web/` |
| `admin-web` | TypeScript check, lint, `next build` | `admin-web/` |

## Testing strategy

| Layer | Tooling | What it proves |
|---|---|---|
| **Unit (`backend`)** | `pytest` | State machine rejects invalid transitions; department/category membership; 14-digit National ID structural + date validation. |
| **Integration (`backend`)** | `pytest` + ASGI client against local Postgres | Status codes (`201`, `409`, `422`, `503`), in-transaction `audit_log`, JWT + `user_profile` department/team isolation, `/internal/jobs/*` claiming & lease expiry. |
| **Pipeline (`agents`)** | Offline recorded Groq fixtures | Enum-constrained JSON outputs, call/time budget enforcement, loop guard, circuit breaker, `Failed` degradation without raising. |
| **Privacy boundary (`agents`)** | Outbound HTTP transport mock | Zero raw citizen names or national IDs appear in any outbound Groq request body (sync or async). |
| **Demo E2E rehearsal** | Manual / Playwright walkthrough | Happy path (`Received → Done`), sync `409` decline, `Dismissed`, `Needs manual review` override, and `Verifying → In Progress` rework loop. |

## Configuration

Every tunable value is read from environment variables in one settings module (never hard-coded):
* `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`
* `GROQ_API_KEY`, `SYNC_MODEL`, `PIPELINE_MODEL`
* `SYNC_TIMEOUT_SECONDS` (default `5`), `PIPELINE_TIMEOUT_SECONDS` (default `30`), `STEP_TIMEOUT_SECONDS` (default `10`)
* `MAX_CALLS_PER_TICKET` (default `6`), `MAX_CALLS_PER_STEP` (default `2`), `JOB_LEASE_SECONDS` (default `90`), `MAX_JOB_ATTEMPTS` (default `2`)
* `WORKER_SHARED_SECRET`, `CORS_ORIGINS`

Secrets stay in git-ignored `.env` files only.
