import type { DiagnosticCategory, DiagnosticSource } from '../../types/aerospace.ts';

/**
 * Stable diagnostic registry.
 *
 * Codes are part of the product contract: saved reports, tests, and the UI all
 * address findings by code. A diagnostic created with an unregistered code
 * fails loudly instead of drifting.
 */

export interface DiagnosticDefinition {
  code: string;
  category: DiagnosticCategory;
  source: DiagnosticSource;
  title: string;
  summary: string;
}

export const DIAGNOSTIC_REGISTRY: readonly DiagnosticDefinition[] = [
  {
    code: 'DIAG-INPUT-01',
    category: 'input',
    source: 'simulation',
    title: 'Simulation input unavailable',
    summary: 'The run was not started because a required engineering input is missing.'
  },
  {
    code: 'DIAG-TAKEOFF-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Runway length exceeded',
    summary: 'The aircraft used the available runway before a valid liftoff condition.'
  },
  {
    code: 'DIAG-TAKEOFF-02',
    category: 'simulation',
    source: 'simulation',
    title: 'Insufficient climb capability',
    summary: 'The aircraft could lift its weight but not sustain the minimum climb rate.'
  },
  {
    code: 'DIAG-CLIMB-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Climb cannot be sustained',
    summary: 'Specific excess power fell below the minimum climb requirement.'
  },
  {
    code: 'DIAG-STALL-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Stall entered',
    summary: 'The wing exhausted its lift margin and the model entered a stalled state.'
  },
  {
    code: 'DIAG-STALL-02',
    category: 'simulation',
    source: 'simulation',
    title: 'Unrecovered stall',
    summary: 'The aircraft reached the ground before recovering from a stall.'
  },
  {
    code: 'DIAG-LANDING-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Hard landing',
    summary: 'Touchdown sink exceeded the model limit.'
  },
  {
    code: 'DIAG-TIME-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Time limit reached',
    summary: 'The run reached its bounded time or step count before a terminal state.'
  },
  {
    code: 'DIAG-CRUISE-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Cruise altitude cannot be held',
    summary: 'Level flight requires more thrust than the installed engines can produce.'
  },
  {
    code: 'DIAG-ENV-01',
    category: 'simulation',
    source: 'simulation',
    title: 'Atmosphere unavailable',
    summary: 'The aircraft left the supported atmosphere range.'
  },
  {
    code: 'DIAG-FLIGHT-00',
    category: 'simulation',
    source: 'simulation',
    title: 'Nominal flight completed',
    summary: 'The aircraft completed the modelled profile inside its limits.'
  },
  {
    code: 'DIAG-LIFT-01',
    category: 'performance',
    source: 'engineering',
    title: 'Lift below weight at the nominal condition',
    summary: 'Modelled lift is lower than the aircraft weight, so level flight is not supported.'
  },
  {
    code: 'DIAG-LIFT-02',
    category: 'performance',
    source: 'engineering',
    title: 'Low lift margin',
    summary: 'The required lift coefficient is within 10% of the wing maximum.'
  },
  {
    code: 'DIAG-THRUST-01',
    category: 'performance',
    source: 'engineering',
    title: 'Thrust below drag at the nominal condition',
    summary: 'Installed thrust cannot overcome drag, so the aircraft cannot hold speed.'
  },
  {
    code: 'DIAG-THRUST-02',
    category: 'performance',
    source: 'engineering',
    title: 'Low thrust-to-weight ratio',
    summary: 'Thrust-to-weight is below the illustrative 0.20 design screen.'
  },
  {
    code: 'DIAG-DRAG-01',
    category: 'performance',
    source: 'engineering',
    title: 'Low lift-to-drag ratio',
    summary: 'The wing is producing lift inefficiently at the nominal condition.'
  },
  {
    code: 'DIAG-MASS-01',
    category: 'configuration',
    source: 'engineering',
    title: 'Mass concentrated in one component',
    summary: 'A single component carries more than 60% of total mass.'
  },
  {
    code: 'DIAG-CONFIG-01',
    category: 'configuration',
    source: 'configuration',
    title: 'Configuration issue',
    summary: 'Assembly validation reported an attachment or catalogue problem.'
  },
  {
    code: 'DIAG-PERF-01',
    category: 'performance',
    source: 'analysis',
    title: 'Takeoff distance close to the runway limit',
    summary: 'The takeoff roll used more than 70% of the available runway.'
  },
  {
    code: 'DIAG-PERF-02',
    category: 'performance',
    source: 'analysis',
    title: 'Touchdown sink close to the limit',
    summary: 'Touchdown sink exceeded 80% of the configured landing limit.'
  },
  {
    code: 'DIAG-PERF-03',
    category: 'performance',
    source: 'analysis',
    title: 'Climb rate below target',
    summary: 'The achieved climb rate was lower than the configured target.'
  }
];

const DEFINITIONS_BY_CODE = new Map(
  DIAGNOSTIC_REGISTRY.map((definition) => [definition.code, definition])
);

export function diagnosticDefinition(code: string): DiagnosticDefinition | undefined {
  return DEFINITIONS_BY_CODE.get(code);
}

export function isRegisteredDiagnosticCode(code: string): boolean {
  return DEFINITIONS_BY_CODE.has(code);
}
