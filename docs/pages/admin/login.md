---
name: Staff Sign In
url: /login
access: public
kind: complementary
family: auth-entry
app: admin
status: confirmed
---

Supabase Auth sign-in gate for seeded municipal reviewers and maintenance crew members (public registration disabled).

## Inside

    StaffLoginPage (apps/admin/src/app/login/page.tsx)
      └─ StaffLoginView                # reads staffSession, isOnline; redirects authenticated reviewer -> / and maintenance -> /maintenance; runs signInStaffEffect
           ├─ Loading/redirect guard   # StaffGateRendition (mode: loading) while checking or redirecting session
           └─ StaffLoginRendition
                ├─ Brand header        # EG Civic Operations mark + title
                └─ Auth AppCard        # offline warning banner, submit error banner, Work Email input, AppPasswordInput, Sign In button (disabled offline), seeded-accounts footer note

## Complementary anatomy

- **Trigger:** Unauthenticated staff visit, expired session, sign-out (`router.replace('/login')`), or `StaffGateRendition` CTA.
- **Exits:** Valid Supabase Auth login resolves `user_profile` and routes `reviewer` to [Department Queue](_.md) (`/`) or `maintenance` to [Maintenance Tasks](maintenance.md) (`/maintenance`).
