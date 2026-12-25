'use client';

import { KeyRound, Mail, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AuthResponse } from '@shopverse/shared-types';
import { API_URL, ApiError, apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

export default function LoginPage() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);

  const [tab, setTab] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuthRefresh: true,
        body: JSON.stringify({ email, password }),
      });
      setSession(res.accessToken, res.user);
      router.push(`/${locale}/account`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  async function requestOtp() {
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ sent: boolean; devPreviewCode?: string }>('/auth/otp/request', {
        method: 'POST',
        skipAuthRefresh: true,
        body: JSON.stringify({ target: phone, purpose: 'LOGIN' }),
      });
      setOtpSent(true);
      setDevPreviewCode(res.devPreviewCode ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send OTP');
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<AuthResponse>('/auth/otp/verify', {
        method: 'POST',
        skipAuthRefresh: true,
        body: JSON.stringify({ target: phone, purpose: 'LOGIN', code: otpCode }),
      });
      setSession(res.accessToken, res.user);
      router.push(`/${locale}/account`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid OTP');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md pt-6">
      <div className="glass-panel rounded-3xl p-7 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">{t('loginTitle')}</h1>
          <p className="text-sm text-slate-600">{t('loginSubtitle')}</p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100/80 p-1">
          <button
            type="button"
            onClick={() => { setTab('email'); setError(null); }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'email' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Mail className="h-3.5 w-3.5" /> {t('tabEmail')}
          </button>
          <button
            type="button"
            onClick={() => { setTab('phone'); setError(null); }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'phone' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" /> {t('tabPhone')}
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {tab === 'email' ? (
          <form onSubmit={submitEmail} className="space-y-4">
            <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
              <span>{t('email')}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@shopverse.local"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
              <span>{t('password')}</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {busy ? '...' : t('signIn')}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp} className="space-y-4">
            <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
              <span>{t('phone')}</span>
              <div className="flex gap-2">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01712345678"
                  className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  disabled={busy || !phone}
                  onClick={requestOtp}
                  className="shrink-0 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
                >
                  {t('sendOtp')}
                </button>
              </div>
            </label>

            {devPreviewCode && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                <KeyRound className="mr-1.5 inline h-3.5 w-3.5" />
                {t('devOtpNote')}: <strong className="font-mono">{devPreviewCode}</strong>
              </div>
            )}

            {otpSent && (
              <>
                <label className="block space-y-1.5 text-xs font-semibold text-slate-700">
                  <span>{t('otpCode')}</span>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2.5 font-mono text-sm tracking-widest outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {busy ? '...' : t('verifyOtp')}
                </button>
              </>
            )}
          </form>
        )}

        <a
          href={`${API_URL}/auth/google`}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/80 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-white"
        >
          {t('google')}
        </a>

        <p className="text-center text-xs text-slate-600">
          {t('noAccount')}{' '}
          <Link href={`/${locale}/register`} className="font-semibold text-indigo-600 hover:underline">
            {t('signUp')}
          </Link>
        </p>
      </div>
    </div>
  );
}
