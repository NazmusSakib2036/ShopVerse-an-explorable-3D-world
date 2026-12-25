/**
 * Resilient server-side fetch helper for Next.js App Router pages.
 * Handles NestJS --watch brief restarts and localhost IPv4/IPv6 hiccups gracefully
 * so SSR pages never crash with an unhandled `TypeError: fetch failed`.
 */
export async function serverApiGet<T>(path: string, timeoutMs = 4500): Promise<T | null> {
  const configured = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1';
  const candidates = [configured];
  if (configured.includes('localhost')) {
    candidates.push(configured.replace('localhost', '127.0.0.1'));
  }

  for (const base of candidates) {
    try {
      const res = await fetch(`${base}${path}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 404) return null;
      if (!res.ok) continue;
      return (await res.json()) as T;
    } catch {
      // Retry next candidate (e.g. IPv4 loopback fallback)
    }
  }
  return null;
}
