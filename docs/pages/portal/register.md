---
name: Citizen Registration
url: /register
access: public
kind: complementary
family: auth-entry
app: portal
status: confirmed
---

Optional citizen signup detour collecting a 4-part Arabic full name, Egyptian mobile number, 14-digit National ID, optional email, and password.

## Inside

    RegisterPage (apps/portal/src/app/register/page.tsx)
      └─ CitizenRegisterView           # reads direction, isOnline, citizenSession; redirects to /home when authenticated; validates 4-part Arabic name, EgyptianPhoneSchema, parseNationalId(minAge: 18)
           └─ CitizenRegisterRendition
                ├─ Header              # AppPageHeader
                ├─ Form card           # 4-part Arabic name input, LTR numeric phone, LTR 14-digit National ID + inline verified badge, optional email, AppPasswordInput (>=8 chars), submit error banner, submit button
                └─ Footer link         # prompt -> /login

## Complementary anatomy

- **Trigger:** User selects Register from `PortalShell` or [Citizen Sign In](login.md).
- **Exits:** Success saves `CitizenSession` and `router.replace('/home')`; existing-account link returns to `/login`.
