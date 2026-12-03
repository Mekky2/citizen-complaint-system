import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const CCS_ENV_MODES = ['dev', 'test', 'staging', 'production'] as const;
export type CcsEnvMode = (typeof CCS_ENV_MODES)[number];

export interface LoadDotenvOptions {
  readonly rootDir?: string | undefined;
  readonly modeOverride?: string | undefined;
  readonly envTarget?: Record<string, string | undefined> | undefined;
}

export interface LoadedDotenvResult {
  readonly rootDir: string;
  readonly mode: CcsEnvMode;
  readonly loadedFiles: readonly string[];
}

export function normalizeCcsEnvMode(raw: string | undefined): CcsEnvMode | null {
  if (raw === undefined) {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'dev' || normalized === 'development') {
    return 'dev';
  }
  if (normalized === 'test') {
    return 'test';
  }
  if (normalized === 'staging') {
    return 'staging';
  }
  if (normalized === 'production' || normalized === 'prod') {
    return 'production';
  }
  return null;
}

export function standardNodeEnvForMode(mode: CcsEnvMode): 'development' | 'test' | 'production' {
  if (mode === 'dev') {
    return 'development';
  }
  if (mode === 'test') {
    return 'test';
  }
  return 'production';
}

/**
 * Walks upward from a starting directory to find the monorepo root (`turbo.json` + `package.json`).
 */
export function resolveRepoRoot(startDir = process.cwd()): string {
  let cursor = resolve(startDir);
  for (let depth = 0; depth < 8; depth += 1) {
    if (existsSync(join(cursor, 'turbo.json')) && existsSync(join(cursor, 'package.json'))) {
      return cursor;
    }
    const parent = dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }
  return resolve(startDir);
}

function unquoteDoubleValue(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 1;
        continue;
      }
      if (next === 'r') {
        out += '\r';
        i += 1;
        continue;
      }
      if (next === 't') {
        out += '\t';
        i += 1;
        continue;
      }
      if (next === '\\' || next === '"') {
        out += next;
        i += 1;
        continue;
      }
    }
    out += ch ?? '';
  }
  return out;
}

/**
 * Parses `.env` file syntax without external dependencies.
 * Supports comments, optional `export ` prefix, and single/double/backtick quotes.
 */
export function parseDotenvContent(content: string): Record<string, string> {
  const result: Record<string, string> = {};
  const cleaned = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
  const lines = cleaned.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue;
    }

    const withoutExport = trimmed.startsWith('export ')
      ? trimmed.slice('export '.length).trimStart()
      : trimmed;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = withoutExport.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      continue;
    }

    const rawValue = withoutExport.slice(eqIndex + 1).trim();
    if (rawValue.length === 0) {
      result[key] = '';
      continue;
    }

    const quote = rawValue[0];
    if (quote === '"' || quote === "'" || quote === '`') {
      let endIdx = -1;
      for (let i = 1; i < rawValue.length; i += 1) {
        if (rawValue[i] === quote && (quote !== '"' || rawValue[i - 1] !== '\\')) {
          endIdx = i;
          break;
        }
      }
      const inner = endIdx >= 0 ? rawValue.slice(1, endIdx) : rawValue.slice(1);
      result[key] = quote === '"' ? unquoteDoubleValue(inner) : inner;
      continue;
    }

    const inlineCommentIdx = rawValue.search(/\s+#/);
    const unquoted = inlineCommentIdx >= 0 ? rawValue.slice(0, inlineCommentIdx) : rawValue;
    result[key] = unquoted.trim();
  }

  return result;
}

/**
 * Removes variables that Bun auto-loaded from root `.env` / `.env.local` into `process.env`
 * when running an isolated phase (`test`, `staging`, or `dev` with dedicated `.env.dev*`).
 * Explicit CLI overrides whose values differ from `.env` / `.env.local` are preserved.
 */
export function stripAutoLoadedRootDotenv(
  rootDir: string,
  mode: CcsEnvMode,
  target: Record<string, string | undefined>,
  lockedKeys?: Set<string>,
): void {
  if (mode === 'production') {
    return;
  }

  const hasDedicatedDevFile =
    mode === 'dev' &&
    (existsSync(join(rootDir, '.env.dev')) || existsSync(join(rootDir, '.env.dev.local')));
  if (mode === 'dev' && !hasDedicatedDevFile) {
    return;
  }

  for (const relFile of ['.env', '.env.local']) {
    const fullPath = join(rootDir, relFile);
    if (!existsSync(fullPath)) {
      continue;
    }
    const parsed = parseDotenvContent(readFileSync(fullPath, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (target[key] === value) {
        delete target[key];
        lockedKeys?.delete(key);
      }
    }
  }
}

/**
 * Canonical script `dotenv` loader seam with mode-isolated layering.
 * Precedence (highest to lowest):
 *   1. Pre-existing OS / CLI `envTarget` entries
 *   2. `.env.<mode>.local`
 *   3. `.env.<mode>`
 *   4. `.env.local` (dev mode only)
 *   5. `.env` (dev mode only)
 */
export function loadCcsDotenv(options: LoadDotenvOptions = {}): LoadedDotenvResult {
  const rootDir = options.rootDir ? resolve(options.rootDir) : resolveRepoRoot();
  const target = options.envTarget ?? process.env;

  const lockedKeys = new Set<string>();
  for (const key of Object.keys(target)) {
    if (Object.hasOwn(target, key) && target[key] !== undefined) {
      lockedKeys.add(key);
    }
  }

  const rawModeCandidate =
    options.modeOverride ??
    target['CCS_ENV'] ??
    (target['NODE_ENV'] === 'test' ? 'test' : undefined);

  let mode: CcsEnvMode = 'dev';
  if (rawModeCandidate !== undefined && rawModeCandidate.trim() !== '') {
    const normalized = normalizeCcsEnvMode(rawModeCandidate);
    if (!normalized) {
      throw new Error(
        `Invalid CCS_ENV mode '${rawModeCandidate}'. Expected one of: ${CCS_ENV_MODES.join(' | ')}.`,
      );
    }
    mode = normalized;
  }

  stripAutoLoadedRootDotenv(rootDir, mode, target, lockedKeys);

  const candidateFiles =
    mode === 'dev'
      ? [`.env.${mode}.local`, `.env.${mode}`, '.env.local', '.env']
      : [`.env.${mode}.local`, `.env.${mode}`];

  const assignedKeys = new Set<string>();
  const loadedFiles: string[] = [];

  for (const relFile of candidateFiles) {
    const fullPath = join(rootDir, relFile);
    if (!existsSync(fullPath)) {
      continue;
    }
    const parsed = parseDotenvContent(readFileSync(fullPath, 'utf8'));
    for (const [key, value] of Object.entries(parsed)) {
      if (lockedKeys.has(key) || assignedKeys.has(key)) {
        continue;
      }
      target[key] = value;
      assignedKeys.add(key);
    }
    loadedFiles.push(relFile);
  }

  if (!options.modeOverride && !lockedKeys.has('CCS_ENV') && target['CCS_ENV']) {
    const fileMode = normalizeCcsEnvMode(target['CCS_ENV']);
    if (!fileMode) {
      throw new Error(
        `Invalid CCS_ENV mode '${target['CCS_ENV']}' in dotenv. Expected one of: ${CCS_ENV_MODES.join(' | ')}.`,
      );
    }
    mode = fileMode;
  }

  if (!Object.hasOwn(target, 'CCS_ENV') || target['CCS_ENV'] === undefined) {
    target['CCS_ENV'] = mode;
  }
  if (
    !Object.hasOwn(target, 'NEXT_PUBLIC_CCS_ENV') ||
    target['NEXT_PUBLIC_CCS_ENV'] === undefined
  ) {
    target['NEXT_PUBLIC_CCS_ENV'] = mode;
  }
  if (!Object.hasOwn(target, 'NODE_ENV') || target['NODE_ENV'] === undefined) {
    target['NODE_ENV'] = standardNodeEnvForMode(mode);
  }

  return {
    rootDir,
    mode,
    loadedFiles,
  };
}
