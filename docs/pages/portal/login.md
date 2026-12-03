---
name: Citizen Sign In
url: /login
access: public
kind: complementary
family: auth-entry
app: portal
status: confirmed
---

Optional citizen authentication detour allowing returning citizens with accounts to unlock `/home`, `/tickets`, and `/profile`; anonymous citizens bypass this screen via `/submit` and `/track`.

## Inside

    LoginPage (apps/portal/src/app/login/page.tsx)
      └─ CitizenLoginView              # reads direction, isOnline, citizenSession; redirects to /home when authenticated; runs loginAndFetchSessionEffect
           └─ CitizenLoginRendition
                ├─ Header              # AppPageHeader (sign-in title + subtitle)
                ├─ Form card           # LTR identifier input (phone/national ID/email), AppPasswordInput, error banner, full-width submit button (disabled offline)
                └─ Footer link         # prompt -> /register

## Complementary anatomy

- **Trigger:** User chooses optional sign-in from `PortalShell` or hits an unauthenticated gate on `/home`, `/profile`, `/tickets`, or `/tickets/[id]`.
- **Exits:** Success saves `CitizenSession` and `router.replace('/home')`; alternate link navigates to [Citizen Registration](register.md) (`/register`).
