# 0009 — Storage: signed direct upload, public-read objects, kept indefinitely

- **Status:** Superseded for v1 MVP by [0012](0012-supabase-local-and-auth-storage-boundaries.md) (direct browser upload to restricted Supabase Local buckets; signed upload URLs and ingest recompression deferred until public production)
- **Date:** 2026-11-01
- **Plan reference:** Phases 0 (0.3), 2 (2.6), 6 (6.2)

## Context

A submission carries up to five 5 MB images, and proof-of-work uploads add more. The API runs on a small paid instance.
Routing up to 25 MB per ticket through that process makes the worst traffic shape the bottleneck on the cheapest
component, and buffering it is how a free or low-tier host runs out of memory. Meanwhile the architecture's access rule
says browsers never reach the data platform, and the plan's own risk table names growth of stored photos as a risk whose
mitigation is "lifecycle policies" — with no task assigned to write one.

## Decision

1. **Uploads go directly to storage on a short-lived URL minted by the API.** The client never chooses the object key;
   the API does, and the citizen confirms the upload so the server validates what actually arrived.
2. **The access rule is narrowed, not abandoned.** "Everything through the backend" was always a rule about the
   database and the disabled Data API. Object storage is documented as a scoped exception, in both directions.
3. **Buckets are public-read.** Accepted as a disclosure trade-off — see consequences.
4. **Images are recompressed at ingest** to a bounded dimension and quality.
5. **Attachments are kept indefinitely**, citizen photos and proof reports alike. Tickets and audit history are never
   pruned.

## Why this over alternatives

| Option | Why not |
|---|---|
| Proxy the bytes through the API | The rule holds literally, and 25 MB per submission now transits the smallest service. On a $5-class instance that converts photo-heavy traffic into timeouts. |
| Chunked upload through the API | Solves the memory problem by writing resume and reassembly code nobody asked for; no story requires it. |
| Private buckets with signed read URLs | The technically preferable answer on disclosure grounds, and it was proposed. Public-read was chosen anyway; the mitigations below are what make that defensible. |
| Delete attachments after a window | Keeps storage cheap and destroys the evidence trail that ADM-11 and the accountability pitch depend on. Rejected. |

## Consequences

* **Signed upload URLs cannot carry per-request conditions.** The vendor exposes only an `upsert` flag, so type and
  per-file size are enforced by *bucket* configuration and the global limit, while the **file count must be enforced by
  our API**, on the confirm step. Anyone who assumes the signed URL enforces "5 MB, JPEG only" is wrong; the layering is
  spelled out in [data-platform.md](../tech/data-platform.md#attachments).
* **Public-read is a real exposure.** Anyone holding a URL can see it, indefinitely, and URLs leak through screenshots,
  browser history and proxy logs. Mandatory mitigation: object keys are random UUIDs, never derived from the Ticket ID,
  a user ID or any sequence, so the bucket stays un-enumerable. Reversing this later is cheap in shape — the write path
  already mints signed URLs — but not in time, since every existing link in tickets, dashboards and audit records would
  change.
* Recompression is what makes "keep forever" affordable, and it is paid for in one loss: the original bytes are gone, so
  EXIF capture time or location can never be produced as proof. If that ever matters, it matters now, before any real
  ticket exists.
* Storage growth is unbounded and there is no lifecycle policy, no export and no backup
  ([data-platform.md](../tech/data-platform.md#backups-and-durability)). With zero users today that is a reasonable
  trade; it stops being reasonable the first time real complaints exist, at which point it becomes an operational task
  with a name.
