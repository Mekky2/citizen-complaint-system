# 0001 — One repository, trunk-based development

- **Status:** Accepted (repository layout **superseded by [0002](0002-four-part-code-structure.md)**; environment count
  **superseded by [0010](0010-one-environment.md)**)
- **Date:** 2026-10-27 · revised 2026-11-01
- **Plan reference:** Phase 0

## Context

Six developers working in parallel on a system whose parts must stay contract-compatible: an API, an analysis pipeline,
and two user interfaces that consume the same ticket model.

## Decision

1. A single repository holds all code and all documentation.
2. Trunk-based development: a protected `main`, short-lived branches under three days, squash merges, no long-lived
   `develop`.
3. Branch names and commit messages carry the plan task ID and the story ID they implement.
4. Deploy is driven by the repository, not by a person choosing to deploy.

Operational detail — the exact branch pattern, commit format and release flow — lives in
[CONTRIBUTING.md](../../CONTRIBUTING.md), which is the authoritative copy; this record does not restate it.

## Consequences

* One pull request can change a contract and both sides of it, which is what keeps the API and the two frontends honest.
* Task and story IDs in history make the traceability matrix checkable by reading log lines.
* The repository is public, so no credential can ever be committed — see the secrets rule in CONTRIBUTING.
* Superseded parts: the original layout named `backend/` plus `frontend/`, and the original plan named three
  environments. Neither survives; the records that replaced them explain why.
