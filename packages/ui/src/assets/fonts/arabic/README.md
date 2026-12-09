# Arabic Fonts (RB-Regular, RB-Bold)

## Status

- **Location**: `packages/ui/src/assets/fonts/arabic/` (untracked)
- **License**: Unknown/unverified. Font name IDs (0, 13, 14) are absent; foundry shows "UKWN" (unknown vendor).
- **Intended use**: UI display of Arabic script for complaint system (both portal and admin).
- **Risk note**: These fonts must not be redistributed or committed to a public repository without explicit confirmation of permissive license terms. They are currently private assets pending rights verification.

## Usage in code

- Referenced by `apps/portal/src/app/layout.tsx` and `apps/admin/src/app/layout.tsx` via relative paths.
- Used in `BaseMantineProvider` theme configuration for RTL layout and typography scaling.

## Typography scale

See `packages/ui/src/tokens/values.css` for Arabic-specific scale (`--ccs-raw-ar-*` tokens).

## Verification actions required

1. Confirm licensing for `RB-Regular.ttf` and `RB-Bold.ttf` (e.g., from original source).
2. If permissible, add license file (e.g., `LICENSE-fira-sans-arabic.md`) near the fonts.
3. If not, consider removing fonts from the repo and using a Web font or alternative that can be legally redistributed.

## Decision on current deployment

Given that:

- No license is embedded or documented.
- The system is a local demo (`v1 MVP`) on Supabase Local and not yet in production.
- The fonts are currently only used locally and remain uncommitted.

We proceed with a **private-asset strategy**: treat them as internal assets that must not be shared publicly until verified. This aligns with the organization’s data protection and IP safeguards.

## Impact on push readiness

- The system remains functional for local development and demo.
- Any future production push (e.g., to Railway) must resolve the licensing before committing these files.
- Until resolved, this is recorded as a blocker in the public readiness assessment.
