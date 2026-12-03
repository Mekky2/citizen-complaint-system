# Repository structure

> The four units of code, what each owns, and what may depend on what. Why this shape was chosen is
> [ADR-0002](decisions/0002-four-part-code-structure.md); how it is built and deployed is
> [tech/deployment.md](tech/deployment.md).

```
citizen-complaint-system/
├── backend/       FastAPI application — the only holder of a database credential
├── agents/        analysis pipeline as an installable package, plus the worker entrypoint
├── client-web/    citizen portal (React, Arabic-first RTL) — static bundle
├── admin-web/     staff dashboard (SolidStart, English) — static bundle
├── docs/          this documentation set
└── .github/       CI workflows, issue and pull-request templates, code owners
```

The tree above is the **target**. The discarded scaffold is still partly in the working tree; nothing here describes code
that exists yet. Local setup instructions are intentionally absent until Phase 0 produces a scaffold worth documenting
([plan.md, Phase 0](plan.md)).

## Ownership

| Unit | Owns | Must not |
|---|---|---|
| `backend` | HTTP surface, persistence, migrations, the ticket state machine, auth and sessions, CSRF, department scoping, storage URL minting, attachment validation, audit writes, job claiming, notifications and the SSE stream, aggregates for reporting | Return analysis results it did not receive; trust a client-supplied department; hold the prompt text |
| `agents` | The provider adapter, the prompt per step, PII masking, the call and time budgets, the graph, the worker loop | Open a database connection; decide a lifecycle status; call the provider with unmasked text |
| `client-web` | The complaint form, its validation and messages, the tracking page, Arabic right-to-left layout | Talk to anything but the API; contain staff-facing code |
| `admin-web` | Ticket queue and detail, triage actions, crew task list, proof upload and verification, notification surface, reporting views | Contain citizen-facing code; use the framework's server-side features, which static export discards |

## Dependency direction

```
backend ──depends on──▶ agents          (path/workspace dependency)
client-web ─┐
            ├──calls──▶ backend HTTP API   (the only path a browser has)
admin-web ──┘
worker (agents) ──claim / result──▶ backend internal endpoints   (static shared secret)
```

Arrows are the only allowed direction. `agents` never imports `backend`. The two web apps never import from each other —
they have **no shared package** by decision, so the fetch wrapper, formatting helpers and a few base styles are
duplicated on purpose ([ADR-0002](decisions/0002-four-part-code-structure.md)).

## What is shared, and how

| Concern | Shared how | Why not a package |
|---|---|---|
| API request/response shapes | One generated client type definition per app, produced from the API's schema in CI and diffed in the `contract` job | Different frameworks; a generated file per app is cheaper than a hand-maintained one |
| Validation rules | The rule set lives server-side; the client receives the schema and the same **test vector file** is run against both implementations | A custom server-side validator does not appear in the generated schema, so the arithmetic is mirrored, not shared |
| Visual language (colour, spacing, type scale) | A plain CSS custom-properties file copied into each app | Custom properties are framework-neutral; a shared npm package would couple two independent builds |
| Deployment | One repository, one commit, two service images built from root context | Both images need `agents/`; see [deployment.md](tech/deployment.md#build-rules-that-are-easy-to-get-wrong) |

## Boundaries worth stating explicitly

* **Everything a browser touches is one origin.** The API serves both bundles, which is what makes an
  `HttpOnly` cookie session viable without cross-site configuration
  ([access-control.md](tech/access-control.md#session-and-cross-request-forgery)).
* **The database is reachable from exactly one process.** The worker's writes go through internal endpoints
  ([ADR-0004](decisions/0004-async-analysis-with-a-postgres-job-queue.md)).
* **Object storage is the one documented exception** to the browser rule, in both directions
  ([ADR-0009](decisions/0009-storage-and-retention.md)).
* **The prompt text exists once**, in `agents`, including the prompt used by the synchronous check that the API calls.
  Duplicating it in `backend` is the specific drift this boundary prevents.

## Removed from the previous layout

`frontend/` (replaced by the two web units), `infra/environments/` (one environment;
[ADR-0010](decisions/0010-one-environment.md)), `scripts/` (its placeholder is deleted; the bootstrap script belongs in
`backend/` where its dependencies live), and the CI job that built a `frontend` directory that no longer exists.
