# Staff Operations Dashboard (`apps/admin`)

English-only LTR (`<html lang="en" dir="ltr">`, `DirectionProvider initialDirection="ltr" detectDirection={false}`) municipal operations app wrapped in `AdminShell` and guarded by `StaffGateRendition`. Grounded in `apps/admin/src/app/` and [dashboard.html](../../../apps/admin/prototype/dashboard.html).

## Main pages

- [Department Queue](_.md) — `/` — protected (`reviewer`) department queue with 4 KPI cards, status/severity filters, manual refresh, and severity-sorted table
- [Ticket Segment](tickets/index.md) — `/tickets/*` — protected (`reviewer`) single-ticket dossier, AI recommendations, override, triage/verification actions, and audit log
- [Maintenance Tasks](maintenance.md) — `/maintenance` — protected (`maintenance`) team-scoped field execution view with `proofs` bucket upload and completion submission

## Complementary pages

- [Staff Sign In](login.md) — `/login` — Supabase Auth email/password sign-in gate for seeded municipal accounts

## Local shell & role boundaries

- **Shell (`AdminShell`):** Sticky topbar showing department label, role-filtered navigation (`Department Queue` for `reviewer` only; `Maintenance Tasks` link), operator name/role, offline badge + `AppErrorBanner`, and Sign Out button (`router.replace('/login')`).
- **Role gate (`StaffGateRendition`):** Renders inline `loading`, `unauthenticated` (CTA -> `/login`), `error` (retry), or `forbidden` (routes `maintenance` away from `/` and `/tickets/[id]`, and `reviewer` away from `/maintenance` when viewing directly).
- **Bidi isolation:** All citizen-authored text (`description`, `citizen_name`, `address_text`, `rejection_note`, `completion_report`) renders inside `@ccs/ui` `AppBidiText` (`dir="auto"` / `<bdi>`).
