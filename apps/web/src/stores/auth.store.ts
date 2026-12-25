'use client';

import { create } from 'zustand';
import type { AuthUser } from '@shopverse/shared-types';

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  hydrated: boolean;
  setSession: (accessToken: string, user: AuthUser) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
  setHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  hydrated: false,
  setSession: (accessToken, user) => set({ accessToken, user, hydrated: true }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ accessToken: null, user: null, hydrated: true }),
  setHydrated: (hydrated) => set({ hydrated }),
}));
