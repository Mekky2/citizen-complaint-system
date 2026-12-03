# Decisions and assumptions log

> The running list of rulings that are too small for an architecture record but still bind the work. Anything meeting
> all three ADR tests gets its own numbered file — see [README.md](README.md). "Source" says how a value arrived:
> confirmed by the project owner, delegated to design, or still an assumption.

## Product and domain decisions

| # | Decision | Source |
|---|---|---|
| D1 | Model processing status is separate from ticket lifecycle status; a finished analysis maps to `Pending`. | Confirmed |
| D2 | `Verifying` sits between `In Progress` and `Done`. | Confirmed |
| D3 | A complaint whose content does not match its chosen authority is declined. | Confirmed; enforced synchronously — [ADR-0005](0005-synchronous-validation-fail-closed.md) |
| D4 | Call and timeout limits follow published defaults and are configurable, never hard-coded. | Delegated to design; restated in [ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md) |
| D5 | Citizens track by Ticket ID; in-app notification is dashboard-only (and deferred to v1.1). | Confirmed; refined by [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| D6 | Photo attachments are optional. | Confirmed |
| D7 | ~~The knowledge base is developer-maintained.~~ **Superseded** — retrieval cut from v1. [ADR-0007](0007-cut-rag-from-v1.md) | Superseded 2026-11-01 |
| D8 | Extra PII handling beyond the masking middleware is not a priority. | Confirmed — masking is a compliance boundary, [ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md) |
| D9 | Rejected proof returns the ticket to `In Progress`. | Confirmed |
| D10 | No blocker reporting for maintenance teams. | Confirmed |
| D11 | The same reviewer may assign and verify one ticket. | Confirmed |
| D12 | Supabase Local is the data platform for v1; Postgres Data API is disabled; frontends call Supabase Auth & Storage directly while all ticket/DB logic goes through FastAPI. | Updated 2026-12-03 — [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |
| D13 | Category is a problem type *within* a department, not a second copy of the department list. | Confirmed 2026-11-01 |
| D14 | Severity is `Critical`, `High`, `Medium`, `Low`. `Weak` retired; `Unclassified` is set only on pipeline failure. | Confirmed 2026-11-01 |
| D15 | `Received` is a lifecycle status: stored, queued, not yet analysed. Excluded from the reviewer queue. | Confirmed 2026-11-01 — [ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md) |
| D16 | Citizens have no accounts, ever in v1. The Ticket ID is the only handle. | Confirmed 2026-11-01 |
| D17 | Maintenance teams are groups of individual accounts; a team is never a shared login. | Confirmed 2026-11-01 |
| D18 | ~~Notifications are delivered by Server-Sent Events in v1.~~ **Deferred to v1.1** — manual refresh in v1 MVP. | Updated 2026-12-03 — [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| D19 | The portal (`apps/portal`) is Arabic-first right-to-left; the dashboard (`apps/admin`) is English-only left-to-right and isolates foreign-direction content. | Confirmed 2026-11-01 · reaffirmed 2026-12-03 — [localization.md](../tech/localization.md) |
| D20 | Recommendations are always generated in English; categories and severities are stored as keys. | Confirmed 2026-11-01 · reaffirmed 2026-12-03 |
| D21 | Names and national ID numbers are masked before **every** model call, including the synchronous one. | Confirmed 2026-11-01 |
| D22 | National IDs are validated structurally using a 14-digit format and valid birth-date check (no mod-11 check-digit warning in v1); [CIT-05](../product/user-stories/citizen.md#cit-05) says "recorded", not "verified". | Updated 2026-12-03 — [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| D23 | Departments and categories are seeded database rows, not enumerations in code. | Confirmed 2026-11-01 |
| **D24** | Both `apps/portal` (`@ccs/portal`) and `apps/admin` (`@ccs/admin`) use **Next.js 16**; SolidStart is dropped. | Confirmed 2026-12-03 — [ADR-0011](0011-nextjs-for-both-frontends.md), [ADR-0014](0014-shared-core-ui-mantine-effect-zod-biome.md) |
| **D25** | Citizen location capture uses `react-leaflet` for pin coordinates (`lat`/`lon`) plus an optional manual address/landmark text field; no external reverse-geocoder in v1. | Confirmed 2026-12-03 — [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| **D26** | The v1 baseline taxonomy is locked at 4 departments × 4 categories (16 categories) in [taxonomy.md](../tech/taxonomy.md). | Confirmed 2026-12-03 |
| **D27** | Groq model selection uses two env vars: `SYNC_MODEL` (fast model for sync check) and `PIPELINE_MODEL` (stronger model for async steps). | Confirmed 2026-12-03 — [ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md) |
| **D28** | Staff roles, department scope, and team membership live in a seeded `user_profile` table (`1:1` with `auth.users.id`); Super Admin account CRUD UI is deferred to v1.1. | Confirmed 2026-12-03 — [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md), [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| **D29** | `apps/admin` ships with exactly 3 views in v1 MVP (Department Queue with 4 KPI cards, Ticket Detail & Verification, Maintenance Tasks); dedicated analytics, live map, PDF/Excel exports, SLA gauges, and crew chat are out of scope. | Confirmed 2026-12-03 — [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md) |
| **D30** | Frontend monorepo uses Turbo (`^2.11.13`) + Bun (`1.4.4`) + Biome (`2.6.9`) replacing ESLint/oxlint/Prettier; shared code lives in `@ccs/core` and `@ccs/ui`. | Confirmed 2026-12-03 — [ADR-0014](0014-shared-core-ui-mantine-effect-zod-biome.md) |
| **D31** | Zod v4 (`4.6.7`) handles boundary parsing/branding and Effect v4 (`4.2.0`) handles typed async workflows and `Data.TaggedError` channels via `decodeWithZod`. | Confirmed 2026-12-03 — [ADR-0014](0014-shared-core-ui-mantine-effect-zod-biome.md) |
| **D32** | Mantine UI (`9.8.3`) + CSS Modules + logical CSS properties replace Tailwind; all `@mantine/*` and `lucide-react` imports are isolated behind `@ccs/ui/base`. | Confirmed 2026-12-03 — [ADR-0014](0014-shared-core-ui-mantine-effect-zod-biome.md) |
| **D33** | `apps/backend` enforces Repository + Service Clean Architecture; legacy `database/` directory is removed in favor of `supabase/` + `apps/backend/alembic/`. | Confirmed 2026-12-03 — [ADR-0014](0014-shared-core-ui-mantine-effect-zod-biome.md) |

## Assumptions

| # | Assumption | Status |
|---|---|---|
| A1 | `Dismissed` is terminal. | Assumption |
| A2 | `In Progress` begins when a reviewer assigns a team. | Assumption |
| A3 | Required fields: description, authority, location (`lat`/`lon`), name, national ID. | Assumption |
| A4 | Photo limits: JPEG/PNG, 5 images max (validated by FastAPI), 5 MB each (enforced by bucket). | Confirmed — [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |
| A5 | Proof rejection carries a short note. | Assumption, confirmed in workflow |
| A6 | Marking a task Completed requires at least one proof item (photo or written completion report). | Assumption |
| A7 | The tracking page shows only status, category and timestamps (plus decline reason if `Declined`). | Assumption |
| A8 | Reviewers may set category and severity manually on flagged tickets. | Derived from [ADM-04](../product/user-stories/administrator-reviewer.md#adm-04) |
| A9 | ~~One cloud database project is enough for now.~~ **Superseded** — Supabase Local (Docker) is used for v1 demo. | Superseded 2026-12-03 — [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |
| A10 | ~~Four departments and roughly twenty categories.~~ **Resolved** — locked to 4 departments × 4 categories (16 total). | Resolved 2026-12-03 — [taxonomy.md](../tech/taxonomy.md) |
| A11 | The Groq free tier is adequate for local development and demo traffic (~50 tickets/day across 2 models). | Valid for demo; paid tier required for production — see [OQ-3](open-questions.md) |
| A12 | ~~Recompressed photos remain acceptable.~~ **Deferred** — raw images stored within 5 MB bucket limit for v1 local demo. | Deferred 2026-12-03 — [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |
| A13 | ~~Weighted mod-11 check digit.~~ **Deferred** — basic 14-digit format + date check used in v1. | Deferred 2026-12-03 — [D22](#product-and-domain-decisions) |
