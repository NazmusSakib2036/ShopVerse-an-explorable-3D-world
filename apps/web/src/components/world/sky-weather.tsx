'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeatherMode } from '@shopverse/shared-types';
import { getSkyLighting } from '@/lib/sky-lighting';
import { QUALITY_PRESETS } from '@/lib/quality';
import { useWorldStore } from '@/stores/world.store';

function WeatherParticles({ weather, count }: { weather: WeatherMode; count: number }) {
  const ref = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 90;
      arr[i * 3 + 1] = Math.random() * 34;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    return arr;
  }, [count]);

  useFrame((_, delta) => {
    if (!ref.current || weather === 'CLEAR' || weather === 'FOG') return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const speed = weather === 'RAIN' ? 20 : weather === 'SNOW' ? 3.2 : 2.2;
    const drift = weather === 'FESTIVE' ? 1.8 : weather === 'SNOW' ? 0.8 : 0;

    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) - speed * delta;
      let x = attr.getX(i) + Math.sin(y * 0.4 + i) * drift * delta;
      if (y < 0) {
        y = 32;
        x = (Math.random() - 0.5) * 90;
      }
      attr.setY(i, y);
      attr.setX(i, x);
    }
    attr.needsUpdate = true;
  });

  if (weather === 'CLEAR' || weather === 'FOG' || count === 0) return null;

  const color = weather === 'RAIN' ? '#93c5fd' : weather === 'SNOW' ? '#ffffff' : '#fb7185';
  const size = weather === 'RAIN' ? 0.16 : weather === 'SNOW' ? 0.24 : 0.28;

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={size} transparent opacity={weather === 'RAIN' ? 0.65 : 0.88} />
    </points>
  );
}

function Clouds() {
  const groupRef = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () => [
      { pos: [-26, 26, -24] as [number, number, number], s: 1.4 },
      { pos: [18, 28, -32] as [number, number, number], s: 1.7 },
      { pos: [42, 25, -18] as [number, number, number], s: 1.2 },
      { pos: [-6, 30, -40] as [number, number, number], s: 1.9 },
    ],
    [],
  );

  useFrame(({ clock }) => {
    if (groupRef.current) {
      groupRef.current.position.x = Math.sin(clock.getElapsedTime() * 0.04) * 8;
    }
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <group key={idx} position={c.pos} scale={c.s}>
          <mesh position={[0, 0, 0]}>
            <icosahedronGeometry args={[2.2, 0]} />
            <meshStandardMaterial color="#ffffff" flatShading roughness={1} opacity={0.85} transparent />
          </mesh>
          <mesh position={[-2.1, -0.4, 0.3]}>
            <icosahedronGeometry args={[1.6, 0]} />
            <meshStandardMaterial color="#f8fafc" flatShading roughness={1} opacity={0.82} transparent />
          </mesh>
          <mesh position={[2.2, -0.35, -0.2]}>
            <icosahedronGeometry args={[1.5, 0]} />
            <meshStandardMaterial color="#f1f5f9" flatShading roughness={1} opacity={0.82} transparent />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function SkyWeather() {
  const weather = useWorldStore((s) => s.weather);
  const timeOfDayHour = useWorldStore((s) => s.timeOfDayHour);
  const autoCycle = useWorldStore((s) => s.autoCycle);
  const setTimeOfDayHour = useWorldStore((s) => s.setTimeOfDayHour);
  const quality = useWorldStore((s) => s.quality);

  const preset = QUALITY_PRESETS[quality];
  const palette = getSkyLighting(timeOfDayHour, weather);

  useFrame((_, delta) => {
    if (autoCycle) {
      setTimeOfDayHour(timeOfDayHour + delta * 0.35);
    }
  });

  return (
    <>
      <color attach="background" args={[palette.skyHorizon]} />
      {preset.enableFog && <fog attach="fog" args={[palette.fogColor, weather === 'FOG' ? 18 : 48, weather === 'FOG' ? 75 : 155]} />}

      <hemisphereLight args={[palette.skyTop, '#cbd5e1', palette.ambientIntensity]} />
      <directionalLight
        position={palette.sunPosition}
        intensity={palette.sunIntensity}
        color={palette.sunColor}
        castShadow={preset.shadows}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-camera-near={5}
        shadow-camera-far={130}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-bias={-0.0005}
      />
      <ambientLight intensity={0.28} color={palette.ambientColor} />

      <Clouds />
      <WeatherParticles weather={weather} count={preset.weatherParticles} />
    </>
  );
}
