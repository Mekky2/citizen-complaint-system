# Architecture

> How the pieces of the system relate and which unit of code owns each. The repository layout is
> [structure.md](../structure.md); the ticket lifecycle is [ticket-workflow.md](ticket-workflow.md); wire formats are
> [contracts.md](contracts.md); frontend stack and UI rules are
> [frontend-typing-and-stack.md](frontend-typing-and-stack.md) and
> [frontend-ui-architecture.md](frontend-ui-architecture.md).

Six cooperating code units backed by **Supabase Local** (PostgreSQL, Auth, Storage) and **Groq**:

| # | Component | Owned by | Responsibility |
|---|---|---|---|
| 1 | **Citizen interface** — submission form (`react-leaflet`) and Ticket-ID tracking page | `apps/portal/` (Next.js 16, Arabic RTL) | Collect complaint, upload optional photos to Supabase Storage, submit to FastAPI, and track status. |
| 2 | **Dashboard and workflow** — 3-screen operations UI (Queue + 4 KPIs, Detail & Verification, Maintenance Tasks) | `apps/admin/` (Next.js 16, English LTR) + `apps/backend/` (state machine, scoping, audit) | Authenticate staff via Supabase Auth, display AI recommendations, and record human decisions. |
| 3 | **Shared frontend domain & UI** — typed contracts, i18n, Mantine 9 design system | `packages/core/` (`@ccs/core`) & `packages/ui/` (`@ccs/ui`) | Provide Effect v4 + Zod v4 schemas/clients, typed `Env`, `@ccs/core/i18n`, Mantine 9 tokens, `DirectionProvider`, and `AppBidiText` (`/pvc`, `/states`, `/styling`). |
| 4 | **Orchestrator (Repository + Service)** — sync validation, queue hand-off, result routing | `apps/backend/` (FastAPI Routers → Services → Repositories) + `packages/agents/` (sync call) | Verify JWTs, enforce sync authority validation, enqueue jobs, claim/settle worker results, and execute SQL + atomic `audit_log` writes. |
| 5 | **Analysis pipeline** — categorisation, severity, recommendations over a fixed LangGraph `StateGraph` | `packages/agents/` (standalone worker) | Poll FastAPI `/internal/jobs/*` and turn masked complaint text into structured triage outputs. |

## System flow

```mermaid
flowchart TB
    subgraph Frontends["Frontends (Turbo + Bun + Next.js 16)"]
        Portal["Citizen Portal (apps/portal/ · react-leaflet)<br/>Arabic-first RTL submit & Ticket-ID tracking"]
        Admin["Admin & Crew Dashboard (apps/admin/)<br/>English LTR 3-screen triage, proof & verification"]
        UiPkg["@ccs/ui (packages/ui/)<br/>Mantine 9 · Tokens · DirectionProvider · AppBidiText"]
        CorePkg["@ccs/core (packages/core/)<br/>Effect v4 · Zod v4 · Env · i18n · API/Supabase"]
        Portal --> UiPkg
        Admin --> UiPkg
        UiPkg --> CorePkg
        Portal --> CorePkg
        Admin --> CorePkg
    end

    subgraph SupabaseLocal["Supabase Local (Docker)"]
        SupaAuth["Supabase Auth<br/>Seeded staff login → JWT"]
        SupaStorage["Supabase Storage<br/>complaints & proofs buckets"]
        Postgres[("PostgreSQL<br/>tickets, jobs, audit_log, user_profile")]
    end

    subgraph PythonCore["Python Core (uv + hatchling)"]
        FastAPI["FastAPI Backend (apps/backend/)<br/>1. Routers: Verify Supabase JWT + CORS<br/>2. Sync AI Validation (PII Masked)<br/>3. Services: State Machine & Audit Log<br/>4. Repositories (SQL) & /internal/jobs/*"]
        Worker["LangGraph Worker (packages/agents/)<br/>Category → Severity → Recommendations"]
    end

    Groq["Groq LLM API<br/>(Strict Structured JSON)"]

    %% Frontend <-> Supabase Local (Auth & Storage only)
    Portal -- "1. Upload complaint photo (Publishable key)" --> SupaStorage
    Admin -- "Login → JWT (Publishable key)" --> SupaAuth
    Admin -- "Upload proof photo (Publishable key)" --> SupaStorage

    %% Frontend <-> FastAPI (All Ticket & Business Logic)
    Portal -- "2. POST /complaints & GET /tracking/{id}" --> FastAPI
    Admin -- "API Calls + Bearer JWT<br/>(Queue, Approve, Assign, Verify)" --> FastAPI

    %% FastAPI <-> Supabase & Agents
    FastAPI -. "Verify JWT" .-> SupaAuth
    FastAPI -- "Repository SQL + Enqueue Job" --> Postgres
    FastAPI -- "Sync Consistency Check (SYNC_MODEL)" --> Groq

    %% Worker loop
    Worker -- "Claim Job & Post Result<br/>(/internal/jobs/*)" --> FastAPI
    Worker -- "Async 3-Step Pipeline (PIPELINE_MODEL)<br/>(PII Masked)" --> Groq
```

## What this design deliberately does not have

* **No browser-to-database path.** The Supabase Data API is disabled for app tables. Frontends (`apps/portal/`,
  `apps/admin/`, `@ccs/core`, `@ccs/ui`) talk to Supabase Local **only** for Auth and Storage using the Publishable
  key; every ticket read/write passes through `apps/backend/` ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)).
* **No database credentials in the worker.** The `packages/agents/` worker claims jobs and posts results exclusively
  over `apps/backend/` `/internal/jobs/*` endpoints ([ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md)).
* **No autonomous action.** Model outputs never advance or close a ticket lifecycle state; only a human reviewer does.
* **No AI in reporting & no SSE notifications in v1 MVP.** Deferred/cut per [ADR-0008](../decisions/0008-analytics-is-not-ai.md)
  and [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md).
