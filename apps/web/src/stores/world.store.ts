'use client';

import { create } from 'zustand';
import type { SeasonalTheme, WeatherMode } from '@shopverse/shared-types';

export type CameraMode = 'intro' | 'scroll' | 'roam';
export type QualityTier = 'ultra' | 'high' | 'medium' | 'low' | 'fallback-2d';

export interface TeleportTarget {
  x: number;
  y: number;
  z: number;
  label: string;
  districtSlug?: string;
}

interface WorldState {
  mode: CameraMode;
  quality: QualityTier;
  scrollProgress: number;
  activeDistrictSlug: string;
  playerPos: [number, number, number];
  playerRotY: number;
  joystick: { x: number; y: number };
  mapOpen: boolean;
  weather: WeatherMode;
  theme: SeasonalTheme;
  timeOfDayHour: number; // 0..24
  autoCycle: boolean;
  ambientMuted: boolean;
  enteringShopSlug: string | null;
  pendingTeleport: TeleportTarget | null;

  setMode: (mode: CameraMode) => void;
  setQuality: (quality: QualityTier) => void;
  setScrollProgress: (p: number) => void;
  setActiveDistrictSlug: (slug: string) => void;
  setPlayerPose: (pos: [number, number, number], rotY: number) => void;
  setJoystick: (x: number, y: number) => void;
  setMapOpen: (open: boolean) => void;
  setWeather: (weather: WeatherMode) => void;
  setTheme: (theme: SeasonalTheme) => void;
  setTimeOfDayHour: (hour: number) => void;
  setAutoCycle: (auto: boolean) => void;
  toggleAmbientMute: () => void;
  setEnteringShopSlug: (slug: string | null) => void;
  requestTeleport: (target: TeleportTarget) => void;
  clearTeleport: () => void;
}

export const useWorldStore = create<WorldState>((set) => ({
  mode: 'intro',
  quality: 'high',
  scrollProgress: 0,
  activeDistrictSlug: 'fashion',
  playerPos: [0, 0, 28],
  playerRotY: 0,
  joystick: { x: 0, y: 0 },
  mapOpen: false,
  weather: 'CLEAR',
  theme: 'DEFAULT',
  timeOfDayHour: 11.5,
  autoCycle: false,
  ambientMuted: true,
  enteringShopSlug: null,
  pendingTeleport: null,

  setMode: (mode) => set({ mode }),
  setQuality: (quality) => set({ quality }),
  setScrollProgress: (p) => set({ scrollProgress: Math.max(0, Math.min(1, p)) }),
  setActiveDistrictSlug: (activeDistrictSlug) => set({ activeDistrictSlug }),
  setPlayerPose: (playerPos, playerRotY) => set({ playerPos, playerRotY }),
  setJoystick: (x, y) => set({ joystick: { x, y } }),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  setWeather: (weather) => set({ weather }),
  setTheme: (theme) => set({ theme }),
  setTimeOfDayHour: (timeOfDayHour) => set({ timeOfDayHour: ((timeOfDayHour % 24) + 24) % 24 }),
  setAutoCycle: (autoCycle) => set({ autoCycle }),
  toggleAmbientMute: () => set((s) => ({ ambientMuted: !s.ambientMuted })),
  setEnteringShopSlug: (enteringShopSlug) => set({ enteringShopSlug }),
  requestTeleport: (pendingTeleport) => set({ pendingTeleport, mapOpen: false }),
  clearTeleport: () => set({ pendingTeleport: null }),
}));
