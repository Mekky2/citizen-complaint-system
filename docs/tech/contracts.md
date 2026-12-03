# Contracts

> The byte-level messages between components: what the form sends, what the Orchestrator hands the pipeline, and what
> comes back. State meanings are in [ticket-workflow.md](ticket-workflow.md); field vocabularies in
> [analysis-pipeline.md](analysis-pipeline.md). Each contract below is the only place its shape is written down.

## Citizen → backend: `POST /complaints`

`multipart/form-data` is *not* used for images; photos are uploaded directly to storage and referenced by key.

```json
{
  "authority": "water",
  "description": "Pipe leakage near the school, water spreading on the road",
  "location": { "lat": 30.0444, "lon": 31.2357 },
  "citizen": { "name": "Ahmed Ali", "national_id": "29812345678901" },
  "attachments": [
    { "object_key": "complaints/<ticket>/a1b2c3.jpg", "mime_type": "image/jpeg", "bytes": 318442 }
  ]
}
```

Outcomes:

| HTTP | Meaning | Body |
|---|---|---|
| `201` | Accepted; ticket stored `Received`, job queued | `{ "ticket_id": "K7M2QX4T" }` |
| `409` | Declined by validation; **no ticket exists** | `{ "reason": "<why, citizen-facing>" }` |
| `422` | A required field is missing or malformed | per-field messages in the request language |
| `429` | Submission rate limit hit | retry hint |
| `503` | The consistency check could not be performed; the submission is refused, fail-closed | citizen-facing retry message |

`authority` must match a seeded department key, and `national_id` must satisfy the structural rules in
[access-control.md](access-control.md#identity-fields). Attachment count is enforced here; type and per-file size are
enforced by bucket configuration ([data-platform.md](data-platform.md#attachments)).

## Tracking → nobody else

`GET /tracking/{ticket_id}` returns lifecycle status, category and timestamps only, and is rate-limited. Unknown or
malformed IDs get the same neutral response as an existing-but-not-yet-analysed one, so the endpoint cannot be used to
distinguish "doesn't exist" from "not visible yet".

## backend → agents: pipeline input

```json
{
  "ticket_id": "K7M2QX4T",
  "status": "Processing",
  "payload": {
    "authority": "water",
    "description": "Pipe leakage near the school, water spreading on the road",
    "location": { "lat": 30.0444, "lon": 31.2357 },
    "attachments": [ { "object_key": "complaints/K7M2QX4T/a1b2c3.jpg", "mime_type": "image/jpeg" } ]
  },
  "calls_used": 0,
  "call_limit": 6,
  "lease_token": "8f1c…"
}
```

The `citizen` block is absent: the pipeline never needs a name or national ID, and the masked description carries no
identifier ([analysis-pipeline.md](analysis-pipeline.md#privacy-before-every-call)). Photos are metadata only — the
model does not look at them in v1.

## agents → backend: success

Posted to the internal results endpoint with `lease_token`; the backend, not the pipeline, performs the lifecycle
write.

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
  "calls_used": 4
}
```

`category` must be a key belonging to the ticket's own department. `rag_context` is retained but `null` in v1 so that
adding citations later is a data change, not a schema change.

## agents → backend: failure

```json
{
  "ticket_id": "K7M2QX4T",
  "status": "Failed",
  "failure_reason": "CALL_LIMIT_EXCEEDED",
  "category": "pothole",
  "severity": null,
  "recommendations": [],
  "calls_used": 6
}
```

Partial results are preserved. `failure_reason` is one of `CALL_LIMIT_EXCEEDED`, `STEP_TIMEOUT`, `TICKET_TIMEOUT`,
`PROVIDER_UNAVAILABLE`, `INVALID_MODEL_OUTPUT`, `LEASE_EXPIRED`. The backend maps any `Failed` result to `Pending` with
the manual-review flag and severity `Unclassified` — it never discards a ticket because the model gave up.

## Internal job endpoints (worker ↔ backend)

Authenticated with a static shared secret; reachable only on the private network.

| Call | Purpose |
|---|---|
| `POST /internal/jobs/claim` | Ask the backend to claim the next job with `FOR UPDATE SKIP LOCKED`, attach a 90 s lease, and return the pipeline input. The worker holds no database credential, so the claim transaction is the backend's. |
| `POST /internal/jobs/{id}/renew` | Extend the lease while a long step runs. |
| `POST /internal/jobs/{id}/result` | Submit the success or failure contract above. |
| `POST /internal/jobs/{id}/fail` | Report an exception before the lease expires, so the next attempt starts immediately. |

A worker that dies mid-ticket is not lost: the lease lapses and the job returns to `Queued` for its remaining attempt.
[ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md)

## Staff API conventions

Session is a cookie; every mutating request carries the custom header described in
[access-control.md](access-control.md#session-and-cross-request-forgery). Paginated list endpoints filter by lifecycle
status, category and severity, and are always department-scoped server-side.
