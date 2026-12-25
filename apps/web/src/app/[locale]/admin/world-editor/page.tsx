'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, CheckCircle2, Plus, Save, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import type { DistrictSummary } from '@shopverse/shared-types';
import { WorldEditorCanvas, type EditableObject } from '@/components/admin/world-editor-canvas';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface AssetRow {
  id: string;
  objectKey: string;
  type: string;
  cdnUrl: string;
}

export default function WorldEditorPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, hydrated } = useAuthStore();
  const [districtId, setDistrictId] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [newLabel, setNewLabel] = useState('New Plaza Kiosk');
  const [newType, setNewType] = useState<'KIOSK' | 'PROP' | 'TREASURE_CHEST' | 'SIGN' | 'DECORATION' | 'SHOP_BUILDING'>('KIOSK');
  const [newColor, setNewColor] = useState('#3b82f6');
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const districtsQuery = useQuery({
    queryKey: ['world-districts'],
    queryFn: () => apiFetch<DistrictSummary[]>('/world/districts'),
    enabled: isAdmin,
  });

  const activeDistrictId = districtId || districtsQuery.data?.[0]?.id || '';

  const objectsQuery = useQuery({
    queryKey: ['admin-world-objects', activeDistrictId],
    queryFn: () => apiFetch<EditableObject[]>(`/admin/world/objects?districtId=${encodeURIComponent(activeDistrictId)}`),
    enabled: isAdmin && !!activeDistrictId,
  });

  const assetsQuery = useQuery({
    queryKey: ['admin-glb-assets'],
    queryFn: () => apiFetch<AssetRow[]>('/assets?type=MODEL_GLB'),
    enabled: isAdmin,
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const createObj = useMutation({
    mutationFn: () =>
      apiFetch<EditableObject>('/admin/world/objects', {
        method: 'POST',
        body: JSON.stringify({
          districtId: activeDistrictId,
          type: newType,
          label: newLabel,
          posX: 0,
          posY: 0,
          posZ: 8,
          properties: { color: newColor },
        }),
      }),
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['admin-world-objects', activeDistrictId] });
      setSelectedId(created.id);
      notify('Object placed and saved to MySQL!');
    },
  });

  const updateObj = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<EditableObject> }) =>
      apiFetch<EditableObject>(`/admin/world/objects/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-world-objects', activeDistrictId] });
      notify('Transform saved to database!');
    },
  });

  const deleteObj = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/world/objects/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setSelectedId(null);
      qc.invalidateQueries({ queryKey: ['admin-world-objects', activeDistrictId] });
      notify('Object removed');
    },
  });

  if (!hydrated) return <div className="glass-panel rounded-3xl p-8 text-center text-sm">Loading...</div>;
  if (!isAdmin) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-700">Admin role required for the Visual World Editor.</p>
        <Link href={`/${locale}/login`} className="inline-block rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white">
          Sign In as Admin
        </Link>
      </div>
    );
  }

  const objects = objectsQuery.data ?? [];
  const selected = objects.find((o) => o.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <Link href={`/${locale}/admin`} className="text-xs font-semibold text-indigo-600 hover:underline">
            ← Back to Admin Panel
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
            <Box className="h-5 w-5 text-pink-500" /> Visual 3D World Editor
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeDistrictId}
            onChange={(e) => {
              setDistrictId(e.target.value);
              setSelectedId(null);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
          >
            {(districtsQuery.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>{d.nameEn}</option>
            ))}
          </select>

          <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
            {(['translate', 'rotate', 'scale'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setGizmoMode(m)}
                className={`rounded-lg px-3 py-1.5 capitalize ${gizmoMode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white">
          <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.5fr_0.85fr]">
        <WorldEditorCanvas
          objects={objects}
          selectedId={selectedId}
          gizmoMode={gizmoMode}
          onSelect={setSelectedId}
          onTransformEnd={(id, patch) => updateObj.mutate({ id, patch })}
        />

        <div className="space-y-4">
          {/* Place New Object */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createObj.mutate();
            }}
            className="glass-panel rounded-3xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900">Place New Object</h2>
            <input
              required
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as typeof newType)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="KIOSK">Kiosk</option>
                <option value="SHOP_BUILDING">Shop Building</option>
                <option value="TREASURE_CHEST">Treasure Chest</option>
                <option value="PROP">Prop</option>
                <option value="SIGN">Sign</option>
                <option value="DECORATION">Decoration</option>
              </select>
              <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} className="h-9 w-10 rounded-lg" />
            </div>
            <button
              type="submit"
              disabled={!activeDistrictId || createObj.isPending}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add to Scene & Save
            </button>
          </form>

          {/* Inspector */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Scene Objects ({objects.length})</h2>
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {objects.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setSelectedId(o.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                    o.id === selectedId ? 'bg-slate-900 text-white' : 'bg-white/75 text-slate-700 hover:bg-white'
                  }`}
                >
                  <span className="font-semibold">{o.label}</span>
                  <span className="text-[10px] opacity-75">{o.type}</span>
                </button>
              ))}
            </div>

            {selected && (
              <div className="border-t border-slate-200/80 pt-3 space-y-2.5 text-xs">
                <p className="font-bold text-slate-900">Selected: {selected.label}</p>
                <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <span>X: {selected.posX}</span>
                  <span>Y: {selected.posY}</span>
                  <span>Z: {selected.posZ}</span>
                </div>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500">Assign GLB Model</span>
                  <select
                    value={selected.assetId ?? ''}
                    onChange={(e) =>
                      updateObj.mutate({ id: selected.id, patch: { assetId: e.target.value || null } })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Procedural placeholder</option>
                    {(assetsQuery.data ?? []).map((a) => (
                      <option key={a.id} value={a.id}>{a.objectKey}</option>
                    ))}
                  </select>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateObj.mutate({
                        id: selected.id,
                        patch: { posX: selected.posX, posY: selected.posY, posZ: selected.posZ },
                      })
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-indigo-600 py-2 font-semibold text-white"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteObj.mutate(selected.id)}
                    className="inline-flex items-center justify-center rounded-xl bg-rose-50 px-3 py-2 text-rose-600"
                    aria-label="Delete object"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
