'use client';

import { useMutation } from '@tanstack/react-query';
import { Bot, Mic, Navigation, Send, X } from 'lucide-react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';

interface GuideReply {
  reply: string;
  locale: 'en' | 'bn';
  recommendedProducts: {
    slug: string;
    nameEn: string;
    nameBn: string;
    basePrice: number;
    districtSlug: string;
  }[];
  navigateTo: { label: string; href: string; districtSlug: string } | null;
}

interface ChatMessage {
  role: 'user' | 'guide';
  text: string;
  data?: GuideReply;
}

export function AiGuideWidget() {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'guide',
      text:
        locale === 'bn'
          ? 'হ্যালো! আমি আপনার এআই শপিং গাইড। বাংলা বা ইংরেজিতে যেকোনো পণ্য খুঁজুন।'
          : 'Hi! Ask me in English or Bangla for products, and I will walk you to the right shop.',
    },
  ]);

  const ask = useMutation({
    mutationFn: (message: string) =>
      apiFetch<GuideReply>('/ai-guide/chat', {
        method: 'POST',
        body: JSON.stringify({ message, locale: locale === 'bn' ? 'bn' : 'en' }),
      }),
    onSuccess: (data) => {
      setMessages((m) => [...m, { role: 'guide', text: data.reply, data }]);
    },
  });

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((m) => [...m, { role: 'user', text: trimmed }]);
    setInput('');
    ask.mutate(trimmed);
  }

  function startVoice() {
    const win = window as unknown as {
      SpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; onend: () => void; start: () => void };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setMessages((m) => [...m, { role: 'guide', text: 'Voice search is not supported in this browser. Please type your query.' }]);
      return;
    }
    const rec = new Rec();
    rec.lang = locale === 'bn' ? 'bn-BD' : 'en-US';
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) send(transcript);
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-4 py-3 text-xs font-bold text-white shadow-xl transition hover:scale-105 sm:right-6"
          aria-label="Open AI shopping guide"
        >
          <Bot className="h-4 w-4" />
          <span className="hidden sm:inline">{locale === 'bn' ? 'এআই গাইড' : 'AI Guide'}</span>
        </button>
      )}

      {open && (
        <div className="glass-panel fixed bottom-5 right-4 z-50 flex h-[460px] w-[min(92vw,360px)] flex-col overflow-hidden rounded-3xl sm:right-6">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Bot className="h-4 w-4 text-cyan-400" /> ShopVerse AI Guide (EN / BN)
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/10" aria-label="Close guide">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
            {messages.map((m, idx) => (
              <div key={idx} className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col items-start gap-2'}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-800 shadow-sm'
                  }`}
                >
                  {m.text}
                </p>
                {m.data?.recommendedProducts && m.data.recommendedProducts.length > 0 && (
                  <div className="grid w-full gap-1.5">
                    {m.data.recommendedProducts.map((p) => (
                      <Link
                        key={p.slug}
                        href={`/${locale}/product/${p.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/90 px-3 py-2 font-semibold text-slate-900 hover:bg-indigo-50"
                      >
                        <span>{locale === 'bn' ? p.nameBn : p.nameEn}</span>
                        <span className="text-indigo-600">৳{p.basePrice.toLocaleString()}</span>
                      </Link>
                    ))}
                  </div>
                )}
                {m.data?.navigateTo && (
                  <Link
                    href={m.data.navigateTo.href}
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 font-bold text-white"
                  >
                    <Navigation className="h-3 w-3" /> {m.data.navigateTo.label}
                  </Link>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white/90 p-3"
          >
            <button
              type="button"
              onClick={startVoice}
              className={`rounded-xl p-2 ${listening ? 'bg-rose-500 text-white animate-pulse' : 'bg-slate-100 text-slate-700'}`}
              aria-label="Voice search"
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={locale === 'bn' ? 'জামদানি, হেডফোন, গেমিং...' : 'Ask in EN or বাংলা...'}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <button type="submit" className="rounded-xl bg-indigo-600 p-2 text-white" aria-label="Send">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
