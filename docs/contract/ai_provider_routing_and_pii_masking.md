# AI Provider Routing and PII Masking

- **Description:** Routing synchronous consistency checks (`SYNC_MODEL`) and asynchronous worker steps (`PIPELINE_MODEL`) to Groq with strict JSON-schema `enum` outputs, call/time budgets, and pre-outbound masking of citizen names and Egyptian national IDs; excludes raw PII persistence and ticket lifecycle status writes.
- **Ownership:** OoU — Backend FastAPI (Layer 1).
- **Reason:** Centralizing provider calls inside one server-side adapter (`packages/agents`) keeps provider keys off clients, prevents unmasked PII from leaving the system, and enforces the ~50 tickets/day two-model free-tier ceiling (Security + Scalability). Trade-off: synchronous validation fails closed if Groq errors or times out; accepted to keep misrouted complaints out of queues.

## References

- [Postgres Data Access](postgres_data_access.md) — holds raw citizen PII in Postgres and persists worker outputs returned via internal job endpoints.
- [Ticket Lifecycle and Audit](ticket_lifecycle_and_audit.md) — maps pipeline `Completed`/`Failed` results into visible `Pending` lifecycle states.

## How To Do It

Mask citizen names and national IDs before every outbound LLM request, including the 5 s synchronous check. Enforce fixed LangGraph `StateGraph` steps without tool-calling loops, use offline replay fixtures in CI, and never let the standalone worker hold database credentials.
