'use client';

import { useRef, useState } from 'react';
import { useWorldStore } from '@/stores/world.store';

export function MobileJoystick() {
  const mode = useWorldStore((s) => s.mode);
  const setJoystick = useWorldStore((s) => s.setJoystick);
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);

  if (mode !== 'roam') return null;

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky });
    setJoystick(kx / maxR, ky / maxR);
  };

  const reset = () => {
    activeId.current = null;
    setKnob({ x: 0, y: 0 });
    setJoystick(0, 0);
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        activeId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activeId.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className="fixed bottom-6 right-6 z-30 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/80 bg-white/45 shadow-lg backdrop-blur-md"
      aria-label="Movement joystick"
    >
      <div
        className="h-10 w-10 rounded-full bg-slate-900/80 shadow-md transition-transform duration-75"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
