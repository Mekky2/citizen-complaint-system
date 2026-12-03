# 0011 — Next.js for both frontends (drop SolidStart)

- **Status:** Accepted — supersedes the UI-framework split in [0002](0002-four-part-code-structure.md); directory names and Tailwind assumption **superseded by [0014](0014-shared-core-ui-mantine-effect-zod-biome.md)**
- **Date:** 2026-12-03
- **Plan reference:** Phase 0, task 0.1

## Context

[ADR-0002](0002-four-part-code-structure.md) assigned React + Vite to `client-web/` and SolidStart 2.x to `admin-web/`.
Running two separate frontend frameworks required two Node toolchains (Node 24+ for SolidStart), two incompatible JSX
compiler configurations, and fragile sub-path static export rewrites (`/dashboard/*`) fixed only recently in SolidStart
([OQ-9](open-questions.md)). Under a tight training-course deadline where the `agents/` pipeline is the primary
deliverable, maintaining two frontend ecosystems adds setup risk without improving the agent architecture.

## Decision

Use **Next.js (latest)** for **both** `client-web/` and `admin-web/`, keeping them as two separate apps in the monorepo:

| Unit | Purpose | Language / Direction |
|---|---|---|
| `client-web/` | Citizen complaint submission (with `react-leaflet` map pin) and Ticket-ID tracking | Arabic-first RTL (with English toggle) |
| `admin-web/` | Staff operations dashboard (Department Queue, Ticket Detail & Verification, Maintenance Tasks) | English-only LTR (isolating Arabic complaint text) |

## Consequences

* One frontend framework, one Bun/Turborepo toolchain, and uniform TypeScript conventions across both apps (directory paths moved to `apps/portal` and `apps/admin`, and styling shifted from Tailwind to Mantine 9 + CSS Modules behind `@ccs/ui` in [0014](0014-shared-core-ui-mantine-effect-zod-biome.md)).
* Eliminates SolidStart's static-export limitations, sub-path rewrite traps, and [OQ-9](open-questions.md).
* Both apps run independently on localhost during the demo (`client-web` and `admin-web`) and call FastAPI over CORS
  rather than relying on single-origin static bundle mounting ([0012](0012-supabase-local-and-auth-storage-boundaries.md)).
