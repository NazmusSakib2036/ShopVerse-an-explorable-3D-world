'use client';

import { useMutation } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

export default function RoomsLandingPage() {
  const locale = useLocale();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [joinCode, setJoinCode] = useState('');

  const createRoom = useMutation({
    mutationFn: () => apiFetch<{ code: string }>('/rooms', { method: 'POST' }),
    onSuccess: (room) => router.push(`/${locale}/room/${room.code}`),
  });

  return (
    <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center space-y-6">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-indigo-600 text-white shadow-lg">
        <Users className="h-7 w-7" />
      </div>
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold text-slate-900">Shop With Friends</h1>
        <p className="text-sm text-slate-600">
          Create a live multiplayer room with avatars, real-time chat, and a synced shared wishlist.
        </p>
      </div>

      {!user ? (
        <Link href={`/${locale}/login`} className="inline-block rounded-2xl bg-slate-900 px-6 py-3 text-sm font-bold text-white">
          Sign In to Start a Room
        </Link>
      ) : (
        <button
          type="button"
          disabled={createRoom.isPending}
          onClick={() => createRoom.mutate()}
          className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-600 py-3 text-sm font-bold text-white shadow-md"
        >
          {createRoom.isPending ? 'Creating...' : 'Create New Shared Room'}
        </button>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (joinCode.trim()) router.push(`/${locale}/room/${joinCode.trim().toUpperCase()}`);
        }}
        className="flex gap-2 border-t border-slate-200/80 pt-5"
      >
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="Enter room code (e.g. A1B2C3)"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-xs uppercase outline-none"
        />
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white">
          Join
        </button>
      </form>
    </div>
  );
}
