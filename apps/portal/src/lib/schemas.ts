import {
  AccessTokenSchema,
  DepartmentOptionSchema,
  EgyptianPhoneSchema,
  NationalIdSchema,
  TicketSummarySchema,
} from '@ccs/core/schemas';
import { z } from 'zod';

export const CitizenAuthTokenSchema = z.object({
  access_token: AccessTokenSchema,
  refresh_token: z.string().min(1).optional(),
  token_type: z.string().min(1).optional(),
});
export type CitizenAuthToken = z.infer<typeof CitizenAuthTokenSchema>;

export const CitizenProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  phone: EgyptianPhoneSchema.optional(),
  email: z.email().nullable().optional(),
  national_id: NationalIdSchema.nullable().optional(),
  role: z.string().optional(),
});
export type CitizenProfile = z.infer<typeof CitizenProfileSchema>;

export const CitizenSessionSchema = z.object({
  accessToken: AccessTokenSchema,
  refreshToken: z.string().min(1).optional(),
  profile: CitizenProfileSchema.optional(),
});
export type CitizenSession = z.infer<typeof CitizenSessionSchema>;

export const DepartmentListSchema = z.array(DepartmentOptionSchema);
export const CitizenTicketListSchema = z.array(TicketSummarySchema);
