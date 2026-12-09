# Architecture decision records

> One decision per file. This is the **why** layer: context, the choice, and what it costs. How the system works as a
> result belongs in [../tech/](../tech/), and the running list of smaller rulings lives in
> [log.md](log.md).

## The rule

Write a new record when a decision meets **all three**: it changes how the system is built, it would be expensive to
reverse, and a reader in six months cannot infer the reason from the code. Anything weaker belongs in `log.md` or in a
pull request description.

Numbered, never renumbered. A superseded record keeps its number and gains a `Superseded by` line; new numbers continue
from the highest in use.

## Index

| # | Decision | Status |
|---|---|---|
| [0001](0001-monorepo-and-trunk-based-development.md) | One repository, trunk-based development | Accepted; parts superseded |
| [0002](0002-four-part-code-structure.md) | Four units: backend, agents, client-web, admin-web | Accepted; UI framework & shared packages superseded by 0011, 0014 |
| [0003](0003-supabase-as-data-platform.md) | Supabase as the data platform, backend-only DB access | Accepted; refined by 0012 |
| [0004](0004-async-analysis-with-a-postgres-job-queue.md) | Validation synchronous, analysis asynchronous, Postgres job queue | Accepted |
| [0005](0005-synchronous-validation-fail-closed.md) | The synchronous consistency check fails closed | Accepted |
| [0006](0006-langgraph-as-state-machine-not-agent-loop.md) | LangGraph as a state machine; no tool-calling agent loop | Accepted |
| [0007](0007-cut-rag-from-v1.md) | Knowledge base and citations cut from v1 | Accepted; supersedes D7 |
| [0008](0008-analytics-is-not-ai.md) | Analytics is deterministic reporting, not generated insight | Accepted |
| [0009](0009-storage-and-retention.md) | Signed direct upload, public-read objects, keep forever | Superseded for v1 MVP by 0012 |
| [0010](0010-one-environment.md) | One deployment environment | Refined by 0012 (local-first; Railway for prod) |
| [0011](0011-nextjs-for-both-frontends.md) | Next.js for both frontends (drop SolidStart) | Accepted; supersedes UI framework in 0002; refined by 0014 |
| [0012](0012-supabase-local-and-auth-storage-boundaries.md) | Supabase Local for Postgres/Auth/Storage; Bearer JWT + CORS; local-first demo | Accepted; refines 0003, 0009, 0010 |
| [0013](0013-mvp-scope-trim-for-agent-focus.md) | MVP scope trim to prioritize the AI agents pipeline | Accepted |
| [0014](0014-shared-core-ui-mantine-effect-zod-biome.md) | Monorepo workspaces (`apps/*` + `packages/*`), `@ccs/core` + `@ccs/ui`, Mantine 9, Effect v4 + Zod v4, Biome | Accepted; supersedes no-shared-pkg in 0002 and Tailwind in 0011 |
| [0015](0015-existing-docs-are-spec-of-record.md) | Existing `docs/` tree is the spec of record; no parallel SPEC/GLOSSARY/adr tree | Settled |
| [0016](0016-round2-architecture-improvements.md) | ROUND 2 architecture record: backend trio built unwired then removed as dead code; staff workspace + `QueryOutcome` landed | Superseded |
