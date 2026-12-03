# Repository structure

> The four units of code, what each owns, and what may depend on what. Why this shape was chosen is
> [ADR-0002](decisions/0002-four-part-code-structure.md), [ADR-0011](decisions/0011-nextjs-for-both-frontends.md), and
> [ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md); how it runs locally and deploys later is
> [tech/deployment.md](tech/deployment.md).

```
citizen-complaint-system/
├── backend/       FastAPI application — the only holder of a Postgres DB credential
├── agents/        LangGraph analysis pipeline as an installable package, plus the worker entrypoint
├── client-web/    citizen portal (Next.js, Arabic-first RTL, react-leaflet)
├── admin-web/     staff dashboard (Next.js, English-only LTR, 3 MVP views)
├── supabase/      Supabase Local config, storage bucket rules, and seed scripts
├── docs/          this documentation set
└── .github/       CI workflows, issue and pull-request templates, code owners
```

## Ownership

| Unit | Owns | Must not |
|---|---|---|
| `backend` | FastAPI HTTP surface, Alembic migrations, Postgres persistence, ticket state machine, Supabase JWT verification, `user_profile` department/team scoping, `CORSMiddleware`, audit writes, job claiming (`/internal/jobs/*`), attachment count validation | Return analysis results it did not receive; trust a client-supplied department; hold the prompt text |
| `agents` | The Groq provider adapter (`SYNC_MODEL` / `PIPELINE_MODEL`), the prompt per step, PII masking, call and time budgets, LangGraph fixed state machine, standalone worker loop | Open a database connection; decide a lifecycle status; call the provider with unmasked text |
| `client-web` | Arabic-first RTL complaint form, `react-leaflet` pin drop, direct photo upload to Supabase Storage `complaints` bucket, Ticket-ID tracking page | Query Postgres directly; contain staff-facing code |
| `admin-web` | Supabase Auth staff login, English LTR 3-view dashboard (Department Queue + 4 KPI cards, Ticket Detail & Verification, Maintenance Tasks), direct proof upload to Supabase Storage `proofs` bucket | Query Postgres directly; contain citizen-facing code; bypass FastAPI for ticket state changes |

## Dependency direction

```
backend ──depends on──▶ agents          (path/workspace dependency)

client-web ──upload photo──▶ Supabase Local Storage (complaints bucket)
client-web ──POST /complaints, GET /tracking──▶ backend HTTP API

admin-web  ──login (JWT)──▶ Supabase Local Auth
admin-web  ──upload proof──▶ Supabase Local Storage (proofs bucket)
admin-web  ──API + Bearer JWT──▶ backend HTTP API (CORS enabled)

worker (agents) ──claim / renew / result / fail──▶ backend /internal/jobs/* (static shared secret)
```

Arrows are the only allowed direction. `agents` never imports `backend`. `client-web` and `admin-web` remain separate
Next.js apps with no shared workspace package required (shared Tailwind tokens or generated API types may be copied
cleanly).

## Boundaries worth stating explicitly

* **Postgres is reachable from `backend` only.** The Supabase auto-generated Data API is disabled; neither Next.js app
  nor the `agents` worker opens a database connection ([ADR-0003](decisions/0003-supabase-as-data-platform.md),
  [ADR-0004](decisions/0004-async-analysis-with-a-postgres-job-queue.md)).
* **Supabase Auth & Storage are reached directly by the Next.js apps.** `admin-web` obtains JWTs from Supabase Auth and
  passes `Authorization: Bearer <jwt>` to FastAPI; both frontends upload images directly to restricted Storage buckets
  ([ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md)).
* **The prompt text exists once**, in `agents`, including the prompt used by the synchronous consistency check that
  `backend` imports. Duplicating prompts in `backend` is forbidden.
