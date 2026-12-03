# Staff Department and Team Scoping

- **Description:** Verifying Supabase Bearer JWT signatures and expiry, checking `user_profile.is_active`, resolving authoritative `role`, `department_id`, and `team_id` from the verified `sub` claim, and applying mandatory SQL `WHERE` scoping on all staff reads and mutations; excludes client-side UI visibility rules and Supabase Auth login flows.
- **Ownership:** OoU — Backend FastAPI (Layer 1).
- **Reason:** Deriving department and team scope strictly server-side from the verified JWT `sub` prevents forged headers, tampered query parameters, or stale client state from exposing another department's tickets or another crew's tasks (Security vetoes client filtering). Cost paid: every staff request incurs a server profile check and scoped SQL query; accepted as non-negotiable tenant isolation.

## References

- [Direct Supabase Auth](direct_supabase_auth.md) — supplies the Bearer JWT that this contract verifies.
- [UI RBAC Presentation](ui_rbac_presentation.md) — mirrors role capabilities for UX only without replacing this enforcement.

## How To Do It

Verify every `Authorization: Bearer` token with `SUPABASE_JWT_SECRET`, reject inactive profiles (`401`/`403`), and inject `department_id` (`reviewer`) or `team_id` (`maintenance`) filters into every repository query — never trust scope IDs sent by the client.
