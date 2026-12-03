# Sync Blocks

> Multi-home meanings tracked by `AGENTS.md` §19. Changing any home updates every row in the same block in the same change.

## 1. Locked 16-Category Taxonomy

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/taxonomy.md` | L1–L65 | Authoritative 4 departments × 4 categories (16 `snake_case` keys + EN/AR labels) |
| `packages/core/src/taxonomy/index.ts` | L1–end | TypeScript `as const` department/category unions + localized lookup maps |
| `apps/backend/alembic/versions/` | seed migration | Idempotent PostgreSQL seed rows (`ON CONFLICT DO NOTHING`) |

## 2. API & Worker Wire Contracts

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/contracts.md` | L8–L132 | HTTP wire shapes (`POST /complaints`, `GET /tracking/{ticket_id}`, `/internal/jobs/*`, staff Bearer JWT) |
| `packages/core/src/schemas/` | L1–end | Single-declaration Zod v4 schemas + branded types consumed by `apps/portal` & `apps/admin` |
| `apps/backend/app/schemas/` | L1–end | Pydantic v2 FastAPI request/response models |

## 3. Ticket Lifecycle State Machine

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/ticket-workflow.md` | L1–end | Internal job statuses, visible lifecycle states, and legal transitions |
| `apps/backend/app/domain/state_machine.py` | L1–end | Pure Python transition validator & `audit_log` invariant |
| `packages/core/src/types/` | L1–end | TypeScript `TicketStatus` & `SeverityLevel` closed unions |

## 4. Environment Variables (Env SSOT)

| Location | Line anchor | What this home carries |
|---|---|---|
| `docs/tech/deployment.md` | Env section | Canonical list of required variables (`SUPABASE_URL`, `*_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`) |
| `.env.example`, `apps/*/.env.example` | L1–end | Developer placeholder templates (never legacy `anon`/`service_role`) |
| `packages/core/src/env/index.ts` | L1–end | Zod-validated frontend `Env` SSOT (`NEXT_PUBLIC_*`) |
| `apps/backend/app/config.py` | L1–end | `pydantic-settings` backend `Settings` SSOT |

