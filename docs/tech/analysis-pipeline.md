# Analysis pipeline

> The single home for the model's work: what it decides, the vocabulary it must choose from, its time and call
> budgets, and how it fails. The lifecycle that receives its output is
> [ticket-workflow.md](ticket-workflow.md); the byte-level message format is [contracts.md](contracts.md).

One synchronous step on the request path, three asynchronous steps in a worker, over a single provider.

## Steps

| Step | Runs | Output | Notes |
|---|---|---|---|
| **Authority consistency** | Synchronously, in the API request | accept / decline + reason | Decides whether the description matches the authority the citizen chose. Guarded by a hard timeout. |
| **Categorisation** | Worker | one category key within the chosen department | Not a restatement of the department; see vocabulary below. |
| **Severity** | Worker | one severity key | `Critical`, `High`, `Medium`, `Low`. |
| **Recommendations** | Worker | 2–5 short action lines, **always in English** | No citations in v1 — the knowledge base is deferred ([ADR-0007](../decisions/0007-cut-rag-from-v1.md)). |

Every step returns JSON constrained by a schema with `enum` fields, so an out-of-vocabulary answer is rejected by the
provider rather than by our parser. Two environment variables select models inside the single Groq adapter
([ADR-0006](../decisions/0006-langgraph-as-state-machine-not-agent-loop.md), [D27](../decisions/log.md)):

* **`SYNC_MODEL`** — fast free-tier model dedicated to the synchronous 5 s authority-consistency check.
* **`PIPELINE_MODEL`** — stronger free-tier model dedicated to the three asynchronous worker steps.

## Vocabulary

**Severity** — `Critical` (immediate safety hazard), `High` (urgent, no active hazard), `Medium` (needs attention, no
deadline), `Low` (routine). Plus `Unclassified`, which the system sets only when the pipeline failed; a reviewer may
assign it by hand. The historical value `Weak` is retired: it was a translation artefact, not an English priority
level.

**Category** — a *problem type within one department*, not a second copy of the department. The v1 taxonomy is locked
at **4 departments × 4 categories (16 total)** in [taxonomy.md](taxonomy.md). Both departments and categories are
**seeded database rows, not hard-coded enums**, so the citizen dropdown, the classifier `enum` constraint, manual
overrides, and dashboard filters all read one source.

Keeping category distinct from department is what makes the categorisation step worth a model call at all: the
citizen already picked the department, so a step that re-derived the department would spend quota to confirm a field
the user typed.

## Budgets

Two separate budgets, because they protect different things.

| | Synchronous step | Asynchronous pipeline |
|---|---|---|
| Timeout | **5 s**, hard | **30 s** per ticket total |
| Per-call ceiling | 5 s | 10 s |
| Call limit | 1 | **6 per ticket**, **2 per step** |
| On breach | Submission refused (see below) | Ticket still reaches the queue, flagged |

Loop guard: the same step with identical input twice in a row is blocked. A step failing repeatedly across tickets
opens a circuit breaker and the pipeline degrades to `Failed` rather than burning quota. `calls_used` in the payload is
counted by our own middleware, never trusted from the model.

## Failure and retry budget

Job lease **90 s**, renewed while the worker is alive; **2 attempts per ticket**; a third failure **parks** the job and
routes the ticket as `Pending` with the manual-review flag. The attempt ceiling is deliberately low: retries consume
the same daily token pool as new tickets, so a generous retry policy converts one bad prompt into a day of failed
traffic for everyone.

## Availability: the synchronous step fails closed

If the authority-consistency call errors, times out or is rate-limited, **the submission is refused** and the citizen
is asked to try again. No ticket is created. This is a decision, recorded with its cost in
[ADR-0005](../decisions/0005-synchronous-validation-fail-closed.md): the complaint line inherits the provider's
availability, and there is no configuration switch to fail open. Reviewers never receive a ticket whose content does
not match its department, which is the property the choice buys.

## Quota is the binding constraint

The provider's free tier publishes **30 requests/minute, 1,000 requests/day, 8,000 tokens/minute, 200,000 tokens/day
per model**. A ticket costs four calls and roughly 8,000 tokens.

| Ceiling | Arithmetic | Tickets/day |
|---|---|---|
| Tokens per day, one model | 200,000 ÷ 8,000 | **25** |
| Tokens per day, three free models | 600,000 ÷ 8,000 | **~75** |
| Requests per day | 1,000 ÷ 4 | 250 |
| Tokens per minute | 8,000 ÷ 8,000 | **1 ticket/minute** |

Splitting `SYNC_MODEL` and `PIPELINE_MODEL` across two free models yields **~50 tickets/day** (~75 across three models, ~25 on a single model), and any load test
beyond that is testing the provider's limit rather than our code. Using multiple accounts or routing around limits is a
published-terms violation, so the honest options are to size demos and tests to this ceiling or to pay for a higher
tier. Prompt caching helps: cached input tokens do not count toward these limits.

## Privacy before every call

Names and Egyptian national ID numbers are masked from the text **before any request leaves the system, including the
synchronous one**, which does not need identity to judge whether text matches a department. Raw values are stored in
Postgres only. This is not hygiene but a boundary requirement: the provider's acceptable-use policy prohibits automated
decisions with material effect on individual rights in high-risk domains without human supervision, and municipal
service triage sits close to that clause. Three consequences held together:

1. The human-reviewer step in the design is what keeps the work on the permitted side of that clause.
2. Zero Data Retention must be switched on at the provider (available to all customers, including free-tier).
3. A test asserts that no known PII value appears in the outbound request body ([deployment.md](deployment.md#testing)).

## Graph shape

The pipeline is a fixed sequence, so the graph is used for sequencing, state typing and replay — **not** as a
tool-calling agent. That is not a style preference: the provider disallows streaming and tool use together with strict
structured outputs, so a tool-loop design cannot produce the enum-constrained JSON these steps require.
[ADR-0006](../decisions/0006-langgraph-as-state-machine-not-agent-loop.md)

## Evaluation

The eval set is recorded once against the live provider and replayed from fixtures in CI, because the daily token
ceiling cannot absorb repeated evaluation. Live runs happen when prompts change. See
[deployment.md](deployment.md#testing).
