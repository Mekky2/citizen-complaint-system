# Architecture

> How the pieces of the system relate and which unit of code owns each. The layout of the repository is
> [structure.md](../structure.md); the ticket lifecycle is [ticket-workflow.md](ticket-workflow.md); the wire format
> between components is [contracts.md](contracts.md).

Four components cooperate. Each belongs to exactly one unit of code, and the boundary in the "owned by" column is the
boundary the rest of these documents assume.

| # | Component | Owned by | Responsibility |
|---|---|---|---|
| 1 | **Citizen interface** — submission form and Ticket-ID tracking page | `client-web` | Collect a complete, valid complaint. Show status. No accounts, no notifications. |
| 2 | **Orchestrator** — synchronous validation, queue hand-off, result routing | `backend` (HTTP path) + `agents` (the validation call itself) | Accept or refuse a submission, then make sure every accepted ticket is analysed and routed. Its rules are in [ticket-workflow](ticket-workflow.md) and [analysis-pipeline](analysis-pipeline.md). |
| 3 | **Analysis pipeline** — categorisation, severity, recommendations over a fixed graph | `agents` | Turn a complaint's text into the classification a reviewer acts on. |
| 4 | **Dashboard and workflow** — department queue, triage actions, maintenance tasks, verification, notifications, reporting | `admin-web` (UI) + `backend` (state, rules, audit) | Hold the human decisions and the state machine that records them. |

## Flow of one ticket

```
citizen browser ──POST /complaints──▶ backend ──validation call──▶ agents (LLM adapter)
                                          │
                              accepted: store ticket (status Received)
                              + enqueue job, return Ticket ID
                                          │
worker ◀──claim job on its behalf── backend ◀──┘
  │  analysis: category → severity → recommendations
  └──results──▶ backend ──▶ status Pending, routed to department queue, audit entry
                                          │
reviewer (admin-web) ──approve/dismiss/assign──▶ lifecycle advances
maintenance team ──proof + Completed──▶ Verifying ──confirm/reject──▶ Done / back to In Progress
```

Citizen photos never pass through the API: the backend mints an upload URL, the browser sends bytes to storage, and
the backend confirms and validates the object. Details in [data-platform.md](data-platform.md#attachments).

## What this design deliberately does not have

* **No browser-to-database path.** Every read and write of ticket data goes through the API. Storage is the single
  documented exception, because signed direct upload and public-read objects are the only workable way to move
  25 MB of phone photos on a small host. [ADR-0003](../decisions/0003-supabase-as-data-platform.md)
* **No model in the reporting path.** Analytics are computed from ticket rows in SQL so the numbers can be checked by
  hand. [ADR-0008](../decisions/0008-analytics-is-not-ai.md)
* **No autonomous action.** Nothing the model produces changes a ticket's lifecycle; only a person does.
* **No citizen-side notifications.** In-app notification is a dashboard feature. Citizens use the tracking page.

## Consequences

The dashboard is a thin client over a state machine that lives in `backend`. The pipeline is a worker that cannot open
a database connection and cannot survive a provider outage on its own — the synchronous validation step can. Both facts
are decisions, not accidents: [ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md) and
[ADR-0005](../decisions/0005-synchronous-validation-fail-closed.md).
