import {
  collectSourceFiles,
  type GateResult,
  type GateViolation,
  readLines,
  relPath,
  runStandaloneGate,
} from './shared';

const SCAN_ROOTS = ['apps/portal/src', 'apps/admin/src'] as const;

const INTERNAL_HREF_RE = /\bhref\s*=\s*(?:["']\/|\{\s*["'`]\/)/;
const ROUTER_NAV_RE = /\brouter\.(?:push|replace)\([^)]*["'`]\/[^"'`\s)]*["'`]/;
const REQUEST_CALL_RE = /\brequest\(\s*\{/;
const REQUEST_PATH_LITERAL_RE = /\bpath\s*:\s*["'`]\//;

export function runGateNoStringRouting(): GateResult {
  const violations: GateViolation[] = [];
  const files = collectSourceFiles(SCAN_ROOTS, ['.ts', '.tsx']);

  for (const absPath of files) {
    const rel = relPath(absPath);
    if (rel.startsWith('packages/core/src/routing/')) {
      continue;
    }

    const lines = readLines(absPath);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      if (line.includes('string-routing-ok')) {
        continue;
      }

      if (INTERNAL_HREF_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'HARDCODED_INTERNAL_HREF',
          detail: 'Hardcoded internal href="/..." outside @ccs/core/routing',
        });
      }

      if (ROUTER_NAV_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'HARDCODED_ROUTER_NAVIGATION',
          detail: 'Hardcoded router.push/replace("/...") outside @ccs/core/routing',
        });
      }

      if (REQUEST_CALL_RE.test(line)) {
        const windowEnd = Math.min(lines.length, i + 8);
        for (let j = i; j < windowEnd; j += 1) {
          const inner = lines[j] ?? '';
          if (inner.includes('string-routing-ok')) {
            break;
          }
          if (REQUEST_PATH_LITERAL_RE.test(inner)) {
            violations.push({
              file: rel,
              line: j + 1,
              rule: 'HARDCODED_API_REQUEST_PATH',
              detail: 'Hardcoded request({ path: "/..." }) outside @ccs/core/routing',
            });
            break;
          }
          if (j > i && inner.includes('})')) {
            break;
          }
        }
      }
    }
  }

  return {
    id: 'GATE-NO-STRING-ROUTING',
    name: 'Typed Route Builders Only (No String Routing)',
    filesScanned: files.length,
    violations,
  };
}

if (import.meta.main) {
  runStandaloneGate(runGateNoStringRouting);
}
