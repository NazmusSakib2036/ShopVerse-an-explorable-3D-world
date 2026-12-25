'use client';

import { useLocale } from 'next-intl';

export function Footer() {
  const locale = useLocale();

  return (
    <footer className="px-4 pb-8 pt-4">
      <div className="glass-panel mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-2xl px-5 py-3.5 text-xs text-slate-600">
        <span className="font-semibold text-slate-700" suppressHydrationWarning>
          © {new Date().getFullYear()} {locale === 'bn' ? 'শপভার্স' : 'ShopVerse'}
        </span>
        <p>
          {locale === 'bn' ? 'ডিজাইন ও ডেভেলপমেন্ট: ' : 'Design & Developed by '}
          <a
            href="https://nazmussakibpro.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-indigo-600 transition hover:text-pink-600 hover:underline"
          >
            Nazmus Sakib
          </a>
        </p>
      </div>
    </footer>
  );
}
