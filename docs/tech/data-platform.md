# Data platform

> Where data lives and how it is reached: **Supabase Local** (PostgreSQL, Auth, Storage), connection discipline,
> migrations, and file storage. What the schema *means* is in [ticket-workflow.md](ticket-workflow.md) and
> [taxonomy.md](taxonomy.md); how it runs is [deployment.md](deployment.md).

The v1 platform is **Supabase Local** running in Docker (`supabase start`), providing PostgreSQL, Auth, and Storage
with zero cloud setup ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)).

## Entities

All application tables live in PostgreSQL and are created by Alembic migrations in `backend/`:

| Table | Holds | Notes |
|---|---|---|
| `department` | The 4 municipal authorities | Seeded from [taxonomy.md](taxonomy.md). |
| `category` | 16 problem types (4 per department) | Seeded from [taxonomy.md](taxonomy.md); classifier constrained to ticket's department. |
| `user_profile` | Staff role (`reviewer` / `maintenance`), `department_id`, `team_id`, `is_active` | Linked `1:1` to Supabase `auth.users.id`; seeded for v1 MVP (no citizen accounts). |
| `maintenance_team` | Field crews belonging to one department | Grouped people; never a shared login ([D17](../decisions/log.md)). |
| `ticket` | Complaint payload, optional `address_text`, lifecycle status, AI outputs, `needs_manual_review` | `rag_context` column exists and stays `null` in v1. |
| `attachment` | Stored object reference (citizen photo or proof photo) | `object_key`, `mime_type`, `bytes`, `kind` (`citizen` / `proof`), `uploaded_by`. |
| `job` | Asynchronous analysis queue | Ticket reference, processing status, `attempts`, `lease_expires_at`, `lease_token`, `last_error`. Claimed via `FOR UPDATE SKIP LOCKED`. |
| `audit_log` | Every lifecycle decision | Append-only; written in the same transaction as the state change. |

No `pgvector`, no `knowledge_document` ([ADR-0007](../decisions/0007-cut-rag-from-v1.md)), and no `notification` table
in v1 MVP ([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)).

## Connection discipline

* **Only `backend` opens database connections.** The `agents` worker holds no database credential and communicates via
  `/internal/jobs/*` ([ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md)).
* **No browser-to-Postgres queries.** Frontends do not use the Supabase PostgREST Data API for application tables.
* Transactions stay short — claim, write, release — and never stay open across Groq LLM calls.

## Migrations & seeding

Alembic migrations live in `backend/alembic/` and apply cleanly against a fresh `supabase start` instance. Seed scripts
populate the 4 departments, 16 categories ([taxonomy.md](taxonomy.md)), sample maintenance teams, and demo staff
accounts in Supabase Auth + `user_profile`.

## Attachments (Storage)

Direct browser uploads to Supabase Local Storage buckets keep binary traffic off FastAPI
([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)):

| Bucket | Who uploads | Bucket-level constraints | API-level constraints |
|---|---|---|---|
| `complaints` | Anonymous citizens (`client-web`) | `image/jpeg`, `image/png`, max 5 MB per file | Max 5 keys per complaint validated in `POST /complaints` |
| `proofs` | Authenticated maintenance crew (`admin-web`) | `image/jpeg`, `image/png`, max 5 MB per file | At least 1 proof item (photo or report text) required on `In Progress → Verifying` |

* Object keys are client-generated UUID paths (`complaints/<uuid>.jpg`, `proofs/<uuid>.jpg`) for the local demo.
* Server-minted signed upload URLs, private-bucket signed read URLs, and ingest recompression are deferred until
  public production ([OQ-7](../decisions/open-questions.md)).

## Backups and durability

Out of scope for the v1 local demo ([OQ-8](../decisions/open-questions.md)). Before promoting to Railway production,
enable managed database backups and storage retention policies.
