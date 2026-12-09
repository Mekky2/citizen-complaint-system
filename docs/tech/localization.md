# Localization

> Language and text direction for `apps/portal/` and `apps/admin/`. Build-order decision, not polish: right-to-left
> layout is cheap before the first component exists and expensive afterwards. See
> [frontend-ui-architecture.md](frontend-ui-architecture.md) for Mantine 9 and `@ccs/ui` details.

## The two apps differ

| | Citizen portal (`apps/portal/`, Next.js 16) | Staff dashboard (`apps/admin/`, Next.js 16) |
|---|---|---|
| Interface language | **Arabic first**, English toggle | English only |
| Base direction | **Right-to-left** | Left-to-right |
| Contains foreign-direction content | Complaint text in either language | Complaint text, names, addresses — Arabic runs inside English tables |
| Plural rules needed | Arabic has six categories | None (English only) |

The portal is Arabic-first because the citizens who report a blocked drain or a water leak are the people least served
by an English-only form, and because [CIT-07](../product/user-stories/citizen.md#cit-07) promises validation messages
the user must understand.

## Portal rules

* `<html dir="rtl" lang="ar">` paired with Mantine 9 `DirectionProvider` (`@ccs/ui/providers`) set from the chosen
  language on first paint, before hydration, so nothing renders in the wrong direction and flips.
* Layout uses **CSS logical properties only** (`margin-inline-start`, `padding-inline`, `border-inline-end`,
  `text-align: start`, `inset-inline-*`) and Mantine 9 logical style props (`ms`, `me`, `ps`, `pe`, `ta="start"`).
  Physical properties (`left`, `right`, `margin-left`, `padding-right`) are defects in review because they do not flip.
* Every user-visible string lives in the `@ccs/core/i18n` message catalogue from commit one; no concatenated sentences,
  since Arabic word order differs from English.
* Arabic plurals: `zero`, `one`, `two`, `few`, `many`, `other` (per CLDR). Message catalogues in `@ccs/core/i18n` use
  `Intl.PluralRules` / ICU form; one-plural-two-forms silently produces wrong counts for Arabic.
* Number and date rendering follows the locale, not the language: Western Arabic numerals are the norm in Egyptian
  digital forms; apply one convention consistently across `@ccs/core/i18n`.
* Fonts: one Arabic-only face (`RB` Regular/Bold, shared in `packages/ui/src/assets/fonts/arabic/`) loaded by both Next.js apps via `next/font/local` with an Arabic `unicode-range`, plus the existing Latin stack (`Noto Sans`) for English, numbers, e-mail, and URL runs. Arabic needs its shaping features (`init`, `medi`, `fina`, `rlig`, `mark`) preserved when subsetting, or the script breaks mid-word; the shipped `RB` files keep GSUB/GPOS `arab` tables intact. The `:lang(ar)` token override carries the larger Arabic size/line-height scale (`docs/tech/frontend-ui-architecture.md`).

## Dashboard rules

The interface stays English, but complaint content does not — so `apps/admin/` must render foreign-direction text
correctly rather than ignore it.

### Mixed-direction text

Arabic free text appearing inside an English table or paragraph is the classic bidirectional defect: punctuation and
numbers attach to the wrong end of the run, and a string can visually reorder the surrounding row.

* Render all user-supplied text via `@ccs/ui`'s **`AppBidiText`** component, which renders a plain **text node inside an
  element with `dir="auto"` / `<bdi>`** (`unicode-bidi: isolate`). Never inject user text as HTML.
* Isolate rather than override. The standard requires explicit bidi isolates (first-strong `U+2068`, pop `U+2069`) for
  untrusted strings inserted into plain text or attributes, and CSS `unicode-bidi: isolate`. Legacy embedding and
  override controls (`RLE`, `LRE`, `LRO`, `RLO`) cause **spillover**, where one bad string reorders the rest of the
  page — they must not reach the output.
* Strip Unicode bidi control characters from untrusted input on the way in. A citizen can otherwise submit a string that
  rearranges a reviewer's screen, and a proof-report caption can do the same to an audit record.
* `AppBidiText` (`<bdi>` / `dir="auto"`) handles table cells cleanly since each cell holds one value.

Both `apps/portal/` and `apps/admin/` use `@ccs/ui` `AppBidiText` and `@ccs/core/i18n`. The difference is that the
portal's *chrome* flips via Mantine `DirectionProvider`, while the dashboard's chrome stays left-to-right and only
user *content* is isolated.

## Model output language

Recommendations are generated in English for every ticket regardless of the language the citizen typed, so the dashboard,
the stored record and the reports are monolingual
([analysis-pipeline.md](analysis-pipeline.md#steps)). Category and severity are not prose at all — they are enum keys
translated for display at render time, which keeps analytics grouping from fragmenting into Arabic and English spellings
of the same value.

The complaint description stays in the citizen's original language. It is never machine-translated for staff in v1: the
reviewer reads it as written, and no translation call spends the daily quota.
