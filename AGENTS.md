# citizen-complaint-system - Agent Rulebook

Instructions for AI agents working in this repository. Follow them on every task, including work delegated to subagents. This file is a rulebook: it states what you must do and what you must read. It does not describe the system — the files under `docs/` do that.

---

## 1. Agent Instructions

Stable behavioral rules, independent of version, channel, or phase.

- Verify the codebase before contradicting `docs/` or claiming a file, tool, or behavior is missing.
- Execute token-saving batch edits instead of repetitive file-by-file churn whenever changes are logically cohesive.
- Ask before deleting files, untracking paths, or rewriting Git history; a revert is cheaper than a lost artifact.
- At the end of every implementation task, declare which skills and `docs/` files were consulted so compliance is auditable.
- Never fabricate defaults, env keys, schemas, or citations; disclose missing decisions immediately.

---

## 2. Mandatory Context

**Read these at the start of every conversation, regardless of the task, and keep them in mind for every decision.** Each index file is a router, not the answer — follow its links to the specific document that answers your question instead of assuming the index was enough.

**Docs root:** `docs/`. Every pointer in this rulebook hangs from this path. Never invent a rival docs directory.

### 2.1 Active context

| Dimension | Active | Recognized by — what the value governs | Out of scope — do not read or apply |
|---|---|---|---|
| Version | `v1 MVP` (`docs/plan.md` v4.0, Phases 0–9, 27 active stories) | Active implementation across `apps/backend/`, `packages/agents/`, `packages/core/`, `packages/ui/`, `apps/portal/`, `apps/admin/`, `supabase/`, and `docs/` (`ADR-0011`–`0016`) | `v1.1` deferred features: RAG/citations (`ADR-0007`), AI analytics (`ADR-0008`), Super Admin CRUD UI (`SUP-01..03`), SSE notifications (`ADM-02`, `MNT-02`), Reporting page (`ADM-15`), Turnstile, reverse-geocoding, mod-11 ID check-digit warnings, signed upload URLs & ingest recompression, and Stitch prototype extras |
| Deployment mode | `Local-first demo (Supabase Local)` | `bunx supabase start --agent no` (Docker) on localhost (`54321`/`54322`/`54323`, Publishable + Secret keys), local FastAPI (`8000`), standalone `packages/agents` worker, and Turbo + Bun Next.js dev servers (`3000` portal, `3001` admin) | Cloud multi-environment setups, SolidStart static-export rewrites, legacy Supabase `anon`/`service_role` keys, and live Railway production configs (Railway is documented as future production target only) |

Never mix requirements, schemas, or rules across active and deferred dimensions. Treat deferred `v1.1` scope as absent during `v1 MVP` implementation.

### 2.2 Files to read

| File | Purpose |
|---|---|
| `docs/README.md` | Master wiki map of all product, tech, and decision documents |
| `docs/plan.md` | v4.0 MVP roadmap (Phases 0–9), exit criteria, risks, and 33-story traceability |
| `docs/pages/index.md` | Route-mirroring screen inventory, redirects, splits, modals, and exclusions for `apps/portal` & `apps/admin` |
| `docs/sync-blocks.md` | Multi-home semantic sync tables (taxonomy, contracts, state machine, Env SSOT, routing, pages) |
| `docs/structure.md` | Ownership boundaries and allowed dependency directions across `apps/*` and `packages/*` |
| `docs/tech/architecture.md` | System Mermaid flow across Next.js apps, shared packages, Supabase Local, FastAPI, Worker, and Groq |
| `docs/tech/frontend-typing-and-stack.md` | Monorepo frontend toolchain (Turbo, Bun, Biome, Effect v4, Zod v4, strict `tsconfig.base.json`) and `/typing` hardening rules |
| `docs/tech/frontend-ui-architecture.md` | Mantine UI seam (`packages/ui`), `/pvc`, `/states`, and `/styling` (`build`) architecture |
| `docs/tech/ticket-workflow.md` | Single definition of internal processing statuses, visible lifecycle states, and state machine |
| `docs/tech/taxonomy.md` | Locked 4 departments × 4 categories (16 total) seeded taxonomy |
| `docs/tech/analysis-pipeline.md` | LangGraph steps, `SYNC_MODEL`/`PIPELINE_MODEL`, budgets, quota limits, and PII boundary |
| `docs/tech/contracts.md` | Wire formats for `POST /complaints`, tracking, worker payloads, `/internal/jobs/*`, and Bearer JWT staff API |
| `docs/tech/data-platform.md` | Supabase Local schema (`user_profile`, etc.), Alembic migrations, and bucket upload rules |
| `docs/tech/access-control.md` | Staff roles, Supabase Auth JWT + CORS, server-side SQL scoping, 14-digit National ID rules, audit log |
| `docs/tech/localization.md` | Arabic-first RTL `apps/portal`, English-only LTR `apps/admin`, `dir="auto"` bidi isolation, English AI output |
| `docs/tech/deployment.md` | Local runbook (`bunx supabase`, Turbo + Bun), Railway future production mapping, CI jobs, test layers, and env variable list |
| `docs/decisions/README.md` | Index of ADRs (`0001`–`0016`), `log.md`, and `open-questions.md` |
| `docs/reference/mantine_llms.txt` | Primary reference index for Mantine UI setup, RTL, components, forms, and styles |

*Reusable units index (`UNITS.md`):* none recorded yet; until one exists, search the relevant unit before creating a new helper or component (Section 17).

---

## 3. How To

All procedural and policy rules live **inline** in this section by user choice. Obey the matching subsection before acting on its task class, and update this section in the same change when a procedure changes (Section 11).

| Task class | Inline subsection below |
|---|---|
| Development (Git branch flow & promotion) | 3.1 Development |
| Running commands, shell & package managers | 3.2 Execution & Tooling |
| Environment variables, `Env` SSOT & secrets | 3.3 Environment & Secrets |
| Debugging, local DB & registered instruments | 3.4 Debugging & Verification |
| AI pipeline, LangGraph & Groq quota safety | 3.5 AI Pipeline & Groq Quota |
| Supabase Local, 3NF schema & Alembic migrations | 3.6 Supabase Local & Migrations |
| Version & release policy | 3.7 Version Policy |

### 3.1 Development
- Trunk-based development on protected `main`; no long-lived `develop` branch (`docs/decisions/0001-monorepo-and-trunk-based-development.md`).
- Keep feature branches short-lived (< 3 days), named with the plan task ID and story ID (e.g., `task-4.2/adm-03-categorizer`), and integrate via squash merges.
- Update affected `docs/` and sync blocks in the same PR whenever behavior or contracts change.

### 3.2 Execution & Tooling
- **Shell:** PowerShell on Windows. Run **one command at a time** — avoid fragile chaining (`&&`/`||`) and complex pipes that hide non-zero exit codes or hang on interactive prompts. Always pass non-interactive flags.
- **Python (`apps/backend/`, `packages/agents/`):** Use **`uv`** with **`hatchling`** build backend and project-local `.venv` exclusively (`uv sync`, `uv run pytest`, `uv run ruff check`, `uv run mypy`). Never invoke global `pip` or `python` directly.
- **JavaScript / TypeScript Monorepo (`apps/portal/`, `apps/admin/`, `packages/core/`, `packages/ui/`, `scripts/`):** Use **`bun`**, **`bunx`**, **`turbo`**, and **`biome`** exclusively (`bun install`, `bun run dev`, `bun run build`, `bun run check`, `bunx supabase`). `bun run check` executes `biome check .` plus `scripts/check.ts` (4 static gates: `GATE-ENV-SSOT`, `GATE-UI-SEAM`, `GATE-NO-STRING-ROUTING`, `GATE-NO-MOCK-DATA`). Operational root scripts: `bun run env:run`, `bun run seed`, `bun run user:create`, `bun run user:delete`. Never use `npm`, `npx`, `pnpm`, `yarn`, `eslint`, `oxlint`, or `prettier` — sole exception: the one-time project-local bootstrap that fetches the `bun` binary into `.tools/` may use `npm install --prefix .tools` (no global install, no project lockfile touched; `docs/tech/deployment.md` § Project-local toolchain bootstrap).
- **Scratch scripts:** Place temporary inspection or debug scripts in `scratch/` (private per Section 7) and delete them once the check completes.

### 3.3 Environment & Secrets
- **Single Source of Truth (`Env`):** Every unit reads runtime configuration solely through one centralized typed `Env` class or namespace (`pydantic-settings` `Settings`/`Env` in Python; typed `Env` module in `@ccs/core/env`) governed by canonical mode `CCS_ENV` / `NEXT_PUBLIC_CCS_ENV` (`dev | test | staging | production`) with fail-fast non-dev guards rejecting placeholder secrets and loopback URLs in `staging`/`production`. Never scatter raw `os.getenv`, `os.environ`, or `process.env` reads across application code.
- **`.env` prohibition:** Agents never edit real `.env` / `.env.<mode>` files, never commit secrets, and never print secret values to stdout or reports. Run mode-isolated local commands via `bun run env:run -- --env=<mode> -- <cmd>`.
- **Permitted route:** When a new variable is needed, add it to the typed `Env` schema, document it in `.env.example` / `.env.<mode>.example` and `docs/tech/deployment.md` (Section 19 sync block), and ask the user to populate the real value in `.env`.

### 3.4 Debugging & Verification
- Reproduce with the smallest failing unit/integration test or local curl before editing code.
- **Database inspection/modification:** Read and write allowed on **Supabase Local** (`localhost:54322`) only; state what rows or tables were modified. Never inspect or mutate any non-local or Railway database.
- **Registered debug instruments:** (1) `agents/` offline Groq cassette replay fixtures, and (2) local Supabase seed/reset scripts. Never add backdoor routes, never disable Supabase JWT verification or department scoping, and never bypass PII masking to debug.
- Clean up any temporary `scratch/` files or test fixtures before finishing.

### 3.5 AI Pipeline & Groq Quota
- Keep all Groq calls behind the single `agents/` adapter reading `SYNC_MODEL` (fast 5 s sync consistency check) and `PIPELINE_MODEL` (3 async worker steps).
- Use LangGraph strictly as a deterministic fixed `StateGraph` with strict `json_schema` `enum` outputs — never tool-calling agent loops (`docs/decisions/0006-langgraph-as-state-machine-not-agent-loop.md`).
- Run CI and iterative tests against recorded offline fixtures so the ~50 tickets/day free-tier quota is never exhausted (`docs/tech/analysis-pipeline.md`).

### 3.6 Supabase Local & Migrations
- Run local Postgres, Auth, and Storage via `bunx supabase start --agent no` and retrieve local Publishable (`sb_publishable_...`) and Secret (`sb_secret_...`) keys via `bunx supabase status --agent no -o env`. Never use legacy `anon` or `service_role` keys, and never edit schema tables manually in Supabase Studio.
- Author all schema changes as versioned Alembic migrations in `apps/backend/alembic/`; inspect every autogenerated migration diff by hand before applying.
- Enforce **Third Normal Form (3NF)** across all tables (Section 14) and seed the 16 categories from `docs/tech/taxonomy.md` via idempotent migrations.

### 3.7 Version Policy
- No formal SemVer release-tag ceremony applies in `v1 MVP` local demo (`docs/decisions/0012-supabase-local-and-auth-storage-boundaries.md`).
- The active milestone label (`v1 MVP`, `docs/plan.md` v4.0) is changed only by explicit project-owner decision and synced between `docs/plan.md` and Section 2.1. Formal SemVer tagging and changelogs are deferred until Railway production launch.

---

## 4. Design, Prototypes, and Visual References

| Location | Scope | Use for |
|---|---|---|
| `apps/admin/prototype/dashboard.html` (local reference) | Directional / structural only | Layout density, 3-screen `admin-web` flow (Queue + 4 KPIs, Detail & Verification, Maintenance Tasks), and visual tokens — **not** language (target `admin-web` is English-only LTR per `docs/tech/localization.md`) |
| `stitch_*` / raw Stitch prototype archives (private per Section 7) | Excluded / reference only | Color/spacing palette (`DESIGN.md`) only; **never** implement cut Stitch features (live map, executive analytics page, PDF/Excel exports, SLA gauges, 9-stage stepper, crew chat, GPS before/after photos, or crew blocker statuses) |

Always obey `docs/plan.md` v4.0 and `docs/tech/localization.md` over any visual prototype. Never treat a prototype as pixel-parity spec.

---

## 5. Agent Execution and Startup

Before the first change in a session:

1. Read the mandatory documents in Section 2.2 relevant to the task (following links from `docs/README.md`).
2. Confirm the active context in Section 2.1 (`v1 MVP`, `Local-first demo (Supabase Local)`) and verify the request does not pull in deferred `v1.1` scope.
3. Run the minimum toolchain check for touched units (`uv --version`, `bun --version`, or `supabase status`) — or explicitly state why it was skipped.
4. Before writing new code, check existing modules in the touched unit so you extend/reuse rather than duplicate.

During work: stop and ask whenever an Authority limit (Section 9), weight-bearing ambiguity (Section 13), or Golden Rule conflict (Section 14) is hit.

---

## 6. Agents

### 6.1 Premise

A subagent cannot see this conversation and cannot ask follow-up questions. Anything absent from its prompt is unavailable to it, and the omission will be filled by a guess.

### 6.2 Main agent responsibilities

1. **Name by responsibility:** Use descriptive role-based names (e.g., `agents-pipeline-reviewer`, `backend-migration-worker`); the name is the handle, report filename prefix, and status label.
2. **Give complete context up front:** State goal, located file paths, settled decisions, rejected options, and exact output contract.
3. **Provide a per-task document list:** Name the exact `docs/` files the subagent must open in full on top of the baseline block.
4. **Propagate obligations & bound scope:** Paste Section 6.4's block with volatile slots filled, assign disjoint file `SCOPE` per parallel worker, and **sequence** shared files (`uv.lock`, `bun.lock`, `backend/alembic/` revision chains, `docs/sync-blocks.md`).
5. **Ask authority on the subagent's behalf:** Batch any Section 9 ask-per-session actions before dispatch and record grants/denials in the brief.
6. **Merge, do not re-do:** Split scoped subtasks, collect reports, reconcile contradictions between subagents as findings, and integrate results.

### 6.3 Subagent duties

- **The full rulebook binds every subagent exactly like the main agent.** Task scope narrows *actions* (no Git commits, pushes, tags, or VCS mutations unless explicitly ordered), never *obligations* (Golden Rules, Privacy, Authority, Voice, and Sync Blocks still bind). Never leak private paths or out-of-task context into any artifact.
- Read all listed documents in full; follow them over memory.
- Perform only the scoped task; report anything outside scope as a finding, not an edit.
- Obey Section 3 tooling (`uv`/`hatchling`, `bun`/`bunx`, PowerShell single-command), `Env` SSOT, and local-only debug boundaries.
- Write the report file (Section 6.5) and return a concise summary with the deliverable.
- If the brief's premise is wrong or the task cannot be completed as briefed, stop and report with evidence rather than silently substituting a different goal.

### 6.4 Baseline block — paste at the top of every subagent prompt

> Generated from Sections 1–5, 7–9, 12, 14, 16, 18, 19. **When any of those sections changes, regenerate this block.** It is a projection, not a second source of truth.

```text
=== MANDATORY AGENT PREFERENCES (read and follow) ===
The full AGENTS.md binds you like the main agent; scope narrows ACTIONS (do not commit/push/mutate VCS unless ordered), never OBLIGATIONS. Leak no private paths or out-of-task context.

1. CONTEXT - Active: <FILL version from §2.1> | Mode: <FILL mode from §2.1> | Ignore: <FILL excluded scope from §2.1>
   Read in full before deciding: docs/README.md, docs/structure.md, plus TASK-SPECIFIC DOCS below. Indexes are routers; follow links.
2. TASK-SPECIFIC DOCS - read every listed path in full and follow it over memory.
3. SKILLS & DIRECTIVES - batch cohesive edits; verify codebase before contradicting docs; declare skills & docs consulted in your report.
4. SHELL & TOOLING - PowerShell, ONE command at a time (no chaining/interactive prompts); Python = uv + hatchling (.venv); JS/TS = Turbo + Bun + Biome + scripts/check.ts gates only (never npm/eslint/prettier; one-time `.tools/` bun bootstrap may use `npm install --prefix .tools`); Supabase CLI = bunx supabase --agent no; scratch scripts in scratch/ deleted after use.
5. ENV & DEBUG - all config via typed Env class/namespace with CCS_ENV mode SSOT (never edit .env/.env.* or print secrets; update .env.example/.env.<mode>.example + Env schema; use Supabase Publishable/Secret keys, never legacy anon/service_role); debug read/write on Supabase Local only; use offline Groq fixtures; never bypass JWT/scoping/PII masking.
6. UNITS & DUPLICATION - search touched unit and packages/{core,ui} for existing helpers/modules before writing new code.
7. REPORT - write .subagents/<name>-<yyyymmdd-HHmm>.md (goal, actions, files touched, decisions, verification + results, undecided items, skills/docs consulted) in addition to your reply.
8. PRIVACY - never commit or quote externally: .subagents/, scratch/, stitch_*, .claude/, .cursor/, .qoder/, plans/, .fleet/, .tools/, and all their generated outputs.
9. RESOURCEFUL & AUTHORITY - project-local deps first (global exceptions: uv, bun/bunx, docker, supabase, git); local dev processes/DB fixed; ask parent (report blocked) for system installs, non-local DB, credentials, or machine config.
10. GIT - read-only only unless ordered; never stash (use wip: commit if committing), never rewrite pushed history, never force/reset/clean/--no-verify; human Git identity only (no Co-authored-by).
11. GOLDEN RULES - (1) PII masked via single packages/agents/ adapter + CI mock test; (2) backend-only DB + atomic state-machine & audit_log; (3) LangGraph fixed StateGraph + strict json_schema enums (no tool loops); (4) typed Env SSOT fail-fast at boot; (5) server-side department/team SQL scoping from verified JWT sub -> user_profile; (6) strict 3NF SQL tables in Alembic; (7) Mantine UI components maintained in packages/ui/ and ALWAYS researched via docs/reference/mantine_llms.txt (never from memory).
12. FACTS - verified facts in §16 beat training memory (Groq forbids streaming+tools with strict json_schema; ~50 tickets/day across 2 models; both frontends Next.js sharing @ccs/core and @ccs/ui under Turbo+Bun+Biome; Supabase Data API disabled & uses Publishable/Secret keys).
13. VOICE - internal reports & docs use ponytail register (terse, direct, evidence-minimum); public README uses explanatory; user replies use concise.
14. SYNC - if your edit changes a multi-home meaning (taxonomy, wire contracts, lifecycle states, Env keys), update every linked location in docs/sync-blocks.md in the same change.

TASK-SPECIFIC DOCS: <parent fills exact docs/ paths>
SCOPE: <parent fills allowed paths and forbidden/shared paths>
OUTPUT CONTRACT: <parent fills exact deliverable shape>
=== END PREFERENCES - the task follows below ===
```

### 6.5 Reports

Each subagent writes `.subagents/<name>-<yyyymmdd-HHmm>.md` (timestamped so reruns never overwrite prior evidence; gitignored per Section 7). If a subagent cannot write files, the parent writes the report on its behalf. Every report records: goal as briefed, actions taken, files touched, decisions made and why, verification commands with actual results, undecided/blocked items, and skills/docs consulted.

### 6.6 Fan-out

When splitting parallel work (`x->N1x->...`), enforce **max 2 depths** and **max 4 total workers**. Assign disjoint file `SCOPE` per parallel worker; sequence lockfiles (`uv.lock`, `bun.lock`) and Alembic migrations in the parent. If a leaf fails or finds a file modified underneath it, report the failure/drift in the merged result — never silently overwrite or re-do its scope.

---

## 7. Privacy

Visibility policy for paths that must stay out of Git and out of any external artifact (secrets themselves are governed by Section 3.3):

- **Private paths (never commit, never quote in public artifacts):**
  - `.subagents/` — delegation reports and fan-out working records
  - `scratch/` — temporary inspection/debug scripts and outputs
  - `stitch_*` and raw prototype `.zip` archives — local visual design inputs
  - `.claude/`, `.cursor/`, `.qoder/`, `plans/` — local agent harness configs, private skill directories, and working plan notes
  - `.fleet/` — fleet harness state: `HANDOFF.md`, session journals, `SESSION-TASK.md`, logs, `DONE`/`VERIFICATION.md` checkpoints
  - `.tools/` — project-local toolchain bootstrap (bun + uv binaries and their npm/uv payload)
- **Cascade:** hiding a producer hides every output it writes (sanitized copies, run records, generated caches, and reports stay private automatically).
- **Hidden binaries:** `.tools/bin/{uv,uvx}` and `.tools/node_modules/.bin/{bun,bunx}` (gitignored; bootstrap/install instructions live in `docs/tech/deployment.md` § Project-local toolchain bootstrap).
- **`.gitignore` sync duty:** every private path above must have a matching `.gitignore` entry in the same change. If a path is missing from `.gitignore` or was already tracked in Git before being declared private, **ask the user before clearing the cache** (`git rm --cached <path>`) — never delete or untrack silently.

---

## 8. Resourceful

**Project-local first.** Dependencies, toolchains, interpreters, and environments stay inside the project (`.venv` via `uv`, project-local `node_modules` via `bun`). Never install project packages globally (`-g` or system Python). Always execute project tools through `uv run` or `bun`/`bunx` so pinned versions are used.

- **Allowed global CLI exceptions:** `uv`, `bun` / `bunx`, `docker`, `supabase` CLI, and `git` (required host-level runtimes shared across the monorepo).

---

## 9. Authority

| Action | Setting | Scope / Reason |
|---|---|---|
| Install a binary or package outside the project (system-wide) | **ask per session** | Prevents unapproved host mutations |
| Run local project dev processes (`supabase start`, `uvicorn`, `bun dev`, `python -m agents.worker`) | **fixed** | Needed for routine local development and testing |
| Run unrelated external processes / third-party daemons | **ask per session** | Outside local project stack |
| Read/write **Supabase Local** (`localhost:54322`) | **fixed** | Local dev/test database; note mutations clearly |
| Write to any non-local / Railway / production database | **ask per session** | Irreversible external data impact |
| Read or write credentials and secret stores (`.env`, API keys) | **ask per session** | Security boundary (Section 3.3) |
| Change machine-level configuration (shell profiles, global config, system services) | **ask per session** | Host isolation |

Project-local dependency installs belong to Section 8 and require no prompt. When an authority limit blocks a requested task, state plainly what is blocked ("Under current authority I cannot do X; shall I continue without it or do you grant authority for this session?") — never improvise around it or silently skip it.

---

## 10. Skills

| Skill | Use it when | Read or do first |
|---|---|---|
| `agents-md` | Creating, auditing, or updating `AGENTS.md` | Check Section 11 trigger map and preserve all 19 sections + sync Section 6.4 block |
| `grill-me` | Stress-testing a new architecture decision, scope trade-off, or open question before coding | Read `docs/decisions/open-questions.md` and `docs/decisions/log.md` first |
| `anti-slop` | Reviewing UI quality of `client-web/` or `admin-web/` pages | Check `docs/tech/localization.md` and `docs/plan.md` v4.0 3-screen MVP scope first |

---

## 11. Rulebook Maintenance

**This file is current or it is wrong.** Every decision that changes a project rule updates `AGENTS.md` in the same change — never in a follow-up.

- **Last reviewed:** 2026-12-04

### Update-routing map

| The decision | Section to update |
|---|---|
| A stable behavioral directive changes | 1 (and regenerate Section 6.4 `SKILLS` clause) |
| Active version, deployment mode, docs root, or mandatory doc changes | 2 (add/move/fence pointer; update Section 2.1 reach) |
| A procedure, shell/tooling rule, `Env` strategy, debug instrument, Groq model rule, migration rule, or version policy changes | 3 (and regenerate Section 6.4 `SHELL`/`TOOLING`/`ENV`/`DEBUG` clauses) |
| A design/prototype location or active-vs-excluded visual scope changes | 4 |
| A session startup verification step changes | 5 |
| Delegation naming, report path, autonomy bounds, or fan-out caps change | 6 (and regenerate Section 6.4 block) |
| A path becomes private or public | 7 **and `.gitignore` in the same change** (ask before `git rm --cached`; regenerate Section 6.4 `PRIVACY`) |
| Project-local rule or allowed global CLI exception changes | 8 (and regenerate Section 6.4 `RESOURCEFUL`) |
| An environment authority grant (`fixed` vs `ask per session`) changes | 9 (and regenerate Section 6.4 `AUTHORITY`) |
| A project skill is added, removed, or changes trigger/read-first duty | 10 |
| Maintenance ownership or trigger routing changes | 11 |
| Git authority tiers, parked-work rule, or commit identity changes | 12 (and regenerate Section 6.4 `GIT`) |
| Question mode, mandatory-ask criteria, or decision-record convention changes | 13 |
| A Golden Rule is added, removed, or reworded | 14 **and regenerate Section 6.4 `GOLDEN`** |
| A named review routine changes | 15 |
| Verification contradicts a training/prior belief | 16 (append dated bullet in same change; update Section 6.4 `FACTS` if load-bearing) |
| A standing Before/Between/After task ritual is added or removed | 17 |
| Surface registers or user voice changes | 18 **and regenerate Section 6.4 `VOICE`** |
| A multi-home meaning changes or a new sync block is discovered | 19 and `docs/sync-blocks.md` in the same change (re-anchor moved lines) |

---

## 12. Git

- **Allowed:** Read-only inspection (`git status`, `git log`, `git diff`, `git show`) and local commits on short-lived feature branches following Section 3.1.
- **Ask first:** Outward or shared-state actions — `git push`, opening pull requests, merging into `main`, deleting branches, and creating tags.
- **Never without explicit user order:** Rewriting pushed history (`rebase`, `amend`, `filter-repo`), destructive restores (`git reset --hard`, `git checkout --`), workspace purges (`git clean`), force-pushing, or bypassing verification hooks (`--no-verify`).
- **Parked-work policy:** `git stash` is **forbidden**. Park unfinished work as a temporary `wip:` commit on the active feature branch or in a separate `git worktree`.
- **Change identity:** All commits use the repository's configured human Git author/committer identity only; agent involvement is omitted (no `Co-authored-by:` trailer). Never edit `.git/config` or global Git identity.

---

## 13. Ambiguity

- **Question mode:** **Broad.** The user sets intent, scope, and product outcomes; internal mechanisms, module structure, and implementation details belong to the agent, chosen best-for-project within `docs/` and Section 14 Golden Rules.
- **[MANDATORY] Ask when the question carries weight:** Irreversible, costly, security- or compliance-shaped, cross-module, or product-behavior-changing decisions (including breaking 3NF/schema changes, auth/scoping/PII changes, external paid dependencies, and scope changes against `docs/plan.md` v4.0) are **asked**, never silently filled, while the user is in the loop. Weightless trivia (local helper naming, routine file layout) is decided, never asked.
- **Consequential asks:** Whenever an option risks data loss, security exposure, or unbounded cost, surface the risk and reversibility explicitly before requesting a decision.
- **Before going anonymous:** Any mode that takes the user out of the loop (delegated or autonomous runs) requires all critical open questions to be asked and settled first; any explicitly deferred item is recorded only as `Pending (Drafting) — <question>. Blocks: <claims or paths>. Discovered: <step>. Close before: Draft [DR] completion.` — never silently guessed.
- **Decision records:**
  - **One file per decision** at `docs/decisions/<NNNN>-<slug>.md` (following the repository's existing numbered ADR convention); never append into a combined `decisions.md`.
  - **Header anchors:** `Date`, `Commit` (hash at decision time), `App-Version` (recorded on every record, noting changes), and `Status` (`settled` / `accepted-risk` / `open` / `superseded`).
  - **Content order:** Question → Context → Options (and why losers lost) → Choice → Consequences → Reversal boundary.
  - **Ask-or-decide is itself a decision:** Choosing not to ask (low weight or autonomous run) and any evidence-backed inference or explicit deferral gets recorded under the same convention.
  - **Autonomous ledger:** `docs/decisions/states.md` holds run status, remaining tasks, links to decision records, uncertainties, and parked findings.

---

## 14. Golden Rules

Never-bend invariants; every rule pairs its one sanctioned mechanism with the loud failure guarding it:

- **PII Masking Boundary:** Every outbound Groq request passes exclusively through `agents/`'s single provider adapter (which strips citizen name/national ID and excludes the `citizen` object) — guarded by the CI outbound-transport mock test that fails loudly if any PII string appears (`docs/tech/analysis-pipeline.md`).
- **Backend-Only Database & Atomic Audit Trail:** Only `backend/` holds `DATABASE_URL` and mutates ticket lifecycle state inside one SQL transaction alongside `audit_log` (the `agents` worker holds no DB credentials and uses `/internal/jobs/*`) — invalid state transitions fail loudly with HTTP `400`/`409` verified by automated state-machine tests (`docs/tech/ticket-workflow.md`).
- **Deterministic LangGraph State Machine Only:** `agents/` runs a fixed sequential LangGraph `StateGraph` with strict `json_schema` and dynamically injected department `category` enums (no tool-calling agent loops) — out-of-vocabulary or unconstrained model responses fail schema validation immediately (`docs/decisions/0006-langgraph-as-state-machine-not-agent-loop.md`).
- **Centralized `Env` SSOT Fail-Fast:** Every unit reads runtime configuration solely through its typed `Env` class/namespace (`pydantic-settings` `Env` in Python; typed `Env` module in Next.js) — missing or unknown keys fail fast at boot, and scattered `os.getenv`/`process.env` or hardcoded secrets/limits are forbidden (Section 3.3).
- **Server-Side Department & Team Isolation:** Every staff SQL query resolves `department_id` and `team_id` strictly from `user_profile` via the verified Supabase JWT `sub` claim (never trusting client request parameters) — guarded by cross-department and cross-team isolation integration tests (`docs/tech/access-control.md`).
- **Strict 3NF SQL Schema:** Every Alembic-managed table enforces Third Normal Form with explicit foreign keys and junction tables (zero transitive dependencies or duplicated non-key attributes across tables) — verified by manual migration diff review and schema tests (Section 3.6).
- **Mantine UI Base Seam & Reference Discipline:** Always update and maintain shared base/adaptive UI components in `packages/ui/`; always use `docs/reference/mantine_llms.txt` as the primary reference for discovering, understanding, and using Mantine — never rely on model memory when working with Mantine (`docs/tech/frontend-ui-architecture.md`).

---

## 15. Review

**Whenever a review runs — a named review task or the self-review of your own diff — its first pass is always:** hunt violations of `AGENTS.md` (Section 14 Golden Rules first, then every other section) in **both code and docs**. This pass defines how reviews run; it is not an always-on job between unrelated tasks.

Named review tasks:

- **Docs** — Read `docs/` end to end; flag stale passages, broken or unlinked docs not referenced from `docs/README.md`, and any single doc over 500 lines (split into a folder with `index.md`).
- **DB & 3NF** — Inspect all Alembic migrations and ORM models (`backend/`); flag any 3NF violation, missing foreign key, manual-dashboard drift, hardcoded department/category literals duplicating `docs/tech/taxonomy.md`, or missing `audit_log` writes.
- **Agents & PII Boundary** — Inspect `agents/`; flag any tool-calling loop, unmasked text path, direct DB import, hardcoded model name bypassing `Env` (`SYNC_MODEL`/`PIPELINE_MODEL`), missing `json_schema` enum constraint, or missing offline replay / PII-boundary test coverage.
- **API & Frontend Contract** — Compare `docs/tech/contracts.md`, FastAPI Pydantic schemas (`backend/`), `agents/` payloads, and Next.js fetch types (`client-web/`, `admin-web/`); flag any shape drift, missing `Authorization: Bearer` check, missing `dir="auto"` bidi isolation on Arabic text in `admin-web`, or re-introduced deferred `v1.1` UI extras.

---

## 16. Facts

The bullets below are **verified facts that contradict what an agent's training or prior knowledge
would assume**. The rules are fixed:

- **These facts win over memory.** If a bullet says X and you remember not-X, follow the bullet -
  your memory is older, and it was wrong here before.
- **A suspect fact gets re-verified, never argued from memory.** Check the current source; if
  reality moved, update the bullet's date and note what changed - and if the update was a decision,
  write the decision record too (section 13).
- **Recording duty, for the whole life of the project:** the moment verification during any task
  shows a training/prior belief wrong for this project, append a dated bullet in the same change -
  believed / actual / how it was proven. Do not let the next agent re-learn it the expensive way.
- **Bullet format:** `- **<subject>** - <the truth here>. Prior belief: <what memory said>.
  Verified <YYYY-MM-DD> by <method / source / doc>.`
- Facts describe **this project's verified reality**, current as of their date; general knowledge
  belongs in no file, and stale facts are corrected in place, with the date moved - not deleted
  from memory.

- **Groq strict structured outputs vs. tool loops** - Groq disallows streaming and tool use together with strict `json_schema` structured outputs, which is why `agents/` must remain a fixed `StateGraph` without tool-calling agents. Prior belief: LangGraph agents can freely mix tool-calling loops with strict `json_schema` on Groq. Verified 2026-11-01 by `docs/decisions/0006-langgraph-as-state-machine-not-agent-loop.md`.
- **Groq free-tier binding ceiling** - Token quota (200,000 tokens/day and 8,000 tokens/min per model) binds before latency, capping one model at ~25 tickets/day and two models (`SYNC_MODEL` + `PIPELINE_MODEL`) at ~50 tickets/day. Prior belief: Free-tier rate limits only matter under high load. Verified 2026-12-03 by `docs/tech/analysis-pipeline.md`.
- **Frontend architecture unification** - Both `apps/portal/` and `apps/admin/` use Next.js 16 (App Router) with Turbo + Bun + Biome, sharing `@ccs/core` (Effect v4 + Zod v4) and `@ccs/ui` (Mantine 9); SolidStart and Tailwind are dropped. Prior belief: `admin-web/` uses SolidStart 2.x static export or frontends share no packages. Verified 2026-12-03 by `docs/decisions/0011-nextjs-for-both-frontends.md` and `docs/decisions/0014-shared-core-ui-mantine-effect-zod-biome.md`.
- **Supabase Local boundary & key format** - Frontends call Supabase Local directly only for Auth (`apps/admin`) and Storage (`complaints`/`proofs`) using the new **Publishable key (`sb_publishable_...`)**; `apps/backend` uses the **Secret key (`sb_secret_...`)**; the PostgREST Data API is disabled for app tables, and Postgres is queried exclusively by `apps/backend/`. Prior belief: Supabase uses legacy `anon`/`service_role` keys or frontends query Postgres directly via PostgREST. Verified 2026-12-03 by `docs/decisions/0012-supabase-local-and-auth-storage-boundaries.md`.

---

## 17. Before-Between-After

- **Override rule:** These standing rituals apply to every task unless the user's current prompt overrides them for that task; a standing wish to change a ritual is edited here (Section 11 duty).
- **Before a task:** none unique — reading mandatory docs, scope verification, and toolchain checks are owned by Sections 2 and 5.
- **While working:**
  - Search the touched unit for an existing helper, schema, or component before writing new code, and collapse discovered duplication mid-task rather than deferring it.
  - Keep every environment variable read inside the unit's typed `Env` class/namespace; never introduce raw `os.getenv` or `process.env` calls.
- **After finishing:**
  - Run the verification gate for every touched unit (`uv run pytest`, `uv run ruff check`, `uv run mypy` for `backend/`/`agents/`; `bunx tsc --noEmit` for `client-web/`/`admin-web/`) and report actual results.
  - Self-review the diff against Section 14 Golden Rules and Section 19 Sync Blocks before handoff.

---

## 18. Voice

- **Registers per surface:**

| Surface | Register |
|---|---|
| Replying to the user | `concise` — answer first, concrete bullets and trade-offs, deeper reasoning only on request |
| Public documents (`README.md`) | `explanatory` — clear setup walkthroughs, system overview, and architectural context for evaluators |
| Internal documents (`docs/tech/`, `docs/decisions/`, `AGENTS.md`, `.subagents/` reports) | `ponytail` — terse, direct, obligation-and-evidence minimum, zero fluff |

- **The user's register:** Direct, pragmatic, deadline-driven bilingual (Arabic/English) engineering lead who values concrete decisions, fast execution, and zero filler; match that directness and never lecture past it.
- **Written reflection:** Every file, doc, report, and reply written by an agent or subagent strictly matches its surface row above; never fall back to an ungoverned generic tone.

---

## 19. Sync Blocks

Writable meanings that live in more than one place must stay synchronized in **meaning, not verbatim letters** (Python models, Markdown specs, and TypeScript interfaces each phrase the rule in their own idiom; drift in what they *mean* is the defect).

- **Same-change duty:** Any edit changing one home's meaning updates every row of that block in the **same change** (Section 11 routes it) and re-anchors any moved line numbers. Discovering an unlisted multi-home meaning during review is a defect.
- **Format:** One table per block inside `docs/sync-blocks.md`, with exact columns: `location | line anchor | what this home carries`.
- **Location of the tables:** Read: `docs/sync-blocks.md` (tracked blocks: `Locked 16-Category Taxonomy`, `API & Worker Wire Contracts`, `Ticket Lifecycle State Machine`, `Environment Variables (Env SSOT)`, `Typed Routing & API Contracts`, `Pages Inventory`).
