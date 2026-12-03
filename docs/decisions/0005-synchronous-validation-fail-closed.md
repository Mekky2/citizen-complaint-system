# 0005 — The synchronous consistency check fails closed

- **Status:** Accepted
- **Date:** 2026-11-01
- **Plan reference:** Phase 2, task 2.7 and Phase 3, task 3.2

## Context

The check that decides whether a complaint's content matches the authority the citizen chose is a model call, and after
[0004](0004-async-analysis-with-a-postgres-job-queue.md) it runs on the request path. Model calls error, time out, and —
on a free tier — get rate-limited. So the request path now has an external availability dependency, and something has to
happen when that dependency is unavailable.

## Decision

**Refuse the submission.** No ticket is created and the citizen is told to try again. There is no configuration switch
to fail open, and no retry ladder in front of the refusal.

The alternative that was weighed and rejected: accept the ticket and flag it for manual review. That keeps the front
door open during an outage, at the cost of letting misrouted complaints into department queues and breaking
[CIT-09](../product/user-stories/citizen.md#cit-09), which promises a reason at the moment of submission.

## Consequences

* **The complaint line is as available as the provider.** An outage or a rate limit means a citizen cannot file, and the
  failure surfaces as a municipal system that does not work. This is the accepted cost, stated here so it is not
  attributed to our code when it happens.
* Reviewers never see a ticket whose description does not match its department, and the decline reason is always given
  in the form, never discovered later.
* The daily token ceiling is now on the critical path: at 30 requests per minute a burst of traffic is throttled by the
  provider before it is throttled by us ([analysis-pipeline.md](../tech/analysis-pipeline.md#quota-is-the-binding-constraint)).
  Abuse limits in [access-control.md](../tech/access-control.md#public-endpoints-and-abuse-limits) exist because of this.
* Load testing must be sized against the provider ceiling, or a load test "passes" by exhausting quota and then reports
  failures that are billing artefacts.
* The 5-second hard timeout is the only protection the citizen gets, and it is configurable rather than hard-coded.
