'use client';

import { Globe, LogOut, ShoppingBag, Sparkles, User } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useCartUiStore } from '@/stores/cart-ui.store';

export function Navbar() {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearSession } = useAuthStore();
  const toggleCart = useCartUiStore((s) => s.toggleDrawer);

  const otherLocale = locale === 'en' ? 'bn' : 'en';
  const switchedPath = pathname.replace(`/${locale}`, `/${otherLocale}`) || `/${otherLocale}`;

  async function handleLogout() {
    await apiFetch('/auth/logout', { method: 'POST', skipAuthRefresh: true }).catch(() => undefined);
    clearSession();
    router.push(`/${locale}`);
  }

  return (
    <header className="sticky top-0 z-40 px-4 pt-4">
      <div className="glass-panel mx-auto flex max-w-6xl items-center justify-between rounded-2xl px-5 py-3">
        <Link href={`/${locale}`} className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 via-indigo-500 to-cyan-500 text-white shadow-md">
            <Sparkles className="h-4.5 w-4.5" />
          </span>
          <span className="text-lg">{t('brand')}</span>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link
            href={`/${locale}/district/fashion`}
            className="hidden rounded-xl px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 sm:inline-flex"
          >
            {t('nav.explore')}
          </Link>
          <Link
            href={`/${locale}/map`}
            className="hidden rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white/70 sm:inline-flex"
          >
            {t('nav.map')}
          </Link>
          <Link
            href={`/${locale}/quests`}
            className="hidden rounded-xl px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 md:inline-flex"
          >
            Quests
          </Link>
          <Link
            href={`/${locale}/room`}
            className="hidden rounded-xl px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 lg:inline-flex"
          >
            Friends
          </Link>
          <Link
            href={switchedPath}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white"
          >
            <Globe className="h-3.5 w-3.5" />
            {locale === 'en' ? 'বাংলা' : 'EN'}
          </Link>

          <button
            type="button"
            onClick={toggleCart}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-white"
            aria-label="Open cart"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-indigo-600" />
            <span className="hidden sm:inline">Cart</span>
          </button>

          {user ? (
            <>
              {(user.role === 'SELLER' || user.role === 'ADMIN') && (
                <Link
                  href={`/${locale}/seller`}
                  className="hidden rounded-xl px-2.5 py-1.5 text-xs font-semibold text-pink-700 hover:bg-pink-50 lg:inline-flex"
                >
                  Seller
                </Link>
              )}
              {user.role === 'ADMIN' && (
                <Link
                  href={`/${locale}/admin`}
                  className="hidden rounded-xl px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 lg:inline-flex"
                >
                  Admin
                </Link>
              )}
              <Link
                href={`/${locale}/orders`}
                className="hidden rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white/70 md:inline-flex"
              >
                Orders
              </Link>
              <Link
                href={`/${locale}/account`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{user.name}</span>
                <span className="sm:hidden">{t('nav.account')}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200/80 bg-white/70 p-2 text-slate-600 transition hover:bg-white hover:text-rose-600"
                aria-label={t('nav.logout')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/${locale}/login`}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-white/70"
              >
                {t('nav.login')}
              </Link>
              <Link
                href={`/${locale}/register`}
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                {t('nav.register')}
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
