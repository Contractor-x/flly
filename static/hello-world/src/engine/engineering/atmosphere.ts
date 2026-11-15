import {
  HEAT_CAPACITY_RATIO,
  SEA_LEVEL_PRESSURE_PA,
  SEA_LEVEL_TEMPERATURE_K,
  SPECIFIC_GAS_CONSTANT_AIR,
  STANDARD_GRAVITY,
  TEMPERATURE_LAPSE_K_PER_M,
  TROPOPAUSE_ALTITUDE_M
} from './constants.ts';
import { issue, type EngineeringIssue } from './result.ts';

/**
 * International Standard Atmosphere, troposphere only.
 *
 * The model is valid from 0 m to 11,000 m. Above the tropopause the caller
 * receives an error rather than an extrapolated density, because this engine
 * has no stratospheric model yet.
 */

export interface AtmosphereState {
  altitudeM: number;
  temperatureK: number;
  pressurePa: number;
  densityKgM3: number;
  speedOfSoundMs: number;
}

export type AtmosphereResult =
  | { ok: true; state: AtmosphereState }
  | { ok: false; issue: EngineeringIssue };

export function standardAtmosphere(altitudeM: number): AtmosphereResult {
  if (typeof altitudeM !== 'number' || !Number.isFinite(altitudeM)) {
    return {
      ok: false,
      issue: issue(
        'invalid-altitude',
        'error',
        'Altitude must be a finite number of metres.'
      )
    };
  }

  if (altitudeM < 0) {
    return {
      ok: false,
      issue: issue(
        'altitude-below-sea-level',
        'error',
        `Altitude ${altitudeM} m is below the supported ISA range (0 m to ${TROPOPAUSE_ALTITUDE_M} m).`
      )
    };
  }

  if (altitudeM > TROPOPAUSE_ALTITUDE_M) {
    return {
      ok: false,
      issue: issue(
        'altitude-above-troposphere',
        'error',
        `Altitude ${altitudeM} m is above the supported ISA troposphere (0 m to ${TROPOPAUSE_ALTITUDE_M} m).`
      )
    };
  }

  const temperatureK = SEA_LEVEL_TEMPERATURE_K - TEMPERATURE_LAPSE_K_PER_M * altitudeM;
  const pressurePa =
    SEA_LEVEL_PRESSURE_PA *
    Math.pow(
      temperatureK / SEA_LEVEL_TEMPERATURE_K,
      STANDARD_GRAVITY / (TEMPERATURE_LAPSE_K_PER_M * SPECIFIC_GAS_CONSTANT_AIR)
    );
  const densityKgM3 = pressurePa / (SPECIFIC_GAS_CONSTANT_AIR * temperatureK);
  const speedOfSoundMs = Math.sqrt(HEAT_CAPACITY_RATIO * SPECIFIC_GAS_CONSTANT_AIR * temperatureK);

  return {
    ok: true,
    state: {
      altitudeM,
      temperatureK,
      pressurePa,
      densityKgM3,
      speedOfSoundMs
    }
  };
}
