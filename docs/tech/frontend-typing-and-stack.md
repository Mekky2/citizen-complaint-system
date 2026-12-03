# Frontend Typing & Stack Specification

> Pinned JS/TS toolchain, strict compiler/linter gates, Effect v4 + Zod v4 boundary architecture, and the `/typing` harden domain brand catalog. Read [../structure.md](../structure.md), [contracts.md](contracts.md), [taxonomy.md](taxonomy.md), and [ADR-0014](../decisions/0014-shared-core-ui-mantine-effect-zod-biome.md) first.

## 1. Pinned Versions & Workspace Graph

Managed exclusively by **Bun `1.4.4`** + **Turborepo `^2.11.13`**. Never invoke `npm`, `npx`, `yarn`, `pnpm`, `eslint`, `oxlint`, or `prettier`.

| Package / Tool | Pinned Version | Owner | Role |
|---|---|---|---|
| `next` | `^16.5.0` | `apps/portal`, `apps/admin` | App Router framework (`dev` on `3000` / `3001`) |
| `react` / `react-dom` | `^19.3.1` | All JS/TS workspaces | UI runtime |
| `@mantine/*` (`core`, `hooks`, `form`, `notifications`, `dropzone`) | `^9.8.3` | `@ccs/ui` (seam) + Next apps (peer/PostCSS) | UI library (imported in `@ccs/ui/base` only) |
| `effect` | `^4.2.0` | `@ccs/core`, `apps/*` | Typed async fibers, cancellation, `Data.TaggedError` |
| `zod` | `^4.6.7` | `@ccs/core`, `apps/*` | Boundary parsing, normalization, domain branding |
| `@biomejs/biome` | `2.6.10` | Root (`biome.json`) | Lint, format, and import sorting |
| `typescript` | `^7.0.2` | Root (`tsconfig.base.json`) | Strict static type checking |
| `@supabase/supabase-js` | `^2.119.0` | `@ccs/core` | Auth (`apps/admin`) & Storage (`complaints`/`proofs`) |
| `lucide-react` | `^1.86.0` | `@ccs/ui/base` | Icon set (re-exported via `@ccs/ui/base` only) |
| `react-leaflet` / `leaflet` | `^5.0.0` / `^1.9.4` | `apps/portal` | Citizen coordinate pin map (`ssr: false`) |

## 2. Strict `tsconfig.base.json` & Biome v2 Gates

All TS workspaces inherit `tsconfig.base.json` (`target: ES2022`, `moduleResolution: bundler`, `noEmit: true`):

- `strict: true` — enables `strictNullChecks`, `strictFunctionTypes`, `noImplicitAny`.
- `noUncheckedIndexedAccess: true` — array/record indexing yields `T | undefined`, forcing explicit guards.
- `exactOptionalPropertyTypes: true` — separates omitted keys from explicit `undefined`.
- `noPropertyAccessFromIndexSignature: true` — index-signature reads use bracket notation (`obj["key"]`).
- `noImplicitOverride: true`, `noImplicitReturns: true`, `noFallthroughCasesInSwitch: true`.
- `verbatimModuleSyntax: true` — type-only imports must use `import type`.
- `erasableSyntaxOnly: true` — **bans TypeScript `enum`**, parameter properties, and namespaces; forces `as const` literal arrays/unions compatible with strip-types runtimes.

`biome.json` (`2.6.10`) enforces across `apps/{portal,admin}/src/**`, `packages/{core,ui}/src/**`, `scripts/**`, and `apps/{portal,admin}/*.{ts,mjs}`:
- `suspicious.noExplicitAny: "error"`
- `style.noNonNullAssertion: "error"` (`!` postfix banned)
- `style.noParameterAssign: "error"`
- `style.useImportType: "error"`
- `correctness.noUnusedImports: "error"` and `noUnusedVariables: "error"`
- `assist.actions.source.organizeImports: "on"`

## 3. Effect v4 vs. Zod v4 Division of Labor

| Concern | Owner | Mechanism | Rule |
|---|---|---|---|
| Untrusted input parsing & normalization | **Zod v4** (`@ccs/core/schemas`) | `z.string().trim()...brand<...>()` | Runs at every HTTP response, form submit, Storage result, and `Env` boot check |
| Async I/O, retries, timeouts, cancellation | **Effect v4** (`@ccs/core/effects`) | `Effect.Effect<A, E, R>`, `Effect.tryPromise`, fibers | All API/Supabase calls return typed Effects; React hooks interrupt fibers on unmount |
| Typed error channel | **Effect v4** (`@ccs/core/errors`) | `Data.TaggedError` | Never throw raw `Error` strings or return untyped `any` catches |
| Env configuration SSOT | **Zod v4** (`@ccs/core/env`) | Validated `Env` singleton | Reads `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` once at boot; scattered `process.env` is forbidden |

### `decodeWithZod` Bridge

```ts
export const decodeWithZod = <Schema extends z.ZodType>(
  schema: Schema,
  raw: unknown,
  context: string,
): Effect.Effect<z.output<Schema>, ValidationError> =>
  Effect.suspend(() => {
    const parsed = schema.safeParse(raw);
    return parsed.success
      ? Effect.succeed(parsed.data)
      : Effect.fail(new ValidationError({ context, issues: parsed.error.issues }));
  });
```

### `Data.TaggedError` Catalog (`@ccs/core/errors`)

| Error Tag | Trigger | Key Fields |
|---|---|---|
| `ValidationError` | Zod `safeParse` failure or HTTP `422` field errors | `context`, `issues` / `fieldErrors` |
| `NetworkError` | Fetch rejection, DNS/CORS failure, offline timeout | `url`, `cause` |
| `ApiConflictError` | HTTP `409` (sync authority decline or invalid state transition) | `reason`, `status: 409` |
| `ApiUnavailableError` | HTTP `503` (sync Groq check fail-closed) | `message`, `status: 503` |
| `UnauthorizedError` | HTTP `401` or missing/expired Supabase JWT | `message` |
| `ForbiddenError` | HTTP `403` cross-department or cross-team access denied | `message` |
| `NotFoundError` | HTTP `404` resource missing | `resource` |
| `StorageUploadError` | Supabase Storage bucket upload failure (MIME/size/network) | `bucket`, `objectKey`, `cause` |
| `UnexpectedResponseError` | Non-JSON or undocumented `5xx` API status | `status`, `body` |

## 4. Domain Brand Catalog & `/typing` Harden Laws

**Single-Declaration Law:** Every domain schema and brand lives **once** in `@ccs/core/schemas` (types re-exported via `@ccs/core/types`). `apps/portal` and `apps/admin` never hand-write duplicate interfaces, regexes, or literal unions.

**Reuse-Before-Create Rule:** Before defining a new brand or helper, search `@ccs/core`, TypeScript built-ins (`Uppercase<S>`, template literals), and Zod v4 built-ins (`z.iso.datetime()`, `z.uuid()`, `z.number().min().max()`). Add `.brand<"Name">()` only where nominal distinction prevents argument swapping.

**Closed Sets (`as const` + `assertNever`):** Use `export const XValues = [...] as const; export type X = (typeof XValues)[number];` + `z.enum(XValues)`. Never use TS `enum`. Every `switch` on a closed set ends with `default: return assertNever(value);`.

| Brand Name | Underlying Type | Zod Creation Point Rule | Source Contract |
|---|---|---|---|
| `TicketId` | `string` | `z.string().trim().regex(/^[A-HJ-NP-Z2-9]{8}$/).brand<"TicketId">()` (no `0/O/1/I/L`) | [access-control.md](access-control.md#ticket-ids) |
| `NationalId` | `string` | `z.string().trim().regex(/^[23]\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{7}$/)` + valid calendar date refine + `.brand<"NationalId">()` | [access-control.md](access-control.md#identity-fields) |
| `DepartmentKey` | `DepartmentKey` | `z.enum(["water", "electricity", "roads", "garbage"]).brand<"DepartmentKey">()` | [taxonomy.md](taxonomy.md) |
| `CategoryKey` | `CategoryKey` | `z.enum([...16_TAXONOMY_KEYS]).brand<"CategoryKey">()` (plus department-scoped check) | [taxonomy.md](taxonomy.md) |
| `SeverityLevel` | `SeverityLevel` | `z.enum(["Critical", "High", "Medium", "Low", "Unclassified"]).brand<"SeverityLevel">()` | [analysis-pipeline.md](analysis-pipeline.md#vocabulary) |
| `TicketStatus` | `TicketStatus` | `z.enum(["Received", "Declined", "Pending", "Approved", "Dismissed", "In Progress", "Verifying", "Done"]).brand<"TicketStatus">()` | [ticket-workflow.md](ticket-workflow.md#2-ticket-lifecycle-status-visible) |
| `StaffUserId` | `string` | `z.uuid().brand<"StaffUserId">()` (`auth.users.id`) | [access-control.md](access-control.md#roles) |
| `StoragePath` | `string` | `z.string().regex(/^(complaints|proofs)\/[0-9a-f-]+\.(jpg|jpeg|png)$/i).brand<"StoragePath">()` | [data-platform.md](data-platform.md#attachments-storage) |
| `IsoTimestamp` | `string` | `z.iso.datetime({ offset: true }).brand<"IsoTimestamp">()` | [contracts.md](contracts.md) |
| `Latitude` | `number` | `z.number().finite().min(-90).max(90).brand<"Latitude">()` | [contracts.md](contracts.md) |
| `Longitude` | `number` | `z.number().finite().min(-180).max(180).brand<"Longitude">()` | [contracts.md](contracts.md) |
| `AccessToken` | `string` | `z.string().min(1).brand<"AccessToken">()` (never logged or serialized into URLs) | [access-control.md](access-control.md#authentication-and-cors) |

### Weak-Type Hole Bans

1. **No `any` or bare containers:** Never write `any`, `Record<string, unknown>` for domain bags, or unparameterized `Array`/`Map`/`Function`; use `unknown` at boundaries and decode via `decodeWithZod`.
2. **No unsafe casts (`as Type`):** Both production code and test fixtures construct domain values through Zod creation points (e.g., `TicketIdSchema.parse(...)`); `as` casts to fabricate brands in tests are forbidden.
3. **Absent vs. `null`:** Distinguish omitted patch fields (`exactOptionalPropertyTypes`) from explicit `null` (`rag_context: null`, `decline_reason: string | null`).
4. **No boolean blindness:** Replace multi-boolean flags (`isLoading, isError, isOffline`) with discriminated unions (`State` vs. `Condition`, see [frontend-ui-architecture.md](frontend-ui-architecture.md)).

## 5. Typed Routing (`@ccs/core/routing`) & Static Gates (`bun run check`)

`bun run check` executes `biome check .` followed by `bun run scripts/check.ts` (4 static architectural gates):

- **`@ccs/core/routing`:** Centralizes every URL and internal route behind branded builders:
  - `apiRoutes.ts`: `API_ROUTES` (`/api/v1/*`), `API_ENDPOINTS` (stripped for `ApiClient`), `API_ROUTE_PATTERNS`, `STORAGE_BUCKETS`, `buildApiRoute`, `buildApiUrl`.
  - `portalPaths.ts`: Branded `PortalRoutePath` and `portalPaths` builders for `apps/portal`.
  - `adminPaths.ts`: Branded `AdminRoutePath`, `isAllowedAdminPath` (`v1 MVP` 3-screen + `/login` allowlist), and `adminPaths` builders for `apps/admin`.
- **`GATE-NO-STRING-ROUTING` (`scripts/gates/gate-no-string-routing.ts`):** Rejects hardcoded internal `href="/..."`, `router.push/replace("/...")`, and `request({ path: "/..." })` literals outside `packages/core/src/routing/`.
- **`GATE-NO-MOCK-DATA` (`scripts/gates/gate-no-mock-data.ts`):** Rejects `MOCK_*`/`SEED_*`/`SAMPLE_*`/`FAKE_*`/`DUMMY_*` constants, mock camelCase identifiers (`mockTickets`, `seedUsers`, etc.), and duplicated taxonomy arrays or department/category literals outside `@ccs/core/taxonomy`.
- **Companion gates:** `GATE-ENV-SSOT` (`scripts/gates/gate-environment-ssot.ts`) and `GATE-UI-SEAM` (`scripts/gates/gate-ui-seam.ts`).
