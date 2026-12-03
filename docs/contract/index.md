# Citizen Complaint System Contracts

This collection documents cross-layer responsibility ownership across the Citizen Complaint System architecture. Every cross-layer responsibility has exactly one contract specifying either single-layer ownership (`OoU`) or shared protocol adherence (`AoU`).

## Layers

- **0 — Database / Supabase:** PostgreSQL relational store, Supabase Auth identity service, and private Storage buckets (`complaints`, `proofs`).
- **1 — Backend FastAPI:** Python FastAPI HTTP API, Repository + Service layers, Alembic migrations, and `packages/agents` LangGraph pipeline.
- **2 — Frontend Next.js:** `apps/portal` and `apps/admin` Next.js applications sharing `@ccs/core` and `@ccs/ui`.

## Documents

- [AI Provider Routing and PII Masking](ai_provider_routing_and_pii_masking.md) — Routing sync/async Groq calls with strict enum schemas, quota budgets, and pre-outbound PII masking.
- [Direct Supabase Auth](direct_supabase_auth.md) — Acquiring and refreshing staff Bearer JWT sessions directly against Supabase Auth via the Publishable key.
- [Direct Supabase Storage Uploads](direct_supabase_storage_uploads.md) — Uploading citizen complaint photos (`complaints`) and crew proof photos (`proofs`) directly from browsers to Storage.
- [Error Truth Envelope](error_truth_envelope.md) — Representing and preserving structured failure truth across all layers via `{ code, field, violation, message, fix, retryable, details }`.
- [Postgres Data Access](postgres_data_access.md) — Executing all runtime SQL reads, writes, transactions, and Alembic migrations with the PostgREST Data API disabled.
- [Staff Department and Team Scoping](staff_department_and_team_scoping.md) — Verifying staff Bearer JWTs and enforcing server-side SQL `WHERE` scoping from `user_profile`.
- [Ticket Lifecycle and Audit](ticket_lifecycle_and_audit.md) — Enforcing legal ticket state transitions and writing append-only `audit_log` entries inside one atomic SQL transaction.
- [UI RBAC Presentation](ui_rbac_presentation.md) — Gating staff UI routes, navigation, and controls via CASL `@ccs/core/policies` strictly as UX presentation.
