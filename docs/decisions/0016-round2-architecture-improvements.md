# ADR-0016: Architectural Deepening Improvements (backend trio withdrawn)

- **Date:** 2026-12-04 (recorded); 2026-12-06 (resolved)
- **Commit:** d49892c
- **App-Version:** v1 MVP
- **Status:** superseded

## Question
How to improve the codebase architecture to reduce procedural friction and increase module depth, specifically focusing on core business logic in `apps/backend/`?

## Context
Initial Round 1 development prioritized feature parity and toolchain stability. Core domain logic in `apps/backend/app/domain` and `app/services` remains procedural and fragmented across several files, creating shallow modules.

## Options
1. `TicketLifecycleOrchestrator`: Consolidate lifecycle transitions and audit logging.
2. `TaxonomyDomainProvider`: Replace loose literal lookups with a formal provider interface.
3. `TicketIntakeEngine`: Encapsulate the entire intake pipeline (masking, validation, code generation).

## Choice
Proceed with all three safe improvements (no schema/auth/contract changes):
1. Consolidate ticket lifecycle orchestration.
2. Formalize taxonomy access.
3. Encapsulate ticket intake pipeline.

## Consequences
- Improved testability and AI-navigability due to deepening of core modules.
- Reduction in procedural code repetition in service layer.
- Simplified maintenance of domain rules.

## Resolution (2026-12-06)
The three backend options shipped only as **unreferenced skeletons** and were never wired
into any route, service, or test; two would have been unsafe if wired
(`ticket_lifecycle.py` swallowed `InvalidStateTransitionError`, masking Golden Rule 2's
loud HTTP 409; `intake_engine.py` hardcoded severity/recommendations). Code review found
them dead, and they were removed the same day:

- deleted `app/domain/{validation,ticket_services,taxonomy}.py`,
  `app/domain/providers/`, `app/services/engines/`, `app/services/orchestrators/`
  (all untracked; zero external references verified by grep before removal).

What actually landed from ROUND 2 and remains: `apps/admin/src/shared/staffWorkspace.tsx`,
`apps/portal/src/shared/queryOutcome.ts`, and the pre-existing `app/domain/state_machine.py`
layering. The intended consolidation benefits were **not** achieved; the procedural-fragmentation
concern in Context remains open (see `docs/decisions/open-questions.md`).
