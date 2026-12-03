import type { TicketId } from '../types';

declare const portalRoutePathBrand: unique symbol;

/**
 * Branded navigation target for `apps/portal` enforcing No-String Navigation:
 * portal pages/components obtain navigation paths through `portalPaths` rather than
 * scattered string literals.
 */
export type PortalRoutePath = string & { readonly [portalRoutePathBrand]: true };

export function toPortalRoutePath(path: string): PortalRoutePath {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error(`Invalid relative portal route path: "${path}"`);
  }
  return path as PortalRoutePath;
}

export const PORTAL_ROUTE_PATTERNS = {
  landing: '/',
  home: '/home',
  submit: '/submit',
  track: '/track',
  tickets: '/tickets',
  ticketDetail: '/tickets/:id',
  login: '/login',
  register: '/register',
  profile: '/profile',
} as const;

function sanitizeRelativeRedirect(redirect: string | undefined): string | undefined {
  const clean = redirect?.trim();
  if (!clean?.startsWith('/') || clean.startsWith('//')) {
    return undefined;
  }
  return clean;
}

export const portalPaths = {
  landing(): PortalRoutePath {
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.landing);
  },
  home(): PortalRoutePath {
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.home);
  },
  submit(): PortalRoutePath {
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.submit);
  },
  track(ticketId?: TicketId | string): PortalRoutePath {
    const clean = ticketId?.trim();
    if (clean && clean.length > 0) {
      return toPortalRoutePath(`${PORTAL_ROUTE_PATTERNS.track}?id=${encodeURIComponent(clean)}`);
    }
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.track);
  },
  tickets(): PortalRoutePath {
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.tickets);
  },
  ticketDetail(id: TicketId | string): PortalRoutePath {
    return toPortalRoutePath(`/tickets/${encodeURIComponent(id.trim())}`);
  },
  login(redirect?: string): PortalRoutePath {
    const safeRedirect = sanitizeRelativeRedirect(redirect);
    if (safeRedirect) {
      return toPortalRoutePath(
        `${PORTAL_ROUTE_PATTERNS.login}?redirect=${encodeURIComponent(safeRedirect)}`,
      );
    }
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.login);
  },
  register(redirect?: string): PortalRoutePath {
    const safeRedirect = sanitizeRelativeRedirect(redirect);
    if (safeRedirect) {
      return toPortalRoutePath(
        `${PORTAL_ROUTE_PATTERNS.register}?redirect=${encodeURIComponent(safeRedirect)}`,
      );
    }
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.register);
  },
  profile(): PortalRoutePath {
    return toPortalRoutePath(PORTAL_ROUTE_PATTERNS.profile);
  },
} as const;
