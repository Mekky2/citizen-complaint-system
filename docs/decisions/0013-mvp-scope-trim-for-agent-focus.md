# 0013 — MVP scope trim to prioritize the AI agents pipeline

- **Status:** Accepted — defers non-core web and operational features to v1.1
- **Date:** 2026-12-03
- **Plan reference:** [plan.md](../plan.md) v4.0

## Context

This project is built as the capstone for an AI Agents training track with a tight deadline. Early UI prototypes and v3
plans accumulated heavy administrative and infrastructure scope (Super Admin CRUD screens, real-time SSE notification
streams, a dedicated reporting/analytics page, live geographic maps, PDF/Excel exports, SLA gauges, crew chat,
Turnstile CAPTCHA, reverse-geocoding, and disputed Egyptian National ID check-digit verification). None of those
features strengthen the core agent pipeline, yet together they consume most of the engineering schedule.

## Decision

**Protect 100% of the AI agent architecture and human-in-the-loop ticket workflow; defer non-essential UI and platform
features to v1.1.**

### Kept in v1 MVP (unchanged core)
* Full `agents/` LangGraph fixed state machine over Groq (`SYNC_MODEL` for synchronous authority consistency;
  `PIPELINE_MODEL` for async categorisation, severity, and English recommendations).
* Strict `json_schema` enum outputs, PII masking before every model call, hard timeouts, call limits, loop guard,
  circuit breaker, offline replay evaluation fixtures, and the PII-boundary test.
* Standalone `agents` worker claiming jobs via FastAPI `/internal/jobs/*` backed by Postgres `FOR UPDATE SKIP LOCKED`
  with 90 s leases, 2 attempts, and `Needs manual review` (`Unclassified`) fallback.
* End-to-end human-in-the-loop ticket lifecycle (`Received → Pending → Approved → In Progress → Verifying → Done`,
  plus `Declined`, `Dismissed`, and the `Verifying → In Progress` rework loop) with server-side audit logging.
* Lean 3-screen `admin-web` dashboard: **Department Queue** (with 4 simple KPI cards and Status/Severity filters),
  **Ticket Detail & Verification** (with AI Agent recommendation card, manual override on failure, and Google Maps
  coordinate link), and **Maintenance Tasks & Proof Upload**.
* Lean `client-web` citizen portal: Arabic-first RTL submission form with `react-leaflet` pin drop (+ optional manual
  landmark text), basic 14-digit National ID structural/date validation, optional photo upload, and Ticket-ID tracking.

### Explicitly deferred to v1.1
| Feature | Stories / Refs | v1 MVP Substitute |
|---|---|---|
| Super Admin account management CRUD & password reset UI | `SUP-01`, `SUP-02`, `SUP-03` | Seeded staff accounts in Supabase Local Auth + `user_profile` table |
| Real-time SSE in-app notification service | `ADM-02`, `MNT-02`, [notifications.md](../tech/notifications.md) | Manual refresh button on queue and task tables |
| Dedicated Reporting / Analytics page & charts | `ADM-15` | 4 basic count KPI cards above the Department Queue table |
| Reverse-geocoding service | [OQ-6](open-questions.md) | `react-leaflet` map pin (`lat`/`lon`) + optional manual address/landmark field |
| National ID mod-11 check-digit warning & cross-language vector suite | [OQ-5](open-questions.md) | Basic 14-digit Egyptian National ID structural + valid birth-date regex |
| Cloudflare Turnstile & multi-tier rate limiting | [access-control.md](../tech/access-control.md) | Structural payload validation before any LLM call (local demo) |
| Prototype-only extras (live map view, PDF/Excel export, SLA gauge, 9-stage stepper, crew chat, before/after GPS photo requirement, crew blocker statuses) | Stitch prototype audit, `D10` | Removed from UI |

## Consequences

* Reduces the implementation roadmap from 12 phases to **9 lean phases** while keeping all 33 user story IDs intact
  (27 active in v1 MVP, 6 explicitly tagged `Deferred to v1.1`).
* Keeps the demo focused squarely on the LangGraph state machine, guardrails, worker queue, and human oversight.
