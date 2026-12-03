import type { CcsEnvMode } from './modes';

export const ENV_SURFACES = ['portal', 'admin', 'core', 'backend', 'agents'] as const;
export type EnvSurface = (typeof ENV_SURFACES)[number];

export const ENV_EXPOSURES = ['public-client', 'server-only', 'server-secret'] as const;
export type EnvExposure = (typeof ENV_EXPOSURES)[number];

export const ENV_VAR_NAMES = [
  'CCS_ENV',
  'CCS_APP_NAME',
  'CCS_ORG_NAME',
  'CCS_SUPPORT_EMAIL',
  'CCS_SEED_MODE',
  'NEXT_PUBLIC_CCS_ENV',
  'NEXT_PUBLIC_CCS_APP_NAME',
  'NEXT_PUBLIC_CCS_ORG_NAME',
  'NEXT_PUBLIC_CCS_SUPPORT_EMAIL',
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SECRET_KEY',
  'DATABASE_URL',
] as const;
export type EnvVarName = (typeof ENV_VAR_NAMES)[number];

export interface EnvVarSpec {
  readonly name: EnvVarName;
  readonly ownerSurfaces: readonly EnvSurface[];
  readonly exposure: EnvExposure;
  readonly requiredInModes: readonly CcsEnvMode[];
  readonly acceptedFormats: readonly string[];
  readonly rejectedFormats: readonly string[];
  readonly description: string;
}

/**
 * Single Source of Truth (SSOT) registry for environment variables across the monorepo
 * (`docs/tech/deployment.md`, `AGENTS.md` §3.3).
 */
export const ENV_REGISTRY = {
  CCS_ENV: {
    name: 'CCS_ENV',
    ownerSurfaces: ['core', 'backend', 'agents'],
    exposure: 'server-only',
    requiredInModes: ['staging', 'production'],
    acceptedFormats: ['dev', 'test', 'staging', 'production'],
    rejectedFormats: ['unrecognized mode strings', 'empty string in staging/production'],
    description: 'Canonical server runtime mode governing capability flags and strict validation.',
  },
  CCS_APP_NAME: {
    name: 'CCS_APP_NAME',
    ownerSurfaces: ['core', 'backend'],
    exposure: 'server-only',
    requiredInModes: [],
    acceptedFormats: ['Non-empty display application name (defaults to Citizen Complaint System)'],
    rejectedFormats: ['whitespace-only string'],
    description: 'Server-side canonical application name.',
  },
  CCS_ORG_NAME: {
    name: 'CCS_ORG_NAME',
    ownerSurfaces: ['core', 'backend'],
    exposure: 'server-only',
    requiredInModes: [],
    acceptedFormats: ['Non-empty municipal operator name (defaults to EG Civic Operations)'],
    rejectedFormats: ['whitespace-only string'],
    description: 'Server-side canonical operating organization name.',
  },
  CCS_SUPPORT_EMAIL: {
    name: 'CCS_SUPPORT_EMAIL',
    ownerSurfaces: ['core', 'backend'],
    exposure: 'server-only',
    requiredInModes: [],
    acceptedFormats: ['Valid email address (defaults to support@civic.local)'],
    rejectedFormats: ['invalid email syntax'],
    description: 'Server-side canonical support contact email.',
  },
  CCS_SEED_MODE: {
    name: 'CCS_SEED_MODE',
    ownerSurfaces: ['core'],
    exposure: 'server-only',
    requiredInModes: [],
    acceptedFormats: ['fresh', 'minimal', 'demo'],
    rejectedFormats: ['unrecognized seed mode strings'],
    description: 'Controls local seeding profile (fresh | minimal | demo).',
  },
  NEXT_PUBLIC_CCS_ENV: {
    name: 'NEXT_PUBLIC_CCS_ENV',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: ['staging', 'production'],
    acceptedFormats: ['dev', 'test', 'staging', 'production'],
    rejectedFormats: ['unrecognized mode strings', 'empty string in staging/production'],
    description: 'Client-inlined runtime mode synchronized with CCS_ENV for Next.js bundles.',
  },
  NEXT_PUBLIC_CCS_APP_NAME: {
    name: 'NEXT_PUBLIC_CCS_APP_NAME',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: [],
    acceptedFormats: ['Non-empty display application name'],
    rejectedFormats: ['whitespace-only string'],
    description: 'Client-inlined application name synchronized with CCS_APP_NAME.',
  },
  NEXT_PUBLIC_CCS_ORG_NAME: {
    name: 'NEXT_PUBLIC_CCS_ORG_NAME',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: [],
    acceptedFormats: ['Non-empty organization name'],
    rejectedFormats: ['whitespace-only string'],
    description: 'Client-inlined organization name synchronized with CCS_ORG_NAME.',
  },
  NEXT_PUBLIC_CCS_SUPPORT_EMAIL: {
    name: 'NEXT_PUBLIC_CCS_SUPPORT_EMAIL',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: [],
    acceptedFormats: ['Valid email address'],
    rejectedFormats: ['invalid email syntax'],
    description: 'Client-inlined support contact email synchronized with CCS_SUPPORT_EMAIL.',
  },
  NEXT_PUBLIC_API_URL: {
    name: 'NEXT_PUBLIC_API_URL',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['http(s) URL (e.g. http://127.0.0.1:8000/api/v1)'],
    rejectedFormats: ['empty string', 'relative paths', 'non-HTTP URI schemes'],
    description: 'Public FastAPI backend base URL consumed by @ccs/core ApiClient.',
  },
  NEXT_PUBLIC_SUPABASE_URL: {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['http(s) URL (e.g. http://127.0.0.1:54321)'],
    rejectedFormats: ['empty string', 'relative paths', 'non-HTTP URI schemes'],
    description: 'Supabase Auth and Storage base URL for browser clients.',
  },
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
    name: 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    ownerSurfaces: ['portal', 'admin', 'core'],
    exposure: 'public-client',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['sb_publishable_<token>'],
    rejectedFormats: [
      'legacy Supabase anon JWT key',
      'sb_secret_... key',
      'placeholder or empty string',
    ],
    description: 'Modern Supabase Publishable key for browser Auth and Storage bucket uploads.',
  },
  SUPABASE_URL: {
    name: 'SUPABASE_URL',
    ownerSurfaces: ['backend'],
    exposure: 'server-only',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['http(s) URL (e.g. http://127.0.0.1:54321)'],
    rejectedFormats: ['empty string', 'relative paths'],
    description: 'Server-side Supabase Auth/Storage URL for FastAPI.',
  },
  SUPABASE_PUBLISHABLE_KEY: {
    name: 'SUPABASE_PUBLISHABLE_KEY',
    ownerSurfaces: ['backend'],
    exposure: 'server-only',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['sb_publishable_<token>'],
    rejectedFormats: ['legacy Supabase anon JWT key', 'sb_secret_... key', 'empty string'],
    description: 'Modern Supabase Publishable key used by FastAPI.',
  },
  SUPABASE_SECRET_KEY: {
    name: 'SUPABASE_SECRET_KEY',
    ownerSurfaces: ['backend'],
    exposure: 'server-secret',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['sb_secret_<token>'],
    rejectedFormats: [
      'legacy Supabase service_role JWT key',
      'sb_publishable_... key',
      'NEXT_PUBLIC_* client exposure',
      'empty string',
    ],
    description: 'Privileged Supabase Secret key restricted exclusively to FastAPI server code.',
  },
  DATABASE_URL: {
    name: 'DATABASE_URL',
    ownerSurfaces: ['backend'],
    exposure: 'server-secret',
    requiredInModes: ['dev', 'test', 'staging', 'production'],
    acceptedFormats: ['postgresql://... or postgresql+psycopg://... URI'],
    rejectedFormats: [
      'empty string',
      'NEXT_PUBLIC_* client exposure',
      'in-memory/sqlite URI in staging/production',
    ],
    description: 'PostgreSQL connection string owned exclusively by apps/backend.',
  },
} as const satisfies Readonly<Record<EnvVarName, EnvVarSpec>>;
