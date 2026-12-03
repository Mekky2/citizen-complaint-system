# 0014 — Monorepo Workspaces, Shared `@ccs/core` + `@ccs/ui`, Mantine 9, Effect v4 + Zod v4, and Biome

- **Status:** Accepted — supersedes the "no shared package" boundary in [0002](0002-four-part-code-structure.md) and the Tailwind assumption in [0011](0011-nextjs-for-both-frontends.md)
- **Date:** 2026-12-03
- **Plan reference:** Phase 0

## Question

How should the repository organize its Python and Next.js codebases, shared frontend types/effects/UI primitives, styling system, and linting/build tooling once both frontends use Next.js ([ADR-0011](0011-nextjs-for-both-frontends.md))?

## Context

[ADR-0002](0002-four-part-code-structure.md) originally banned shared frontend packages because `client-web` (React) and `admin-web` (SolidStart) could not share JSX or compiler settings. [ADR-0011](0011-nextjs-for-both-frontends.md) unified both frontends on Next.js, removing that compiler barrier. Leaving both Next.js apps isolated forces manual duplication of wire contracts, 14-digit National ID validation, taxonomy keys, Supabase client wiring, RTL/LTR theme tokens, and Mantine components—creating contract drift between portal and dashboard. Meanwhile, an empty legacy `database/` directory existed beside `supabase/` and `apps/backend/alembic/`, and `apps/backend/` lacked a clean Repository + Service boundary around Postgres and `audit_log`.

## Options (and why losers lost)

1. **Keep isolated Next.js apps with copied helpers + Tailwind + ESLint/Prettier.**
   - *Lost:* Duplicating Zod schemas, Effect error channels, and Mantine theme tokens across two Next.js apps invites silent wire-contract and RTL/LTR drift. ESLint + Prettier + Tailwind add multi-tool config overhead and raw utility-class scatter across `page.tsx` files.
2. **Adopt a single Next.js app serving both `/portal` and `/admin`.**
   - *Lost:* Collapses the strict boundary separating anonymous citizen submission (`apps/portal`, Arabic-first RTL) from authenticated municipal staff operations (`apps/admin`, English-only LTR), violating [ADR-0002](0002-four-part-code-structure.md) isolation.
3. **Turborepo + Bun workspaces with `@ccs/core` (Effect v4 + Zod v4), `@ccs/ui` (Mantine 9), Biome, `supabase/` + Alembic, and Backend Repository + Service layers (Chosen).**
   - *Won:* Single toolchain (`bun` + `turbo` + `biome`), single source of truth for contracts/brands/effects (`@ccs/core`) and Mantine UI primitives (`@ccs/ui`), strict app isolation (`apps/portal` vs `apps/admin`), and clean separation between FastAPI HTTP routers, business services, and SQL repositories.

## Decision

1. **Workspace layout (`apps/*` + `packages/*`):**
   - `apps/portal` (`@ccs/portal`): Next.js 16 citizen portal only (Arabic-first RTL + English toggle, `react-leaflet` pin drop, Ticket-ID tracking). Zero staff/admin code.
   - `apps/admin` (`@ccs/admin`): Next.js 16 staff dashboard only (English-only LTR, 3 MVP views). Zero citizen code.
   - `apps/backend`: FastAPI application structured in **Repository + Service Clean Architecture** (thin HTTP routers → stateless domain services owning state-machine transitions and in-transaction `audit_log` writes → SQL repositories).
   - `packages/core` (`@ccs/core`): Shared TypeScript domain brands, Zod v4 wire schemas, Effect v4 workflows & `Data.TaggedError` catalog, typed `Env`, Supabase client factory, i18n catalogs, and React cancellation hooks.
   - `packages/ui` (`@ccs/ui`): Shared Mantine 9 (`9.8.3`) component seam (`ui/base` → `ui/adaptive`), theme/tokens derived from [DESIGN.md](../DESIGN.md), and layout/direction providers.
   - `packages/agents` (`ccs-agents`): Standalone LangGraph pipeline library and worker (`uv` + `hatchling`).
   - `supabase/`: Local Supabase config and seed scripts. Legacy `database/` is **deleted**; all schema DDL lives in `apps/backend/alembic/`.
2. **JS/TS toolchain:** **Bun `1.4.4`** + **Turborepo `^2.11.13`** + **Biome `2.6.9`** (replacing `npm`, `eslint`, `oxlint`, and `prettier`) + strict `tsconfig.base.json`.
3. **Typing & async boundary (`/typing` harden):** **Zod v4 (`4.6.7`)** parses and brands all external data at boundaries; **Effect v4 LTS (`4.2.0`)** manages typed async execution, interruption/cancellation, and `Data.TaggedError` failure channels via `decodeWithZod`.
4. **UI & styling discipline (`/pvc`, `/states`, `/styling` build):** **Mantine UI (`9.8.3`)** + `lucide-react` (`1.86.0`) isolated inside `@ccs/ui/base` and styled via CSS Modules + CSS logical properties + `DESIGN.md` tokens (replacing Tailwind assumptions). Mantine usage is governed by [mantine_llms.txt](../reference/mantine_llms.txt).

## Consequences

- **Positive:** Wire shapes, taxonomy keys, National ID rules, and Mantine RTL/LTR tokens are defined once and checked across both apps by `turbo run typecheck` and `bun run check`.
- **Positive:** Biome replaces four JS/TS lint/format tools with one fast config enforcing `noExplicitAny`, `noNonNullAssertion`, `useImportType`, and `organizeImports`.
- **Cost:** Next.js apps must configure `transpilePackages: ["@ccs/core", "@ccs/ui"]`; contributors must follow the `@ccs/ui` tier boundary instead of importing `@mantine/*` directly inside `apps/*`.

## Reversal boundary

Reversible before Phase 2 UI feature implementation by inlining `@ccs/core` and `@ccs/ui` back into `apps/portal` and `apps/admin`; high cost once both apps build screens on Mantine 9 and Effect v4.
