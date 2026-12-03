# Notifications

> The dashboard's in-app notification service: what triggers it, who receives it, and how it reaches an open browser.
> Citizens receive nothing; they use the tracking page.

## Triggers

Exactly four events, each producing **one** notification per intended recipient and nothing else.

| Event | Recipients | Story |
|---|---|---|
| Ticket routed to a department (`Pending`) | Administrators/Reviewers of that department | [ADM-02](../product/user-stories/administrator-reviewer.md#adm-02) |
| Ticket moved to `Verifying` | Administrators/Reviewers of that department | [ADM-02](../product/user-stories/administrator-reviewer.md#adm-02) |
| Ticket assigned to a team (`In Progress`) | Members of that maintenance team | [MNT-02](../product/user-stories/maintenance.md#mnt-02) |
| Proof rejected (back to `In Progress`) | Members of that maintenance team | [MNT-05](../product/user-stories/maintenance.md#mnt-05) |

Notification rows are written in the same transaction as the transition that caused them, so an action and its
notification can never disagree ([ticket-workflow.md](ticket-workflow.md#state-machine)). Because teams are groups of
individual accounts, "the team is notified" means one row per member, each attributable when read back.

## Delivery

Server-Sent Events from the backend, one stream per open dashboard, plus an unread badge and mark-as-read.

The choice is between SSE, polling, and the platform's own realtime feature:

* **SSE** — near-real-time, honours the rule that browsers never reach the database, needs no extra vendor, and maps
  trivially onto four known events. Chosen.
* Polling every 15–30 s is simpler and survives any proxy, but the story asks staff to act *without refreshing*, and a
  30-second delay on a `Critical` ticket is a visible miss.
* The vendor's realtime feature reads Postgres changes directly, which would need row-level policies to avoid exposing
  columns and would contradict the access rule.

### Constraints that must be built in, not discovered

Verified against the host's own documentation:

1. **Streams are capped at 15 minutes and are closed after 5 minutes with no data transferred.** So the backend sends a
   comment heartbeat at least every 5 minutes, and the client reconnects when the connection ends. Reconnect is normal,
   not an error state.
2. Native `EventSource` cannot set custom request headers. That is acceptable here because the session is a same-origin
   cookie ([access-control.md](access-control.md#session-and-cross-request-forgery)) and the stream is read-only; it does
   mean the custom-header CSRF rule does not apply to this endpoint and it must not mutate anything.
3. Any buffering proxy between browser and service silently kills the stream. The response must set
   `Cache-Control: no-store` and `X-Accel-Buffering: no`.
4. The client re-fetches unread state from the notification table after reconnecting, so an event missed during a
   disconnect is not lost. The stream is a signal, not the source of truth.

A long-maintained helper library for this is unmaintained since 2021; use native `EventSource` in the dashboard and no
wrapper on the server beyond the framework's streaming response.

## UI surface

An unread-count badge in the dashboard header, a dropdown list of recent notifications, and mark-as-read on open or on
click. Notification content is a short line plus a link to the ticket. Nothing in the notification body carries
citizen identity beyond what the recipient's department scope already allows.
