# 0010 — One deployment environment

- **Status:** Refined by [0012](0012-supabase-local-and-auth-storage-boundaries.md) — local-first demo (`supabase start` + local services) for v1, with **Railway** designated as the single future production environment
- **Date:** 2026-11-01
- **Plan reference:** Phase 0, task 0.1

## Context

The original plan promised three environments driven by Git events — dev on merge to `main`, staging on an `-rc` tag,
production on a release tag — and the deploy workflow implements that shape. What actually exists is one database
project and one paid host, with a free tier that permits two active database projects and pauses an idle one after a
week. A staging environment that shares production's database is a name, not a safety mechanism.

## Decision

**One environment.** One database project, one host, two services. CI runs tests; a merge to `main` deploys. Tag-driven
staging and production releases are removed from the process documents until a second environment genuinely exists.

## Consequences

* A bad deploy is immediately visible, and migrations run against live data. Rollback is redeploying the previous
  version plus a written-downward migration — not repointing an environment.
* Migrations execute at service start under a database advisory lock, because code and schema in one environment must
  never be a deploy apart ([data-platform.md](../tech/data-platform.md#migrations)).
* No preview deployment for pull requests, so interface work is reviewed in the diff and then on the running instance.
  That is a real loss for design review and it is accepted, not hidden.
* The seed data and migration work that a staging database would have required is gone: nobody maintains two copies, and
  a dormant test database cannot be paused mid-demo.
* **Trigger to revisit:** a second consumer of the system, real citizen traffic, or a release that would be expensive to
  get wrong. At that point the two-project free ceiling is the constraint, and a paid plan becomes the actual decision.
