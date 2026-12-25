import type { WeatherMode } from '@shopverse/shared-types';

export interface SkyLightingPalette {
  skyTop: string;
  skyHorizon: string;
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  fogColor: string;
  windowEmissive: number;
}

export function getSkyLighting(hour: number, weather: WeatherMode): SkyLightingPalette {
  const h = ((hour % 24) + 24) % 24;
  const isNight = h < 5.5 || h >= 19.5;
  const isGolden = (h >= 5.5 && h < 8) || (h >= 17 && h < 19.5);

  let skyTop = '#60a5fa';
  let skyHorizon = '#dbeafe';
  let sunColor = '#fff7ed';
  let sunIntensity = 2.0;
  let ambientColor = '#e0f2fe';
  let ambientIntensity = 0.85;
  let fogColor = '#e2eefc';
  let windowEmissive = 0.15;

  if (isNight) {
    skyTop = '#0f172a';
    skyHorizon = '#1e293b';
    sunColor = '#93c5fd';
    sunIntensity = 0.55;
    ambientColor = '#334155';
    ambientIntensity = 0.42;
    fogColor = '#172033';
    windowEmissive = 1.45;
  } else if (isGolden) {
    skyTop = '#6366f1';
    skyHorizon = '#fdba74';
    sunColor = '#fb923c';
    sunIntensity = 1.6;
    ambientColor = '#fde68a';
    ambientIntensity = 0.68;
    fogColor = '#fed7aa';
    windowEmissive = 0.7;
  }

  if (weather === 'RAIN') {
    skyTop = isNight ? '#0b1220' : '#64748b';
    skyHorizon = isNight ? '#1f2937' : '#cbd5e1';
    fogColor = skyHorizon;
    sunIntensity *= 0.6;
  } else if (weather === 'FOG') {
    fogColor = isNight ? '#334155' : '#e2e8f0';
  } else if (weather === 'SNOW') {
    skyTop = isNight ? '#1e293b' : '#94a3b8';
    skyHorizon = isNight ? '#334155' : '#f1f5f9';
    fogColor = skyHorizon;
  }

  const angle = ((h - 6) / 12) * Math.PI;
  const sunX = Math.cos(angle) * 45;
  const sunY = Math.max(12, Math.sin(angle) * 52);

  return {
    skyTop,
    skyHorizon,
    sunPosition: [sunX, isNight ? 32 : sunY, 24],
    sunColor,
    sunIntensity,
    ambientColor,
    ambientIntensity,
    fogColor,
    windowEmissive,
  };
}
