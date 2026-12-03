---
name: Citizen Ticket Detail
url: /tickets/[id]
access: private
kind: main
app: portal
status: confirmed
---

Signed-in citizen detail screen for one complaint, combining lifecycle timeline, original description, read-only map pin, attachment metadata, and status audit entries.

## Inside

    TicketDetailPage (apps/portal/src/app/tickets/[id]/page.tsx)   # awaits params.id -> ticketId
      └─ TicketDetailView              # reads direction, citizenSession; validates TicketIdSchema; runs getCitizenTicketEffect
           └─ TicketDetailRendition
                ├─ Back link           # -> /tickets
                ├─ Gate / error states # unauthenticated -> /login | not-found (invalid/404) | error (retry) | loading skeletons
                └─ Ready               # multi-section detail
                     ├─ Summary card   # Ticket ID + AppCopyButton, AppStatusPill, StatusTimelineComponent, Pending notice or Declined reason banner
                     └─ 2-col grid
                          ├─ Primary   # Description card (AppBidiText + department, category, created/updated) + Audit Log card (status transitions & timestamps)
                          └─ Secondary # Location card (read-only MapPinFieldComponent + address_text + Google Maps external link) + Attachments card (index + MIME badge)

## Privacy boundary

- Exposes citizen-safe lifecycle audit transitions and attachments only; internal staff notes and AI recommendations are excluded.
