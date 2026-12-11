import type { CatalogueRecord } from '../../types/aerospace.ts';
import type {
  CockpitEra,
  CockpitStyle,
  EngineMount,
  GearLayout,
  IntakeStyle,
  PartGeometryKind,
  PartShape,
  TailLayout,
  WingPlanform,
  WingPosition
} from './parametricGeometry.ts';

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
  const text = (key: string): string | undefined => {
    const value = record.engineeringProperties[key];
    return typeof value === 'string' ? value : undefined;
  };
  const flag = (key: string): boolean | undefined => {
    const value = record.engineeringProperties[key];
    return typeof value === 'boolean' ? value : undefined;
  };
  const cockpitStyles: CockpitStyle[] = ['bubble', 'framed', 'side-by-side', 'tandem', 'flat-windscreen'];
  const cockpitEras: CockpitEra[] = ['ww2', 'jet', 'modern'];
  const tailLayouts: TailLayout[] = [
    'conventional', 't-tail', 'v-tail', 'cruciform', 'twin-fin', 'none'
  ];
  const planforms: WingPlanform[] = ['linear', 'elliptical', 'delta', 'ogee'];
  const intakes: IntakeStyle[] = ['chin', 'nose', 'side', 'none'];
  const gearLayouts: GearLayout[] = ['tricycle', 'taildragger'];
  const wingPositions: WingPosition[] = ['low', 'mid', 'high'];
  const engineMounts: EngineMount[] = [
    'buried', 'wing-pylon', 'tail-mounted', 'fuselage-side', 'nose'
  ];
  const oneOf = <T,>(allowed: readonly T[], value: string | undefined): T | undefined =>
    (allowed.includes(value as T) ? (value as T) : undefined);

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
    ...(oneOf(tailLayouts, text('tailLayout')) !== undefined
      ? { layout: oneOf(tailLayouts, text('tailLayout')) }
      : {}),
    ...(record.engineeringProperties.bogie === true ? { bogie: true } : {}),
    ...(number('bogieAxles') !== undefined ? { bogieAxles: number('bogieAxles') } : {}),
    ...(record.engineeringProperties.winglets === true ? { winglets: true } : {}),
    ...(oneOf(planforms, text('planform')) !== undefined
      ? { planform: oneOf(planforms, text('planform')) }
      : {}),
    ...(oneOf(intakes, text('intake')) !== undefined
      ? { intake: oneOf(intakes, text('intake')) }
      : {}),
    ...(oneOf(gearLayouts, text('gearLayout')) !== undefined
      ? { gearLayout: oneOf(gearLayouts, text('gearLayout')) }
      : {}),
    ...(oneOf(wingPositions, text('wingPosition')) !== undefined
      ? { wingPosition: oneOf(wingPositions, text('wingPosition')) }
      : {}),
    ...(oneOf(engineMounts, text('engineMount')) !== undefined
      ? { engineMount: oneOf(engineMounts, text('engineMount')) }
      : {}),
    ...(flag('slats') !== undefined ? { slats: flag('slats') } : {}),
    ...(flag('spoilers') !== undefined ? { spoilers: flag('spoilers') } : {}),
    ...(flag('hardpoints') !== undefined ? { hardpoints: flag('hardpoints') } : {}),
    ...(flag('canards') !== undefined ? { canards: flag('canards') } : {}),
    ...(flag('contraRotating') !== undefined ? { contraRotating: flag('contraRotating') } : {}),
    ...(flag('ventralFins') !== undefined ? { ventralFins: flag('ventralFins') } : {}),
    ...(cockpitStyles.includes(text('canopyStyle') as CockpitStyle)
      ? { canopyStyle: text('canopyStyle') as CockpitStyle }
      : {}),
    ...(number('seatCount') !== undefined ? { seatCount: number('seatCount') } : {}),
    ...(cockpitEras.includes(text('era') as CockpitEra)
      ? { era: text('era') as CockpitEra }
      : {}),
    ...(number('glassTint') !== undefined ? { glassTint: number('glassTint') } : {}),
    ...(flag('hud') !== undefined ? { hud: flag('hud') } : {})
  };
}
