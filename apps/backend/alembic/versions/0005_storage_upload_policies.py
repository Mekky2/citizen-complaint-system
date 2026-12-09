"""Storage RLS policies for direct browser uploads (complaints + proofs buckets).

Revision ID: 0005_storage_upload_policies
Revises: 0004_ticket_code_not_null
Create Date: 2026-12-07

Root cause fixed here: Supabase enables RLS on ``storage.objects`` and the project
shipped with **zero** policies, so every direct browser upload with the Publishable
key failed with ``403 new row violates row-level security policy``
(``docs/tech/data-platform.md`` § Attachments: anonymous citizens upload to
``complaints``, authenticated maintenance crew upload to ``proofs``).

Least-privilege design (no read/update/delete for anonymous users):

* ``anon``          → INSERT into bucket ``complaints`` only.
* ``authenticated`` → INSERT into bucket ``proofs`` only.
* ``authenticated`` → SELECT on both buckets (staff ``createSignedUrl`` reads in
  ``apps/admin/src/lib/staffClient.ts``); without this, staff cannot view photos.

Bucket-level MIME allow-list and 10 MiB size limit (``supabase/seed.sql`` /
``supabase/config.toml``) remain enforced by the Storage service independently.

Policies are idempotent (``DROP POLICY IF EXISTS`` first) and touch no app tables,
so 3NF is unaffected. ``TO anon`` / ``TO authenticated`` are the Supabase-managed
Postgres roles; ``auth.role()`` is the Supabase helper that mirrors the JWT claim.
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0005_storage_upload_policies"
down_revision: str | None = "0004_ticket_code_not_null"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_POLICIES: tuple[tuple[str, str, str, str], ...] = (
    # (name, command, role, bucket_id)
    ("ccs_anon_insert_complaints", "INSERT", "anon", "complaints"),
    ("ccs_authenticated_insert_proofs", "INSERT", "authenticated", "proofs"),
    ("ccs_authenticated_read_complaints", "SELECT", "authenticated", "complaints"),
    ("ccs_authenticated_read_proofs", "SELECT", "authenticated", "proofs"),
)


def _policy_sql(name: str, command: str, role: str, bucket: str) -> str:
    # SELECT/DELETE policies accept only USING; INSERT only WITH CHECK; UPDATE/ALL both.
    using = "" if command == "INSERT" else f" USING (bucket_id = '{bucket}')"
    check = "" if command in {"SELECT", "DELETE"} else f" WITH CHECK (bucket_id = '{bucket}')"
    return (
        f'CREATE POLICY "{name}" ON storage.objects '
        f"FOR {command} TO {role}{using}{check}"
    )


def upgrade() -> None:
    for name, command, role, bucket in _POLICIES:
        op.execute(f'DROP POLICY IF EXISTS "{name}" ON storage.objects')
        op.execute(_policy_sql(name, command, role, bucket))


def downgrade() -> None:
    for name, *_ in _POLICIES:
        op.execute(f'DROP POLICY IF EXISTS "{name}" ON storage.objects')
