# Build, deploy and test

> How the four units become running things, and how they are checked. Repository layout is
> [structure.md](../structure.md); the database-side migration rules are in [data-platform.md](data-platform.md#migrations).

## Runtime topology

Two services, one origin.

| Service | Contains | Notes |
|---|---|---|
| **api** | FastAPI: staff and public endpoints, session and CSRF, state machine, audit writes, job claiming, storage minting, SSE — **and** the two static bundles mounted at `/` (portal) and `/dashboard/` | Serves everything a browser touches, so there is one origin and no CORS. |
| **worker** | The pipeline entrypoint from `agents` | Long-running, polls for claimed work. Holds no database credential. |

Hosting is a single paid account with a flat monthly plan that includes usage credit; both services run there.
Static bundles are built into the api image rather than given their own host — a third service would cost money and
buy nothing, and same-origin is what makes the cookie session simple
([access-control.md](access-control.md#session-and-cross-request-forgery)).

## Build rules that are easy to get wrong

* **The monorepo build context.** Both images need `backend/` *and* `agents/`, because the api imports the pipeline
  library. A per-service "root directory" setting pulls only that directory and silently excludes the sibling package,
  so it must not be used: both images build from repository-root context with an explicit Dockerfile path per service.
  The documented package-manager pattern is a frozen sync, copy of all members, then a locked non-editable sync, with a
  multi-stage copy of the virtual environment only.
* **Two lockfiles-in-spirit, one version truth.** `agents` is a path/workspace dependency of `backend`, so a version
  mismatch between the api image and the worker image is possible and fails silently — the api would run an older
  prompt than the worker. Both images are built from the same commit in CI and the lockfile is committed.
* **Toolchain versions.** SolidStart 2.x requires Node **24 or newer**; Vite 8 requires Node 20.19+/22.12+. Python is
  3.12. A CI image pinned to an older Node fails on the dashboard build for a reason that looks unrelated to the change
  that broke it.
* **Dashboard static export.** The build sets a *preset* that skips the server bundle and emits only public files, and
  pre-renders the app's routes. Three base-path settings must agree — the bundler's base, the server layer's base URL,
  and the router's base — and sub-path support in this stack was only fixed in August 2026, so a deep-link smoke test is
  part of the pipeline, not a manual step. Because there is no server in front of the bundle, the api must rewrite
  unmatched `/dashboard/*` paths to the dashboard's `index.html`; without it a refresh on any page except the landing
  route 404s.
* **The dashboard cannot use the framework's server half.** Server functions, actions, API routes, sessions and
  middleware all live in the server bundle that static export discards. Every data call is plain `fetch` against the
  api, and session/CSRF handling is the api's job. Writing a server function in `admin-web` compiles and then does
  nothing useful.

## Environments

**One.** One database project, one host, one deployment. The historical three-environment model in the original ADR is
superseded because nothing backed it: there was one database and the staging tag deployed to no data
([ADR-0010](../decisions/0010-one-environment.md)).

Consequences to accept knowingly: migrations run against live data, a bad deploy is immediately visible, and rollback
means redeploying the previous version — schema rollback is a written-down migration, not a rebuilt environment.

## CI

Tests only; the host deploys on merge.

| Job | Runs | Triggers |
|---|---|---|
| `backend` | ruff lint + format check, mypy, pytest against the api | path-filtered on `backend/`, `agents/`, lockfile |
| `agents` | pipeline unit tests against recorded fixtures, PII-boundary tests | path-filtered on `agents/` |
| `client-web` | typecheck, lint, build, unit tests | path-filtered on `client-web/` |
| `admin-web` | typecheck, lint, **static export plus a deep-link render check**, build | path-filtered on `admin-web/` |
| `contract` | regenerate the client API schema from the api and diff it against the committed generated file | path-filtered on `backend/` |

Pull requests are not deployed. There is no preview environment, so interface work is reviewed in the PR diff and then
on the running instance — the accepted cost of one environment. Public repositories keep free runner minutes, so the
five jobs above are affordable on the plan in use.

## Testing

| Layer | Tooling | What it proves |
|---|---|---|
| Unit | pytest | State machine refuses every transition not in its table; category belongs to its department; masking patterns catch Arabic and Latin forms. |
| Integration | pytest + an ASGI transport client against the real api, one shared database with transaction rollback | Status codes, audit rows written in-transaction, department isolation, rate limits, cookie + custom-header session behaviour. |
| Contract / cross-language | A committed **vector file** of known-good and known-bad national IDs, plus seeded complaint shapes | The same rule set passes in both languages; the generated client schema matches the server's. |
| Pipeline | Recorded provider cassettes replayed offline; a live run only when prompts change | Deterministic eval without consuming the day's token ceiling. |
| Privacy boundary | An outbound-transport mock that captures the request body and asserts that no known name or ID appears, and that only allow-listed fields are present | The masking middleware actually runs. This is the only deterministic version of this test. |
| End-to-end | One browser project (a single browser engine, cached binaries) for the flows an API-level test cannot prove | Cookie session persistence, header injection through a real request, map pin → coordinates → submit, notification badge appearing, photo preview, right-to-left layout. |
| Load | Run manually before a deadline, not in CI | Sized to the provider's requests-per-minute and tokens-per-day ceiling, so a failure is attributed correctly instead of blamed on our code. |

Aggregate reporting logic is tested with plain SQL against seeded rows rather than in the browser: the plan's exit
criterion is that figures match a manual count, which a deterministic query test proves and a screenshot cannot.

## Configuration

Every tunable value is read from the environment at startup and documented in one settings module: the two timeouts and
call budgets, lease and attempt counts, rate-limit thresholds, upload limits and allowed types, recompression target,
provider name and model per step, notification heartbeat interval. Nothing in the state machine or the limits is
hard-coded, which is also a Definition of Done item.

Secrets live only in the git-ignored local environment file and in the host's secret store. The repository is public.
