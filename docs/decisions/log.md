# Decisions and assumptions log

> The running list of rulings that are too small for an architecture record but still bind the work. Anything meeting
> all three ADR tests gets its own numbered file — see [README.md](README.md). "Source" says how a value arrived:
> confirmed by the project owner, delegated to design, or still an assumption.

## Product and domain decisions

| # | Decision | Source |
|---|---|---|
| D1 | Model processing status is separate from ticket lifecycle status; a finished analysis maps to `Pending`. | Confirmed |
| D2 | `Verifying` sits between `In Progress` and `Done`. | Confirmed |
| D3 | A complaint whose content does not match its chosen authority is declined. | Confirmed; now enforced synchronously — [ADR-0005](0005-synchronous-validation-fail-closed.md) |
| D4 | Call and timeout limits follow published defaults and are configurable, never hard-coded. | Delegated to design; restated in [ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md) |
| D5 | Citizens track by Ticket ID; in-app notification is dashboard-only. | Confirmed |
| D6 | Photo attachments are optional. | Confirmed |
| D7 | ~~The knowledge base is developer-maintained.~~ **Superseded** — retrieval cut from v1. [ADR-0007](0007-cut-rag-from-v1.md) | Superseded 2026-11-01 |
| D8 | Extra PII handling beyond the masking middleware is not a priority. | Confirmed — but masking is now a compliance boundary, [ADR-0006](0006-langgraph-as-state-machine-not-agent-loop.md) |
| D9 | Rejected proof returns the ticket to `In Progress`. | Confirmed |
| D10 | No blocker reporting for maintenance teams. | Confirmed |
| D11 | The same reviewer may assign and verify one ticket. | Confirmed |
| D12 | Supabase is the data platform; the Data API is disabled; all access through the backend except the documented storage exception. | Confirmed — [ADR-0003](0003-supabase-as-data-platform.md), [ADR-0009](0009-storage-and-retention.md) |
| **D13** | Category is a problem type *within* a department, not a second copy of the department list. | Confirmed 2026-11-01 |
| **D14** | Severity is `Critical`, `High`, `Medium`, `Low`. `Weak` retired as a translation artefact; `Unclassified` is set only on pipeline failure. | Confirmed 2026-11-01 |
| **D15** | `Received` is a lifecycle status: stored, queued, not yet analysed. Such tickets are excluded from the reviewer queue. | Confirmed 2026-11-01 — [ADR-0004](0004-async-analysis-with-a-postgres-job-queue.md) |
| **D16** | Citizens have no accounts, ever in v1. The Ticket ID is the only handle. | Confirmed 2026-11-01 |
| **D17** | Maintenance teams are groups of individual accounts; a team is never a shared login. | Confirmed 2026-11-01 |
| **D18** | Notifications are delivered by Server-Sent Events from the dashboard's own origin. | Confirmed 2026-11-01 — delivery rules and constraints in [notifications.md](../tech/notifications.md) |
| **D19** | The portal is Arabic-first right-to-left; the dashboard is English-only and isolates foreign-direction content. | Confirmed 2026-11-01 — [localization.md](../tech/localization.md) |
| **D20** | Recommendations are always generated in English; categories and severities are stored as keys. | Confirmed 2026-11-01 |
| **D21** | Names and national ID numbers are masked before **every** model call, including the synchronous one. | Confirmed 2026-11-01 |
| **D22** | National IDs are validated structurally; the check digit is a warning, never a rejection, and [CIT-05](../product/user-stories/citizen.md#cit-05) says "recorded", not "verified". | Confirmed 2026-11-01 |
| **D23** | Departments and categories are seeded database rows, not enumerations in code. | Confirmed 2026-11-01 |

## Assumptions

Still assumptions — each is cheap to change now and expensive to change after real data exists.

| # | Assumption | Status |
|---|---|---|
| A1 | `Dismissed` is terminal. | Assumption |
| A2 | `In Progress` begins when a reviewer assigns a team. | Assumption |
| A3 | Required fields: description, authority, location, name, national ID. | Assumption |
| A4 | Photo limits: JPEG/PNG, 5 images, 5 MB each. | Assumption; count enforced by the API — [ADR-0009](0009-storage-and-retention.md) |
| A5 | Proof rejection carries a short note. | Assumption, to confirm |
| A6 | Marking a task Completed requires at least one proof item. | Assumption |
| A7 | The tracking page shows only status, category and timestamps. | Assumption |
| A8 | Reviewers may set category and severity manually on flagged tickets. | Derived from [ADM-04](../product/user-stories/administrator-reviewer.md#adm-04) |
| A9 | One database project is enough for now; the free tier allows two active projects and pauses idle ones. | Assumption — [ADR-0010](0010-one-environment.md) |
| **A10** | Four departments and roughly twenty categories is the right first taxonomy. | Assumption — see [OQ-1](open-questions.md) |
| **A11** | The provider's free tier is adequate for the whole project lifetime. | Assumption, likely false at launch — see [OQ-3](open-questions.md) |
| **A12** | Recompressed photos remain acceptable as proof of work. | Assumption |
| **A13** | The Egyptian national-ID check digit follows the community weighted mod-11 rather than Luhn. | Assumption, sources conflict — [OQ-5](open-questions.md) |
