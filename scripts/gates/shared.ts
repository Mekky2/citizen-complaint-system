import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

export interface GateViolation {
  readonly file: string;
  readonly line: number;
  readonly rule: string;
  readonly detail: string;
}

export interface GateResult {
  readonly id: string;
  readonly name: string;
  readonly filesScanned: number;
  readonly violations: readonly GateViolation[];
}

export const REPO_ROOT = resolve(import.meta.dir, '../..');

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  '.turbo',
  '.venv',
  'dist',
  '.git',
  '.subagents',
  'scratch',
  'prototype',
]);

export function relPath(absPath: string): string {
  return relative(REPO_ROOT, absPath).replaceAll('\\', '/');
}

export function collectSourceFiles(
  roots: readonly string[],
  extensions: readonly string[] = ['.ts', '.tsx', '.css', '.py'],
): string[] {
  const results: string[] = [];

  function walk(dir: string): void {
    if (!existsSync(dir)) {
      return;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          walk(join(dir, entry.name));
        }
      } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
        results.push(join(dir, entry.name));
      }
    }
  }

  for (const root of roots) {
    walk(resolve(REPO_ROOT, root));
  }

  return results;
}

export function readLines(absPath: string): readonly string[] {
  return readFileSync(absPath, 'utf8').split(/\r?\n/);
}

export function runStandaloneGate(run: () => GateResult): void {
  const result = run();
  if (result.violations.length === 0) {
    console.log(`[PASS] ${result.id} (${result.name}) — ${result.filesScanned} files scanned`);
    return;
  }

  console.error(
    `[FAIL] ${result.id} (${result.name}) — ${result.violations.length} violation(s) across ${result.filesScanned} files:`,
  );
  for (const v of result.violations) {
    console.error(`  ${v.file}:${v.line} [${v.rule}] ${v.detail}`);
  }
  process.exit(1);
}
