import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  collectSourceFiles,
  type GateResult,
  type GateViolation,
  REPO_ROOT,
  readLines,
  relPath,
  runStandaloneGate,
} from './shared';

const TS_ENV_SEAM_ALLOWLIST = new Set([
  'packages/core/src/env/nextPublicSeam.ts',
  'packages/core/src/env/index.ts',
  'scripts/lib/dotenvSeam.ts',
  'scripts/lib/scriptEnv.ts',
  'scripts/with-env.ts',
]);

const PY_ENV_SEAM_ALLOWLIST = new Set(['apps/backend/app/config.py']);

const LOOPBACK_ALLOWLIST = new Set([
  'packages/core/src/env/nextPublicSeam.ts',
  'packages/core/src/env/registry.ts',
  'packages/core/src/env/urls.ts',
  'packages/core/src/env/index.ts',
  'apps/backend/app/config.py',
  'scripts/lib/dotenvSeam.ts',
  'scripts/lib/scriptEnv.ts',
]);

const REQUIRED_ENV_FILES = [
  '.env.example',
  '.env.dev.example',
  '.env.test.example',
  '.env.staging.example',
  '.env.production.example',
] as const;

const REQUIRED_TURBO_GLOBAL_ENV = [
  'CCS_ENV',
  'NEXT_PUBLIC_CCS_ENV',
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
] as const;

function parseEnvKeys(absPath: string): Set<string> {
  const keys = new Set<string>();
  for (const rawLine of readFileSync(absPath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq > 0) {
      keys.add(line.slice(0, eq).trim());
    }
  }
  return keys;
}

export function runGateEnvironmentSsot(): GateResult {
  const violations: GateViolation[] = [];
  const files = collectSourceFiles(
    [
      'packages/core/src',
      'packages/ui/src',
      'apps/portal/src',
      'apps/admin/src',
      'apps/backend/app',
      'scripts',
    ],
    ['.ts', '.tsx', '.py'],
  );

  for (const absPath of files) {
    const rel = relPath(absPath);
    if (rel.startsWith('scripts/gates/') || rel.startsWith('apps/backend/tests/')) {
      continue;
    }

    const lines = readLines(absPath);
    const isPy = rel.endsWith('.py');

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      if (line.includes('env-ssot-ok')) {
        continue;
      }

      if (!isPy && !TS_ENV_SEAM_ALLOWLIST.has(rel)) {
        if (/\bprocess\.env\b|\bimport\.meta\.env\b|\bBun\.env\b/.test(line)) {
          violations.push({
            file: rel,
            line: i + 1,
            rule: 'DIRECT_CONFIG_ACCESS_OUTSIDE_SEAM',
            detail: 'Direct process.env/import.meta.env/Bun.env access outside @ccs/core/env seam',
          });
        }
      }

      if (isPy && !PY_ENV_SEAM_ALLOWLIST.has(rel)) {
        if (/\bos\.getenv\b|\bos\.environ\b|\bload_dotenv\b/.test(line)) {
          violations.push({
            file: rel,
            line: i + 1,
            rule: 'DIRECT_CONFIG_ACCESS_OUTSIDE_SEAM',
            detail: 'Direct os.getenv/os.environ/dotenv access outside apps/backend/app/config.py',
          });
        }
      }

      if (!LOOPBACK_ALLOWLIST.has(rel) && !rel.startsWith('apps/backend/app/agents/')) {
        if (
          /(?:https?:\/\/|ws:\/\/)(?:127\.0\.0\.1|localhost)(?::\d+)?/.test(line) ||
          /\b(?:54321|54322|54323)\b/.test(line)
        ) {
          violations.push({
            file: rel,
            line: i + 1,
            rule: 'RAW_LOOPBACK_OR_PORT_LITERAL',
            detail: 'Hardcoded loopback URL or Supabase port outside env SSOT',
          });
        }
      }

      if (/\bANON_KEY\b|\bSERVICE_ROLE_KEY\b|supabase\.auth\.admin.*service_role/i.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'LEGACY_SUPABASE_KEY_NAME',
          detail: 'Use Publishable/Secret key names instead of legacy anon/service_role keys',
        });
      }
    }
  }

  // Check env templates drift
  const baseEnvPath = resolve(REPO_ROOT, '.env.example');
  const baseKeys = existsSync(baseEnvPath) ? parseEnvKeys(baseEnvPath) : new Set<string>();
  for (const relFile of REQUIRED_ENV_FILES) {
    const abs = resolve(REPO_ROOT, relFile);
    if (!existsSync(abs)) {
      violations.push({
        file: relFile,
        line: 1,
        rule: 'ENV_DRIFT',
        detail: `Missing mode env template: ${relFile}`,
      });
      continue;
    }
    const keys = parseEnvKeys(abs);
    if (!keys.has('CCS_ENV')) {
      violations.push({
        file: relFile,
        line: 1,
        rule: 'ENV_DRIFT',
        detail: `${relFile} must declare CCS_ENV`,
      });
    }
    for (const baseKey of baseKeys) {
      if (!keys.has(baseKey)) {
        violations.push({
          file: relFile,
          line: 1,
          rule: 'ENV_DRIFT',
          detail: `${relFile} is missing key ${baseKey} from .env.example`,
        });
      }
    }
  }

  // Check turbo.json globalEnv
  const turboPath = resolve(REPO_ROOT, 'turbo.json');
  if (existsSync(turboPath)) {
    const turbo = JSON.parse(readFileSync(turboPath, 'utf8')) as {
      globalEnv?: readonly string[];
    };
    const globalEnv = new Set(turbo.globalEnv ?? []);
    for (const key of REQUIRED_TURBO_GLOBAL_ENV) {
      if (!globalEnv.has(key)) {
        violations.push({
          file: 'turbo.json',
          line: 1,
          rule: 'ENV_DRIFT',
          detail: `turbo.json globalEnv is missing ${key}`,
        });
      }
    }
  }

  return {
    id: 'GATE-ENV-SSOT',
    name: 'Environment SSOT & Key Discipline',
    filesScanned: files.length,
    violations,
  };
}

if (import.meta.main) {
  runStandaloneGate(runGateEnvironmentSsot);
}
