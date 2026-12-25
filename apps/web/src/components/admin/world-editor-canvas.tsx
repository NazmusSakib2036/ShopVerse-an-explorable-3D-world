'use client';

import { Grid, OrbitControls, TransformControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useRef } from 'react';
import type * as THREE from 'three';

export interface EditableObject {
  id: string;
  districtId: string;
  type: string;
  label: string;
  posX: number;
  posY: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  assetId?: string | null;
  properties?: Record<string, unknown> | null;
}

function EditorMesh({
  obj,
  selected,
  gizmoMode,
  onSelect,
  onTransformEnd,
}: {
  obj: EditableObject;
  selected: boolean;
  gizmoMode: 'translate' | 'rotate' | 'scale';
  onSelect: () => void;
  onTransformEnd: (patch: Partial<EditableObject>) => void;
}) {
  const meshRef = useRef<THREE.Group>(null);
  const color =
    (obj.properties?.color as string | undefined) ||
    (obj.type === 'SHOP_BUILDING' ? '#ec4899' : obj.type === 'TREASURE_CHEST' ? '#f59e0b' : obj.type === 'LIGHT' ? '#fbbf24' : '#3b82f6');

  const body = (
    <group
      ref={meshRef}
      position={[obj.posX, obj.posY, obj.posZ]}
      rotation={[obj.rotX, obj.rotY, obj.rotZ]}
      scale={[obj.scaleX, obj.scaleY, obj.scaleZ]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {obj.type === 'SHOP_BUILDING' ? (
        <mesh position={[0, 3, 0]} castShadow>
          <boxGeometry args={[8, 6, 6]} />
          <meshStandardMaterial color={selected ? '#111827' : color} flatShading opacity={0.92} transparent />
        </mesh>
      ) : obj.type === 'TREASURE_CHEST' ? (
        <mesh position={[0, 0.8, 0]} castShadow>
          <boxGeometry args={[1.8, 1.4, 1.2]} />
          <meshStandardMaterial color={selected ? '#111827' : '#f59e0b'} flatShading />
        </mesh>
      ) : (
        <mesh position={[0, 1.2, 0]} castShadow>
          <octahedronGeometry args={[1.1, 0]} />
          <meshStandardMaterial color={selected ? '#111827' : color} flatShading />
        </mesh>
      )}
    </group>
  );

  if (!selected) return body;

  return (
    <>
      {body}
      <TransformControls
        object={meshRef as never}
        mode={gizmoMode}
        onMouseUp={() => {
          const g = meshRef.current;
          if (!g) return;
          onTransformEnd({
            posX: Number(g.position.x.toFixed(2)),
            posY: Number(g.position.y.toFixed(2)),
            posZ: Number(g.position.z.toFixed(2)),
            rotX: Number(g.rotation.x.toFixed(3)),
            rotY: Number(g.rotation.y.toFixed(3)),
            rotZ: Number(g.rotation.z.toFixed(3)),
            scaleX: Number(g.scale.x.toFixed(2)),
            scaleY: Number(g.scale.y.toFixed(2)),
            scaleZ: Number(g.scale.z.toFixed(2)),
          });
        }}
      />
    </>
  );
}

export function WorldEditorCanvas({
  objects,
  selectedId,
  gizmoMode,
  onSelect,
  onTransformEnd,
}: {
  objects: EditableObject[];
  selectedId: string | null;
  gizmoMode: 'translate' | 'rotate' | 'scale';
  onSelect: (id: string) => void;
  onTransformEnd: (id: string, patch: Partial<EditableObject>) => void;
}) {
  return (
    <div className="h-[520px] w-full overflow-hidden rounded-3xl border border-white/80 bg-slate-100 shadow-inner">
      <Canvas shadows camera={{ position: [20, 22, 28], fov: 46 }}>
        <color attach="background" args={['#eef2ff']} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[18, 28, 16]} intensity={1.4} castShadow />
        <Grid args={[80, 80]} cellColor="#cbd5e1" sectionColor="#6366f1" fadeDistance={90} />

        {objects.map((obj) => (
          <EditorMesh
            key={obj.id}
            obj={obj}
            selected={obj.id === selectedId}
            gizmoMode={gizmoMode}
            onSelect={() => onSelect(obj.id)}
            onTransformEnd={(patch) => onTransformEnd(obj.id, patch)}
          />
        ))}

        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
