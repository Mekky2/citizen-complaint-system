import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';
import type { UserProfile } from '../schemas';
import { assertNever } from '../types';

export const APP_ACTIONS = [
  'manage',
  'read',
  'create',
  'triage',
  'approve',
  'dismiss',
  'assign',
  'verify',
  'complete',
] as const;
export type AppAction = (typeof APP_ACTIONS)[number];

export const APP_SUBJECTS = [
  'all',
  'DepartmentQueue',
  'Ticket',
  'MaintenanceTask',
  'LlmUsage',
] as const;
export type AppSubject = (typeof APP_SUBJECTS)[number];

export type AppAbility = MongoAbility<[AppAction, AppSubject]>;

export type StaffAbilityProfile = Pick<UserProfile, 'role' | 'department_id' | 'team_id'>;

/**
 * Builds the CASL RBAC ability instance for an authenticated staff user profile.
 * Returns an empty ability when `profile` is null/undefined.
 */
export function defineStaffAbility(profile: StaffAbilityProfile | null | undefined): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (!profile) {
    return build();
  }

  switch (profile.role) {
    case 'maintenance':
      can('read', 'MaintenanceTask');
      can('complete', 'MaintenanceTask');
      break;
    case 'reviewer':
      can('read', 'DepartmentQueue');
      can(['read', 'triage', 'approve', 'dismiss', 'assign', 'verify'], 'Ticket');
      break;
    case 'super_admin':
    case 'admin':
      can('manage', 'all');
      break;
    default:
      return assertNever(profile.role);
  }

  return build();
}
