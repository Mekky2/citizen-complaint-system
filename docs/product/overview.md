# Product overview

> What this system is and why the administration should care. The mechanics it relies on are defined
> elsewhere — the [ticket workflow](../tech/ticket-workflow.md), the [analysis pipeline](../tech/analysis-pipeline.md)
> and the [delivery plan](../plan.md). This document does not restate them.

An AI-assisted, human-controlled platform for municipal complaint management. Citizens report local
infrastructure problems through an Arabic-first web form; a guarded LangGraph agent pipeline validates, classifies,
prioritises, and recommends actions; department staff triage, assign, and close those reports in a lean English
dashboard. **The system advises; a person decides.**

## What v1 MVP delivers

* **Direct citizen reporting (`apps/portal`).** A complaint is filed from an Arabic-first mobile-friendly Next.js form
  with a `react-leaflet` map pin and optional photos, with no account required. [CIT-01](user-stories/citizen.md#cit-01)–[CIT-08](user-stories/citizen.md#cit-08)
* **Synchronous authority guard & tracking without an account.** Mismatched complaints are declined immediately with a
  reason; valid complaints receive an 8-character Ticket ID for status tracking. [CIT-09](user-stories/citizen.md#cit-09), [CIT-10](user-stories/citizen.md#cit-10)
* **Guarded AI triage (`packages/agents`).** Every accepted complaint is processed asynchronously by a standalone LangGraph
  worker with PII masking, enum-constrained classification across the 16 seeded categories, severity scoring, and
  English operational recommendations. [ADM-03](user-stories/administrator-reviewer.md#adm-03), [ADM-05](user-stories/administrator-reviewer.md#adm-05)
* **Lean 3-screen operations dashboard (`apps/admin`).** Department staff work from a single severity-ordered queue
  (with 4 simple count KPI cards), inspect full ticket dossiers and AI recommendations, and approve, dismiss, assign,
  verify, or close tickets. [ADM-01](user-stories/administrator-reviewer.md#adm-01), [ADM-07](user-stories/administrator-reviewer.md#adm-07)–[ADM-13](user-stories/administrator-reviewer.md#adm-13)
* **Proof of work & rework loop.** Maintenance crews upload photographic or written proof; a ticket reaches `Done` only
  when a reviewer confirms it, and rejected proof returns to the crew with a note. [MNT-01](user-stories/maintenance.md#mnt-01), [MNT-03](user-stories/maintenance.md#mnt-03)–[MNT-05](user-stories/maintenance.md#mnt-05)
* **Human oversight & department isolation.** Model output never closes a ticket; failed analyses surface as **Needs
  manual review** (`Unclassified`) for manual classification; department/team isolation is enforced server-side via
  Supabase Auth JWTs and `user_profile`. [ADM-04](user-stories/administrator-reviewer.md#adm-04)

## Explicitly not in v1 MVP

Recorded here so nobody has to rediscover the boundary. Each has a reason and a trigger.

| Deferred | Why | Trigger to revisit |
|---|---|---|
| Policy-grounded recommendations citing official regulations | No approved corpus exists ([ADR-0007](../decisions/0007-cut-rag-from-v1.md)) | Named owner delivers an approved corpus per category |
| Super Admin account management CRUD UI (`SUP-01..03`) | Seeded Supabase Local accounts suffice for the course demo ([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)) | Live municipal onboarding |
| Real-time SSE in-app notifications (`ADM-02`, `MNT-02`) | Manual refresh is sufficient for v1 MVP ([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)) | Production multi-operator shifts |
| Dedicated Reporting & Charts page (`ADM-15`) & AI analytics | Replaced by 4 basic count KPI cards in v1 MVP; AI analytics cut permanently ([ADR-0008](../decisions/0008-analytics-is-not-ai.md), [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)) | Post-MVP operational analytics phase |
| Reverse-geocoding, mod-11 ID check-digit warning, Turnstile CAPTCHA | Unneeded complexity for local demo ([ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md)) | Public Railway deployment |
| Citizen accounts, photo analysis, cloud multi-environment hosting | Out of scope by design ([D16](../decisions/log.md), [ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md)) | Post-v1 product roadmap |
