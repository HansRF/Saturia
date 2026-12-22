import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Send, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';

/** Nama maskot asisten. Ganti di sini kalau mau nama lain. */
const BOT_NAME = 'Turia';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  error?: boolean;
}

interface ChatWidgetProps {
  workspaceId: string;
  workspaceName: string;
}

const SUGGESTIONS = [
  'Ringkas kondisi workspace saya',
  'Produk apa yang stoknya menipis?',
  'Tugas apa yang sudah lewat tenggat?',
];

const MAX_CHARS = 1000;
const TEASER_KEY = 'saturia_chat_teaser_dismissed';

/** Maskot robot asisten (SVG, warna mengikuti tema SATURIA). */
export function BotAvatar({ className = 'h-14 w-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 72" className={className} role="img" aria-label={`Maskot ${BOT_NAME}`}>
      {/* antena */}
      <line x1="32" y1="7" x2="32" y2="15" stroke="#4C1D95" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="5" r="4" fill="#F97316" />
      {/* telinga */}
      <rect x="3" y="30" width="8" height="14" rx="4" fill="#F97316" />
      <rect x="53" y="30" width="8" height="14" rx="4" fill="#F97316" />
      {/* kepala */}
      <rect x="9" y="14" width="46" height="36" rx="14" fill="#6D28D9" />
      <rect x="14" y="20" width="36" height="24" rx="10" fill="#1E1B4B" />
      {/* mata dan senyum */}
      <circle cx="25" cy="31" r="3.8" fill="#FDBA74" />
      <circle cx="39" cy="31" r="3.8" fill="#FDBA74" />
      <circle cx="26.2" cy="29.8" r="1.1" fill="#FFFFFF" />
      <circle cx="40.2" cy="29.8" r="1.1" fill="#FFFFFF" />
      <path d="M26 38.5 Q32 43.5 38 38.5" stroke="#FDBA74" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {/* badan */}
      <rect x="18" y="52" width="28" height="16" rx="8" fill="#8B5CF6" />
      <circle cx="32" cy="60" r="3" fill="#F97316" />
    </svg>
  );
}

export function ChatWidget({ workspaceId, workspaceName }: ChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [leftPx, setLeftPx] = useState(16);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Posisi kiri: di layar besar bergeser ke kanan sidebar (ikut melebar/menciut), di HP di tepi kiri.
  useEffect(() => {
    const aside = document.querySelector('aside');
    const measure = () => {
      const visible = aside && getComputedStyle(aside).display !== 'none';
      const right = visible ? Math.round(aside!.getBoundingClientRect().right) : 0;
      setLeftPx(right + 16);
    };
    measure();
    const ro = aside && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (aside && ro) ro.observe(aside);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Gelembung sapaan muncul sekali per sesi browser.
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(TEASER_KEY) === '1';
    } catch {
      /* penyimpanan tidak tersedia, abaikan */
    }
    if (dismissed) return;
    const t = window.setTimeout(() => setTeaser(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  function dismissTeaser() {
    setTeaser(false);
    try {
      sessionStorage.setItem(TEASER_KEY, '1');
    } catch {
      /* abaikan */
    }
  }

  function openChat() {
    dismissTeaser();
    setOpen(true);
  }

  // Percakapan dimulai ulang saat pindah workspace (konteks datanya berbeda).
  useEffect(() => {
    setMessages([]);
    setInput('');
    setLoading(false);
  }, [workspaceId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;

    const history = [...messages.filter((m) => !m.error), { role: 'user' as const, content }];
    setMessages((prev) => [...prev, { role: 'user', content }]);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{ reply: string }>(`/api/workspaces/${workspaceId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ messages: history.map(({ role, content: c }) => ({ role, content: c })) }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Terjadi kesalahan. Coba lagi.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const posVar = { '--chat-left': `${leftPx}px` } as CSSProperties;

  return (
    <>
      <style>{`
        @keyframes turia-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @keyframes turia-pop{0%{opacity:0;transform:translateY(6px) scale(.96)}100%{opacity:1;transform:none}}
        .turia-float{animation:turia-float 3.2s ease-in-out infinite}
        .turia-pop{animation:turia-pop .25s ease-out both}
        @media (prefers-reduced-motion: reduce){.turia-float,.turia-pop{animation:none}}
      `}</style>

      {!open && (
        <div
          style={posVar}
          className="turia-widget fixed bottom-24 left-auto right-3 z-50 flex items-end gap-2 sm:bottom-4 sm:left-[var(--chat-left)] sm:right-auto"
        >
          <button
            type="button"
            onClick={openChat}
            aria-label={`Buka asisten AI ${BOT_NAME}`}
            className="group flex flex-col items-center focus:outline-none"
          >
            <span className="turia-float block rounded-2xl p-1 transition group-hover:scale-105 group-focus-visible:ring-4 group-focus-visible:ring-purple-300">
              <BotAvatar className="h-16 w-14 drop-shadow-lg" />
            </span>
            <span className="mt-0.5 h-1.5 w-10 rounded-full bg-[#6D28D9]/20 blur-[2px]" />
          </button>

          {teaser && (
            <div className="turia-pop turia-teaser relative mb-7 max-w-[210px] rounded-2xl rounded-bl-sm border border-[#DDD6FE] bg-white py-2.5 pl-3.5 pr-8 text-sm font-medium leading-snug text-[#3B0764] shadow-lg">
              <button type="button" onClick={openChat} className="text-left">
                Halo! Aku {BOT_NAME} <span aria-hidden>👋</span>
                <span className="block text-xs font-normal text-[#77748A]">Ada yang bisa dibantu?</span>
              </button>
              <button
                type="button"
                onClick={dismissTeaser}
                aria-label="Tutup sapaan"
                className="absolute right-1.5 top-1.5 rounded-full p-1 text-[#77748A] hover:bg-[#F5F3FF] hover:text-[#3B0764]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {open && (
        <section
          role="dialog"
          aria-label={`Asisten AI ${BOT_NAME}`}
          style={posVar}
          className="fixed bottom-[88px] left-3 right-3 z-50 flex h-[min(68vh,560px)] flex-col overflow-hidden rounded-[24px] border border-[#DDD6FE] bg-white text-[#171329] shadow-2xl shadow-purple-900/20 dark:border-[#35304A] dark:bg-[#111827] dark:text-[#F8FAFC] sm:bottom-5 sm:left-[var(--chat-left)] sm:right-auto sm:h-[min(85vh,560px)] sm:w-[390px]"
        >
          <header className="flex items-center justify-between gap-3 bg-[#6D28D9] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/95">
                <BotAvatar className="h-8 w-7" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{BOT_NAME} · Asisten SATURIA</p>
                <p className="truncate text-[11px] leading-tight text-purple-100">{workspaceName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  aria-label="Hapus percakapan"
                  title="Hapus percakapan"
                  className="rounded-lg p-1.5 text-purple-100 hover:bg-white/15 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup asisten AI"
                className="rounded-lg p-1.5 text-purple-100 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF9FF] px-4 py-4 dark:bg-[#0B1020]">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="rounded-xl bg-white px-3 py-2.5 text-sm font-medium text-[#3B0764] shadow-sm dark:bg-[#191F31] dark:text-[#F8FAFC]">
                  Halo, aku {BOT_NAME}! Aku bisa membaca ringkasan data workspace kamu (tugas, stok, pesanan, keuangan
                  sesuai izin perananmu) dan menjawab pertanyaan seputar SATURIA.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-[#DDD6FE] bg-white px-3 py-1.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#F5F3FF] dark:border-[#4C4568] dark:bg-[#191F31] dark:text-[#DDD6FE] dark:hover:bg-[#252D4A]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'rounded-br-md bg-[#6D28D9] text-white'
                      : m.error
                        ? 'rounded-bl-md border border-red-200 bg-red-50 text-red-700'
                        : 'rounded-bl-md bg-white text-[#3B0764] shadow-sm dark:bg-[#191F31] dark:text-[#F8FAFC]'
                  }`}
                >
                  {m.content}
                </p>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <p className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm text-[#77748A] shadow-sm dark:bg-[#191F31] dark:text-[#C4B5FD]">
                  {BOT_NAME} sedang berpikir...
                </p>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="border-t border-[#E9E5F5] bg-white p-3 dark:border-[#263449] dark:bg-[#111827]"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_CHARS))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                placeholder="Tulis pertanyaan..."
                aria-label="Pesan untuk asisten AI"
                className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-[#DDD6FE] px-3 py-2 text-sm text-[#3B0764] outline-none placeholder:text-[#77748A] focus:border-[#6D28D9] focus:ring-2 focus:ring-purple-200 dark:border-[#4C4568] dark:bg-[#191F31] dark:text-[#F8FAFC] dark:placeholder:text-[#A7B0C0] dark:focus:border-[#A78BFA] dark:focus:ring-[#4C1D95]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Kirim pesan"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F97316] text-white transition hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
