import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Download,
  Eye,
  Flame,
  Grid,
  LampDesk,
  Layers,
  LayoutGrid,
  Pause,
  Play,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import {
  buildMoldFrameGeometry,
  buildPanelGeometryWithMetrics,
  geometryToBinarySTL,
  geometryToOBJ,
} from '../engine/geometryBuilder';
import { evaluateGyroidField } from '../engine/gyroidGenerator';
import { getSubstrateById } from '../engine/materials';
import {
  EvaluatedGyroidDesign,
  MaterialVisualMode,
  StudioLightingMood,
} from '../engine/types';
import { buildPanelGeometryAsync } from '../services/tpmsWorkerClient';

export interface MyceliumViewport3DProps {
  design: EvaluatedGyroidDesign;
  isDraggingParams?: boolean;
  materialMode?: MaterialVisualMode;
  onMaterialModeChange?: (mode: MaterialVisualMode) => void;
  onExportSuccess?: (label: string) => void;
  heightClass?: string;
  compact?: boolean;
}

interface SurfaceProbeInfo {
  pointWorld: [number, number, number];
  normalWorld: [number, number, number];
  coordsMm: [number, number, number];
  fieldVal: number;
  isWall: boolean;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createMyceliumProceduralTextures(baseHex: string, moisturePct: number) {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctxA = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const ctxB = bumpCanvas.getContext('2d')!;

  ctxA.fillStyle = baseHex;
  ctxA.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  let seed = 4099;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 8 + rand() * 24;
    const angle = rand() * Math.PI * 2;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    const isHempSpeck = rand() > 0.76;

    ctxA.strokeStyle = isHempSpeck
      ? 'rgba(132, 108, 79, 0.38)'
      : 'rgba(255, 251, 243, 0.44)';
    ctxA.lineWidth = isHempSpeck ? 1.55 : 0.85;
    ctxA.beginPath();
    ctxA.moveTo(x, y);
    ctxA.quadraticCurveTo((x + x2) * 0.5 + (rand() - 0.5) * 6, (y + y2) * 0.5, x2, y2);
    ctxA.stroke();

    ctxB.strokeStyle = isHempSpeck ? 'rgba(62,62,62,0.48)' : 'rgba(222,222,222,0.4)';
    ctxB.lineWidth = 1.25;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x2, y2);
    ctxB.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  const roughness = Math.max(0.6, Math.min(0.92, 0.88 - (moisturePct - 6) * 0.015));
  return { map, bumpMap, roughness };
}

function createClayPlasterMatcapTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Normalized studio window key light (upper-left), secondary warm lamp bounce (lower-right)
  const keyDir = new THREE.Vector3(-0.48, 0.68, 0.55).normalize();
  const fillDir = new THREE.Vector3(0.58, -0.32, 0.42).normalize();
  const n = new THREE.Vector3();

  let seed = 7919;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const nx = (px / (size - 1)) * 2 - 1;
      const ny = -((py / (size - 1)) * 2 - 1);
      const r2 = nx * nx + ny * ny;
      const nz = r2 <= 1 ? Math.sqrt(Math.max(0, 1 - r2)) : 0;
      n.set(nx, ny, nz).normalize();

      // Wrapped diffuse shading typical of chalky clay & cast gypsum plaster
      const keyDot = n.dot(keyDir) * 0.5 + 0.5;
      const wrappedKey = Math.pow(Math.max(0, keyDot), 1.35);
      const fillDot = Math.max(0, n.dot(fillDir));
      const fresnel = Math.pow(1 - nz, 2.2) * 0.18;
      const microGrain = (rand() - 0.5) * 4.5;

      // Blend cool concrete shadow (#7B766E) -> raw clay plaster midtone (#D8D2C6) -> chalk highlight (#F5F1E8)
      const r = Math.min(255, Math.max(0, 118 + wrappedKey * 124 + fillDot * 22 + fresnel * 48 + microGrain));
      const g = Math.min(255, Math.max(0, 113 + wrappedKey * 120 + fillDot * 17 + fresnel * 46 + microGrain));
      const b = Math.min(255, Math.max(0, 105 + wrappedKey * 114 + fillDot * 10 + fresnel * 42 + microGrain));

      const idx = (py * size + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPlasterImperfectionTextures() {
  const size = 256;
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = size;
  mapCanvas.height = size;
  const ctxM = mapCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const ctxB = bumpCanvas.getContext('2d')!;

  ctxM.fillStyle = '#F7F5F0';
  ctxM.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  let seed = 2029;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle plaster trowel marks & chalk dust variation
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 10 + rand() * 28;
    const ang = (rand() - 0.5) * 0.7;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    const darker = rand() > 0.48;

    ctxM.strokeStyle = darker ? 'rgba(206, 198, 186, 0.24)' : 'rgba(255, 253, 248, 0.28)';
    ctxM.lineWidth = 1.1 + rand() * 1.4;
    ctxM.beginPath();
    ctxM.moveTo(x, y);
    ctxM.lineTo(x2, y2);
    ctxM.stroke();

    ctxB.strokeStyle = darker ? 'rgba(98, 98, 98, 0.34)' : 'rgba(170, 170, 170, 0.28)';
    ctxB.lineWidth = 1.2;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x2, y2);
    ctxB.stroke();
  }

  // Tiny cast-plaster air-bubble pinholes & mineral specks
  for (let i = 0; i < 240; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 0.6 + rand() * 1.6;
    ctxM.fillStyle = 'rgba(176, 168, 156, 0.30)';
    ctxM.beginPath();
    ctxM.arc(cx, cy, r, 0, Math.PI * 2);
    ctxM.fill();

    ctxB.fillStyle = 'rgba(42, 42, 42, 0.45)';
    ctxB.beginPath();
    ctxB.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctxB.fill();
  }

  const map = new THREE.CanvasTexture(mapCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);

  return { map, bumpMap };
}

interface StudioSceneProps {
  geometry: THREE.BufferGeometry | null;
  moldGeometry: THREE.BufferGeometry;
  design: EvaluatedGyroidDesign;
  materialMode: MaterialVisualMode;
  lightingMood: StudioLightingMood;
  onLightingMoodChange: (mood: StudioLightingMood) => void;
  lightAzimuthDeg: number;
  opacity: number;
  cutawayEnabled: boolean;
  cutawayRatio: number;
  isSweepingSlice: boolean;
  onSweepSliceUpdate: (nextRatio: number) => void;
  showMold: boolean;
  moldLiftMm: number;
  wallArrayMode: boolean;
  turntableSpin: boolean;
  isSoftwareGl: boolean;
  resetSignal: number;
  probeInfo: SurfaceProbeInfo | null;
  onProbeHover: (info: SurfaceProbeInfo | null) => void;
  onProbeClick: (info: SurfaceProbeInfo) => void;
}

function StudioEnvironmentSetup({ lightingMood }: { lightingMood: StudioLightingMood }) {
  const { gl, scene, invalidate } = useThree();

  useEffect(() => {
    gl.localClippingEnabled = true;
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const envTex = pmrem.fromScene(env, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity =
      lightingMood === 'atelier_daylight'
        ? 0.46
        : lightingMood === 'lighter_flame'
        ? 0.24
        : lightingMood === 'night_worklamp'
        ? 0.42
        : 0.52;
    invalidate();

    return () => {
      scene.environment = null;
      envTex.dispose();
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, lightingMood, invalidate]);

  return null;
}

const LIGHTING_BACKDROPS: Record<StudioLightingMood, string> = {
  atelier_daylight: '#E7E4DC',
  night_worklamp: '#121211',
  gallery_spot: '#1B1B19',
  lighter_flame: '#0A0A0D',
};


function StudioSilverLighter({
  isLit,
  azimuthDeg,
  orbitRadius,
  isSoftwareGl,
  onToggleLighter,
}: {
  isLit: boolean;
  azimuthDeg: number;
  orbitRadius: number;
  isSoftwareGl: boolean;
  onToggleLighter: () => void;
}) {
  const flameMeshRef = useRef<THREE.Mesh | null>(null);
  const flameHaloRef = useRef<THREE.Mesh | null>(null);
  const flameLightRef = useRef<THREE.PointLight | null>(null);
  const { invalidate } = useThree();

  const rad = (azimuthDeg * Math.PI) / 180;
  const posX = Math.cos(rad) * orbitRadius;
  const posZ = Math.sin(rad) * orbitRadius;

  useFrame((state) => {
    if (!isLit || isSoftwareGl) return;
    const t = state.clock.getElapsedTime();
    const flicker =
      1 +
      Math.sin(t * 14.3) * 0.11 +
      Math.sin(t * 23.7) * 0.07 +
      Math.cos(t * 7.1) * 0.05;

    if (flameMeshRef.current) {
      flameMeshRef.current.scale.set(0.95 + flicker * 0.05, flicker, 0.95 + flicker * 0.05);
      flameMeshRef.current.rotation.z = Math.sin(t * 9.5) * 0.08;
    }
    if (flameHaloRef.current) {
      flameHaloRef.current.scale.setScalar(0.9 + flicker * 0.14);
    }
    if (flameLightRef.current) {
      flameLightRef.current.intensity = 28 * flicker;
    }
    invalidate();
  });

  return (
    <group
      position={[posX, 0.01, posZ]}
      rotation={[0, -rad + Math.PI * 0.5, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onToggleLighter();
      }}
    >
      {/* Brushed Silver Zippo Lower Case */}
      <mesh position={[0, 0.13, 0]} castShadow={!isSoftwareGl}>
        <boxGeometry args={[0.17, 0.24, 0.075]} />
        <meshStandardMaterial color="#D4D6DB" metalness={0.92} roughness={0.22} />
      </mesh>
      {/* Brass Perforated Windproof Chimney */}
      <mesh position={[0, 0.275, 0]}>
        <boxGeometry args={[0.09, 0.07, 0.055]} />
        <meshStandardMaterial color="#C8A96B" metalness={0.85} roughness={0.32} />
      </mesh>
      {/* Tiny Flint Wheel */}
      <mesh position={[0.045, 0.285, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.045, 10]} />
        <meshStandardMaterial color="#555350" metalness={0.8} roughness={0.4} />
      </mesh>
      {/* Hinged Flip-Top Cap (Open 110° when lit, closed when off) */}
      <group
        position={[-0.082, 0.25, 0]}
        rotation={[0, 0, isLit ? 1.92 : 0]}
      >
        <mesh position={[0.082, 0.06, 0]} castShadow={!isSoftwareGl}>
          <boxGeometry args={[0.17, 0.12, 0.075]} />
          <meshStandardMaterial color="#D4D6DB" metalness={0.92} roughness={0.22} />
        </mesh>
      </group>

      {/* Warm Amber Flame Core + Halo + Flickering Point Light */}
      {isLit && (
        <group position={[0, 0.35, 0]}>
          <mesh ref={flameMeshRef} position={[0, 0.06, 0]}>
            <coneGeometry args={[0.026, 0.14, 12]} />
            <meshBasicMaterial color="#FFF0B8" />
          </mesh>
          <mesh ref={flameHaloRef} position={[0, 0.065, 0]}>
            <sphereGeometry args={[0.058, 12, 12]} />
            <meshBasicMaterial color="#FF9633" transparent opacity={0.42} />
          </mesh>
          <pointLight
            ref={flameLightRef}
            position={[0, 0.14, 0]}
            color="#FFA042"
            intensity={28}
            distance={18}
            decay={1.8}
            castShadow={!isSoftwareGl}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
        </group>
      )}
    </group>
  );
}

function StudioSculptureStage({
  geometry,
  moldGeometry,
  design,
  materialMode,
  lightingMood,
  onLightingMoodChange,
  lightAzimuthDeg,
  opacity,
  cutawayEnabled,
  cutawayRatio,
  isSweepingSlice,
  onSweepSliceUpdate,
  showMold,
  moldLiftMm,
  wallArrayMode,
  turntableSpin,
  isSoftwareGl,
  resetSignal,
  probeInfo,
  onProbeHover,
  onProbeClick,
}: StudioSceneProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const sculptureGroupRef = useRef<THREE.Group | null>(null);
  const reticleRef = useRef<THREE.Mesh | null>(null);
  const lastHoverTsRef = useRef(0);
  const sweepDirRef = useRef(1);
  const sweepValRef = useRef(cutawayRatio);
  const { camera, invalidate } = useThree();

  useEffect(() => {
    sweepValRef.current = cutawayRatio;
  }, [cutawayRatio]);

  const substrate = useMemo(
    () => getSubstrateById(design.substrateId),
    [design.substrateId]
  );

  const textures = useMemo(
    () => createMyceliumProceduralTextures(substrate.tintHex, design.params.moistureContentPct),
    [substrate.tintHex, design.params.moistureContentPct]
  );

  const clayMatcap = useMemo(() => createClayPlasterMatcapTexture(), []);
  const plasterImperfections = useMemo(() => createPlasterImperfectionTextures(), []);

  useEffect(() => {
    return () => {
      textures.map.dispose();
      textures.bumpMap.dispose();
    };
  }, [textures]);

  useEffect(() => {
    return () => {
      clayMatcap.dispose();
      plasterImperfections.map.dispose();
      plasterImperfections.bumpMap.dispose();
    };
  }, [clayMatcap, plasterImperfections]);

  const panelHalfLen = (design.params.panelLengthMm * 0.01) / 2;
  const panelHalfWidth = (design.params.panelWidthMm * 0.01) / 2;
  const panelThickness = design.params.panelThicknessMm * 0.01;

  const clipPlane = useMemo(() => {
    const xCut = cutawayRatio * (panelHalfLen + 0.15);
    return new THREE.Plane(new THREE.Vector3(-1, 0, 0), xCut);
  }, [cutawayRatio, panelHalfLen]);

  // Dynamic light coordinates from lightAzimuthDeg
  const lightPos = useMemo<[number, number, number]>(() => {
    const rad = (lightAzimuthDeg * Math.PI) / 180;
    const radius = 6.8;
    return [Math.cos(rad) * radius, 7.6, Math.sin(rad) * radius];
  }, [lightAzimuthDeg]);

  // Recenter camera smoothly on Reset signal or wall/plinth toggle
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const span = Math.max(panelHalfLen * 2, panelHalfWidth * 2, 3.2) * (wallArrayMode ? 1.55 : 1);
    if (wallArrayMode) {
      cam.position.set(0.4, span * 0.45, span * 1.05);
      cam.lookAt(0, panelHalfWidth * 1.1, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, panelHalfWidth * 1.1, 0);
        controlsRef.current.update();
      }
    } else {
      cam.position.set(span * 0.64, span * 0.58, span * 0.78);
      cam.lookAt(0, panelThickness * 0.5, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, panelThickness * 0.5, 0);
        controlsRef.current.update();
      }
    }
    if (sculptureGroupRef.current) {
      sculptureGroupRef.current.rotation.y = 0;
    }
    invalidate();
  }, [
    resetSignal,
    wallArrayMode,
    camera,
    panelHalfLen,
    panelHalfWidth,
    panelThickness,
    invalidate,
  ]);

  // Orient brass surface probe ring to face normal
  useEffect(() => {
    if (!reticleRef.current || !probeInfo) return;
    const normal = new THREE.Vector3(...probeInfo.normalWorld).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      normal
    );
    reticleRef.current.quaternion.copy(quat);
    invalidate();
  }, [probeInfo, invalidate]);

  useEffect(() => {
    invalidate();
  }, [
    geometry,
    materialMode,
    lightingMood,
    lightAzimuthDeg,
    opacity,
    cutawayEnabled,
    cutawayRatio,
    isSweepingSlice,
    showMold,
    moldLiftMm,
    wallArrayMode,
    turntableSpin,
    invalidate,
  ]);

  useFrame((_, delta) => {
    let needsNext = false;
    const dt = Math.min(delta, 0.05);
    if (!isSoftwareGl && turntableSpin && !wallArrayMode && sculptureGroupRef.current) {
      sculptureGroupRef.current.rotation.y += dt * 0.24;
      needsNext = true;
    }
    if (!isSoftwareGl && isSweepingSlice && cutawayEnabled) {
      let next = sweepValRef.current + sweepDirRef.current * dt * 0.42;
      if (next >= 0.85) {
        next = 0.85;
        sweepDirRef.current = -1;
      } else if (next <= -0.85) {
        next = -0.85;
        sweepDirRef.current = 1;
      }
      sweepValRef.current = next;
      onSweepSliceUpdate(Number(next.toFixed(3)));
      needsNext = true;
    }
    if (!isSoftwareGl && controlsRef.current) {
      controlsRef.current.update();
    }
    if (needsNext) {
      invalidate();
    }
  });

  const extractProbeFromEvent = useCallback(
    (e: ThreeEvent<PointerEvent | MouseEvent>): SurfaceProbeInfo | null => {
      if (wallArrayMode) return null;
      const worldPt = e.point.clone();
      const localPt = sculptureGroupRef.current
        ? sculptureGroupRef.current.worldToLocal(worldPt.clone())
        : worldPt.clone();

      const xMm = localPt.x * 100 + design.params.panelLengthMm * 0.5;
      const yMm = localPt.z * 100 + design.params.panelWidthMm * 0.5;
      const zMm = Math.max(0, Math.min(design.params.panelThicknessMm, localPt.y * 100));
      const fVal = evaluateGyroidField(xMm, yMm, zMm, design.params);
      const isWall =
        Math.abs(fVal - design.params.surfaceOffsetC) <= design.params.wallThresholdT;

      const worldNormal = e.face
        ? e.face.normal
            .clone()
            .transformDirection(e.object.matrixWorld)
            .normalize()
        : new THREE.Vector3(0, 1, 0);

      return {
        pointWorld: [e.point.x, e.point.y, e.point.z],
        normalWorld: [worldNormal.x, worldNormal.y, worldNormal.z],
        coordsMm: [
          Number(xMm.toFixed(1)),
          Number(yMm.toFixed(1)),
          Number(zMm.toFixed(1)),
        ],
        fieldVal: Number(fVal.toFixed(3)),
        isWall,
      };
    },
    [design.params, wallArrayMode]
  );

  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const now = performance.now();
      if (now - lastHoverTsRef.current < 45) return;
      lastHoverTsRef.current = now;
      const info = extractProbeFromEvent(e);
      if (info) {
        onProbeHover(info);
        document.body.style.cursor = 'crosshair';
      }
    },
    [extractProbeFromEvent, onProbeHover]
  );

  const handlePointerOut = useCallback(() => {
    document.body.style.cursor = 'default';
    onProbeHover(null);
  }, [onProbeHover]);

  useEffect(() => {
    if (wallArrayMode) {
      document.body.style.cursor = 'default';
    }
    return () => {
      document.body.style.cursor = 'default';
    };
  }, [wallArrayMode]);

  const handleMeshClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const info = extractProbeFromEvent(e);
      if (info) {
        onProbeClick(info);
      }
    },
    [extractProbeFromEvent, onProbeClick]
  );

  const activeClipping = cutawayEnabled && !wallArrayMode ? [clipPlane] : [];
  const effectiveOpacity =
    materialMode === 'translucent_study' ? Math.min(opacity, 0.58) : opacity;
  const isTransparent =
    effectiveOpacity < 0.99 || materialMode === 'translucent_study';
  const backdropColor = LIGHTING_BACKDROPS[lightingMood];
  const isDaylight = lightingMood === 'atelier_daylight';

  const plinthWidth = panelHalfLen * 2.26;
  const plinthDepth = panelHalfWidth * 2.26;

  const renderSculptureMaterial = () => {
    if (materialMode === 'wireframe') {
      return (
        <meshStandardMaterial
          color={isDaylight ? '#181817' : '#D4FF38'}
          wireframe
          roughness={0.48}
          clippingPlanes={activeClipping}
        />
      );
    }
    if (materialMode === 'sculptural_clay') {
      return (
        <meshMatcapMaterial
          matcap={clayMatcap}
          map={plasterImperfections.map}
          bumpMap={plasterImperfections.bumpMap}
          bumpScale={0.024}
          transparent={isTransparent}
          opacity={effectiveOpacity}
          side={THREE.DoubleSide}
          clippingPlanes={activeClipping}
        />
      );
    }
    if (materialMode === 'charcoal_bronze') {
      return (
        <meshStandardMaterial
          color="#2A2927"
          roughness={0.36}
          metalness={0.62}
          transparent={isTransparent}
          opacity={effectiveOpacity}
          side={THREE.DoubleSide}
          clippingPlanes={activeClipping}
        />
      );
    }
    if (materialMode === 'translucent_study') {
      return (
        <meshPhysicalMaterial
          color={isDaylight ? '#445242' : '#D4FF38'}
          roughness={0.22}
          metalness={0.05}
          transmission={0}
          transparent
          opacity={effectiveOpacity}
          side={THREE.DoubleSide}
          clippingPlanes={activeClipping}
        />
      );
    }
    return (
      <meshStandardMaterial
        map={textures.map}
        bumpMap={textures.bumpMap}
        bumpScale={0.018}
        roughness={textures.roughness}
        metalness={0.02}
        transparent={isTransparent}
        opacity={effectiveOpacity}
        side={THREE.DoubleSide}
        clippingPlanes={activeClipping}
      />
    );
  };

  return (
    <>
      <color attach="background" args={[backdropColor]} />
      <fog attach="fog" args={[backdropColor, 13, 34]} />
      <StudioEnvironmentSetup lightingMood={lightingMood} />

      {/* Dynamic Atelier Lighting Rig Driven by lightAzimuthDeg */}
      {lightingMood === 'atelier_daylight' && (
        <>
          <hemisphereLight args={['#F5F7FA', '#CFC8BA', 0.88]} />
          <directionalLight
            position={lightPos}
            intensity={1.8}
            color="#F7F9FC"
            castShadow={!isSoftwareGl}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight
            position={[-lightPos[0] * 0.8, 3.6, -lightPos[2] * 0.8]}
            intensity={0.55}
            color="#EAD9C3"
          />
        </>
      )}

      {lightingMood === 'night_worklamp' && (
        <>
          <hemisphereLight args={['#8E9AAF', '#1A1816', 0.34]} />
          <spotLight
            position={[lightPos[0] * 0.85, 6.4, lightPos[2] * 0.85]}
            angle={0.56}
            penumbra={0.65}
            intensity={105}
            distance={28}
            decay={2}
            color="#FFD29D"
            castShadow={!isSoftwareGl}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight
            position={[-lightPos[0] * 0.85, 4.2, -lightPos[2] * 0.85]}
            intensity={0.85}
            color="#9BB1C9"
          />
        </>
      )}

      {lightingMood === 'gallery_spot' && (
        <>
          <hemisphereLight args={['#EFECE6', '#1E1D1B', 0.42]} />
          <spotLight
            position={[lightPos[0] * 0.45, 8.6, lightPos[2] * 0.45 + 1.5]}
            angle={0.48}
            penumbra={0.5}
            intensity={115}
            distance={28}
            decay={2}
            color="#FFF5E6"
            castShadow={!isSoftwareGl}
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight
            position={[-lightPos[0] * 0.6, 3.5, 4.0]}
            intensity={0.45}
            color="#D4D2CC"
          />
        </>
      )}

      {lightingMood === 'lighter_flame' && (
        <>
          <hemisphereLight args={['#3E4E68', '#14110F', 0.22]} />
          <directionalLight
            position={[-4.5, 5.2, -5.0]}
            intensity={0.48}
            color="#738AA8"
          />
        </>
      )}

      {wallArrayMode ? (
        /* 2x2 Architectural Gallery Wall Installation View */
        <group>
          {/* Raw Board-Formed Concrete Gallery Wall Backdrop */}
          <mesh
            position={[0, panelHalfWidth * 2.35, -0.18]}
            receiveShadow={!isSoftwareGl}
          >
            <boxGeometry
              args={[panelHalfLen * 5.2, panelHalfWidth * 5.2, 0.25]}
            />
            <meshStandardMaterial
              color={isDaylight ? '#CFCBC2' : '#252422'}
              roughness={0.94}
              metalness={0.03}
            />
          </mesh>

          {geometry &&
            [
              [-panelHalfLen - 0.02, panelHalfWidth * 1.15],
              [panelHalfLen + 0.02, panelHalfWidth * 1.15],
              [-panelHalfLen - 0.02, panelHalfWidth * 3.25],
              [panelHalfLen + 0.02, panelHalfWidth * 3.25],
            ].map(([xOff, yOff], idx) => (
              <mesh
                key={idx}
                geometry={geometry}
                position={[xOff, yOff, 0]}
                rotation={[Math.PI / 2, 0, idx % 2 === 1 ? Math.PI : 0]}
                castShadow={!isSoftwareGl}
                receiveShadow={!isSoftwareGl}
              >
                {renderSculptureMaterial()}
              </mesh>
            ))}
        </group>
      ) : (
        /* Single Sculptor's Workbench Plinth Stage */
        <group ref={sculptureGroupRef}>
          {/* Concrete Plinth Slab */}
          <mesh position={[0, -0.045, 0]} receiveShadow={!isSoftwareGl}>
            <boxGeometry args={[plinthWidth, 0.08, plinthDepth]} />
            <meshStandardMaterial
              color={isDaylight ? '#D6D2C9' : '#21201E'}
              roughness={0.92}
              metalness={0.04}
            />
          </mesh>

          {/* Welded Brushed Steel Turntable Base Frame */}
          <mesh position={[0, -0.105, 0]} receiveShadow={!isSoftwareGl}>
            <boxGeometry args={[plinthWidth + 0.14, 0.04, plinthDepth + 0.14]} />
            <meshStandardMaterial
              color={isDaylight ? '#3A3936' : '#2D2C2A'}
              roughness={0.44}
              metalness={0.65}
            />
          </mesh>

          {/* Brass Millimeter Scale Caliper Rails */}
          <mesh position={[0, -0.004, plinthDepth * 0.5 + 0.03]}>
            <boxGeometry args={[panelHalfLen * 2, 0.008, 0.018]} />
            <meshStandardMaterial color="#B59862" roughness={0.38} metalness={0.72} />
          </mesh>
          <mesh position={[-plinthWidth * 0.5 - 0.03, -0.004, 0]}>
            <boxGeometry args={[0.018, 0.008, panelHalfWidth * 2]} />
            <meshStandardMaterial color="#B59862" roughness={0.38} metalness={0.72} />
          </mesh>

          {/* Cutaway Plane Indicator Wire */}
          {cutawayEnabled && (
            <mesh position={[cutawayRatio * (panelHalfLen + 0.15), panelThickness * 0.5, 0]}>
              <boxGeometry args={[0.008, panelThickness + 0.25, panelHalfWidth * 2.15]} />
              <meshBasicMaterial
                color={isDaylight ? '#141414' : '#D4FF38'}
                transparent
                opacity={0.85}
              />
            </mesh>
          )}

          {/* Main Interactive TPMS Mesh (Hover Probe + Click-to-Slice) */}
          {geometry && (
            <mesh
              geometry={geometry}
              castShadow={!isSoftwareGl}
              receiveShadow={!isSoftwareGl}
              onPointerMove={handlePointerMove}
              onPointerOut={handlePointerOut}
              onClick={handleMeshClick}
            >
              {renderSculptureMaterial()}
            </mesh>
          )}

          {/* Optional Explodable Casting Mold Frame */}
          {showMold && (
            <mesh geometry={moldGeometry} position={[0, moldLiftMm * 0.01, 0]}>
              <meshStandardMaterial
                color={isDaylight ? '#8F775A' : '#57534E'}
                roughness={0.55}
                metalness={0.14}
                transparent
                opacity={0.52}
                side={THREE.DoubleSide}
              />
            </mesh>
          )}

          {/* Sculptor's Silver Lighter on Workbench Plinth (click to flick flame!) */}
          <StudioSilverLighter
            isLit={lightingMood === 'lighter_flame'}
            azimuthDeg={lightAzimuthDeg}
            orbitRadius={Math.min(plinthWidth, plinthDepth) * 0.46}
            isSoftwareGl={isSoftwareGl}
            onToggleLighter={() =>
              onLightingMoodChange(
                lightingMood === 'lighter_flame' ? 'night_worklamp' : 'lighter_flame'
              )
            }
          />
        </group>
      )}

      {/* World-Space Brass Surface Probe Reticle */}
      {probeInfo && !wallArrayMode && (
        <mesh
          ref={reticleRef}
          position={[
            probeInfo.pointWorld[0] + probeInfo.normalWorld[0] * 0.012,
            probeInfo.pointWorld[1] + probeInfo.normalWorld[1] * 0.012,
            probeInfo.pointWorld[2] + probeInfo.normalWorld[2] * 0.012,
          ]}
        >
          <ringGeometry args={[0.045, 0.072, 24]} />
          <meshBasicMaterial
            color="#D4FF38"
            side={THREE.DoubleSide}
            depthTest={false}
          />
        </mesh>
      )}

      {/* Studio Concrete Floor Plane & Subtle Reference Grid */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.126, 0]}
        receiveShadow={!isSoftwareGl}
      >
        <planeGeometry args={[48, 48]} />
        <meshStandardMaterial
          color={isDaylight ? '#DFDCD3' : '#10100F'}
          roughness={0.95}
          metalness={0.02}
        />
      </mesh>
      <gridHelper
        args={[
          Math.max(12, Math.ceil(panelHalfLen * 3.2)),
          28,
          isDaylight ? '#C9C5BA' : '#262523',
          isDaylight ? '#D6D2C8' : '#1A1918',
        ]}
        position={[0, -0.124, 0]}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping={!isSoftwareGl}
        dampingFactor={0.08}
        minDistance={1.8}
        maxDistance={22}
        maxPolarAngle={Math.PI * 0.485}
        onChange={() => invalidate()}
      />
    </>
  );
}

export function MyceliumViewport3D({
  design,
  isDraggingParams = false,
  materialMode: controlledMaterialMode,
  onMaterialModeChange,
  onExportSuccess,
  heightClass = 'h-[540px] lg:h-[620px]',
  compact = false,
}: MyceliumViewport3DProps) {
  const [internalMaterialMode, setInternalMaterialMode] =
    useState<MaterialVisualMode>('sculptural_clay');
  const materialMode = controlledMaterialMode ?? internalMaterialMode;
  const setMaterialMode = (m: MaterialVisualMode) => {
    setInternalMaterialMode(m);
    onMaterialModeChange?.(m);
  };

  const [lightingMood, setLightingMood] =
    useState<StudioLightingMood>('night_worklamp');
  const [lightAzimuthDeg, setLightAzimuthDeg] = useState<number>(38);
  const [opacity, setOpacity] = useState<number>(1.0);
  const [cutawayEnabled, setCutawayEnabled] = useState<boolean>(false);
  const [cutawayRatio, setCutawayRatio] = useState<number>(0.15);
  const [isSweepingSlice, setIsSweepingSlice] = useState<boolean>(false);
  const [showMold, setShowMold] = useState<boolean>(false);
  const [moldLiftMm, setMoldLiftMm] = useState<number>(0);
  const [wallArrayMode, setWallArrayMode] = useState<boolean>(false);
  const [turntableSpin, setTurntableSpin] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [hudExpanded, setHudExpanded] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [probeInfo, setProbeInfo] = useState<SurfaceProbeInfo | null>(null);

  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const [isMeshing, setIsMeshing] = useState<boolean>(false);
  const [meshResLabel, setMeshResLabel] = useState<'draft' | 'studio'>('studio');

  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const latestGeomRef = useRef<THREE.BufferGeometry | null>(null);

  const paramKey = useMemo(
    () =>
      JSON.stringify({
        f: design.params.geometryFamily,
        l: design.params.panelLengthMm,
        w: design.params.panelWidthMm,
        h: design.params.panelThicknessMm,
        c: design.params.cellSizeMm,
        o: design.params.surfaceOffsetC,
        t: design.params.wallThresholdT,
        a: design.params.orientationDeg,
        b: design.params.backingThicknessMm,
      }),
    [design.params]
  );

  // Progressive meshing via Web Worker: instant draft mesh while dragging, studio mesh on settle
  useEffect(() => {
    let cancelled = false;
    const resolution = isDraggingParams ? 'drag_preview' : 'preview';
    const delayMs = isDraggingParams ? 0 : 120;

    const timer = window.setTimeout(async () => {
      setIsMeshing(true);
      try {
        const { geometry: nextGeom } = await buildPanelGeometryAsync(
          design.params,
          resolution
        );
        if (cancelled) {
          nextGeom.dispose();
          return;
        }
        if (latestGeomRef.current) {
          latestGeomRef.current.dispose();
        }
        latestGeomRef.current = nextGeom;
        setGeometry(nextGeom);
        setMeshResLabel(resolution === 'drag_preview' ? 'draft' : 'studio');
      } finally {
        if (!cancelled) setIsMeshing(false);
      }
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [paramKey, isDraggingParams, design.params]);

  useEffect(() => {
    return () => {
      if (latestGeomRef.current) {
        latestGeomRef.current.dispose();
        latestGeomRef.current = null;
      }
    };
  }, []);

  const moldGeometry = useMemo(
    () => buildMoldFrameGeometry(design.params),
    [
      design.params.panelLengthMm,
      design.params.panelWidthMm,
      design.params.panelThicknessMm,
    ]
  );

  useEffect(() => {
    return () => {
      moldGeometry.dispose();
    };
  }, [moldGeometry]);

  const handleProbeClick = useCallback(
    (info: SurfaceProbeInfo) => {
      const halfLenMm = design.params.panelLengthMm * 0.5;
      const ratio = Math.max(
        -0.85,
        Math.min(0.85, (info.coordsMm[0] - halfLenMm) / (halfLenMm + 15))
      );
      setCutawayEnabled(true);
      setIsSweepingSlice(false);
      setCutawayRatio(Number(ratio.toFixed(2)));
    },
    [design.params.panelLengthMm]
  );

  const handleExport = useCallback(
    (format: 'stl' | 'obj', target: 'panel' | 'mold') => {
      const exportGeom =
        target === 'panel'
          ? buildPanelGeometryWithMetrics(design.params, 'export').geometry
          : buildMoldFrameGeometry(design.params);
      const blob =
        format === 'stl'
          ? geometryToBinarySTL(exportGeom)
          : geometryToOBJ(
              exportGeom,
              `${design.name.replace(/\s+/g, '_')}_${design.params.geometryFamily}`
            );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dims = `${design.params.panelLengthMm}x${design.params.panelWidthMm}x${design.params.panelThicknessMm}mm`;
      a.download = `${design.name.toLowerCase().replace(/[^a-z0-9-_]/g, '_')}_${target}_${dims}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      exportGeom.dispose();
      onExportSuccess?.(
        `Exported ${target === 'panel' ? 'Watertight TPMS Sculpture' : 'Perimeter Mold Frame'} (${format.toUpperCase()})`
      );
    },
    [design.name, design.params, onExportSuccess]
  );

  const substrate = getSubstrateById(design.substrateId);

  return (
    <div className="border border-[#D8D5CD] bg-[#FAF9F6] flex flex-col">
      {/* Top Workbench Bar: Material Rendering Toggle, Surface Finishes & Spatial Views */}
      <div className="px-4 py-2.5 border-b border-[#D8D5CD] bg-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Material Rendering Mode Toggle: Raw Sculpture (Matcap) vs Computational Mesh (Wireframe) */}
          <div className="inline-flex items-center border border-[#141414] bg-[#FAF9F6]">
            <span className="px-2.5 py-1 text-[10px] font-mono text-[#5E5C57] border-r border-[#D8D5CD] whitespace-nowrap">
              Material Rendering
            </span>
            <button
              type="button"
              onClick={() => setMaterialMode('sculptural_clay')}
              className={`px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                materialMode !== 'wireframe'
                  ? 'bg-[#141414] text-[#D4FF38]'
                  : 'text-[#141414] hover:bg-[#EBE9E2]'
              }`}
              title="Clay/plaster matcap shader with cast surface imperfections"
            >
              Raw Sculpture
            </button>
            <button
              type="button"
              onClick={() => setMaterialMode('wireframe')}
              className={`px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                materialMode === 'wireframe'
                  ? 'bg-[#141414] text-[#D4FF38]'
                  : 'text-[#141414] hover:bg-[#EBE9E2]'
              }`}
              title="Computational triangle mesh wireframe"
            >
              Computational Mesh
            </button>
          </div>

          {/* Secondary Sculpture Surface Finishes */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['sculptural_clay', 'Plaster Matcap'],
                ['mycelium_composite', 'Mycelium'],
                ['charcoal_bronze', 'Iron'],
                ['translucent_study', 'Resin'],
              ] as [MaterialVisualMode, string][]
            ).map(([modeKey, label]) => {
              const active = materialMode === modeKey;
              return (
                <button
                  key={modeKey}
                  type="button"
                  onClick={() => setMaterialMode(modeKey)}
                  className={`px-2 py-1 text-[11px] font-medium transition-colors border whitespace-nowrap ${
                    active
                      ? 'bg-[#141414] text-[#FAF9F6] border-[#141414]'
                      : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Atelier Lighting Mood Switcher */}
          <div className="inline-flex items-center border border-[#D8D5CD] bg-[#FAF9F6]">
            <span
              className="px-2 py-1 text-[#5E5C57] border-r border-[#D8D5CD]"
              title="Atelier Lighting"
            >
              <LampDesk className="w-3 h-3" />
            </span>
            {(
              [
                ['night_worklamp', 'Worklamp'],
                ['lighter_flame', 'Lighter'],
                ['atelier_daylight', 'Daylight'],
                ['gallery_spot', 'Gallery'],
              ] as [StudioLightingMood, string][]
            ).map(([mood, label]) => (
              <button
                key={mood}
                type="button"
                onClick={() => setLightingMood(mood)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  lightingMood === mood
                    ? mood === 'lighter_flame'
                      ? 'bg-[#C98A3A] text-[#141414] font-semibold'
                      : 'bg-[#141414] text-[#FAF9F6]'
                    : 'text-[#141414] hover:bg-[#EBE9E2]'
                }`}
              >
                {mood === 'lighter_flame' && <Flame className="w-3 h-3" />}
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setWallArrayMode((v) => !v);
              setProbeInfo(null);
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap ${
              wallArrayMode
                ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
            }`}
            title="Preview 2x2 interlocking architectural gallery wall array"
          >
            <LayoutGrid className="w-3 h-3" />
            {wallArrayMode ? '2×2 Wall Array' : 'Gallery Wall'}
          </button>

          <button
            type="button"
            onClick={() => {
              setCutawayEnabled((v) => !v);
              if (cutawayEnabled) setIsSweepingSlice(false);
            }}
            disabled={wallArrayMode}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap disabled:opacity-40 ${
              cutawayEnabled && !wallArrayMode
                ? 'bg-[#D4FF38] text-[#141414] border-[#141414]'
                : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
            }`}
          >
            <Scissors className="w-3 h-3" />
            Section
          </button>

          <button
            type="button"
            onClick={() => setShowMold((v) => !v)}
            disabled={wallArrayMode}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap disabled:opacity-40 ${
              showMold && !wallArrayMode
                ? 'bg-[#141414] text-[#FAF9F6] border-[#141414]'
                : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
            }`}
          >
            <Box className="w-3 h-3" />
            Mold Frame
          </button>

          {!isSoftwareGl && !wallArrayMode && (
            <button
              type="button"
              onClick={() => setTurntableSpin((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap ${
                turntableSpin
                  ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                  : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD] hover:border-[#141414]'
              }`}
              title="Toggle sculptural turntable inspection"
            >
              {turntableSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              Turntable
            </button>
          )}

          <button
            type="button"
            onClick={() => setResetSignal((n) => n + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-[#D8D5CD] bg-[#FAF9F6] text-[#141414] hover:border-[#141414] transition-colors whitespace-nowrap"
            title="Reset 3D camera angle"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Central Interactive WebGL / R3F Sculpture Canvas */}
      <div
        className="relative w-full"
        style={{ backgroundColor: LIGHTING_BACKDROPS[lightingMood] }}
      >
        <div className={`relative w-full ${heightClass}`}>
          {contextLost ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#141414] text-[#FAF9F6]">
              <p className="text-sm font-medium mb-2">WebGL context interrupted</p>
              <p className="text-xs text-[#A3A3A3] max-w-md">
                The graphics context was released by the browser. Restore below to resume sculpting.
              </p>
              <button
                type="button"
                onClick={() => {
                  setContextLost(false);
                  setResetSignal((n) => n + 1);
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold bg-[#D4FF38] text-[#141414]"
              >
                Restore 3D Workbench
              </button>
            </div>
          ) : (
            <Canvas
              frameloop="demand"
              dpr={isSoftwareGl ? 1 : [1, 1.75]}
              shadows={!isSoftwareGl}
              camera={{ fov: 36, near: 0.08, far: 120, position: [4.6, 4.1, 5.4] }}
              gl={{
                antialias: !isSoftwareGl,
                powerPreference: 'high-performance',
                localClippingEnabled: true,
              }}
              onCreated={({ gl }) => {
                const canvas = gl.domElement;
                const onLost = (e: Event) => {
                  e.preventDefault();
                  setContextLost(true);
                };
                const onRestored = () => {
                  setContextLost(false);
                };
                canvas.addEventListener('webglcontextlost', onLost, false);
                canvas.addEventListener('webglcontextrestored', onRestored, false);
              }}
            >
              <StudioSculptureStage
                geometry={geometry}
                moldGeometry={moldGeometry}
                design={design}
                materialMode={materialMode}
                lightingMood={lightingMood}
                onLightingMoodChange={setLightingMood}
                lightAzimuthDeg={lightAzimuthDeg}
                opacity={opacity}
                cutawayEnabled={cutawayEnabled}
                cutawayRatio={cutawayRatio}
                isSweepingSlice={isSweepingSlice}
                onSweepSliceUpdate={setCutawayRatio}
                showMold={showMold}
                moldLiftMm={moldLiftMm}
                wallArrayMode={wallArrayMode}
                turntableSpin={turntableSpin}
                isSoftwareGl={isSoftwareGl}
                resetSignal={resetSignal}
                probeInfo={probeInfo}
                onProbeHover={setProbeInfo}
                onProbeClick={handleProbeClick}
              />
            </Canvas>
          )}

          {/* Top-Left Specimen Tag (Solid Charcoal Backing — Zero backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#141414] text-[#FAF9F6] text-[11px] font-mono border border-[#2E2D2A]">
              <span className="text-[#D4FF38] capitalize">
                {design.params.geometryFamily.replace('_', '-')}
              </span>
              <span className="text-[#7A7770]">·</span>
              <span className="tabular-nums">
                {design.params.panelLengthMm} × {design.params.panelWidthMm} ×{' '}
                {design.params.panelThicknessMm} mm
              </span>
            </div>
            {isMeshing && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#D4FF38] text-[#141414] text-[10px] font-mono">
                Carving {meshResLabel === 'draft' ? 'draft form…' : 'studio mesh…'}
              </div>
            )}
          </div>

          {/* Top-Right Acoustic & Mass Caliper Readout */}
          <div className="pointer-events-none absolute top-3 right-3 text-right">
            <div className="inline-flex items-center gap-3 px-3 py-1 bg-[#141414] text-[#FAF9F6] text-[11px] font-mono border border-[#2E2D2A]">
              <span>
                φ{' '}
                <strong className="text-[#D4FF38] tabular-nums">
                  {design.measured.actualPorosityPct.toFixed(1)}%
                </strong>
              </span>
              <span>
                α <strong className="tabular-nums">{design.avgAbsorption.toFixed(2)}</strong>
              </span>
              <span>
                <strong className="tabular-nums">{design.massKg.toFixed(2)} kg</strong>
              </span>
            </div>
          </div>

          {/* Bottom-Right Live Raycast Surface Probe Readout */}
          {!compact && !wallArrayMode && (
            <div className="pointer-events-none absolute bottom-3 right-3">
              {probeInfo ? (
                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 bg-[#141414] text-[#FAF9F6] text-[11px] font-mono border border-[#D4FF38] tabular-nums">
                  <Crosshair className="w-3 h-3 text-[#D4FF38]" />
                  <span>
                    ({probeInfo.coordsMm[0]}, {probeInfo.coordsMm[1]}, {probeInfo.coordsMm[2]}) mm
                  </span>
                  <span className="text-[#9E9B93]">·</span>
                  <span>F={probeInfo.fieldVal}</span>
                  <span className="text-[#D4FF38]">Click to slice</span>
                </div>
              ) : (
                <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#141414] text-[#9E9B93] text-[10px] font-mono border border-[#2E2D2A]">
                  <Crosshair className="w-3 h-3" />
                  Hover sculpture to probe · Click to section-slice
                </div>
              )}
            </div>
          )}

          {/* Collapsible Specimen Physical Specs Drawer (Bottom-Left) */}
          {!compact && (
            <div className="absolute bottom-3 left-3 z-10">
              <button
                type="button"
                onClick={() => setHudExpanded((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#141414] text-[#FAF9F6] text-[11px] font-mono border border-[#2E2D2A] hover:border-[#D4FF38]"
              >
                <Layers className="w-3 h-3 text-[#D4FF38]" />
                Physical Specs
                {hudExpanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronUp className="w-3 h-3" />
                )}
              </button>

              {hudExpanded && (
                <div className="mt-1.5 w-72 bg-[#141414] text-[#FAF9F6] border border-[#2E2D2A] p-3 text-[11px] font-mono space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">Substrate</span>
                    <span className="truncate max-w-[140px]">{substrate.fungalSpecies}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">Unit Cell</span>
                    <span className="tabular-nums">{design.params.cellSizeMm} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">Min Strut</span>
                    <span className="tabular-nums">{design.measured.minWallThicknessMm} mm</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">Tortuosity τ</span>
                    <span className="tabular-nums">{design.measured.geometricTortuosity}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">S/V Ratio</span>
                    <span className="tabular-nums">{design.measured.surfaceToVolumeMm1} mm⁻¹</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#9E9B93]">Percolation</span>
                    <span
                      className={
                        design.measured.openPorePercolation ? 'text-[#D4FF38]' : 'text-red-400'
                      }
                    >
                      {design.measured.openPorePercolation ? 'Open Channels' : 'Occluded'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Interactive Inspection Bar: Lamp Angle, Opacity, Slice Sweep, Mold Lift & CAD Exports */}
      <div className="px-4 py-3 border-t border-[#D8D5CD] bg-[#EFECE6] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-[11px] font-mono text-[#141414]">
            <Compass className="w-3.5 h-3.5 text-[#5E5C57]" />
            <span>Lamp Angle</span>
            <input
              type="range"
              min={0}
              max={360}
              step={5}
              value={lightAzimuthDeg}
              onChange={(e) => setLightAzimuthDeg(Number(e.target.value))}
              className="w-20"
            />
            <span className="tabular-nums w-8">{lightAzimuthDeg}°</span>
          </label>

          <label className="flex items-center gap-2 text-[11px] font-mono text-[#141414]">
            <Eye className="w-3.5 h-3.5 text-[#5E5C57]" />
            <span>Opacity</span>
            <input
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-16"
            />
            <span className="tabular-nums w-8">{Math.round(opacity * 100)}%</span>
          </label>

          {cutawayEnabled && !wallArrayMode && (
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-[11px] font-mono text-[#141414]">
                <Grid className="w-3.5 h-3.5 text-[#5E5C57]" />
                <span>Slice</span>
                <input
                  type="range"
                  min={-0.85}
                  max={0.85}
                  step={0.05}
                  value={cutawayRatio}
                  onChange={(e) => {
                    setIsSweepingSlice(false);
                    setCutawayRatio(Number(e.target.value));
                  }}
                  className="w-20"
                />
                <span className="tabular-nums w-9">{Math.round(cutawayRatio * 100)}%</span>
              </label>
              {!isSoftwareGl && (
                <button
                  type="button"
                  onClick={() => setIsSweepingSlice((v) => !v)}
                  className={`px-2 py-0.5 text-[10px] font-mono border ${
                    isSweepingSlice
                      ? 'bg-[#141414] text-[#D4FF38] border-[#141414]'
                      : 'bg-[#FAF9F6] text-[#141414] border-[#D8D5CD]'
                  }`}
                >
                  {isSweepingSlice ? 'Pause Sweep' : 'Sweep Slice'}
                </button>
              )}
            </div>
          )}

          {showMold && !wallArrayMode && (
            <label className="flex items-center gap-2 text-[11px] font-mono text-[#141414]">
              <span>Demold Lift</span>
              <input
                type="range"
                min={0}
                max={45}
                step={1}
                value={moldLiftMm}
                onChange={(e) => setMoldLiftMm(Number(e.target.value))}
                className="w-16"
              />
              <span className="tabular-nums w-9">{moldLiftMm}mm</span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('stl', 'panel')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-[#141414] bg-[#141414] text-[#FAF9F6] hover:bg-[#D4FF38] hover:text-[#141414] transition-colors whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            STL
          </button>
          <button
            type="button"
            onClick={() => handleExport('obj', 'panel')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-[#D8D5CD] bg-[#FAF9F6] text-[#141414] hover:border-[#141414] transition-colors whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            OBJ
          </button>
          <button
            type="button"
            onClick={() => handleExport('stl', 'mold')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-[#D8D5CD] bg-[#FAF9F6] text-[#141414] hover:border-[#141414] transition-colors whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            Mold Frame
          </button>
        </div>
      </div>
    </div>
  );
}

export default MyceliumViewport3D;
