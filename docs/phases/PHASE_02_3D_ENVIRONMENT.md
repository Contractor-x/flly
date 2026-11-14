# Phase 02 — 3D Environment

Status: **implemented, pending Forge-side verification**

## Objective

Provide a reliable Three.js viewport for aircraft visualisation and inspection,
with a render contract that keeps engineering data independent of the renderer.

## Implemented

### Renderer and scene lifecycle

- Scene, perspective camera, hemisphere and directional lighting.
- Fog and transparent clear colour matching the atmospheric stage.
- Ground grid and coordinate axes, independently toggleable.
- Orbit, pan, and zoom through `OrbitControls`, with screen-space panning.
- Camera reset to a fixed home position and target.
- Responsive resize through `ResizeObserver`.
- WebGL failure fallback drawing with an inline message.

### Render contract

- `src/engine/scene/viewportContract.ts` defines `ViewportComponent`,
  `Transform3D`, geometry-source resolution, URL validation, and scene status.
- `src/engine/scene/aircraftToViewport.ts` adapts aircraft instances to
  descriptors. It is the only translation point from domain data to rendering.
- `src/engine/scene/assetRegistry.ts` maps component IDs to render assets
  without putting asset URLs in engineering records.
- Selection emits the descriptor's stable `instanceId`; every object in an
  instance carries the same ID.

### GLB loading and fallback

- `GLTFLoader` loads registered GLB assets.
- The test wing asset is a generated glTF 2.0 binary containing one indexed,
  normal-bearing mesh.
- Procedural fallback geometry appears immediately for every descriptor, so the
  scene is never blank during loading.
- A failed asset leaves fallback geometry in place and reports a `partial`
  scene status.
- Loaded assets are disposed if they resolve after cancellation or replacement.

### Selection and highlighting

- Pointer selection raycasts against renderable instances only.
- Selected instances receive an amber emissive highlight.
- Selection is shared with the inspector through App state.

### Cleanup

- Geometries, materials (including arrays), textures, controls, renderer,
  canvas, pointer listeners, and the resize observer are disposed.
- Remounting the assembly view produces exactly one canvas.

## Asset and coordinate conventions

Recorded in [`docs/3D_VIEWPORT.md`](3D_VIEWPORT.md):

- Right-handed body frame, `+X` forward, `+Y` up, `+Z` starboard.
- Metres and kilograms.
- GLB, glTF 2.0, Y-up, origin at the attachment reference point.
- No engineering metadata baked into assets.

## Tests

### Node test suite

```sh
cd static/hello-world
corepack pnpm@10.18.0 test
```

Result: **9 passed, 0 failed**

Coverage:

- URL normalisation, including rejection of blank and `javascript:` values.
- Asset resolution versus fallback reasons.
- Independent transform objects and stable instance IDs.
- Scene status transitions: `empty`, `loading`, `ready`, `partial`.
- Test GLB magic, version, chunk layout, mesh/accessor counts, and bounds.

No test-runner download was required; the suite uses Node 24's built-in runner
and type stripping.

### Browser checks

Against `vite preview` in headless Chromium at 1600×1000:

| Check | Result |
|---|---|
| Scene reaches `ready` with 5 components | Pass |
| GLB response `200`, 1 asset loaded | Pass |
| Canvas present exactly once | Pass |
| Canvas click selects an installed part | Pass |
| Axes toggle changes pressed state | Pass |
| Orbit drag changes the rendered view | Pass |
| Wheel zoom changes the rendered view | Pass |
| Camera reset responds | Pass |
| Leaving assembly removes the canvas | Pass |
| Returning remounts one canvas and reaches `ready` | Pass |
| Blocked GLB yields `partial` and fallback geometry | Pass |
| Restoring the asset returns to `ready` | Pass |
| Runtime exceptions during checks | 0 |

## Acceptance status

| Criterion | Status |
|---|---|
| Three.js viewport renders | Pass |
| Camera controls work | Pass |
| Test GLB loads | Pass |
| Missing geometry is handled | Pass |
| Component selection emits stable IDs | Pass |
| Resources are disposed correctly | Pass by implementation and remount check |
| Domain data independent of Three.js | Pass; descriptor boundary |
| Focused tests added | Pass |
| Coordinate and asset conventions documented | Pass |
| Loads inside Forge Custom UI | Not verifiable offline |
| `forge lint` | Blocked by network timeout |

## Known gaps

- Only one GLB asset exists. Other components intentionally use procedural
  fallback geometry until the Phase 03 catalogue provides assets.
- No Draco, Meshopt, or KTX2 decoding is configured.
- The browser interaction checks use a local CDP script rather than a committed
  CI browser suite.
- Three.js still forms a single chunk above Vite's 500 kB warning threshold.
  Code splitting can be revisited when the catalogue grows.
- Forge Custom UI loading remains unverified because Atlassian services are
  unreachable from this environment.

## Changed files

- `src/engine/scene/viewportContract.ts`
- `src/engine/scene/aircraftToViewport.ts`
- `src/engine/scene/assetRegistry.ts`
- `src/engine/scene/Viewport3D.tsx`
- `src/components/workspace/ViewportStage.tsx`
- `src/components/ui/Icon.tsx`
- `src/assets/models/test-wing.glb`
- `scripts/generate-test-glb.mjs`
- `vite.config.js`
- `tests/viewportContract.test.mts`
- `tests/testAsset.test.mts`
- `.eslintrc.cjs`, `package.json`
- `docs/3D_VIEWPORT.md`

## Next phase

Phase 03 — Component catalogue and assembly, after Phase 02 review.
