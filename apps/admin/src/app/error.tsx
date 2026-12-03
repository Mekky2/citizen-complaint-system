'use client';

import { AdminErrorRendition } from '../shared/AdminFallbackRendition';

export default function AdminErrorPage({
  error,
  reset,
}: {
  readonly error: Error & { readonly digest?: string | undefined };
  readonly reset: () => void;
}) {
  return <AdminErrorRendition error={error} reset={reset} />;
}
