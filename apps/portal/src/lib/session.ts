import { getDirectionForLocale } from '@ccs/core/i18n';
import { isLocale, type Locale } from '@ccs/core/types';
import { useSyncExternalStore } from 'react';
import { type CitizenProfile, type CitizenSession, CitizenSessionSchema } from './schemas';

const SESSION_STORAGE_KEY = 'ccs.portal.session';
const LOCALE_STORAGE_KEY = 'ccs.portal.locale';

export type CitizenSessionCondition =
  | { readonly status: 'authenticated'; readonly session: CitizenSession }
  | { readonly status: 'anonymous' };

const ANONYMOUS_CONDITION: CitizenSessionCondition = { status: 'anonymous' };

let cachedRawSession: string | null | undefined;
let cachedCondition: CitizenSessionCondition = ANONYMOUS_CONDITION;

const sessionListeners = new Set<() => void>();

function notifySessionListeners(): void {
  for (const listener of sessionListeners) {
    listener();
  }
}

function parseStoredSession(raw: string | null): CitizenSessionCondition {
  if (!raw) {
    return ANONYMOUS_CONDITION;
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const validated = CitizenSessionSchema.safeParse(parsedJson);
    if (validated.success) {
      return { status: 'authenticated', session: validated.data };
    }
  } catch {
    // Corrupted browser storage falls back to anonymous safely.
  }
  return ANONYMOUS_CONDITION;
}

function getSessionSnapshot(): CitizenSessionCondition {
  if (typeof window === 'undefined') {
    return ANONYMOUS_CONDITION;
  }
  const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (raw !== cachedRawSession) {
    cachedRawSession = raw;
    cachedCondition = parseStoredSession(raw);
  }
  return cachedCondition;
}

function getSessionServerSnapshot(): CitizenSessionCondition {
  return ANONYMOUS_CONDITION;
}

function subscribeSession(onStoreChange: () => void): () => void {
  sessionListeners.add(onStoreChange);
  if (typeof window === 'undefined') {
    return () => {
      sessionListeners.delete(onStoreChange);
    };
  }
  const onStorage = (event: StorageEvent): void => {
    if (event.key === SESSION_STORAGE_KEY) {
      cachedRawSession = undefined;
      onStoreChange();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    sessionListeners.delete(onStoreChange);
    window.removeEventListener('storage', onStorage);
  };
}

/**
 * External read-only Condition exposing the citizen browser session.
 * Consumers read this Condition; only explicit auth actions mutate storage.
 */
export function useCitizenSessionCondition(): CitizenSessionCondition {
  return useSyncExternalStore(subscribeSession, getSessionSnapshot, getSessionServerSnapshot);
}

export function saveCitizenSession(session: CitizenSession): void {
  if (typeof window === 'undefined') {
    return;
  }
  const serialized = JSON.stringify(session);
  window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
  cachedRawSession = serialized;
  cachedCondition = { status: 'authenticated', session };
  notifySessionListeners();
}

export function updateCitizenSessionProfile(profile: CitizenProfile): void {
  const current = getSessionSnapshot();
  if (current.status !== 'authenticated') {
    return;
  }
  saveCitizenSession({
    ...current.session,
    profile,
  });
}

export function clearCitizenSession(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  cachedRawSession = null;
  cachedCondition = ANONYMOUS_CONDITION;
  notifySessionListeners();
}

export function applyDocumentLocale(locale: Locale): void {
  if (typeof document === 'undefined') {
    return;
  }
  const direction = getDirectionForLocale(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = direction;
}

export function setPortalLocale(locale: Locale): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  }
  applyDocumentLocale(locale);
}

export function togglePortalLocale(currentLocale: Locale): Locale {
  const nextLocale: Locale = currentLocale === 'ar' ? 'en' : 'ar';
  setPortalLocale(nextLocale);
  return nextLocale;
}

export function syncSavedLocaleOnMount(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && isLocale(stored)) {
    applyDocumentLocale(stored);
  }
}
