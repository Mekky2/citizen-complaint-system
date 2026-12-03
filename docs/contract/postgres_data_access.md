# Postgres Data Access

- **Description:** Executing all runtime PostgreSQL reads, writes, transactions, `FOR UPDATE SKIP LOCKED` job claims, and Alembic 3NF schema migrations; excludes Supabase Auth session endpoints and direct browser binary uploads to Storage buckets.
- **Ownership:** OoU — Backend FastAPI (Layer 1).
- **Reason:** Disabling the Supabase PostgREST Data API (`[api] enabled = false`) and keeping `DATABASE_URL` plus `SUPABASE_SECRET_KEY` exclusively in FastAPI guarantees no client or standalone worker can bypass sync validation, scoping, or audit invariants (Security + Maintainability). Cost paid: every frontend read/write and worker job update requires a FastAPI endpoint; accepted for strict gateway control.

## References

- [Ticket Lifecycle and Audit](ticket_lifecycle_and_audit.md) — owns the atomic state-machine and `audit_log` writes executed through this gateway.
- [Staff Department and Team Scoping](staff_department_and_team_scoping.md) — supplies the SQL `WHERE` constraints applied to staff queries.

## How To Do It

Route all SQL through FastAPI's Repository + Service layers and keep transactions short — never hold a database transaction open across an outbound Groq LLM call. Author every schema change as an Alembic migration in strict 3NF.
