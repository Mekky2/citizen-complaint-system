import type { ReactNode } from 'react';

export function deriveInitials(name: ReactNode, explicit?: string): string {
  if (explicit !== undefined && explicit.trim().length > 0) {
    return explicit.trim().slice(0, 2).toUpperCase();
  }
  if (typeof name !== 'string') {
    return 'OP';
  }
  const tokens = name
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0);
  if (tokens.length === 0) {
    return 'OP';
  }
  const first = tokens[0]?.[0] ?? '';
  const second = tokens.length > 1 ? (tokens[tokens.length - 1]?.[0] ?? '') : '';
  const combined = `${first}${second}`.toUpperCase();
  return combined.length > 0 ? combined : 'OP';
}
