# Product overview

> What this system is and why the administration should care. The mechanics it relies on are defined
> elsewhere — the [ticket workflow](../tech/ticket-workflow.md), the [analysis pipeline](../tech/analysis-pipeline.md)
> and the [delivery plan](../plan.md). This document does not restate them.

An AI-assisted, human-controlled platform for municipal complaint management. Citizens report local
infrastructure problems through a web form; department staff triage, assign, and close those reports in
one dashboard. The system advises; a person decides.

## What v1 delivers

* **Direct citizen reporting.** A complaint is filed from an Arabic-first mobile web form with an optional
  photo, with no visit to a government office. [CIT-01](user-stories/citizen.md#cit-01)–[CIT-08](user-stories/citizen.md#cit-08)
* **Tracking without an account.** The Ticket ID the citizen receives is the only credential they need to
  follow their case. [CIT-10](user-stories/citizen.md#cit-10)
* **Automatic prioritisation.** Every complaint is categorised and given a severity so safety hazards surface
  before routine work. [ADM-03](user-stories/administrator-reviewer.md#adm-03)
* **One accountable queue.** Department staff see one list with a fixed lifecycle and act on it: approve, dismiss,
  assign, verify, close. [ADM-01](user-stories/administrator-reviewer.md#adm-01), [ADM-07](user-stories/administrator-reviewer.md#adm-07)–[ADM-13](user-stories/administrator-reviewer.md#adm-13)
* **Proof of work.** Maintenance teams upload photographic or written proof; a ticket cannot reach *Done* until a
  reviewer confirms it, and rejected proof returns the work to the same team. [MNT-03](user-stories/maintenance.md#mnt-03)–[MNT-05](user-stories/maintenance.md#mnt-05)
* **Human oversight by design.** Model output never closes a ticket. Any case the model cannot classify is flagged
  for a person, and reviewers can override category and severity. [ADM-04](user-stories/administrator-reviewer.md#adm-04)
* **Department isolation.** A reviewer assigned to Water cannot read or change another department's tickets; the
  restriction is enforced server-side. [SUP-03](user-stories/administrator-reviewer.md#sup-03)
* **Reporting.** Deterministic aggregates over ticket data — volumes by category, severity and status, time to close,
  rework rate — scoped to the viewer's department. [ADM-15](user-stories/administrator-reviewer.md#adm-15)

## Explicitly not in v1

Recorded here so nobody has to rediscover the boundary. Each has a reason and a trigger.

| Deferred | Why | Trigger to revisit |
|---|---|---|
| Policy-grounded recommendations citing official regulations | The knowledge base is developer-maintained by [D7](../decisions/log.md) and no corpus has been collected or approved. Shipping invented citations is worse than shipping none. [ADR-0007](../decisions/0007-cut-rag-from-v1.md) | A named owner delivers an approved corpus per category |
| Analytics narrative and model-generated insight | Analytics is a reporting feature, not a reasoning feature; aggregates must be reproducible against a manual count | A verified need for written executive summaries |
| Citizen accounts and notifications | No story asks for it; anonymous tracking by Ticket ID is the model | Demand for submission history or recovery of a lost Ticket ID |
| Analysis of attached photos | Text-only pipeline; photos are human evidence | A demonstrated severity gain, plus vision-model quota |
| More than one deployment environment | One database and one host are what is actually operated | A second consumer of the system, or live citizen traffic |

## Why it is worth building

Citizens get a faster, visible response instead of an untracked office visit. The department gets a queue ordered by
urgency instead of arrival order, and a record of who decided what. Because a person approves every outcome and every
decision is written to an audit log, the system produces defensible process, not just faster process.
