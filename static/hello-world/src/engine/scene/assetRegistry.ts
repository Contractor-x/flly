import testWingUrl from '../../assets/models/test-wing.glb?url';

/**
 * Asset references are intentionally kept outside engineering records.
 *
 * A catalogue record describes the part; this registry decides which render
 * asset represents it. Components without an entry use procedural fallback
 * geometry, which is expected while the catalogue is still illustrative.
 */
const GEOMETRY_BY_COMPONENT_ID: Readonly<Record<string, string>> = Object.freeze({
  'wing-naca-0012': testWingUrl
});

export function geometryUrlForComponent(componentId: string): string | undefined {
  return GEOMETRY_BY_COMPONENT_ID[componentId];
}
