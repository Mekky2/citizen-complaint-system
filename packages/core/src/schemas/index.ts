import { z } from 'zod';
import { isValidNationalIdStructural, stripBidiControls } from '../i18n';
import {
  AI_SEVERITY_LEVELS,
  ATTACHMENT_KINDS,
  ATTACHMENT_MIME_TYPES,
  CATEGORY_KEYS,
  DEPARTMENT_KEYS,
  FAILURE_REASONS,
  PROCESSING_STATUSES,
  SEVERITY_LEVELS,
  STAFF_ROLES,
  TICKET_ID_REGEX,
  TICKET_STATUSES,
} from '../types';

// ---------------------------------------------------------------------------
// Primitive branded schemas (creation points)
// ---------------------------------------------------------------------------

export const TicketIdSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(TICKET_ID_REGEX, 'Ticket ID must be 8 characters (no 0/O or 1/I/L)')
  .brand<'TicketId'>();

export const NationalIdSchema = z
  .string()
  .transform((raw) => raw.replace(/\s+/g, ''))
  .refine((normalized) => isValidNationalIdStructural(normalized, 0), {
    message: 'National ID must be a valid 14-digit Egyptian National ID',
  })
  .brand<'NationalId'>();

export const DepartmentKeySchema = z.enum(DEPARTMENT_KEYS);
export const CategoryKeySchema = z.enum(CATEGORY_KEYS);
export const AiSeverityLevelSchema = z.enum(AI_SEVERITY_LEVELS);
export const SeverityLevelSchema = z.enum(SEVERITY_LEVELS);
export const TicketStatusSchema = z.enum(TICKET_STATUSES);
export const ProcessingStatusSchema = z.enum(PROCESSING_STATUSES);
export const FailureReasonSchema = z.enum(FAILURE_REASONS);
export const StaffRoleSchema = z.enum(STAFF_ROLES);
export const AttachmentKindSchema = z.enum(ATTACHMENT_KINDS);
export const AttachmentMimeTypeSchema = z.enum(ATTACHMENT_MIME_TYPES);

export const StaffUserIdSchema = z.uuid().brand<'StaffUserId'>();
export const TeamIdSchema = z.uuid().brand<'TeamId'>();
export const DepartmentIdSchema = z.string().trim().min(1).brand<'DepartmentId'>();

export const StoragePathSchema = z
  .string()
  .trim()
  .min(1)
  .refine((key) => !key.includes('..') && !key.startsWith('/'), {
    message: 'Invalid storage object key',
  })
  .brand<'StoragePath'>();

export const IsoTimestampSchema = z
  .union([z.iso.datetime({ offset: true }), z.iso.datetime({ local: true })])
  .brand<'IsoTimestamp'>();

export const LatitudeSchema = z.number().finite().min(-90).max(90).brand<'Latitude'>();
export const LongitudeSchema = z.number().finite().min(-180).max(180).brand<'Longitude'>();
export const AccessTokenSchema = z.string().trim().min(1).brand<'AccessToken'>();

export const EgyptianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+20|0)?1[0125]\d{8}$/, 'Must be a valid Egyptian mobile number')
  .brand<'EgyptianPhone'>();

export const NonEmptyStringSchema = z.string().trim().min(1).brand<'NonEmptyString'>();

const CleanText = (minLength: number, maxLength: number) =>
  z
    .string()
    .transform((value) => stripBidiControls(value).trim())
    .pipe(z.string().min(minLength).max(maxLength));

// ---------------------------------------------------------------------------
// Public runtime environment schema (`docs/tech/deployment.md`)
// ---------------------------------------------------------------------------

export const PublicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .min(1)
    .refine((value) => value.startsWith('sb_publishable_'), {
      message:
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must use a sb_publishable_ key (legacy anon keys are forbidden)',
    }),
});
export type PublicEnv = z.infer<typeof PublicEnvSchema>;

// ---------------------------------------------------------------------------
// Citizen complaints & tracking (`docs/tech/contracts.md`)
// ---------------------------------------------------------------------------

export const AttachmentInputSchema = z.object({
  object_key: StoragePathSchema,
  mime_type: AttachmentMimeTypeSchema,
  bytes: z
    .number()
    .int()
    .positive()
    .max(5 * 1024 * 1024),
});
export type AttachmentInput = z.infer<typeof AttachmentInputSchema>;

export const ComplaintLocationSchema = z.object({
  lat: LatitudeSchema,
  lon: LongitudeSchema,
  address_text: CleanText(0, 500).optional(),
  /** Egyptian governorate code from `EGYPTIAN_GOVERNORATES` (e.g. `01` Cairo, `88` Outside Egypt). */
  governorate: CleanText(1, 120).optional(),
});
export type ComplaintLocation = z.infer<typeof ComplaintLocationSchema>;

export const ComplaintCitizenSchema = z.object({
  name: CleanText(2, 120),
  national_id: NationalIdSchema,
});
export type ComplaintCitizen = z.infer<typeof ComplaintCitizenSchema>;

export const CreateComplaintSchema = z.object({
  authority: DepartmentKeySchema,
  description: CleanText(10, 4000),
  location: ComplaintLocationSchema,
  citizen: ComplaintCitizenSchema,
  attachments: z.array(AttachmentInputSchema).max(5).default([]),
});
export type CreateComplaintInput = z.input<typeof CreateComplaintSchema>;
export type CreateComplaintPayload = z.infer<typeof CreateComplaintSchema>;

export const ComplaintResponseSchema = z.object({
  ticket_id: TicketIdSchema,
});
export type ComplaintResponse = z.infer<typeof ComplaintResponseSchema>;

export const ConsistencyRejectionSchema = z.object({
  reason: z.string().min(1),
});
export type ConsistencyRejection = z.infer<typeof ConsistencyRejectionSchema>;

export const TrackingResponseSchema = z.object({
  ticket_id: TicketIdSchema,
  status: TicketStatusSchema,
  category: CategoryKeySchema.nullable().optional(),
  department: DepartmentKeySchema.optional(),
  created_at: IsoTimestampSchema,
  updated_at: IsoTimestampSchema,
  decline_reason: z.string().nullable().optional(),
});
export type TrackingResponse = z.infer<typeof TrackingResponseSchema>;

export const CategoryOptionSchema = z.object({
  id: DepartmentIdSchema,
  key: CategoryKeySchema,
  name_en: z.string().min(1),
  name_ar: z.string().min(1),
  label_en: z.string().min(1),
  label_ar: z.string().min(1),
});
export type CategoryOption = z.infer<typeof CategoryOptionSchema>;

export const DepartmentOptionSchema = z.object({
  id: DepartmentIdSchema,
  key: DepartmentKeySchema,
  name_en: z.string().min(1),
  name_ar: z.string().min(1),
  label_en: z.string().min(1),
  label_ar: z.string().min(1),
  categories: z.array(CategoryOptionSchema).default([]),
});
export type DepartmentOption = z.infer<typeof DepartmentOptionSchema>;

// ---------------------------------------------------------------------------
// Authentication & staff profile (`docs/tech/access-control.md`)
// ---------------------------------------------------------------------------

export const CitizenRegisterSchema = z.object({
  name: CleanText(3, 120),
  phone: EgyptianPhoneSchema,
  national_id: NationalIdSchema.optional(),
  email: z.email().optional(),
  password: z.string().min(8),
});
export type CitizenRegisterInput = z.input<typeof CitizenRegisterSchema>;
export type CitizenRegisterPayload = z.infer<typeof CitizenRegisterSchema>;

export const CitizenLoginSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1),
});
export type CitizenLoginInput = z.input<typeof CitizenLoginSchema>;
export type CitizenLoginPayload = z.infer<typeof CitizenLoginSchema>;

export const StaffLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});
export type StaffLoginInput = z.input<typeof StaffLoginSchema>;
export type StaffLoginPayload = z.infer<typeof StaffLoginSchema>;

export const UserProfileSchema = z.object({
  id: StaffUserIdSchema,
  email: z.email().optional(),
  full_name: z.string().min(1).optional(),
  role: StaffRoleSchema,
  department_id: DepartmentIdSchema,
  department_key: DepartmentKeySchema.optional(),
  team_id: TeamIdSchema.nullable().optional(),
  is_active: z.boolean(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

// ---------------------------------------------------------------------------
// Staff dashboard & maintenance contracts (`docs/plan.md` Phases 5–7)
// ---------------------------------------------------------------------------

export const AttachmentRecordSchema = z.object({
  id: z.uuid().optional(),
  object_key: StoragePathSchema,
  mime_type: AttachmentMimeTypeSchema,
  bytes: z.number().int().nonnegative(),
  kind: AttachmentKindSchema,
  uploaded_by: StaffUserIdSchema.nullable().optional(),
  created_at: IsoTimestampSchema.optional(),
});
export type AttachmentRecord = z.infer<typeof AttachmentRecordSchema>;

export const AuditLogEntrySchema = z.object({
  id: z.uuid().optional(),
  actor_id: z.string().min(1),
  ticket_id: TicketIdSchema,
  from_status: TicketStatusSchema.nullable(),
  to_status: TicketStatusSchema,
  note: z.string().nullable().optional(),
  created_at: IsoTimestampSchema,
});
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;

export const TicketSummarySchema = z.object({
  ticket_id: TicketIdSchema,
  department: DepartmentKeySchema.nullable(),
  category: CategoryKeySchema.nullable(),
  severity: SeverityLevelSchema,
  status: TicketStatusSchema,
  needs_manual_review: z.boolean(),
  address_text: z.string().nullable().optional(),
  created_at: IsoTimestampSchema,
  updated_at: IsoTimestampSchema,
});
export type TicketSummary = z.infer<typeof TicketSummarySchema>;

export const TicketDetailSchema = TicketSummarySchema.extend({
  description: z.string(),
  location: ComplaintLocationSchema,
  citizen_name: z.string(),
  citizen_national_id: NationalIdSchema,
  recommendations: z.array(z.string()),
  rag_context: z.null().optional(),
  assigned_team_id: TeamIdSchema.nullable().optional(),
  assigned_team_name: z.string().nullable().optional(),
  completion_report: z.string().nullable().optional(),
  rejection_note: z.string().nullable().optional(),
  decline_reason: z.string().nullable().optional(),
  attachments: z.array(AttachmentRecordSchema),
  audit_log: z.array(AuditLogEntrySchema),
});
export type TicketDetail = z.infer<typeof TicketDetailSchema>;

export const MaintenanceTeamSchema = z.object({
  id: TeamIdSchema,
  name: z.string().min(1),
  department_id: DepartmentIdSchema,
});
export type MaintenanceTeam = z.infer<typeof MaintenanceTeamSchema>;

export const MaintenanceTaskSchema = z.object({
  ticket_id: TicketIdSchema,
  status: TicketStatusSchema,
  category: CategoryKeySchema.nullable(),
  severity: SeverityLevelSchema,
  description: z.string(),
  location: ComplaintLocationSchema,
  team_id: TeamIdSchema,
  rejection_note: z.string().nullable().optional(),
  completion_report: z.string().nullable().optional(),
  attachments: z.array(AttachmentRecordSchema),
  assigned_at: IsoTimestampSchema.optional(),
  updated_at: IsoTimestampSchema,
});
export type MaintenanceTask = z.infer<typeof MaintenanceTaskSchema>;

export const QueueStatsSchema = z.object({
  total: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  in_progress: z.number().int().nonnegative(),
  verifying: z.number().int().nonnegative(),
  critical: z.number().int().nonnegative().optional(),
  needs_manual_review: z.number().int().nonnegative().optional(),
});
export type QueueStats = z.infer<typeof QueueStatsSchema>;

export const OverrideTriageSchema = z.object({
  category: CategoryKeySchema,
  severity: SeverityLevelSchema,
  note: CleanText(0, 500).optional(),
});
export type OverrideTriagePayload = z.infer<typeof OverrideTriageSchema>;

export const AssignTeamSchema = z.object({
  team_id: TeamIdSchema,
});
export type AssignTeamPayload = z.infer<typeof AssignTeamSchema>;

export const RejectProofSchema = z.object({
  note: CleanText(3, 500),
});
export type RejectProofPayload = z.infer<typeof RejectProofSchema>;

export const CompleteTaskSchema = z
  .object({
    completion_report: CleanText(0, 2000).optional(),
    attachments: z.array(AttachmentInputSchema).max(5).default([]),
  })
  .refine(
    (value) =>
      (value.completion_report !== undefined && value.completion_report.length > 0) ||
      value.attachments.length > 0,
    {
      message: 'At least one proof item (photo or completion report) is required',
    },
  );
export type CompleteTaskInput = z.input<typeof CompleteTaskSchema>;
export type CompleteTaskPayload = z.infer<typeof CompleteTaskSchema>;

export const ErrorBodySchema = z.object({
  code: z.string().min(1),
  field: z.string().nullable().optional(),
  violation: z.string().min(1),
  message: z.string().min(1),
  fix: z.string().nullable().optional(),
  retryable: z.boolean(),
  details: z.record(z.string(), z.unknown()).optional(),
  debug_traceback: z.string().nullable().optional(),
});
export type ErrorBodyContract = z.infer<typeof ErrorBodySchema>;

export const ErrorEnvelopeSchema = z.object({
  error: ErrorBodySchema,
});
export type ErrorEnvelopeContract = z.infer<typeof ErrorEnvelopeSchema>;
