# 0007 — Knowledge base and citations are cut from v1

- **Status:** Accepted — **supersedes D7** in [log.md](log.md)
- **Date:** 2026-11-01
- **Plan reference:** Phase 4, task 4.1, 4.4, 4.5 · [ADM-05](../product/user-stories/administrator-reviewer.md#adm-05)

## Context

The pitch leads with recommendations grounded in official laws and regulations, maintained by the developers in a
knowledge base. Delivering that needs a corpus of real Egyptian municipal regulations, per category, read and approved
by someone — the plan lists it as a single engineering task (4.1) plus a phase exit criterion: "every recommendation
cites at least one retrieved source". No document names who collects the corpus, how many files exist, or in what shape;
the team's position when asked was that the files have not been collected yet.

An empty corpus makes the exit criterion unmeetable, and the two ways to satisfy it without a corpus are both worse than
cutting.

## Decision

**Cut retrieval from v1.** The RAG step, the ingestion pipeline, the pgvector extension and the embeddings purchase that
would have funded it are all removed from scope. Recommendations are generated from the complaint text plus category and
severity, **without citations**.

Rejected alternatives: hand-writing plausible-sounding regulation text to satisfy the criterion (the system would then
cite invented law to a municipal administration — the exact failure the human-in-the-loop pitch exists to prevent);
building ingestion against nothing (a feature flag nobody exercises); keeping the criterion and blocking Phase 4 on
content nobody owns (the reason the cut was necessary in the first place).

## Consequences

* **The headline differentiator is deferred, and the pitch changes.** [overview.md](../product/overview.md) now states
  it as v1 scope with the citation feature in an explicit deferred table, rather than describing capabilities the system
  does not have. Somebody has to tell the administration the policy-grounded advice is postponed — that conversation is
  unavoidable either way.
* The schema keeps a nullable `rag_context` column, so delivering citations later is a data and ingestion change, not a
  migration.
* `KnowledgeDocument` leaves the entity list, and Phase 4 shrinks from seven tasks to five.
* **The trigger to revisit is a named owner plus an approved corpus**, per category, with an approval date. That single
  row in the deferred table is the whole unmet dependency; nothing else about this feature is blocked on code.
* A reviewer seeing no citation is a truthful interface. A reviewer seeing a wrong one is not.
