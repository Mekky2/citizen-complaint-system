# Administrator, Reviewer and Super Administrator — user stories

> Each story has an ID referenced from the [plan](../../plan.md). Lifecycle states are defined once in the
> [ticket workflow](../../tech/ticket-workflow.md); severity values are defined there too; permission enforcement is
> in [access control](../../tech/access-control.md).

Two personas in one file because the role is one person in this system: the **Super Administrator** onboards staff and
assigns departments, and the **Administrator / Authority Reviewer** runs the department's queue end to end.

## Super Administrator (system management — Deferred to v1.1)

> **v1 MVP note ([ADR-0013](../../decisions/0013-mvp-scope-trim-for-agent-focus.md)):** `SUP-01`–`SUP-03` management
> screens are deferred to v1.1. In v1 MVP, staff accounts and department/team assignments are seeded directly into
> Supabase Local Auth and `user_profile`.

* <a id="sup-01"></a>**[SUP-01] As a Super Administrator**, I want to create, edit and disable accounts for
  Administrators and Reviewers so that new municipal staff can be onboarded. *(There is no public registration:
  accounts are created here and nowhere else.)*

* <a id="sup-02"></a>**[SUP-02] As a Super Administrator**, I want to create and manage accounts for maintenance
  team members so that they can sign in, receive tasks and upload proof of work. *(Each member has their own account
  inside one team — a team is not a shared login, so proof is attributable to a person.)*

* <a id="sup-03"></a>**[SUP-03] As a Super Administrator**, I want to assign a department (Water, Roads,
  Electricity, Garbage) to each account so that a person only ever sees the dashboard and complaints of their own
  authority.

## Dashboard, notifications and model-assisted triage

* <a id="adm-01"></a>**[ADM-01] As an Administrator/Reviewer**, I want one centralised dashboard of complaints
  routed to my department so that I can work every incoming case from a single place. *(Tickets still awaiting
  analysis are kept out of this list so the ordering is never misleading —
  see [ticket workflow](../../tech/ticket-workflow.md#queue-visibility).)*

* <a id="adm-02"></a>**[ADM-02] *(Deferred to v1.1 — [ADR-0013](../../decisions/0013-mvp-scope-trim-for-agent-focus.md))* As an Administrator/Reviewer**, I want in-app notifications when a ticket arrives in
  my department or moves to `Verifying`, so that I can act without refreshing the page. *(v1 MVP uses a manual refresh
  button on the queue.)*

* <a id="adm-03"></a>**[ADM-03] As an Administrator/Reviewer**, I want the generated severity for each ticket
  (`Critical`, `High`, `Medium`, `Low`) so that I can put public-safety hazards ahead of routine work.

* <a id="adm-04"></a>**[ADM-04] As an Administrator/Reviewer**, I want tickets the pipeline could not finish clearly
  flagged **"Needs manual review"** with severity `Unclassified`, so that I can classify and handle them myself.

* <a id="adm-05"></a>**[ADM-05] As an Administrator/Reviewer**, I want generated recommended actions for each ticket
  so that my decision is better informed than free-text reading alone.
  *(v1 recommendations are **not** cited to official regulations; the knowledge base is deferred —
  [ADR-0007](../../decisions/0007-cut-rag-from-v1.md). The data model keeps a place for citations so they can be added without a
  migration.)*

## Details, decision and assignment

* <a id="adm-06"></a>**[ADM-06] As an Administrator/Reviewer**, I want the full complaint — description, photos, map
  location, citizen name and national ID — so that I understand the reported problem completely. *(The dashboard is
  English; the complaint text renders right-to-left inside it —
  [localization](../../tech/localization.md#mixed-direction-text).)*

* <a id="adm-07"></a>**[ADM-07] As an Administrator/Reviewer**, I want to approve a legitimate complaint or dismiss
  an invalid or duplicate one, so that municipal resources go only to real issues.

* <a id="adm-08"></a>**[ADM-08] As an Administrator/Reviewer**, I want to assign an approved ticket to a maintenance
  team, moving it to `In Progress`, so that the right crew is dispatched.

* <a id="adm-09"></a>**[ADM-09] As an Administrator/Reviewer**, I want the live status of all my department's tickets
  through the lifecycle, including tickets returned to `In Progress` after rejected proof, so that I have complete
  visibility over active operations.

## Verification and closure

* <a id="adm-10"></a>**[ADM-10] As an Administrator/Reviewer**, I want a `Verifying` queue of tickets whose work the
  team has marked completed, so that I can review them in order.

* <a id="adm-11"></a>**[ADM-11] As an Administrator/Reviewer**, I want to review the proof photos and completion
  reports the team uploaded, so that I can confirm the repair was actually done.

* <a id="adm-12"></a>**[ADM-12] As an Administrator/Reviewer**, I want to confirm proof and mark the ticket `Done`, so
  that the case is formally closed and accountable.

* <a id="adm-13"></a>**[ADM-13] As an Administrator/Reviewer**, I want to reject insufficient proof with a short note,
  returning the ticket to `In Progress`, so that the team re-does or re-documents the work before closure.

* <a id="adm-14"></a>**[ADM-14] As an Administrator/Reviewer**, I want to be able to both assign a ticket's work and
  verify its completion, so that one accountable owner carries the ticket end to end.

## Reporting

* <a id="adm-15"></a>**[ADM-15] *(Deferred to v1.1 — [ADR-0013](../../decisions/0013-mvp-scope-trim-for-agent-focus.md))* As an Administrator/Reviewer**, I want graphs, counts and reports generated from my
  department's ticket data — volume by category, severity and status, time to close, rework rate — so that I can track
  efficiency, spot recurring problems and justify infrastructure decisions.
  *(v1 MVP replaces the dedicated reporting page with 4 simple count KPI cards above the Department Queue; full
  deterministic reporting remains planned for v1.1 per [ADR-0008](../../decisions/0008-analytics-is-not-ai.md).)*
