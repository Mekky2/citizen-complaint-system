# Implementation plan

> **Version 4.0 · 2026-12-03 · Status: accepted for v1 MVP build.** Re-scoped for the AI Agents training-track
> deadline per [ADR-0011](decisions/0011-nextjs-for-both-frontends.md),
> [ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md),
> [ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md), and
> [ADR-0014](decisions/0014-shared-core-ui-mantine-effect-zod-biome.md): Turbo + Bun + Biome monorepo (`apps/portal/`,
> `apps/admin/`, `packages/core/`, `packages/ui/`, `apps/backend/`, `packages/agents/`), Mantine 9 + Effect v4 + Zod v4,
> Supabase Local for Postgres/Auth/Storage, locked 16-category taxonomy, and lean 3-screen admin UI while preserving
> 100% of the LangGraph agent pipeline and human-in-the-loop workflow. Story IDs live in
> [product/user-stories/README.md](product/user-stories/README.md).

## 1. Scope

**In scope (v1 MVP):**
* **AI Agents core (`packages/agents/` + `apps/backend/` Orchestrator):** synchronous fail-closed authority consistency
  check (`SYNC_MODEL`), PII masking before every model call, Postgres `job` queue (`FOR UPDATE SKIP LOCKED`),
  standalone worker loop, LangGraph fixed state machine (`PIPELINE_MODEL`) producing enum-constrained category, severity,
  and English recommendations, call/time budgets, loop guard, circuit breaker, `Needs manual review` fallback, offline
  replay fixtures, and PII-boundary test.
* **Citizen portal (`apps/portal/`, Next.js 16 Arabic-first RTL):** built on `@ccs/core` + `@ccs/ui` (Mantine 9
  `DirectionProvider`, `/pvc`, `/states`, `/styling`), complaint form with `react-leaflet` pin drop (+ optional manual
  landmark text), basic 14-digit National ID structural/date validation, optional direct photo upload to Supabase Local
  Storage, Ticket ID confirmation, and Ticket-ID tracking page.
* **Staff dashboard (`apps/admin/`, Next.js 16 English LTR):** built on `@ccs/core` + `@ccs/ui`, Supabase Auth login
  (seeded accounts), 3 views only — Department Queue (with 4 simple KPI cards and Status/Severity filters), Ticket
  Detail & Verification (with AI Agent card, manual override on failure, Approve/Dismiss/Assign, Confirm/Reject proof,
  Google Maps link, audit trail, `AppBidiText` bidi isolation), and Maintenance Tasks (team-scoped list + proof upload
  + Mark Completed).
* **Local-first runtime:** Supabase Local (Docker) + `apps/backend/` FastAPI (Repository + Service) + standalone
  `packages/agents/` worker + Turbo/Bun Next.js apps (`apps/portal/` & `apps/admin/`), with Railway documented as the
  future production target.

**Out of scope / Deferred to v1.1 by decision:**
* Policy citations / RAG knowledge base ([ADR-0007](decisions/0007-cut-rag-from-v1.md))
* AI-generated analytics ([ADR-0008](decisions/0008-analytics-is-not-ai.md)) and dedicated Reporting page (`ADM-15`, [ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md))
* Super Admin account management CRUD UI (`SUP-01..03`, [ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md))
* Real-time SSE notifications (`ADM-02`, `MNT-02`, [ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md))
* Citizen accounts ([D16](decisions/log.md)), photo analysis, crew blocker reporting ([D10](decisions/log.md))
* Reverse-geocoding ([D25](decisions/log.md)), National ID mod-11 check-digit warning ([D22](decisions/log.md)), Cloudflare
  Turnstile & complex rate-limiting, signed upload URLs & ingest recompression ([ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md)),
  and Stitch prototype extras (live map view, PDF/Excel exports, SLA gauges, 9-stage stepper, crew chat).

## 2. Roadmap

| Phase | Name | Stories | Depends on |
|---|---|---|---|
| 0 | Foundation, Supabase Local & Taxonomy Seed | enabler | — |
| 1 | Seeded Staff Auth, JWT Verification & Scoping | enabler (`SUP-01..03` deferred) | 0 |
| 2 | Citizen Portal: Submission (`apps/portal/`) | CIT-01..08 | 0 |
| 3 | Orchestrator: Validation, Queue & Routing (`apps/backend/`) | CIT-09 | 0, 2 |
| 4 | Analysis Pipeline (`packages/agents/` — Core Track Deliverable) | enabler for ADM-03..05 | 0, 3 |
| 5 | Department Dashboard & Triage (`apps/admin/`) | ADM-01, 03..09 | 1, 3, 4 |
| 6 | Maintenance Execution | MNT-01, 03, 04 | 5 |
| 7 | Verification & Closure | ADM-10..14, MNT-05 | 6 |
| 8 | Citizen Tracking | CIT-10 | 2, 3 |
| 9 | Quality, Testing & Demo Readiness | all active (27) | 0..8 |

| Milestone | Phases | Outcome |
|---|---|---|
| M1 Local Platform Standing | 0, 1 | Supabase Local running, schema + 16-category taxonomy + staff seeded, JWT scoping verified |
| M2 Submit-to-Agent Pipeline | 2, 3, 4 | Citizen submits via `react-leaflet` portal; sync check runs; worker classifies & generates recommendations |
| M3 Human-in-the-Loop Workflow | 5, 6, 7 | English 3-screen dashboard completes triage, assignment, proof upload, verification, and rework loop |
| M4 End-to-End Demo Release | 8, 9 | Citizen tracking verified, agent eval + PII tests passing, local demo script ready |

```mermaid
flowchart LR
  P0[0 Foundation & Seed] --> P1[1 Auth & Scoping]
  P0 --> P2[2 Citizen Submit]
  P2 --> P3[3 Orchestrator]
  P3 --> P4[4 Analysis Pipeline]
  P1 --> P5[5 Admin Dashboard]
  P3 --> P5
  P4 --> P5
  P5 --> P6[6 Maintenance]
  P6 --> P7[7 Verification]
  P2 --> P8[8 Citizen Tracking]
  P3 --> P8
  P7 --> P9[9 Quality & Demo]
  P8 --> P9
```

## 3. Phases

### Phase 0 — Foundation, Supabase Local & Taxonomy Seed

**Objective:** stand up the Turbo+Bun+Biome monorepo and `uv` Python units locally with Supabase Local, migrations, and seeded reference data.

| Task | Description |
|---|---|
| 0.1 | Scaffold the monorepo units — `apps/portal/` (Next.js 16), `apps/admin/` (Next.js 16), `packages/core/` (`@ccs/core`: Effect v4 + Zod v4 + typed `Env` + `@ccs/core/i18n`), `packages/ui/` (`@ccs/ui`: Mantine 9 tokens + `/pvc`, `/states`, `/styling` primitives), `apps/backend/` (FastAPI Repository+Service), and `packages/agents/` (`ccs-agents` installable Python package + worker) — under Turbo + Bun + Biome v2 and `uv` + `hatchling`, with **Supabase Local** (`supabase/`). |
| 0.2 | Configure **Supabase Local** (`bunx supabase start --agent no`): disable Data API exposure (`[api] enabled = false`), provision `complaints` and `proofs` storage buckets, and retrieve Publishable (`sb_publishable_...`) and Secret (`sb_secret_...`) keys via `bunx supabase status --agent no -o env` (no legacy `anon`/`service_role` keys; [ADR-0012](decisions/0012-supabase-local-and-auth-storage-boundaries.md)). |
| 0.3 | Create strict 3NF Alembic migrations exclusively in `apps/backend/alembic/` (`database/` removed): `department`, `category`, `user_profile` (linked 1:1 to `auth.users.id`), `maintenance_team`, `ticket`, `attachment`, `job`, `audit_log`. Include lifecycle enum (with `Received`) and processing enum (`Queued`, `Processing`, `Completed`, `Failed`). No `pgvector`, no `knowledge_document`, no `notification` table in v1. |
| 0.4 | Seed the locked 4-department × 4-category (16 categories) taxonomy from [taxonomy.md](tech/taxonomy.md) and sample maintenance teams + staff accounts (`reviewer` and `maintenance` roles) in Supabase Local Auth and `user_profile`. |
| 0.5 | Set up request logging, `CORSMiddleware` allowlist (`apps/portal/` and `apps/admin/` origins), `audit_log` helper, and centralized typed `Env` SSOT modules (`pydantic-settings` in `apps/backend/` & `packages/agents/`; `@ccs/core/env` in Next.js) for `SYNC_MODEL`, `PIPELINE_MODEL`, timeouts, call limits, lease/attempt counts, Supabase keys/JWT secret, and internal worker secret. |

**Exit:** `bunx supabase start --agent no`, `apps/backend/` FastAPI, `packages/agents/` worker, and `turbo run dev` (`apps/portal/` + `apps/admin/`) boot locally; migrations and seed data apply cleanly from an empty database; `bun run check` passes; a test photo uploads to `complaints`.

### Phase 1 — Seeded Staff Auth, JWT Verification & Scoping

**Objective:** authenticate seeded staff via Supabase Auth and enforce department/team isolation in `apps/backend/`.
**Stories:** enabler (`SUP-01..03` CRUD UI deferred to v1.1 per [ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md)).

| Task | Description |
|---|---|
| 1.1 | Implement Supabase Auth email/password login in `apps/admin/` via `@ccs/core` (using `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) and pass `Authorization: Bearer <access_token>` on all `apps/backend/` staff requests. |
| 1.2 | Implement `apps/backend/` JWT verification dependency (validates token against `SUPABASE_JWT_SECRET`, resolves `user_profile` by `sub`, rejects missing/invalid/disabled users). |
| 1.3 | Enforce role (`reviewer` vs. `maintenance`), `department_id`, and `team_id` scoping server-side in every Repository SQL query ([access-control.md](tech/access-control.md#roles)). |

**Exit:** automated integration tests prove a Water reviewer cannot read or mutate an Electricity ticket, and a maintenance user can only access tasks assigned to their own team.

### Phase 2 — Citizen Portal: Submission (`apps/portal/`)

**Objective:** accessible Arabic-first RTL Next.js 16 form built with `@ccs/core` (Effect v4 + Zod v4 + `@ccs/core/i18n`) and `@ccs/ui` (Mantine 9 `/pvc`, `/states`, `/styling`) producing a complete submission and Ticket ID.
**Stories:** CIT-01..08. **Depends on:** Phase 0. **Reference:** [contracts.md](tech/contracts.md), [frontend-typing-and-stack.md](tech/frontend-typing-and-stack.md), [frontend-ui-architecture.md](tech/frontend-ui-architecture.md).

| Task | Description | Stories |
|---|---|---|
| 2.1 | Responsive Arabic-first RTL Next.js shell (`<html dir="rtl" lang="ar">`, Mantine 9 `DirectionProvider`, logical CSS properties, `@ccs/core/i18n` English toggle) using `@ccs/ui` `/pvc` + `/states` + `/styling` components. | [CIT-01](product/user-stories/citizen.md#cit-01) |
| 2.2 | Free-text complaint description field. | [CIT-02](product/user-stories/citizen.md#cit-02) |
| 2.3 | Authority dropdown populated dynamically from the seeded `department` table via FastAPI. | [CIT-03](product/user-stories/citizen.md#cit-03) |
| 2.4 | Location capture via **`react-leaflet`** pin drop / browser GPS (`lat`, `lon`) plus optional manual street/landmark text (no reverse-geocoder; [D25](decisions/log.md)). | [CIT-04](product/user-stories/citizen.md#cit-04) |
| 2.5 | Citizen name and 14-digit Egyptian National ID fields with basic structural/birth-date validation (no mod-11 check-digit warning; [D22](decisions/log.md)). | [CIT-05](product/user-stories/citizen.md#cit-05) |
| 2.6 | Optional photo upload (up to 5 JPEG/PNG images, ≤ 5 MB each) directly to Supabase Local Storage `complaints` bucket with preview/removal; keys sent in `POST /complaints`. | [CIT-06](product/user-stories/citizen.md#cit-06) |
| 2.7 | Client and server required-field validation returning clear messages in the request language before any LLM call. | [CIT-07](product/user-stories/citizen.md#cit-07) |
| 2.8 | `POST /complaints`: store as `Received`, generate 8-char Ticket ID, enqueue `job`, return `201` with Ticket ID. Handle `409` (validation decline with reason) and `503` (fail-closed consistency outage). | [CIT-08](product/user-stories/citizen.md#cit-08) |

**Exit:** invalid payloads fail before touching Groq; valid submissions upload photos to `complaints`, create a `Received` ticket, enqueue a job, and display the 8-character Ticket ID.

### Phase 3 — Orchestrator

**Objective:** validate synchronously, mask PII, manage Postgres job leases, and route results into department queues.
**Stories:** CIT-09. **Depends on:** 0, 2.

| Task | Description | Stories |
|---|---|---|
| 3.1 | Submission schema validation (including attachment count ≤ 5 and seeded department check) and transactional ticket + job creation. | enabler |
| 3.2 | Synchronous authority-consistency check via `packages/agents/` adapter (`SYNC_MODEL`), 5 s hard timeout, **fail closed** (`503` on provider error, `409` with citizen-facing decline reason on mismatch). | [CIT-09](product/user-stories/citizen.md#cit-09) |
| 3.3 | Middleware: structured logging, PII masking before every outbound LLM call, transient retry only, call/time budgets ([analysis-pipeline.md](tech/analysis-pipeline.md#budgets)), loop guard, circuit breaker. | enabler |
| 3.4 | Internal worker endpoints (`/internal/jobs/claim`, `renew`, `result`, `fail`) authenticated by static shared secret, using `FOR UPDATE SKIP LOCKED` and 90 s leases. | enabler |
| 3.5 | Result routing: `Completed` → `Pending`; `Failed` (after 2 attempts) → `Pending` flagged **Needs manual review** with severity `Unclassified` and partial outputs preserved. Write `audit_log`. | [CIT-03](product/user-stories/citizen.md#cit-03) |

**Exit:** a Water complaint submitted to Electricity returns `409` with a clear reason; a simulated Groq outage returns `503` without creating a ticket; a failed worker job lands in `Pending` flagged for manual review.

### Phase 4 — Analysis Pipeline (`packages/agents/` — Core Track Deliverable)

**Objective:** deterministic, guarded LangGraph state machine transforming masked complaint text into structured triage outputs.
**Stories:** enabler for ADM-03, 04, 05. **Depends on:** 0, 3.

| Task | Description | Stories |
|---|---|---|
| 4.1 | Single Groq provider adapter reading `SYNC_MODEL` and `PIPELINE_MODEL` from env, enforcing timeouts, token accounting, strict `json_schema`, and mandatory PII masking. | enabler |
| 4.2 | Categorisation node returning one category key constrained dynamically to the chosen department's 4 seeded keys ([taxonomy.md](tech/taxonomy.md)). | enabler |
| 4.3 | Severity node returning `Critical`, `High`, `Medium`, or `Low` (`Unclassified` reserved for pipeline failure). | [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) |
| 4.4 | Recommendations node returning 2–5 short actionable lines **in English**, without citations ([ADR-0007](decisions/0007-cut-rag-from-v1.md), [D20](decisions/log.md)). | [ADM-05](product/user-stories/administrator-reviewer.md#adm-05) |
| 4.5 | Fixed sequential LangGraph `StateGraph` (typed state, no tool-calling agent loops; [ADR-0006](decisions/0006-langgraph-as-state-machine-not-agent-loop.md)) plus standalone worker runner (`uv run python -m ccs_agents.worker`). | enabler |
| 4.6 | Success and failure result contracts including all `failure_reason` enum values. | [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) |
| 4.7 | Offline record-and-replay evaluation fixtures + deterministic **PII-boundary unit test** asserting zero raw citizen names or national IDs ever reach the outbound HTTP transport. | enabler |

**Exit:** replayed eval fixtures validate strictly against contracts; forced errors degrade cleanly to `Failed` without crashing the worker; PII-boundary test passes and fails when masking is bypassed.

### Phase 5 — Department Dashboard & Triage (`apps/admin/`, English LTR)

**Objective:** lean 3-screen English Next.js 16 dashboard built on `@ccs/core` (Effect v4 + Zod v4 API client) and `@ccs/ui` (Mantine 9 `/pvc`, `/states`, `/styling`) centered on human-in-the-loop triage.
**Stories:** ADM-01, 03..09. **Depends on:** 1, 3, 4.

| Task | Description | Stories |
|---|---|---|
| 5.1 | **Department Queue view:** department-scoped ticket table (excluding `Received`), sorted by severity (`Critical` → `High` → `Unclassified` → `Medium` → `Low`), with 4 simple count KPI cards, Status + Severity filters, and a manual Refresh button. | [ADM-01](product/user-stories/administrator-reviewer.md#adm-01), [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) |
| 5.2 | Manual-review badge (`Needs manual review`) and inline category/severity override controls on flagged tickets. | [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) |
| 5.3 | **Ticket Detail view:** complaint text rendered via `@ccs/ui` `AppBidiText` (`dir="auto"` bidi isolation), citizen photos, Google Maps coordinate link (`https://www.google.com/maps?q=lat,lon`), citizen name/ID, compact audit log, and **AI Agent Recommendations card** (no fake confidence percentages, no citation UI). | [ADM-05](product/user-stories/administrator-reviewer.md#adm-05), [ADM-06](product/user-stories/administrator-reviewer.md#adm-06) |
| 5.4 | Reviewer actions: Approve (`Pending → Approved`), Dismiss (`Pending → Dismissed`), and Team Assignment (`Approved → In Progress`), all enforced by `apps/backend/`'s Service/Repository state machine and logged in `audit_log`. | [ADM-07](product/user-stories/administrator-reviewer.md#adm-07), [ADM-08](product/user-stories/administrator-reviewer.md#adm-08), [ADM-09](product/user-stories/administrator-reviewer.md#adm-09) |

**Exit:** invalid transitions are rejected `400/409` by FastAPI; every accepted transition writes an `audit_log` row; Arabic complaint descriptions render cleanly inside the English LTR UI via `AppBidiText`.

### Phase 6 — Maintenance Execution

**Stories:** MNT-01, 03, 04. **Depends on:** 5.

| Task | Description | Stories |
|---|---|---|
| 6.1 | **Maintenance Tasks view:** table scoped server-side to the signed-in user's `team_id`, showing location (+ Google Maps link), description, severity, and any prior rejection note. | [MNT-01](product/user-stories/maintenance.md#mnt-01) |
| 6.2 | Proof upload directly to Supabase Local Storage `proofs` bucket and/or written completion report text. | [MNT-03](product/user-stories/maintenance.md#mnt-03) |
| 6.3 | Mark Completed (`In Progress → Verifying`), requiring at least one proof item (photo or report) and recording the individual user ID in `audit_log`. No blocker statuses ([D10](decisions/log.md)). | [MNT-04](product/user-stories/maintenance.md#mnt-04) |

**Exit:** crew members see only their team's tasks; submitting proof transitions the ticket to `Verifying` and surfaces the proof to the department reviewer.

### Phase 7 — Verification & Closure

**Stories:** ADM-10..14, MNT-05. **Depends on:** 6.

| Task | Description | Stories |
|---|---|---|
| 7.1 | Filter `Verifying` tickets in the Department Queue and display uploaded proof photo/report on Ticket Detail. | [ADM-10](product/user-stories/administrator-reviewer.md#adm-10), [ADM-11](product/user-stories/administrator-reviewer.md#adm-11) |
| 7.2 | Confirm proof (`Verifying → Done`) — the sole path to closure. | [ADM-12](product/user-stories/administrator-reviewer.md#adm-12) |
| 7.3 | Reject proof with mandatory short note (`Verifying → In Progress`), displaying the note on the crew's Maintenance Tasks view so they can re-upload proof and resubmit. | [ADM-13](product/user-stories/administrator-reviewer.md#adm-13), [MNT-05](product/user-stories/maintenance.md#mnt-05) |
| 7.4 | Verify via test that the same reviewer may both assign and verify a ticket ([ADM-14](product/user-stories/administrator-reviewer.md#adm-14)), and that every rejection/resubmission is kept in `audit_log`. | [ADM-14](product/user-stories/administrator-reviewer.md#adm-14) |

**Exit:** rework loop (`Verifying → In Progress → Verifying → Done`) works repeatably with full audit history.

### Phase 8 — Citizen Tracking

**Stories:** CIT-10. **Depends on:** 2, 3.

| Task | Description | Stories |
|---|---|---|
| 8.1 | Tracking page in `apps/portal/` (Arabic-first RTL + English toggle via `@ccs/core/i18n` + `@ccs/ui`): enter 8-char Ticket ID to query `GET /tracking/{ticket_id}`. | [CIT-10](product/user-stories/citizen.md#cit-10) |
| 8.2 | Render all lifecycle statuses accurately (`Received`, `Pending`, `Approved`, `In Progress`, `Verifying`, `Done`, `Declined` with reason, `Dismissed`). | [CIT-10](product/user-stories/citizen.md#cit-10), [CIT-09](product/user-stories/citizen.md#cit-09) |
| 8.3 | Return status, category, and timestamps only (no citizen PII, no internal rejection notes); return one neutral not-found shape for unknown or malformed IDs. | enabler |

**Exit:** every lifecycle transition is reflected accurately on the tracking page without leaking internal or personal fields.

### Phase 9 — Quality, Testing & Demo Readiness

**Stories:** all 27 active MVP stories. **Depends on:** 0..8.

| Task | Description |
|---|---|
| 9.1 | CI quality gates running across all units (`biome check .`, `turbo run build`, `uv run pytest`, `uv run ruff check`, `uv run mypy`): Biome lint/format, Next.js/package builds, state machine guards, department/team isolation, JWT enforcement, budget/timeout/loop-guard/circuit-breaker/lease-expiry tests, offline LLM replay, and PII-boundary test. |
| 9.2 | End-to-end demo rehearsal covering: happy path (`Received → Done`), `Declined` at sync validation (`409`), `Dismissed`, pipeline failure (`Needs manual review` + manual override), and proof-rejection rework loop. |
| 9.3 | Local quick-start script/README (`bunx supabase start --agent no` + `apps/backend/` FastAPI + `packages/agents/` worker + `turbo run dev` for `apps/portal/` + `apps/admin/`) and Railway deployment checklist (repo-root Docker build context) for future production promotion. |

**Exit:** all automated tests and Biome/Turbo builds pass; full 5-scenario demo runs cleanly from a fresh `bunx supabase start --agent no`.

## 4. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Groq outage or rate limit | Citizens cannot submit (`503`, fail-closed) | Accepted in [ADR-0005](decisions/0005-synchronous-validation-fail-closed.md); two-tier `SYNC_MODEL`/`PIPELINE_MODEL` splits load (~50 tickets/day); offline fixtures protect CI |
| Wrong category or severity | Misprioritised work | Human review on every ticket; manual override on flagged tickets; eval fixture suite (4.7) |
| Worker crash or step failure | Ticket stuck invisible in `Received` | 90 s lease expiry + max 2 attempts → automatically parks and surfaces as `Pending` + `Needs manual review` |
| Anonymous storage abuse (if exposed publicly) | Storage fill on public internet | Acceptable for local demo; before Railway production launch, restore signed uploads and rate limits ([OQ-7](decisions/open-questions.md)) |
| Arabic text inside English dashboard | Bidi punctuation/layout scrambling | Wrap user-supplied text in `@ccs/ui` `AppBidiText` (`dir="auto"` / `<bdi>`) and strip bidi override characters ([localization.md](tech/localization.md)) |

## Traceability

All 33 permanent story IDs are preserved; **27 are active in v1 MVP** and **6 are explicitly deferred to v1.1** per
[ADR-0013](decisions/0013-mvp-scope-trim-for-agent-focus.md).

| Story | Summary | v1 Status | Phase | Tasks |
|---|---|---|---|---|
| [CIT-01](product/user-stories/citizen.md#cit-01) | Accessible Arabic-first form | Active | 2 | 2.1 |
| [CIT-02](product/user-stories/citizen.md#cit-02) | Free-text description | Active | 2 | 2.2 |
| [CIT-03](product/user-stories/citizen.md#cit-03) | Authority dropdown | Active | 2, 3 | 2.3, 3.5 |
| [CIT-04](product/user-stories/citizen.md#cit-04) | Location (`react-leaflet` pin + optional text) | Active | 2 | 2.4 |
| [CIT-05](product/user-stories/citizen.md#cit-05) | Name and 14-digit national ID (recorded) | Active | 2 | 2.5 |
| [CIT-06](product/user-stories/citizen.md#cit-06) | Optional photo attachments | Active | 2 | 2.6 |
| [CIT-07](product/user-stories/citizen.md#cit-07) | Required-field alerts | Active | 2 | 2.7 |
| [CIT-08](product/user-stories/citizen.md#cit-08) | Ticket ID on submit | Active | 2 | 2.8 |
| [CIT-09](product/user-stories/citizen.md#cit-09) | Declined with a reason | Active | 3, 8 | 3.2, 8.2 |
| [CIT-10](product/user-stories/citizen.md#cit-10) | Track by Ticket ID, incl. `Received` | Active | 8 | 8.1..8.3 |
| [SUP-01](product/user-stories/administrator-reviewer.md#sup-01) | Manage admin/reviewer accounts | **Deferred (v1.1)** | — | Seeded in 0.4 |
| [SUP-02](product/user-stories/administrator-reviewer.md#sup-02) | Manage crew accounts | **Deferred (v1.1)** | — | Seeded in 0.4 |
| [SUP-03](product/user-stories/administrator-reviewer.md#sup-03) | Assign departments via UI | **Deferred (v1.1)** | — | Seeded in 0.4; enforced in 1.3 |
| [ADM-01](product/user-stories/administrator-reviewer.md#adm-01) | Department dashboard | Active | 5 | 5.1 |
| [ADM-02](product/user-stories/administrator-reviewer.md#adm-02) | In-app SSE notification | **Deferred (v1.1)** | — | Manual refresh in 5.1 |
| [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) | Severity, four levels | Active | 4, 5 | 4.3, 5.1 |
| [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) | Needs manual review | Active | 3, 4, 5 | 3.5, 4.6, 5.2 |
| [ADM-05](product/user-stories/administrator-reviewer.md#adm-05) | Recommendations, no citations | Active | 4, 5 | 4.4, 5.3 |
| [ADM-06](product/user-stories/administrator-reviewer.md#adm-06) | Full complaint details | Active | 5 | 5.3 |
| [ADM-07](product/user-stories/administrator-reviewer.md#adm-07) | Approve or dismiss | Active | 5 | 5.4 |
| [ADM-08](product/user-stories/administrator-reviewer.md#adm-08) | Assign a crew | Active | 5 | 5.4 |
| [ADM-09](product/user-stories/administrator-reviewer.md#adm-09) | Live status view | Active | 5 | 5.1, 5.4 |
| [ADM-10](product/user-stories/administrator-reviewer.md#adm-10) | Verifying queue | Active | 7 | 7.1 |
| [ADM-11](product/user-stories/administrator-reviewer.md#adm-11) | Review proof | Active | 7 | 7.1 |
| [ADM-12](product/user-stories/administrator-reviewer.md#adm-12) | Confirm and close | Active | 7 | 7.2 |
| [ADM-13](product/user-stories/administrator-reviewer.md#adm-13) | Reject with note | Active | 7 | 7.3 |
| [ADM-14](product/user-stories/administrator-reviewer.md#adm-14) | Same role assigns and verifies | Active | 7 | 7.4 |
| [ADM-15](product/user-stories/administrator-reviewer.md#adm-15) | Dedicated reporting & charts | **Deferred (v1.1)** | — | 4 basic KPI cards in 5.1 |
| [MNT-01](product/user-stories/maintenance.md#mnt-01) | Receive assigned tasks | Active | 6 | 6.1 |
| [MNT-02](product/user-stories/maintenance.md#mnt-02) | Assignment SSE notification | **Deferred (v1.1)** | — | Manual refresh in 6.1 |
| [MNT-03](product/user-stories/maintenance.md#mnt-03) | Upload proof | Active | 6 | 6.2 |
| [MNT-04](product/user-stories/maintenance.md#mnt-04) | Mark Completed | Active | 6 | 6.3 |
| [MNT-05](product/user-stories/maintenance.md#mnt-05) | Rejection note and resubmit | Active | 7 | 7.3, 7.4 |
