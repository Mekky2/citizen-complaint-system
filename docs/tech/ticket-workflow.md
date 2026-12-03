# Ticket workflow

> The single home for ticket lifecycle states, the state machine, and the mapping between model output and ticket
> status. Category and severity values are defined in [analysis-pipeline.md](analysis-pipeline.md), not here.

There are two separate status layers. Mixing them is the most common way this design gets implemented wrong.

## 1. Processing status (internal)

Exists only between the Orchestrator and the pipeline. Never shown to a citizen or a reviewer.

| Status | Meaning |
|---|---|
| `Queued` | Job stored, waiting for a worker to claim it. |
| `Processing` | A worker holds a lease and is running the pipeline. |
| `Completed` | Pipeline finished with category, severity and recommendations. |
| `Failed` | Could not finish: retry limit reached, repeated tool failure, or the lease expired twice. |

## 2. Ticket lifecycle status (visible)

| Status | Set by | Meaning |
|---|---|---|
| `Received` | Backend, at submission | Stored and queued, **not yet analysed**. Terminal for the citizen's view only until analysis lands. |
| `Declined` | Orchestrator | Validation refused the complaint (missing data, or content that does not match the chosen authority), with a reason. Terminal; never enters a queue. |
| `Pending` | Orchestrator | Analysed and routed to a department; waiting for a reviewer decision. |
| `Approved` | Reviewer | Accepted as legitimate; waiting for a team assignment. |
| `Dismissed` | Reviewer | Invalid or duplicate. Terminal. |
| `In Progress` | Reviewer, on team assignment | A maintenance team is working. Also the destination of a rejected proof. |
| `Verifying` | Maintenance team | Proof uploaded; waiting for a reviewer to confirm. |
| `Done` | Reviewer | Proof confirmed; closed. |

Happy path `Received → Pending → Approved → In Progress → Verifying → Done`.
Rework loop `Verifying → In Progress`, which can repeat until a reviewer confirms.
Terminal `Declined`, `Dismissed`, `Done`.

## State machine

Enforced in `backend`, not in the UI. Every transition writes an audit entry ([access-control.md](access-control.md#audit-log)).

| From | To | Actor | Trigger | Story |
|---|---|---|---|---|
| — | `Received` | Backend | Valid submission stored, job enqueued | [CIT-08](../product/user-stories/citizen.md#cit-08) |
| — | `Declined` | Orchestrator | Synchronous validation fails | [CIT-09](../product/user-stories/citizen.md#cit-09) |
| `Received` | `Pending` | Orchestrator | Processing `Completed`, or `Failed` with the manual-review flag | enabler |
| `Pending` | `Approved` | Reviewer | Approve | [ADM-07](../product/user-stories/administrator-reviewer.md#adm-07) |
| `Pending` | `Dismissed` | Reviewer | Dismiss | [ADM-07](../product/user-stories/administrator-reviewer.md#adm-07) |
| `Approved` | `In Progress` | Reviewer | Assign a maintenance team | [ADM-08](../product/user-stories/administrator-reviewer.md#adm-08) |
| `In Progress` | `Verifying` | Maintenance team | Mark **Completed** with at least one proof item | [MNT-04](../product/user-stories/maintenance.md#mnt-04) |
| `Verifying` | `Done` | Reviewer | Confirm proof | [ADM-12](../product/user-stories/administrator-reviewer.md#adm-12) |
| `Verifying` | `In Progress` | Reviewer | Reject proof, with a short note | [ADM-13](../product/user-stories/administrator-reviewer.md#adm-13) |

Anything not in this table is an invalid transition and must be rejected server-side — including `Received → Done` and
`Pending → Verifying`.

## Mapping from processing status

| Processing result | Lifecycle result |
|---|---|
| `Completed` | `Pending`, routed to the department chosen at submission. |
| `Failed` | `Pending`, flagged **Needs manual review**, severity `Unclassified`. A reviewer sets category and severity by hand ([ADM-04](../product/user-stories/administrator-reviewer.md#adm-04)). Partial results are kept. |
| Validation failure (before any pipeline call) | `Declined` with a human-readable reason. |

## Queue visibility

A ticket in `Received` is **not** listed in the reviewer queue. Reason: the queue is ordered so that the most urgent
work appears first ([ADM-03](../product/user-stories/administrator-reviewer.md#adm-03)), and an unassessed ticket has
no severity to order by. Reviewers see a ticket only once it has a severity, or once it has failed and carries the
manual-review flag.

The trade-off, stated so it is not discovered later: a ticket whose job is stuck invisible to staff. The mitigation is
the queue's own depth — a job that exhausts its two attempts is parked and surfaces as `Pending` flagged for manual
review, so "stuck" has a bounded duration and a human destination. See
[analysis-pipeline.md](analysis-pipeline.md#failure-and-retry-budget).

## What citizens see

The tracking page reveals lifecycle status, category and timestamps — nothing else ([CIT-10](../product/user-stories/citizen.md#cit-10)).
`Declined` shows its reason. A ticket returned to `In Progress` after rejected proof shows `In Progress`, not the
rejection history. Lookup rules and the Ticket ID format are in [access-control.md](access-control.md#ticket-ids).
