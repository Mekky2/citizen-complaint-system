import { z } from 'zod';

/**
 * Nominal brand helper aligned with Zod v4 `$brand` so schema-parsed outputs
 * and statically typed domain primitives share the exact same TypeScript type.
 */
export type Branded<Base, Tag extends string> = Base & z.core.$brand<Tag>;

/**
 * Closed set of seeded municipal department keys (`docs/tech/taxonomy.md`).
 */
export const DEPARTMENT_KEYS = ['water', 'electricity', 'roads', 'garbage'] as const;
export type DepartmentKey = (typeof DEPARTMENT_KEYS)[number];

/**
 * Closed set of 16 locked problem category keys across the 4 departments
 * (`docs/tech/taxonomy.md`).
 */
export const CATEGORY_KEYS = [
  'pipe_leak',
  'sewage_overflow',
  'water_outage',
  'water_contamination',
  'dead_streetlight',
  'exposed_wiring',
  'power_outage',
  'damaged_pole',
  'pothole',
  'road_subsidence',
  'blocked_drain',
  'damaged_sidewalk',
  'uncollected_trash',
  'overflowing_bin',
  'construction_debris',
  'illegal_dumping',
] as const;
export type CategoryKey = (typeof CATEGORY_KEYS)[number];

/**
 * Severity levels assigned by the AI pipeline (`docs/tech/analysis-pipeline.md`).
 */
export const AI_SEVERITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'] as const;
export type AiSeverityLevel = (typeof AI_SEVERITY_LEVELS)[number];

/**
 * Full ticket severity vocabulary including `Unclassified` fallback
 * (`docs/tech/analysis-pipeline.md`).
 */
export const SEVERITY_LEVELS = ['Critical', 'High', 'Medium', 'Low', 'Unclassified'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

/**
 * Visible ticket lifecycle states (`docs/tech/ticket-workflow.md`).
 */
export const TICKET_STATUSES = [
  'Received',
  'Declined',
  'Pending',
  'Approved',
  'Dismissed',
  'In Progress',
  'Verifying',
  'Done',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/**
 * Lifecycle states visible in the reviewer queue (excludes `Received` and `Declined`).
 */
export const VISIBLE_QUEUE_STATUSES = [
  'Pending',
  'Approved',
  'Dismissed',
  'In Progress',
  'Verifying',
  'Done',
] as const;
export type VisibleQueueStatus = (typeof VISIBLE_QUEUE_STATUSES)[number];

/**
 * Internal job processing states (`docs/tech/ticket-workflow.md`).
 */
export const PROCESSING_STATUSES = ['Queued', 'Processing', 'Completed', 'Failed'] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

/**
 * Pipeline failure codes (`docs/tech/contracts.md`).
 */
export const FAILURE_REASONS = [
  'CALL_LIMIT_EXCEEDED',
  'STEP_TIMEOUT',
  'TICKET_TIMEOUT',
  'PROVIDER_UNAVAILABLE',
  'INVALID_MODEL_OUTPUT',
  'LEASE_EXPIRED',
] as const;
export type FailureReason = (typeof FAILURE_REASONS)[number];

/**
 * Closed set of operational lifecycle states for async views and resource workflows (`/states`).
 */
export const OPERATIONAL_STATES = [
  'idle',
  'bootstrapping',
  'pending',
  'working',
  'disabled',
  'success',
  'failure',
] as const;
export type OperationalState = (typeof OPERATIONAL_STATES)[number];

/**
 * Closed set of interactive control / action states.
 */
export const INTERACTIVE_STATUSES = [
  'idle',
  'pending',
  'working',
  'disabled',
  'success',
  'failure',
] as const;
export type InteractiveStatus = (typeof INTERACTIVE_STATUSES)[number];

/**
 * Closed set of database / Auth seed modes (`CCS_SEED_MODE`).
 */
export const SEED_MODES = ['fresh', 'minimal', 'demo'] as const;
export type SeedMode = (typeof SEED_MODES)[number];

/**
 * Active staff roles (`docs/tech/access-control.md` + admin/super_admin policy tiers).
 */
export const STAFF_ROLES = ['reviewer', 'maintenance', 'super_admin', 'admin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/**
 * Storage attachment kind (`docs/tech/data-platform.md`).
 */
export const ATTACHMENT_KINDS = ['citizen', 'proof'] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

/**
 * Allowed attachment MIME types (`docs/tech/data-platform.md`).
 */
export const ATTACHMENT_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
export type AttachmentMimeType = (typeof ATTACHMENT_MIME_TYPES)[number];

/**
 * Supported UI locales (`docs/tech/localization.md`).
 */
export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

/**
 * Document text directions (`docs/tech/localization.md`).
 */
export const TEXT_DIRECTIONS = ['rtl', 'ltr'] as const;
export type TextDirection = (typeof TEXT_DIRECTIONS)[number];

/**
 * 8-character unambiguous ticket identifier (`docs/tech/access-control.md`).
 * Excludes `0`, `O`, `1`, `I`, and `L`. Example: `K7M2QX4T`.
 */
export type TicketId = Branded<string, 'TicketId'>;

/**
 * Unambiguous 8-character Ticket ID pattern (uppercase, excluding 0/O/1/I/L).
 */
export const TICKET_ID_REGEX = /^[2-9A-HJ-KM-NP-Z]{8}$/;

/**
 * 14-digit Egyptian National ID (`docs/tech/access-control.md`).
 * Example: `29812345678901`.
 */
export type NationalId = Branded<string, 'NationalId'>;

/**
 * Supabase Auth / `user_profile` staff UUID (`docs/tech/access-control.md`).
 */
export type StaffUserId = Branded<string, 'StaffUserId'>;

/**
 * Seeded maintenance team UUID (`docs/tech/data-platform.md`).
 */
export type TeamId = Branded<string, 'TeamId'>;

/**
 * Seeded department identifier (`docs/tech/data-platform.md`).
 */
export type DepartmentId = Branded<string, 'DepartmentId'>;

/**
 * Supabase Storage object key (`complaints/<uuid>.jpg` or `proofs/<uuid>.jpg`).
 */
export type StoragePath = Branded<string, 'StoragePath'>;

/**
 * ISO-8601 timestamp string.
 */
export type IsoTimestamp = Branded<string, 'IsoTimestamp'>;

/**
 * WGS-84 latitude in degrees (`-90` to `90`).
 */
export type Latitude = Branded<number, 'Latitude'>;

/**
 * WGS-84 longitude in degrees (`-180` to `180`).
 */
export type Longitude = Branded<number, 'Longitude'>;

/**
 * Non-empty Supabase Auth JWT access token (`Authorization: Bearer <token>`).
 */
export type AccessToken = Branded<string, 'AccessToken'>;

/**
 * Egyptian mobile phone number (`01[0125]xxxxxxxx` or `+201[0125]xxxxxxxx`).
 */
export type EgyptianPhone = Branded<string, 'EgyptianPhone'>;

/**
 * Trimmed non-empty string primitive.
 */
export type NonEmptyString = Branded<string, 'NonEmptyString'>;

/**
 * Machine-readable error code identifier (e.g. `'RATE_LIMIT_EXCEEDED'`).
 */
export type ErrorCode = Branded<string, 'ErrorCode'>;

const ErrorCodeBrandSchema = z
  .string()
  .trim()
  .min(1, 'ErrorCode must be a non-empty string')
  .brand<'ErrorCode'>();

/**
 * Creation point for branded `ErrorCode` values.
 */
export function toErrorCode(raw: string): ErrorCode {
  return ErrorCodeBrandSchema.parse(raw);
}

/**
 * Exhaustiveness guard for closed discriminated unions and literal sets.
 */
export function assertNever(value: never, message?: string): never {
  throw new Error(message ?? `Unexpected value: ${String(value)}`);
}

export function isDepartmentKey(value: string): value is DepartmentKey {
  return (DEPARTMENT_KEYS as readonly string[]).includes(value);
}

export function isCategoryKey(value: string): value is CategoryKey {
  return (CATEGORY_KEYS as readonly string[]).includes(value);
}

export function isSeverityLevel(value: string): value is SeverityLevel {
  return (SEVERITY_LEVELS as readonly string[]).includes(value);
}

export function isTicketStatus(value: string): value is TicketStatus {
  return (TICKET_STATUSES as readonly string[]).includes(value);
}

export function isStaffRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function isOperationalState(value: string): value is OperationalState {
  return (OPERATIONAL_STATES as readonly string[]).includes(value);
}

export function isInteractiveStatus(value: string): value is InteractiveStatus {
  return (INTERACTIVE_STATUSES as readonly string[]).includes(value);
}

export function isSeedMode(value: string): value is SeedMode {
  return (SEED_MODES as readonly string[]).includes(value);
}
