/**
 * Physical constants used by the engineering core.
 *
 * These are definitional values, not fitted data. Each one is exported so a
 * caller can see exactly which constant a calculation used.
 */

/** Standard gravity, m/s². CGPM conventional value. */
export const STANDARD_GRAVITY = 9.80665;

/** Engineering model identity carried by analysis reports. */
export const ENGINEERING_MODEL_VERSION = 'flly-engineering-1';

/** ISA sea-level temperature, K. */
export const SEA_LEVEL_TEMPERATURE_K = 288.15;

/** ISA sea-level pressure, Pa. */
export const SEA_LEVEL_PRESSURE_PA = 101325;

/** ISA tropospheric temperature lapse rate, K/m (positive magnitude). */
export const TEMPERATURE_LAPSE_K_PER_M = 0.0065;

/** Specific gas constant for dry air, J/(kg·K). */
export const SPECIFIC_GAS_CONSTANT_AIR = 287.05287;

/** ISA tropopause altitude, m. */
export const TROPOPAUSE_ALTITUDE_M = 11000;

/** Ratio of specific heats for air. */
export const HEAT_CAPACITY_RATIO = 1.4;

/** Thin-airfoil lift-curve slope, per radian. */
export const THIN_AIRFOIL_LIFT_SLOPE_PER_RAD = 2 * Math.PI;

/** Oswald span efficiency assumed for the current model, dimensionless. */
export const DEFAULT_OSWALD_EFFICIENCY = 0.85;
