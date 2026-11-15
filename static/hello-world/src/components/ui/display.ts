import type { ScalarResult } from '../../engine/engineering/result.ts';

/**
 * Presentation helpers for engineering results.
 *
 * Formatting stays in the UI. The engine returns unrounded numbers and an
 * availability state; these helpers turn that into text without inventing a
 * zero for a missing value.
 */

export function formatScalar(result: ScalarResult, fractionDigits = 0): string {
  if (result.status === 'unavailable') {
    return '—';
  }

  return result.value.toLocaleString(undefined, {
    maximumFractionDigits: fractionDigits
  });
}

export function scalarUnit(result: ScalarResult): string {
  return result.status === 'available' && result.unit !== '1' ? result.unit : '';
}

export function scalarTitle(result: ScalarResult): string | undefined {
  return result.status === 'unavailable' ? result.reason : undefined;
}
