'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface LabelSpriteProps {
  title: string;
  badge?: string;
  position: [number, number, number];
  hovered?: boolean;
  scale?: number;
  accentColor?: string;
  onClick?: () => void;
}

/**
 * Pure WebGL rounded pill label rendered via CanvasTexture + Sprite.
 * Replaces drei <Html> to avoid React 19 createRoot/unmount race conditions
 * and `removeChild` errors during route transitions while improving FPS.
 */
export function LabelSprite({
  title,
  badge,
  position,
  hovered = false,
  scale = 1,
  accentColor = '#6366f1',
  onClick,
}: LabelSpriteProps) {
  const { texture, widthWorld, heightWorld } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const dpr = 2;
    const heightPx = 76;
    const padX = 28;
    const fontTitle = '700 28px system-ui, -apple-system, "Segoe UI", "Noto Sans Bengali", sans-serif';
    const fontBadge = '700 22px system-ui, -apple-system, sans-serif';

    let titleW = 180;
    let badgeW = 0;
    if (ctx) {
      ctx.font = fontTitle;
      titleW = ctx.measureText(title).width;
      if (badge) {
        ctx.font = fontBadge;
        badgeW = ctx.measureText(badge).width + 32;
      }
    }

    const totalW = Math.ceil(Math.max(160, titleW + badgeW + padX * 2 + (badge ? 14 : 0)));
    canvas.width = totalW * dpr;
    canvas.height = heightPx * dpr;

    if (ctx) {
      ctx.scale(dpr, dpr);
      const r = 24;
      // Soft drop shadow
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 5;

      // Pill background
      ctx.beginPath();
      ctx.roundRect(6, 6, totalW - 12, heightPx - 16, r);
      ctx.fillStyle = hovered ? '#0f172a' : 'rgba(255, 255, 255, 0.94)';
      ctx.fill();

      // Subtle border
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = hovered ? accentColor : 'rgba(255, 255, 255, 0.9)';
      ctx.stroke();

      // Title text
      ctx.font = fontTitle;
      ctx.fillStyle = hovered ? '#ffffff' : '#0f172a';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, padX, (heightPx - 6) / 2);

      // Optional badge pill
      if (badge) {
        const bx = padX + titleW + 12;
        const by = 18;
        const bh = 34;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, bh, 12);
        ctx.fillStyle = hovered ? accentColor : 'rgba(99, 102, 241, 0.12)';
        ctx.fill();

        ctx.font = fontBadge;
        ctx.fillStyle = hovered ? '#ffffff' : '#4338ca';
        ctx.textAlign = 'center';
        ctx.fillText(badge, bx + badgeW / 2, by + bh / 2 + 1);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;

    const aspect = totalW / heightPx;
    const hWorld = 1.15 * scale;
    return { texture: tex, widthWorld: hWorld * aspect, heightWorld: hWorld };
  }, [title, badge, hovered, scale, accentColor]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite
      position={position}
      scale={[widthWorld, heightWorld, 1]}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
    >
      <spriteMaterial map={texture as never} transparent depthTest={false} />
    </sprite>
  );
}
