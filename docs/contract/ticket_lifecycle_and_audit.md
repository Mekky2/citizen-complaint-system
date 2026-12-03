# Ticket Lifecycle and Audit

- **Description:** Validating all ticket lifecycle transitions (`Received`, `Declined`, `Pending`, `Approved`, `Dismissed`, `In Progress`, `Verifying`, `Done`), mapping internal worker job outcomes to visible statuses, enforcing proof/note preconditions, and inserting an append-only `audit_log` row within the same atomic SQL transaction; excludes UI action visibility and internal worker lease states.
- **Ownership:** OoU — Backend FastAPI (Layer 1).
- **Reason:** Coupling state-machine validation and `audit_log` persistence in one server-side transaction prevents illegal transitions (such as skipping verification) and ensures no status change ever lacks an immutable audit entry (Security + Maintainability). Cost paid: clients cannot assume optimistic state success and must await server confirmation.

## References

- [Postgres Data Access](postgres_data_access.md) — provides the sole database transaction boundary used for atomic updates.
- [AI Provider Routing and PII Masking](ai_provider_routing_and_pii_masking.md) — produces `Completed`/`Failed` job results consumed by this state machine.

## How To Do It

Validate `(from_status, to_status, actor_role)` and transition preconditions (e.g., proof required for `Verifying`, rejection note required for `Verifying -> In Progress`) in the backend domain service, then update `ticket` and insert into `audit_log` in one transaction.
