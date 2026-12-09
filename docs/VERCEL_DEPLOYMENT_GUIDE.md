# Vercel Deployment Guide — citizen-complaint-system

> **Important:** This project's primary production target is **Railway** (see `docs/tech/deployment.md`). The Vercel deployment below covers the **portal** (`apps/portal/`) and **admin** (`apps/admin/`) frontends only. The **FastAPI backend** (`apps/backend/`) is **not suitable for Vercel** due to its database, WebSocket, background worker, and file storage requirements. Deploy the backend separately (Railway recommended) and configure the frontends to point to its production URL.

---

## 1. Repository Structure for Vercel

```
citizen-complaint-system/
├── apps/
│   ├── portal/          → Vercel Project 1 (Citizen Portal)
│   ├── admin/           → Vercel Project 2 (Staff Admin Dashboard)
│   └── backend/         → NOT for Vercel (deploy to Railway)
├── packages/
│   ├── core/            → Workspace dependency (@ccs/core)
│   └── ui/              → Workspace dependency (@ccs/ui)
├── package.json         → Root workspace (turbo, biome, typescript)
├── turbo.json
├── bun.lock
└── tsconfig.base.json
```

**Vercel Monorepo Setup:** Create **two separate Vercel projects** (one for `apps/portal`, one for `apps/admin`), both pointing to the **same Git repository** with **Root Directory** set to the respective app folder. This allows each project to resolve workspace dependencies (`@ccs/core`, `@ccs/ui`) from the repository root.

---

## 2. Portal (`apps/portal/`) — Vercel Project Settings

| Setting | Value |
|---|---|
| **Project Name** | `citizen-complaint-portal` (or your choice) |
| **Framework Preset** | Next.js |
| **Root Directory** | `apps/portal` |
| **Build Command** | `bun run build` |
| **Dev Command** | `bun run dev:portal` |
| **Install Command** | `bun install --frozen-lockfile` |
| **Output Directory** | `.next` (default) |
| **Node.js Version** | 20.x (Vercel default; Bun 1.4.4 is used via `packageManager`) |

### Required Environment Variables (Portal)

| Variable | Description | Example (Production) |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | **Production FastAPI backend URL** (must be HTTPS) | `https://api.civic.example.com/api/v1` |
| `NEXT_PUBLIC_SUPABASE_URL` | **Production Supabase project URL** | `https://xyz.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Production Supabase Publishable Key** (`sb_publishable_...`) | `sb_publishable_abc123...` |
| `NEXT_PUBLIC_CCS_ENV` | Runtime mode (must be `production`) | `production` |
| `NEXT_PUBLIC_CCS_APP_NAME` | Display name for the portal | `Citizen Complaint Portal` |
| `NEXT_PUBLIC_CCS_ORG_NAME` | Organization name | `Municipal Authority` |
| `NEXT_PUBLIC_CCS_SUPPORT_EMAIL` | Support contact email | `support@civic.example.com` |

> **Never** commit secret values. Add these in Vercel Dashboard → Project → Settings → Environment Variables.

---

## 3. Admin (`apps/admin/`) — Vercel Project Settings

| Setting | Value |
|---|---|
| **Project Name** | `citizen-complaint-admin` (or your choice) |
| **Framework Preset** | Next.js |
| **Root Directory** | `apps/admin` |
| **Build Command** | `bun run build` |
| **Dev Command** | `bun run dev:admin` |
| **Install Command** | `bun install --frozen-lockfile` |
| **Output Directory** | `.next` (default) |
| **Node.js Version** | 20.x |

### Required Environment Variables (Admin)

| Variable | Description | Example (Production) |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | **Production FastAPI backend URL** (must be HTTPS) | `https://api.civic.example.com/api/v1` |
| `NEXT_PUBLIC_SUPABASE_URL` | **Production Supabase project URL** | `https://xyz.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Production Supabase Publishable Key** (`sb_publishable_...`) | `sb_publishable_abc123...` |
| `NEXT_PUBLIC_CCS_ENV` | Runtime mode (must be `production`) | `production` |
| `NEXT_PUBLIC_CCS_APP_NAME` | Display name for the admin | `Staff Operations Dashboard` |
| `NEXT_PUBLIC_CCS_ORG_NAME` | Organization name | `Municipal Authority` |
| `NEXT_PUBLIC_CCS_SUPPORT_EMAIL` | Support contact email | `support@civic.example.com` |

---

## 4. Backend (`apps/backend/`) — NOT for Vercel

The FastAPI backend **cannot run on Vercel** because it requires:

- **Persistent PostgreSQL** (with `pgvector` extension) — Vercel Postgres does not support `pgvector`
- **Background worker** (`packages/agents/`) polling `/internal/jobs/*` — Vercel Functions are stateless and time-limited
- **File storage** (Supabase Storage buckets `complaints`/`proofs`) — requires Supabase project
- **Long-running AI pipeline** (LangGraph, 30s+ timeouts) — exceeds Vercel function limits
- **WebSocket / SSE** (deferred `v1.1` feature) — not supported on Vercel
- **Database migrations** (Alembic) — must run at deploy time with DB access

### Recommended Backend Host: Railway

Per `docs/tech/deployment.md` and `ADR-0012`, the production architecture is:

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────────┐
│   Vercel        │     │   Vercel        │     │   Railway            │
│   (Portal)      │     │   (Admin)       │     │   (Backend + Worker) │
│   apps/portal   │     │   apps/admin    │     │   apps/backend/      │
└────────┬────────┘     └────────┬────────┘     └──────────┬───────────┘
         │                       │                          │
         │    HTTPS + CORS       │    HTTPS + CORS          │
         └───────────┬───────────┴───────────┬──────────────┘
                     ▼                       ▼
              ┌─────────────────────────────────────────┐
              │           Hosted Supabase               │
              │  (Auth, Postgres+pgvector, Storage)     │
              └─────────────────────────────────────────┘
```

**Railway Deployment (Backend):**

1. Create two Railway services from the **repository root** (Docker build context):
   - `api` → `apps/backend/` (FastAPI, `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT`)
   - `worker` → `packages/agents/` (Python worker, `uv run python -m ccs_agents.worker`)
2. Set Railway environment variables (see `docs/tech/deployment.md` §Configuration table).
3. Configure `CORS_ORIGINS` in backend to allow the Vercel frontend URLs (e.g., `https://citizen-complaint-portal.vercel.app,https://citizen-complaint-admin.vercel.app`).
4. Point `DATABASE_URL` to a hosted Supabase (or self-hosted) Postgres instance.
5. Run `alembic upgrade head` as a Railway deploy command or separate migration job.

---

## 5. Workspace Dependency Resolution on Vercel

Since both `apps/portal` and `apps/admin` depend on `@ccs/core` and `@ccs/ui` (workspace packages), **the Root Directory must be set to the app folder** (`apps/portal` or `apps/admin`). Vercel will then:

1. Clone the full repository
2. Run `bun install --frozen-lockfile` from the repository root (resolving workspace deps)
3. Change to the app directory and run `bun run build`

**No additional configuration is needed** — `bun` workspace resolution works natively with the monorepo structure.

---

## 6. Build Verification (Local)

Before deploying, verify production builds locally with CI-like environment:

```bash
# Set production-like env vars (placeholder values for build-time only)
export NEXT_PUBLIC_API_URL=https://api.example.com/api/v1
export NEXT_PUBLIC_SUPABASE_URL=https://xyz.supabase.co
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_dummy
export NEXT_PUBLIC_CCS_ENV=production
export NEXT_PUBLIC_CCS_APP_NAME="Citizen Complaint Portal"
export NEXT_PUBLIC_CCS_ORG_NAME="Municipal Authority"
export NEXT_PUBLIC_CCS_SUPPORT_EMAIL=support@example.com

# Run from repository root
bun install --frozen-lockfile
bun run build        # Should pass: portal 10/10, admin 6/6 static pages
bun run typecheck    # Should pass: 4/4 workspaces
bun run check        # Should pass: 4/4 gates, 0 violations
```

---

## 7. Production Checklist

### Portal (`apps/portal/`)

- [ ] Vercel project created with Root Directory = `apps/portal`
- [ ] All required environment variables set in Vercel Dashboard
- [ ] `NEXT_PUBLIC_API_URL` points to **production backend HTTPS URL**
- [ ] `NEXT_PUBLIC_SUPABASE_URL` and `PUBLISHABLE_KEY` point to **production Supabase**
- [ ] `NEXT_PUBLIC_CCS_ENV=production`
- [ ] Build passes on Vercel (check deploy logs)
- [ ] Preview deployment works (test `/`, `/submit`, `/track`, `/tickets`, `/login`, `/register`)
- [ ] Production deployment promoted
- [ ] Custom domain configured (optional)

### Admin (`apps/admin/`)

- [ ] Vercel project created with Root Directory = `apps/admin`
- [ ] All required environment variables set in Vercel Dashboard
- [ ] Same `NEXT_PUBLIC_API_URL`, Supabase vars as portal
- [ ] `NEXT_PUBLIC_CCS_ENV=production`
- [ ] Build passes on Vercel
- [ ] Preview deployment works (test `/login`, `/tickets`, `/tickets/[id]`, `/maintenance`)
- [ ] Production deployment promoted
- [ ] Custom domain configured (optional)

### Backend (Railway)

- [ ] Railway services created for `api` and `worker` from repository root
- [ ] `DATABASE_URL` points to hosted Supabase Postgres
- [ ] `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` set
- [ ] `CORS_ORIGINS` includes both Vercel frontend URLs
- [ ] `GROQ_API_KEY` (or `GEMINI_API_KEY`) set for AI pipeline
- [ ] `alembic upgrade head` runs successfully
- [ ] `/health` and `/ready` endpoints return 200
- [ ] Worker process running and polling `/internal/jobs/*`

---

## 8. Known Limitations & Workarounds

| Limitation | Impact | Workaround |
|---|---|---|
| No `vercel.json` `output: "standalone"` | Larger bundle size | Not needed; Next.js 16 default output works |
| Monorepo install time | Slower first deploy | Vercel caches `node_modules`; subsequent deploys faster |
| Supabase Auth cookies | Requires same top-level domain for seamless SSO | Use subdomains (`portal.example.com`, `admin.example.com`) with shared Supabase project |
| Backend not on Vercel | Two-platform deployment | Railway + Vercel is the documented architecture (ADR-0012) |
| Edge runtime | Not used (Node.js runtime required for Supabase client) | Default Node.js runtime is fine |

---

## 9. Environment Variable Names Reference (No Values)

### Portal (`apps/portal/`)

```
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_CCS_ENV
NEXT_PUBLIC_CCS_APP_NAME
NEXT_PUBLIC_CCS_ORG_NAME
NEXT_PUBLIC_CCS_SUPPORT_EMAIL
```

### Admin (`apps/admin/`)

```
NEXT_PUBLIC_API_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
NEXT_PUBLIC_CCS_ENV
NEXT_PUBLIC_CCS_APP_NAME
NEXT_PUBLIC_CCS_ORG_NAME
NEXT_PUBLIC_CCS_SUPPORT_EMAIL
```

### Backend (Railway — for reference)

```
CCS_ENV
DATABASE_URL
SUPABASE_URL
SUPABASE_JWT_SECRET
JWT_SECRET_KEY
SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
GROQ_API_KEY
SYNC_MODEL
PIPELINE_MODEL
SYNC_TIMEOUT_SECONDS
PIPELINE_TIMEOUT_SECONDS
STEP_TIMEOUT_SECONDS
MAX_CALLS_PER_TICKET
MAX_CALLS_PER_STEP
JOB_LEASE_SECONDS
MAX_JOB_ATTEMPTS
WORKER_SHARED_SECRET
CORS_ORIGINS
```

---

## 10. Verification Commands

After deployment, run these checks:

```bash
# Portal
curl -I https://your-portal.vercel.app          # 200 OK
curl -I https://your-portal.vercel.app/submit   # 200 OK
curl -I https://your-portal.vercel.app/track    # 200 OK

# Admin
curl -I https://your-admin.vercel.app           # 200 OK (redirects to /login)
curl -I https://your-admin.vercel.app/login     # 200 OK

# Backend (Railway)
curl https://your-api.railway.app/health        # {"status":"healthy","database":"connected"}
curl https://your-api.railway.app/ready         # {"status":"ready",...}
curl https://your-api.railway.app/openapi.json  # Valid OpenAPI spec

# CORS check
curl -H "Origin: https://your-portal.vercel.app" \
     -H "Access-Control-Request-Method: POST" \
     -X OPTIONS https://your-api.railway.app/api/v1/complaints \
     -v  # Should include Access-Control-Allow-Origin: https://your-portal.vercel.app
```

---

## 11. Rollback Procedure

If a deployment breaks:

1. **Vercel:** Go to Deployments → click "..." on previous working deployment → "Promote to Production"
2. **Railway:** Go to Deployments → click "Rollback" on previous working deployment
3. **Supabase:** Migrations are forward-only; ensure backward-compatible schema changes

---

*Generated as part of FINAL CONTINUATION Phase 6 — Vercel Deployment Validation. This guide documents the exact settings and environment variable names required. No secret values are included.*