export const UI_INTERACTIVE_STATUSES = [
  'idle',
  'pending',
  'working',
  'disabled',
  'success',
  'failure',
] as const;

export type UiInteractiveStatus = (typeof UI_INTERACTIVE_STATUSES)[number];

export const UI_OPERATIONAL_STATES = [
  'idle',
  'bootstrapping',
  'pending',
  'working',
  'disabled',
  'success',
  'failure',
] as const;

export type UiOperationalState = (typeof UI_OPERATIONAL_STATES)[number];
