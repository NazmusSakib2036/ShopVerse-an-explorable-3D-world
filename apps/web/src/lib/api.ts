import type { AuthResponse } from '@shopverse/shared-types';
import { useAuthStore } from '@/stores/auth.store';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export async function refreshAccessToken(): Promise<string | null> {
  const csrf = readCookie('sv_csrf');
  if (!csrf) {
    useAuthStore.getState().clearSession();
    return null;
  }

  const res = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrf },
  });

  if (!res.ok) {
    useAuthStore.getState().clearSession();
    return null;
  }

  const data = (await res.json()) as AuthResponse;
  useAuthStore.getState().setSession(data.accessToken, data.user);
  return data.accessToken;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, headers, ...rest } = options;
  const token = useAuthStore.getState().accessToken;

  const exec = (bearer: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
    });

  let res = await exec(token);

  if (res.status === 401 && !skipAuthRefresh && typeof window !== 'undefined') {
    const newToken = await refreshAccessToken();
    if (newToken) {
      res = await exec(newToken);
    }
  }

  if (!res.ok) {
    let payload: { message?: string; errors?: Record<string, string[]> } = {};
    try {
      payload = await res.json();
    } catch {
      // ignore empty error body
    }
    throw new ApiError(res.status, payload.message || `Request failed (${res.status})`, payload.errors);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
