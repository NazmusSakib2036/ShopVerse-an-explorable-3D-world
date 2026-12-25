'use client';

import {
  CloudRain,
  Footprints,
  Map as MapIcon,
  Monitor,
  MousePointerClick,
  SkipForward,
  Snowflake,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { WeatherMode } from '@shopverse/shared-types';
import { ambientAudio } from '@/lib/ambient-audio';
import { useWorldStore, type QualityTier } from '@/stores/world.store';

export function WorldHud({ districtName }: { districtName: string }) {
  const t = useTranslations('world');
  const {
    mode,
    setMode,
    quality,
    setQuality,
    scrollProgress,
    setScrollProgress,
    setMapOpen,
    weather,
    setWeather,
    timeOfDayHour,
    setTimeOfDayHour,
    ambientMuted,
    toggleAmbientMute,
  } = useWorldStore();

  const [envOpen, setEnvOpen] = useState(false);

  useEffect(() => {
    ambientAudio.setMuted(ambientMuted);
  }, [ambientMuted]);

  useEffect(() => {
    return () => ambientAudio.setMuted(true);
  }, []);

  const weatherOptions: { value: WeatherMode; icon: React.ReactNode; label: string }[] = [
    { value: 'CLEAR', icon: <Sun className="h-3.5 w-3.5" />, label: 'Clear' },
    { value: 'RAIN', icon: <CloudRain className="h-3.5 w-3.5" />, label: 'Rain' },
    { value: 'SNOW', icon: <Snowflake className="h-3.5 w-3.5" />, label: 'Snow' },
    { value: 'FESTIVE', icon: <Sparkles className="h-3.5 w-3.5" />, label: 'Festive' },
  ];

  return (
    <>
      {/* Top Floating Bar */}
      <div className="pointer-events-none fixed left-4 right-4 top-20 z-30 flex flex-wrap items-start justify-between gap-3 sm:left-6 sm:right-6">
        <div className="pointer-events-auto glass-panel flex flex-wrap items-center gap-2 rounded-2xl p-2">
          <span className="px-2.5 text-xs font-bold text-slate-900">{districtName}</span>
          <span className="h-4 w-px bg-slate-300/70" />

          {mode === 'intro' ? (
            <button
              type="button"
              onClick={() => setMode('scroll')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <SkipForward className="h-3.5 w-3.5" /> {t('skipIntro')}
            </button>
          ) : (
            <div className="flex rounded-xl bg-slate-100/80 p-0.5">
              <button
                type="button"
                onClick={() => setMode('scroll')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  mode === 'scroll' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <MousePointerClick className="h-3.5 w-3.5" /> {t('modeScroll')}
              </button>
              <button
                type="button"
                onClick={() => setMode('roam')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  mode === 'roam' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" /> {t('modeRoam')}
              </button>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="glass-panel inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-white"
          >
            <MapIcon className="h-3.5 w-3.5 text-indigo-600" /> {t('openMap')}
          </button>

          <button
            type="button"
            onClick={() => setEnvOpen((v) => !v)}
            className="glass-panel inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            {Math.round(timeOfDayHour).toString().padStart(2, '0')}:00
          </button>

          <button
            type="button"
            onClick={toggleAmbientMute}
            className="glass-panel inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
            aria-label={ambientMuted ? t('soundOn') : t('soundOff')}
          >
            {ambientMuted ? <VolumeX className="h-3.5 w-3.5 text-slate-500" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-600" />}
          </button>

          <label className="glass-panel inline-flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold text-slate-700">
            <Monitor className="h-3.5 w-3.5 text-cyan-600" />
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value as QualityTier)}
              className="bg-transparent text-xs font-semibold outline-none"
              aria-label={t('quality')}
            >
              <option value="ultra">Ultra</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="fallback-2d">{t('fallback2d')}</option>
            </select>
          </label>
        </div>
      </div>

      {/* Weather & Time Popover */}
      {envOpen && (
        <div className="glass-panel fixed right-4 top-36 z-30 w-64 space-y-3 rounded-2xl p-4 sm:right-6">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{t('weather')}</p>
            <div className="grid grid-cols-2 gap-1.5">
              {weatherOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setWeather(opt.value)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                    weather === opt.value
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white/70 text-slate-600'
                  }`}
                >
                  {opt.icon} {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] font-bold text-slate-500">
              <span>{t('timeOfDay')}</span>
              <span>{Math.round(timeOfDayHour)}:00</span>
            </div>
            <input
              type="range"
              min={0}
              max={23.9}
              step={0.5}
              value={timeOfDayHour}
              onChange={(e) => setTimeOfDayHour(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>
      )}

      {/* Bottom Hint & Scroll Scrubber */}
      <div className="pointer-events-none fixed bottom-6 left-1/2 z-20 hidden w-[min(92vw,420px)] -translate-x-1/2 flex-col items-center gap-2 sm:flex">
        {mode === 'scroll' && (
          <div className="pointer-events-auto glass-panel w-full rounded-2xl px-4 py-2.5 space-y-1.5">
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={scrollProgress}
              onChange={(e) => setScrollProgress(Number(e.target.value))}
              className="w-full accent-pink-500"
              aria-label="Scroll journey progress"
            />
            <p className="text-center text-[11px] font-medium text-slate-600">{t('controlsHint')}</p>
          </div>
        )}
        {mode === 'roam' && (
          <div className="glass-panel rounded-2xl px-4 py-2 text-[11px] font-semibold text-slate-700">
            {t('roamHint')}
          </div>
        )}
        <a
          href="https://nazmussakibpro.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto rounded-full bg-white/75 px-3 py-1 text-[10px] font-semibold text-slate-600 shadow-sm backdrop-blur-md transition hover:bg-white hover:text-indigo-600"
        >
          Design &amp; Developed by <span className="font-bold text-indigo-600">Nazmus Sakib</span>
        </a>
      </div>
    </>
  );
}
