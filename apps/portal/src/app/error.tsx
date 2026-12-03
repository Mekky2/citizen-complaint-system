'use client';

import { RouteErrorView } from '../features/system/RouteErrorView';

export interface PortalErrorPageProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

export default function PortalErrorPage({ error, reset }: PortalErrorPageProps) {
  return <RouteErrorView error={error} reset={reset} />;
}
