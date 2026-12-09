# RETRO — Final Completion (v1 MVP local demo)

Date: 2026-12-06 · Branch: `graduation-project-completion` @ `d49892c` · Working tree: uncommitted, preserved by Fleet.

Required final report per PROMPT §16. Status labels: **VERIFIED** (ran here) · **FAILED** · **BLOCKED** · **NOT TESTED** (precise reason given). Never an untested feature described as working.

## Implementation

- Features completed: all 27 active v1 MVP stories across Phases 0–9 as recorded in `PROGRESS.md`; citizen portal (Arabic RTL: register/login/submit/track/tickets/profile) and admin dashboard (English LTR: login/queue/ticket detail/maintenance) run against Supabase Local + FastAPI.
- Defects fixed this session:
  - **Login 500** — `apps/backend/app/security/hashing.py` now returns `False` for empty/sentinel hashes (`supabase-auth-managed`, `anonymous-citizen-submission`) and catches `UnknownHashError`; regression test `test_login_supabase_managed_hash_returns_401_not_500`.
  - **`alembic check` drift** — 29 missing `Index(...)` declarations added to `app/models/*.py` (parity with baseline/0003 migrations).
  - **Admin mobile overflow (36px @375px)** — `packages/ui/src/adaptive/AppPageHeader.module.css` `.actions` gained `max-inline-size: 100%`.
  - **Dead code removed** (ADR-0016 resolution): `app/domain/{validation,ticket_services,taxonomy}.py` copies, `app/domain/providers/`, `app/services/engines/`, `app/services/orchestrators/` — six unreferenced paths, grep-verified before deletion.
  - **`mvp_shared.py` split** (Divergent Change / schemas→services inversion): pure validators → `app/domain/validation.py`, taxonomy → `app/domain/taxonomy.py`; `services/{pii_masking,status_mapping,ticket_codes}.py`; 5 consumers updated; module deleted.
- Important files changed: the defect/dead-code set above; docs: `ADR-0016` (superseded + resolution), `docs/README.md` (VERCEL guide linked, §9→§10), `docs/tech/deployment.md` (`NVIDIA_API_KEY` row), `docs/SECURITY-REVIEW.md` (addendum + §10 citation).
- Architectural/database changes: none to schema (no new migrations); Python module layout only.

## Backend

- Startup/health: uvicorn on `127.0.0.1:8000`; `/health` `/ready` `/docs` `/openapi.json` all HTTP 200; 58 OpenAPI paths.
- Tests: `uv run ruff check .` → All checks passed; `uv run pytest -q -m "not live"` → **381 passed, 1 skipped, 3 deselected**; mypy clean on the 5 new/split modules (repo-wide mypy has pre-existing errors in `app/routers`, not a CI gate).
- Migration: `alembic heads` single head `0004_ticket_code_not_null`; `alembic current` = head on live DB; `alembic check` → No new upgrade operations detected.

## Frontend

- `bun run check` → 211 files, 4/4 gates, 0 violations; `bun run typecheck` → 4/4; `bun run build` → 4/4 (portal 11 routes incl. icon.svg, admin OK); `bun audit` → 0 vulnerabilities (180 pkgs).

## Database

- Supabase Local Postgres `localhost:54322` reachable (psycopg; 24 public tables); Kong `:54321` GoTrue + Storage up; Publishable/Secret keys per ADR-0012.
- Taxonomy VERIFIED: `GET /api/v1/departments` → exactly 4 canonical departments, 16 categories (DB also holds 20 identifiable test-fixture department rows — not deleted, per PROMPT §7).
- Persistence/E2E VERIFIED: complaint created + tracked across sessions; contract test created ticket `5YMTQE6K`.

## Browser

- Playwright CLI 1.65.2 + project-local Chromium (`.tools/ms-playwright`) — no MCP browser tool present; equivalent headless Chromium used.
- Citizen workflows VERIFIED (13 checks): Arabic RTL shell, nav, register (unique phone + valid-governorate NID) → session, sign-out clears storage and gates `/profile`, submit-form 4 departments, empty-submit validation, track `BD42STHX`, tickets list, profile, invalid login error (expected 401), 375px no overflow.
- Admin workflows VERIFIED (6 checks): English LTR login, unauthenticated `/tickets` redirect, seeded GoTrue staff login → queue (`Department Queue`), maintenance page, 375px no overflow on `/`, `/tickets`, `/maintenance`.
- Result: **19/19 checks passed**; console/network: 1 error — the intentional invalid-login 401. Evidence: `scratch/browser-evidence/browser-report.json` + screenshots.

## Security

- Areas checked: auth (citizen register/login, sentinel-hash staff accounts, JWT Bearer staff API, role boundaries 403/401), PII masking boundary, CORS/Env SSOT, `docs/SECURITY-REVIEW.md`.
- Findings/fixes: login 500 (fixed, above); no other critical fixable vulnerability found. Staff accounts are GoTrue-managed (sentinel local hashes → clean 401).
- Remaining limitations: no Turnstile (deferred v1.1); production hardening gaps listed in `SECURITY-REVIEW.md`.

## Deployment

- Portal/admin/backend readiness verified locally (dev servers + build outputs). `vercel.json` ×2 + `docs/VERCEL_DEPLOYMENT_GUIDE.md` (now linked from `docs/README.md`) exist for Vercel; Railway remains the documented future production target. No actual cloud deployment performed.

## Git and Fleet

- Branch `graduation-project-completion`, HEAD `d49892c`; `main` untouched; nothing staged, committed, or pushed; Fleet preserved the working tree.
- Records updated: `DONE_MEANS.md`, `.fleet/VERIFICATION.md`, `.fleet/HANDOFF.md`, `PROGRESS.md`, this file.

## VERIFIED / FAILED / BLOCKED / NOT TESTED

- **VERIFIED:** frontend gates (check/typecheck/build/audit); backend gates (ruff/pytest/alembic heads+current+check); startup/OpenAPI; live DB integration; taxonomy; API E2E 33/33; live contract test; browser workflows 19/19; security sentinel fix.
- **FAILED:** none.
- **BLOCKED:** none.
- **NOT TESTED:** **Live AI provider calls** — Groq keys in this environment return HTTP 404 from the API (verified during complaint POST, which retries keys then falls back); no quota burned, no valid credential available. Test procedure once a key exists: `uv run pytest -m live` (cassette/replay covered by offline fixtures otherwise).

## Agent-environment candidates (retro skill, ordered by severity)

1. **Automated check gap:** `alembic check` was red for sessions with no gate wiring it (CI runs only `ruff` + `pytest tests/unit`) — a model/index drift sat unnoticed. Candidate: add `alembic check` to the CI job and to `scripts/check.ts`-style gates.
2. **Navigation:** a prior explore report (`.subagents/backend-arch-explore-20261204-0145.md`) already prescribed moving pure validators into `app/domain/`; the next session copied them instead of moving, creating dead code. Candidate: HANDOFF should surface live `.subagents/` findings so they are consumed, not rediscovered.
3. **Stale pointers:** `PROGRESS.md` cited PROMPT sections (`§3 CURRENT VERIFIED STATE`, `ROUND 1/2`) that no longer exist in `PROMPT.md` — corrected this session. Candidate: when PROMPT.md is rewritten, grep progress/verification files for its section numbers.
4. **Dead-code guardrail:** six unreferenced modules shipped in the tree; no check fails on a module with zero importers. Candidate: a cheap import-graph check (e.g., `vulture` or a scripts/check gate) for `app/`.
5. **Tool economy:** browser selector discovery cost three debug iterations (NID governorate validation, admin `/` not redirecting, sign-out being a button). Candidate: a checked-in smoke script (the `scratch/browser-e2e.mjs` pattern) so the next run starts from a working suite.
