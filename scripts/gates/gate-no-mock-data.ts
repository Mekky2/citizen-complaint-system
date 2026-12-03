import {
  collectSourceFiles,
  type GateResult,
  type GateViolation,
  readLines,
  relPath,
  runStandaloneGate,
} from './shared';

const SCAN_ROOTS = ['apps/portal/src', 'apps/admin/src'] as const;

const MOCK_CONSTANT_RE = /\b(?:MOCK|SEED|SAMPLE|FAKE|DUMMY)_[A-Z0-9_]+\b/;
const MOCK_CAMEL_RE =
  /\b(?:mockTickets|seedUsers|sampleComplaints|mockComplaints|demoTickets|fakeTickets|mockUsers|seedTickets)\b/;
const HARDCODED_TAXONOMY_ARRAY_RE =
  /\bconst\s+(?:departments|DEPARTMENTS|categories|CATEGORIES|taxonomy|TAXONOMY)\s*(?::[^=]+)?=\s*\[/;
const DUPLICATED_TAXONOMY_LITERAL_RE =
  /['"`](?:Water & Sanitation|Electricity & Street Lighting|Roads & Sidewalks|Garbage & Cleanliness|مياه الشرب والصرف الصحي|الكهرباء والإنارة العامة|الطرق والأرصفة|النظافة والمخلفات|pipe_leak|sewage_overflow|water_outage|water_contamination|dead_streetlight|exposed_wiring|power_outage|damaged_pole|pothole|road_subsidence|blocked_drain|damaged_sidewalk|uncollected_trash|overflowing_bin|construction_debris|illegal_dumping)['"`]/;

export function runGateNoMockData(): GateResult {
  const violations: GateViolation[] = [];
  const files = collectSourceFiles(SCAN_ROOTS, ['.ts', '.tsx']);

  for (const absPath of files) {
    const rel = relPath(absPath);
    if (/\.(?:test|spec)\.(?:ts|tsx)$/.test(rel)) {
      continue;
    }

    const lines = readLines(absPath);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? '';
      if (line.includes('mock-data-ok')) {
        continue;
      }

      if (MOCK_CONSTANT_RE.test(line) || MOCK_CAMEL_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'HARDCODED_MOCK_DATA',
          detail: 'Hardcoded mock/seed/sample data identifier detected in app source',
        });
      }

      if (HARDCODED_TAXONOMY_ARRAY_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'DUPLICATED_TAXONOMY_ARRAY',
          detail: 'Hardcoded departments/categories lookup array; use @ccs/core/taxonomy or API',
        });
      }

      if (DUPLICATED_TAXONOMY_LITERAL_RE.test(line)) {
        violations.push({
          file: rel,
          line: i + 1,
          rule: 'DUPLICATED_TAXONOMY_LITERAL',
          detail: 'Taxonomy key/label literal duplicated outside @ccs/core/taxonomy',
        });
      }
    }
  }

  return {
    id: 'GATE-NO-MOCK-DATA',
    name: 'No Hardcoded UI Mock Data or Duplicated Taxonomy',
    filesScanned: files.length,
    violations,
  };
}

if (import.meta.main) {
  runStandaloneGate(runGateNoMockData);
}
