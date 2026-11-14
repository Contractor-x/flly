import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { AircraftConfiguration, ComponentInstance } from '../../types/aerospace';

interface Viewport3DProps {
  aircraft: AircraftConfiguration;
  selectedInstanceId?: string;
  showGrid?: boolean;
  resetViewToken?: number;
  onSelectInstance?: (instanceId: string) => void;
  onSceneError?: (message: string | null) => void;
}

interface SceneBundle {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  aircraftGroup: THREE.Group;
  grid: THREE.GridHelper;
}

const cameraHome = new THREE.Vector3(17, 8.5, 19);
const origin = new THREE.Vector3(0, 0, 0);

function materialFor(category: string): THREE.MeshStandardMaterial {
  const palette: Record<string, number> = {
    wings: 0x2f7fd8,
    fuselage: 0xf4f9fa,
    engines: 0xf5a524,
    'landing-gear': 0x203947,
    'control-surfaces': 0x0f8f70,
    propellers: 0x203947,
    'fuel-systems': 0x6f8b99,
    avionics: 0x6f8b99
  };

  return new THREE.MeshStandardMaterial({
    color: palette[category] ?? 0x6f8b99,
    roughness: 0.42,
    metalness: 0.28,
    emissive: 0x000000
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

function buildComponent(component: ComponentInstance): THREE.Group {
  const group = new THREE.Group();
  group.position.set(component.position.x, component.position.y, component.position.z);

  const material = materialFor(component.category);
  const dark = new THREE.MeshStandardMaterial({
    color: 0x203947,
    roughness: 0.5,
    metalness: 0.35
  });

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

  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.userData.instanceId = component.instanceId;
      child.userData.baseEmissive = 0x000000;
    }
  });

  return group;
}

export function Viewport3D({
  aircraft,
  selectedInstanceId,
  showGrid = true,
  resetViewToken = 0,
  onSelectInstance,
  onSceneError
}: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const bundleRef = useRef<SceneBundle | null>(null);
  const selectRef = useRef(onSelectInstance);
  const errorRef = useRef(onSceneError);
  const [sceneError, setSceneError] = useState<string | null>(null);

  selectRef.current = onSelectInstance;
  errorRef.current = onSceneError;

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
    scene.fog = new THREE.Fog(0xb9e2f4, 34, 78);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      160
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
    controls.minDistance = 7;
    controls.maxDistance = 54;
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
    grid.visible = true;
    scene.add(grid);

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
    aircraft.components.forEach((component) => {
      aircraftGroup.add(buildComponent(component));
    });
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
      grid
    };

    setSceneError(null);
    errorRef.current?.(null);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();

      grid.geometry.dispose();
      gridMaterial.dispose();
      pad.geometry.dispose();
      (pad.material as THREE.Material).dispose();

      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach((entry) => entry.dispose());
          } else {
            object.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      bundleRef.current = null;
    };
  }, [aircraft, showGrid]);

  useEffect(() => {
    const bundle = bundleRef.current;
    if (!bundle) {
      return;
    }

    bundle.aircraftGroup.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }

      const material = object.material;
      if (!(material instanceof THREE.MeshStandardMaterial)) {
        return;
      }

      const isSelected = object.userData.instanceId === selectedInstanceId;
      material.emissive.setHex(isSelected ? 0xf5a524 : 0x000000);
      material.emissiveIntensity = isSelected ? 0.68 : 0;
    });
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
    if (!bundle || resetViewToken === 0) {
      return;
    }
    bundle.camera.position.copy(cameraHome);
    bundle.controls.target.copy(origin);
    bundle.controls.update();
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
