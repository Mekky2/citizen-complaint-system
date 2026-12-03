import {
  CCS_ENV_MODES,
  loadCcsDotenv,
  normalizeCcsEnvMode,
  resolveRepoRoot,
  standardNodeEnvForMode,
  stripAutoLoadedRootDotenv,
} from './lib/dotenvSeam';

function printHelp(): void {
  console.log(`Usage: bun run scripts/with-env.ts --env=<${CCS_ENV_MODES.join('|')}> -- <command...>

Runs <command...> with mode-isolated dotenv loading and CCS_ENV / NEXT_PUBLIC_CCS_ENV set.

Options:
  --env=<mode>, --mode=<mode>   Target mode: dev | test | staging | production
  --help, -h                    Show this help message
`);
}

function parseArgs(argv: readonly string[]): {
  help: boolean;
  modeArg: string | undefined;
  cmd: string[];
} {
  if (argv.includes('--help') || argv.includes('-h')) {
    return { help: true, modeArg: undefined, cmd: [] };
  }

  let modeArg: string | undefined;
  const splitIdx = argv.indexOf('--');
  const flagSlice = splitIdx >= 0 ? argv.slice(0, splitIdx) : argv;
  const rest = splitIdx >= 0 ? argv.slice(splitIdx + 1) : [];

  const remainingFlags: string[] = [];
  for (const token of flagSlice) {
    if (token.startsWith('--env=')) {
      modeArg = token.slice('--env='.length);
    } else if (token.startsWith('--mode=')) {
      modeArg = token.slice('--mode='.length);
    } else {
      remainingFlags.push(token);
    }
  }

  return {
    help: false,
    modeArg,
    cmd: splitIdx >= 0 ? rest : remainingFlags,
  };
}

function main(): number {
  const { help, modeArg, cmd } = parseArgs(process.argv.slice(2));
  if (help) {
    printHelp();
    return 0;
  }

  if (cmd.length === 0) {
    printHelp();
    return 2;
  }

  const requestedMode = modeArg ?? process.env['CCS_ENV'] ?? 'dev';
  const mode = normalizeCcsEnvMode(requestedMode);
  if (!mode) {
    console.error(
      `Invalid environment mode '${requestedMode}'. Accepted: ${CCS_ENV_MODES.join(' | ')}.`,
    );
    return 2;
  }

  const rootDir = resolveRepoRoot();
  const childEnv: Record<string, string | undefined> = {
    ...process.env,
    CCS_ENV: mode,
    NEXT_PUBLIC_CCS_ENV: mode,
    NODE_ENV: process.env['NODE_ENV'] ?? standardNodeEnvForMode(mode),
  };

  stripAutoLoadedRootDotenv(rootDir, mode, childEnv);

  loadCcsDotenv({
    rootDir,
    modeOverride: mode,
    envTarget: childEnv,
  });

  const cleanEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(childEnv)) {
    if (v !== undefined) {
      cleanEnv[k] = v;
    }
  }

  const proc = Bun.spawnSync(cmd, {
    cwd: process.cwd(),
    env: cleanEnv,
    stdio: ['inherit', 'inherit', 'inherit'],
  });

  return proc.exitCode;
}

process.exit(main());
