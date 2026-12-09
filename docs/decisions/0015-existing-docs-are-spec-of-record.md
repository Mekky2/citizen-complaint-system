# 0015 — Existing `docs/` tree is the spec of record (no parallel SPEC/GLOSSARY/adr)

- **Date:** 2026-12-04
- **Commit:** `d49892c` (hash at decision time)
- **App-Version:** `v1 MVP` (`docs/plan.md` v4.0; no change)
- **Status:** settled

## Question

The fleet session template (`TASK.md` Phase 0) orders creation of `docs/SPEC.md`, `docs/GLOSSARY.md`,
`docs/adr/0001-*.md`, and `docs/tickets/NNN-*.md` when `docs/SPEC.md` is missing. This repository already
carries an equivalent documentation set. Do we create the parallel Phase 0 tree, or treat the existing
`docs/` tree as authoritative?

## Context

The existing set predates the fleet harness and already covers Phase 0's intent: `docs/plan.md`
(v4.0 roadmap, 27 stories), `docs/structure.md`, `docs/contract/*` (module interfaces),
`docs/pages/*` (screen inventory), `docs/tech/*`, `docs/decisions/0001–0014` (ADR history), and
`AGENTS.md` (vocabulary + rules). `AGENTS.md` §19 / `docs/sync-blocks.md` impose a same-change sync
duty on multi-home meanings.

## Options

1. **Parallel Phase 0 tree** — create `docs/SPEC.md`, `docs/GLOSSARY.md`, `docs/adr/`, `docs/tickets/`.
   Loses: a second spec tree immediately drifts from the first, doubling every sync duty and violating
   the one-home rule the doc set was built on.
2. **Existing `docs/` tree as spec of record** — map Phase 0 artifacts onto existing homes (table below).
   Cost: fleet templates must be read as pointers, not literal file paths.

## Choice

**Option 2 — the existing `docs/` tree is the single spec of record.** Phase 0 deliverables map onto
existing homes instead of being recreated:

| TASK.md Phase 0 artifact | Existing home |
|---|---|
| `docs/SPEC.md` | `docs/plan.md` + `docs/contract/index.md` + `docs/pages/index.md` |
| `docs/GLOSSARY.md` | `AGENTS.md` §2/§14 vocabulary + `docs/tech/taxonomy.md` |
| `docs/adr/0001-*.md` | `docs/decisions/NNNN-*.md` (repo ADR convention) |
| `docs/tickets/NNN-*.md` | `docs/plan.md` story list + `PROGRESS.md` ordered TODO |

## Consequences

- New decisions during this repair are recorded in `docs/decisions/` (this file is one), not `docs/adr/`.
- Remaining work is tracked as unchecked items in `PROGRESS.md`, cross-referenced to `docs/plan.md` stories.
- `TASK.md` Phase 0 is treated as satisfied for an existing project ("document what exists instead of
  redesigning it"); no `docs/SPEC.md`/`GLOSSARY.md` duplicates are created.

## Reversal boundary

Reverses only if the project owner adopts the fleet harness's Phase 0 layout as authoritative; then this
ADR is superseded and the `docs/` tree must be re-pointed rather than duplicated.
