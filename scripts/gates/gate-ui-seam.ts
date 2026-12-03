import {
  collectSourceFiles,
  type GateResult,
  type GateViolation,
  readLines,
  relPath,
  runStandaloneGate,
} from './shared';

const SCAN_ROOTS = [
  'apps/portal/src',
  'apps/admin/src',
  'packages/core/src',
  'packages/ui/src/adaptive',
] as const;

const MANTINE_IMPORT_RE =
  /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]@mantine\/[^'"]+['"]/;
const LUCIDE_IMPORT_RE =
  /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]lucide-react(?:\/[^'"]+)?['"]/;
const UI_BASE_IMPORT_RE =
  /(?:\bfrom\s+|\bimport\s+|\bimport\s*\(\s*|\brequire\s*\(\s*)['"]@ccs\/ui\/base(?:\/[^'"]+)?['"]/;

export function runGateUiSeam(): GateResult {
  const violations: GateViolation[] = [];
  const files = collectSourceFiles(SCAN_ROOTS, ['.ts', '.tsx']);

  for (const absPath of files) {
    const rel = relPath(absPath);
    const lines = readLines(absPath);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      if (line.includes('ui-seam-ok')) {
        continue;
      }

      if (MANTINE_IMPORT_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'DIRECT_MANTINE_IMPORT',
          detail:
            'Direct @mantine/* import forbidden outside packages/ui/src/base (Golden Rule #7)',
        });
      }

      if (LUCIDE_IMPORT_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'DIRECT_LUCIDE_IMPORT',
          detail:
            'Direct lucide-react import forbidden outside packages/ui/src/base (Golden Rule #7)',
        });
      }

      if (UI_BASE_IMPORT_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'DIRECT_UI_BASE_IMPORT',
          detail: 'Direct @ccs/ui/base import forbidden; use @ccs/ui/adaptive instead',
        });
      }
    }
  }

  return {
    id: 'GATE-UI-SEAM',
    name: 'Mantine & Lucide UI Seam Enforcement (Golden Rule #7)',
    filesScanned: files.length,
    violations,
  };
}

if (import.meta.main) {
  runStandaloneGate(runGateUiSeam);
}
