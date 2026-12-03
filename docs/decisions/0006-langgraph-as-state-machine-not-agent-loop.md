# 0006 — Groq as the provider, LangGraph as a state machine, never an agent loop

- **Status:** Accepted
- **Date:** 2026-11-01
- **Plan reference:** Phases 3, 4

## Context

Four steps need enum-constrained JSON back, on a free tier, behind a near-zero budget. An existing spike used a graph
library. Two published constraints shape this: the provider **disallows streaming and tool use together with strict
structured outputs**, and its free tier caps each model at 30 requests/minute, 1,000/day, 8,000 tokens/minute and
200,000 tokens/day.

## Decision

1. **One provider, behind one thin adapter module.** The adapter owns the model name, timeouts, retries, token
   accounting and the masking hook, so a provider change is a file, not a rewrite — the provider's free lineup is the
   least stable thing in this design.
2. **Strict `json_schema` output with `enum` constraints** for every step, so out-of-vocabulary answers are rejected by
   the provider rather than parsed and prayed over.
3. **The graph library is used for sequencing, typed state and replay only.** No tool-calling agent, no `prebuilt`
   agent constructors, no autonomous step selection.
4. **Two-tier model configuration (resolves [OQ-2](open-questions.md)):** the adapter reads two environment
   variables — `SYNC_MODEL` (a fast free-tier model for the synchronous 5 s consistency check) and `PIPELINE_MODEL`
   (a stronger model for the 3 asynchronous steps). Splitting sync and async calls across two models protects sync
   latency and doubles the effective free-tier daily quota (~50 tickets/day).

## Why this over alternatives

| Option | Why not |
|---|---|
| A tool-calling agent loop | Structurally incompatible: it cannot return enum-constrained structured output in the same request. It would also give the model discretion over steps our contract fixes. |
| No graph library at all | Genuinely viable for four linear steps and less machinery. The spike exists, the team knows the library, and the graph buys typed state and replay that we would otherwise hand-write. This is the closest call in this document set. |
| Another provider | No free embeddings is not a constraint in v1 since the knowledge base is cut ([0007](0007-cut-rag-from-v1.md)). Alternatives with a free tier either forbid production use, use submitted data for training on their free plans, or cap far lower. |
| Direct provider calls scattered per step | Cost attribution, timeout policy and the PII boundary would be duplicated four times, and the masking middleware would stop being provable. |

## Consequences

* **Quota, not latency, is the ceiling** — roughly 25 tickets a day on one model, ~75 spread over the three free ones
  ([analysis-pipeline.md](../tech/analysis-pipeline.md#quota-is-the-binding-constraint)). Prompt caching helps because
  cached input tokens do not count against the limit.
* Using extra accounts or routing around limits is a stated violation of the provider's terms. Scaling means paying.
* Strict structured output rules apply: all fields required, `additionalProperties: false`, optionals expressed as a
  union with `null`.
* The provider's acceptable-use policy prohibits automated decisions with material effect on rights in high-risk
  domains **without human supervision**, and names social welfare. The reviewer-decides-everything design is what keeps
  us on the permitted side of that sentence, which is why the human step is not optional.
* Zero Data Retention must be enabled at the provider; the service agreement otherwise places the legal-compliance
  burden on us for the personal data citizens never consented to share with a third party.
* The current free lineup is `gpt-oss-20b`, `gpt-oss-120b` and `qwen3.8-27b`. The Llama chat models a 2024-era plan
  assumed were retired in August 2026, which is precisely the churn the adapter exists to absorb.
