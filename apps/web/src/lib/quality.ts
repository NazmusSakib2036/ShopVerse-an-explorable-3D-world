import type { QualityTier } from '@/stores/world.store';

export interface QualityPreset {
  tier: QualityTier;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  maxLights: number;
  treeCount: number;
  weatherParticles: number;
  enableFog: boolean;
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  ultra: {
    tier: 'ultra',
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    maxLights: 6,
    treeCount: 44,
    weatherParticles: 900,
    enableFog: true,
  },
  high: {
    tier: 'high',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    maxLights: 4,
    treeCount: 30,
    weatherParticles: 500,
    enableFog: true,
  },
  medium: {
    tier: 'medium',
    dpr: [0.9, 1.25],
    shadows: false,
    shadowMapSize: 512,
    maxLights: 3,
    treeCount: 18,
    weatherParticles: 240,
    enableFog: true,
  },
  low: {
    tier: 'low',
    dpr: [0.75, 1],
    shadows: false,
    shadowMapSize: 512,
    maxLights: 2,
    treeCount: 10,
    weatherParticles: 80,
    enableFog: false,
  },
  'fallback-2d': {
    tier: 'fallback-2d',
    dpr: [1, 1],
    shadows: false,
    shadowMapSize: 0,
    maxLights: 0,
    treeCount: 0,
    weatherParticles: 0,
    enableFog: false,
  },
};

export function detectQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'high';

  const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return 'low';

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'fallback-2d';
  } catch {
    return 'fallback-2d';
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const mem = nav.deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (isMobile && mem <= 2) return 'low';
  if (isMobile && mem <= 4) return 'medium';
  if (cores >= 8 && mem >= 8 && !isMobile) return 'ultra';
  if (cores >= 4 && mem >= 4) return 'high';
  return 'medium';
}
