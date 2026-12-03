import { createHash } from 'node:crypto';
import { SQL } from 'bun';
import { TAXONOMY_LIST } from '../packages/core/src/taxonomy/index.ts';
import type {
  CategoryKey,
  DepartmentKey,
  ProcessingStatus,
  SeverityLevel,
  TicketStatus,
} from '../packages/core/src/types/index.ts';
import { loadScriptEnv, tryLoadScriptEnv } from './lib/scriptEnv';
import { type AdminSupabaseClient, createSupabaseAdminClient } from './lib/supabaseAdmin';

const SEED_PROFILES = ['minimal', 'demo'] as const;
type SeedProfile = (typeof SEED_PROFILES)[number];

const TICKET_ID_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function deterministicUuid(key: string): string {
  const buf = createHash('sha256').update(key).digest();
  const bytes = Uint8Array.from(buf.subarray(0, 16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function deterministicTicketId(key: string): string {
  const buf = createHash('sha256').update(key).digest();
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    out += TICKET_ID_ALPHABET[(buf[i] ?? 0) % TICKET_ID_ALPHABET.length] ?? '2';
  }
  return out;
}

interface SeedDepartment {
  readonly id: string;
  readonly key: DepartmentKey;
  readonly nameEn: string;
  readonly nameAr: string;
}

interface SeedCategory {
  readonly id: string;
  readonly key: CategoryKey;
  readonly departmentKey: DepartmentKey;
  readonly departmentId: string;
  readonly nameEn: string;
  readonly nameAr: string;
}

interface SeedTeam {
  readonly id: string;
  readonly key: string;
  readonly departmentKey: DepartmentKey;
  readonly departmentId: string;
  readonly name: string;
}

interface SeedAccount {
  readonly deterministicAuthId: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: 'super_admin' | 'reviewer' | 'maintenance';
  readonly departmentKey: DepartmentKey | null;
  readonly departmentId: string | null;
  readonly teamId: string | null;
  readonly syncToUserProfile: boolean;
}

interface SeedComplaint {
  readonly id: string;
  readonly ticketId: string;
  readonly departmentKey: DepartmentKey;
  readonly departmentId: string;
  readonly categoryKey: CategoryKey | null;
  readonly categoryId: string | null;
  readonly severity: SeverityLevel | null;
  readonly status: TicketStatus;
  readonly processingStatus: ProcessingStatus;
  readonly needsManualReview: boolean;
  readonly description: string;
  readonly lat: number;
  readonly lon: number;
  readonly addressText: string;
  readonly citizenName: string;
  readonly citizenNationalId: string;
  readonly recommendations: readonly string[];
  readonly assignedTeamId: string | null;
  readonly declineReason: string | null;
  readonly completionReport: string | null;
  readonly rejectionNote: string | null;
}

interface SeedPlan {
  readonly profile: SeedProfile;
  readonly departments: readonly SeedDepartment[];
  readonly categories: readonly SeedCategory[];
  readonly teams: readonly SeedTeam[];
  readonly accounts: readonly SeedAccount[];
  readonly complaints: readonly SeedComplaint[];
}

function buildSeedPlan(profile: SeedProfile): SeedPlan {
  const departments: SeedDepartment[] = TAXONOMY_LIST.map((dept) => ({
    id: deterministicUuid(`department:${dept.key}`),
    key: dept.key,
    nameEn: dept.label.en,
    nameAr: dept.label.ar,
  }));

  const deptIdByKey = new Map<DepartmentKey, string>(departments.map((d) => [d.key, d.id]));

  const categories: SeedCategory[] = TAXONOMY_LIST.flatMap((dept) => {
    const departmentId = deptIdByKey.get(dept.key) ?? deterministicUuid(`department:${dept.key}`);
    return dept.categories.map((cat) => ({
      id: deterministicUuid(`category:${cat.key}`),
      key: cat.key,
      departmentKey: dept.key,
      departmentId,
      nameEn: cat.label.en,
      nameAr: cat.label.ar,
    }));
  });

  const catIdByKey = new Map<CategoryKey, string>(categories.map((c) => [c.key, c.id]));

  const teamTemplates: ReadonlyArray<{
    readonly departmentKey: DepartmentKey;
    readonly key: string;
    readonly name: string;
  }> = [
    { departmentKey: 'water', key: 'water-team-1', name: 'Water Rapid Repair Team A' },
    {
      departmentKey: 'electricity',
      key: 'electricity-team-1',
      name: 'Electricity Grid & Lighting Team A',
    },
    { departmentKey: 'roads', key: 'roads-team-1', name: 'Roads & Drainage Team A' },
    { departmentKey: 'garbage', key: 'garbage-team-1', name: 'Sanitation & Waste Team A' },
  ];

  const teams: SeedTeam[] = teamTemplates.map((tpl) => ({
    id: deterministicUuid(`maintenance_team:${tpl.key}`),
    key: tpl.key,
    departmentKey: tpl.departmentKey,
    departmentId:
      deptIdByKey.get(tpl.departmentKey) ?? deterministicUuid(`department:${tpl.departmentKey}`),
    name: tpl.name,
  }));

  const teamIdByDept = new Map<DepartmentKey, string>(teams.map((t) => [t.departmentKey, t.id]));

  const accounts: SeedAccount[] = [
    {
      deterministicAuthId: deterministicUuid('auth_user:superadmin@civic.local'),
      email: 'superadmin@civic.local',
      fullName: 'System Super Admin',
      role: 'super_admin',
      departmentKey: null,
      departmentId: null,
      teamId: null,
      syncToUserProfile: false,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:water.reviewer@civic.local'),
      email: 'water.reviewer@civic.local',
      fullName: 'Water & Sanitation Reviewer',
      role: 'reviewer',
      departmentKey: 'water',
      departmentId: deptIdByKey.get('water') ?? null,
      teamId: null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:electricity.reviewer@civic.local'),
      email: 'electricity.reviewer@civic.local',
      fullName: 'Electricity & Lighting Reviewer',
      role: 'reviewer',
      departmentKey: 'electricity',
      departmentId: deptIdByKey.get('electricity') ?? null,
      teamId: null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:roads.reviewer@civic.local'),
      email: 'roads.reviewer@civic.local',
      fullName: 'Roads & Sidewalks Reviewer',
      role: 'reviewer',
      departmentKey: 'roads',
      departmentId: deptIdByKey.get('roads') ?? null,
      teamId: null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:garbage.reviewer@civic.local'),
      email: 'garbage.reviewer@civic.local',
      fullName: 'Garbage & Cleanliness Reviewer',
      role: 'reviewer',
      departmentKey: 'garbage',
      departmentId: deptIdByKey.get('garbage') ?? null,
      teamId: null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:water.crew@civic.local'),
      email: 'water.crew@civic.local',
      fullName: 'Water Crew Lead',
      role: 'maintenance',
      departmentKey: 'water',
      departmentId: deptIdByKey.get('water') ?? null,
      teamId: teamIdByDept.get('water') ?? null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:electricity.crew@civic.local'),
      email: 'electricity.crew@civic.local',
      fullName: 'Electricity Crew Lead',
      role: 'maintenance',
      departmentKey: 'electricity',
      departmentId: deptIdByKey.get('electricity') ?? null,
      teamId: teamIdByDept.get('electricity') ?? null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:roads.crew@civic.local'),
      email: 'roads.crew@civic.local',
      fullName: 'Roads Crew Lead',
      role: 'maintenance',
      departmentKey: 'roads',
      departmentId: deptIdByKey.get('roads') ?? null,
      teamId: teamIdByDept.get('roads') ?? null,
      syncToUserProfile: true,
    },
    {
      deterministicAuthId: deterministicUuid('auth_user:garbage.crew@civic.local'),
      email: 'garbage.crew@civic.local',
      fullName: 'Garbage Crew Lead',
      role: 'maintenance',
      departmentKey: 'garbage',
      departmentId: deptIdByKey.get('garbage') ?? null,
      teamId: teamIdByDept.get('garbage') ?? null,
      syncToUserProfile: true,
    },
  ];

  const complaints: SeedComplaint[] =
    profile === 'demo'
      ? [
          {
            id: deterministicUuid('ticket:demo-received-water'),
            ticketId: deterministicTicketId('ticket:demo-received-water'),
            departmentKey: 'water',
            departmentId: deptIdByKey.get('water') ?? '',
            categoryKey: null,
            categoryId: null,
            severity: null,
            status: 'Received',
            processingStatus: 'Queued',
            needsManualReview: false,
            description: 'انقطاع المياه عن شارع التحرير بالدقي منذ صباح اليوم.',
            lat: 30.0385,
            lon: 31.2119,
            addressText: 'شارع التحرير - الدقي - الجيزة',
            citizenName: 'طارق محمود حسن',
            citizenNationalId: '29504110102345',
            recommendations: [],
            assignedTeamId: null,
            declineReason: null,
            completionReport: null,
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-pending-water'),
            ticketId: deterministicTicketId('ticket:demo-pending-water'),
            departmentKey: 'water',
            departmentId: deptIdByKey.get('water') ?? '',
            categoryKey: 'pipe_leak',
            categoryId: catIdByKey.get('pipe_leak') ?? null,
            severity: 'Critical',
            status: 'Pending',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'كسر ماسورة مياه رئيسية أمام مدرسة النيل وتدفق المياه في الشارع.',
            lat: 29.9602,
            lon: 31.2569,
            addressText: 'شارع النيل أمام مدرسة النيل - المعادي',
            citizenName: 'أحمد علي إبراهيم',
            citizenNationalId: '29812345678901',
            recommendations: [
              'Isolate the affected main valve and shut off local supply within 4 hours',
              'Dispatch Water Rapid Repair Team A with dewatering pump and traffic cones',
              'Inspect adjacent road sub-base for erosion before backfilling',
            ],
            assignedTeamId: null,
            declineReason: null,
            completionReport: null,
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-pending-manual-electricity'),
            ticketId: deterministicTicketId('ticket:demo-pending-manual-electricity'),
            departmentKey: 'electricity',
            departmentId: deptIdByKey.get('electricity') ?? '',
            categoryKey: null,
            categoryId: null,
            severity: 'Unclassified',
            status: 'Pending',
            processingStatus: 'Failed',
            needsManualReview: true,
            description: 'كابلات مكشوفة في عمود إنارة بشارع عباس العقاد تحتاج فحص فوري.',
            lat: 30.0581,
            lon: 31.3372,
            addressText: 'شارع عباس العقاد - مدينة نصر',
            citizenName: 'سارة عادل مصطفى',
            citizenNationalId: '29608150104567',
            recommendations: [],
            assignedTeamId: null,
            declineReason: null,
            completionReport: null,
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-approved-roads'),
            ticketId: deterministicTicketId('ticket:demo-approved-roads'),
            departmentKey: 'roads',
            departmentId: deptIdByKey.get('roads') ?? '',
            categoryKey: 'pothole',
            categoryId: catIdByKey.get('pothole') ?? null,
            severity: 'High',
            status: 'Approved',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'حفرة عميقة في منتصف الطريق تسبب أعطال للسيارات عند مدخل الكوبري.',
            lat: 30.0715,
            lon: 31.2241,
            addressText: 'مدخل كوبري 15 مايو - الزمالك',
            citizenName: 'كريم شريف فؤاد',
            citizenNationalId: '29203210105678',
            recommendations: [
              'Place reflective safety barriers around the pothole immediately',
              'Assign Roads & Drainage Team A for hot-mix asphalt patching',
            ],
            assignedTeamId: null,
            declineReason: null,
            completionReport: null,
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-in-progress-electricity'),
            ticketId: deterministicTicketId('ticket:demo-in-progress-electricity'),
            departmentKey: 'electricity',
            departmentId: deptIdByKey.get('electricity') ?? '',
            categoryKey: 'exposed_wiring',
            categoryId: catIdByKey.get('exposed_wiring') ?? null,
            severity: 'Critical',
            status: 'In Progress',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'صندوق كهرباء مفتوح وأسلاك عارية بجوار محطة مترو حلمية الزيتون.',
            lat: 30.1135,
            lon: 31.3141,
            addressText: 'بجوار محطة مترو حلمية الزيتون - القاهرة',
            citizenName: 'منى سمير عبد الله',
            citizenNationalId: '29411220106789',
            recommendations: [
              'De-energize the distribution box feeder and secure perimeter',
              'Replace damaged insulation and install lockable weatherproof door',
            ],
            assignedTeamId: teamIdByDept.get('electricity') ?? null,
            declineReason: null,
            completionReport: null,
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-verifying-garbage'),
            ticketId: deterministicTicketId('ticket:demo-verifying-garbage'),
            departmentKey: 'garbage',
            departmentId: deptIdByKey.get('garbage') ?? '',
            categoryKey: 'uncollected_trash',
            categoryId: catIdByKey.get('uncollected_trash') ?? null,
            severity: 'Medium',
            status: 'Verifying',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'تراكم مخلفات وقمامة منذ أربعة أيام بجوار السوق التجاري.',
            lat: 30.0865,
            lon: 31.3292,
            addressText: 'شارع الحجاز - مصر الجديدة',
            citizenName: 'يوسف هشام نبيل',
            citizenNationalId: '30001050107890',
            recommendations: [
              'Deploy loader and compactor truck for full site clearance',
              'Sanitize surrounding sidewalk and restore waste containers',
            ],
            assignedTeamId: teamIdByDept.get('garbage') ?? null,
            declineReason: null,
            completionReport:
              'Site cleared with compactor truck, debris removed, and bins disinfected.',
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-done-water'),
            ticketId: deterministicTicketId('ticket:demo-done-water'),
            departmentKey: 'water',
            departmentId: deptIdByKey.get('water') ?? '',
            categoryKey: 'sewage_overflow',
            categoryId: catIdByKey.get('sewage_overflow') ?? null,
            severity: 'High',
            status: 'Done',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'طفح صرف صحي أمام مستشفى الدمرداش يعيق حركة المرضى.',
            lat: 30.0762,
            lon: 31.2775,
            addressText: 'شارع رمسيس أمام مستشفى الدمرداش',
            citizenName: 'نادية حسين كامل',
            citizenNationalId: '28907190108901',
            recommendations: [
              'Jet-clear blocked sewer lateral and pump standing wastewater',
              'Disinfect pedestrian walkway and verify manhole cover seal',
            ],
            assignedTeamId: teamIdByDept.get('water') ?? null,
            declineReason: null,
            completionReport: 'Sewer line jetted and cleared; walkway washed and disinfected.',
            rejectionNote: null,
          },
          {
            id: deterministicUuid('ticket:demo-declined-roads'),
            ticketId: deterministicTicketId('ticket:demo-declined-roads'),
            departmentKey: 'roads',
            departmentId: deptIdByKey.get('roads') ?? '',
            categoryKey: null,
            categoryId: null,
            severity: null,
            status: 'Declined',
            processingStatus: 'Completed',
            needsManualReview: false,
            description: 'يوجد عمود إنارة معطل ومظلم في الشارع الجانبي ولا توجد إضاءة.',
            lat: 30.0491,
            lon: 31.2005,
            addressText: 'شارع السودان - المهندسين',
            citizenName: 'وليد فتحي جابر',
            citizenNationalId: '29109080109012',
            recommendations: [],
            assignedTeamId: null,
            declineReason:
              'Complaint describes a broken streetlight, which belongs to Electricity & Street Lighting rather than Roads & Sidewalks.',
            completionReport: null,
            rejectionNote: null,
          },
        ]
      : [];

  return {
    profile,
    departments,
    categories,
    teams,
    accounts,
    complaints,
  };
}

function parseCliArgs(argv: readonly string[]): {
  help: boolean;
  dryRun: boolean;
  profile: SeedProfile;
} {
  const help = argv.includes('--help') || argv.includes('-h');
  const dryRun = argv.includes('--dry-run');

  let rawProfile = 'minimal';
  const eq = argv.find((a) => a.startsWith('--profile='));
  if (eq) {
    rawProfile = eq.slice('--profile='.length).trim();
  } else {
    const idx = argv.indexOf('--profile');
    const next = idx >= 0 ? argv[idx + 1] : undefined;
    if (next && !next.startsWith('--')) {
      rawProfile = next.trim();
    }
  }

  if (rawProfile !== 'minimal' && rawProfile !== 'demo') {
    throw new Error(`Invalid --profile '${rawProfile}'. Expected: minimal | demo.`);
  }

  return {
    help,
    dryRun,
    profile: rawProfile,
  };
}

function printHelp(): void {
  console.log(`Usage: bun run scripts/seed.ts [options]

Idempotently seeds Supabase Auth staff accounts and Postgres reference/demo data
using deterministic SHA-256 UUIDs.

Options:
  --profile=<minimal|demo>   minimal = taxonomy + teams + staff accounts (default)
                             demo    = minimal + sample complaints across all statuses
  --dry-run                  Print deterministic seed plan without touching Auth or Postgres
  --help, -h                 Show this help message
`);
}

function printDryRunSummary(plan: SeedPlan): void {
  const dryEnv = tryLoadScriptEnv();
  console.log(`[DRY-RUN] Seed plan (profile=${plan.profile}, CCS_ENV=${dryEnv.mode})`);
  console.log(
    `  Supabase URL: ${dryEnv.supabaseUrl} (secret key: ${dryEnv.hasSupabaseSecretKey ? 'set' : 'unset'})`,
  );
  console.log(
    `  Database URL: ${dryEnv.hasDatabaseUrl ? 'configured' : 'unset (dry-run preview)'}`,
  );
  console.log(`  Seed password source: ${dryEnv.seedPasswordSource}`);

  console.log(`\n1. Departments (${plan.departments.length}):`);
  for (const dept of plan.departments) {
    console.log(`   - ${dept.key} | ${dept.nameEn} | ${dept.id}`);
  }

  console.log(`\n2. Categories (${plan.categories.length}):`);
  for (const cat of plan.categories) {
    console.log(`   - ${cat.departmentKey}.${cat.key} | ${cat.nameEn} | ${cat.id}`);
  }

  console.log(`\n3. Maintenance Teams (${plan.teams.length}):`);
  for (const team of plan.teams) {
    console.log(`   - ${team.key} (${team.departmentKey}) | ${team.name} | ${team.id}`);
  }

  console.log(`\n4. Seeded Accounts (${plan.accounts.length}):`);
  for (const account of plan.accounts) {
    const scope = account.departmentKey ? `dept=${account.departmentKey}` : 'global';
    console.log(
      `   - ${account.email} | role=${account.role} | ${scope} | id=${account.deterministicAuthId}`,
    );
  }

  console.log(`\n5. Demo Complaints (${plan.complaints.length}):`);
  for (const ticket of plan.complaints) {
    console.log(
      `   - ${ticket.ticketId} | status=${ticket.status} | processing=${ticket.processingStatus} | dept=${ticket.departmentKey} | severity=${ticket.severity ?? 'null'} | manual=${String(ticket.needsManualReview)}`,
    );
  }
}

async function upsertAuthAccount(
  supabase: AdminSupabaseClient,
  account: SeedAccount,
  password: string,
): Promise<string> {
  const appMetadata = {
    role: account.role,
    department: account.departmentKey,
    team_id: account.teamId,
    is_active: true,
  };
  const userMetadata = {
    full_name: account.fullName,
    role: account.role,
    department: account.departmentKey,
    team_id: account.teamId,
  };

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(`Supabase Auth listUsers failed: ${error.message}`);
    }
    const users = data.users ?? [];
    const hit = users.find((u) => (u.email ?? '').toLowerCase() === account.email.toLowerCase());
    if (hit) {
      const { data: updated, error: updateErr } = await supabase.auth.admin.updateUserById(hit.id, {
        password,
        email_confirm: true,
        app_metadata: appMetadata,
        user_metadata: userMetadata,
      });
      if (updateErr || !updated.user) {
        throw new Error(`Failed updating Auth user ${account.email}: ${updateErr?.message}`);
      }
      return updated.user.id;
    }
    if (users.length < 200) {
      break;
    }
  }

  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: account.email,
    password,
    email_confirm: true,
    app_metadata: appMetadata,
    user_metadata: userMetadata,
  });
  if (createErr || !created.user) {
    throw new Error(`Failed creating Auth user ${account.email}: ${createErr?.message}`);
  }
  return created.user.id;
}

const REQUIRED_V1_TABLES = [
  'department',
  'category',
  'maintenance_team',
  'user_profile',
  'ticket',
  'job',
  'audit_log',
] as const;

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const plan = buildSeedPlan(args.profile);

  if (args.dryRun) {
    printDryRunSummary(plan);
    return;
  }

  const env = loadScriptEnv();
  const supabase = createSupabaseAdminClient(env);

  console.log(`Seeding CCS (${plan.profile}) in CCS_ENV=${env.mode}...`);

  const authIdByEmail = new Map<string, string>();
  for (const account of plan.accounts) {
    const authId = await upsertAuthAccount(supabase, account, env.seedPassword);
    authIdByEmail.set(account.email, authId);
    console.log(`  + [auth.users] ${account.email} (${account.role}) -> ${authId}`);
  }

  const sql = new SQL(env.databaseUrl);
  try {
    const existingTables = await sql<{ table_name: string }[]>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
    `;
    const tableSet = new Set(existingTables.map((row) => row.table_name));
    const missing = REQUIRED_V1_TABLES.filter((tbl) => !tableSet.has(tbl));
    if (missing.length > 0) {
      throw new Error(
        `Postgres v1 MVP schema incomplete (missing: ${missing.join(', ')}). Run Alembic migrations in apps/backend/alembic/ first.`,
      );
    }

    await sql.begin(async (tx) => {
      for (const dept of plan.departments) {
        await tx`
          INSERT INTO department (id, key, name_en, name_ar)
          VALUES (${dept.id}::uuid, ${dept.key}, ${dept.nameEn}, ${dept.nameAr})
          ON CONFLICT (key) DO UPDATE SET
            name_en = EXCLUDED.name_en,
            name_ar = EXCLUDED.name_ar
        `;
      }

      for (const cat of plan.categories) {
        await tx`
          INSERT INTO category (id, key, department_id, name_en, name_ar)
          VALUES (
            ${cat.id}::uuid,
            ${cat.key},
            (SELECT id FROM department WHERE key = ${cat.departmentKey}),
            ${cat.nameEn},
            ${cat.nameAr}
          )
          ON CONFLICT (key) DO UPDATE SET
            department_id = EXCLUDED.department_id,
            name_en = EXCLUDED.name_en,
            name_ar = EXCLUDED.name_ar
        `;
      }

      for (const team of plan.teams) {
        await tx`
          INSERT INTO maintenance_team (id, department_id, name)
          VALUES (
            ${team.id}::uuid,
            (SELECT id FROM department WHERE key = ${team.departmentKey}),
            ${team.name}
          )
          ON CONFLICT (id) DO UPDATE SET
            department_id = EXCLUDED.department_id,
            name = EXCLUDED.name
        `;
      }

      for (const account of plan.accounts) {
        if (!account.syncToUserProfile) {
          continue;
        }
        const authId = authIdByEmail.get(account.email) ?? account.deterministicAuthId;
        await tx`
          INSERT INTO user_profile (id, role, department_id, team_id, is_active)
          VALUES (
            ${authId}::uuid,
            ${account.role},
            (SELECT id FROM department WHERE key = ${account.departmentKey}),
            ${account.teamId}::uuid,
            true
          )
          ON CONFLICT (id) DO UPDATE SET
            role = EXCLUDED.role,
            department_id = EXCLUDED.department_id,
            team_id = EXCLUDED.team_id,
            is_active = true
        `;
      }

      for (const ticket of plan.complaints) {
        await tx`
          INSERT INTO ticket (
            id,
            ticket_id,
            department_id,
            category_id,
            severity,
            status,
            needs_manual_review,
            description,
            lat,
            lon,
            address_text,
            citizen_name,
            citizen_national_id,
            recommendations,
            assigned_team_id,
            decline_reason,
            completion_report,
            rejection_note,
            rag_context
          )
          VALUES (
            ${ticket.id}::uuid,
            ${ticket.ticketId},
            (SELECT id FROM department WHERE key = ${ticket.departmentKey}),
            ${ticket.categoryKey !== null ? tx`(SELECT id FROM category WHERE key = ${ticket.categoryKey})` : null},
            ${ticket.severity},
            ${ticket.status},
            ${ticket.needsManualReview},
            ${ticket.description},
            ${ticket.lat},
            ${ticket.lon},
            ${ticket.addressText},
            ${ticket.citizenName},
            ${ticket.citizenNationalId},
            ${JSON.stringify(ticket.recommendations)}::jsonb,
            ${ticket.assignedTeamId}::uuid,
            ${ticket.declineReason},
            ${ticket.completionReport},
            ${ticket.rejectionNote},
            NULL
          )
          ON CONFLICT (ticket_id) DO NOTHING
        `;

        const jobId = deterministicUuid(`job:${ticket.ticketId}`);
        await tx`
          INSERT INTO job (id, ticket_id, status, attempts)
          VALUES (
            ${jobId}::uuid,
            (SELECT id FROM ticket WHERE ticket_id = ${ticket.ticketId}),
            ${ticket.processingStatus},
            ${ticket.processingStatus === 'Failed' ? 2 : ticket.processingStatus === 'Completed' ? 1 : 0}
          )
          ON CONFLICT (id) DO NOTHING
        `;

        const auditId = deterministicUuid(`audit:${ticket.ticketId}:seed`);
        await tx`
          INSERT INTO audit_log (id, actor_id, ticket_id, from_status, to_status, note)
          VALUES (
            ${auditId}::uuid,
            'system',
            (SELECT id FROM ticket WHERE ticket_id = ${ticket.ticketId}),
            NULL,
            ${ticket.status},
            'Seeded demo complaint'
          )
          ON CONFLICT (id) DO NOTHING
        `;
      }
    });

    console.log(
      `Seeded ${plan.departments.length} departments, ${plan.categories.length} categories, ${plan.teams.length} teams, ${plan.accounts.length} auth users, and ${plan.complaints.length} demo complaints.`,
    );
  } finally {
    await sql.close();
  }
}

main().catch((err) => {
  console.error(`seed failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
