import type { Quantity } from '../types/aerospace.ts';

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isQuantity(value: unknown): value is Quantity {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<Quantity>;
  return (
    isFiniteNumber(candidate.value) &&
    typeof candidate.unit === 'string' &&
    candidate.unit.trim().length > 0
  );
}

export function cloneQuantity(quantity: Quantity): Quantity {
  return { value: quantity.value, unit: quantity.unit };
}

export function formatQuantity(quantity: Quantity, fractionDigits = 0): string {
  const formatted = quantity.value.toLocaleString(undefined, {
    maximumFractionDigits: fractionDigits
  });
  return `${formatted} ${quantity.unit}`;
}

export function unitsMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}
