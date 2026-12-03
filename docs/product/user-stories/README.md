# User stories

> The requirement of record, one file per persona. Product intent is [../overview.md](../overview.md); what each story
> costs and when it is built is [../../plan.md](../../plan.md).

## Conventions

* **Format.** `[ID] As a <persona>, I want <capability> so that <outcome>.`
* **IDs are permanent.** `<PREFIX>-<NN>`, never reused, never renumbered. Even when a story is deferred to v1.1, it
  keeps its ID and anchor and is tagged `*(Deferred to v1.1)*`.
* **Wording may change; the ID may not.**

| Prefix | Persona | Total | Active in v1 MVP | Deferred (v1.1) | File |
|---|---|---|---|---|---|
| `CIT` | Citizen | 10 | 10 | 0 | [citizen.md](citizen.md) |
| `SUP` | Super Administrator | 3 | 0 | 3 | [administrator-reviewer.md](administrator-reviewer.md) |
| `ADM` | Administrator / Authority Reviewer | 15 | 13 | 2 (`ADM-02`, `ADM-15`) | [administrator-reviewer.md](administrator-reviewer.md) |
| `MNT` | Maintenance team member | 5 | 4 | 1 (`MNT-02`) | [maintenance.md](maintenance.md) |

**Total: 33 stories** (27 active in v1 MVP, 6 deferred to v1.1 per [ADR-0013](../../decisions/0013-mvp-scope-trim-for-agent-focus.md)).
