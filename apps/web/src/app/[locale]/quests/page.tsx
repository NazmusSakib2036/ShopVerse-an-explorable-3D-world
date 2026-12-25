'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Coins, Flame, Gift, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

interface QuestDto {
  id: string;
  type: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  progress: number;
  targetCount: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
  rewardCoupon: string | null;
}

interface FlashSaleDto {
  id: string;
  titleEn: string;
  titleBn: string;
  endsAt: string;
  items: {
    id: string;
    productSlug: string;
    nameEn: string;
    nameBn: string;
    originalPrice: number;
    salePrice: number;
    remaining: number;
  }[];
}

function Countdown({ endsAt }: { endsAt: string }) {
  const [text, setText] = useState('--:--:--');
  useEffect(() => {
    const update = () => {
      const diff = Math.max(0, new Date(endsAt).getTime() - Date.now());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setText(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-mono text-xs font-bold text-white">
      <Clock className="h-3.5 w-3.5" /> {text}
    </span>
  );
}

export default function QuestsPage() {
  const locale = useLocale();
  const qc = useQueryClient();
  const { user } = useAuthStore();
  const [toast, setToast] = useState<string | null>(null);

  const flashQuery = useQuery({
    queryKey: ['flash-sales'],
    queryFn: () => apiFetch<FlashSaleDto[]>('/flash-sales/active'),
  });

  const questsQuery = useQuery({
    queryKey: ['quests'],
    queryFn: () => apiFetch<QuestDto[]>('/quests'),
    enabled: !!user,
  });

  const recsQuery = useQuery({
    queryKey: ['recommendations'],
    queryFn: () =>
      apiFetch<{
        recommendations: { id: string; slug: string; nameEn: string; nameBn: string; basePrice: number; shopName: string }[];
      }>('/recommendations'),
    enabled: !!user,
  });

  const completeStep = useMutation({
    mutationFn: (questId: string) =>
      apiFetch(`/quests/${questId}/progress`, { method: 'POST', body: JSON.stringify({ amount: 1 }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quests'] }),
  });

  const claimReward = useMutation({
    mutationFn: (questId: string) => apiFetch<{ coinsAwarded: number }>(`/quests/${questId}/claim`, { method: 'POST' }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['quests'] });
      setToast(`Claimed +${res.coinsAwarded} ShopVerse Coins!`);
      setTimeout(() => setToast(null), 3000);
    },
  });

  return (
    <div className="space-y-8">
      {/* Live Central Plaza Flash Sales */}
      {(flashQuery.data ?? []).map((sale) => (
        <section key={sale.id} className="glass-panel rounded-3xl border-rose-200/80 bg-gradient-to-r from-rose-50/90 via-white/90 to-amber-50/90 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
              <Flame className="h-6 w-6 text-rose-500" />
              {locale === 'bn' ? sale.titleBn : sale.titleEn}
            </h1>
            <Countdown endsAt={sale.endsAt} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {sale.items.map((item) => (
              <Link
                key={item.id}
                href={`/${locale}/product/${item.productSlug}`}
                className="flex items-center justify-between rounded-2xl border border-white bg-white/90 p-4 shadow-sm hover:-translate-y-0.5 transition"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">{locale === 'bn' ? item.nameBn : item.nameEn}</p>
                  <p className="text-xs text-rose-600 font-semibold">{item.remaining} left in flash quota</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold text-slate-900">৳{item.salePrice.toLocaleString()}</p>
                  <p className="text-xs text-slate-400 line-through">৳{item.originalPrice.toLocaleString()}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}

      {toast && (
        <div className="rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow">{toast}</div>
      )}

      {/* Daily Quests & Treasure Hunts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Trophy className="h-5 w-5 text-amber-500" /> Daily Quests & Treasure Hunts
          </h2>
          {user && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
              <Coins className="h-3.5 w-3.5" /> {user.coinBalance} coins
            </span>
          )}
        </div>

        {!user ? (
          <div className="glass-panel rounded-3xl p-6 text-center text-sm text-slate-600">
            <Link href={`/${locale}/login`} className="font-bold text-indigo-600 underline">Sign in</Link> to track quests, collect coins, and unlock coupon rewards.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {(questsQuery.data ?? []).map((q) => (
              <div key={q.id} className="glass-panel rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                    {q.type}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                    <Gift className="h-3.5 w-3.5" /> +{q.rewardCoins} coins
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{locale === 'bn' ? q.titleBn : q.titleEn}</h3>
                <p className="text-xs text-slate-600">{locale === 'bn' ? q.descBn : q.descEn}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-slate-500">
                    Progress: {q.progress}/{q.targetCount}
                  </span>
                  {q.claimed ? (
                    <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">Claimed ✓</span>
                  ) : q.completed ? (
                    <button
                      type="button"
                      onClick={() => claimReward.mutate(q.id)}
                      className="rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      Claim Reward
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => completeStep.mutate(q.id)}
                      className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Found
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personalized Recommendations */}
      {user && recsQuery.data && recsQuery.data.recommendations.length > 0 && (
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-indigo-500" /> Recommended For You
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {recsQuery.data.recommendations.map((p) => (
              <Link
                key={p.id}
                href={`/${locale}/product/${p.slug}`}
                className="glass-panel rounded-2xl p-4 hover:-translate-y-0.5 transition"
              >
                <p className="text-[11px] font-semibold text-slate-500">{p.shopName}</p>
                <p className="text-sm font-bold text-slate-900">{locale === 'bn' ? p.nameBn : p.nameEn}</p>
                <p className="mt-1 text-sm font-extrabold text-indigo-600">৳{p.basePrice.toLocaleString()}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
