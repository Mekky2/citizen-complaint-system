import type { TicketId } from '../types';

declare const adminRoutePathBrand: unique symbol;

/**
 * Branded navigation target for `apps/admin` enforcing No-String Navigation and
 * strict v1 MVP 3-screen + login scope boundaries.
 */
export type AdminRoutePath = string & { readonly [adminRoutePathBrand]: true };

export function toAdminRoutePath(path: string): AdminRoutePath {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`Invalid relative admin route path: "${path}"`);
  }
  return path as AdminRoutePath;
}

export const ADMIN_ROUTE_PATTERNS = {
  queue: '/',
  tickets: '/tickets',
  ticketDetail: '/tickets/:id',
  maintenance: '/maintenance',
  login: '/login',
} as const;

export const ALLOWED_ADMIN_PATHS: ReadonlySet<string> = new Set([
  ADMIN_ROUTE_PATTERNS.queue,
  ADMIN_ROUTE_PATTERNS.tickets,
  ADMIN_ROUTE_PATTERNS.maintenance,
  ADMIN_ROUTE_PATTERNS.login,
]);

const ADMIN_TICKET_DETAIL_PATH_REGEX = /^\/tickets\/([^/?#]+)$/;

/**
 * Validates that a candidate path belongs strictly to the active v1 MVP `apps/admin`
 * route surface (preventing open redirects and deferred `v1.1` route navigation).
 */
export function isAllowedAdminPath(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return false;
  }
  const pathname = trimmed.split(/[?#]/)[0] ?? '';
  if (ALLOWED_ADMIN_PATHS.has(pathname)) {
    return true;
  }
  const ticketMatch = ADMIN_TICKET_DETAIL_PATH_REGEX.exec(pathname);
  if (ticketMatch === null) {
    return false;
  }
  const segment = ticketMatch[1];
  return segment !== undefined && segment !== '.' && segment !== '..';
}

export const adminPaths = {
  queue(): AdminRoutePath {
    return toAdminRoutePath(ADMIN_ROUTE_PATTERNS.queue);
  },
  tickets(): AdminRoutePath {
    return toAdminRoutePath(ADMIN_ROUTE_PATTERNS.tickets);
  },
  ticketDetail(id: TicketId | string): AdminRoutePath {
    return toAdminRoutePath(`/tickets/${encodeURIComponent(id.trim())}`);
  },
  maintenance(): AdminRoutePath {
    return toAdminRoutePath(ADMIN_ROUTE_PATTERNS.maintenance);
  },
  login(redirect?: string): AdminRoutePath {
    const clean = redirect?.trim();
    if (clean && isAllowedAdminPath(clean)) {
      return toAdminRoutePath(
        `${ADMIN_ROUTE_PATTERNS.login}?redirect=${encodeURIComponent(clean)}`,
      );
    }
    return toAdminRoutePath(ADMIN_ROUTE_PATTERNS.login);
  },
} as const;
