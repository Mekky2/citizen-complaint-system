import type { TicketId } from '../types';

export const API_V1_PREFIX = '/api/v1' as const;

export type ApiV1Path = `${typeof API_V1_PREFIX}/${string}`;
export type ApiEndpointPath = `/${string}`;
export type QueryParamValue = string | number | boolean | null | undefined;

export const STORAGE_BUCKETS = {
  complaints: 'complaints',
  proofs: 'proofs',
} as const;
export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export function apiV1<const Segment extends string>(
  segment: Segment,
): `${typeof API_V1_PREFIX}/${Segment}` {
  return `${API_V1_PREFIX}/${segment}`;
}

/**
 * Strips the leading `/api/v1` prefix when passing routes into `ApiClient` whose
 * configured `NEXT_PUBLIC_API_URL` already terminates with `/api/v1`.
 */
export function stripApiV1Prefix(path: ApiV1Path): ApiEndpointPath {
  const remainder = path.slice(API_V1_PREFIX.length);
  return remainder.startsWith('/') ? `/${remainder.slice(1)}` : `/${remainder}`;
}

export function buildApiRoute(
  pattern: ApiV1Path,
  params: Readonly<Record<string, string | number>>,
): ApiV1Path;
export function buildApiRoute(
  pattern: ApiEndpointPath,
  params: Readonly<Record<string, string | number>>,
): ApiEndpointPath;
export function buildApiRoute(
  pattern: ApiEndpointPath,
  params: Readonly<Record<string, string | number>>,
): ApiV1Path | ApiEndpointPath {
  let out: string = pattern;
  for (const [key, value] of Object.entries(params)) {
    out = out.replace(`:${key}`, encodeURIComponent(String(value).trim()));
  }
  if (out.startsWith(`${API_V1_PREFIX}/`)) {
    return `${API_V1_PREFIX}/${out.slice(API_V1_PREFIX.length + 1)}`;
  }
  return `/${out.replace(/^\/+/, '')}`;
}

export function buildApiUrl(
  path: ApiEndpointPath,
  query?: Readonly<Record<string, QueryParamValue>>,
): string {
  if (!query) {
    return path;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    const text = String(value);
    if (text.length === 0) {
      continue;
    }
    params.set(key, text);
  }
  const qs = params.toString();
  return qs.length > 0 ? `${path}?${qs}` : path;
}

export const API_ROUTE_PATTERNS = {
  tracking: apiV1('tracking/:ticketId'),
  ticketById: apiV1('tickets/:id'),
  ticketMedia: apiV1('tickets/:id/media'),
  staffTicketById: apiV1('staff/tickets/:id'),
  staffTicketTriage: apiV1('staff/tickets/:id/triage'),
  staffTicketApprove: apiV1('staff/tickets/:id/approve'),
  staffTicketDismiss: apiV1('staff/tickets/:id/dismiss'),
  staffTicketAssign: apiV1('staff/tickets/:id/assign'),
  staffTicketVerifyConfirm: apiV1('staff/tickets/:id/verify/confirm'),
  staffTicketVerifyReject: apiV1('staff/tickets/:id/verify/reject'),
  staffMaintenanceComplete: apiV1('staff/maintenance/tasks/:id/complete'),
} as const;

function encodeSegment(value: string): string {
  return encodeURIComponent(value.trim());
}

/**
 * Full versioned `/api/v1/*` HTTP routes matching `apps/backend` routers.
 */
export const API_ROUTES = {
  departments: apiV1('departments'),
  complaints: apiV1('complaints'),
  tracking: (ticketId: TicketId | string): ApiV1Path =>
    apiV1(`tracking/${encodeSegment(ticketId)}`),
  authLogin: apiV1('auth/login'),
  authRegister: apiV1('auth/register'),
  authRefresh: apiV1('auth/refresh'),
  usersMe: apiV1('users/me'),
  tickets: apiV1('tickets'),
  ticketById: (id: TicketId | string): ApiV1Path => apiV1(`tickets/${encodeSegment(id)}`),
  ticketMedia: (id: TicketId | string): ApiV1Path => apiV1(`tickets/${encodeSegment(id)}/media`),
  staffMe: apiV1('staff/me'),
  staffTickets: apiV1('staff/tickets'),
  staffTicketStats: apiV1('staff/tickets/stats'),
  staffTicketById: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}`),
  staffTeams: apiV1('staff/teams'),
  staffTicketTriage: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/triage`),
  staffTicketApprove: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/approve`),
  staffTicketDismiss: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/dismiss`),
  staffTicketAssign: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/assign`),
  staffTicketVerifyConfirm: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/verify/confirm`),
  staffTicketVerifyReject: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/tickets/${encodeSegment(id)}/verify/reject`),
  staffMaintenanceTasks: apiV1('staff/maintenance/tasks'),
  staffMaintenanceComplete: (id: TicketId | string): ApiV1Path =>
    apiV1(`staff/maintenance/tasks/${encodeSegment(id)}/complete`),
} as const;

/**
 * Relative resource paths (without `/api/v1`) for `ApiClient.request({ path })` when
 * `NEXT_PUBLIC_API_URL` already includes `/api/v1` (prevents `/api/v1/api/v1` double-prefixing).
 */
export const API_ENDPOINTS = {
  departments: stripApiV1Prefix(API_ROUTES.departments),
  complaints: stripApiV1Prefix(API_ROUTES.complaints),
  tracking: (ticketId: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.tracking(ticketId)),
  authLogin: stripApiV1Prefix(API_ROUTES.authLogin),
  authRegister: stripApiV1Prefix(API_ROUTES.authRegister),
  authRefresh: stripApiV1Prefix(API_ROUTES.authRefresh),
  usersMe: stripApiV1Prefix(API_ROUTES.usersMe),
  tickets: stripApiV1Prefix(API_ROUTES.tickets),
  ticketById: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.ticketById(id)),
  ticketMedia: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.ticketMedia(id)),
  staffMe: stripApiV1Prefix(API_ROUTES.staffMe),
  staffTickets: stripApiV1Prefix(API_ROUTES.staffTickets),
  staffTicketStats: stripApiV1Prefix(API_ROUTES.staffTicketStats),
  staffTicketById: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketById(id)),
  staffTeams: stripApiV1Prefix(API_ROUTES.staffTeams),
  staffTicketTriage: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketTriage(id)),
  staffTicketApprove: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketApprove(id)),
  staffTicketDismiss: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketDismiss(id)),
  staffTicketAssign: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketAssign(id)),
  staffTicketVerifyConfirm: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketVerifyConfirm(id)),
  staffTicketVerifyReject: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffTicketVerifyReject(id)),
  staffMaintenanceTasks: stripApiV1Prefix(API_ROUTES.staffMaintenanceTasks),
  staffMaintenanceComplete: (id: TicketId | string): ApiEndpointPath =>
    stripApiV1Prefix(API_ROUTES.staffMaintenanceComplete(id)),
} as const;
