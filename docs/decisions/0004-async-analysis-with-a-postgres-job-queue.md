# 0004 — Synchronous validation, asynchronous analysis, Postgres job queue

- **Status:** Accepted
- **Date:** 2026-11-01
- **Plan reference:** Phases 0, 2, 3

## Context

A submission must return a Ticket ID immediately ([CIT-08](../product/user-stories/citizen.md#cit-08)), while analysis
was budgeted at up to 60 seconds of model calls. Holding an HTTP request open that long fails on mobile networks and
proxy timeouts, and a request whose completion depends on a third-party provider cannot be promised to a citizen.
At the same time free always-on Python hosting effectively no longer exists: the plausible free tiers either spin down
after idle or are not free at all, so a background worker implies a small paid plan.

## Decision

Split the pipeline in two and put the seam in the database.

1. The **API performs validation synchronously** — deterministic field rules plus the authority-consistency model call
   under a 5-second timeout — then stores the ticket as `Received`, enqueues a job, and returns the Ticket ID.
2. A **separate worker process** runs categorisation, severity and recommendations, writing its result back through the
   API.
3. The queue is a **`job` table claimed with `SELECT … FOR UPDATE SKIP LOCKED`**, with a 90-second lease and two
   attempts. No broker, no extension, no second service.
4. **The API performs the claim on the worker's behalf** over an internal endpoint. The worker holds no database
   credential, so the claim transaction — which must be short — is not the worker's problem.

## Why this over alternatives

| Option | Why not |
|---|---|
| Fully synchronous submit | A 60-second request in front of a citizen, duplicate tickets on refresh, and a free tier that spins down mid-request. |
| Fully asynchronous including validation | Citizens receive Ticket IDs for complaints that are obviously invalid, and [CIT-09](../product/user-stories/citizen.md#cit-09)'s "correct and resubmit" becomes a discovery on a tracking page rather than a correction at the form. |
| The vendor's queue extension | Its long-polling read holds a server connection — the one resource capped at 60 on this plan. |
| A Python-native queue on list/notify | Notification rides session state, which the pooler configuration makes fragile. |
| Redis with a task framework | A second provider, its own secrets and its own command ceiling, for a system that already runs Postgres. |
| A serverless function for the worker | That runtime is TypeScript-only, which excludes the pipeline, and its CPU and wall-clock limits sit badly against model calls. |

## Consequences

* Two services to run instead of one, and a small fixed monthly cost with a card attached.
* The queue is just a table: inspectable and re-runnable with SQL, restart-safe. Writing claim, heartbeat and retry
  logic is our job — roughly a hundred lines that are tested directly.
* Polling adds a second or two before a ticket is picked up, which is invisible to a citizen whose ticket is already
  `Received`.
* **A ticket can be unassessed for a short window**, which is why `Received` exists as a lifecycle status and why an
  unassessed ticket is kept out of the reviewer queue ([ticket-workflow.md](../tech/ticket-workflow.md#queue-visibility)).
* A crash mid-ticket is recovered by lease expiry, so "stuck" has a bounded duration and a destination — parked after
  two attempts, flagged for a person.
* The worker depends on the API being up to claim work or report results; a deploy pauses analysis rather than losing it.
