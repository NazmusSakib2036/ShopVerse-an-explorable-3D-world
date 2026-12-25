'use client';

import { useParams } from 'next/navigation';
import { Send, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/auth.store';

interface Presence {
  socketId: string;
  name: string;
  color: string;
  x: number;
  z: number;
}

interface ChatMsg {
  id: string;
  name: string;
  text: string;
  sentAt: string;
}

export default function SharedRoomPage() {
  const params = useParams<{ code: string; locale: string }>();
  const code = String(params.code || '').toUpperCase();
  const user = useAuthStore((s) => s.user);
  const socketRef = useRef<Socket | null>(null);

  const [presence, setPresence] = useState<Presence[]>([]);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [myPos, setMyPos] = useState({ x: 0, z: 0 });

  useEffect(() => {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1').replace(/\/api\/v1$/, '');
    const socket = io(`${apiBase}/room`, { withCredentials: true });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('room:join', {
        code,
        name: user?.name || 'Guest Explorer',
        color: user?.avatarConfig?.outfitColor || '#6366f1',
      });
    });

    socket.on('room:presence', (list: Presence[]) => setPresence(list));
    socket.on('room:chatMessage', (msg: ChatMsg) => setMessages((prev) => [...prev, msg]));

    return () => {
      socket.disconnect();
    };
  }, [code, user?.name, user?.avatarConfig?.outfitColor]);

  function moveBy(dx: number, dz: number) {
    const next = {
      x: Math.max(-35, Math.min(35, myPos.x + dx)),
      z: Math.max(-35, Math.min(35, myPos.z + dz)),
    };
    setMyPos(next);
    socketRef.current?.emit('room:move', { code, ...next });
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    socketRef.current?.emit('room:chat', { code, name: user?.name || 'Guest', text: chatInput });
    setChatInput('');
  }

  return (
    <div className="space-y-5">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Live Shared Room</p>
          <h1 className="font-mono text-2xl font-extrabold text-slate-900">Room {code}</h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
          <Users className="h-4 w-4" /> {presence.length} online
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_0.9fr]">
        {/* Shared Live Avatar Plaza Map */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="relative h-80 overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-sky-50 to-indigo-50">
            {presence.map((p) => (
              <div
                key={p.socketId}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-150"
                style={{ left: `${50 + p.x}%`, top: `${50 + p.z}%` }}
              >
                <span className="h-6 w-6 rounded-full border-2 border-white shadow-md" style={{ backgroundColor: p.color }} />
                <span className="mt-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white whitespace-nowrap">
                  {p.name}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={() => moveBy(0, -6)} className="rounded-xl bg-white px-4 py-2 text-xs font-bold shadow-sm">↑ North</button>
            <button type="button" onClick={() => moveBy(-6, 0)} className="rounded-xl bg-white px-4 py-2 text-xs font-bold shadow-sm">← West</button>
            <button type="button" onClick={() => moveBy(6, 0)} className="rounded-xl bg-white px-4 py-2 text-xs font-bold shadow-sm">East →</button>
            <button type="button" onClick={() => moveBy(0, 6)} className="rounded-xl bg-white px-4 py-2 text-xs font-bold shadow-sm">↓ South</button>
          </div>
        </div>

        {/* Live Chat */}
        <div className="glass-panel flex h-[410px] flex-col rounded-3xl p-5">
          <h2 className="pb-3 text-sm font-bold text-slate-900">Room Chat</h2>
          <div className="flex-1 space-y-2 overflow-y-auto text-xs">
            {messages.map((m) => (
              <div key={m.id} className="rounded-2xl bg-white/85 px-3 py-2">
                <span className="font-bold text-indigo-700">{m.name}: </span>
                <span className="text-slate-800">{m.text}</span>
              </div>
            ))}
            {messages.length === 0 && <p className="text-slate-400">Share this room code with friends to chat live!</p>}
          </div>
          <form onSubmit={sendChat} className="flex gap-2 pt-3">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Say hi..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none"
            />
            <button type="submit" className="rounded-xl bg-slate-900 px-3.5 py-2 text-white" aria-label="Send">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
