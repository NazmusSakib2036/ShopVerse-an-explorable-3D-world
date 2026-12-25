'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAuthStore } from '@/stores/auth.store';
import { useWorldStore } from '@/stores/world.store';

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const DEFAULT_AVATAR = {
  skinTone: '#d49a6a',
  hairColor: '#1f2937',
  outfitColor: '#4f46e5',
  accentColor: '#38bdf8',
};

// Smooth low-poly player avatar shown in Free Roam mode
export function PlayerAvatar({
  position,
  rotationY,
  moving,
}: {
  position: [number, number, number];
  rotationY: number;
  moving: boolean;
}) {
  const user = useAuthStore((s) => s.user);
  const groupRef = useRef<THREE.Group>(null);
  const colors = user?.avatarConfig ?? DEFAULT_AVATAR;

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.16 : Math.sin(t * 2.5) * 0.03;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group ref={groupRef}>
        {/* Shadow disc */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <circleGeometry args={[0.62, 16]} />
          <meshBasicMaterial color="#0f172a" transparent opacity={0.22} />
        </mesh>
        {/* Body / Tunic */}
        <mesh position={[0, 1.05, 0]} castShadow>
          <capsuleGeometry args={[0.38, 0.65, 6, 12]} />
          <meshStandardMaterial color={colors.outfitColor} flatShading roughness={0.65} />
        </mesh>
        {/* Accent scarf / collar */}
        <mesh position={[0, 1.52, 0]} castShadow>
          <torusGeometry args={[0.32, 0.08, 6, 12]} />
          <meshStandardMaterial color={colors.accentColor} flatShading roughness={0.4} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 1.98, 0]} castShadow>
          <icosahedronGeometry args={[0.34, 1]} />
          <meshStandardMaterial color={colors.skinTone} flatShading roughness={0.7} />
        </mesh>
        {/* Hair cap */}
        <mesh position={[0, 2.12, -0.04]} castShadow>
          <icosahedronGeometry args={[0.35, 0]} />
          <meshStandardMaterial color={colors.hairColor} flatShading roughness={0.85} />
        </mesh>
        {/* Glowing directional ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.68, 0.78, 24]} />
          <meshBasicMaterial color={colors.accentColor} transparent opacity={0.75} />
        </mesh>
      </group>
    </group>
  );
}

const INTRO_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 56, 76),
  new THREE.Vector3(18, 26, 46),
  new THREE.Vector3(0, 9.5, 31),
]);

const SCROLL_POS_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 9.5, 31),
  new THREE.Vector3(-11, 6.2, 16),
  new THREE.Vector3(0, 7.2, 14),
  new THREE.Vector3(11, 6.2, 16),
  new THREE.Vector3(36, 11.0, 26),
]);

const SCROLL_LOOK_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 2.5, 0),
  new THREE.Vector3(-12, 3.0, -4),
  new THREE.Vector3(0, 2.5, -8),
  new THREE.Vector3(12, 3.0, -4),
  new THREE.Vector3(75, 2.8, -2),
]);

export function CameraRig({ obstacles }: { obstacles: ObstacleBox[] }) {
  const mode = useWorldStore((s) => s.mode);
  const setMode = useWorldStore((s) => s.setMode);
  const scrollProgress = useWorldStore((s) => s.scrollProgress);
  const playerPos = useWorldStore((s) => s.playerPos);
  const playerRotY = useWorldStore((s) => s.playerRotY);
  const joystick = useWorldStore((s) => s.joystick);
  const pendingTeleport = useWorldStore((s) => s.pendingTeleport);
  const setPlayerPose = useWorldStore((s) => s.setPlayerPose);
  const clearTeleport = useWorldStore((s) => s.clearTeleport);

  const introElapsed = useRef(0);
  const smoothedScroll = useRef(0);
  const keys = useRef<Set<string>>(new Set());
  const posRef = useRef(new THREE.Vector3(...playerPos));
  const rotRef = useRef(playerRotY);
  const movingRef = useRef(false);
  const lookVec = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => keys.current.add(e.key.toLowerCase());
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (!pendingTeleport) return;
    posRef.current.set(pendingTeleport.x, pendingTeleport.y, pendingTeleport.z);
    setPlayerPose([pendingTeleport.x, pendingTeleport.y, pendingTeleport.z], rotRef.current);
    setMode('roam');
    clearTeleport();
  }, [pendingTeleport, clearTeleport, setMode, setPlayerPose]);

  const canStand = (x: number, z: number) => {
    if (Math.abs(x) > 46 || Math.abs(z) > 46) return false;
    for (const o of obstacles) {
      if (x > o.minX && x < o.maxX && z > o.minZ && z < o.maxZ) return false;
    }
    return true;
  };

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);

    if (mode === 'intro') {
      introElapsed.current = Math.min(1, introElapsed.current + delta / 4.2);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - introElapsed.current, 3);
      INTRO_CURVE.getPointAt(eased, camTarget);
      camera.position.set(camTarget.x, camTarget.y, camTarget.z);
      camera.lookAt(0, 2.6, -2);
      if (introElapsed.current >= 1) {
        setMode('scroll');
      }
      return;
    }

    if (mode === 'scroll') {
      smoothedScroll.current = THREE.MathUtils.lerp(smoothedScroll.current, scrollProgress, 1 - Math.exp(-delta * 6));
      const t = Math.max(0, Math.min(1, smoothedScroll.current));
      SCROLL_POS_CURVE.getPointAt(t, camTarget);
      SCROLL_LOOK_CURVE.getPointAt(t, lookVec);
      const alpha = 1 - Math.exp(-delta * 8);
      camera.position.set(
        THREE.MathUtils.lerp(camera.position.x, camTarget.x, alpha),
        THREE.MathUtils.lerp(camera.position.y, camTarget.y, alpha),
        THREE.MathUtils.lerp(camera.position.z, camTarget.z, alpha),
      );
      camera.lookAt(lookVec.x, lookVec.y, lookVec.z);
      return;
    }

    // Free Roam mode (WASD + Arrows + Mobile Joystick)
    let ix = joystick.x;
    let iz = joystick.y;
    if (keys.current.has('w') || keys.current.has('arrowup')) iz -= 1;
    if (keys.current.has('s') || keys.current.has('arrowdown')) iz += 1;
    if (keys.current.has('a') || keys.current.has('arrowleft')) ix -= 1;
    if (keys.current.has('d') || keys.current.has('arrowright')) ix += 1;

    const len = Math.hypot(ix, iz);
    if (len > 0.05) {
      movingRef.current = true;
      const nx = ix / Math.max(1, len);
      const nz = iz / Math.max(1, len);
      const speed = 10.5 * delta;
      const candX = posRef.current.x + nx * speed;
      const candZ = posRef.current.z + nz * speed;

      if (canStand(candX, posRef.current.z)) posRef.current.x = candX;
      if (canStand(posRef.current.x, candZ)) posRef.current.z = candZ;
      rotRef.current = Math.atan2(nx, nz);

      setPlayerPose([posRef.current.x, posRef.current.y, posRef.current.z], rotRef.current);
    } else {
      movingRef.current = false;
    }

    camTarget.set(posRef.current.x, posRef.current.y + 7.2, posRef.current.z + 11.5);
    const followAlpha = 1 - Math.exp(-delta * 6.5);
    camera.position.set(
      THREE.MathUtils.lerp(camera.position.x, camTarget.x, followAlpha),
      THREE.MathUtils.lerp(camera.position.y, camTarget.y, followAlpha),
      THREE.MathUtils.lerp(camera.position.z, camTarget.z, followAlpha),
    );
    lookVec.set(posRef.current.x, posRef.current.y + 1.8, posRef.current.z - 1.5);
    camera.lookAt(lookVec.x, lookVec.y, lookVec.z);
  });

  if (mode !== 'roam') return null;
  return (
    <PlayerAvatar
      position={playerPos}
      rotationY={playerRotY}
      moving={movingRef.current}
    />
  );
}
