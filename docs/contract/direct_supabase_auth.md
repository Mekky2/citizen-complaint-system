# Direct Supabase Auth

- **Description:** Acquiring, refreshing, and terminating staff authentication sessions directly against Supabase Auth using `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and attaching `Authorization: Bearer <access_token>` to staff API requests; excludes server-side JWT verification, `is_active` checks, and department/team authorization.
- **Ownership:** OoU — Frontend Next.js (Layer 2).
- **Reason:** Letting `apps/admin` authenticate directly against Supabase Auth eliminates custom `argon2id` password hashing, `HttpOnly` cookie sessions, and CSRF middleware in v1 MVP (Development complexity + Maintainability). Trade-off: staff tokens originate outside FastAPI, so the API must independently verify every JWT signature and load staff scope from Postgres.

## References

- [Staff Department and Team Scoping](staff_department_and_team_scoping.md) — verifies the Bearer JWT signature and resolves authoritative `role`, `department_id`, and `team_id`.
- [Postgres Data Access](postgres_data_access.md) — ensures a valid Supabase session never grants direct browser queries against PostgreSQL.

## How To Do It

Initialize Supabase Auth solely through `@ccs/core` using the Publishable key (`sb_publishable_...`), never legacy `anon` keys. Send the access token only in the `Authorization` header to explicit CORS-allowed backend origins, never in URLs or logs.
