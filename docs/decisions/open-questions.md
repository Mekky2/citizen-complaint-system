# Open questions

> Everything still undecided, with what it blocks and who has to answer. If a row here is silently answered during
> implementation, the answer belongs in [log.md](log.md) or a new ADR — not in a commit message.

| # | Question | Blocks | Owner | Notes |
|---|---|---|---|---|
| **OQ-1** | **Who authors the taxonomy** — four departments and roughly twenty problem categories — **and by when?** | Task 2.3 (dropdown), 4.2 (classifier prompt), 5.1 (filters), Phase 10 (grouping) | Named developer, approved by the project owner, **before Phase 4** | Agreed as one author plus owner sign-off. The name and date are still blank; this is the dependency that has no schedule behind it. |
| **OQ-2** | **Which model per pipeline step**, and is the synchronous step given the fastest one? | Prompt tuning (4.2–4.4), the 5 s timeout in [ADR-0005](0005-synchronous-validation-fail-closed.md) | Whoever writes the first prompt | Published speeds are ~1000 / ~500 / ~450 tokens/second across the three free models, so all four steps fit the timeout; the constraint is the 200 K tokens/day per model, not latency. Measure before guessing. |
| **OQ-3** | **When do we stop fitting in a free tier?** Roughly 25 tickets/day on one model, ~75 across all three. | Any real citizen traffic; the load test (11.5); [ADR-0005](0005-synchronous-validation-fail-closed.md)'s outage exposure | Project owner | A trigger, not a task: the first day ticket volume approaches the ceiling, or the first demo that needs more than a few dozen tickets. Paying for a higher tier is the only compliant path — extra accounts are named as a violation. |
| **OQ-4** | **What does "verified" mean for a citizen's identity?** v1 records a structurally valid ID and compares it to nothing. | [CIT-05](../product/user-stories/citizen.md#cit-05) wording; duplicate detection; any future anti-fraud feature | Project owner | If a registry check is ever wanted, that is a second phase with an external dependency and an approval process, not a function call. |
| **OQ-5** | **Which national-ID check-digit algorithm is authoritative?** Community implementations agree on a weighted mod-11; a published proposal claims Luhn; commercial Egyptian eKYC vendors say the real algorithm is private. | The shared rule set and the cross-language vector file | Backend lead | Handled for now by warning rather than rejecting ([access-control.md](../tech/access-control.md#identity-fields)). Do not promote it to a hard validation until someone proves it. |
| **OQ-6** | **Which map tile source and which geocoder?** The portal needs a pin drop that works on mobile data with Arabic labels, at no cost. | Task 2.4; the map link crews follow in [MNT-01](../product/user-stories/maintenance.md#mnt-01) | Whoever builds the portal | Keyless and commercial-tolerable tile options are few and donation-funded; the popular free basemap style renders Cairo street names in Latin unless patched to use the raw `name` tag, and the public geocoder allows one request/second and bans autocomplete-style traffic. House numbers in Egypt are patchy even where street names are good. Decide with a real test pin, not from a feature list. |
| **OQ-7** | **Is public-read storage acceptable once real tickets exist?** Accepted now with un-enumerable random keys as the mitigation. | Nothing yet; reversing it later touches every stored link | Project owner, before launch | See [ADR-0009](0009-storage-and-retention.md). Switching to signed read URLs is small in code and large in back-fill. |
| **OQ-8** | **Durability: is there any export or restore for the database and bucket?** Currently none, and "keep forever" is the retention policy. | Nothing in v1; a real risk at first live use | Project owner | Recorded as out of scope rather than silently omitted ([data-platform.md](../tech/data-platform.md#backups-and-durability)). |
| **OQ-9** | **How does the dashboard's static bundle behave on a sub-path in practice?** Base-path support in that stack was fixed only in August 2026 and needs three settings to agree. | The api's mount and rewrite rules; CI's deep-link check | Whoever scaffolds `admin-web` | A smoke test in CI answers this permanently; do not carry it as an open question after the first build. |
| **OQ-10** | **Who pays, and on whose card?** One host plan plus whatever the provider tier costs when OQ-3 trips. | Any deploy at all | Project owner | Small money, but it is a named dependency the plan currently has no owner for. |

## Deliberately not open

Answered, so nobody re-opens them by accident: citizens have no accounts
([D16](log.md)); the analysis pipeline is asynchronous with a Postgres queue
([ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md)); retrieval is cut
([ADR-0007](0007-cut-rag-from-v1.md)); analytics is not AI
([ADR-0008](0008-analytics-is-not-ai.md)); there is one environment
([ADR-0010](0010-one-environment.md)); the pipeline uses a graph library for sequencing and never a tool-calling agent
loop ([ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md)).
