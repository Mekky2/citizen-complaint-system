# Tech

> Implementation-level design: how the pieces work and what each one owns. Product intent is in
> [../product/](../product/); the reasoning behind these shapes is in [../decisions/](../decisions/).

| Doc | Answers |
|---|---|
| [architecture.md](architecture.md) | Which components exist, and which of the four units owns each |
| [ticket-workflow.md](ticket-workflow.md) | **The one definition** of the two status layers, the state machine, and how model output becomes ticket status |
| [analysis-pipeline.md](analysis-pipeline.md) | What the model decides, its vocabulary, its time and call budgets, its quota ceiling, and how it fails |
| [contracts.md](contracts.md) | The exact messages: what the form sends, what the worker receives and returns, and the internal job endpoints |
| [data-platform.md](data-platform.md) | Entities, connection discipline, migrations, attachment upload/read/retention |
| [access-control.md](access-control.md) | Roles and the permission matrix, session and CSRF, identity fields, Ticket IDs, abuse limits, the audit log |
| [notifications.md](notifications.md) | The four triggers, who receives each, and the SSE constraints that must be built in |
| [localization.md](localization.md) | Arabic-first right-to-left portal, English dashboard, mixed-direction text rules, output language |
| [deployment.md](deployment.md) | Two services from one repo, build rules, one environment, CI jobs, the testing strategy |

Reading order for a newcomer: architecture → ticket-workflow → analysis-pipeline → contracts, then whatever the task
touches. Two documents are load-bearing in the sense that everything else links to them rather than restating them:
**ticket-workflow.md** owns status vocabulary, **analysis-pipeline.md** owns classification vocabulary. If you are about
to write a table of states or severities somewhere else, stop and link instead.
