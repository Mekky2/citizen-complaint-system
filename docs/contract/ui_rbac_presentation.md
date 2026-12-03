# UI RBAC Presentation

- **Description:** Evaluating CASL ability rules in `@ccs/core/policies` to show, hide, or disable staff routes, navigation links, and action buttons in `apps/admin`; excludes authoritative authorization enforcement, data filtering, and cross-department isolation.
- **Ownership:** OoU — Frontend Next.js (Layer 2).
- **Reason:** Centralizing UI capability checks in one declarative CASL policy module improves staff UX and prevents components from scattering ad-hoc role conditionals (User experience + Maintainability). Permitted strictly for presentation: client code is never a security boundary, and every action remains enforced server-side.

## References

- [Staff Department and Team Scoping](staff_department_and_team_scoping.md) — owns authoritative JWT verification and SQL scoping; this contract never substitutes for it.

## How To Do It

Build the CASL ability instance from the authenticated staff profile's `role`, `department_id`, and `team_id`, and query it in views/components for control visibility only. Never assume hidden UI controls protect an endpoint or dataset.
