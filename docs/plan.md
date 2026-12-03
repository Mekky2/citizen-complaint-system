# Implementation plan

> **Version 3.0 · 2026-11-01 · Status: accepted for build.** Re-scoped after the architecture decisions in
> [decisions/](decisions/README.md): four code units instead of two, analysis asynchronous, retrieval and the analytics
> model cut from v1, one environment instead of three. Story IDs and persona conventions are in
> [product/user-stories/README.md](product/user-stories/README.md); "Definition of Done" is owned by
> [CONTRIBUTING.md](../CONTRIBUTING.md).

## 1. Scope

**In scope:** citizen submission portal and tracking page, synchronous validation and routing, asynchronous analysis
(category, severity, recommendations), department dashboard with triage and assignment, maintenance task execution with
proof, verification and closure with the rework loop, dashboard in-app notification, deterministic reporting.

**Out of scope by decision, not by oversight:** policy citations from a knowledge base
([ADR-0007](decisions/0007-cut-rag-from-v1.md)), model-generated analytics ([ADR-0008](decisions/0008-analytics-is-not-ai.md)),
citizen accounts ([D16](decisions/log.md)), photo analysis, blocker reporting for crews, separation of duties between
assigning and verifying, email-based password recovery, more than one environment
([ADR-0010](decisions/0010-one-environment.md)), and database export or restore
([data-platform.md](tech/data-platform.md#backups-and-durability)).

## 2. Roadmap

| Phase | Name | Stories | Depends on |
|---|---|---|---|
| 0 | Re-establish the foundation | enabler | — |
| 1 | Accounts, roles, access | SUP-01..03 | 0 |
| 2 | Citizen portal: submission | CIT-01..08 | 0 |
| 3 | Orchestrator: validation, queue, routing | CIT-09 | 0, 2 |
| 4 | Analysis pipeline | enabler for ADM-03..05 | 0, 3 |
| 5 | Department dashboard and triage | ADM-01, 03..09 | 1, 3, 4 |
| 6 | Maintenance execution | MNT-01, 03, 04 | 5 |
| 7 | Verification and closure | ADM-10..14, MNT-05 | 6 |
| 8 | Dashboard notification | ADM-02, MNT-02 | 5 |
| 9 | Citizen tracking | CIT-10 | 2, 3 |
| 10 | Reporting | ADM-15 | 5 |
| 11 | Quality, hardening, release | all | 0..10 |

| Milestone | Phases | Outcome |
|---|---|---|
| M1 Platform standing | 0, 1 | Four units building, deployed, with logins and department scoping |
| M2 Submit-to-analysis | 2, 3, 4 | A citizen submits and a ticket arrives in a department queue with severity and recommendations |
| M3 Human workflow | 5, 6, 7, 8 | Triage, assignment, execution, verification, closure, notification |
| M4 Visibility | 9, 10 | Citizens track their case; staff see department figures |
| M5 Release | 11 | Tested, hardened, deployed |

```mermaid
flowchart LR
  P0[0 Foundation] --> P1[1 Accounts]
  P0 --> P2[2 Submission]
  P2 --> P3[3 Orchestrator]
  P3 --> P4[4 Analysis pipeline]
  P1 --> P5[5 Dashboard]
  P3 --> P5
  P4 --> P5
  P5 --> P6[6 Maintenance]
  P6 --> P7[7 Verification]
  P5 --> P8[8 Notification]
  P2 --> P9[9 Tracking]
  P3 --> P9
  P5 --> P10[10 Reporting]
  P7 --> P11[11 Quality]
  P8 --> P11
  P9 --> P11
  P10 --> P11
```

Phase 4 now depends on Phase 3, not in parallel with it: the pipeline is claimed through the orchestrator's queue, so
there is nothing to wire until the claim path exists. Phases 1 and 2 still run in parallel after Phase 0, and 8, 9 and 10
in parallel after Phase 5.

## 3. Phases

### Phase 0 — Re-establish the foundation

**Objective:** produce a scaffold for the four units that actually builds, deploys and tests. Nothing else in this plan
is possible before it. **Stories:** enabler.

| Task | Description |
|---|---|
| 0.1 | Create the four top-level units — `backend/`, `agents/`, `client-web/`, `admin-web/` — per [ADR-0002](decisions/0002-four-part-code-structure.md). `agents/` is an installable package that `backend/` depends on by path. Delete the discarded scaffold and its references. |
| 0.2 | Define the data model as versioned migrations in the backend: `department`, `category`, `user_account`, `maintenance_team`, `ticket`, `attachment`, `job`, `notification`, `audit_log`. Include the lifecycle enum **with `Received`** and the processing enum (`Queued`, `Processing`, `Completed`, `Failed`). No pgvector, no `knowledge_document` ([ADR-0007](decisions/0007-cut-rag-from-v1.md)). |
| 0.3 | Provision storage buckets with **bucket-level** mime-type and size restrictions, private object keys minted server-side as random identifiers, and recompression at ingest ([ADR-0009](decisions/0009-storage-and-retention.md)). |
| 0.4 | Set up request logging and the `audit_log` write helper used by every state change ([access-control.md](tech/access-control.md#audit-log)). |
| 0.5 | One settings module reading every tunable value from the environment: the two timeout budgets, call limits, lease and attempt counts, rate limits, upload limits, model names, heartbeat interval. |
| 0.6 | Two service builds from repository-root context, each with its own Dockerfile, both installing `agents/`; pinned package-manager versions; one committed lockfile. |
| 0.7 | Serve both static bundles from the API on one origin: portal at `/`, dashboard at `/dashboard/`, with the unmatched-path rewrite the dashboard needs and a CI check that a deep link survives it ([deployment.md](tech/deployment.md#build-rules-that-are-easy-to-get-wrong)). |
| 0.8 | Rewrite CI as five path-filtered jobs (`backend`, `agents`, `client-web`, `admin-web`, `contract`), with toolchain versions that the chosen frontends require. Remove the obsolete frontend job. Deploy on merge; no preview environments ([ADR-0010](decisions/0010-one-environment.md)). |
| 0.9 | **Taxonomy seed**: author the four departments and roughly twenty categories as migration seed rows. Blocked on [OQ-1](decisions/open-questions.md) — this task has no named owner yet, and three later tasks wait on it. |
| 0.10 | Deploy the empty skeleton to the single environment and confirm: the health endpoint answers, migrations apply under their advisory lock, and a file uploads and downloads. |

**Exit:** a hello-world build deploys through CI; the schema migrates cleanly and repeatably from an empty database; a
test image uploads, is recompressed, and downloads; the dashboard survives a refresh on a deep link.

### Phase 1 — Accounts, roles and access

**Objective:** let the Super Administrator onboard staff and confine everyone to their own scope. **Stories:** SUP-01..03.
**Depends on:** Phase 0.

| Task | Description | Stories |
|---|---|---|
| 1.1 | Sign-in, sign-out, session issuance as an `HttpOnly Secure SameSite=Strict` cookie; argon2id hashing; invalidation on logout, password change and disable. | enabler |
| 1.2 | The role and permission matrix from [access-control.md](tech/access-control.md#roles), enforced in the query layer. | enabler |
| 1.3 | Bootstrap script that seeds the first Super Administrator, idempotent, and documented as the recovery path if that password is lost. | enabler |
| 1.4 | Account management: create, edit, disable Administrator and Reviewer accounts. | [SUP-01](product/user-stories/administrator-reviewer.md#sup-01) |
| 1.5 | Account management for maintenance team members, each in exactly one team. | [SUP-02](product/user-stories/administrator-reviewer.md#sup-02) |
| 1.6 | Department and team assignment; department scope taken from the session and never from a client parameter. | [SUP-03](product/user-stories/administrator-reviewer.md#sup-03) |
| 1.7 | Temporary-password reset by a Super Administrator with forced change at next sign-in. No public registration endpoint exists. | enabler |
| 1.8 | Cross-request forgery defence: custom request header on every mutating call plus `Origin` verification, and a dependency floor that excludes the Host-validation flaw. | enabler |

**Exit:** a Water reviewer cannot read or change another department's ticket, proved by automated tests; no unauthenticated
path can create an account.

### Phase 2 — Citizen portal: submission

**Objective:** an accessible Arabic-first form that produces a complete, valid submission and a Ticket ID.
**Stories:** CIT-01..08. **Depends on:** Phase 0. **Reference:** [contracts.md](tech/contracts.md).

| Task | Description | Stories |
|---|---|---|
| 2.1 | Responsive, accessible form shell, `<html dir="rtl" lang="ar">` from first paint, logical CSS properties only. | [CIT-01](product/user-stories/citizen.md#cit-01) |
| 2.2 | Free-text description field. | [CIT-02](product/user-stories/citizen.md#cit-02) |
| 2.3 | Authority dropdown populated from the seeded department list. | [CIT-03](product/user-stories/citizen.md#cit-03) |
| 2.4 | Location capture by map pin or GPS, plus a human-readable address where the geocoder returns one. Blocked on [OQ-6](decisions/open-questions.md). | [CIT-04](product/user-stories/citizen.md#cit-04) |
| 2.5 | Name and national ID fields; structural validation including the check digit as a **warning only**. | [CIT-05](product/user-stories/citizen.md#cit-05) |
| 2.6 | Optional photo attachments: API-minted upload URL, direct upload, preview, removal, count enforced server-side. | [CIT-06](product/user-stories/citizen.md#cit-06) |
| 2.7 | Client and server validation of required fields with messages in the request language; the rule set generated from one source and tested against a shared vector file. | [CIT-07](product/user-stories/citizen.md#cit-07) |
| 2.8 | Submission endpoint: store as `Received`, generate the 8-character Ticket ID, enqueue the job, return the ID, show confirmation. Declines return `409` with a reason; a failed consistency check returns `503` and creates nothing. | [CIT-08](product/user-stories/citizen.md#cit-08) |
| 2.9 | Abuse limits: rate limit per IP and per national ID, structural rejection before any model call, challenge escalation past a threshold. | enabler |

**Exit:** blank required fields block submission with clear Arabic messages; a valid submission returns a unique Ticket ID
and stores recompressed photos; a scripted flood is throttled before it spends quota.

### Phase 3 — Orchestrator

**Objective:** validate, protect, queue and route every ticket. **Stories:** CIT-09. **Depends on:** 0, 2.

| Task | Description | Stories |
|---|---|---|
| 3.1 | Accept the submission payload, validate schema, create the job row. | enabler |
| 3.2 | Synchronous consistency check through the adapter, under a hard timeout, **fail closed**, with a citizen-readable decline reason stored on the ticket. | [CIT-09](product/user-stories/citizen.md#cit-09) |
| 3.3 | Middleware: logging, PII masking before every call, retry on transient provider errors only, call and time budgets per [analysis-pipeline.md](tech/analysis-pipeline.md#budgets), loop guard, circuit breaker. | enabler |
| 3.4 | Job claiming with `FOR UPDATE SKIP LOCKED`, 90 s lease, renew, fail, and result endpoints — the backend performs the claim so the worker needs no credential. | enabler |
| 3.5 | Map the result: `Completed` → `Pending`; `Failed` → `Pending` flagged **Needs manual review** with severity `Unclassified`, partial output retained, after two attempts. | enabler |
| 3.6 | Route to the selected department's queue and write the audit entry. | [CIT-03](product/user-stories/citizen.md#cit-03) |

**Exit:** a water leak sent to Electricity is declined with a reason and never reaches a queue; a provider outage returns
`503` without creating a ticket; an exhausted pipeline still produces a routed `Pending` ticket carrying the flag.

### Phase 4 — Analysis pipeline

**Objective:** turn text into category, severity and recommendations. **Stories:** enabler for ADM-03, 04, 05.
**Depends on:** 0, 3. **Retrieval is not in this phase.**

| Task | Description | Stories |
|---|---|---|
| 4.1 | The provider adapter: one module owning model name, timeouts, retries, token accounting, and the masking hook. | enabler |
| 4.2 | Categorisation step returning a category key constrained to the ticket's own department. | enabler |
| 4.3 | Severity step returning one of four keys, with `Unclassified` reserved for failure. | [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) |
| 4.4 | Recommendations step: two to five action lines, always English, no citations. | [ADM-05](product/user-stories/administrator-reviewer.md#adm-05) |
| 4.5 | The graph: typed state, fixed sequence, no tool-calling nodes ([ADR-0006](decisions/0006-langgraph-as-state-machine-not-agent-loop.md)). | enabler |
| 4.6 | Success and failure contracts, including every `failure_reason` value. | [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) |
| 4.7 | Evaluation set with record-and-replay fixtures, and a test asserting no PII reaches the adapter. | enabler |

**Exit:** replayed evaluation output validates against the contracts; failures return the `Failed` payload instead of
raising; the PII-boundary test fails if masking is bypassed.

### Phase 5 — Department dashboard and triage

**Objective:** one place for staff to see, understand and decide. **Stories:** ADM-01, 03..09. **Depends on:** 1, 3, 4.

| Task | Description | Stories |
|---|---|---|
| 5.1 | Department-scoped ticket list, filtered by status, category and severity — **excluding `Received`**. | [ADM-01](product/user-stories/administrator-reviewer.md#adm-01) |
| 5.2 | Severity badge and sorting so `Critical` precedes `High` and the rest. | [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) |
| 5.3 | The manual-review flag, and manual category/severity entry on flagged tickets only. | [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) |
| 5.4 | Ticket detail: description rendered with direction isolation, photos, map link, citizen identity. | [ADM-06](product/user-stories/administrator-reviewer.md#adm-06) |
| 5.5 | Recommendations panel, with no citation affordance in v1. | [ADM-05](product/user-stories/administrator-reviewer.md#adm-05) |
| 5.6 | Approve and Dismiss. | [ADM-07](product/user-stories/administrator-reviewer.md#adm-07) |
| 5.7 | Team assignment, `Approved → In Progress`. | [ADM-08](product/user-stories/administrator-reviewer.md#adm-08) |
| 5.8 | The state machine enforced server-side, and a live department-wide status view. | [ADM-09](product/user-stories/administrator-reviewer.md#adm-09) |

**Exit:** a transition absent from the table is rejected by the server; each accepted transition writes an audit entry;
no ticket appears in the queue without a severity or the flag.

### Phase 6 — Maintenance execution

**Stories:** MNT-01, 03, 04. **Depends on:** 5.

| Task | Description | Stories |
|---|---|---|
| 6.1 | Task list scoped to the signed-in user's own team, with location and description. | [MNT-01](product/user-stories/maintenance.md#mnt-01) |
| 6.2 | Proof upload: photos and/or a completion report, same upload path as citizen photos. | [MNT-03](product/user-stories/maintenance.md#mnt-03) |
| 6.3 | Mark Completed, `In Progress → Verifying`, requiring at least one proof item, attributable to the individual. | [MNT-04](product/user-stories/maintenance.md#mnt-04) |

**Exit:** a team sees only its own tasks; completing one moves the ticket and makes proof visible to the reviewer.

### Phase 7 — Verification and closure

**Stories:** ADM-10..14, MNT-05. **Depends on:** 6.

| Task | Description | Stories |
|---|---|---|
| 7.1 | The `Verifying` queue for the department. | [ADM-10](product/user-stories/administrator-reviewer.md#adm-10) |
| 7.2 | Evidence review: proof photos and reports. | [ADM-11](product/user-stories/administrator-reviewer.md#adm-11) |
| 7.3 | Confirm, `Verifying → Done`, the only route to closure. | [ADM-12](product/user-stories/administrator-reviewer.md#adm-12) |
| 7.4 | Reject with a short note, `Verifying → In Progress`. | [ADM-13](product/user-stories/administrator-reviewer.md#adm-13) |
| 7.5 | The note visible on the crew's task, with re-upload and a fresh Completed action. | [MNT-05](product/user-stories/maintenance.md#mnt-05) |
| 7.6 | Confirm one reviewer may both assign and verify, covered by a test. | [ADM-14](product/user-stories/administrator-reviewer.md#adm-14) |
| 7.7 | Every rejection and resubmission kept in ticket history and the audit log. | enabler |

**Exit:** a rejected ticket returns to `In Progress` with the note visible; the loop can repeat; `Done` is reachable only
by confirmation.

### Phase 8 — Dashboard notification

**Stories:** ADM-02, MNT-02, part of MNT-05. **Depends on:** 5.

| Task | Description | Stories |
|---|---|---|
| 8.1 | Notification rows written in the same transaction as their triggering transition. | enabler |
| 8.2 | The four triggers and their recipients, one row per member of a team. | [ADM-02](product/user-stories/administrator-reviewer.md#adm-02), [MNT-02](product/user-stories/maintenance.md#mnt-02), [MNT-05](product/user-stories/maintenance.md#mnt-05) |
| 8.3 | Server-Sent Events stream with a heartbeat under the host's five-minute idle cutoff, reconnect, unread badge, mark-as-read, and state re-fetch after a gap. | [ADM-02](product/user-stories/administrator-reviewer.md#adm-02) |

**Exit:** each event produces exactly one notification to the right people and nobody else; a badge updates without a
page refresh; a dropped stream reconnects and catches up.

### Phase 9 — Citizen tracking

**Stories:** CIT-10. **Depends on:** 2, 3.

| Task | Description | Stories |
|---|---|---|
| 9.1 | Tracking page: enter a Ticket ID, see the status, in Arabic with an English toggle. | [CIT-10](product/user-stories/citizen.md#cit-10) |
| 9.2 | Every lifecycle status renders correctly, including `Received`, `Declined` with its reason, and a return to `In Progress`. | [CIT-10](product/user-stories/citizen.md#cit-10), [CIT-09](product/user-stories/citizen.md#cit-09) |
| 9.3 | Reveal status, category and timestamps only; one neutral response shape for unknown, malformed and not-yet-visible IDs; rate-limited lookups. | enabler |

**Exit:** no status renders wrong; a nonexistent ID and a valid-but-hidden one are indistinguishable to a caller.

### Phase 10 — Reporting

**Stories:** ADM-15. **Depends on:** 5. **No model in this phase.**

| Task | Description | Stories |
|---|---|---|
| 10.1 | Aggregates: counts by category, severity and status; time to close; rework rate. | enabler |
| 10.2 | Department scoping applied to every aggregate, server-side. | [ADM-15](product/user-stories/administrator-reviewer.md#adm-15) |
| 10.3 | Charts and tables on a reporting page, with figures that match a manual count of the same seeded rows. | [ADM-15](product/user-stories/administrator-reviewer.md#adm-15) |

**Exit:** a reviewer sees correct department-scoped figures; the test comparing aggregates to a hand count passes.

### Phase 11 — Quality, hardening, release

**Stories:** all 33. **Depends on:** 0..10.

| Task | Description |
|---|---|
| 11.1 | Unit and integration tests per phase, running in CI. |
| 11.2 | End-to-end scenarios: happy path to `Done`; `Declined` at validation; `Dismissed`; pipeline failure producing the manual-review flag; the proof-rejection loop; department isolation. |
| 11.3 | Pipeline tests: budget breach, lease expiry, parked job, loop guard, circuit breaker, and the PII boundary. |
| 11.4 | Security review: role and department enforcement, upload validation layering, rate limits, session and forgery defences, secret handling, and the public-read bucket's key shape. |
| 11.5 | Load test of submission and queue, **sized against the provider's requests-per-minute and tokens-per-day ceilings**, with a documented interpretation of failures at that boundary. |
| 11.6 | Acceptance testing with municipal staff, deployment to the single environment, monitoring, runbook and handover. |

**Exit:** all scenarios pass; no open critical or high defects; sign-off.

## 4. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Provider outage or rate limit | **Citizens cannot file complaints** — the check is fail-closed | Bounded by design and accepted in [ADR-0005](decisions/0005-synchronous-validation-fail-closed.md); abuse limits reduce self-inflicted throttling; [OQ-3](decisions/open-questions.md) is the paid-tier trigger |
| Daily token ceiling | ~25 tickets/day on one model; load tests fail at the provider | Split steps across models; prompt caching; size 11.5 to the ceiling |
| Wrong category or severity | Misprioritised work | Human review of every ticket; manual override (5.3); evaluation set (4.7) |
| Step or job failure | Ticket stuck unassessed and invisible | Two attempts then park, flag as `Pending` + Needs manual review; lease expiry recovers a dead worker |
| Anonymous public form abused | Quota drained, storage filled, spam tickets | Per-IP and per-ID limits, structural rejection before any call, challenge escalation (2.9) |
| National ID check digit is wrong | Legitimate complaints rejected | Warning only, never a rejection; [OQ-5](decisions/open-questions.md) |
| Public-read storage exposes images | Disclosure of property damage, work sites, possibly people | Random un-enumerable object keys; [OQ-7](decisions/open-questions.md) before launch |
| Two UI frameworks in one team | Divergent conventions, duplicated bugs | Independent apps by design; shared contract generation and shared CSS tokens, not shared components |
| Dashboard sub-path serving breaks on refresh | Staff cannot deep-link; looks like an app defect | CI deep-link check (0.7); [OQ-9](decisions/open-questions.md) |
| Single environment, no backup | A bad migration or lost project takes the permanent record | Migrations under an advisory lock; reviewed migration diffs; [OQ-8](decisions/open-questions.md) |
| Free database project pauses | Outage nobody caused | Keep-alive activity or a paid plan; documented in [CONTRIBUTING.md](../CONTRIBUTING.md) |
| Taxonomy never authored | Phases 2, 4, 10 stall | [OQ-1](decisions/open-questions.md) needs a name and a date before Phase 4 starts |

## Traceability

| Story | Summary | Phase | Tasks |
|---|---|---|---|
| [CIT-01](product/user-stories/citizen.md#cit-01) | Accessible Arabic-first form | 2 | 2.1 |
| [CIT-02](product/user-stories/citizen.md#cit-02) | Free-text description | 2 | 2.2 |
| [CIT-03](product/user-stories/citizen.md#cit-03) | Authority dropdown | 2, 3 | 2.3, 3.6 |
| [CIT-04](product/user-stories/citizen.md#cit-04) | Location | 2 | 2.4 |
| [CIT-05](product/user-stories/citizen.md#cit-05) | Name and national ID, recorded not verified | 2 | 2.5 |
| [CIT-06](product/user-stories/citizen.md#cit-06) | Photo attachments | 2 | 2.6 |
| [CIT-07](product/user-stories/citizen.md#cit-07) | Required-field alerts | 2 | 2.7 |
| [CIT-08](product/user-stories/citizen.md#cit-08) | Ticket ID on submit | 2 | 2.8 |
| [CIT-09](product/user-stories/citizen.md#cit-09) | Declined with a reason | 3, 9 | 3.2, 9.2 |
| [CIT-10](product/user-stories/citizen.md#cit-10) | Track by Ticket ID, incl. `Received` | 9 | 9.1, 9.2, 9.3 |
| [SUP-01](product/user-stories/administrator-reviewer.md#sup-01) | Manage admin/reviewer accounts | 1 | 1.4 |
| [SUP-02](product/user-stories/administrator-reviewer.md#sup-02) | Manage crew accounts | 1 | 1.5 |
| [SUP-03](product/user-stories/administrator-reviewer.md#sup-03) | Assign departments | 1 | 1.6 |
| [ADM-01](product/user-stories/administrator-reviewer.md#adm-01) | Department dashboard | 5 | 5.1 |
| [ADM-02](product/user-stories/administrator-reviewer.md#adm-02) | In-app notification | 8 | 8.2, 8.3 |
| [ADM-03](product/user-stories/administrator-reviewer.md#adm-03) | Severity, four levels | 5 | 5.2, 4.3 |
| [ADM-04](product/user-stories/administrator-reviewer.md#adm-04) | Needs manual review | 5 | 5.3, 3.5, 4.6 |
| [ADM-05](product/user-stories/administrator-reviewer.md#adm-05) | Recommendations, no citations | 5 | 5.5, 4.4 |
| [ADM-06](product/user-stories/administrator-reviewer.md#adm-06) | Full complaint details | 5 | 5.4 |
| [ADM-07](product/user-stories/administrator-reviewer.md#adm-07) | Approve or dismiss | 5 | 5.6 |
| [ADM-08](product/user-stories/administrator-reviewer.md#adm-08) | Assign a crew | 5 | 5.7 |
| [ADM-09](product/user-stories/administrator-reviewer.md#adm-09) | Live status | 5 | 5.8 |
| [ADM-10](product/user-stories/administrator-reviewer.md#adm-10) | Verifying queue | 7 | 7.1 |
| [ADM-11](product/user-stories/administrator-reviewer.md#adm-11) | Review proof | 7 | 7.2 |
| [ADM-12](product/user-stories/administrator-reviewer.md#adm-12) | Confirm and close | 7 | 7.3 |
| [ADM-13](product/user-stories/administrator-reviewer.md#adm-13) | Reject with note | 7 | 7.4 |
| [ADM-14](product/user-stories/administrator-reviewer.md#adm-14) | Same role assigns and verifies | 7 | 7.6 |
| [ADM-15](product/user-stories/administrator-reviewer.md#adm-15) | Deterministic reporting | 10 | 10.1, 10.2, 10.3 |
| [MNT-01](product/user-stories/maintenance.md#mnt-01) | Receive assigned tasks | 6 | 6.1 |
| [MNT-02](product/user-stories/maintenance.md#mnt-02) | Assignment notification | 8 | 8.2 |
| [MNT-03](product/user-stories/maintenance.md#mnt-03) | Upload proof | 6 | 6.2 |
| [MNT-04](product/user-stories/maintenance.md#mnt-04) | Mark Completed | 6 | 6.3 |
| [MNT-05](product/user-stories/maintenance.md#mnt-05) | Rejection and resubmit | 7, 8 | 7.5, 7.7, 8.2 |

**Coverage:** 33 of 33 stories mapped — 10 CIT, 3 SUP, 15 ADM, 5 MNT. No story was cut; three were reworded
(CIT-05, ADM-05, ADM-15) and one gained a state (CIT-10).
