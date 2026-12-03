# Documentation

> The map of the whole document set. Start here if you do not know where something lives.

This is a wiki-style documentation set: **every concern has exactly one home**, and other documents link to it instead of
repeating it. When you need to state something that is already defined elsewhere — a status, a severity, a limit, a
permission — link it. Restating it is how this set got duplicated once before.

## Where things live

| Directory | Concern |
|---|---|
| [product/](product/README.md) | What the system is, who uses it, what v1 MVP delivers, and what is deferred |
| [tech/](tech/README.md) | How it works: components, statuses, taxonomy, pipeline, contracts, data, access, localization, local run & Railway deploy |
| [decisions/](decisions/README.md) | Why it is this way: architecture records (`0001`–`0013`), the running decision log, open questions |
| [plan.md](plan.md) | Delivery (v4.0 MVP): phases, tasks, milestones, risks, traceability |
| [structure.md](structure.md) | The four units of code, their ownership, allowed dependencies |

## Every document

| Document | What question it answers |
|---|---|
| [product/overview.md](product/overview.md) | What is this system, what does v1 MVP deliver, what is deferred and why |
| [product/user-stories/citizen.md](product/user-stories/citizen.md) | CIT-01…10 — the anonymous citizen's requirements |
| [product/user-stories/administrator-reviewer.md](product/user-stories/administrator-reviewer.md) | SUP-01…03 (deferred), ADM-01…15 — triage, verification, KPIs |
| [product/user-stories/maintenance.md](product/user-stories/maintenance.md) | MNT-01…05 — crews, tasks, proof, rework |
| [product/user-stories/README.md](product/user-stories/README.md) | Story format, ID conventions, v1 MVP vs. deferred counts |
| [structure.md](structure.md) | Which unit owns what, and what may depend on what |
| [plan.md](plan.md) | Build order (Phases 0–9), task IDs, exit criteria, risks, story traceability |
| [tech/architecture.md](tech/architecture.md) | Components, Mermaid flow diagram, and unit ownership |
| [tech/ticket-workflow.md](tech/ticket-workflow.md) | **Status vocabulary and the state machine** — the only place either is defined |
| [tech/taxonomy.md](tech/taxonomy.md) | **Locked 4 departments × 4 categories (16 total)** — single source of truth |
| [tech/analysis-pipeline.md](tech/analysis-pipeline.md) | **Classification vocabulary**, steps, `SYNC_MODEL`/`PIPELINE_MODEL`, budgets, quota, privacy boundary |
| [tech/contracts.md](tech/contracts.md) | Exact message shapes: submission, tracking, pipeline in/out, internal job endpoints, Bearer JWT staff API |
| [tech/data-platform.md](tech/data-platform.md) | Supabase Local entities (`user_profile`, etc.), migrations, direct bucket uploads, durability |
| [tech/access-control.md](tech/access-control.md) | Roles, Supabase Auth Bearer JWT + CORS, department scoping, 14-digit National ID rules, Ticket IDs, audit log |
| [tech/notifications.md](tech/notifications.md) | Deferred v1.1 SSE notification design (v1 MVP uses manual refresh) |
| [tech/localization.md](tech/localization.md) | Arabic-first RTL portal, English LTR dashboard, mixed-direction rules, English model output |
| [tech/deployment.md](tech/deployment.md) | Local-first demo (`Supabase Local` + Next.js + FastAPI + Worker), Railway production path, CI & testing |
| [decisions/README.md](decisions/README.md) | Index of architecture records (`0001`–`0013`) and when to write one |
| [decisions/log.md](decisions/log.md) | D1…D29 rulings and A1…A13 assumptions |
| [decisions/open-questions.md](decisions/open-questions.md) | Pre-production triggers (`OQ-3`, `OQ-4`, `OQ-7`, `OQ-8`) and resolved v1 questions |
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Branching, commits, pull requests, Definition of Done, secrets |

## Working rules

* New document: put it in the directory whose concern it matches, give it one concern, and open it with two or three lines
  stating what it covers and which document a reader needs first.
* **You must update this index whenever a document is added, removed or moved.** An out-of-date map is worse than no map,
  because people trust it.
* A decision that changes how the system is built gets an architecture record in [decisions/](decisions/README.md), and
  the documents it affects get edited to match in the same pull request. A decision that is smaller belongs in
  [decisions/log.md](decisions/log.md).
* When behaviour changes and the documents do not, the change is not done.
