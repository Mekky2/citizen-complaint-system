# Documentation

> The map of the whole document set. Start here if you do not know where something lives.

This is a wiki-style documentation set: **every concern has exactly one home**, and other documents link to it instead of
repeating it. When you need to state something that is already defined elsewhere — a status, a severity, a limit, a
permission — link it. Restating it is how this set got duplicated once before.

## Where things live

| Directory | Concern |
|---|---|
| [product/](product/README.md) | What the system is, who uses it, what it promises, what is deferred |
| [tech/](tech/README.md) | How it works: components, statuses, pipeline, contracts, data, access, notifications, language, build |
| [decisions/](decisions/README.md) | Why it is this way: architecture records, the running decision log, open questions |
| [plan.md](plan.md) | Delivery: phases, tasks, milestones, risks, traceability |
| [structure.md](structure.md) | The four units of code, their ownership, allowed dependencies |

## Every document

| Document | What question it answers |
|---|---|
| [product/overview.md](product/overview.md) | What is this system, what does v1 deliver, what is deferred and why |
| [product/user-stories/citizen.md](product/user-stories/citizen.md) | CIT-01…10 — the anonymous citizen's requirements |
| [product/user-stories/administrator-reviewer.md](product/user-stories/administrator-reviewer.md) | SUP-01…03, ADM-01…15 — onboarding, triage, verification, reporting |
| [product/user-stories/maintenance.md](product/user-stories/maintenance.md) | MNT-01…05 — crews, tasks, proof, rework |
| [product/user-stories/README.md](product/user-stories/README.md) | Story format, ID conventions, rules for this directory |
| [structure.md](structure.md) | Which unit owns what, and what may depend on what |
| [plan.md](plan.md) | Build order, task IDs, exit criteria, risks, story traceability |
| [tech/architecture.md](tech/architecture.md) | Components and their unit ownership; the flow of one ticket |
| [tech/ticket-workflow.md](tech/ticket-workflow.md) | **Status vocabulary and the state machine** — the only place either is defined |
| [tech/analysis-pipeline.md](tech/analysis-pipeline.md) | **Classification vocabulary**, steps, budgets, quota arithmetic, failure policy, privacy boundary |
| [tech/contracts.md](tech/contracts.md) | Exact message shapes: submission, tracking, pipeline in/out, internal job endpoints |
| [tech/data-platform.md](tech/data-platform.md) | Entities, connection discipline, migrations, attachments, durability |
| [tech/access-control.md](tech/access-control.md) | Roles and permission matrix, session and CSRF, identity fields, Ticket IDs, abuse limits, audit log |
| [tech/notifications.md](tech/notifications.md) | The four triggers, recipients, SSE delivery constraints |
| [tech/localization.md](tech/localization.md) | Arabic-first RTL, English dashboard, mixed-direction rules, model output language |
| [tech/deployment.md](tech/deployment.md) | Two services from one repo, build rules, one environment, CI jobs, testing strategy |
| [decisions/README.md](decisions/README.md) | Index of architecture records and when to write one |
| [decisions/log.md](decisions/log.md) | D1…D23 rulings and A1…A13 assumptions |
| [decisions/open-questions.md](decisions/open-questions.md) | OQ-1…OQ-10 — everything still undecided, with owner and blocker |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Branching, commits, pull requests, Definition of Done, secrets, the shared database |

## Working rules

* New document: put it in the directory whose concern it matches, give it one concern, and open it with two or three lines
  stating what it covers and which document a reader needs first.
* **You must update this index whenever a document is added, removed or moved.** An out-of-date map is worse than no map,
  because people trust it.
* A decision that changes how the system is built gets an architecture record in [decisions/](decisions/README.md), and
  the documents it affects get edited to match in the same pull request. A decision that is smaller belongs in
  [decisions/log.md](decisions/log.md).
* When behaviour changes and the documents do not, the change is not done.
