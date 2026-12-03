# Architecture

> How the pieces of the system relate and which unit of code owns each. The layout of the repository is
> [structure.md](../structure.md); the ticket lifecycle is [ticket-workflow.md](ticket-workflow.md); the wire format
> between components is [contracts.md](contracts.md).

Four components cooperate across four code units backed by **Supabase Local** (PostgreSQL, Auth, Storage) and **Groq**.

| # | Component | Owned by | Responsibility |
|---|---|---|---|
| 1 | **Citizen interface** — submission form (`react-leaflet`) and Ticket-ID tracking page | `client-web` (Next.js, Arabic RTL) | Collect a complete complaint, upload optional photos to Supabase Storage, submit to FastAPI, and track status. |
| 2 | **Orchestrator** — synchronous validation, queue hand-off, result routing | `backend` (FastAPI) + `agents` (sync validation call) | Verify JWTs for staff, enforce sync authority validation, enqueue jobs, claim/settle worker results, and route tickets. |
| 3 | **Analysis pipeline** — categorisation, severity, recommendations over a fixed LangGraph state machine | `agents` (standalone worker) | Poll FastAPI `/internal/jobs/*` and turn masked complaint text into structured triage outputs. |
| 4 | **Dashboard and workflow** — 3-screen operations UI (Queue + 4 KPIs, Detail & Verification, Maintenance Tasks) | `admin-web` (Next.js, English LTR) + `backend` (state machine, scoping, audit) | Authenticate staff via Supabase Auth, display AI recommendations, and record human decisions. |

## System flow

```mermaid
flowchart TB
    subgraph Frontends["Frontends (Next.js)"]
        Portal["Citizen Portal (client-web · Next.js + react-leaflet)<br/>Arabic-first RTL submit & Ticket-ID tracking"]
        Admin["Admin & Crew Dashboard (admin-web · Next.js)<br/>English LTR 3-screen triage, proof & verification"]
    end

    subgraph SupabaseLocal["Supabase Local (Docker)"]
        SupaAuth["Supabase Auth<br/>Seeded staff login → JWT"]
        SupaStorage["Supabase Storage<br/>complaints & proofs buckets"]
        Postgres[("PostgreSQL<br/>tickets, jobs, audit_log, user_profile")]
    end

    subgraph PythonCore["Python Core"]
        FastAPI["FastAPI Backend<br/>1. Verify Supabase JWT + CORS<br/>2. Sync AI Validation (PII Masked)<br/>3. State Machine & Audit Log<br/>4. /internal/jobs/* Queue API"]
        Worker["LangGraph Worker (agents/)<br/>Category → Severity → Recommendations"]
    end

    Groq["Groq LLM API<br/>(Strict Structured JSON)"]

    %% Frontend <-> Supabase Local (Auth & Storage only)
    Portal -- "1. Upload complaint photo" --> SupaStorage
    Admin -- "Login → JWT" --> SupaAuth
    Admin -- "Upload proof photo" --> SupaStorage

    %% Frontend <-> FastAPI (All Ticket & Business Logic)
    Portal -- "2. POST /complaints & GET /tracking/{id}" --> FastAPI
    Admin -- "API Calls + Bearer JWT<br/>(Queue, Approve, Assign, Verify)" --> FastAPI

    %% FastAPI <-> Supabase & Agents
    FastAPI -. "Verify JWT" .-> SupaAuth
    FastAPI -- "SQL Read/Write + Enqueue Job" --> Postgres
    FastAPI -- "Sync Consistency Check (SYNC_MODEL)" --> Groq

    %% Worker loop
    Worker -- "Claim Job & Post Result<br/>(/internal/jobs/*)" --> FastAPI
    Worker -- "Async 3-Step Pipeline (PIPELINE_MODEL)<br/>(PII Masked)" --> Groq
```

## What this design deliberately does not have

* **No browser-to-database path.** The Supabase Data API is disabled for app tables. Frontends talk to Supabase Local
  **only** for Auth and Storage; every ticket read/write passes through FastAPI ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)).
* **No database credentials in the worker.** The `agents` worker claims jobs and posts results exclusively over
  FastAPI's `/internal/jobs/*` endpoints ([ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md)).
* **No autonomous action.** Model outputs never advance or close a ticket lifecycle state; only a human reviewer does.
* **No AI in reporting & no SSE notifications in v1 MVP.** Deferred/cut per [ADR-0008](../decisions/0008-analytics-is-not-ai.md)
  and [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md).
