import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildParametricPart } from './parametricGeometry.ts';
import { buildIntegratedAirframe } from './integratedAircraft.ts';
import { applyViewControls, DEFAULT_VIEW_CONTROLS, type ViewControls } from './analysisOverlays.ts';
import {
  createSceneStatus,
  resolveGeometrySource,
  type SceneStatus,
  type ViewportComponent
} from './viewportContract';

interface Viewport3DProps {
  components: ViewportComponent[];
  selectedInstanceId?: string;
  showGrid?: boolean;
  showAxes?: boolean;
  resetViewToken?: number;
  /** Hide the outer skin so fuel, avionics and propulsion are visible. */
  cutaway?: boolean;
  viewControls?: ViewControls;
  onSelectInstance?: (instanceId: string) => void;
  onSceneError?: (message: string | null) => void;
  onSceneStatus?: (status: SceneStatus) => void;
}

interface SceneBundle {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  aircraftGroup: THREE.Group;
  grid: THREE.GridHelper;
  axes: THREE.AxesHelper;
}

const cameraHome = new THREE.Vector3(14, 6.5, 16);
const origin = new THREE.Vector3(0, 0, 0);

/** Frame the assembled aircraft, from a light plane to a 70 m airliner. */
function fitCamera(bundle: SceneBundle): void {
  const box = new THREE.Box3().setFromObject(bundle.aircraftGroup);
  if (box.isEmpty()) {
    bundle.camera.position.copy(cameraHome);
    bundle.controls.target.copy(origin);
  } else {
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z, 4) / 2;
    const distance = Math.max(12, radius * 3.4);
    bundle.camera.position.set(
      centre.x + distance * 0.5,
      centre.y + distance * 1.15,
      centre.z + distance * 0.75
    );
    bundle.controls.target.copy(centre);
  }
  bundle.controls.update();
}

function materialFor(category?: string): THREE.MeshStandardMaterial {
  const palette: Record<string, number> = {
    wings: 0x2f7fd8,
    fuselage: 0xf4f9fa,
    engines: 0xf5a524,
    'landing-gear': 0x203947,
    'control-surfaces': 0x0f8f70,
    cockpit: 0x16384a,
    propellers: 0x203947,
    'fuel-systems': 0x6f8b99,
    avionics: 0x6f8b99
  };

  return new THREE.MeshStandardMaterial({
    color: palette[category ?? ''] ?? 0x6f8b99,
    roughness: 0.42,
    metalness: 0.28
  });
}

function addMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
  return mesh;
}

/**
 * Procedural stand-in used when a descriptor has no asset, or while its asset
 * is still loading, or when asset loading fails. It is deliberately simple and
 * is never treated as authoritative geometry.
 */
function buildFallbackGeometry(component: ViewportComponent): THREE.Group {
  const group = new THREE.Group();
  const material = materialFor(component.category);
  const dark = new THREE.MeshStandardMaterial({
    color: 0x203947,
    roughness: 0.5,
    metalness: 0.35
  });

  if (component.shape) {
    return buildParametricPart(component.shape, material, dark);
  }

  switch (component.category) {
    case 'fuselage': {
      const body = addMesh(group, new THREE.CylinderGeometry(0.82, 0.82, 11, 28), material);
      body.rotation.z = Math.PI / 2;

      const nose = addMesh(group, new THREE.ConeGeometry(0.82, 2.1, 28), material.clone());
      nose.rotation.z = -Math.PI / 2;
      nose.position.x = 6.55;

      const tail = addMesh(group, new THREE.ConeGeometry(0.82, 1.7, 28), material.clone());
      tail.rotation.z = Math.PI / 2;
      tail.position.x = -6.35;
      break;
    }
    case 'wings': {
      addMesh(group, new THREE.BoxGeometry(2.35, 0.14, 10.4), material);
      const leftWinglet = addMesh(group, new THREE.BoxGeometry(0.8, 0.1, 0.75), material.clone());
      leftWinglet.position.set(-0.15, 0.25, 5.3);
      leftWinglet.rotation.x = 0.24;
      const rightWinglet = addMesh(group, new THREE.BoxGeometry(0.8, 0.1, 0.75), material.clone());
      rightWinglet.position.set(-0.15, 0.25, -5.3);
      rightWinglet.rotation.x = -0.24;
      break;
    }
    case 'engines': {
      const body = addMesh(group, new THREE.CylinderGeometry(0.54, 0.54, 2.7, 28), material);
      body.rotation.z = Math.PI / 2;

      const inlet = addMesh(group, new THREE.TorusGeometry(0.54, 0.07, 10, 28), dark);
      inlet.rotation.y = Math.PI / 2;
      inlet.position.x = 1.36;

      const exhaust = addMesh(group, new THREE.CylinderGeometry(0.36, 0.48, 0.45, 24), dark.clone());
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.x = -1.5;
      break;
    }
    case 'landing-gear': {
      const strut = addMesh(group, new THREE.CylinderGeometry(0.065, 0.065, 1.5, 10), dark);
      strut.position.y = -0.75;
      const wheel = addMesh(group, new THREE.TorusGeometry(0.21, 0.08, 10, 20), dark.clone());
      wheel.rotation.y = Math.PI / 2;
      wheel.position.y = -1.48;
      break;
    }
    case 'control-surfaces': {
      const fin = addMesh(group, new THREE.BoxGeometry(1.15, 2.25, 0.12), material);
      fin.position.y = 1.05;
      fin.rotation.z = -0.12;
      addMesh(group, new THREE.BoxGeometry(1.1, 0.1, 4.2), material.clone());
      break;
    }
    default: {
      addMesh(group, new THREE.BoxGeometry(1.4, 0.7, 1.8), material);
    }
  }

  return group;
}

function markInstance(root: THREE.Object3D, instanceId: string): void {
  root.userData.instanceId = instanceId;
  root.traverse((child) => {
    child.userData.instanceId = instanceId;
    if (child instanceof THREE.Mesh) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      child.userData.outer = materials.some((material) => material.userData.outer === true);
    }
  });
}

function applySelection(root: THREE.Object3D, selectedInstanceId?: string): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }

    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const isSelected = object.userData.instanceId === selectedInstanceId;

    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) {
        continue;
      }

      if (typeof material.userData.baseEmissive !== 'number') {
        material.userData.baseEmissive = material.emissive.getHex();
        material.userData.baseEmissiveIntensity = material.emissiveIntensity;
      }

      material.emissive.setHex(
        isSelected ? 0xf5a524 : (material.userData.baseEmissive as number)
      );
      material.emissiveIntensity = isSelected
        ? 0.68
        : (material.userData.baseEmissiveIntensity as number);
    }
  });
}

function disposeObject(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) {
      return;
    }

    geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : [object.material];
    objectMaterials.forEach((material) => materials.add(material));
  });

  materials.forEach((material) => {
    Object.values(material).forEach((value) => {
      if (value instanceof THREE.Texture) {
        textures.add(value);
      }
    });
  });

  geometries.forEach((geometry) => geometry.dispose());
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
}

export function Viewport3D({
  components,
  selectedInstanceId,
  showGrid = true,
  showAxes = true,
  resetViewToken = 0,
  cutaway = false,
  viewControls = DEFAULT_VIEW_CONTROLS,
  onSelectInstance,
  onSceneError,
  onSceneStatus
}: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const bundleRef = useRef<SceneBundle | null>(null);
  const selectRef = useRef(onSelectInstance);
  const errorRef = useRef(onSceneError);
  const statusRef = useRef(onSceneStatus);
  const selectedRef = useRef(selectedInstanceId);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const lastFitRadius = useRef<number | null>(null);

  selectRef.current = onSelectInstance;
  errorRef.current = onSceneError;
  statusRef.current = onSceneStatus;
  selectedRef.current = selectedInstanceId;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) {
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      const message = '3D preview could not start. This browser may not support WebGL.';
      setSceneError(message);
      errorRef.current?.(message);
      return;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xb9e2f4, 90, 260);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      400
    );
    camera.position.copy(cameraHome);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D aircraft preview');
    renderer.domElement.setAttribute('role', 'img');
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.enableZoom = true;
    controls.minDistance = 3;
    controls.maxDistance = 220;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.target.copy(origin);
    controls.update();

    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x5f8294, 1.65);
    scene.add(hemisphere);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(14, 20, 12);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbfe9ff, 0.85);
    fillLight.position.set(-12, 8, -10);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(42, 42, 0x7fb1c4, 0xa8cfdd);
    grid.position.y = -3.2;
    const gridMaterial = grid.material as THREE.Material;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.42;
    scene.add(grid);

    const axes = new THREE.AxesHelper(3.2);
    axes.position.y = -3.14;
    const axesMaterial = axes.material as THREE.Material;
    axesMaterial.transparent = true;
    axesMaterial.opacity = 0.62;
    scene.add(axes);

    const pad = new THREE.Mesh(
      new THREE.RingGeometry(6.2, 6.24, 96),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = -3.18;
    scene.add(pad);

    const aircraftGroup = new THREE.Group();
    scene.add(aircraftGroup);

    let pointerStart = { x: 0, y: 0 };
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handlePointerDown = (event: PointerEvent) => {
      pointerStart = { x: event.clientX, y: event.clientY };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 6) {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(aircraftGroup.children, true);
      const instanceId = hits.find((hit) => hit.object.userData.instanceId)?.object.userData
        .instanceId as string | undefined;

      if (instanceId) {
        selectRef.current?.(instanceId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const width = container.clientWidth;
      const height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    bundleRef.current = {
      camera,
      renderer,
      controls,
      aircraftGroup,
      grid,
      axes
    };

    setSceneError(null);
    errorRef.current?.(null);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      disposeObject(aircraftGroup);
      grid.geometry.dispose();
      gridMaterial.dispose();
      (axes.material as THREE.Material).dispose();
      pad.geometry.dispose();
      (pad.material as THREE.Material).dispose();

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      bundleRef.current = null;
    };
  }, []);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }

    const total = components.length;
    const withAsset = components.filter((component) => {
      const kind = resolveGeometrySource(component).kind;
      return kind === 'asset' || kind === 'parametric';
    }).length;
    let settled = 0;
    let failed = 0;
    let cancelled = false;

    const report = () => {
      statusRef.current?.(
        createSceneStatus({
          total,
          withAsset,
          settled,
          failed
        })
      );
    };

    const loader = new GLTFLoader();
    const aircraftGroup = bundle.aircraftGroup;

    // Clear the previous render pass before building this one.
    [...aircraftGroup.children].forEach((child) => {
      aircraftGroup.remove(child);
      disposeObject(child);
    });

    report();

    const integrated = buildIntegratedAirframe(components);
    if (integrated) {
      aircraftGroup.add(integrated.group);
      settled = total;
      report();
    }

    if (!integrated) {
    components.forEach((component) => {
      const instanceGroup = new THREE.Group();
      instanceGroup.name = component.displayName;
      instanceGroup.position.set(
        component.transform.position.x,
        component.transform.position.y,
        component.transform.position.z
      );
      instanceGroup.rotation.set(
        component.transform.rotation.x,
        component.transform.rotation.y,
        component.transform.rotation.z
      );
      instanceGroup.scale.set(
        component.transform.scale.x,
        component.transform.scale.y,
        component.transform.scale.z
      );

      const content = new THREE.Group();
      const fallback = buildFallbackGeometry(component);
      content.add(fallback);
      markInstance(content, component.instanceId);
      applySelection(content, selectedRef.current);
      instanceGroup.add(content);
      aircraftGroup.add(instanceGroup);

      const source = resolveGeometrySource(component);
      if (source.kind !== 'asset') {
        return;
      }

      loader.load(
        source.url,
        (gltf) => {
          if (cancelled) {
            disposeObject(gltf.scene);
            return;
          }

          disposeObject(content);
          content.clear();
          markInstance(gltf.scene, component.instanceId);
          applySelection(gltf.scene, selectedRef.current);
          content.add(gltf.scene);

          settled += 1;
          report();
        },
        undefined,
        () => {
          if (cancelled) {
            return;
          }

          // The procedural stand-in remains in place.
          failed += 1;
          settled += 1;
          report();
        }
      );
    });
    }

    if (components.length > 0) {
      // Keep the user's camera when a part is swapped. Only reframe when the
      // aircraft's overall scale changes substantially (e.g. swapping a light
      // airframe for an airliner), so clicking a part never feels like a reload.
      const bounds = new THREE.Box3().setFromObject(aircraftGroup);
      const radius = bounds.isEmpty() ? 0 : bounds.getSize(new THREE.Vector3()).length() / 2;
      const previous = lastFitRadius.current;
      if (previous === null || radius < previous * 0.6 || radius > previous * 1.7) {
        fitCamera(bundle);
        lastFitRadius.current = radius;
      }
    }

    return () => {
      cancelled = true;

      [...aircraftGroup.children].forEach((child) => {
        aircraftGroup.remove(child);
        disposeObject(child);
      });
    };
  }, [components]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }
    bundle.aircraftGroup.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }

      // Visibility policy: cutaway-only geometry is hidden with the skin on and
      // revealed in cutaway; everything else is always shown.
      if (object.userData.internalOnly === true) {
        object.visible = cutaway;
      } else if (!object.visible) {
        object.visible = true;
      }

      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshPhysicalMaterial)) {
          continue;
        }
        if (typeof material.userData.baseOpacity !== 'number') {
          material.userData.baseOpacity = material.opacity;
          material.userData.baseTransparent = material.transparent;
          material.userData.baseDepthWrite = material.depthWrite;
        }
        const outer = object.userData.outer === true || material.userData.outer === true;
        if (cutaway && outer) {
          material.transparent = true;
          material.opacity = 0.1;
          material.depthWrite = false;
        } else {
          // Restore fully, including the original transparency flags, so the
          // exterior is never left ghosted after leaving cutaway.
          material.opacity = material.userData.baseOpacity as number;
          material.transparent = material.userData.baseTransparent as boolean;
          material.depthWrite = material.userData.baseDepthWrite as boolean;
        }
      }
    });
  }, [cutaway, components]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) return;
    applyViewControls(bundle.aircraftGroup, viewControls);
  }, [viewControls, components]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }
    applySelection(bundle.aircraftGroup, selectedInstanceId);
  }, [selectedInstanceId]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }
    bundle.grid.visible = showGrid;
  }, [showGrid]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }
    bundle.axes.visible = showAxes;
  }, [showAxes]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle || resetViewToken === 0) {
      return;
    }
    fitCamera(bundle);
    const bounds = new THREE.Box3().setFromObject(bundle.aircraftGroup);
    lastFitRadius.current = bounds.isEmpty() ? null : bounds.getSize(new THREE.Vector3()).length() / 2;
  }, [resetViewToken]);

  if (sceneError) {
    return (
      <div className="stage__fallback" role="img" aria-label="Static aircraft drawing">
        <svg viewBox="0 0 640 260" aria-hidden="true">
          <path
            d="M78 143c84-12 156-18 224-18 54 0 108 3 162 9 26 3 50 7 72 12l-54 10c-48 8-98 13-150 17l-70 30-20-30c-49 1-99-3-150-11Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M302 126 244 58h32l88 66M302 126l56 78h-32l-70-78"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="500" cy="145" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        <p>{sceneError}</p>
      </div>
    );
  }

  return <div className="stage__canvas" ref={mountRef} />;
}
