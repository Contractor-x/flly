/**
 * Render-facing contract between the aircraft domain model and Three.js.
 *
 * The viewport never reads engineering records directly. It receives plain
 * descriptors and emits instance IDs on selection, so the domain model stays
 * independent of any rendering library.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Transform3D {
  position: Vec3;
  rotation: Vec3;
  scale: Vec3;
}

export interface ViewportComponent {
  instanceId: string;
  geometryUrl?: string;
  transform: Transform3D;
  displayName: string;
  category?: string;
}

export interface ViewportComponentInput {
  instanceId: string;
  displayName: string;
  category?: string;
  geometryUrl?: string;
  position: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

export type GeometrySource =
  | { kind: 'asset'; url: string }
  | { kind: 'fallback'; reason: 'no-asset' | 'invalid-url' };

export type ScenePhase = 'empty' | 'loading' | 'ready' | 'partial';

export interface SceneStatus {
  phase: ScenePhase;
  total: number;
  withAsset: number;
  settled: number;
  failed: number;
}

export const IDENTITY_ROTATION: Readonly<Vec3> = Object.freeze({ x: 0, y: 0, z: 0 });
export const UNIT_SCALE: Readonly<Vec3> = Object.freeze({ x: 1, y: 1, z: 1 });

/**
 * Returns a trimmed URL when it looks like a usable asset reference.
 * Empty strings, whitespace, and javascript: URLs are rejected so a bad
 * catalogue record cannot become an execution path.
 */
export function normalizeGeometryUrl(raw?: string): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  if (/^javascript:/i.test(trimmed)) {
    return undefined;
  }

  return trimmed;
}

export function resolveGeometrySource(component: ViewportComponent): GeometrySource {
  const url = normalizeGeometryUrl(component.geometryUrl);
  if (url) {
    return { kind: 'asset', url };
  }
  return {
    kind: 'fallback',
    reason: typeof component.geometryUrl === 'string' ? 'invalid-url' : 'no-asset'
  };
}

export function createViewportComponent(input: ViewportComponentInput): ViewportComponent {
  return {
    instanceId: input.instanceId,
    displayName: input.displayName,
    category: input.category,
    geometryUrl: normalizeGeometryUrl(input.geometryUrl),
    transform: {
      position: { ...input.position },
      rotation: { ...(input.rotation ?? IDENTITY_ROTATION) },
      scale: { ...(input.scale ?? UNIT_SCALE) }
    }
  };
}

export function createSceneStatus(input: {
  total: number;
  withAsset: number;
  settled: number;
  failed: number;
}): SceneStatus {
  const { total, withAsset, settled, failed } = input;
  const phase: ScenePhase =
    total === 0
      ? 'empty'
      : settled < withAsset
        ? 'loading'
        : failed > 0
          ? 'partial'
          : 'ready';

  return { phase, total, withAsset, settled, failed };
}
