# 3D Viewport Conventions

Status: applies to Phase 02.

The viewport is a renderer of aircraft configuration, not a source of
engineering truth. It receives plain descriptors and emits instance IDs; the
authoritative aircraft model never imports Three.js.

## Coordinate frame

FLLY uses a right-handed body frame, rendered with Three.js `Y` up:

| Axis | Direction | Notes |
|---|---|---|
| `+X` | Forward, toward the nose | Fuselage nose sits near `x = +6.5 m`. |
| `+Y` | Up | Ground plane sits near `y = -3.2 m` for presentation only. |
| `+Z` | Starboard (right wing) | Wings span along `±Z`. |

- Units are **metres** and **kilograms** throughout the domain model.
- The origin is the aircraft reference point. Component positions are body-frame
  coordinates in metres.
- Transform rotations are radians. Scale is unitless and defaults to `1`.
- The ground grid and origin axes are presentation helpers. They are not part
  of the aircraft configuration and must not be serialized into it.
- Camera convention follows Three.js: the camera looks down its local `-Z`.

## Render descriptors

`ViewportComponent` is the boundary type:

```ts
interface ViewportComponent {
  instanceId: string;
  geometryUrl?: string;
  transform: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
    scale: { x: number; y: number; z: number };
  };
  displayName: string;
  category?: string;
}
```

- `instanceId` is the stable selection key and is copied onto every Three.js
  object in that instance.
- `geometryUrl` is optional. When absent, empty, or rejected, the viewport
  draws procedural fallback geometry.
- `category` only selects a fallback shape and material. It is not engineering
  data.
- The adapter in `src/engine/scene/aircraftToViewport.ts` is the only place the
  domain configuration is translated.

## Asset registry

Assets are mapped by component ID in
`src/engine/scene/assetRegistry.ts`, not stored on catalogue records.

Current test asset:

| Component ID | Asset | Purpose |
|---|---|---|
| `wing-naca-0012` | `src/assets/models/test-wing.glb` | Exercises GLB loading, selection, and disposal. |

Rules for future assets:

- Use binary GLB, glTF 2.0, Y-up, metres, right-handed.
- Author the mesh in the body frame with `+X` forward and `+Z` starboard.
- Put the origin at the attachment reference point, not the visual centre.
- Do not bake simulation state or engineering metadata into the asset.
- Keep assets small; the catalogue is loaded incrementally per descriptor, not
  as one future-catalogue bundle.
- Prefer one material per asset until a material budget exists.

The test GLB is generated reproducibly by:

```sh
cd static/hello-world
node scripts/generate-test-glb.mjs
```

Vite is configured with `assetsInlineLimit: 1024` so this GLB is emitted as a
real file in the production build rather than inlined as a data URL.

## Loading and fallback behaviour

1. The viewport immediately creates procedural fallback geometry for every
   descriptor, so the scene is never blank while an asset is in flight.
2. If a descriptor has an asset, `GLTFLoader` loads it. On success the fallback
   is disposed and replaced.
3. On failure the fallback remains and the scene reports a `partial` status.
   A failed asset never blocks the rest of the aircraft.
4. Assets are requested only for components currently in the configuration.

Scene status values:

| Phase | Meaning |
|---|---|
| `empty` | No renderable components. |
| `loading` | At least one asset request is outstanding. |
| `ready` | All requested assets loaded, or no assets were requested. |
| `partial` | At least one asset failed; fallback geometry is visible. |

## Camera and controls

- Left drag orbits.
- Right drag pans (`screenSpacePanning` enabled).
- Wheel or pinch zooms.
- The grid and origin axes can be toggled independently.
- Reset returns the camera to the home position and target.
- Controls use damping; no animation-frame delta is used as simulation time.

## Cleanup

On unmount or component replacement the viewport disposes:

- Geometries.
- Materials, including material arrays.
- Textures referenced by materials.
- Orbit controls.
- The WebGL renderer and its canvas.
- Pointer listeners and the resize observer.

Loaded GLB scenes are disposed if they resolve after the viewport has been
cancelled or replaced.

## Tests

```sh
cd static/hello-world
corepack pnpm@10.18.0 test
```

The Node tests cover descriptor normalisation, asset/fallback resolution,
scene-status transitions, stable instance IDs, and the test GLB container.
Browser checks against `vite preview` cover orbit, pan, zoom, selection,
asset failure fallback, and remount cleanup.
