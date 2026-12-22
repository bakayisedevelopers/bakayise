import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, LoaderCircle, MessageCircle, Send, Sparkles, X } from 'lucide-react';

type SupportMessage = { role: 'user' | 'assistant'; text: string };

const QUICK_QUESTIONS = [
  'How does the free plan work?',
  'I need help with my account',
  'How do I contact a person?',
];

function supportError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.toLowerCase().includes('resource-exhausted')) return 'You’ve sent several messages in a short time. Please wait a few minutes and try again.';
  return 'The support assistant is having trouble right now. Please email jabu.msiza@bakayise.com for help.';
}

function SupportText({ text }: { text: string }) {
  const pattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s)]+)/g;
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(text.slice(cursor, index));
    const href = match[3] || match[0];
    const label = match[2] || href;
    parts.push(<a key={`support-link-${index}`} href={href} target="_blank" rel="noreferrer" className="font-medium underline decoration-white/50 underline-offset-2">{label}<ArrowUpRight className="ml-0.5 inline h-3 w-3" /></a>);
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

export function SupportChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [messages, open, sending]);

  const send = async (event?: FormEvent, quickQuestion?: string) => {
    event?.preventDefault();
    const text = (quickQuestion ?? draft).trim();
    if (!text || sending) return;
    const conversation = [...messages, { role: 'user' as const, text }].slice(-10);
    setMessages(conversation);
    setDraft('');
    setError('');
    setSending(true);
    try {
      const { callBakayisePublicFunction } = await import('../lib/bakayiseAuth');
      const result = await callBakayisePublicFunction<{ reply: string }>('sendBakayiseSupportMessage', { messages: conversation });
      setMessages((current) => [...current, { role: 'assistant' as const, text: result.reply }].slice(-10));
    } catch (sendError) {
      setError(supportError(sendError));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[70] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && <section aria-label="Bakayise support chat" className="flex h-[min(38rem,calc(100dvh-7rem))] w-[min(23rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-[1.4rem] border border-[#D5E5E3] bg-white shadow-[0_24px_80px_rgba(18,48,54,0.22)]">
        <header className="flex items-center justify-between gap-3 bg-[linear-gradient(135deg,#0E5962,#078A91)] px-4 py-3.5 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/12"><Sparkles className="h-5 w-5" /></span>
            <div className="min-w-0"><h2 className="truncate text-sm font-semibold">Bakayise support</h2><p className="mt-0.5 text-[11px] text-white/75">Automated help · ask us anything</p></div>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close support chat" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-white"><X className="h-4 w-4" /></button>
        </header>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#F2FAF9_0%,#FFFFFF_60%)] p-3.5" aria-live="polite">
          <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-[#E3ECEB] bg-white px-3.5 py-3 text-[13px] leading-5 text-[#344E54] shadow-sm">
            Hi, I’m the Bakayise Support Assistant. I can help with accounts, guided search, pricing, and where to get support. I can’t see or change your private account or payment details.
          </div>
          {!messages.length && <div className="space-y-2 pt-1">{QUICK_QUESTIONS.map((question) => <button key={question} type="button" onClick={() => void send(undefined, question)} disabled={sending} className="block max-w-full rounded-full border border-[#CEE2DF] bg-white px-3 py-2 text-left text-[11px] font-medium text-[#21616A] transition hover:border-[#73B9B2] hover:bg-[#F4FAF9] disabled:opacity-60">{question}</button>)}</div>}
          {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-5 ${message.role === 'user' ? 'rounded-br-md bg-[#087E88] text-white' : 'rounded-bl-md border border-[#E3ECEB] bg-white text-[#344E54] shadow-sm'}`}>{message.role === 'assistant' ? <SupportText text={message.text} /> : message.text}</div>
          </div>)}
          {sending && <div role="status" className="inline-flex items-center gap-2 rounded-xl border border-[#E3ECEB] bg-white px-3 py-2 text-xs text-[#42636A]"><LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#078A91]" />Looking into that…</div>}
          {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-800">{error} <a className="ml-1 inline-flex items-center font-semibold underline underline-offset-2" href="mailto:jabu.msiza@bakayise.com">Email support <ArrowUpRight className="ml-0.5 h-3 w-3" /></a></div>}
        </div>

        <form onSubmit={(event) => void send(event)} className="border-t border-[#E5EEEE] bg-white p-3">
          <label className="sr-only" htmlFor="bakayise-support-input">Message Bakayise support</label>
          <div className="flex items-end gap-2 rounded-2xl border border-[#D8E7E5] bg-[#FAFCFC] p-1.5 focus-within:border-[#72B9B2] focus-within:ring-2 focus-within:ring-[#B8DEDA]/60">
            <textarea ref={inputRef} id="bakayise-support-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} rows={1} maxLength={1600} placeholder="Write a message…" disabled={sending} className="max-h-24 min-h-9 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-sm text-[#183A41] outline-none placeholder:text-slate-400 focus:ring-0 disabled:opacity-60" />
            <button type="submit" aria-label="Send support message" disabled={sending || !draft.trim()} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#087E88] text-white transition hover:bg-[#06646D] disabled:cursor-not-allowed disabled:opacity-40"><Send className="h-4 w-4" /></button>
          </div>
          <p className="mt-2 px-1 text-[10px] text-slate-400">AI-generated support. Don’t send passwords, card details, or verification codes.</p>
        </form>
      </section>}
      <button type="button" onClick={() => setOpen((current) => !current)} aria-label={open ? 'Close Bakayise support chat' : 'Chat with Bakayise support'} aria-expanded={open} className="group relative inline-flex h-14 items-center gap-2.5 rounded-full border border-white/70 bg-[#087E88] px-4 text-white shadow-[0_12px_34px_rgba(8,126,136,0.34)] transition hover:-translate-y-0.5 hover:bg-[#066B74] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B8DEDA]">
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#B3F243]" aria-hidden="true" />
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span className="pr-0.5 text-sm font-semibold">{open ? 'Close' : 'Support'}</span>
      </button>
    </div>
  );
}
