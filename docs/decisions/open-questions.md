# Open questions

> Everything still undecided before public production, with what it blocks and who has to answer. Questions settled for
> v1 MVP on 2026-12-03 are recorded in the Resolved table below so nobody re-opens them by accident.

## Open (pre-production triggers — do not block v1 local MVP)

| # | Question | Blocks | Owner | Notes |
|---|---|---|---|---|
| **OQ-3** | **When do we stop fitting in Groq's free tier?** ~25 tickets/day on one model, ~50 across `SYNC_MODEL` + `PIPELINE_MODEL`. | Any real citizen traffic; large load tests; [ADR-0005](0005-synchronous-validation-fail-closed.md) outage exposure | Project owner | Acceptable for local demo; paying for a higher Groq tier is required before live citizen traffic. Extra accounts violate terms. |
| **OQ-4** | **What does "verified" mean for a citizen's identity?** v1 records a structurally valid 14-digit ID and compares it to nothing. | Future civil-registry verification or anti-fraud features | Project owner | Out of scope for v1; requires external registry integration and legal approval. |
| **OQ-7** | **Is public/direct storage acceptable once real tickets exist on Railway?** Accepted for local demo with bucket MIME/size caps. | Public production launch on Railway | Project owner, before prod | Before public launch, switch to private buckets with signed upload/read URLs and ingest recompression ([ADR-0009](0009-storage-and-retention.md)). |
| **OQ-8** | **Durability: scheduled export/restore for database and storage?** Out of scope for local demo. | Production launch | Project owner | Recorded as out of scope for v1 ([data-platform.md](../tech/data-platform.md#backups-and-durability)). |

## Resolved for v1 MVP (2026-12-03)

| # | Question | Resolution | Reference |
|---|---|---|---|
| **OQ-1** | Who authors the taxonomy and by when? | **Resolved:** Locked 4-department × 4-category (16 categories) baseline taxonomy ready for Phase 0 seeding. | [taxonomy.md](../tech/taxonomy.md), [D26](log.md) |
| **OQ-2** | Which model per pipeline step? | **Resolved:** Two env vars in the single Groq adapter — `SYNC_MODEL` (fast model for 5 s sync check) and `PIPELINE_MODEL` (stronger model for 3 async steps). | [ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md), [D27](log.md) |
| **OQ-5** | Which national-ID check-digit algorithm is authoritative? | **Resolved for v1:** Use basic 14-digit structural + valid birth-date validation; drop mod-11 check-digit warning and cross-language vector suite. | [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md), [D22](log.md) |
| **OQ-6** | Which map tile source and geocoder? | **Resolved:** Use `react-leaflet` (OpenStreetMap tiles) for pin drop (`lat`/`lon`) + optional manual landmark text; no external reverse-geocoder in v1. | [ADR-0013](0013-mvp-scope-trim-for-agent-focus.md), [D25](log.md) |
| **OQ-9** | How does SolidStart static export behave on `/dashboard/`? | **Resolved:** SolidStart dropped; both web apps use Next.js and call FastAPI over CORS. | [ADR-0011](0011-nextjs-for-both-frontends.md), [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |
| **OQ-10** | Who pays for cloud hosting? | **Resolved for v1:** Local-only demo (`Supabase Local` + localhost). If promoted to production later, deploy on **Railway**. | [ADR-0012](0012-supabase-local-and-auth-storage-boundaries.md) |

## Deliberately not open

Citizens have no accounts ([D16](log.md)); the analysis pipeline is asynchronous with a Postgres queue and standalone
worker ([ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md)); retrieval/RAG is cut
([ADR-0007](0007-cut-rag-from-v1.md)); analytics is not AI ([ADR-0008](0008-analytics-is-not-ai.md)); the pipeline uses
LangGraph strictly as a fixed state machine with no tool-calling agent loop
([ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md)); both frontends use Next.js
([ADR-0011](0011-nextjs-for-both-frontends.md)); the dashboard is English-only LTR and recommendations are English
([D19](log.md), [D20](log.md)).
