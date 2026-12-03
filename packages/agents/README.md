# `@ccs/agents` (`packages/agents/`)

Installable Python package housing the deterministic LangGraph complaint-analysis pipeline (`StateGraph`) and background worker entrypoint.

- Consumed by `apps/backend` via `uv` editable path dependency for synchronous consistency checks.
- Holds **no** `DATABASE_URL` or `SUPABASE_SECRET_KEY`; reads work and reports results over `apps/backend` internal endpoints.

