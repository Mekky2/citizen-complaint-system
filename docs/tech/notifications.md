# Notifications (Deferred to v1.1)

> **Status: Deferred to v1.1 per [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md).**
> In v1 MVP, staff use a manual **Refresh** button on the Department Queue and Maintenance Tasks tables, and no
> `notification` table or SSE endpoint is built. This design specification is retained intact for v1.1 implementation.

## Planned v1.1 Triggers

Exactly four events, each producing **one** notification per intended recipient:

| Event | Recipients | Story |
|---|---|---|
| Ticket routed to a department (`Pending`) | Administrators/Reviewers of that department | [ADM-02](../product/user-stories/administrator-reviewer.md#adm-02) |
| Ticket moved to `Verifying` | Administrators/Reviewers of that department | [ADM-02](../product/user-stories/administrator-reviewer.md#adm-02) |
| Ticket assigned to a team (`In Progress`) | Members of that maintenance team | [MNT-02](../product/user-stories/maintenance.md#mnt-02) |
| Proof rejected (back to `In Progress`) | Members of that maintenance team | [MNT-05](../product/user-stories/maintenance.md#mnt-05) |

## Planned v1.1 Delivery (SSE)

* Write notification rows inside the same transaction as the triggering lifecycle transition.
* Deliver via Server-Sent Events (`GET /notifications/stream`) with periodic comment heartbeats (< 5 min),
  `Cache-Control: no-store`, `X-Accel-Buffering: no`, and unread re-fetch on reconnect.
* Citizens never receive in-app notifications; they use the tracking page.
