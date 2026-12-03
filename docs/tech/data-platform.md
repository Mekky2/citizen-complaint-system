# Data platform

> Where data lives and how it is reached: the hosted database, the connection discipline that follows from it, schema
> ownership, migrations, and file storage. What the schema *means* is in [ticket-workflow.md](ticket-workflow.md);
> the build that deploys it is [deployment.md](deployment.md).

The platform is a hosted Supabase project — PostgreSQL, and Storage for files. The decision and its consequences are
[ADR-0003](../decisions/0003-supabase-as-data-platform.md).

## Entities

One table per concept, all created by migrations in the backend:

| Table | Holds | Notes |
|---|---|---|
| `department` | The four authorities | Seeded rows; source of truth for the citizen dropdown and for assignment. |
| `category` | Problem types, each belonging to one department | Seeded rows; the classifier may only return keys within the ticket's department. |
| `user_account` | Staff identities, one per person | No citizen accounts exist. Password hash, role, department or team, forced-change flag. |
| `maintenance_team` | Crews | Grouped people; **not** a login. |
| `ticket` | The complaint, its lifecycle status, and the analysis output | `rag_context` column exists and stays null in v1. |
| `attachment` | One stored object: citizen photo or proof item | `object_key`, mime type, byte size, uploader, kind. |
| `job` | The analysis queue | Ticket reference, status, attempt count, lease expiry, last error. `SKIP LOCKED` claims operate here. |
| `notification` | One dashboard notification | Recipient, kind, ticket, read state. |
| `audit_log` | Every decision | Append-only. See [access-control.md](access-control.md#audit-log). |

No pgvector and no embedding column exist in v1: the knowledge base is deferred, so the extension is not enabled and
the `KnowledgeDocument` entity is dropped from the schema. Re-adding both is the v1.1 change described in
[ADR-0007](../decisions/0007-cut-rag-from-v1.md).

## Connection discipline

The free plan allows **60 database connections**, and the session pooler defaults to a pool of 15 per user. That is a
hard design input, not an operational detail:

* Only the backend opens connections. The worker has no credential by decision
  ([ADR-0004](../decisions/0004-async-analysis-with-a-postgres-job-queue.md)), so a 10-second model call can never
  occupy a database connection.
* Session pooling mode is required; transaction mode breaks session state, and the pipeline must not depend on it.
* Connection use is kept short — claim, write, release. Nothing holds a transaction open across an external call.
* The pooler endpoint is IPv4 and reaches the project from the host.

## Migrations

Alembic, versioned files in the backend, merged through pull requests. **Never** edited by hand in the vendor
dashboard.

Migrations run when a service starts, before it accepts traffic. Two consequences that must be implemented, not
discovered:

1. Alembic has no cross-process lock, so the upgrade call is wrapped in a session-level advisory lock. Without it, two
   replicas starting together can both apply the same DDL.
2. Autogeneration against the ORM metadata is noisy — all model modules must be imported so metadata is populated, and
   nullable/`Optional` fields generate diffs that need review. Treat generated migrations as a draft to read, always.

## Attachments

The shape here is a deliberate exception to "everything through the backend", and the exception is scoped to storage.

**Upload.** The browser asks the API for an upload URL, PUTs the bytes directly, then confirms. This keeps up to 25 MB
per submission off the API host.

**Enforcement is layered, because the signed URL cannot carry conditions** — the vendor exposes only an `upsert` flag
on signed uploads:

| Constraint | Where enforced |
|---|---|
| Allowed mime types (`image/jpeg`, `image/png`) | Bucket configuration |
| Per-file size (5 MB) | Bucket configuration, plus a global limit that always takes precedence |
| File count (max 5) | The API, on the confirm step — cannot be expressed in bucket settings |
| Object key shape | Minted by the API; the client never chooses it |

**Read.** Buckets are **public-read**, accepted as a disclosure trade-off ([ADR-0009](../decisions/0009-storage-and-retention.md)).
The one mandatory mitigation: object keys are random UUIDs, never derived from the Ticket ID, a user ID or a sequence,
so a public bucket stays un-enumerable. If this is ever revisited, the replacement is short-lived signed read URLs —
the write path already uses that shape, so nothing else changes.

**Normalisation.** Images are recompressed at ingest to a bounded dimension and quality. Retention is "keep forever" —
a citizen's photo and a crew's proof remain available indefinitely — so controlling per-object size is what keeps that
policy affordable rather than abandoning it.

## Backups and durability

Out of scope for v1, stated plainly: one database, one environment, no scheduled export and no rehearsed restore.
This is the risk the plan carries rather than a gap in the plan.
