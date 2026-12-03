---
name: Maintenance Tasks
url: /maintenance
access: protected
kind: main
app: admin
status: confirmed
---

Team-scoped field execution workspace where maintenance crew members inspect assigned tasks, review any prior proof rejection note, upload completion photos to `proofs`, write a report, and mark tasks `Completed` (`In Progress → Verifying`).

## Inside

    MaintenanceTasksPage (apps/admin/src/app/maintenance/page.tsx)
      └─ MaintenanceTasksView          # reads staffSession (maintenance only), isOnline; runs fetchMaintenanceTasksEffect, uploadProofPhotoEffect (proofs bucket), completeMaintenanceTaskEffect
           ├─ Gate branches            # StaffGateRendition: loading | unauthenticated | error | forbidden (reviewer -> /)
           └─ AdminShell -> MaintenanceTasksRendition
                ├─ Header              # AppPageHeader + Refresh Tasks button
                ├─ Load states         # error banner (retry) | loading skeleton | empty AppEmptyState ("Check Again")
                └─ Task cards list     # MaintenanceTaskCardComponent per assigned task (2-pane layout)
                     ├─ Details pane   # optional rejection note banner, AppBidiText description, address + coords + Google Maps link
                     └─ Proof pane     # In Progress: AppFileDropzone (<=5 JPEG/PNG, <=5 MB -> proofs bucket), uploaded list w/ remove, Completion Report textarea, Mark Completed button; Verifying+: read-only submitted status

## Layout note (prototype vs implementation)

- [dashboard.html](../../../apps/admin/prototype/dashboard.html) sketches a **7/5 split** (7-col assigned tasks table + 5-col sticky selected task & proof form); the current Next.js implementation renders per-task 2-pane `MaintenanceTaskCardComponent` cards with the exact same team-scoping, rejection-note, `proofs` upload, and `In Progress → Verifying` contract.
