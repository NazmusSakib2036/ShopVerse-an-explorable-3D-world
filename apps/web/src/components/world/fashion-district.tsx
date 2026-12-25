'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ShopSummary } from '@shopverse/shared-types';
import { getSkyLighting } from '@/lib/sky-lighting';
import { QUALITY_PRESETS } from '@/lib/quality';
import { useWorldStore } from '@/stores/world.store';
import type { ObstacleBox } from './camera-rig';
import { LabelSprite } from './label-sprite';

function InstancedTrees({ count }: { count: number }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);

  const transforms = useMemo(() => {
    const arr: { x: number; z: number; s: number }[] = [];
    const seeds = [
      [-26, 8], [-28, -4], [-24, -18], [-10, -20], [0, -24], [10, -20], [24, -18], [28, -4], [26, 8],
      [-32, 18], [32, 18], [-18, 22], [18, 22], [-34, -12], [34, -12], [-4, -30], [6, -32], [-16, -30],
      [16, -30], [-36, 4], [36, 4], [-20, 12], [20, 12], [44, -8], [52, 6], [60, -10], [68, 8], [76, -12],
      [-40, 24], [40, 24], [-30, 30], [30, 30], [-14, 34], [14, 34], [-2, 38], [2, -38],
      [-24, 36], [24, 36], [-38, -22], [38, -22], [-42, 0], [42, 0], [48, -18], [58, 14],
    ];
    for (let i = 0; i < Math.min(count, seeds.length); i++) {
      arr.push({ x: seeds[i][0], z: seeds[i][1], s: 0.85 + ((i * 37) % 10) * 0.05 });
    }
    return arr;
  }, [count]);

  useEffect(() => {
    if (!trunkRef.current || !crownRef.current) return;
    const dummy = new THREE.Object3D();
    transforms.forEach((t, i) => {
      dummy.position.set(t.x, 1.2 * t.s, t.z);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      trunkRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 3.2 * t.s, t.z);
      dummy.scale.set(t.s, t.s * 1.15, t.s);
      dummy.updateMatrix();
      crownRef.current!.setMatrixAt(i, dummy.matrix);
    });
    trunkRef.current.instanceMatrix.needsUpdate = true;
    crownRef.current.instanceMatrix.needsUpdate = true;
  }, [transforms]);

  if (transforms.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, transforms.length]} castShadow>
        <cylinderGeometry args={[0.22, 0.34, 2.4, 6]} />
        <meshStandardMaterial color="#8d5b3e" flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, transforms.length]} castShadow>
        <dodecahedronGeometry args={[1.65, 0]} />
        <meshStandardMaterial color="#34d399" flatShading roughness={0.75} />
      </instancedMesh>
    </group>
  );
}

function StreetLamps({ emissiveIntensity }: { emissiveIntensity: number }) {
  const spots: [number, number][] = [
    [-7, 11], [7, 11], [-7, 21], [7, 21], [-20, -1], [20, -1],
  ];
  return (
    <group>
      {spots.map(([x, z], idx) => (
        <group key={idx} position={[x, 0, z]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.14, 4.4, 6]} />
            <meshStandardMaterial color="#334155" flatShading metalness={0.4} roughness={0.5} />
          </mesh>
          <mesh position={[0, 4.6, 0]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={emissiveIntensity}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CentralPlaza() {
  const crystalRef = useRef<THREE.Mesh>(null);
  const theme = useWorldStore((s) => s.theme);

  useFrame(({ clock }) => {
    if (!crystalRef.current) return;
    const t = clock.getElapsedTime();
    crystalRef.current.rotation.y = t * 0.55;
    crystalRef.current.position.y = 3.2 + Math.sin(t * 2) * 0.28;
  });

  const crystalColor =
    theme === 'EID' ? '#fbbf24' : theme === 'POHELA_BOISHAKH' ? '#ef4444' : theme === 'WINTER' ? '#38bdf8' : '#ec4899';

  return (
    <group position={[0, 0, 14]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
        <circleGeometry args={[7.2, 24]} />
        <meshStandardMaterial color="#f8fafc" flatShading roughness={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[5.8, 6.2, 24]} />
        <meshStandardMaterial color={crystalColor} roughness={0.4} />
      </mesh>
      {/* Fountain base */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.1, 2.4, 0.9, 10]} />
        <meshStandardMaterial color="#e2e8f0" flatShading roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.85, 16]} />
        <meshStandardMaterial color="#7dd3fc" roughness={0.15} metalness={0.2} />
      </mesh>
      {/* Floating Plaza Emblem */}
      <mesh ref={crystalRef} position={[0, 3.2, 0]} castShadow>
        <octahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial
          color={crystalColor}
          emissive={crystalColor}
          emissiveIntensity={0.45}
          flatShading
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}

function ShopBuilding({
  shop,
  position,
  rotationY,
  locale,
  windowEmissive,
  onEnter,
}: {
  shop: ShopSummary;
  position: [number, number, number];
  rotationY: number;
  locale: string;
  windowEmissive: number;
  onEnter: (slug: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const primary = shop.themeConfig?.primary || '#ec4899';
  const roof = shop.themeConfig?.roof || '#fdf2f8';
  const trim = shop.themeConfig?.trim || '#1f2937';

  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onEnter(shop.slug);
      }}
    >
      {/* Raised plinth */}
      <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[11.2, 0.4, 9.2]} />
        <meshStandardMaterial color="#e2e8f0" flatShading roughness={0.8} />
      </mesh>
      {/* Main building body */}
      <mesh position={[0, 3.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[10, 6.4, 8]} />
        <meshStandardMaterial color={hovered ? '#ffffff' : roof} flatShading roughness={0.65} />
      </mesh>
      {/* Roof parapet */}
      <mesh position={[0, 7.1, 0]} castShadow>
        <boxGeometry args={[10.8, 0.75, 8.8]} />
        <meshStandardMaterial color={primary} flatShading roughness={0.45} />
      </mesh>
      {/* Awning */}
      <mesh position={[0, 3.55, 4.7]} rotation={[0.25, 0, 0]} castShadow>
        <boxGeometry args={[7.8, 0.24, 2.2]} />
        <meshStandardMaterial color={primary} flatShading roughness={0.4} />
      </mesh>
      {/* Left & Right glowing showcase windows */}
      {[-3.1, 3.1].map((wx) => (
        <mesh key={wx} position={[wx, 1.95, 4.05]}>
          <boxGeometry args={[2.5, 2.2, 0.14]} />
          <meshStandardMaterial
            color="#fef9c3"
            emissive="#fde68a"
            emissiveIntensity={hovered ? windowEmissive + 0.6 : windowEmissive}
            roughness={0.15}
          />
        </mesh>
      ))}
      {/* Clickable Entrance Door */}
      <mesh position={[0, 1.55, 4.08]}>
        <boxGeometry args={[2.2, 2.7, 0.16]} />
        <meshStandardMaterial color={trim} flatShading roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.55, 4.18]}>
        <planeGeometry args={[1.6, 2.3]} />
        <meshStandardMaterial
          color="#bae6fd"
          emissive={primary}
          emissiveIntensity={hovered ? 0.85 : 0.25}
        />
      </mesh>

      {/* Floating WebGL sign label (zero React portal unmount race conditions) */}
      <LabelSprite
        position={[0, 8.9, 1.2]}
        title={locale === 'bn' ? shop.nameBn : shop.nameEn}
        badge={String(shop.productCount ?? 0)}
        hovered={hovered}
        accentColor={primary}
        scale={1.35}
        onClick={() => onEnter(shop.slug)}
      />
    </group>
  );
}

function HorizonDistrictTeasers() {
  const teasers = [
    { x: 64, color: '#3b82f6', label: 'Electronics →' },
    { x: 86, color: '#10b981', label: 'Home & Living →' },
  ];
  return (
    <group>
      {teasers.map((t) => (
        <group key={t.x} position={[t.x, 0, -4]}>
          <mesh position={[0, 5, 0]} castShadow>
            <boxGeometry args={[12, 10, 10]} />
            <meshStandardMaterial color={t.color} flatShading roughness={0.6} transparent opacity={0.78} />
          </mesh>
          <mesh position={[0, 11.2, 0]}>
            <octahedronGeometry args={[1.4, 0]} />
            <meshStandardMaterial color={t.color} emissive={t.color} emissiveIntensity={0.4} flatShading />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export const FASHION_OBSTACLES: ObstacleBox[] = [
  { minX: -18, maxX: -6, minZ: -9.5, maxZ: 1.5 },
  { minX: 6, maxX: 18, minZ: -9.5, maxZ: 1.5 },
  { minX: -2.7, maxX: 2.7, minZ: 11.3, maxZ: 16.7 },
];

export function FashionDistrictScene({
  shops,
  locale,
  accentColor = '#ec4899',
  onEnterShop,
}: {
  shops: ShopSummary[];
  locale: string;
  accentColor?: string;
  onEnterShop: (slug: string) => void;
}) {
  const quality = useWorldStore((s) => s.quality);
  const weather = useWorldStore((s) => s.weather);
  const hour = useWorldStore((s) => s.timeOfDayHour);
  const preset = QUALITY_PRESETS[quality];
  const palette = getSkyLighting(hour, weather);

  return (
    <group>
      {/* Ground meadow tinted subtly per district */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, 0, 0]} receiveShadow>
        <planeGeometry args={[220, 160]} />
        <meshStandardMaterial color={accentColor} flatShading roughness={0.95} opacity={0.18} transparent />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[18, -0.02, 0]} receiveShadow>
        <planeGeometry args={[220, 160]} />
        <meshStandardMaterial color="#e2f7ee" flatShading roughness={0.95} />
      </mesh>
      {/* Main Fashion Boulevard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[22, 0.02, 14]} receiveShadow>
        <planeGeometry args={[140, 11]} />
        <meshStandardMaterial color="#e2e8f0" flatShading roughness={0.85} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 2]} receiveShadow>
        <planeGeometry args={[42, 8]} />
        <meshStandardMaterial color="#f1f5f9" flatShading roughness={0.82} />
      </mesh>

      <CentralPlaza />

      {shops.map((shop, idx) => {
        const defaultX = idx === 0 ? -12 : idx === 1 ? 12 : -28 + idx * 24;
        const posX = shop.doorX !== 0 ? shop.doorX : defaultX;
        const rotY = posX < 0 ? 0.14 : -0.14;
        return (
          <ShopBuilding
            key={shop.id}
            shop={shop}
            position={[posX, 0, -4]}
            rotationY={rotY}
            locale={locale}
            windowEmissive={palette.windowEmissive}
            onEnter={onEnterShop}
          />
        );
      })}

      <InstancedTrees count={preset.treeCount} />
      <StreetLamps emissiveIntensity={palette.windowEmissive + 0.3} />
      <HorizonDistrictTeasers />
    </group>
  );
}
