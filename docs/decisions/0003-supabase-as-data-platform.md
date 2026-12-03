# 0003 — Supabase as the data platform

- **Status:** Accepted — refined by [0012](0012-supabase-local-and-auth-storage-boundaries.md) (Supabase Local for v1 demo; Supabase Auth & Storage called directly by frontends while Postgres remains backend-only)
- **Date:** 2026-10-27 · revised 2026-11-01
- **Plan reference:** Phase 0

## Context

The system needs a relational store for tickets and lifecycle history, object storage for citizen photos and proof of
work, and — as originally planned — vector search for a knowledge base. The team is six people under a deadline with
near-zero budget, and one of the plan's exit criteria was "a test file uploads and downloads".

## Decision

Use a hosted Supabase project: PostgreSQL for all relational data, Storage for all files, reached only through the
FastAPI backend. The vendor's auto-generated Data API is disabled, so no client can query the database directly.

## Why this over alternatives

| Option | Why not |
|---|---|
| Self-managed PostgreSQL | The cheapest database that is free is also the one that costs a developer their weekends: backups, TLS, upgrades and a place to run it. The free always-on compute options that remain all need a card and idle-reclaim risk. |
| A separate object store plus a separate database | Two services, two sets of credentials, two failure modes, for a system whose storage needs are one bucket. |
| SQLite / embedded | The job queue relies on `FOR UPDATE SKIP LOCKED`, and two services plus a future second reader need a server. |

## Consequences

* Local development needs internet access and a connection string; the free project **pauses after a week without
  activity**, so a dormant project looks like an outage.
* The plan's free tier allows **60 database connections**, which shapes the whole architecture: the worker is denied a
  credential partly so a 10-second model call can never occupy a pooled connection. This constraint is documented as a
  rule in [data-platform.md](../tech/data-platform.md#connection-discipline), not left as an incident to discover.
* Vector search is **not used in v1** — the knowledge base is cut
  ([0007](0007-cut-rag-from-v1.md)) — so pgvector is not enabled and the embeddings vendor that decision implied is not
  purchased. Re-enabling both is the v1.1 change.
* Schema changes are versioned migrations merged through pull requests; nobody edits tables in the vendor dashboard.
* File storage breaks the "everything through the backend" rule for a reason: see
  [0009](0009-storage-and-retention.md).
