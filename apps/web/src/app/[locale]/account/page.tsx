'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, MapPin, Shield, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import type { AuthUser, AvatarConfig } from '@shopverse/shared-types';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface AddressRow {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  area?: string | null;
  streetAddress: string;
  isDefault: boolean;
}

const DEFAULT_AVATAR: AvatarConfig = {
  skinTone: '#d49a6a',
  hairColor: '#1f2937',
  outfitColor: '#4f46e5',
  accentColor: '#38bdf8',
  style: 'casual',
};

export default function AccountPage() {
  const t = useTranslations('account');
  const locale = useLocale();
  const qc = useQueryClient();
  const { user, hydrated, setUser } = useAuthStore();

  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR);
  const [toast, setToast] = useState<string | null>(null);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    division: 'Dhaka',
    district: 'Dhaka',
    streetAddress: '',
  });

  useEffect(() => {
    if (user) {
      setName(user.name);
      setAvatar(user.avatarConfig ?? DEFAULT_AVATAR);
      setAddrForm((prev) => ({ ...prev, recipientName: prev.recipientName || user.name, phone: prev.phone || user.phone || '' }));
    }
  }, [user]);

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () => apiFetch<AddressRow[]>('/users/me/addresses'),
    enabled: !!user,
  });

  const saveProfile = useMutation({
    mutationFn: () => apiFetch<AuthUser>('/users/me', { method: 'PATCH', body: JSON.stringify({ name }) }),
    onSuccess: (updated) => {
      setUser(updated);
      setToast(t('saved'));
      setTimeout(() => setToast(null), 2500);
    },
  });

  const saveAvatar = useMutation({
    mutationFn: () => apiFetch<AuthUser>('/users/me/avatar', { method: 'PATCH', body: JSON.stringify(avatar) }),
    onSuccess: (updated) => {
      setUser(updated);
      setToast(t('saved'));
      setTimeout(() => setToast(null), 2500);
    },
  });

  const addAddress = useMutation({
    mutationFn: () =>
      apiFetch<AddressRow>('/users/me/addresses', {
        method: 'POST',
        body: JSON.stringify({ ...addrForm, isDefault: (addressesQuery.data?.length ?? 0) === 0 }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['addresses'] });
      setAddrForm((prev) => ({ ...prev, streetAddress: '' }));
      setToast(t('saved'));
      setTimeout(() => setToast(null), 2500);
    },
  });

  const deleteAddress = useMutation({
    mutationFn: (id: string) => apiFetch(`/users/me/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['addresses'] }),
  });

  if (!hydrated) {
    return <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-500">Loading...</div>;
  }

  if (!user) {
    return (
      <div className="glass-panel mx-auto max-w-md rounded-3xl p-8 text-center space-y-4">
        <p className="text-sm font-medium text-slate-700">{t('signInPrompt')}</p>
        <Link
          href={`/${locale}/login`}
          className="inline-block rounded-2xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <section className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-bold text-white shadow-md"
              style={{
                background: `linear-gradient(135deg, ${avatar.outfitColor}, ${avatar.accentColor})`,
              }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
              <p className="text-xs text-slate-500">{user.email || user.phone}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
              <Shield className="h-3.5 w-3.5" /> {t('role')}: {user.role}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
              <Coins className="h-3.5 w-3.5" /> {user.coinBalance} {t('coins')}
            </span>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t('title')}</h2>
          <label className="block space-y-1 text-xs font-semibold text-slate-600">
            <span>Display Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          <button
            type="button"
            disabled={saveProfile.isPending}
            onClick={() => saveProfile.mutate()}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {t('saveProfile')}
          </button>
        </section>

        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">{t('avatarTitle')}</h2>
          <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-slate-600">
            <label className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 border border-slate-200/70">
              <span>Outfit</span>
              <input type="color" value={avatar.outfitColor} onChange={(e) => setAvatar({ ...avatar, outfitColor: e.target.value })} />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 border border-slate-200/70">
              <span>Accent</span>
              <input type="color" value={avatar.accentColor} onChange={(e) => setAvatar({ ...avatar, accentColor: e.target.value })} />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 border border-slate-200/70">
              <span>Skin</span>
              <input type="color" value={avatar.skinTone} onChange={(e) => setAvatar({ ...avatar, skinTone: e.target.value })} />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 border border-slate-200/70">
              <span>Hair</span>
              <input type="color" value={avatar.hairColor} onChange={(e) => setAvatar({ ...avatar, hairColor: e.target.value })} />
            </label>
          </div>
          <select
            value={avatar.style}
            onChange={(e) => setAvatar({ ...avatar, style: e.target.value as AvatarConfig['style'] })}
            className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs font-semibold"
          >
            <option value="casual">Casual</option>
            <option value="festive">Festive (Eid / Boishakh)</option>
            <option value="futuristic">Futuristic</option>
            <option value="streetwear">Streetwear</option>
          </select>
          <button
            type="button"
            disabled={saveAvatar.isPending}
            onClick={() => saveAvatar.mutate()}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {t('saveAvatar')}
          </button>
        </section>
      </div>

      <section className="glass-panel rounded-3xl p-6 space-y-5">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <MapPin className="h-4 w-4 text-pink-500" /> {t('addressesTitle')}
        </h2>

        <div className="grid gap-3 sm:grid-cols-2">
          {(addressesQuery.data ?? []).map((addr) => (
            <div key={addr.id} className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 flex justify-between gap-3">
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900">
                  {addr.label} {addr.isDefault && <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">Default</span>}
                </p>
                <p className="text-slate-700">{addr.recipientName} · {addr.phone}</p>
                <p className="text-slate-500">{addr.streetAddress}, {addr.district}, {addr.division}</p>
              </div>
              <button
                type="button"
                onClick={() => deleteAddress.mutate(addr.id)}
                className="self-start rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Delete address"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAddress.mutate();
          }}
          className="grid gap-3 sm:grid-cols-3 pt-2 border-t border-slate-200/60"
        >
          <input
            required
            placeholder="Label (Home / Office)"
            value={addrForm.label}
            onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Recipient name"
            value={addrForm.recipientName}
            onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Phone (017XXXXXXXX)"
            value={addrForm.phone}
            onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Division"
            value={addrForm.division}
            onChange={(e) => setAddrForm({ ...addrForm, division: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="District"
            value={addrForm.district}
            onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <input
            required
            placeholder="Street address"
            value={addrForm.streetAddress}
            onChange={(e) => setAddrForm({ ...addrForm, streetAddress: e.target.value })}
            className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={addAddress.isPending}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:w-fit"
          >
            {t('addAddress')}
          </button>
        </form>
      </section>
    </div>
  );
}
