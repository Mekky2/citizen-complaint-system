---
name: Ticket Detail & Verification
url: /tickets/[id]
access: protected
kind: main
app: admin
status: confirmed
---

Reviewer dossier and verification workspace (8/4 split in [dashboard.html](../../../../apps/admin/prototype/dashboard.html) and `TicketDetail.module.css`) uniting citizen complaint evidence, AI recommendations with manual override, state-driven lifecycle actions, and the append-only audit trail.

## Inside

    TicketDetailPage (apps/admin/src/app/tickets/[id]/page.tsx)   # awaits params.id -> rawTicketId
      └─ TicketDetailView              # reads staffSession (reviewer only), isOnline; validates TicketIdSchema; runs fetchTicketDetailEffect, fetchDepartmentTeamsEffect, resolveAttachmentUrlsEffect, and transition mutations
           ├─ Gate branches            # StaffGateRendition: loading | unauthenticated | error | forbidden (maintenance -> /maintenance)
           └─ AdminShell -> TicketDetailRendition
                ├─ Header              # back link -> /, Ticket ID, status/severity pills, Copy ID, Refresh
                ├─ Error / loading     # invalid ID or fetch AppErrorBanner (retry) | loading skeleton
                └─ 8/4 Grid
                     ├─ Primary (8)    # Citizen Complaint Details card (AppBidiText description/name/address, National ID, coords + Google Maps link, latest rejection_note banner) + Citizen Photos gallery + Maintenance Proof & Completion Report gallery
                     └─ Secondary (4)  # AiRecommendationsCardComponent (PII-masked category, severity, English recommendations, Needs Manual Review banner + inline override for Pending/Approved) + TicketActionsComponent (state-driven Approve/Dismiss, Assign Team, Confirm/Reject Proof + 3 AppConfirmModal dialogs) + TicketAuditLogComponent

## State-driven actions & modals

- `Pending`: Approve Ticket (`Pending → Approved`) or Dismiss Ticket (`AppConfirmModal` -> `Dismissed`); inline category/severity override enabled.
- `Approved`: Team `AppSelect` + Assign & Dispatch (`Approved → In Progress`); override remains available.
- `In Progress`: Read-only notice naming assigned crew.
- `Verifying`: Confirm Proof & Close (`AppConfirmModal` -> `Done`) or Reject Proof & Reopen (`AppConfirmModal` with required >=3-char note -> `In Progress`).
- `Done` / `Dismissed` / `Declined`: Terminal read-only notice.
