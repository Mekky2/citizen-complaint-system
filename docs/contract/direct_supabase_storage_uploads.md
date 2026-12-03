# Direct Supabase Storage Uploads

- **Description:** Uploading optional citizen complaint photos (`complaints` bucket) and maintenance proof photos (`proofs` bucket) directly from browsers to private Supabase Storage buckets via the Publishable key using client-generated UUID object keys; excludes server-side validation of attachment counts, object-key syntax, workflow preconditions, and relational persistence.
- **Ownership:** OoU — Frontend Next.js (Layer 2).
- **Reason:** Direct browser uploads keep multi-megabyte image payloads off FastAPI and defer presigned upload URLs and ingest recompression out of v1 MVP (Performance + Development complexity). Trade-off: bucket-level MIME/5 MB rules and client-generated UUID keys rely on Storage configuration until pre-production hardening; Backend still validates keys, counts (<= 5), and proof rules before accepting references.

## References

- [Postgres Data Access](postgres_data_access.md) — persists validated `object_key` metadata into relational `attachment` records.
- [Ticket Lifecycle and Audit](ticket_lifecycle_and_audit.md) — rejects `In Progress -> Verifying` unless validated proof is attached.

## How To Do It

Upload `image/jpeg` or `image/png` files (max 5 MB) directly to `complaints/<uuid>.<ext>` or `proofs/<uuid>.<ext>` via `@ccs/core` using the Publishable key, then submit only the resulting object keys to FastAPI for validation and recording.
