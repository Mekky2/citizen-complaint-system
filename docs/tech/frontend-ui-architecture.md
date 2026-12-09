# Frontend UI Architecture Specification

> Role-based UI construction (`/pvc`), State-vs-Condition ownership (`/states`), token-driven CSS Modules + Mantine theming (`/styling` build), and Next.js 16 App Router setup. Read [../structure.md](../structure.md), [../DESIGN.md](../DESIGN.md), [../reference/mantine_llms.txt](../reference/mantine_llms.txt), [localization.md](localization.md), and [frontend-typing-and-stack.md](frontend-typing-and-stack.md) first.

## 1. Golden Rule #7 — Mandatory Mantine Reference

**All Mantine 9 (`9.8.3`) components, hooks, forms, notifications, Dropzone, and Styles API usage MUST be verified against [../reference/mantine_llms.txt](../reference/mantine_llms.txt) before authoring or reviewing UI code.** Never rely on model memory for Mantine props, CSS variables, or Next.js App Router integration. Shared primitives live exclusively in `@ccs/ui` (`packages/ui/`).

## 2. `@ccs/ui` Downward-Only UI Chain (`/pvc`)

Every UI unit has one architectural role. Imports point strictly downward and never skip a tier:

```text
Page (apps/*/src/app/**/page.tsx)        — composes Views only; zero styling, zero direct primitives
  └─▶ View (*View.tsx)                   — ONLY unit that reads a fact source AND selects Renditions
        ├─▶ Component / Decoration / Aligner — purposeful domain UI or supporting context/layout
        ├─▶ Rendition (*Rendition.tsx)   — pure props-in -> markup-out; never reads a fact source
        └─▶ @ccs/ui/adaptive             — skin/variants/Mantine-wrapped system primitives (purpose-agnostic)
              └─▶ @ccs/ui/base           — SOLE legal import site for @mantine/* and lucide-react
```

### Role & Seam Rules

1. **The binary fact seam:** A unit is a **View** if and only if it reads a fact source (Effect hook, session condition, router state) and selects which branch renders (`loading`, `empty`, `error`, `offline`, `ready`). A **Rendition** never consults a fact source and never selects between sibling Renditions.
2. **Tier lock (`@ccs/ui/base` → `@ccs/ui/adaptive`):**
   - `packages/ui/src/base/` is the **only** directory in the entire monorepo allowed to import `@mantine/core`, `@mantine/hooks`, `@mantine/form`, `@mantine/notifications`, `@mantine/dropzone`, or `lucide-react`.
   - `packages/ui/src/adaptive/` imports only from `@ccs/ui/base` and `@ccs/ui/tokens`, adding EG Civic Operations variants (`AppButton`, `AppCard`, `AppBadge`, `AppStatusPill`, `AppText`, `AppBidiText`, `AppPageHeader`, `AppStatCard`, `AppEmptyState`, `AppErrorBanner`, `AppDataTable`, `AppFileDropzone`, `AppConfirmModal`, `AppCopyButton`, `AppIcon`, `AppInputs`, `AppSidebarShell`, `AppTimeline`, `AppOperatorCard`).
     - **`AppSidebarShell`:** Responsive Mantine `AppShell` navigation frame (`256px` desktop sidebar, `64px` top header with department/scope/operator badge and offline indicator, mobile `Drawer` nav, and `.ccs-container` main slot).
     - **`AppTimeline`:** Ordered step progression (`completed` / `active` / `pending` bullets, timestamps, actors) for ticket lifecycle and audit tracking.
     - **`AppOperatorCard`:** Staff attribution card showing operator avatar initials, verified badge stamp, timestamp, and decision rationale pill.
   - `apps/portal` and `apps/admin` Components/Views import UI primitives from `@ccs/ui/adaptive` (or `@ccs/ui` barrel of adaptive exports), never directly from `@mantine/*` or `@ccs/ui/base`.
3. **Placement poles:** Global primitives (`@ccs/ui`), app-shared helpers (`apps/<app>/src/shared/`), and feature-local files (`apps/<app>/src/features/<feature>/`). Never leak staff components into `apps/portal` or citizen components into `apps/admin`.

## 3. Fact Ownership: State vs. Condition (`/states`)

Fact sources return typed data and **never render JSX**.

| Kind | Definition | Owner & Lifecycle | Examples in CCS |
|---|---|---|---|
| **State** | Finite outcome of this consumer's own Effect workflow (`idle`, `loading`, `success`, `error`, `empty`) | Consumer-owned via `@ccs/core/react` fiber hook; **cancellable** (`Fiber.interrupt`) on unmount or re-submit | `submitComplaintState`, `trackTicketState`, `queueListState`, `ticketDetailState`, `proofUploadState` |
| **Condition** | External world fact independent of any single View | Read-only subscription (`create-vs-listen` rule); consumers **read**, never mutate | `isOnline`, `staffSession` (Supabase Auth), `activeDirection` (`rtl`/`ltr`), `colorScheme` |

**Ban:** Never overload `isLoading` to mean offline, or store a `Condition` inside local feature state with a setter.

## 4. Token-Driven Styling Chain (`/styling` build)

Styling uses CSS Modules + CSS custom properties + Mantine `createTheme` (zero Tailwind, zero monolith stylesheets). Imports flow downward:

```text
packages/ui/src/tokens/values.css    (1. ONLY legal home for raw hex/px/rem literals from DESIGN.md)
  └─▶ packages/ui/src/tokens/tokens.css + theme.ts  (2. Role tokens --ccs-* + Mantine createTheme bridge)
        ├─▶ packages/ui/src/tokens/base.css + utilities.css  (3. Global base resets & layout primitives)
        └─▶ packages/ui/src/adaptive/*.module.css            (4. Adaptive variants & Styles API classes)
              └─▶ apps/*/src/features/**/*.module.css        (5. Feature-scoped module CSS)
```

### Token & Mantine Theme Bridge (`docs/DESIGN.md`)

- **`values.css`:** Holds the raw EG Civic Operations palette (`#174A4A` / `#003333` deep teal, `#6F8F83` / `#46655A` sage, `#F7F5EF` warm ivory canvas, `#ECE9DF` warm beige sunken surface, `#FFFFFF` elevated card, `#263333` neutral dark, `#5C6A6A` contrast-safe muted, `#DDE1DC` hairline border, `#C96B5B` critical terracotta, `#C5A45D` medium amber, `#7A9B82` low sage, `#78A889` resolved green, `Noto Sans` Latin font stack plus the Arabic-only `RB` scale (`--ccs-raw-ar-*`), `0.5rem`/`0.75rem`/`1rem` radii).
- **`tokens.css` & `theme.ts`:** Exposes semantic role variables (`--ccs-surface-canvas`, `--ccs-surface-card`, `--ccs-surface-sunken`, `--ccs-text-primary`, `--ccs-text-muted`, `--ccs-border-hairline`, `--ccs-accent-primary`, `--ccs-status-critical-bg/fg`, etc.) and maps them one-way into Mantine `createTheme({ primaryColor, colors, fontFamily, defaultRadius, spacing, components })`. Never reference private Mantine `--_*` variables.
- **`base.css` & `utilities.css`:** `base.css` applies semantic box-sizing, document surface/typography defaults, and `:focus-visible` outline; `utilities.css` provides minimal shared layout classes (`.ccs-container`, `.ccs-stack`, `.ccs-tabular-nums`, `.ccs-truncate`, `.ccs-split-8-4`, `.ccs-split-7-5`, `.ccs-sticky-rail`).
- **Root import:** `@ccs/ui/styles.css` (importing `@mantine/core/styles.css`, `@mantine/notifications/styles.css`, `@mantine/dropzone/styles.css`, `values.css`, `tokens.css`, `base.css`, and `utilities.css` in order) is imported **once** in each app's root `layout.tsx`.

### Styling Guardrails

1. **CSS logical properties only:** Always use `margin-inline-start`, `padding-inline`, `border-inline-end`, `inset-inline-start`, and `text-align: start`. Physical `left`/`right`/`ml`/`pr` properties are defects ([localization.md](localization.md)).
2. **Lookup-based conditional styling:** Map finite status/severity keys to classes via a typed `Record<SeverityLevel, string>` or `data-status` attribute selectors. Runtime string assembly (`className={\`chip-${status}\`}`) is banned.
3. **Runtime values via CSS vars:** Pass truly computed runtime measurements via `--ccs-*` CSS custom properties; inline `style={{ ... }}` for static layout or colors is banned.
4. **Style-free `page.tsx`:** `apps/*/src/app/**/page.tsx` contains zero `*.module.css` imports, zero `style` props, and zero token references.

## 5. Next.js 16 App Router Setup

- **`next.config.ts` (both apps):** Set `transpilePackages: ["@ccs/core", "@ccs/ui"]` and `experimental: { optimizePackageImports: ["@mantine/core", "@mantine/hooks"] }`.
- **`postcss.config.mjs` (both apps):** Enable `postcss-preset-mantine` and `postcss-simple-vars` with Mantine breakpoints (`xs: 36em`, `sm: 48em`, `md: 62em`, `lg: 75em`, `xl: 88em`).
- **Root `layout.tsx`:**
  - Render `AppColorSchemeScript` (`ColorSchemeScript` from `@ccs/ui/providers`) inside `<head>` and set `suppressHydrationWarning` on `<html>` to prevent flicker.
  - **`apps/portal`:** Set `<html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>` (default `"ar"` / `"rtl"` on first paint) wrapped in `DirectionProvider` (`initialDirection="rtl"`). Load `Noto Sans` (Latin) via `next/font/google` and the purchased `RB` Regular/Bold faces via `next/font/local` from `packages/ui/src/assets/fonts/arabic/`, declared with an Arabic `unicode-range` so Latin, numbers, e-mail, and URL runs keep Noto Sans.
  - **`apps/admin`:** Fixed `<html lang="en" dir="ltr">` wrapped in `DirectionProvider` (`initialDirection="ltr"`). Load `Noto Sans` (Latin) via `next/font/google` and the same shared `RB` faces via `next/font/local` with an Arabic `unicode-range`, so English staff chrome stays Noto Sans while citizen-authored Arabic content renders in `RB`. Every citizen-authored text field (`description`, `citizen.name`, `location.address_text`) renders inside `@ccs/ui/adaptive` `AppBidiText` (`dir="auto"` + `unicode-bidi: isolate` / `<bdi>`).
- **Dynamic Leaflet boundary (`apps/portal` only):** Load `react-leaflet` map picker via `next/dynamic(..., { ssr: false })` inside a dedicated client View/Component with a skeleton placeholder so SSR never touches `window`.
- **`apps/admin/prototype/dashboard.html` layout alignment:** Directional structural reference for the 3-screen `apps/admin` flow (`AppSidebarShell`, 4 KPI `AppStatCard`s + severity-sorted queue on `/`, `.ccs-split-8-4` dossier + AI/audit/actions on `/tickets/[id]`, and `.ccs-split-7-5` crew task workspace on `/maintenance`). Target `apps/admin` enforces English-only LTR ([localization.md](localization.md)) rather than pixel or language parity with the static HTML prototype.
