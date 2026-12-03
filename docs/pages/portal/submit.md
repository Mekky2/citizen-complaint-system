---
name: Submit Complaint
url: /submit
access: public
kind: main
app: portal
status: confirmed
---

Bilingual (`ar` default RTL / `en` LTR) complaint intake form allowing anonymous or signed-in citizens to submit an issue to one of four seeded municipal authorities and receive an 8-character Ticket ID.

## Inside

    SubmitPage (apps/portal/src/app/submit/page.tsx)
      └─ ComplaintSubmitView           # reads direction, isOnline, citizenSession (prefills name/nationalId), fetchDepartmentsEffect, submitComplaintWorkflowEffect
           └─ ComplaintSubmitRendition
                ├─ Receipt branch      # shown after 201: Ticket ID badge, AppCopyButton, /track?id= link, reset button
                └─ Form grid (2-col)
                     ├─ Primary col    # authority AppSelect (4 seeded depts), title, description; citizen name + 14-digit National ID (structural/date check); AppFileDropzone (<=5 JPEG/PNG, <=5 MB -> complaints bucket) with blob previews
                     └─ Location col   # MapPinFieldComponent (dynamic ssr:false react-leaflet picker -> lat/lon), optional address, governorate, city, submission error banner (409/422/503), submit button

## States & outcomes

- Pre-LLM `422` validation blocks empty/invalid fields client-side before upload or `POST /complaints`.
- `409` from synchronous authority consistency check renders a warning `AppErrorBanner` with the citizen-facing decline reason (no ticket created).
- `503` (fail-closed consistency outage) or offline condition blocks/errors cleanly without silent fallback.
