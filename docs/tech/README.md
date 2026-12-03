# Tech

> Implementation-level design: how the pieces work and what each one owns. Product intent is in
> [../product/](../product/); the reasoning behind these shapes is in [../decisions/](../decisions/).

| Doc | Answers |
|---|---|
| [architecture.md](architecture.md) | Components, Mermaid flow diagram, and which of the four units owns each |
| [ticket-workflow.md](ticket-workflow.md) | **The one definition** of the two status layers, the state machine, and how model output becomes ticket status |
| [taxonomy.md](taxonomy.md) | **The locked 4 departments × 4 categories (16 total)** seeded into Postgres |
| [analysis-pipeline.md](analysis-pipeline.md) | What the model decides, its vocabulary, `SYNC_MODEL`/`PIPELINE_MODEL`, time and call budgets, quota, and failure policy |
| [contracts.md](contracts.md) | Exact messages: submission, tracking, pipeline in/out, internal job endpoints, Bearer JWT staff API |
| [data-platform.md](data-platform.md) | Supabase Local entities (`user_profile`, etc.), connection discipline, migrations, direct bucket uploads |
| [access-control.md](access-control.md) | Roles, Supabase Auth Bearer JWT + CORS, department scoping, 14-digit National ID rules, Ticket IDs, audit log |
| [notifications.md](notifications.md) | Deferred v1.1 SSE notification spec (v1 MVP uses manual refresh) |
| [localization.md](localization.md) | Arabic-first RTL Next.js portal, English LTR Next.js dashboard, bidi isolation, English model output |
| [deployment.md](deployment.md) | Local-first setup (`Supabase Local` + FastAPI + Worker + 2× Next.js), Railway production target, CI & testing |

Reading order for a newcomer: `architecture` → `ticket-workflow` → `taxonomy` → `analysis-pipeline` → `contracts`, then
whatever the task touches.
