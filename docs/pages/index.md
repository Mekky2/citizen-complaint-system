# Pages — Root Map

Complete route-mirroring inventory for `apps/portal` (`@ccs/portal`) and `apps/admin` (`@ccs/admin`) in `v1 MVP` ([plan.md](../plan.md) v4.0). Every directory carries a shard `index.md`; every page file carries its own internal spec.

## Portal (`apps/portal` — Arabic-first RTL)

Map: [portal/index.md](portal/index.md) · Ticket segment: [portal/tickets/index.md](portal/tickets/index.md)

### Main

- [Citizen Landing](portal/_.md) — `/` · main · public · confirmed — hero, 3 feature cards, 4-step flow, submit/track CTAs (`apps/portal/src/app/page.tsx`)
- [Citizen Home](portal/home.md) — `/home` · main · private · confirmed — signed-in citizen overview with 3 count cards and recent 5 tickets (`apps/portal/src/app/home/page.tsx`)
- [Submit Complaint](portal/submit.md) — `/submit` · main · public · confirmed — authority select, description, 14-digit National ID, `react-leaflet` pin, photo dropzone, receipt (`apps/portal/src/app/submit/page.tsx`)
- [Track Ticket](portal/track.md) — `/track` · main · public · confirmed — anonymous 8-char Ticket ID lookup with status timeline and `Declined` reason (`apps/portal/src/app/track/page.tsx`)
- [Citizen Profile](portal/profile.md) — `/profile` · main · private · confirmed — read-only citizen identity summary with masked National ID (`apps/portal/src/app/profile/page.tsx`)
- [My Tickets](portal/tickets/_.md) — `/tickets` · main · private · confirmed — signed-in citizen complaint list with status filter and manual refresh (`apps/portal/src/app/tickets/page.tsx`)
- [Citizen Ticket Detail](portal/tickets/[id].md) — `/tickets/[id]` · main · private · confirmed — citizen-facing ticket timeline, map preview, and status audit log (`apps/portal/src/app/tickets/[id]/page.tsx`)

### Complementary

- [Citizen Sign In](portal/login.md) — `/login` · complementary · public · confirmed · family: auth-entry — optional citizen sign-in detour redirecting to `/home` (`apps/portal/src/app/login/page.tsx`)
- [Citizen Registration](portal/register.md) — `/register` · complementary · public · confirmed · family: auth-entry — optional citizen account signup with 4-part Arabic name and 14-digit National ID (`apps/portal/src/app/register/page.tsx`)

## Admin (`apps/admin` — English-only LTR)

Map: [admin/index.md](admin/index.md) · Ticket segment: [admin/tickets/index.md](admin/tickets/index.md)

### Main

- [Department Queue](admin/_.md) — `/` · main · protected (`reviewer`) · confirmed — 4 KPI cards, status/severity filters, manual refresh, severity-sorted queue (`apps/admin/src/app/page.tsx`)
- [Ticket Detail & Verification](admin/tickets/[id].md) — `/tickets/[id]` · main · protected (`reviewer`) · confirmed — 8/4 dossier, AI output & override, state-driven triage/verify actions, audit trail (`apps/admin/src/app/tickets/[id]/page.tsx`)
- [Maintenance Tasks](admin/maintenance.md) — `/maintenance` · main · protected (`maintenance`) · confirmed — team-scoped task list/7-5 split with `proofs` upload, completion report, rework note (`apps/admin/src/app/maintenance/page.tsx`)

### Complementary

- [Staff Sign In](admin/login.md) — `/login` · complementary · public · confirmed · family: auth-entry — Supabase Auth email/password gate for seeded staff accounts (`apps/admin/src/app/login/page.tsx`)

## Framework & Condition Fallbacks (No Route File)

| Condition | App | Trigger | Surface |
|---|---|---|---|
| Network offline | `portal`, `admin` | `useNetworkCondition().isOnline === false` | Persistent warning `AppErrorBanner` inside `PortalShellRendition` / `AdminShell` (`Offline` pill + disabled submit) |
| Unknown route (404) & route error/loading | `portal`, `admin` | Unmatched Next.js App Router path, unhandled route error, or async segment suspension | Custom `apps/portal/src/app/{not-found,error,loading}.tsx` and `apps/admin/src/app/{not-found,error,loading}.tsx` |
| Malformed or unknown Ticket ID | `portal`, `admin` | `TicketIdSchema` parse fails or API `NotFoundError` | Uniform neutral inline `AppEmptyState` on `/track` & `/tickets/[id]` (`portal`); `AppErrorBanner` on `/tickets/[id]` (`admin`) |

## Exclusions

| Screen | Intended Route | Decision | Reason | Source | Revisit when |
|---|---|---|---|---|---|
| Super Admin account CRUD UI (`SUP-01..03`) | `/admin/users` (none) | deferred (`v1.1`) | Seeded Supabase Local Auth + `user_profile` rows suffice for course demo; avoids CRUD scope | [overview.md](../product/overview.md), [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md) | Live municipal onboarding |
| Dedicated Reporting & Charts (`ADM-15`) | `/reports` (none) | deferred (`v1.1`) | Replaced by 4 basic count KPI cards above Department Queue; AI analytics cut permanently | [overview.md](../product/overview.md), [ADR-0008](../decisions/0008-analytics-is-not-ai.md), [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md) | Post-MVP operational analytics phase |
| Real-time SSE Notifications (`ADM-02`, `MNT-02`) | `/notifications` (none) | deferred (`v1.1`) | Manual refresh button on queue and task lists suffices for single-demo shifts | [overview.md](../product/overview.md), [notifications.md](../tech/notifications.md), [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md) | Multi-operator production shifts |
| Live Geographic Map View | `/map` (none) | excluded | Stitch prototype extra; staff inspect coordinates via Google Maps link on `/tickets/[id]` and `/maintenance` | [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md), `AGENTS.md` §4 | Post-MVP spatial operations request |
| PDF/Excel Exports, SLA Gauges, 9-Stage Stepper, Crew Chat | — | excluded | Stitch prototype extras removed to keep 3-screen admin UI focused on LangGraph triage & HITL | [ADR-0013](../decisions/0013-mvp-scope-trim-for-agent-focus.md), [D29](../decisions/log.md) | Post-MVP reporting & field comms |
| Legal / Trust Secondary Pages (ToS, Privacy, Contact, Status) | `/terms`, `/privacy` | excluded | Local-first course demo; no public legal entity or production SLA host in `v1 MVP` | [plan.md](../plan.md), [ADR-0012](../decisions/0012-supabase-local-and-auth-storage-boundaries.md) | Public Railway launch |

## Redirects

No Next.js config (`next.config.ts`) or standalone redirect route stubs exist; all redirects are client-side session/role guards:

| From | To | Type | User sees | Reason |
|---|---|---|---|---|
| `/login`, `/register` (`portal`) | `/home` | `router.replace` | Citizen overview | Authenticated citizens cannot linger on auth forms (`CitizenLoginView`, `CitizenRegisterView`) |
| Any protected shell action (`portal`) | `/` | `router.push` | Citizen landing | Sign-out in `PortalShell` clears session and returns to public landing |
| `/login` (`admin`) | `/` (`reviewer`) or `/maintenance` (`maintenance`) | `router.replace` | Role-appropriate workspace | `StaffLoginView` routes authenticated staff directly to their operational home |
| `/`, `/tickets/[id]`, `/maintenance` (`admin`) | `/login` | `router.replace` | Staff sign-in card | Sign-out in queue, detail, or maintenance view terminates session |

## Splits

| Was | Became | Tests | Left together | Date |
|---|---|---|---|---|
| `apps/admin/prototype/dashboard.html` (single-page 3-tab JS prototype) | `admin/` (`/`), `admin/tickets/[id]`, `admin/maintenance` | deep-link, audience (`reviewer` vs `maintenance`), model | 4 KPI cards + filters stay on `/`; AI card + override + actions + audit stay on `/tickets/[id]` | 2026-12-03 |

## States / Modals

Non-route overlays and inline state gates owned by existing pages:

- **`AppConfirmModal` (`packages/ui/src/adaptive/AppConfirmModal.tsx`):** 3 instances inside `TicketActionsComponent` on `admin` `/tickets/[id]`: (1) *Dismiss Complaint* (`Pending → Dismissed`, danger), (2) *Confirm Proof & Close Ticket* (`Verifying → Done`, primary), (3) *Reject Proof & Return to Crew* (`Verifying → In Progress`, danger with mandatory ≥ 3-char rejection note textarea).
- **`admin` `/tickets/[id]` state-driven action panels (`TicketActionsComponent`):** `Pending` (Approve / Dismiss + inline override in `AiRecommendationsCardComponent`), `Approved` (Assign team dropdown + Dispatch + inline override), `In Progress` (read-only assigned crew notice), `Verifying` (Confirm / Reject proof), `Done` / `Dismissed` / `Declined` (terminal notice).
- **Inline access gates (`StaffGateRendition` in `admin`; empty-state gate in `portal`):** `loading`, `unauthenticated` (CTA to `/login`), `error` (retry), and `forbidden` (role mismatch CTA between `/` and `/maintenance`).

## Open Decisions

| Decision | Conflict / Options | Owner | Needed by |
|---|---|---|---|
| Citizen account routes in `apps/portal` (`/home`, `/login`, `/register`, `/profile`, `/tickets`, `/tickets/[id]`) | **Doc vs code conflict:** [D16](../decisions/log.md) and [plan.md](../plan.md) defer citizen accounts to `v1.1`, while `apps/portal/src/app/` implements all 6 routes. Options: (A) update D16/`plan.md` to include optional citizen accounts in `v1`, or (B) hide/remove citizen auth routes for anonymous-only `v1 MVP` demo. | Project owner | Before Phase 9 demo freeze |
