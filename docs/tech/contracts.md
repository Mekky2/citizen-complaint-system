# Contracts

> The byte-level messages between components: what the form sends, what the Orchestrator hands the pipeline, and what
> comes back. State meanings are in [ticket-workflow.md](ticket-workflow.md); field vocabularies in
> [taxonomy.md](taxonomy.md) and [analysis-pipeline.md](analysis-pipeline.md). Each contract below is the only place
> its shape is written down.

## Citizen → backend: `POST /complaints`

`multipart/form-data` is *not* used; optional photos are uploaded directly from `apps/portal` to the Supabase Local
Storage `complaints` bucket and referenced by `object_key`.

```json
{
  "authority": "water",
  "description": "Pipe leakage near the school, water spreading on the road",
  "location": {
    "lat": 30.0444,
    "lon": 31.2357,
    "address_text": "شارع النيل أمام مدرسة النيل - المعادي",
    "governorate": "01"
  },
  "citizen": { "name": "Ahmed Ali", "national_id": "29812345678901" },
  "attachments": [
    { "object_key": "complaints/c94e0c1a-7b1b-4c5c-9c10-2e3f8f4b2a11.jpg", "mime_type": "image/jpeg", "bytes": 318442 }
  ]
}
```

* `location.address_text` is optional free text entered by the citizen alongside the `react-leaflet` pin (`lat`/`lon`).
* `location.governorate` is optional: the two-digit National-ID governorate code selected in the portal's
  `EGYPTIAN_GOVERNORATES` dropdown (`01`–`04`, `11`–`19`, `21`–`29`, `31`–`35`, plus `88` = Outside Egypt). It is stored
  verbatim on `tickets.governorate` (no enum validation) and is **not** folded into `address_text`.
* `authority` must match a seeded department key in [taxonomy.md](taxonomy.md).
* `national_id` must satisfy the 14-digit structural and birth-date validation rules in
  [access-control.md](access-control.md#identity-fields).
* `attachments` may contain 0 to 5 items (count enforced by FastAPI; MIME type and 5 MB per-file size enforced by the
  `complaints` bucket).

Outcomes:

| HTTP | Meaning | Body |
|---|---|---|
| `201` | Accepted; ticket stored `Received`, job queued | `{ "ticket_id": "K7M2QX4T" }` |
| `409` | Declined by synchronous authority validation; **no ticket exists** | `{ "reason": "<why, citizen-facing>" }` |
| `422` | A required field is missing or malformed (rejected before any LLM call) | per-field messages in the request language |
| `503` | The consistency check could not be performed; submission refused, fail-closed | citizen-facing retry message |

## Tracking → nobody else

`GET /tracking/{ticket_id}` returns lifecycle status, category, timestamps, and `decline_reason` (when `Declined`)
only. Unknown or malformed IDs return one uniform neutral response shape.

## backend → agents: pipeline input

```json
{
  "ticket_id": "K7M2QX4T",
  "status": "Processing",
  "payload": {
    "authority": "water",
    "allowed_categories": ["pipe_leak", "sewage_overflow", "water_outage", "water_contamination"],
    "description": "Pipe leakage near the school, water spreading on the road",
    "location": { "lat": 30.0444, "lon": 31.2357 },
    "attachments": [ { "object_key": "complaints/c94e0c1a-7b1b-4c5c-9c10-2e3f8f4b2a11.jpg", "mime_type": "image/jpeg" } ]
  },
  "calls_used": 0,
  "call_limit": 6,
  "lease_token": "8f1c…"
}
```

The `citizen` block is absent: the pipeline never receives a name or national ID, and `description` is PII-masked
before any model call ([analysis-pipeline.md](analysis-pipeline.md#privacy-before-every-call)). `allowed_categories`
passes the 4 seeded keys for the ticket's department so the worker builds the strict `enum` schema without querying
Postgres.

## agents → backend: success

Posted to `/internal/jobs/{id}/result` with `lease_token`; the backend performs the lifecycle write.

```json
{
  "ticket_id": "K7M2QX4T",
  "status": "Completed",
  "category": "pipe_leak",
  "severity": "Critical",
  "recommendations": [
    "Isolate the affected section and shut off supply within 24h",
    "Dispatch a water repair crew with traffic cones",
    "Notify the department supervisor for road-surface follow-up"
  ],
  "rag_context": null,
  "calls_used": 3
}
```

`category` must belong to `allowed_categories`. `recommendations` are always English ([D20](../decisions/log.md)).
`rag_context` stays `null` in v1.

## agents → backend: failure

```json
{
  "ticket_id": "K7M2QX4T",
  "status": "Failed",
  "failure_reason": "CALL_LIMIT_EXCEEDED",
  "category": "pipe_leak",
  "severity": null,
  "recommendations": [],
  "calls_used": 6
}
```

Partial results are preserved. `failure_reason` is one of `CALL_LIMIT_EXCEEDED`, `STEP_TIMEOUT`, `TICKET_TIMEOUT`,
`PROVIDER_UNAVAILABLE`, `INVALID_MODEL_OUTPUT`, `LEASE_EXPIRED`. FastAPI maps any `Failed` result to `Pending` with
`needs_manual_review = true` and `severity = "Unclassified"`.

## Internal job endpoints (worker ↔ backend)

Authenticated with a static shared secret header (`X-Worker-Secret`).

| Call | Purpose |
|---|---|
| `POST /internal/jobs/claim` | Claim next queued job via `FOR UPDATE SKIP LOCKED`, attach 90 s lease, return pipeline input. |
| `POST /internal/jobs/{id}/renew` | Extend lease while a step is running. |
| `POST /internal/jobs/{id}/result` | Submit success or failure payload above. |
| `POST /internal/jobs/{id}/fail` | Report unhandled exception immediately so retry does not wait for lease expiry. |

## Staff API conventions (`apps/admin` ↔ `apps/backend`)

* Authentication uses `Authorization: Bearer <supabase_access_token>` verified by FastAPI against Supabase Auth's JWT
  secret ([access-control.md](access-control.md#authentication-and-cors)).
* FastAPI enables `CORSMiddleware` for the configured `apps/portal` and `apps/admin` origins.
* Staff list endpoints filter by lifecycle `status` and `severity` and are always scoped server-side to the caller's
  `department_id` or `team_id` from `user_profile`.
