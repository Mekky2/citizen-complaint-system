# Access control

> Who can sign in, what they may do, how tokens and CORS work, and how citizen inputs and audit trails are handled.
> Lifecycle transitions live in [ticket-workflow.md](ticket-workflow.md); this document is the gate in front of them.

## Roles

Staff accounts live in **Supabase Auth** (`auth.users`) paired `1:1` with a seeded **`user_profile`** table managed by
Alembic migrations in `apps/backend/alembic/` (`database/` removed), holding `role`, `department_id`, `team_id`, and
`is_active` ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)). Public registration is disabled. Super Admin account-management UI (`SUP-01`–`SUP-03`) is deferred to v1.1
([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)); v1 MVP seeds staff accounts directly.

| Role | Scope | May | May not |
|---|---|---|---|
| **Administrator / Reviewer** (`reviewer`) | One `department_id` | Read their department's tickets (excluding `Received`); approve, dismiss, assign a team, confirm proof, reject proof with a note; override category/severity on flagged tickets | Read or mutate another department's tickets |
| **Maintenance team member** (`maintenance`) | One `team_id` inside one department | Read tasks assigned to their team; upload proof; mark a task `Completed` (`In Progress → Verifying`) | See or mutate other teams' tasks or reviewer actions |
| *(Super Administrator — deferred v1.1)* | System-wide | Manage staff accounts via UI in v1.1 | Approve/verify tickets |

* A Reviewer may both assign and verify the same ticket ([ADM-14](../product/user-stories/administrator-reviewer.md#adm-14), [D11](../decisions/log.md)).
* **Server-side scoping:** `department_id` and `team_id` are always loaded from `user_profile` using the verified JWT's
  `sub` claim and applied inside SQL queries — never trusted from client parameters.

## Authentication and CORS

Because `apps/portal/` and `apps/admin/` run as two separate Next.js 16 applications alongside `apps/backend/` (FastAPI):

* `apps/admin/` initializes Supabase Auth via `@ccs/core` using `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...` — never legacy `anon` keys), signs users in, and
  attaches `Authorization: Bearer <access_token>` to every staff API request.
* `apps/backend/` verifies the JWT signature and expiry using `SUPABASE_JWT_SECRET`, checks `user_profile.is_active`,
  resolves staff context in the Service/Repository layer, and holds `SUPABASE_SECRET_KEY` (`sb_secret_...` — never legacy
  `service_role` keys) for privileged backend Supabase calls.
* `apps/backend/` configures `CORSMiddleware` with an explicit origin allowlist (`apps/portal/` at `:3000` and
  `apps/admin/` at `:3001` locally, or Railway origins in production) rather than `*` with credentials.
* Custom `argon2id` password hashing, `HttpOnly` session cookies, and custom-header CSRF middleware are not needed with
  Bearer-token auth ([ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)).

## Identity fields

Egyptian national ID numbers are validated **structurally** as a 14-digit number encoding century digit (`2` or `3`),
valid `YYMMDD` birth date, and valid governorate code (`[23]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{7}` plus
calendar-date check).

* No mod-11 check-digit warning or cross-language test vector suite is required in v1 MVP ([D22](../decisions/log.md),
  [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)).
* [CIT-05](../product/user-stories/citizen.md#cit-05) records the ID without civil-registry verification
  ([OQ-4](../decisions/open-questions.md)).
* Citizen names and national IDs are masked before **every** outbound Groq request ([D21](../decisions/log.md)).

## Ticket IDs

`ticket_id` is 8 random characters from an unambiguous alphabet (no `0`/`O`, no `1`/`I`/`L`), generated server-side on
insert with a unique index and collision retry. It is the sole handle for anonymous citizen tracking; sorting uses
timestamps.

## Public endpoints

* Invalid payloads (missing required fields, bad 14-digit ID format, unknown department, > 5 attachments) are rejected
  with `422` **before** any Groq LLM call runs.
* `GET /tracking/{ticket_id}` returns status, category, timestamps (and `decline_reason` if `Declined`) only, with a
  single neutral response shape for unknown or malformed IDs.
* Cloudflare Turnstile CAPTCHA and multi-tier IP/ID rate limiting are deferred for the local demo
  ([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)) and should be re-enabled before public Railway
  launch.

## Audit log

One append-only `audit_log` table (created in `apps/backend/alembic/`) written explicitly in `apps/backend/`'s service
layer **inside the same transaction** as every lifecycle state change: `actor_id` (or `system`), `ticket_id`,
`from_status`, `to_status`, `note`, `created_at`.
