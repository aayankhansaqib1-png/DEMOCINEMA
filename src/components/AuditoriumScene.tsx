import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CINEMA_CONFIG, type SeatTier } from '../config/cinemaConfig';
import {
  computeSightlineMetrics,
  getHeatmapThreeColor,
  parseSeatIdFromName,
  type SeatRecord,
} from '../utils/sightline';
import { createAnimatedScreenTexture } from '../utils/screenCanvas';

export type ViewMode = 'overview' | 'seat';
export type LightingMode = 'dim' | 'house';

interface SeatSceneBinding {
  record: SeatRecord;
  upholsteryMeshes: THREE.Mesh[];
  originalMaterials: THREE.Material[];
}

export interface AuditoriumSceneProps {
  selectedSeatId: string | null;
  hoveredSeatId: string | null;
  viewMode: ViewMode;
  lightingMode: LightingMode;
  heatmapEnabled: boolean;
  onSeatsLoaded: (seats: Record<string, SeatRecord>) => void;
  onSelectSeat: (seatId: string) => void;
  onHoverSeat: (seatId: string | null) => void;
}

const OVERVIEW_POS = new THREE.Vector3(-8.4, 7.6, -21.2);
const OVERVIEW_TARGET = new THREE.Vector3(0.0, 3.6, -4.0);
const SCREEN_CENTER_VEC = new THREE.Vector3(...CINEMA_CONFIG.screenCenter);

const MAX_YAW_RAD = THREE.MathUtils.degToRad(25);
const MAX_PITCH_RAD = THREE.MathUtils.degToRad(12);

interface CinemaInteriorProps extends AuditoriumSceneProps {
  orbitRef: React.MutableRefObject<OrbitControlsImpl | null>;
}

function computeResponsiveFov(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  if (aspect >= 0.85) return 48;
  // Smoothly widen from 62 deg at aspect=0.85 up to 68 deg on narrow portrait phones (aspect <= 0.48)
  const t = THREE.MathUtils.clamp((0.85 - aspect) / (0.85 - 0.48), 0, 1);
  return THREE.MathUtils.lerp(62, 68, t);
}

function CinemaInterior({
  selectedSeatId,
  hoveredSeatId,
  viewMode,
  lightingMode,
  heatmapEnabled,
  onSeatsLoaded,
  onSelectSeat,
  onHoverSeat,
  orbitRef,
}: CinemaInteriorProps) {
  const gltf = useGLTF(CINEMA_CONFIG.modelUrl, CINEMA_CONFIG.dracoPath);
  const { camera, gl, size } = useThree();

  const screenBounceRef = useRef<THREE.PointLight | null>(null);
  const ambientRef = useRef<THREE.AmbientLight | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const houseLightRefs = useRef<(THREE.PointLight | null)[]>([]);

  const bindingsRef = useRef<Map<string, SeatSceneBinding>>(new Map());
  const heatmapMatCacheRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const [sceneReady, setSceneReady] = useState(false);

  // Shared state materials so normal hover/select/occupied updates cost 0 shader compilations
  const stateMaterials = useMemo(() => {
    const occupied = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#252934'),
      roughness: 0.92,
      metalness: 0.05,
    });
    const hovered = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#E5B973'),
      emissive: new THREE.Color('#E5B973'),
      emissiveIntensity: 0.35,
      roughness: 0.45,
      metalness: 0.15,
    });
    const selected = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F2CA85'),
      emissive: new THREE.Color('#E5B973'),
      emissiveIntensity: 0.62,
      roughness: 0.35,
      metalness: 0.18,
    });
    return { occupied, hovered, selected };
  }, []);

  // Animated 2.39:1 HTML5 canvas screen controller
  const screenController = useMemo(() => createAnimatedScreenTexture(), []);

  useEffect(() => {
    return () => {
      screenController.dispose();
      stateMaterials.occupied.dispose();
      stateMaterials.hovered.dispose();
      stateMaterials.selected.dispose();
      heatmapMatCacheRef.current.forEach((m) => m.dispose());
      heatmapMatCacheRef.current.clear();
    };
  }, [screenController, stateMaterials]);

  // One-time scene traversal on GLB load
  useEffect(() => {
    const root = gltf.scene;
    root.updateMatrixWorld(true);

    const occupiedSet = new Set(CINEMA_CONFIG.occupiedSeatIds);
    const eyeMap = new Map<string, [number, number, number]>();
    const seatNodes: THREE.Object3D[] = [];
    let screenMesh: THREE.Mesh | null = null;

    // Pass A: collect Eye_* world positions, Seat_* root nodes, and Screen_Main
    root.traverse((obj) => {
      if (obj.name.startsWith('Eye_')) {
        const seatId = obj.name.slice(4).toUpperCase();
        const wp = new THREE.Vector3();
        obj.getWorldPosition(wp);
        eyeMap.set(seatId, [wp.x, wp.y, wp.z]);
      } else if (/^Seat_[A-J]\d{2}$/i.test(obj.name)) {
        seatNodes.push(obj);
      } else if (obj.name === 'Screen_Main' && obj instanceof THREE.Mesh) {
        screenMesh = obj;
      } else if (obj.name === 'Screen_Main') {
        obj.traverse((child) => {
          if (child instanceof THREE.Mesh && !screenMesh) {
            screenMesh = child;
          }
        });
      }
    });

    // Bind animated HTML5 canvas onto Screen_Main (keeps emissive under bloom threshold 1.0)
    if (screenMesh) {
      const targetScreen = screenMesh as THREE.Mesh;
      const screenMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#111318'),
        map: screenController.texture,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveMap: screenController.texture,
        emissiveIntensity: 0.92,
        roughness: 0.72,
        metalness: 0.0,
      });
      targetScreen.material = screenMat;
    }

    // Pass B: register all 160 seats, tag child primitives for O(1) raycast lookup
    const bindings = new Map<string, SeatSceneBinding>();
    const records: Record<string, SeatRecord> = {};

    for (const node of seatNodes) {
      const ud = node.userData || {};
      const fallback = parseSeatIdFromName(node.name);
      const seatId: string =
        typeof ud.seat_id === 'string' && ud.seat_id.length > 0
          ? ud.seat_id.toUpperCase()
          : fallback?.seatId ?? node.name.replace(/^Seat_/i, '').toUpperCase();
      const row: string =
        typeof ud.row === 'string' && ud.row.length > 0 ? ud.row.toUpperCase() : fallback?.row ?? seatId[0];
      const col: number =
        typeof ud.col === 'number' ? ud.col : fallback?.col ?? parseInt(seatId.slice(1), 10);
      const tier: SeatTier =
        ud.tier === 'VIP' || ud.tier === 'Standard'
          ? ud.tier
          : CINEMA_CONFIG.vipRows.includes(row)
            ? 'VIP'
            : 'Standard';

      const seatWp = new THREE.Vector3();
      node.getWorldPosition(seatWp);
      const eyePos =
        eyeMap.get(seatId) ??
        ([seatWp.x, seatWp.y + (tier === 'VIP' ? 1.12 : 1.08), seatWp.z + 0.15] as [
          number,
          number,
          number,
        ]);

      const occupied = occupiedSet.has(seatId);
      const price = CINEMA_CONFIG.pricing[tier];
      const metrics = computeSightlineMetrics(eyePos, tier);

      const record: SeatRecord = {
        seatId,
        row,
        col,
        tier,
        occupied,
        price,
        seatPos: [seatWp.x, seatWp.y, seatWp.z],
        eyePos,
        metrics,
      };

      const upholsteryMeshes: THREE.Mesh[] = [];
      const originalMaterials: THREE.Material[] = [];

      node.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.userData.__seatId = seatId;
          const mat = child.material;
          if (!Array.isArray(mat) && mat) {
            if (mat.name === 'Mat_Seat_Fabric' || mat.name === 'Mat_Seat_Leather_VIP') {
              upholsteryMeshes.push(child);
              originalMaterials.push(mat);
            }
          }
        }
      });

      bindings.set(seatId, { record, upholsteryMeshes, originalMaterials });
      records[seatId] = record;
    }

    bindingsRef.current = bindings;
    onSeatsLoaded(records);
    setSceneReady(true);
  }, [gltf.scene, onSeatsLoaded, screenController]);

  // Apply seat visual state (default / occupied / heatmap / hover / selected) with zero unneeded clones
  useEffect(() => {
    if (!sceneReady) return;
    const bindings = bindingsRef.current;

    bindings.forEach((binding, seatId) => {
      const { record, upholsteryMeshes, originalMaterials } = binding;
      let targetMat: THREE.Material | null = null;

      if (record.occupied) {
        targetMat = stateMaterials.occupied;
      } else if (seatId === selectedSeatId) {
        targetMat = stateMaterials.selected;
      } else if (seatId === hoveredSeatId) {
        targetMat = stateMaterials.hovered;
      } else if (heatmapEnabled) {
        let hm = heatmapMatCacheRef.current.get(seatId);
        if (!hm) {
          const col = getHeatmapThreeColor(record.metrics.score);
          hm = new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.22,
            roughness: record.tier === 'VIP' ? 0.42 : 0.82,
            metalness: 0.05,
          });
          heatmapMatCacheRef.current.set(seatId, hm);
        }
        targetMat = hm;
      }

      for (let i = 0; i < upholsteryMeshes.length; i++) {
        upholsteryMeshes[i].material = targetMat ?? originalMaterials[i];
      }
    });
  }, [sceneReady, selectedSeatId, hoveredSeatId, heatmapEnabled, stateMaterials]);

  // =========================================================
  // Portrait-Aware Dynamic FOV (48° desktop/landscape -> 62°-68° portrait phone)
  // =========================================================
  const targetFovRef = useRef<number>(computeResponsiveFov(size.width, size.height));

  useEffect(() => {
    const nextFov = computeResponsiveFov(size.width, size.height);
    targetFovRef.current = nextFov;
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height]);

  // =========================================================
  // Camera Transition & Constrained First-Person Head-Look + Touch Guard
  // =========================================================
  const headLookRef = useRef({
    yaw: 0,
    pitch: 0,
    dragging: false,
    pointerId: -1,
    lastX: 0,
    lastY: 0,
  });
  const gestureGuardRef = useRef({
    activePointers: new Set<number>(),
    downX: 0,
    downY: 0,
    moved: false,
    wasMultiTouch: false,
  });
  const returningToOverviewRef = useRef(false);
  const prevViewModeRef = useRef<ViewMode>(viewMode);

  // Reset head-look when switching seats or modes
  useEffect(() => {
    headLookRef.current.yaw = 0;
    headLookRef.current.pitch = 0;
    headLookRef.current.dragging = false;
    headLookRef.current.pointerId = -1;

    if (prevViewModeRef.current === 'seat' && viewMode === 'overview') {
      returningToOverviewRef.current = true;
    } else if (viewMode === 'seat') {
      returningToOverviewRef.current = false;
    }
    prevViewModeRef.current = viewMode;
  }, [viewMode, selectedSeatId]);

  // Ensure touch-action: none on WebGL canvas and handle smooth 1-finger head-look & drag guard
  useEffect(() => {
    const dom = gl.domElement;
    dom.style.touchAction = 'none';

    const onDown = (e: PointerEvent) => {
      const guard = gestureGuardRef.current;
      guard.activePointers.add(e.pointerId);
      if (guard.activePointers.size > 1) {
        guard.wasMultiTouch = true;
        guard.moved = true;
        headLookRef.current.dragging = false;
        return;
      }
      guard.wasMultiTouch = false;
      guard.moved = false;
      guard.downX = e.clientX;
      guard.downY = e.clientY;

      if (viewMode !== 'seat') return;
      headLookRef.current.dragging = true;
      headLookRef.current.pointerId = e.pointerId;
      headLookRef.current.lastX = e.clientX;
      headLookRef.current.lastY = e.clientY;
    };

    const onMove = (e: PointerEvent) => {
      const guard = gestureGuardRef.current;
      if (guard.activePointers.has(e.pointerId)) {
        const dist = Math.hypot(e.clientX - guard.downX, e.clientY - guard.downY);
        if (dist > 7) {
          guard.moved = true;
        }
      }

      if (
        viewMode !== 'seat' ||
        !headLookRef.current.dragging ||
        headLookRef.current.pointerId !== e.pointerId
      ) {
        return;
      }

      const dx = e.clientX - headLookRef.current.lastX;
      const dy = e.clientY - headLookRef.current.lastY;
      headLookRef.current.lastX = e.clientX;
      headLookRef.current.lastY = e.clientY;

      const sensitivity = e.pointerType === 'touch' ? 0.0042 : 0.0032;
      headLookRef.current.yaw = THREE.MathUtils.clamp(
        headLookRef.current.yaw - dx * sensitivity,
        -MAX_YAW_RAD,
        MAX_YAW_RAD,
      );
      headLookRef.current.pitch = THREE.MathUtils.clamp(
        headLookRef.current.pitch - dy * sensitivity,
        -MAX_PITCH_RAD,
        MAX_PITCH_RAD,
      );
    };

    const onUp = (e: PointerEvent) => {
      gestureGuardRef.current.activePointers.delete(e.pointerId);
      if (headLookRef.current.pointerId === e.pointerId) {
        headLookRef.current.dragging = false;
        headLookRef.current.pointerId = -1;
      }
    };

    dom.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [gl.domElement, viewMode]);

  // Reusable scratch objects (zero per-frame GC allocations)
  const scratch = useMemo(
    () => ({
      targetPos: new THREE.Vector3(),
      lookMat: new THREE.Matrix4(),
      baseQuat: new THREE.Quaternion(),
      offsetQuat: new THREE.Quaternion(),
      finalQuat: new THREE.Quaternion(),
      euler: new THREE.Euler(0, 0, 0, 'YXZ'),
      up: new THREE.Vector3(0, 1, 0),
    }),
    [],
  );

  // Per-frame animation: animated screen + dynamic bounce light + smooth lighting transitions + camera rig
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.getElapsedTime();

    // 1. Update animated CinemaScope canvas & sync screen bounce light
    const bounce = screenController.update(elapsed);
    if (screenBounceRef.current) {
      screenBounceRef.current.color.setRGB(bounce.r, bounce.g, bounce.b);
      const baseIntensity = lightingMode === 'house' ? 12 : 24;
      const pulse = 1 + 0.08 * Math.sin(elapsed * 2.1);
      screenBounceRef.current.intensity = THREE.MathUtils.lerp(
        screenBounceRef.current.intensity,
        baseIntensity * pulse,
        dt * 4,
      );
    }

    // 2. Smoothly lerp between Trailer Dim and House Lights On
    const isHouse = lightingMode === 'house';
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        isHouse ? 0.62 : 0.2,
        dt * 4,
      );
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        isHouse ? 0.58 : 0.18,
        dt * 4,
      );
    }
    for (const light of houseLightRefs.current) {
      if (light) {
        light.intensity = THREE.MathUtils.lerp(light.intensity, isHouse ? 38 : 0, dt * 4);
      }
    }

    // 3. Responsive FOV smooth sync + Camera rig updates
    if (
      camera instanceof THREE.PerspectiveCamera &&
      Math.abs(camera.fov - targetFovRef.current) > 0.05
    ) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFovRef.current, dt * 8);
      camera.updateProjectionMatrix();
    }

    if (viewMode === 'seat' && selectedSeatId) {
      const binding = bindingsRef.current.get(selectedSeatId);
      if (binding) {
        const [ex, ey, ez] = binding.record.eyePos;
        scratch.targetPos.set(ex, ey, ez);

        // Smooth camera position lerp into seated eye position
        camera.position.lerp(scratch.targetPos, 1 - Math.exp(-dt * 6.5));

        // Base quaternion looking from eyePos straight to Screen_Main center
        scratch.lookMat.lookAt(scratch.targetPos, SCREEN_CENTER_VEC, scratch.up);
        scratch.baseQuat.setFromRotationMatrix(scratch.lookMat);

        // Constrained head-look offset (±25° yaw, ±12° pitch)
        scratch.euler.set(headLookRef.current.pitch, headLookRef.current.yaw, 0, 'YXZ');
        scratch.offsetQuat.setFromEuler(scratch.euler);
        scratch.finalQuat.copy(scratch.baseQuat).multiply(scratch.offsetQuat);

        camera.quaternion.slerp(scratch.finalQuat, 1 - Math.exp(-dt * 9.0));
      }
    } else if (orbitRef.current) {
      const controls = orbitRef.current;

      // Smooth return from Seat View back to Hall Overview
      if (returningToOverviewRef.current) {
        camera.position.lerp(OVERVIEW_POS, 1 - Math.exp(-dt * 5.0));
        controls.target.lerp(OVERVIEW_TARGET, 1 - Math.exp(-dt * 5.0));
        if (camera.position.distanceTo(OVERVIEW_POS) < 0.08) {
          returningToOverviewRef.current = false;
        }
      }

      // Hard architectural hall bounds clamp so camera never clips outside walls, floor, or ceiling
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -10.1, 10.1);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 1.5, 9.6);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -22.8, 0.5);

      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -6.5, 6.5);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 1.4, 6.6);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -16.5, 2.2);

      controls.update();
    }
  });

  // Pointer interaction handlers on the auditorium scene
  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    const seatId = e.object?.userData?.__seatId as string | undefined;
    if (!seatId) {
      if (hoveredSeatId !== null) {
        onHoverSeat(null);
        document.body.style.cursor = viewMode === 'seat' ? 'grab' : 'default';
      }
      return;
    }
    e.stopPropagation();
    const binding = bindingsRef.current.get(seatId);
    if (binding && !binding.record.occupied) {
      if (hoveredSeatId !== seatId) onHoverSeat(seatId);
      document.body.style.cursor = 'pointer';
    } else {
      if (hoveredSeatId !== null) onHoverSeat(null);
      document.body.style.cursor = 'not-allowed';
    }
  };

  const handlePointerOut = () => {
    if (hoveredSeatId !== null) onHoverSeat(null);
    document.body.style.cursor = 'default';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // Prevent accidental seat taps when orbiting, dragging head-look, or pinching on touchscreens
    if (e.delta > 6 || gestureGuardRef.current.moved || gestureGuardRef.current.wasMultiTouch) {
      return;
    }
    const seatId = e.object?.userData?.__seatId as string | undefined;
    if (!seatId) return;
    e.stopPropagation();
    const binding = bindingsRef.current.get(seatId);
    if (binding && !binding.record.occupied) {
      onSelectSeat(seatId);
    }
  };

  return (
    <>
      <color attach="background" args={['#08090D']} />

      {/* Base ambient & hemisphere fill */}
      <ambientLight ref={ambientRef} intensity={0.2} color="#C9D6F0" />
      <hemisphereLight ref={hemiRef} args={['#384566', '#16141A', 0.18]} />

      {/* Dynamic bounce light in front of Screen_Main tracking canvas color */}
      <pointLight
        ref={screenBounceRef}
        position={[0, 5.2, -0.4]}
        intensity={24}
        distance={28}
        decay={1.55}
        color="#D99B66"
      />

      {/* Subtle warm architectural wall-sconce / aisle ambiance in Trailer Dim */}
      <pointLight position={[-8.8, 4.4, -10.5]} intensity={5.5} distance={15} decay={2} color="#FFBE76" />
      <pointLight position={[8.8, 4.4, -10.5]} intensity={5.5} distance={15} decay={2} color="#FFBE76" />
      <pointLight position={[0, 4.6, -15.5]} intensity={4.0} distance={14} decay={2} color="#FFE0B5" />

      {/* House Lights (lerped on when House Lights On is toggled) */}
      {(
        [
          [-5.4, 9.4, -6.5],
          [5.4, 9.4, -6.5],
          [-5.4, 9.4, -14.8],
          [5.4, 9.4, -14.8],
        ] as [number, number, number][]
      ).map((pos, idx) => (
        <pointLight
          key={idx}
          ref={(el) => {
            houseLightRefs.current[idx] = el;
          }}
          position={pos}
          intensity={0}
          distance={26}
          decay={1.5}
          color="#FFF3E0"
        />
      ))}

      {/* Loaded Cinema GLB */}
      <primitive
        object={gltf.scene}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {/* Constrained Hall Overview OrbitControls */}
      <OrbitControls
        ref={orbitRef}
        enabled={viewMode === 'overview'}
        target={[OVERVIEW_TARGET.x, OVERVIEW_TARGET.y, OVERVIEW_TARGET.z]}
        enableDamping
        dampingFactor={0.07}
        enablePan
        panSpeed={0.6}
        rotateSpeed={0.6}
        zoomSpeed={0.8}
        touches={{
          ONE: THREE.TOUCH.ROTATE,
          TWO: THREE.TOUCH.DOLLY_PAN,
        }}
        minDistance={3.5}
        maxDistance={24.0}
        minPolarAngle={Math.PI * 0.14}
        maxPolarAngle={Math.PI * 0.56}
        onStart={() => {
          returningToOverviewRef.current = false;
        }}
      />

      {/* Selective Bloom for emissive amber stair LEDs, sconces, coves & EXIT signs */}
      <EffectComposer multisampling={4}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.0}
          luminanceSmoothing={0.22}
          intensity={0.65}
        />
      </EffectComposer>
    </>
  );
}

export function AuditoriumScene(props: AuditoriumSceneProps) {
  const orbitRef = useRef<OrbitControlsImpl | null>(null);
  const initialFov =
    typeof window !== 'undefined'
      ? computeResponsiveFov(window.innerWidth, window.innerHeight)
      : 48;

  return (
    <div className="relative h-full w-full select-none touch-none">
      <Canvas
        dpr={[1, 2]}
        camera={{
          position: [OVERVIEW_POS.x, OVERVIEW_POS.y, OVERVIEW_POS.z],
          fov: initialFov,
          near: 0.1,
          far: 120,
        }}
        style={{ touchAction: 'none' }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <CinemaInterior {...props} orbitRef={orbitRef} />
      </Canvas>
    </div>
  );
}

useGLTF.preload(CINEMA_CONFIG.modelUrl, CINEMA_CONFIG.dracoPath);
