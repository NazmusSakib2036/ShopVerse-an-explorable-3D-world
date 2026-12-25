import Link from 'next/link';

export default function NotFound() {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="glass-panel max-w-md rounded-3xl p-8 text-center space-y-4">
          <h1 className="text-3xl font-extrabold">404</h1>
          <p className="text-sm text-slate-600">This page could not be found in ShopVerse.</p>
          <Link
            href="/en"
            className="inline-block rounded-2xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Back to ShopVerse
          </Link>
        </div>
      </body>
    </html>
  );
}
