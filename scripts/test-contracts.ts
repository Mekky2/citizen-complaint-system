import { SQL } from 'bun';
import { defineStaffAbility } from '../packages/core/src/policies/index.ts';
import { API_ROUTES } from '../packages/core/src/routing/index.ts';
import {
  ComplaintResponseSchema,
  DepartmentOptionSchema,
  ErrorEnvelopeSchema,
  MaintenanceTaskSchema,
  MaintenanceTeamSchema,
  QueueStatsSchema,
  TicketDetailSchema,
  TicketSummarySchema,
  TrackingResponseSchema,
  UserProfileSchema,
} from '../packages/core/src/schemas/index.ts';
import { loadScriptEnv } from './lib/scriptEnv';

function parseArrayWith<T>(
  schema: { parse: (input: unknown) => T },
  raw: unknown,
  label: string,
): T[] {
  if (!Array.isArray(raw)) {
    throw new Error(`${label}: expected JSON array`);
  }
  return raw.map((item) => schema.parse(item));
}

async function signInSupabaseUser(
  supabaseUrl: string,
  publishableKey: string,
  email: string,
  password: string,
): Promise<string> {
  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(
      `Supabase Auth sign-in failed for ${email}: HTTP ${response.status} (${errText})`,
    );
  }

  const payload = (await response.json()) as { access_token?: unknown };
  if (typeof payload.access_token !== 'string' || payload.access_token.length === 0) {
    throw new Error(`Supabase Auth sign-in returned no access_token for ${email}`);
  }
  return payload.access_token;
}

async function fetchJson(
  url: string,
  init: RequestInit = {},
): Promise<{ status: number; body: unknown }> {
  const response = await fetch(url, init);
  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0) {
    body = JSON.parse(text);
  }
  return { status: response.status, body };
}

function assertStatus(actual: number, expected: number, label: string, body: unknown): void {
  if (actual !== expected) {
    throw new Error(
      `${label}: expected HTTP ${expected}, got HTTP ${actual}: ${JSON.stringify(body)}`,
    );
  }
}

function assertTrue(condition: boolean, label: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${label}`);
  }
}

async function main(): Promise<void> {
  const env = loadScriptEnv();
  if (!env.supabasePublishableKey) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required in .env to run live contract verification.',
    );
  }

  const sql = new SQL(env.databaseUrl);
  let createdTicketCode: string | null = null;

  try {
    // 1. System & health routes (no secrets exposed)
    const rootRes = await fetchJson(`${env.apiOrigin}/`);
    assertStatus(rootRes.status, 200, 'GET /', rootRes.body);
    const healthRes = await fetchJson(`${env.apiOrigin}/health`);
    assertStatus(healthRes.status, 200, 'GET /health', healthRes.body);
    const detailsRes = await fetchJson(`${env.apiOrigin}/healths/details`);
    assertStatus(detailsRes.status, 200, 'GET /healths/details', detailsRes.body);

    // 2. Public citizen portal routes validated with @ccs/core/schemas
    const deptsRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.departments}`);
    assertStatus(deptsRes.status, 200, 'GET /api/v1/departments', deptsRes.body);
    const departments = parseArrayWith(
      DepartmentOptionSchema,
      deptsRes.body,
      'GET /api/v1/departments',
    );
    assertTrue(departments.length === 4, 'GET /api/v1/departments returns 4 departments');

    const submitRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.complaints}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        authority: 'water',
        description:
          'Major water pipe burst flooding the entire street in front of Al-Nasr school since morning.',
        location: {
          lat: 30.0444,
          lon: 31.2357,
          address_text: 'Al-Nasr St, Cairo',
        },
        citizen: {
          name: 'Contract Verification Citizen',
          national_id: '29801010101234',
        },
        attachments: [],
      }),
    });
    assertStatus(submitRes.status, 201, 'POST /api/v1/complaints', submitRes.body);
    const createdComplaint = ComplaintResponseSchema.parse(submitRes.body);
    createdTicketCode = createdComplaint.ticket_id;

    const trackingRes = await fetchJson(
      `${env.apiOrigin}${API_ROUTES.tracking(createdComplaint.ticket_id)}`,
    );
    assertStatus(trackingRes.status, 200, 'GET /api/v1/tracking/:ticketId', trackingRes.body);
    const tracked = TrackingResponseSchema.parse(trackingRes.body);
    assertTrue(
      tracked.ticket_id === createdComplaint.ticket_id,
      'Tracked ticket_id matches submitted ticket_id',
    );

    const missingTrackRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.tracking('ZZZZZZZZ')}`);
    assertStatus(
      missingTrackRes.status,
      404,
      'GET /api/v1/tracking/ZZZZZZZZ',
      missingTrackRes.body,
    );
    ErrorEnvelopeSchema.parse(missingTrackRes.body);

    // 3. Sign in seeded staff accounts directly against Supabase Local Auth
    const waterReviewerJwt = await signInSupabaseUser(
      env.supabaseUrl,
      env.supabasePublishableKey,
      'water.reviewer@civic.local',
      env.seedPassword,
    );
    const elecReviewerJwt = await signInSupabaseUser(
      env.supabaseUrl,
      env.supabasePublishableKey,
      'electricity.reviewer@civic.local',
      env.seedPassword,
    );
    const waterCrewJwt = await signInSupabaseUser(
      env.supabaseUrl,
      env.supabasePublishableKey,
      'water.crew@civic.local',
      env.seedPassword,
    );

    const waterRevHeaders = { Authorization: `Bearer ${waterReviewerJwt}` };
    const elecRevHeaders = { Authorization: `Bearer ${elecReviewerJwt}` };
    const waterCrewHeaders = { Authorization: `Bearer ${waterCrewJwt}` };

    // 4. Reviewer profile + CASL RBAC + backend 403 parity
    const revMeRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffMe}`, {
      headers: waterRevHeaders,
    });
    assertStatus(revMeRes.status, 200, 'GET /api/v1/staff/me (water.reviewer)', revMeRes.body);
    const revProfile = UserProfileSchema.parse(revMeRes.body);
    assertTrue(revProfile.role === 'reviewer', 'water.reviewer maps to role=reviewer');
    assertTrue(revProfile.department_key === 'water', 'water.reviewer scoped to water');

    const revAbility = defineStaffAbility(revProfile);
    assertTrue(revAbility.can('read', 'DepartmentQueue'), 'CASL allows reviewer queue read');
    assertTrue(!revAbility.can('read', 'MaintenanceTask'), 'CASL denies reviewer maintenance read');

    const revMaintDenied = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffMaintenanceTasks}`, {
      headers: waterRevHeaders,
    });
    assertStatus(
      revMaintDenied.status,
      403,
      'GET /api/v1/staff/maintenance/tasks (reviewer denied)',
      revMaintDenied.body,
    );
    ErrorEnvelopeSchema.parse(revMaintDenied.body);

    // 5. Reviewer queue stats, tickets list, ticket detail, teams, and LLM usage
    const statsRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffTicketStats}`, {
      headers: waterRevHeaders,
    });
    assertStatus(statsRes.status, 200, 'GET /api/v1/staff/tickets/stats', statsRes.body);
    QueueStatsSchema.parse(statsRes.body);

    const waterTicketsRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffTickets}`, {
      headers: waterRevHeaders,
    });
    assertStatus(waterTicketsRes.status, 200, 'GET /api/v1/staff/tickets', waterTicketsRes.body);
    const waterTickets = parseArrayWith(
      TicketSummarySchema,
      waterTicketsRes.body,
      'GET /api/v1/staff/tickets',
    );
    assertTrue(waterTickets.length > 0, 'Seeded water tickets present');

    const firstWaterTicket = waterTickets[0];
    if (firstWaterTicket) {
      const detailRes = await fetchJson(
        `${env.apiOrigin}${API_ROUTES.staffTicketById(firstWaterTicket.ticket_id)}`,
        { headers: waterRevHeaders },
      );
      assertStatus(detailRes.status, 200, 'GET /api/v1/staff/tickets/:id', detailRes.body);
      TicketDetailSchema.parse(detailRes.body);
    }

    const teamsRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffTeams}`, {
      headers: waterRevHeaders,
    });
    assertStatus(teamsRes.status, 200, 'GET /api/v1/staff/teams', teamsRes.body);
    const teams = parseArrayWith(MaintenanceTeamSchema, teamsRes.body, 'GET /api/v1/staff/teams');
    assertTrue(teams.length > 0, 'Seeded water maintenance team present');

    const llmUsageRes = await fetchJson(`${env.apiOrigin}/api/v1/admin/llm-usage`, {
      headers: waterRevHeaders,
    });
    assertStatus(llmUsageRes.status, 200, 'GET /api/v1/admin/llm-usage', llmUsageRes.body);

    // Cross-department isolation: water.reviewer cannot view electricity ticket
    const elecTicketsRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffTickets}`, {
      headers: elecRevHeaders,
    });
    assertStatus(
      elecTicketsRes.status,
      200,
      'GET /api/v1/staff/tickets (electricity.reviewer)',
      elecTicketsRes.body,
    );
    const elecTickets = parseArrayWith(
      TicketSummarySchema,
      elecTicketsRes.body,
      'GET /api/v1/staff/tickets (electricity.reviewer)',
    );
    if (elecTickets[0]) {
      const crossDeptRes = await fetchJson(
        `${env.apiOrigin}${API_ROUTES.staffTicketById(elecTickets[0].ticket_id)}`,
        { headers: waterRevHeaders },
      );
      assertStatus(
        crossDeptRes.status,
        403,
        'Cross-department ticket detail denied',
        crossDeptRes.body,
      );
      ErrorEnvelopeSchema.parse(crossDeptRes.body);
    }

    // 6. Maintenance crew profile + CASL RBAC + tasks list + reviewer queue 403 parity
    const crewMeRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffMe}`, {
      headers: waterCrewHeaders,
    });
    assertStatus(crewMeRes.status, 200, 'GET /api/v1/staff/me (water.crew)', crewMeRes.body);
    const crewProfile = UserProfileSchema.parse(crewMeRes.body);
    assertTrue(crewProfile.role === 'maintenance', 'water.crew maps to role=maintenance');

    const crewAbility = defineStaffAbility(crewProfile);
    assertTrue(crewAbility.can('read', 'MaintenanceTask'), 'CASL allows crew maintenance read');
    assertTrue(!crewAbility.can('read', 'DepartmentQueue'), 'CASL denies crew queue read');

    const crewQueueDenied = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffTickets}`, {
      headers: waterCrewHeaders,
    });
    assertStatus(
      crewQueueDenied.status,
      403,
      'GET /api/v1/staff/tickets (crew denied)',
      crewQueueDenied.body,
    );
    ErrorEnvelopeSchema.parse(crewQueueDenied.body);

    const crewTasksRes = await fetchJson(`${env.apiOrigin}${API_ROUTES.staffMaintenanceTasks}`, {
      headers: waterCrewHeaders,
    });
    assertStatus(
      crewTasksRes.status,
      200,
      'GET /api/v1/staff/maintenance/tasks',
      crewTasksRes.body,
    );
    parseArrayWith(MaintenanceTaskSchema, crewTasksRes.body, 'GET /api/v1/staff/maintenance/tasks');

    console.log(
      `[PASS] Live contract verification succeeded (departments=${departments.length}, waterTickets=${waterTickets.length}, teams=${teams.length}, createdTicket=${createdTicketCode}).`,
    );
  } finally {
    if (createdTicketCode) {
      await sql`DELETE FROM tickets WHERE ticket_code = ${createdTicketCode}`;
    }
    await sql.close();
  }
}

await main();
