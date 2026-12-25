import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { CartDrawer } from '@/components/checkout/cart-drawer';
import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';
import { Providers } from '@/components/providers';
import { AiGuideWidget } from '@/components/world/ai-guide-widget';
import { routing } from '@/i18n/routing';

export const metadata = {
  title: 'ShopVerse — Explorable 3D E-Commerce World',
  description: 'Travel across themed 3D districts, enter boutique shops, inspect products in 3D, and check out seamlessly.',
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <NextIntlClientProvider messages={messages}>
          <Providers>
            <Navbar />
            <CartDrawer />
            <AiGuideWidget />
            <main className="mx-auto max-w-6xl px-4 pb-10 pt-8">{children}</main>
            <Footer />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
