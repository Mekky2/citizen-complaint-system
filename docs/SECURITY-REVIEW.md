# Security & Configuration Review — ROUND 1 (PROMPT.md §10)

Date: 2026-12-04 · Branch: `graduation-project-completion` @ `d49892c` · Scope: working tree after ROUND 1 repairs (no source changes were required for this review).
Method: code inspection + runnable checks in a headless container (no DB, no browser). Status labels: **VERIFIED** (ran/inspected here) · **NOT TESTED** (needs DB/Supabase/browser).

## Summary

No confirmed vulnerability was found that could be safely fixed within this task; no code changes were made for security in ROUND 1. The review confirms the documented controls hold, records two accepted risks already documented in code, and lists production-hardening gaps as blockers for §12.

**Addendum (2026-12-06):** a later session fixed a login **500** in `apps/backend/app/security/hashing.py` — `verify_password` now returns `False` for empty and Supabase-managed sentinel hashes (`supabase-auth-managed`, `anonymous-citizen-submission`) instead of raising `UnknownHashError`, with regression test `test_login_supabase_managed_hash_returns_401_not_500` in `apps/backend/tests/test_auth.py`. No new vulnerability was introduced; the defect was an availability/error-handling bug, not an auth bypass (wrong passwords still return 401).

## Checklist findings (PROMPT §10)

| Area | Status | Evidence |
|---|---|---|
| Authentication | VERIFIED (code) | `app/dependencies/auth.py` accepts local HS256 JWTs or Supabase Auth Bearer JWTs (HS256 secret / JWKS ES256·RS256); `sub` verified, then user row + `deactivated_at` re-checked from DB. `app/security/jwt.py` documents token semantics. |
| Authorization / role enforcement | VERIFIED (code) | RBAC via `get_current_user` + per-route `allowed_roles`; `CurrentUser` carries `department_id`/`team_id` resolved **from the DB row keyed by verified `sub`** (never from request parameters) — matches `docs/tech/access-control.md` and Golden Rule #5. |
| Service-to-service auth | VERIFIED (code) | AI/internal routes use `verify_ai_service_secret` header check (`app/dependencies/ai_auth.py`), deliberately not a user JWT — a leaked service credential cannot mint a session. |
| Secret management | VERIFIED (code + run) | Backend reads config only through `app/config.py` (`pydantic-settings` Env SSOT; grep shows no `os.getenv`/`os.environ` in app code). Frontend env only via typed `@ccs/core/env` registry with `public-client` / `server-only` / `server-secret` exposure classes (`packages/core/src/env/registry.ts`). `.env` files git-ignored; no secret values printed in this session. |
| Environment validation | VERIFIED (code + run) | `Settings._enforce_non_dev_security` fails fast in `staging`/`production`: rejects empty/`change-me` JWT secret, empty Supabase keys, loopback `database_url`/`supabase_url` (`app/config.py:201-222`). `ccs_env` strictly aliased/validated. Unit coverage: `tests/unit/test_config_ssot.py`. |
| CORS | VERIFIED (code) | Origins from `cors_origins` env (default localhost:3000/3001 only), `allow_credentials=True`, methods/headers `*` (`app/main.py:47-53`). Risk: wildcard methods/headers is permissive but origin list is closed by default; production must set explicit origins — see blockers. |
| Input validation | VERIFIED (code + run) | Pydantic request schemas; validation failures return the sanitized `ErrorEnvelope` with field names only — raw input values are never echoed (`app/errors/handlers.py::_extract_field_violations`). Unit + 305-pass suite green. |
| SQL / database access | VERIFIED (code) | SQLAlchemy ORM everywhere; the only raw SQL found is `SELECT 1` health probe (`app/routers/system.py:50`). Backend is the only DB holder; worker path uses `/internal/jobs/*` (Golden Rule #2). |
| File upload handling | VERIFIED (code) | `app/services/media_storage.py`: content-type allowlist → 415; **magic-byte signature check** → 400; streaming size caps (10/20/50 MB) → 413; server-generated `{uuid}{ext}` names (no client filename → no path traversal); temp file cleaned up on failure. Download is auth + `_assert_can_view`-scoped (`app/routers/tickets.py`). |
| Error handling / leakage | VERIFIED (code + run) | Global `ErrorEnvelope` handlers; debug tracebacks only when `ccs_env == "dev"` **and** status ≥ 500 (`app/errors/handlers.py`). Live run: `/api/v1/departments` without DB → 500 envelope, no stack trace to client. |
| Security headers | PARTIAL (code) | Only per-route `X-Content-Type-Options: nosniff` on media download (`app/routers/tickets.py:152`); no global HSTS/X-Frame-Options/CSP — acceptable for the local demo, listed as a production blocker below. Browser-level verification `NOT TESTED` (headless, no TLS). |
| Logging | VERIFIED (code) | Structured logs include path/code/status only — no token, secret, or body values in handlers/services inspected. LLM provider keys never logged (counts only, confirmed by `/ready` output). |
| Production configuration | VERIFIED (run) | Non-dev fail-fast guards (above) + `bun audit`: **0 vulnerabilities in 180 packages**. Production hardening gaps listed below. |
| Frontend exposure of server-only secrets | VERIFIED (gates + audit) | `bun run check` 4/4 gates green (incl. `GATE-ENV-SSOT`); registry marks `SUPABASE_SECRET_KEY` `server-secret` with `NEXT_PUBLIC_*` exposure in `rejectedFormats`; grep found **no** non-`NEXT_PUBLIC` `process.env` reads in app source. |
| Dependency / lockfile consistency | VERIFIED (run) | `bun install --frozen-lockfile` → 108 pkgs, lockfile unchanged; `uv sync --frozen` OK; CI (`.github/workflows/ci.yml`) pins bun 1.4.4 + uv/Python 3.12 and runs the same checks — all reproduced green here. |

## Accepted risks (documented in code, not defects of this session)

1. **Refresh tokens are stateless, non-revocable, not rotated** — full rationale in `app/security/jwt.py` module docstring (schema has no denylist/`jti` table; brief says document, don't migrate). Exposure window = `REFRESH_TOKEN_EXPIRE_MINUTES` (default 7 days).
2. **Role claim is a login-time snapshot** — mitigated by per-request `deactivated_at` DB re-check (`app/security/jwt.py`, `app/dependencies/auth.py`).

## NOT TESTED here (container limits — exact human commands)

| Item | Why | Human command |
|---|---|---|
| Login/registration, RBAC enforcement, department/team isolation live | needs Supabase Auth + Postgres | `bunx supabase start --agent no` then backend + portal/admin, exercise `/login` flows |
| Integration suite (`tests/integration`, 27 tests) + root API tests (34) | no Postgres binaries/runtime; suite targets the **real** `DATABASE_URL` per `tests/conftest.py` | on an isolated DB only: `uv --directory apps/backend run pytest tests/integration` |
| Live HTTP contract tests (`bun run test:contracts`) | needs DB + Supabase Auth + uvicorn :8000 | `bun run test:contracts` with local stack up |
| CORS behavior against real origins, TLS/HSTS, browser cookie flags | browser + served HTTPS | manual browser check |
| Rate limiting under real traffic (`rate_limit_*` settings + `tests/unit/test_rate_limit.py` unit-only) | no load harness here | unit suite green; prod smoke test |

## Production blockers / hardening backlog (criteria 11–12)

1. DB-backed auth/authz/integration tests must pass on an isolated database before production (currently NOT TESTED).
2. Set explicit `cors_origins` for the deployed domain; consider restricting `allow_methods`/`allow_headers`.
3. Add security headers globally (only per-route `X-Content-Type-Options: nosniff` exists today; no HSTS/X-Frame-Options/CSP — acceptable for local demo, required for production).
4. Shorten `REFRESH_TOKEN_EXPIRE_MINUTES` or implement refresh rotation + revocation (needs approved schema change).
5. Replace placeholder JWT/AI shared-secret defaults outside `dev` (already enforced fail-fast for staging/production — verify deployed envs comply).
