---
name: Track Ticket
url: /track
access: public
kind: main
app: portal
status: confirmed
---

Anonymous Ticket-ID tracking screen where any citizen enters an 8-character code (or arrives via `/track?id=...`) to check lifecycle progress without signing in.

## Inside

    TrackPage (apps/portal/src/app/track/page.tsx)   # awaits searchParams.id -> initialTicketId
      └─ TicketTrackingView            # reads direction, isOnline; validates TicketIdSchema; runs trackTicketEffect on submit or initialTicketId
           └─ TicketTrackingRendition
                ├─ Header & search bar # AppPageHeader + LTR Ticket ID input (max 8 chars, uppercased) + Track button
                └─ Outcome area
                     ├─ idle           # search form only
                     ├─ loading        # button loading spinner
                     ├─ not-found      # uniform neutral AppEmptyState (shared for malformed IDs & 404 NotFoundError)
                     ├─ error          # AppErrorBanner with retry action
                     └─ found          # Ticket ID + AppCopyButton, AppStatusPill, StatusTimelineComponent, conditional Declined reason banner, metadata grid (department, category, created_at, updated_at)

## Privacy boundary

- Displays status, department, category, timestamps, and `decline_reason` (when `Declined`) only — never citizen PII or internal proof rejection notes ([ticket-workflow.md](../../tech/ticket-workflow.md)).
