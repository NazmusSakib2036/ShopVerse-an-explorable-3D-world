'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { ShopProductPreview } from '@shopverse/shared-types';
import { LabelSprite } from './label-sprite';

function ProductDisplayPedestal({
  product,
  position,
  accent,
  locale,
  onSelect,
}: {
  product: ShopProductPreview;
  position: [number, number, number];
  accent: string;
  locale: string;
  onSelect: (p: ShopProductPreview) => void;
}) {
  const itemRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => () => { document.body.style.cursor = 'auto'; }, []);

  const variantColor =
    (product.variants[0]?.attributes?.color as string | undefined) || accent;

  useFrame(({ clock }) => {
    if (!itemRef.current) return;
    itemRef.current.rotation.y = clock.getElapsedTime() * (hovered ? 1.4 : 0.6);
    itemRef.current.position.y = 2.0 + Math.sin(clock.getElapsedTime() * 2 + position[0]) * 0.14;
  });

  return (
    <group
      position={position}
      onPointerOver={() => {
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={() => onSelect(product)}
    >
      {/* Pedestal base */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.95, 1.15, 1.1, 12]} />
        <meshStandardMaterial color="#f8fafc" flatShading roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.8, 0.96, 24]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={hovered ? 1.2 : 0.4} />
      </mesh>
      {/* Stylized 3D Product Placeholder Sculpture (replaceable via GLB in Phase 4) */}
      <mesh ref={itemRef} position={[0, 2.0, 0]} castShadow scale={hovered ? 1.12 : 1}>
        <octahedronGeometry args={[0.68, 1]} />
        <meshStandardMaterial
          color={variantColor}
          flatShading
          roughness={0.3}
          metalness={0.15}
        />
      </mesh>

      <LabelSprite
        position={[0, 3.25, 0]}
        title={locale === 'bn' ? product.nameBn : product.nameEn}
        badge={`৳${product.basePrice.toLocaleString()}`}
        hovered={hovered}
        accentColor={accent}
        scale={0.85}
        onClick={() => onSelect(product)}
      />
    </group>
  );
}

export function ShopInteriorCanvas({
  primaryColor,
  roofColor,
  products,
  locale,
  onSelectProduct,
}: {
  primaryColor: string;
  roofColor: string;
  products: ShopProductPreview[];
  locale: string;
  onSelectProduct: (p: ShopProductPreview) => void;
}) {
  return (
    <div className="h-[460px] w-full overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-b from-slate-50 to-slate-100 shadow-inner">
      <Canvas shadows camera={{ position: [0, 5.2, 10.5], fov: 44 }}>
        <color attach="background" args={[roofColor]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[6, 12, 8]} intensity={1.5} castShadow />
        <pointLight position={[0, 6, 0]} intensity={0.8} color={primaryColor} />

        {/* Boutique floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[28, 22]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
        </mesh>
        {/* Back feature wall */}
        <mesh position={[0, 4, -7.5]} receiveShadow>
          <boxGeometry args={[24, 8, 0.5]} />
          <meshStandardMaterial color="#ffffff" roughness={0.75} />
        </mesh>
        <mesh position={[0, 7.6, -7.1]}>
          <boxGeometry args={[18, 0.4, 0.4]} />
          <meshStandardMaterial color={primaryColor} emissive={primaryColor} emissiveIntensity={0.4} />
        </mesh>

        {products.map((product, idx) => {
          const spacing = 4.2;
          const x = (idx - (products.length - 1) / 2) * spacing;
          return (
            <ProductDisplayPedestal
              key={product.id}
              product={product}
              position={[x, 0, -1.2]}
              accent={primaryColor}
              locale={locale}
              onSelect={onSelectProduct}
            />
          );
        })}

        <OrbitControls
          enablePan={false}
          minDistance={6}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2.1}
          target={[0, 1.8, -1.2]}
        />
      </Canvas>
    </div>
  );
}
