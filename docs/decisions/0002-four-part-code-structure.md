# 0002 — Four-part code structure

- **Status:** Accepted — **partially superseded by [0011](0011-nextjs-for-both-frontends.md)** (UI framework split) and **[0014](0014-shared-core-ui-mantine-effect-zod-biome.md)** (monorepo `apps/*` + `packages/*` layout and shared `@ccs/core` / `@ccs/ui` workspaces)
- **Date:** 2026-11-01
- **Plan reference:** Phase 0

## Context

The original layout split code into `backend/` and a single `frontend/` holding both interfaces under
`src/portal`, `src/dashboard`, `src/shared`. That shape is discarded: the system has four distinct pieces of work with
different consumers, different runtimes and, it turns out, different UI frameworks.

## Decision

Four top-level directories, one repository.

| Unit | What it is | Runtime |
|---|---|---|
| `backend/` | FastAPI application: HTTP surface, persistence, the lifecycle state machine, auth, storage, notifications, audit | Python 3.12 |
| `agents/` | The analysis pipeline as an **installable library**: the provider adapter, prompts, masking middleware, the LangGraph state machine, plus a worker entrypoint script | Python 3.12 |
| `client-web/` | The citizen portal — Next.js, Arabic-first right-to-left | Next.js app |
| `admin-web/` | The staff dashboard — Next.js, English-only (formerly SolidStart; see [0011](0011-nextjs-for-both-frontends.md)) | Next.js app |

Boundaries:

* `backend` depends on `agents` as a path/workspace dependency, because the synchronous consistency check needs the same
  adapter and prompt definitions the worker uses. One prompt cannot live in two places.
* `agents` does not depend on `backend`, and holds **no database credential**. It reads its work from a claim response
  and writes its result to an internal endpoint ([0004](0004-async-analysis-with-a-postgres-job-queue.md)).
* `client-web` and `admin-web` are independent applications with **no shared package and no shared framework**. They
  duplicate a fetch wrapper and some formatting helpers by design. *(Superseded: renamed to `apps/portal` and `apps/admin`, sharing `@ccs/core` and `@ccs/ui` per [0014](0014-shared-core-ui-mantine-effect-zod-biome.md).)*
* `docs/` and the repository metadata stay at the top level; `infra/` is not a unit and its placeholder is removed. *(Legacy `database/` is also removed in favor of `supabase/` + `apps/backend/alembic/` per [0014](0014-shared-core-ui-mantine-effect-zod-biome.md).)*

## Consequences

* Two UI frameworks in one repository. Accepted deliberately: the team is professional in both, so the usual argument —
  that a second framework is a team-skill tax — does not apply here. The cost that remains is real but bounded: two
  toolchains, two build pipelines, two lint and TypeScript configurations, and no code that can be lifted from one app
  to the other. Each app therefore owns its own `tsconfig` (Solid's `jsx: "preserve"` and React's `react-jsx` cannot
  share one compiler configuration) and its own CI job.
* The API image carries model code and the provider dependency, so the backend is no longer provider-free.
* Both images must build from repository-root context or the sibling `agents/` package is missing at build time
  ([deployment.md](../tech/deployment.md#build-rules-that-are-easy-to-get-wrong)).
* `client-web` and `admin-web` names replace the old `frontend/` references everywhere, including CI, which must be
  rewritten with the new scaffold rather than repaired.
