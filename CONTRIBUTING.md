# Contributing

## Branching (trunk-based)
- `main` is always deployable and protected. Integrate via short-lived feature branches (< 3 days) and squash-merge PRs (`docs/decisions/0001-monorepo-and-trunk-based-development.md`).
- Branch name: `task-<id>/<story-id>-<slug>` (e.g., `task-4.2/adm-03-categorizer`).

## Commits
Use Conventional Commits in imperative mood:
`<type>(<scope>): <summary>` (e.g., `feat(portal): migrate complaint form to Mantine`).

## Pull Requests & Verification
- Frontend checks: `bun run check` (`biome check .`) and `bun run build` (`turbo run build`).
- Backend checks: `uv run ruff check` and `uv run pytest` inside `apps/backend/`.
- Sync any modified contracts, taxonomy, lifecycle states, or env keys per `docs/sync-blocks.md`.

## Secrets & Supabase Local
- Never commit `.env` or `.env.local` files or paste keys into commits, chats, or PRs.
- Use **Supabase Local** (`bunx supabase start --agent no`) and retrieve `PUBLISHABLE_KEY` (`sb_publishable_...`) and `SECRET_KEY` (`sb_secret_...`) via `bunx supabase status --agent no -o env`. Never use legacy `anon` or `service_role` keys.
- Schema changes live exclusively in versioned Alembic migrations inside `apps/backend/alembic/`. Never edit tables manually in Supabase Studio.
