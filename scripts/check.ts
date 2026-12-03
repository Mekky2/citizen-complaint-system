import { runGateEnvironmentSsot } from './gates/gate-environment-ssot';
import { runGateNoMockData } from './gates/gate-no-mock-data';
import { runGateNoStringRouting } from './gates/gate-no-string-routing';
import { runGateUiSeam } from './gates/gate-ui-seam';
import type { GateResult } from './gates/shared';

function printGateResult(result: GateResult): void {
  if (result.violations.length === 0) {
    console.log(`[PASS] ${result.id} (${result.name}) — ${result.filesScanned} files scanned`);
    return;
  }

  console.error(
    `[FAIL] ${result.id} (${result.name}) — ${result.violations.length} violation(s) across ${result.filesScanned} files:`,
  );
  for (const violation of result.violations) {
    console.error(`  ${violation.file}:${violation.line} [${violation.rule}] ${violation.detail}`);
  }
}

function main(): number {
  const results: readonly GateResult[] = [
    runGateEnvironmentSsot(),
    runGateUiSeam(),
    runGateNoStringRouting(),
    runGateNoMockData(),
  ];

  let failedCount = 0;
  for (const result of results) {
    printGateResult(result);
    if (result.violations.length > 0) {
      failedCount += 1;
    }
  }

  const totalViolations = results.reduce((sum, r) => sum + r.violations.length, 0);
  console.log(
    `\nGate summary: ${results.length - failedCount}/${results.length} passed, ${totalViolations} total violation(s).`,
  );

  return failedCount > 0 ? 1 : 0;
}

process.exit(main());
