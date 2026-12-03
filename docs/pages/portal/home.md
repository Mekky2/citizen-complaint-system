---
name: Citizen Home
url: /home
access: private
kind: main
app: portal
status: confirmed
---

Signed-in citizen overview summarizing complaint counts and the five most recent submissions, with quick entry to file a new report or open the full list.

## Inside

    CitizenHomePage (apps/portal/src/app/home/page.tsx)
      └─ CitizenHomeView               # reads direction, citizenSession, listCitizenTicketsEffect (Effect async state)
           └─ CitizenHomeRendition
                ├─ Unauthenticated     # AppPageHeader + AppEmptyState gate -> /login
                ├─ Header              # personalized greeting + New Complaint CTA (/submit)
                ├─ Summary strip       # 3 AppStatCard counters (total, active, completed; loading skeletons)
                └─ Recent complaints   # AppCard -> loading skeletons | error banner (retry) | empty state | <=5 TicketRowComponent -> /tickets/[id]

## States & notes

- Presents a personal citizen overview only (no staff operations controls).
- Active counter sums `Received`, `Pending`, `Approved`, `In Progress`, and `Verifying` tickets; full list lives at [My Tickets](tickets/_.md) (`/tickets`).
