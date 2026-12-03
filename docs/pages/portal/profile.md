---
name: Citizen Profile
url: /profile
access: private
kind: main
app: portal
status: confirmed
---

Read-only citizen identity summary displaying the signed-in user's stored profile fields with a masked National ID.

## Inside

    ProfilePage (apps/portal/src/app/profile/page.tsx)
      └─ CitizenProfileView            # reads direction, citizenSession; runs fetchCitizenProfileEffect and syncs session cache
           └─ CitizenProfileRendition
                ├─ Header              # AppPageHeader
                ├─ Unauthenticated     # AppEmptyState gate -> /login
                ├─ Loading             # 4-item AppText skeleton grid inside AppCard
                ├─ Error               # AppErrorBanner with retry
                └─ Ready               # AppCard <dl> grid (name via AppBidiText, account type, LTR phone, LTR email, LTR maskNationalId) + read-only notice

## Notes

- Editing profile fields is out of scope (`profileReadOnlyNote`).
- National ID renders masked via `@ccs/core/i18n` `maskNationalId`.
