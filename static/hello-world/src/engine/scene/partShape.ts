import type { CatalogueRecord } from '../../types/aerospace.ts';
import type { PartGeometryKind, PartShape, TailLayout } from './parametricGeometry.ts';

/**
 * Translate catalogue engineering properties into render geometry parameters.
 *
 * The render layer reads only these numbers; it never reads mass, coefficients,
 * or any other engineering value from the catalogue.
 */
export function partShapeFromRecord(record: CatalogueRecord): PartShape | undefined {
  const raw = record.engineeringProperties.geometryKind;
  if (typeof raw !== 'string') {
    return undefined;
  }
  const allowed: PartGeometryKind[] = [
    'wing',
    'fuselage',
    'engine',
    'landing-gear',
    'tail',
    'canopy',
    'propeller',
    'fuel',
    'avionics'
  ];
  if (!allowed.includes(raw as PartGeometryKind)) {
    return undefined;
  }

  const number = (key: string, fallback?: number): number | undefined => {
    const value = record.engineeringProperties[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  };

  return {
    kind: raw as PartGeometryKind,
    ...(number('spanM') !== undefined ? { span: number('spanM') } : {}),
    ...(number('rootChordM') !== undefined ? { chord: number('rootChordM') } : {}),
    ...(number('taperRatio') !== undefined ? { taper: number('taperRatio') } : {}),
    ...(number('sweepDeg') !== undefined ? { sweepDeg: number('sweepDeg') } : {}),
    ...(number('dihedralDeg') !== undefined ? { dihedralDeg: number('dihedralDeg') } : {}),
    ...(number('thicknessRatio') !== undefined ? { thickness: number('thicknessRatio') } : {}),
    ...(number('lengthM') !== undefined ? { length: number('lengthM') } : {}),
    ...(number('radiusM') !== undefined ? { radius: number('radiusM') } : {}),
    ...(number('count') !== undefined ? { count: number('count') } : {}),
    ...(number('blades') !== undefined ? { blades: number('blades') } : {}),
    ...(typeof record.engineeringProperties.tailLayout === 'string'
      ? { layout: record.engineeringProperties.tailLayout as TailLayout }
      : {}),
    ...(record.engineeringProperties.bogie === true ? { bogie: true } : {}),
    ...(record.engineeringProperties.winglets === true ? { winglets: true } : {})
  };
}
