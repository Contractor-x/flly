# Phase 03 rebuild — real aircraft parts

Status: **implemented; verified in the running local application**

This record supersedes the illustrative seed catalogue from the original Phase
03. The airframe view now renders real aircraft parts with lofted 3D geometry,
and an interactive cutaway reveals internal systems.

## What changed

- Replaced the 20-record illustrative catalogue with a generated catalogue of
  **2,828 parts from 334 real aircraft**.
- Replaced box/cylinder stand-in geometry with airfoil and elliptical-body
  lofts driven by each part's reference dimensions.
- Added part replacement by section, so wings, fuselage, engines, landing gear,
  tail, cockpit, propeller, fuel and avionics can be mixed across aircraft.
- Added a cutaway toggle that makes the outer skin transparent, exposing fuel
  tanks, engine internals, gear, avionics and the cockpit seat.

## Data sources

`static/hello-world/src/data/aircraftRegistry.ts` holds 334 rows of public
reference figures (span, length, wing area, empty and maximum mass, engine
count/model, thrust, wing sweep). Each row cites a Wikipedia article slug that
can be used to verify the figure. These are **approximate teaching values**, not
manufacturer data or type-certificated specifications.

`realPartsCatalogue.ts` deterministically generates nine structural parts per
aircraft (plus a propeller where applicable). Derived chords, body radii and
per-part masses are labelled `estimated` in a second provenance entry.

Coverage: fighters, attack aircraft, bombers, airliners, transports, trainers,
general aviation, reconnaissance and VTOL types, from early piston designs to
current stealth fighters.

## Geometry pipeline

```
CatalogueRecord.engineeringProperties
  -> partShapeFromRecord()
  -> PartShape { kind, span, chord, taper, sweep, dihedral, thickness,
                  length, radius, layout, bogie, winglets }
  -> buildParametricPart()          (individual part detail and cutaway internals)
  -> buildIntegratedAirframe()      (one fused exterior from the selected sections)
  -> Three.js BufferGeometry groups
  -> Viewport3D (camera auto-fit, selection, cutaway)
```

### Unified body synthesis

Rendering each section as a separate mesh makes an aircraft look like a
toothpick with objects attached. When a fuselage is installed, the viewport now
builds one integrated airframe instead:

- the wing roots are embedded inside a shaped fuselage and blended with lofted
  root fairings, so the wing grows out of the body;
- the canopy grows from the dorsal spine; the tail emerges from the tail cone;
- single engines are buried in the aft body, multi-engine nacelles hang from
  short pylons;
- every exterior surface shares one light-grey aircraft livery with navigation
  lights, so the result reads as a single plane;
- fuel tanks, avionics racks, engine internals and gear remain separate interior
  meshes for the cutaway view.

Meshes carry the instance id of the part they came from, so clicking a wing or
engine still selects it even though the exterior is one fused shape. If no
fuselage is installed, the viewer falls back to drawing individual parts.

- Wings: NACA symmetric thickness distribution lofted over 16 span stations,
  taper, sweep, dihedral, separate trailing-edge control surfaces, and optional
  winglets.
- Fuselage: elliptical loft with a pointed radome, tail cone, dorsal spine and
  belly fairing.
- Engines: nacelle, inlet lip, fan face, 14 fan blades, nozzle petals, and a
  pylon for multi-engine aircraft.
- Landing gear: tricycle layout with oleo struts, torque links, dual wheels or
  bogies for heavy aircraft, and gear doors.
- Tail: conventional, T-tail, V-tail and cruciform layouts with aircraft-specific
  sweep, plus elevators and a rudder.
- Cockpit: transparent bubble, frame ribs, ejection seat and instrument panel.
- Fuel: fuselage tank, two wing tanks and transfer piping.
- Avionics: equipment racks and antenna.
- Propellers: twisted blades and spinner for piston and turboprop types.

`WORLD_SCALE` maps metres to viewport units. The camera fits the assembled
aircraft's bounding box, so a light aircraft and an An-225 are both framed.

## Cutaway view

The viewport toolbar includes a cutaway button. Outer parts (fuselage, wings,
tail, canopy) are tagged as exterior; when cutaway is on their materials become
10% opaque with depth writing disabled. Internal parts stay solid, so fuel
tanks, engine blades, gear struts and avionics racks remain readable. The mode
is a pure render effect — it does not change the engineering model.

## Specialist part modules

Each section is owned by one researched module under `src/engine/scene/parts/`:

| Module | Section |
|---|---|
| `nozzle.ts` | One continuous convergent-divergent nozzle, surface petal lines, no split |
| `cockpit.ts` | Bubble canopy, frame bows, ejection seat, HUD, instruments |
| `wing.ts` | Skins, flap/aileron/slat/spoiler panels, seam lines, pylons |
| `landingGear.ts` + `wheels.ts` | Oleo struts, torque links, treaded tires, hubs, brakes |
| `fuselageShell.ts` + `fuselageDetails.ts` | Skin, radome, panel lines, probes, antennas, lights |
| `fuselageStructure.ts` | Cutaway-only frames, stringers and wing box |
| `tailSurfaces.ts` + `tailDetails.ts` | Stabilizers, fin, elevators, rudder, trim tabs, tailhook |
| `internals.ts` | Fuel plumbing, avionics racks, hydraulics, compressor |

Each module went online to study its real-world counterpart, then built its own
geometry. Four visual QA agents subsequently reviewed screenshots, corrected
floating tail fins, exposed wing trusses, duplicate gear/nozzles and noisy
markings, and verified normal and cutaway modes.

## Verification

```sh
cd static/hello-world
corepack pnpm@10.18.0 typecheck
corepack pnpm@10.18.0 test        # 196 tests pass
corepack pnpm@10.18.0 build
corepack pnpm@10.18.0 start       # http://localhost:3000
```

New tests cover registry size and integrity, provenance, mix-and-match part
selection, finite geometry values, baseline assembly, and that every part kind
builds non-empty mesh geometry whose span tracks the source dimensions.

The running application was inspected by screenshot: the assembled F-16 reads
as a complete aircraft with wings, tail, engine, canopy and landing gear, and
the cutaway view exposes internal systems.

## Limitations

- Geometry is parametric and educational, not a CAD reproduction of any type.
- Landing-gear and tail layouts are inferred from role/name keywords, not from
  type-certificated drawings.
- Registry figures should be verified at the cited Wikipedia article before
  any engineering use.
