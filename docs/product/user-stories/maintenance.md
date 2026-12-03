# Maintenance team member — user stories

> Each story has an ID referenced from the [plan](../../plan.md). Lifecycle transitions are defined once in the
> [ticket workflow](../../tech/ticket-workflow.md).

Stories for the crew that fixes the problem. They sign in as individuals belonging to one team, never as a shared
team login, so that every completed task and uploaded proof is attributable.

* <a id="mnt-01"></a>**[MNT-01] As a maintenance team member**, I want a task list showing only the tasks assigned to
  my team, with the location and description, so that I know exactly where to go and what to repair.

* <a id="mnt-02"></a>**[MNT-02] *(Deferred to v1.1 — [ADR-0013](../../decisions/0013-mvp-scope-trim-for-agent-focus.md))* As a maintenance team member**, I want an in-app notification when a task is assigned
  to my team, so that I can start without delay. *(v1 MVP uses manual refresh on the task list.)*

* <a id="mnt-03"></a>**[MNT-03] As a maintenance team member**, I want to upload photographic evidence or a completion
  report, so that I can prove the work was executed.

* <a id="mnt-04"></a>**[MNT-04] As a maintenance team member**, I want to mark the task **Completed**, moving the
  ticket to `Verifying`, so that the administration knows my part is done and awaiting confirmation. *(At least one
  proof item is required.)*

* <a id="mnt-05"></a>**[MNT-05] As a maintenance team member**, I want to see the administrator's rejection note when
  my proof is refused, and be notified, so that I know what to fix, can re-upload proof, and can mark the task
  Completed again.

> Out of scope by decision: teams have no blocker-reporting feature. The only task actions are uploading proof and
> marking the task Completed. See [decision D10](../../decisions/log.md).
