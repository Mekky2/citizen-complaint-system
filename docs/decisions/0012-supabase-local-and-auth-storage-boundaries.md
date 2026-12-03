# 0012 — Supabase Local for Postgres, Auth, and Storage; local-first demo with Railway as future host

- **Status:** Accepted — refines [0003](0003-supabase-as-data-platform.md), supersedes upload/recompression rules in [0009](0009-storage-and-retention.md), and supersedes cloud-first deployment in [0010](0010-one-environment.md)
- **Date:** 2026-12-03
- **Plan reference:** Phases 0, 1, 2, 6, 9

## Context

The v3 design required hosted Supabase, custom `argon2id` password hashing and `HttpOnly` cookie sessions with CSRF
middleware in FastAPI, server-minted signed upload URLs with image recompression, and cloud deployment on day one.
For a time-boxed AI Agents course submission, building bespoke auth, CSRF, image recompression, and cloud DevOps steals
effort from the LangGraph pipeline and worker reliability.

## Decision

1. **Run Supabase Local (`supabase start` via Docker)** for all v1 development and the course demo — providing local
   PostgreSQL, Supabase Auth, and Supabase Storage on localhost. If promoted to production later, the deployment target
   is **Railway** (continuing to use Supabase for Postgres/Auth/Storage).
2. **Use Supabase Auth + Bearer JWTs for staff authentication.** `admin-web` signs staff in against Supabase Auth and
   sends `Authorization: Bearer <supabase_jwt>` to FastAPI. FastAPI verifies the JWT signature using the Supabase JWT
   secret, enforces explicit `CORSMiddleware` allowlists, and reads `role`, `department_id`, and `team_id` from a
   seeded `user_profile` table (`1:1` with `auth.users.id`). Custom `argon2id` auth, session cookies, CSRF headers, and
   single-origin static bundle serving are removed.
3. **Allow direct browser uploads to restricted Supabase Storage buckets.**
   - `client-web` uploads optional citizen photos directly to a restricted `complaints` bucket (bucket-level MIME and
     5 MB size limits; FastAPI validates the attachment count ≤ 5 on `POST /complaints`).
   - `admin-web` (authenticated maintenance crew) uploads proof photos directly to a `proofs` bucket.
   - Server-minted signed upload URLs and image recompression at ingest are deferred.
4. **Keep FastAPI as the sole business-logic and database gateway for tickets.** Neither frontend queries Postgres
   directly via the Supabase Data API. Every complaint submission, tracking lookup, lifecycle transition, department
   scoping check, and audit log entry goes through FastAPI.

## Consequences

* Eliminates custom auth/CSRF/presign/recompression boilerplate and cloud billing blockers ([OQ-10](open-questions.md))
  for v1.
* Preserves the strict separation between frontends and ticket business logic: the synchronous AI validation check,
  PII masking, Postgres `job` queue (`FOR UPDATE SKIP LOCKED`), state machine, and audit trail all remain enforced
  server-side in FastAPI and `agents/`.
* **Pre-production hardening note:** Before exposing the system on the public internet (e.g., on Railway), re-evaluate
  signed upload URLs and private-bucket signed read URLs ([OQ-7](open-questions.md)).
