import { createHash } from 'node:crypto';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { SQL } from 'bun';
import { DEPARTMENT_KEYS, type DepartmentKey } from '../packages/core/src/types/index.ts';
import { loadScriptEnv, tryLoadScriptEnv } from './lib/scriptEnv';
import { type AdminSupabaseClient, createSupabaseAdminClient } from './lib/supabaseAdmin';

const USER_ROLES = ['super_admin', 'dept_admin', 'reviewer', 'maintenance', 'citizen'] as const;
type CliUserRole = (typeof USER_ROLES)[number];

interface ParsedArgs {
  help: boolean;
  dryRun: boolean;
  email: string;
  role: CliUserRole;
  name: string;
  department: DepartmentKey | null;
  team: string | null;
  password: string;
}

function printHelp(): void {
  console.log(`Usage: bun run scripts/create-user.ts [options]

Idempotently creates or updates a user in Supabase Auth Admin (using SUPABASE_SECRET_KEY)
and syncs \`user_profile\` in Postgres when reachable (or prints SQL instructions).

Options:
  --email=<email>           User email address (required unless entered interactively)
  --role=<role>             super_admin | dept_admin | reviewer | maintenance | citizen
                            (default: reviewer)
  --name=<full_name>        Display name (defaults to email local part)
  --department=<dept>       water | electricity | roads | garbage
                            (required for dept_admin, reviewer, maintenance)
  --team=<id-or-slug>       Maintenance team UUID or slug (optional; used for maintenance)
  --password=<password>     Password (min 8 chars; prompted securely if omitted)
  --dry-run                 Validate inputs and print planned Auth + SQL actions only
  --help, -h                Show this help message

Examples:
  bun run scripts/create-user.ts --email=water.reviewer@civic.local --role=reviewer --department=water --name="Water Reviewer"
  bun run scripts/create-user.ts --email=roads.crew@civic.local --role=maintenance --department=roads --team=roads-team-1 --dry-run
`);
}

function getArg(argv: readonly string[], flag: string): string {
  const eq = argv.find((a) => a.startsWith(`--${flag}=`));
  if (eq) {
    return eq.slice(flag.length + 3).trim();
  }
  const idx = argv.indexOf(`--${flag}`);
  if (idx >= 0) {
    const next = argv[idx + 1];
    if (next && !next.startsWith('--')) {
      return next.trim();
    }
  }
  return '';
}

function hasFlag(argv: readonly string[], flag: string): boolean {
  return argv.includes(`--${flag}`);
}

function deterministicUuid(key: string): string {
  const buf = createHash('sha256').update(key).digest();
  const bytes = Uint8Array.from(buf.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCliUserRole(value: string): value is CliUserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

function isDepartment(value: string): value is DepartmentKey {
  return (DEPARTMENT_KEYS as readonly string[]).includes(value);
}

async function readHiddenPrompt(promptText: string): Promise<string> {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    throw new Error('Interactive password entry requires a TTY, or pass --password=<password>.');
  }
  return new Promise((resolve, reject) => {
    let value = '';
    stdout.write(promptText);
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();

    const finish = (err?: Error): void => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      if (err) {
        reject(err);
      } else {
        resolve(value);
      }
    };

    const onData = (chunk: string): void => {
      for (const ch of chunk) {
        if (ch === '\u0003') {
          finish(new Error('Cancelled'));
          return;
        }
        if (ch === '\r' || ch === '\n') {
          finish();
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          value = value.slice(0, -1);
        } else if (ch >= ' ') {
          value += ch;
        }
      }
    };
    stdin.on('data', onData);
  });
}

async function parseCliArgs(argv: readonly string[]): Promise<ParsedArgs> {
  const help = hasFlag(argv, 'help') || argv.includes('-h');
  if (help) {
    return {
      help: true,
      dryRun: false,
      email: '',
      role: 'reviewer',
      name: '',
      department: null,
      team: null,
      password: '',
    };
  }

  const dryRun = hasFlag(argv, 'dry-run');
  let email = getArg(argv, 'email').toLowerCase();
  if (!email && !dryRun && stdin.isTTY) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      email = (await rl.question('User email: ')).trim().toLowerCase();
    } finally {
      rl.close();
    }
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Valid --email is required.');
  }

  const rawRole = getArg(argv, 'role') || 'reviewer';
  if (!isCliUserRole(rawRole)) {
    throw new Error(`Invalid --role '${rawRole}'. Expected: ${USER_ROLES.join(' | ')}.`);
  }

  const rawDept = getArg(argv, 'department');
  let department: DepartmentKey | null = null;
  if (rawDept.length > 0) {
    if (!isDepartment(rawDept)) {
      throw new Error(
        `Invalid --department '${rawDept}'. Expected: ${DEPARTMENT_KEYS.join(' | ')}.`,
      );
    }
    department = rawDept;
  } else if (rawRole === 'dept_admin' || rawRole === 'reviewer' || rawRole === 'maintenance') {
    throw new Error(`--department is required for role '${rawRole}'.`);
  }

  const rawTeam = getArg(argv, 'team');
  const team = rawTeam.length > 0 ? rawTeam : null;
  const name = getArg(argv, 'name') || email.split('@')[0] || 'CCS Staff';

  let password = getArg(argv, 'password');
  if (!dryRun && password.length === 0) {
    password = await readHiddenPrompt('Password (min 8 chars): ');
    const confirm = await readHiddenPrompt('Confirm password: ');
    if (password !== confirm) {
      throw new Error('Passwords did not match.');
    }
  }
  if (!dryRun && password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  return {
    help: false,
    dryRun,
    email,
    role: rawRole,
    name,
    department,
    team,
    password,
  };
}

async function findAuthUserByEmail(
  supabase: AdminSupabaseClient,
  email: string,
): Promise<{ readonly id: string; readonly email?: string | undefined } | null> {
  const targetEmail = email.toLowerCase();
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(`Supabase Auth listUsers failed: ${error.message}`);
    }
    const users = data.users ?? [];
    const hit = users.find((u) => (u.email ?? '').toLowerCase() === targetEmail);
    if (hit) {
      return { id: hit.id, email: hit.email };
    }
    if (users.length < 200) {
      break;
    }
  }
  return null;
}

function buildUserProfileSqlInstructions(params: {
  readonly userIdPlaceholder: string;
  readonly role: CliUserRole;
  readonly department: DepartmentKey | null;
  readonly teamId: string | null;
}): string {
  const deptExpr =
    params.department !== null
      ? `(SELECT id FROM department WHERE key = '${params.department}' LIMIT 1)`
      : 'NULL';
  const teamExpr = params.teamId !== null ? `'${params.teamId}'::uuid` : 'NULL';
  return [
    'INSERT INTO user_profile (id, role, department_id, team_id, is_active)',
    `VALUES ('${params.userIdPlaceholder}'::uuid, '${params.role}', ${deptExpr}, ${teamExpr}, true)`,
    'ON CONFLICT (id) DO UPDATE SET',
    '  role = EXCLUDED.role,',
    '  department_id = EXCLUDED.department_id,',
    '  team_id = EXCLUDED.team_id,',
    '  is_active = true;',
  ].join('\n');
}

async function trySyncUserProfile(params: {
  readonly databaseUrl: string;
  readonly userId: string;
  readonly role: CliUserRole;
  readonly department: DepartmentKey | null;
  readonly teamId: string | null;
}): Promise<{ readonly synced: boolean; readonly note: string }> {
  const sql = new SQL(params.databaseUrl);
  try {
    const tables = await sql<{ table_name: string }[]>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('user_profile', 'department', 'maintenance_team')
    `;
    const tableSet = new Set(tables.map((t) => t.table_name));
    if (!tableSet.has('user_profile')) {
      return {
        synced: false,
        note: 'Table `user_profile` does not exist yet (run Phase 0.3 Alembic migrations first).',
      };
    }

    let departmentId: string | null = null;
    if (params.department !== null && tableSet.has('department')) {
      const deptRows = await sql<{ id: string }[]>`
        SELECT id::text AS id FROM department WHERE key = ${params.department} LIMIT 1
      `;
      departmentId = deptRows[0]?.id ?? null;
      if (!departmentId) {
        return {
          synced: false,
          note: `Department '${params.department}' not found in \`department\` table (run seed first).`,
        };
      }
    }

    await sql`
      INSERT INTO user_profile (id, role, department_id, team_id, is_active)
      VALUES (${params.userId}::uuid, ${params.role}, ${departmentId}, ${params.teamId}::uuid, true)
      ON CONFLICT (id) DO UPDATE SET
        role = EXCLUDED.role,
        department_id = EXCLUDED.department_id,
        team_id = EXCLUDED.team_id,
        is_active = true
    `;

    return {
      synced: true,
      note: `Synced user_profile for ${params.userId} (role=${params.role}).`,
    };
  } catch (err) {
    return {
      synced: false,
      note: `Postgres unreachable or schema mismatch (${err instanceof Error ? err.message : String(err)}).`,
    };
  } finally {
    await sql.close();
  }
}

async function main(): Promise<void> {
  const args = await parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const resolvedTeamId =
    args.team !== null
      ? UUID_REGEX.test(args.team)
        ? args.team
        : deterministicUuid(`maintenance_team:${args.team}`)
      : null;

  const appMetadata = {
    role: args.role,
    department: args.department,
    team_id: resolvedTeamId,
    is_active: true,
  };
  const userMetadata = {
    full_name: args.name,
    role: args.role,
    department: args.department,
    team_id: resolvedTeamId,
  };

  if (args.dryRun) {
    const dryEnv = tryLoadScriptEnv();
    const plannedId = deterministicUuid(`auth_user:${args.email}`);
    console.log('[DRY-RUN] create-user plan');
    console.log(`  CCS_ENV: ${dryEnv.mode}`);
    console.log(`  Supabase URL: ${dryEnv.supabaseUrl}`);
    console.log(`  Email: ${args.email}`);
    console.log(`  app_metadata: ${JSON.stringify(appMetadata)}`);
    console.log(`  user_metadata: ${JSON.stringify(userMetadata)}`);
    console.log('\n[DRY-RUN] Equivalent user_profile SQL:');
    console.log(
      buildUserProfileSqlInstructions({
        userIdPlaceholder: plannedId,
        role: args.role,
        department: args.department,
        teamId: resolvedTeamId,
      }),
    );
    return;
  }

  const env = loadScriptEnv();
  const supabase = createSupabaseAdminClient(env);

  const existing = await findAuthUserByEmail(supabase, args.email);
  let userId: string;

  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password: args.password,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: userMetadata,
    });
    if (error || !data.user) {
      throw new Error(`Failed to update Auth user: ${error?.message ?? 'unknown error'}`);
    }
    userId = data.user.id;
    console.log(`Updated Supabase Auth user '${args.email}' (id=${userId}, role=${args.role}).`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: args.email,
      password: args.password,
      email_confirm: true,
      app_metadata: appMetadata,
      user_metadata: userMetadata,
    });
    if (error || !data.user) {
      throw new Error(`Failed to create Auth user: ${error?.message ?? 'unknown error'}`);
    }
    userId = data.user.id;
    console.log(`Created Supabase Auth user '${args.email}' (id=${userId}, role=${args.role}).`);
  }

  if (args.role === 'reviewer' || args.role === 'maintenance') {
    const syncResult = await trySyncUserProfile({
      databaseUrl: env.databaseUrl,
      userId,
      role: args.role,
      department: args.department,
      teamId: resolvedTeamId,
    });
    if (syncResult.synced) {
      console.log(syncResult.note);
    } else {
      console.warn(`Warning: ${syncResult.note}`);
      console.log('\nRun this SQL against Postgres once migrated:');
      console.log(
        buildUserProfileSqlInstructions({
          userIdPlaceholder: userId,
          role: args.role,
          department: args.department,
          teamId: resolvedTeamId,
        }),
      );
    }
  } else {
    console.log(
      `Role '${args.role}' stored in Auth metadata (v1 MVP \`user_profile\` holds active staff roles: reviewer | maintenance).`,
    );
  }
}

main().catch((err) => {
  console.error(`create-user failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
