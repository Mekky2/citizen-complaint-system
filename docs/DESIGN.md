---
name: EG Civic Operations
colors:
  surface: '#eefcfc'
  surface-dim: '#cedddc'
  surface-bright: '#eefcfc'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#e8f7f6'
  surface-container: '#e2f1f0'
  surface-container-high: '#dcebea'
  surface-container-highest: '#d7e5e5'
  on-surface: '#111e1e'
  on-surface-variant: '#404848'
  inverse-surface: '#263333'
  inverse-on-surface: '#e5f4f3'
  outline: '#707978'
  outline-variant: '#c0c8c7'
  surface-tint: '#366666'
  primary: '#003333'
  on-primary: '#ffffff'
  primary-container: '#174a4a'
  on-primary-container: '#88b8b8'
  inverse-primary: '#9ed0cf'
  secondary: '#46655a'
  on-secondary: '#ffffff'
  secondary-container: '#c5e7d9'
  on-secondary-container: '#4a695e'
  tertiary: '#2d2d27'
  on-tertiary: '#ffffff'
  tertiary-container: '#44433c'
  on-tertiary-container: '#b2b0a7'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#baeceb'
  primary-fixed-dim: '#9ed0cf'
  on-primary-fixed: '#002020'
  on-primary-fixed-variant: '#1c4e4e'
  secondary-fixed: '#c8eadc'
  secondary-fixed-dim: '#accec0'
  on-secondary-fixed: '#012018'
  on-secondary-fixed-variant: '#2e4d42'
  tertiary-fixed: '#e5e2d8'
  tertiary-fixed-dim: '#c9c6bd'
  on-tertiary-fixed: '#1c1c16'
  on-tertiary-fixed-variant: '#484740'
  background: '#eefcfc'
  on-background: '#111e1e'
  surface-variant: '#d7e5e5'
typography:
  display-lg:
    fontFamily: Noto Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 48px
  headline-xl:
    fontFamily: Noto Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 38px
  headline-lg:
    fontFamily: Noto Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 32px
  headline-md:
    fontFamily: Noto Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Noto Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Noto Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Noto Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Noto Sans
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Noto Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 18px
  label-sm:
    fontFamily: Noto Sans
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
  headline-lg-mobile:
    fontFamily: Noto Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.25rem
  margin: 1.75rem
  gutter-sm: 0.75rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.25rem
---

## Brand & Style

This design system establishes an authoritative, calm, and human-centered administrative environment engineered specifically for smart municipal governance and civic operations in Egypt. Designed RTL-first, the visual language balances bureaucratic legitimacy with contemporary digital responsiveness, moving away from harsh administrative tooling toward dignified, legible public service architecture.

The design movement combines **Corporate Modern** with **Soft Architectural Tonalism**:
- **Tone**: Quietly confident, institutional, resilient, and civic-minded.
- **RTL Integrity**: Structural flows, visual reading hierarchy, action flows, and progress sequences orient strictly right-to-left.
- **Human-in-the-Loop Transparency**: Highlighting human accountability, municipal operator provenance, and dispatch status with understated clarity rather than alarmist alerting.

## Colors

The palette is rooted in institutional integrity and architectural warmth, trading sterile clinical blue for organic Egyptian stone and deep Nilotic teal.

### Primary & Functional Roles
- **Primary (`#174A4A`)**: Institutional deep teal. Used for top-level navigation anchor states, primary CTAs, active administrative states, and prominent municipal KPIs.
- **Secondary (`#6F8F83`)**: Sage green. Deployed for secondary controls, supporting data visualizations, active tab outlines, and low-contrast icon badges.
- **Tertiary Surface (`#ECE9DF`)**: Warm beige. Applied to sunken containers, table headers, filter bars, and card headers to ground data without heavy lines.
- **Neutral Dark (`#263333`)**: Text charcoal. Provides deep optical contrast for body typography and values without the severe glare of pure `#000000`.
- **Neutral Muted (`#5C6A6A`)**: Secondary labels, metadata timestamps, table pagination counters, and breadcrumb dividers. Contrast-safe (≥ 4.5:1) on canvas, elevated, and muted surfaces per WCAG 2 AA.
- **Subtle Border (`#DDE1DC`)**: Hairline boundary strokes across cards, dividers, and contextual sidebars.
- **Canvas Base (`#F7F5EF`)**: Warm ivory foundation preventing visual fatigue across multi-monitor control room shifts.
- **Elevated Surface (`#FFFFFF`)**: Pure crisp surface for interactive cards, flyouts, and modal windows.

### Civic Status Accents
Status tokens remain desaturated and architectural to avoid alarm fatigue across hundreds of concurrent civic tickets:
- **Critical / Urgent**: Muted Terracotta (`#C96B5B`) — Water main bursts, road blockages, structural alerts.
- **Medium / Attention**: Muted Amber (`#C5A45D`) — Permit delays, pending dispatch review.
- **Low / Informational**: Muted Sage (`#7A9B82`) — Scheduled street lighting maintenance, municipal inspection routing.
- **Resolved / Done**: Soft Green (`#78A889`) — Closed citizen requests, validated field audits.

## Typography

Typography prioritizes Arabic reading fluency and cross-system institutional durability. `Noto Sans` serves across all typographic levels, offering balanced baseline alignment, open counters, and high distinction between Arabic glyphs, letters, and Eastern Arabic numerals (`٠-٩`) alongside Latin numerals.

### Typographic Rhythm & Hierarchy
- **Numerals**: Numerical metrics and civic identifiers leverage tabular baseline figures to maintain optical alignment across live tabular data feeds and metric widgets.
- **Line Heights**: Elevated line-height multipliers (minimum 1.45× to 1.6×) accommodate natural Arabic ascenders, descenders, and tashkeel marks without optical crowding.
- **Weights**: Bold (`700`) is restricted to operational titles and macro KPI digits; SemiBold (`600`) commands table headers, action buttons, and active tabs; Regular (`400`) handles complaint descriptions, legal dispatches, and audit chronologies.

## Layout & Spacing

The design system implements a flexible 12-column administrative grid calibrated for dense information display across desktop workstations and field tablets.

### Responsive Breakpoints
- **Desktop (1440px+)**: 12 columns, `1.75rem` margin, `1.25rem` gutter. Persistent right-hand municipal navigation bar (`280px` width) accompanied by full operational canvas.
- **Tablet Landscape / Small Desktop (1024px – 1439px)**: 12 columns, `1.25rem` margin, `1rem` gutter. Collapsible right-hand navigation rail (`72px` icon width).
- **Tablet Portrait (768px – 1023px)**: 8 columns, `1rem` margin, `0.75rem` gutter. Filter panels collapse into top-level bottom drawers.
- **Mobile (Under 768px)**: 4 columns, `1rem` margin, `0.75rem` gutter. Single-column card stacking with horizontal swipe for status timeline steps.

### Layout Flow & Spacing Rhythm
- **RTL Flow Paradigm**: Grid ordering originates strictly from the right. Side navigation is right-anchored; detail inspection flyout sheets anchor to the left edge of the viewport.
- **Density Tiering**: Operations control centers demand compact vertical padding (`space-xs` and `space-sm`) inside tables and ticket trees, while case file dossiers expand with `space-md` and `space-lg` to optimize focus.

## Elevation & Depth

This design system avoids high-contrast drop shadows, maintaining institutional weight through **Tonal Layering** and **Subtle Hairline Borders**. Depth communicates z-index relationships without introducing visual clutter to data-dense dashboards.

### Depth Tiers
1. **Level 0 (Canvas Base)**: `#F7F5EF` — The foundational desk mat beneath all operational panels.
2. **Level 1 (Structured Cards & Grids)**: `#FFFFFF` surface bordered by a 1px solid `#DDE1DC` stroke. No shadow on rest states; maintains flat, tactile precision.
3. **Level 2 (Active Dropdowns & Popovers)**: `#FFFFFF` surface with hairline border (`#DDE1DC`) coupled with an ambient, tinted veil shadow: `0 4px 16px -2px rgba(23, 74, 74, 0.08)`.
4. **Level 3 (Modal Sheets & Inspection Drawers)**: `#FFFFFF` surface framed by `0 12px 32px -4px rgba(38, 51, 51, 0.12)`.

## Shapes

The design system leverages balanced, measured curvature (`roundedness: 2`, corresponding to `8px` for inputs/controls, `12px` for inner elements, and `16px` for outer parent cards). This level introduces human warmth and contemporary finish while respecting rigid grid alignment across enterprise data tables.

- **Inputs, Buttons, and Selects**: 8px (`0.5rem`) for crisp button geometry and stable input targets.
- **Cards, Panels, and Table Wrappers**: 12px–16px (`0.75rem`–`1rem`) perimeter curves to soften large interface modules.
- **Chips & Status Pills**: Full pill geometry (`9999px`) to create clear shape differentiation against rectangular form elements.

## Components

### Buttons
- **Primary**: Solid Deep Teal (`#174A4A`) fill, pure white text, 8px border radius, 40px standard height. Hover state transitions to `#1E5C5C`. Active state deepens to `#113A3A`.
- **Secondary**: Transparent background, 1.5px border in `#6F8F83`, text `#174A4A`. Hover fills with `rgba(111, 143, 131, 0.1)`.
- **Subtle / Ghost**: Transparent background, text `#263333`, hover state receives `#ECE9DF`.
- **Destructive**: Pale terracotta tint (`#FDF1EF`) background with `#C96B5B` text and border.

### Status Chips & Complaint Badges
- Pill-shaped badges (`rounded-full`), `space-xs` vertical padding, `space-sm` horizontal padding.
- Utilizes 12% tint background with full saturation text and a leading 6px circular indicator dot placed on the right of the Arabic label:
  - *Critical*: Background `rgba(201, 107, 91, 0.12)`, text `#9E4436`.
  - *Medium*: Background `rgba(197, 164, 93, 0.15)`, text `#876C32`.
  - *Low*: Background `rgba(122, 155, 130, 0.15)`, text `#4A6D52`.
  - *Resolved*: Background `rgba(120, 168, 137, 0.15)`, text `#3D6E4E`.

### Data Tables
- **Container**: White surface with 12px rounded borders and 1px `#DDE1DC` frame.
- **Header Row**: `#ECE9DF` background, uppercase `Noto Sans` SemiBold 12px labels in `#5C6A6A`, text aligned strictly right.
- **Body Rows**: 48px height, alternating transparent and subtle `#FAF9F5` row tint. 1px bottom border in `#ECE9DF`. Hover state highlights with `#F2EFE7`.
- **Cell Content**: Numeric values set with tabular digits. Right-aligned text; action icons left-aligned at row terminus.

### Form Inputs & Selects
- 40px height, `#FFFFFF` background, 1px border `#DDE1DC`, 8px corner radius.
- Internal padding: `0.75rem` on right (preceding text/icons), `0.75rem` on left.
- Focus: 2px ring in `#174A4A` with 0px outline offset.
- Error state: 1.5px border in `#C96B5B`.

### Human-in-the-Loop Operator Signature Cards
- Compact horizontal cards highlighting manual municipal reviews: displays operator avatar/seal, timestamp, decision rationale badge, and official stamp icon.
- Background in Warm Beige (`#ECE9DF`) with a subtle `#DDE1DC` stroke, visually separating verified administrative interventions from automated sensor readings.

### Civic Operations Timeline Steps
- Right-to-left connecting tracks: 2px stroke in `#DDE1DC`, shifting to `#174A4A` for finished milestones.
- Milestone nodes: 24px circles. Completed steps display a soft green fill (`#78A889`) with white check icon; current pending steps feature a pulsing `#174A4A` double ring; future steps remain muted `#ECE9DF`.