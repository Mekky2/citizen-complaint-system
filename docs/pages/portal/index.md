# Citizen Portal (`apps/portal`)

Arabic-first RTL (`<html lang="ar" dir="rtl">`, Mantine `DirectionProvider` + `@ccs/core/i18n` English toggle) public complaint and tracking portal wrapped in `PortalShell`.

## Main pages

- [Citizen Landing](_.md) — `/` — public landing with hero, 3 feature cards, 4-step workflow, and submit/track CTAs
- [Citizen Home](home.md) — `/home` — private signed-in overview with 3 ticket counters and 5 most recent complaints
- [Submit Complaint](submit.md) — `/submit` — public/citizen complaint submission with department select, `react-leaflet` pin, National ID, and photo dropzone
- [Track Ticket](track.md) — `/track` — public 8-character Ticket ID lookup with timeline and decline reason
- [Citizen Profile](profile.md) — `/profile` — private read-only citizen profile with masked 14-digit National ID
- [Ticket Segment](tickets/index.md) — `/tickets/*` — signed-in citizen complaint list and single-ticket detail view

## Complementary pages

- [Citizen Sign In](login.md) — `/login` — optional citizen sign-in detour; redirects authenticated sessions to `/home`
- [Citizen Registration](register.md) — `/register` — optional citizen registration with 4-part Arabic name, Egyptian phone, and 14-digit National ID

## Local shell & shared conditions

- **Shell (`PortalShell` / `PortalShellRendition`):** Top bar switches nav links between anonymous (`/`, `/submit`, `/track`, `/tickets`) and authenticated (`/home`, `/submit`, `/track`, `/tickets`, `/profile`), hosts the `ar`/`en` locale toggle, and renders a persistent offline `AppErrorBanner` when `useNetworkCondition().isOnline` is false.
- **Note on citizen auth routes:** `/home`, `/login`, `/register`, `/profile`, `/tickets`, and `/tickets/[id]` exist in code (`apps/portal/src/app/`), flagged in [root Open Decisions](../index.md#open-decisions) against [D16](../../decisions/log.md).
