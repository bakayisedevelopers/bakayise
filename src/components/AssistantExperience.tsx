import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight, BriefcaseBusiness, Check, ChevronLeft, CircleHelp,
  FileText, Globe2, LoaderCircle, MapPin, MessageCircle, Paperclip, Plus, Search,
  Send, Sparkles, X,
} from 'lucide-react';
import type { BakayiseAccountIdentity } from '../lib/bakayiseAuth';

type AccountClient = Awaited<ReturnType<typeof import('../lib/bakayiseAuth').initializeBakayiseAccountClient>>;
type SearchSource = { title: string; url: string };
type BakayiseMatch = { id: string; name: string; description: string; url: string };
type SearchMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: SearchSource[];
  bakayiseMatches?: BakayiseMatch[];
  searchEntryPointHtml?: string;
  attachmentLabel?: string;
};
type SearchThread = {
  id: string;
  title: string;
  preview: string;
  updatedAt: string | null;
  userMessageCount: number;
  status?: string;
};
type Subscription = {
  plan: 'free' | 'plus';
  status: string;
  nextBillingAt: string | null;
  cancelAtPeriodEnd: boolean;
  card: { brand: string; last4: string; expMonth: number | null; expYear: number | null } | null;
  hasReusableCard: boolean;
  threadCount: number;
  freeThreadLimit: number;
  freeMessagesPerThread: number;
  amountMinor: number;
  currency: 'ZAR';
};
type Dashboard = {
  subscription: Subscription;
  threads: SearchThread[];
  payments?: Array<{ id: string; type: string; status: string; amountMinor: number; currency: string; createdAt: string | null; paidAt: string | null }>;
};
type AssistantThread = { id: string; title: string; userMessageCount: number; messages: SearchMessage[] };
type PendingAttachment = { file: File; mimeType: string };
type LocationValue = { latitude: number; longitude: number };

const RESPONSE_STAGES = [
  'Understanding your request',
  'Checking relevant Bakayise services',
  'Searching the web for useful options',
  'Reviewing the information found',
  'Putting together a clear answer',
];

type AssistantExperienceMode = 'landing' | 'chat' | 'subscription' | 'checkout';
type PendingAssistantSearch = {
  message?: string;
  attachment?: PendingAttachment | null;
  location?: LocationValue | null;
  threadId?: string;
};

let pendingAssistantSearch: PendingAssistantSearch | null = null;
let locationPromptAttempted = false;

export function navigateToAssistantChat(search: PendingAssistantSearch): void {
  pendingAssistantSearch = search;
  const query = search.threadId ? `?thread=${encodeURIComponent(search.threadId)}` : '';
  window.history.pushState({}, '', `/chat${query}`);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

function navigateToAssistantRoute(path: '/account/subscription' | '/account/subscription/checkout'): void {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function takePendingAssistantSearch(): PendingAssistantSearch | null {
  const search = pendingAssistantSearch;
  pendingAssistantSearch = null;
  return search;
}

const FREE_SUBSCRIPTION: Subscription = {
  plan: 'free', status: 'free', nextBillingAt: null, cancelAtPeriodEnd: false,
  card: null, hasReusableCard: false, threadCount: 0, freeThreadLimit: 2,
  freeMessagesPerThread: 20, amountMinor: 2000, currency: 'ZAR',
};

const EXAMPLE_PROMPTS = [
  { icon: BriefcaseBusiness, label: 'Find jobs that fit my CV', prompt: 'Help me find current job opportunities that fit my experience.' },
  { icon: MapPin, label: 'Find a local service', prompt: 'I need a reliable grass cutter near me.' },
  { icon: CircleHelp, label: 'Find practical information', prompt: 'Help me find the right resources for starting a small business.' },
];

function callableError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.replace(/^FirebaseError:\s*/i, '');
  return 'We could not complete that request. Please try again.';
}

function dateLabel(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

async function encodeAttachment(file: File, mimeType: string): Promise<{ mimeType: string; dataBase64: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return { mimeType, dataBase64: btoa(binary) };
}

function inlineMarkdown(text: string): React.ReactNode[] {
  const tokenPattern = /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(text.slice(cursor, index));
    const token = match[0];
    if (token.startsWith('**')) parts.push(<strong key={`bold-${index}`} className="font-semibold text-[#14363D]">{token.slice(2, -2)}</strong>);
    else if (token.startsWith('`')) parts.push(<code key={`code-${index}`} className="rounded bg-[#EDF4F3] px-1 py-0.5 font-mono text-[0.9em] text-[#24585F]">{token.slice(1, -1)}</code>);
    else if (token.startsWith('*')) parts.push(<em key={`italic-${index}`}>{token.slice(1, -1)}</em>);
    else {
      const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (link) parts.push(<a key={`link-${index}`} href={link[2]} target="_blank" rel="noreferrer" className="font-medium text-[#08717C] underline decoration-[#9BCDC8] underline-offset-2 hover:text-[#05545D]">{link[1]}</a>);
      else parts.push(token);
    }
    cursor = index + token.length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
}

function ResponseFormatting({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: React.ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const HeadingTag = level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4';
      blocks.push(<HeadingTag key={`heading-${index}`} className={level === 1 ? 'mt-1 mb-2 font-display text-lg font-bold text-[#15343B]' : 'mb-1 mt-4 font-semibold text-[#1C4249]'}>{inlineMarkdown(heading[2])}</HeadingTag>);
      index += 1;
      continue;
    }
    if (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[index + 1])) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().includes('|')) { rows.push(tableCells(lines[index])); index += 1; }
      blocks.push(<div key={`table-${index}`} className="my-3 overflow-x-auto rounded-xl border border-[#DCE8E6]"><table className="w-full min-w-[420px] border-collapse text-left text-xs"><thead className="bg-[#EEF7F5]"><tr>{headers.map((cell, cellIndex) => <th key={cellIndex} className="border-b border-[#DCE8E6] px-3 py-2.5 font-semibold text-[#21484F]">{inlineMarkdown(cell)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className={rowIndex % 2 ? 'bg-[#FAFCFC]' : 'bg-white'}>{headers.map((_, cellIndex) => <td key={cellIndex} className="border-b border-[#EDF2F1] px-3 py-2.5 align-top text-slate-600">{inlineMarkdown(row[cellIndex] || '')}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const listType = /^\s*[-*+]\s+/.test(lines[index]) ? 'ul' : /^\s*\d+[.)]\s+/.test(lines[index]) ? 'ol' : null;
    if (listType) {
      const items: string[] = [];
      while (index < lines.length) {
        const match = listType === 'ul' ? lines[index].match(/^\s*[-*+]\s+(.+)$/) : lines[index].match(/^\s*\d+[.)]\s+(.+)$/);
        if (!match) break;
        items.push(match[1]);
        index += 1;
      }
      const ListTag = listType;
      blocks.push(<ListTag key={`list-${index}`} className={`${listType === 'ul' ? 'list-disc' : 'list-decimal'} my-2 space-y-1.5 pl-5 text-sm leading-6 text-[#314A50] marker:text-[#0B8992]`}>{items.map((item, itemIndex) => <li key={itemIndex} className="pl-1">{inlineMarkdown(item)}</li>)}</ListTag>);
      continue;
    }
    if (/^\s*>\s?/.test(lines[index])) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) { quote.push(lines[index].replace(/^\s*>\s?/, '')); index += 1; }
      blocks.push(<blockquote key={`quote-${index}`} className="my-3 border-l-2 border-[#76B8B1] bg-[#F3FAF9] px-3 py-2 text-sm leading-6 text-[#476168]">{inlineMarkdown(quote.join(' '))}</blockquote>);
      continue;
    }
    const paragraph = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^(#{1,3})\s+/.test(lines[index]) && !/^\s*[-*+]\s+/.test(lines[index]) && !/^\s*\d+[.)]\s+/.test(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    blocks.push(<p key={`paragraph-${index}`} className="my-2 text-sm leading-6 text-[#314A50]">{inlineMarkdown(paragraph.join(' '))}</p>);
  }
  return <div className="[&>h2:first-child]:mt-0">{blocks}</div>;
}

const SearchGrounding: React.FC<{ html: string }> = ({ html }) => {
  if (!html) return null;
  const documentHtml = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; font-src https: data:"><style>html,body{margin:0;font:13px Arial,sans-serif;color:#29434a}body{padding:4px}a{color:#087f8c}</style></head><body>${html}</body></html>`;
  return <iframe title="Google Search suggestions" sandbox="allow-popups" srcDoc={documentHtml} className="mt-3 h-20 w-full max-w-lg rounded-xl border-0 bg-white" />;
};

const MessageView: React.FC<{ message: SearchMessage }> = ({ message }) => (
  <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
    <div className={`max-w-[92%] sm:max-w-[84%] ${message.role === 'user' ? 'rounded-2xl rounded-br-md bg-[#0B7480] px-4 py-3 text-white' : 'w-full rounded-2xl rounded-bl-md border border-[#E4EBEB] bg-white px-4 py-4 text-[#17272E] shadow-sm'}`}>
      {message.role === 'assistant' ? <ResponseFormatting text={message.text} /> : <p className="whitespace-pre-wrap text-sm leading-6">{message.text}</p>}
      {message.attachmentLabel && <p className={`mt-2 inline-flex items-center gap-1.5 text-xs ${message.role === 'user' ? 'text-teal-50' : 'text-slate-500'}`}><FileText className="h-3.5 w-3.5" /> {message.attachmentLabel}</p>}
      {message.role === 'assistant' && message.bakayiseMatches && message.bakayiseMatches.length > 0 && (
        <div className="mt-4 rounded-xl border border-[#B9DAD6] bg-[#F3FAF9] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#08717C]">Bakayise options to start with</p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {message.bakayiseMatches.map((match) => <a key={match.id} href={match.url} target="_blank" rel="noreferrer" className="rounded-lg border border-[#D7E8E6] bg-white p-3 transition hover:border-[#008B99] hover:shadow-sm">
              <span className="text-sm font-semibold text-[#14272D]">{match.name}<ArrowRight className="ml-1 inline h-3.5 w-3.5" /></span>
              <span className="mt-1 block text-xs leading-5 text-slate-600">{match.description}</span>
            </a>)}
          </div>
        </div>
      )}
      {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Web sources</p>
          <div className="flex flex-wrap gap-2">
            {message.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="max-w-full truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-[#12616B] hover:border-[#008B99]">{source.title}</a>)}
          </div>
          {message.searchEntryPointHtml && <SearchGrounding html={message.searchEntryPointHtml} />}
        </div>
      )}
    </div>
  </div>
);

export const AssistantExperience: React.FC<{ mode?: AssistantExperienceMode }> = ({ mode = 'landing' }) => {
  const [client, setClient] = useState<AccountClient | null>(null);
  const [identity, setIdentity] = useState<BakayiseAccountIdentity | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [thread, setThread] = useState<AssistantThread | null>(null);
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [location, setLocation] = useState<LocationValue | null>(null);
  const [locationStatus, setLocationStatus] = useState('Location is optional');
  const [loading, setLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [responseStage, setResponseStage] = useState(0);
  const [accountLoading, setAccountLoading] = useState(true);
  const [billingLoading, setBillingLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [pendingStart, setPendingStart] = useState<PendingAssistantSearch | null>(() => mode === 'chat' ? takePendingAssistantSearch() : null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageInputRef = useRef<HTMLTextAreaElement>(null);
  const activationRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadDashboard = useCallback(async (accountClient: AccountClient) => {
    const result = await accountClient.callFunction<Dashboard>('getBakayiseAssistantDashboard');
    setDashboard(result);
    return result;
  }, []);

  useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    let authModule: typeof import('../lib/bakayiseAuth') | null = null;
    const activateAccount = async (sessionId: string) => {
      if (!authModule) return;
      const activationId = ++activationRef.current;
      unsubscribe?.();
      setAccountLoading(true);
      setClient(null);
      setIdentity(null);
      setDashboard(null);
      setThread(null);
      setError('');
      try {
        const nextClient = await authModule.initializeBakayiseAccountClient(sessionId);
        const nextIdentity = await nextClient.waitForCurrentIdentity();
        if (disposed || activationId !== activationRef.current) return;
        if (!nextIdentity) {
          setAccountLoading(false);
          return;
        }
        setClient(nextClient);
        setIdentity(nextIdentity);
        setAccountLoading(false);
        void loadDashboard(nextClient).catch((loadError) => setError(callableError(loadError)));
        unsubscribe = nextClient.observe((updatedIdentity) => {
          if (disposed || activationId !== activationRef.current) return;
          setIdentity(updatedIdentity);
          if (!updatedIdentity) {
            setClient(null);
            setDashboard(null);
            setThread(null);
          }
        }, () => {});
      } catch {
        if (!disposed && activationId === activationRef.current) setAccountLoading(false);
      }
    };
    const onAccountChange = (event: Event) => {
      const detail = (event as CustomEvent<{ sessionId?: string }>).detail;
      if (authModule) void activateAccount(detail?.sessionId || authModule.getActiveBakayiseAccountSessionId());
    };
    window.addEventListener('bakayise-account-changed', onAccountChange);
    void import('../lib/bakayiseAuth').then((module) => {
      authModule = module;
      if (!disposed) void activateAccount(module.getActiveBakayiseAccountSessionId());
    }).catch(() => { if (!disposed) setAccountLoading(false); });
    return () => {
      disposed = true;
      activationRef.current += 1;
      unsubscribe?.();
      window.removeEventListener('bakayise-account-changed', onAccountChange);
    };
  }, [loadDashboard]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [thread?.messages.length, loading]);

  useEffect(() => {
    if (!isGenerating) {
      setResponseStage(0);
      return undefined;
    }
    setResponseStage(0);
    const timer = window.setInterval(() => {
      setResponseStage((stage) => Math.min(stage + 1, RESPONSE_STAGES.length - 1));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  useEffect(() => {
    let cancelled = false;
    if (mode !== 'landing' || locationPromptAttempted) return () => { cancelled = true; };
    locationPromptAttempted = true;
    if (!navigator.geolocation) {
      setLocationStatus('Location unavailable; searching without it');
      return () => { cancelled = true; };
    }
    setLocationStatus('Requesting approximate location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (cancelled) return;
        setLocation({ latitude: Number(coords.latitude.toFixed(2)), longitude: Number(coords.longitude.toFixed(2)) });
        setLocationStatus('Approximate location ready');
      },
      () => {
        if (!cancelled) {
          setLocation(null);
          setLocationStatus('Location not shared; searching without it');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
    return () => { cancelled = true; };
  }, [mode]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const billingReturn = params.get('billing') === 'return';
    const reference = params.get('reference') || params.get('trxref') || '';
    if (!billingReturn || !reference || !client || !identity) return;
    let cancelled = false;
    setBillingLoading(true);
    setNotice('Checking your Paystack payment…');
    void client.callFunction<{ subscription: Subscription }>('verifyBakayisePlusCheckout', { reference })
      .then((result) => {
        if (cancelled) return;
        setDashboard((current) => current ? { ...current, subscription: result.subscription } : current);
        setNotice(result.subscription.plan === 'plus' ? 'Bakayise Plus is active. Your card is ready for monthly billing.' : 'Paystack returned, but the subscription is not active yet.');
        return loadDashboard(client);
      })
      .catch((verifyError) => { if (!cancelled) setError(callableError(verifyError)); })
      .finally(() => {
        if (!cancelled) {
          setBillingLoading(false);
          params.delete('billing');
          params.delete('reference');
          params.delete('trxref');
          const query = params.toString();
          window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        }
      });
    return () => { cancelled = true; };
  }, [client, identity, loadDashboard]);

  const openThread = async (item: SearchThread) => {
    if (mode === 'landing') {
      navigateToAssistantChat({ threadId: item.id });
      return;
    }
    if (!client) return;
    setLoading(true);
    setError('');
    setShowHistory(false);
    try {
      const result = await client.callFunction<AssistantThread>('getBakayiseAssistantThread', { threadId: item.id });
      setThread(result);
      if (mode === 'chat') {
        window.history.replaceState({}, '', `/chat?thread=${encodeURIComponent(item.id)}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (loadError) {
      setError(callableError(loadError));
    } finally {
      setLoading(false);
    }
  };

  const startNewSearch = () => {
    setThread(null);
    setMessage('');
    setAttachment(null);
    setError('');
    setNotice('');
    setShowHistory(false);
    if (mode === 'chat') window.history.replaceState({}, '', '/chat');
    messageInputRef.current?.focus();
  };

  const chooseAttachment = (file?: File) => {
    setError('');
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const mimeType = file.type === 'application/pdf' || lowerName.endsWith('.pdf')
      ? 'application/pdf'
      : file.type === 'text/plain' || lowerName.endsWith('.txt') ? 'text/plain'
        : ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type) ? file.type : '';
    if (!mimeType) {
      setError('Attach a PDF, text file, or JPG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('This file is too large. Attach a file under 5 MB.');
      return;
    }
    setAttachment({ file, mimeType });
  };

  const sendMessage = async (
    event?: React.FormEvent,
    prompt?: string,
    submittedAttachment?: PendingAttachment | null,
    submittedLocation?: LocationValue | null,
  ) => {
    event?.preventDefault();
    const text = (prompt ?? message).trim();
    const activeAttachment = submittedAttachment === undefined ? attachment : submittedAttachment;
    const activeLocation = submittedLocation === undefined ? location : submittedLocation;
    if (loading || billingLoading || (!text && !activeAttachment)) return;
    if (accountLoading) {
      setNotice('Checking your Bakayise account. Please try again in a moment.');
      return;
    }
    if (!client || !identity) {
      const returnTo = new URL(`${window.location.pathname}${window.location.search}`, window.location.origin).toString();
      window.location.assign(`/account?returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (mode === 'landing' && !thread) {
      navigateToAssistantChat({ message: text, attachment: activeAttachment, location: activeLocation });
      return;
    }
    setError('');
    setNotice('');
    const existingThread = thread?.id === '__pending__' ? null : thread;
    if (!existingThread && mode === 'chat') {
      setThread({
        id: '__pending__',
        title: text.replace(/\s+/g, ' ').slice(0, 68) || 'New search',
        userMessageCount: 0,
        messages: [{ id: `draft-${Date.now()}`, role: 'user', text: text || 'Please review my attachment.', attachmentLabel: activeAttachment ? 'Attachment included for this search' : '' }],
      });
    }
    setLoading(true);
    setIsGenerating(true);
    try {
      const encoded = activeAttachment ? await encodeAttachment(activeAttachment.file, activeAttachment.mimeType) : null;
      const result = await client.callFunction<{
        threadId: string;
        title: string;
        messageCount: number;
        plan: 'free' | 'plus';
        userMessage: SearchMessage;
        assistantMessage: SearchMessage;
      }>('sendBakayiseAssistantMessage', {
        message: text,
        threadId: existingThread?.id || '',
        location: activeLocation,
        attachment: encoded,
      });
      const nextThread = {
        id: result.threadId,
        title: result.title,
        userMessageCount: result.messageCount,
        messages: [...(existingThread?.messages || []), result.userMessage, result.assistantMessage],
      };
      setThread(nextThread);
      if (mode === 'chat') window.history.replaceState({}, '', `/chat?thread=${encodeURIComponent(result.threadId)}`);
      setMessage('');
      setAttachment(null);
      setShowHistory(false);
      await loadDashboard(client);
    } catch (sendError) {
      setError(callableError(sendError));
      if (!existingThread && mode === 'chat') setThread(null);
      if (text) setMessage(text);
      void loadDashboard(client).catch(() => {});
    } finally {
      setLoading(false);
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (mode !== 'chat' || accountLoading || !client || !identity) return;
    if (pendingStart?.threadId) {
      const threadId = pendingStart.threadId;
      setPendingStart(null);
      void openThread({ id: threadId, title: 'Loading conversation', preview: '', updatedAt: null, userMessageCount: 0 });
      return;
    }
    if (pendingStart && (pendingStart.message?.trim() || pendingStart.attachment)) {
      setMessage(pendingStart.message || '');
      setAttachment(pendingStart.attachment || null);
      setLocation(pendingStart.location || null);
      void sendMessage(undefined, pendingStart.message || '', pendingStart.attachment || null, pendingStart.location || null);
      setPendingStart(null);
      return;
    }
    const urlThreadId = new URLSearchParams(window.location.search).get('thread') || '';
    if (urlThreadId && thread?.id !== urlThreadId) {
      void openThread({ id: urlThreadId, title: 'Loading conversation', preview: '', updatedAt: null, userMessageCount: 0 });
    }
  }, [accountLoading, client, identity, mode, pendingStart, thread?.id]);

  const beginCheckout = async () => {
    if (!client || !identity) {
      const returnTo = new URL('/account/subscription/checkout', window.location.origin).toString();
      window.location.assign(`/account?returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }
    setError('');
    setNotice('');
    setBillingLoading(true);
    try {
      const result = await client.callFunction<{ authorizationUrl: string; reference: string }>('beginBakayisePlusCheckout');
      if (!result.authorizationUrl.startsWith('https://checkout.paystack.com/')) throw new Error('Paystack returned an invalid checkout link.');
      window.location.assign(result.authorizationUrl);
    } catch (checkoutError) {
      setError(callableError(checkoutError));
      setBillingLoading(false);
    }
  };

  const cancelSubscription = async () => {
    if (!client) return;
    setError('');
    setBillingLoading(true);
    try {
      const result = await client.callFunction<{ subscription: Subscription }>('cancelBakayisePlusSubscription');
      setDashboard((current) => current ? { ...current, subscription: result.subscription } : current);
      setNotice('Your Plus plan will stay active until the date shown, then stop.');
    } catch (cancelError) {
      setError(callableError(cancelError));
    } finally {
      setBillingLoading(false);
    }
  };

  const subscription = dashboard?.subscription || FREE_SUBSCRIPTION;
  const freeThreadsRemaining = Math.max(0, subscription.freeThreadLimit - subscription.threadCount);
  const userMessageCount = thread?.userMessageCount || 0;
  const threadLimitReached = subscription.plan !== 'plus' && Boolean(thread) && userMessageCount >= subscription.freeMessagesPerThread;
  const freeSearchLimitReached = subscription.plan !== 'plus' && !thread && subscription.threadCount >= subscription.freeThreadLimit;
  const canUpgrade = subscription.plan !== 'plus' || subscription.status === 'past_due';
  const currentMessages = thread?.messages || [];
  const renderComposer = (followUp: boolean) => (
    <form onSubmit={(event) => void sendMessage(event)} className={followUp ? 'mt-3 rounded-xl border border-[#DCE8E6] bg-white p-2.5 shadow-sm' : ''}>
      <label htmlFor={followUp ? 'bakayise-follow-up' : 'bakayise-search'} className="sr-only">{followUp ? 'Ask a follow-up question' : 'What do you need help with?'}</label>
      <textarea
        id={followUp ? 'bakayise-follow-up' : 'bakayise-search'}
        ref={messageInputRef}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            void sendMessage();
          }
        }}
        rows={followUp ? 2 : 3}
        maxLength={2000}
        placeholder={followUp ? 'Ask a follow-up or refine your search…' : 'What would you like help finding?'}
        disabled={loading || billingLoading || threadLimitReached || (!thread && mode !== 'landing' && freeSearchLimitReached)}
        className={`min-h-14 w-full resize-none rounded-xl border-0 bg-transparent px-3 py-3 text-[15px] leading-6 text-[#17272E] outline-none placeholder:text-slate-400 focus:ring-0 disabled:opacity-60 ${followUp ? '' : 'sm:px-4'}`}
      />
      {attachment && <div className="mx-2 mb-2 inline-flex items-center gap-2 rounded-lg bg-[#F2F8F7] px-3 py-2 text-xs text-[#27545A]"><FileText className="h-4 w-4" /><span className="max-w-[220px] truncate">{attachment.file.name}</span><button type="button" aria-label="Remove attachment" onClick={() => setAttachment(null)} className="ml-1 rounded-full p-1 hover:bg-white"><X className="h-3.5 w-3.5" /></button></div>}
      <div className={`flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-1 pt-2.5 ${followUp ? '' : 'sm:px-2 sm:pt-3'}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          <input ref={fileInputRef} type="file" accept=".pdf,.txt,application/pdf,text/plain,image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { chooseAttachment(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
          <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-50 hover:text-[#08717C]" aria-label="Attach a CV, document, or image" title="Attach a CV, document, or image"><Paperclip className="h-4 w-4" /></button>
        </div>
        <button type="submit" disabled={loading || billingLoading || threadLimitReached || (!thread && mode !== 'landing' && freeSearchLimitReached) || (!message.trim() && !attachment)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#008B99] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#076F79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008B99] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45">
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : followUp ? <Send className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          <span>{loading ? 'Searching' : followUp ? 'Send' : 'Find help'}</span>
        </button>
      </div>
    </form>
  );

  if (mode === 'landing') return (
    <section id="top" className="relative overflow-hidden border-b border-[#DDE8E8] bg-[radial-gradient(ellipse_at_top,#EAF7F5_0%,#F8FBFA_43%,#FFFFFF_100%)]">
      <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-[#BCE5DF]/35 blur-3xl" />
      <div className="relative mx-auto max-w-[1200px] px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[#C8E4E0] bg-white/85 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#08717C] shadow-sm"><Sparkles className="h-3.5 w-3.5" /> Guided help for real life</div>
          <h1 className="font-display text-balance text-4xl font-bold leading-[1.06] tracking-tight text-[#12252C] sm:text-5xl lg:text-6xl">{identity ? `What can I help you find, ${identity.displayName.split(' ')[0]}?` : 'Find the help you need.'}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-[#4B6168] sm:text-lg">Tell Bakayise what you need today. We’ll start with relevant Bakayise services, then search the web for useful local services, jobs, opportunities, and information.</p>
        </div>
        <div className="mx-auto mt-9 max-w-4xl">
          <div className="rounded-[1.65rem] border border-[#CFE3E0] bg-white p-3 shadow-[0_18px_55px_rgba(11,93,101,0.11)] sm:p-4">{renderComposer(false)}</div>
          <div className="mt-3 flex flex-col justify-between gap-1 px-1 text-[11px] text-slate-500 sm:flex-row sm:items-center"><span>{locationStatus}. If shared, approximate location is only used with your search and is not saved.</span><span>{identity ? `Signed in as ${identity.displayName}` : accountLoading ? 'Checking Bakayise account…' : 'Sign in to save searches and continue chats'}</span></div>
          {error && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
          {notice && <div role="status" className="mt-3 rounded-xl border border-[#C7E4DF] bg-[#F0FAF8] px-4 py-3 text-sm text-[#175B62]">{notice}</div>}
          {!identity && !accountLoading && <p className="mt-3 text-center text-xs text-slate-500"><a href={`/account?returnTo=${encodeURIComponent(new URL('/', window.location.origin).toString())}`} className="font-semibold text-[#08717C] underline underline-offset-2">Sign in or create a Bakayise account</a> to save your search.</p>}
        </div>
        <div className="mx-auto mt-6 grid max-w-4xl gap-2 sm:grid-cols-3">{EXAMPLE_PROMPTS.map(({ icon: Icon, label, prompt }) => <button key={label} type="button" onClick={() => { setMessage(prompt); messageInputRef.current?.focus(); }} className="flex min-h-[52px] items-center gap-2.5 rounded-xl border border-[#E0ECEB] bg-white/75 px-3.5 py-3 text-left text-xs font-medium text-[#456067] transition hover:border-[#A8D4CF] hover:bg-white hover:text-[#12616B]"><Icon className="h-4 w-4 shrink-0 text-[#108590]" />{label}<ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0 opacity-55" /></button>)}</div>
        {identity && Boolean(dashboard?.threads.length) && <div className="mx-auto mt-5 max-w-4xl rounded-2xl border border-[#DFEAE8] bg-white/85 p-4"><div className="mb-2 flex items-center justify-between"><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Recent chats</p><a href="/chat" className="text-xs font-semibold text-[#08717C] hover:underline">View all</a></div><div className="grid gap-2 sm:grid-cols-3">{dashboard?.threads.slice(0, 3).map((item) => <button key={item.id} type="button" onClick={() => void openThread(item)} className="min-w-0 rounded-xl border border-[#E4ECEB] bg-white px-3 py-2.5 text-left transition hover:border-[#B4D6D2]"><span className="block truncate text-xs font-semibold text-[#203940]">{item.title}</span><span className="mt-1 block truncate text-[10px] text-slate-500">{item.preview || 'Open this chat'}</span></button>)}</div></div>}
        <section id="pricing" className="mx-auto mt-8 max-w-4xl rounded-2xl border border-[#DCE8E6] bg-white p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#0C7C86]">Simple pricing</p><h2 className="mt-1 font-display text-xl font-bold text-[#152B31]">Start free. Upgrade when you need more.</h2><p className="mt-1 text-xs text-slate-500">Free: 2 chats with 20 messages each · Plus: R20/month for unlimited.</p></div><a href="/account/subscription" className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#0D6671] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#084F59]">View subscription options</a></div></section>
      </div>
    </section>
  );

  if (mode === 'subscription') return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#F5F9F8] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#08717C]">Account</p><h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#142C32]">Subscription & billing</h1><p className="mt-2 text-sm text-slate-600">Manage your plan and review recent payments{identity ? `, ${identity.displayName.split(' ')[0]}` : ''}.</p></div><a href="/chat" className="rounded-xl border border-[#D4E4E2] bg-white px-4 py-2.5 text-sm font-semibold text-[#14646D] hover:bg-[#F5FBFA]">Open your chats</a></div>
        {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
        {notice && <div role="status" className="mb-4 rounded-xl border border-[#C7E4DF] bg-[#F0FAF8] px-4 py-3 text-sm text-[#175B62]">{notice}</div>}
        {accountLoading ? <div className="grid min-h-64 place-items-center rounded-2xl border border-[#DCE8E6] bg-white text-sm text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin text-[#08717C]" />Loading your plan…</span></div> : !identity ? <div className="rounded-2xl border border-[#DCE8E6] bg-white p-7 text-center"><h2 className="font-display text-xl font-bold text-[#142C32]">Sign in to manage your plan</h2><p className="mt-2 text-sm text-slate-600">Subscription details are private to your Bakayise account.</p><a href={`/account?returnTo=${encodeURIComponent(new URL('/account/subscription', window.location.origin).toString())}`} className="mt-5 inline-flex rounded-xl bg-[#0D6671] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#084F59]">Sign in to Bakayise</a></div> : dashboard === null ? <div className="grid min-h-64 place-items-center rounded-2xl border border-[#DCE8E6] bg-white text-sm text-slate-500"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin text-[#08717C]" />Loading your plan…</span></div> : <>
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <article className="rounded-2xl border border-[#D7E7E4] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Current plan</p><h2 className="mt-1 font-display text-2xl font-bold text-[#142C32]">{subscription.plan === 'plus' ? 'Bakayise Plus' : 'Free'}</h2></div><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${subscription.status === 'past_due' ? 'bg-rose-50 text-rose-700' : subscription.plan === 'plus' ? 'bg-[#E9F7F0] text-[#18704D]' : 'bg-[#F0F4F3] text-[#53676B]'}`}>{subscription.status === 'past_due' ? 'Payment needs attention' : subscription.status === 'active' ? 'Active' : 'Available'}</span></div>
              <p className="mt-3 text-sm leading-6 text-slate-600">{subscription.plan === 'plus' ? 'Unlimited search chats and follow-up messages for R20 per month.' : 'Two saved search chats per account, with up to 20 messages in each chat.'}</p>
              {subscription.card && <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-[#FBFCFC] px-4 py-3"><span className="text-xs text-slate-500">Primary card</span><span className="text-sm font-semibold text-[#263E44]">{subscription.card.brand} ···· {subscription.card.last4}</span></div>}
              {subscription.plan === 'plus' && <div className="mt-3 rounded-xl bg-[#F5F9F8] px-4 py-3 text-xs text-slate-600">{subscription.cancelAtPeriodEnd ? `Cancellation is scheduled${subscription.nextBillingAt ? ` for ${dateLabel(subscription.nextBillingAt)}` : ''}. Your Plus access remains available until then.` : subscription.nextBillingAt ? `Next renewal: ${dateLabel(subscription.nextBillingAt)}.` : 'Your subscription is active.'}</div>}
              <div className="mt-5 flex flex-wrap gap-2">{canUpgrade && <button type="button" onClick={() => navigateToAssistantRoute('/account/subscription/checkout')} className="inline-flex items-center gap-2 rounded-xl bg-[#0D6671] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#084F59]">{subscription.status === 'past_due' ? 'Resolve payment' : subscription.plan === 'plus' ? 'Update card' : 'Upgrade to Plus · R20/month'}</button>}{subscription.plan === 'plus' && !subscription.cancelAtPeriodEnd && <button type="button" onClick={() => void cancelSubscription()} disabled={billingLoading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">{billingLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Cancel at renewal</button>}</div>
            </article>
            <article className="rounded-2xl border border-[#D7E7E4] bg-white p-5 shadow-sm sm:p-6"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Usage this account</p><div className="mt-3 flex items-end gap-2"><span className="font-display text-4xl font-bold text-[#142C32]">{subscription.threadCount}</span><span className="pb-1 text-sm text-slate-500">saved search chats</span></div><p className="mt-2 text-sm leading-6 text-slate-600">{subscription.plan === 'plus' ? 'Your Plus plan includes unlimited chats and follow-up messages.' : `${freeThreadsRemaining} of ${subscription.freeThreadLimit} free chats remain. Each chat includes up to ${subscription.freeMessagesPerThread} messages.`}</p><div className="mt-5 rounded-xl border border-[#DBE9E7] bg-[#F6FAF9] p-4"><div className="flex justify-between text-xs text-slate-600"><span>Free plan</span><strong>R0</strong></div><p className="mt-1 text-[11px] text-slate-500">2 chats · 20 messages each</p><div className="mt-3 flex justify-between text-xs text-slate-600"><span>Bakayise Plus</span><strong>R20 / month</strong></div><p className="mt-1 text-[11px] text-slate-500">Unlimited chats and follow-ups · recurring Paystack card payment</p></div></article>
          </div>
          <section className="mt-4 rounded-2xl border border-[#D7E7E4] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold text-[#142C32]">Payment history</h2><p className="mt-1 text-xs text-slate-500">Recent Paystack payments on this account.</p></div><span className="rounded-full bg-[#F0F6F5] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#557176]">Private to you</span></div>
            {dashboard.payments?.length ? <div className="mt-4 divide-y divide-slate-100">{dashboard.payments.map((payment) => <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-[#233B41]">{payment.type === 'subscription-renewal' ? 'Monthly renewal' : 'Bakayise Plus subscription'}</p><p className="mt-1 text-xs text-slate-500">{dateLabel(payment.paidAt || payment.createdAt)} · {payment.status}</p></div><p className="text-sm font-semibold text-[#243E44]">R{(payment.amountMinor / 100).toFixed(2)}</p></div>)}</div> : <p className="mt-4 rounded-xl bg-[#F7FAF9] px-4 py-3 text-sm text-slate-500">No payments have been recorded for this account yet.</p>}
            <p className="mt-3 text-[11px] leading-5 text-slate-400">Paystack handles card checkout and recurring charges. Bakayise stores only a card summary and Paystack authorization details needed for billing; it does not store a full card number or CVV.</p>
          </section>
        </>}
      </div>
    </section>
  );

  if (mode === 'checkout') return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#F5F9F8] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <a href="/account/subscription" className="inline-flex items-center gap-2 text-sm font-medium text-[#17666E] hover:underline"><ChevronLeft className="h-4 w-4" />Back to subscription</a>
        <div className="mt-5 rounded-3xl border border-[#D5E5E2] bg-white p-6 shadow-[0_18px_55px_rgba(13,76,82,0.10)] sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#08717C]">Secure checkout</p><h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#142C32]">Bakayise Plus</h1><p className="mt-2 text-sm leading-6 text-slate-600">{identity ? `Welcome, ${identity.displayName}.` : 'Sign in to continue to checkout.'} Upgrade your account for unlimited guided searches and follow-up messages.</p>
          <div className="mt-6 rounded-2xl border border-[#CFE2DF] bg-[#F5FAF9] p-5"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-[#29464C]">Bakayise Plus · monthly</span><span className="font-display text-2xl font-bold text-[#142C32]">R20</span></div><p className="mt-2 text-xs text-slate-500">Recurring monthly payment. You can cancel renewal from your subscription page.</p></div>
          <ul className="mt-5 space-y-2 text-sm text-slate-600"><li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0A838B]" />Unlimited search chats</li><li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0A838B]" />Unlimited follow-up messages</li><li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0A838B]" />Secure card checkout handled by Paystack</li></ul>
          {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
          {notice && <div role="status" className="mt-5 rounded-xl border border-[#C7E4DF] bg-[#F0FAF8] px-4 py-3 text-sm text-[#175B62]">{notice}</div>}
          {!identity && !accountLoading ? <a href={`/account?returnTo=${encodeURIComponent(new URL('/account/subscription/checkout', window.location.origin).toString())}`} className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#0D6671] px-4 py-3 text-sm font-semibold text-white hover:bg-[#084F59]">Sign in to continue</a> : <button type="button" onClick={() => void beginCheckout()} disabled={billingLoading || accountLoading} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D6671] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#084F59] disabled:cursor-not-allowed disabled:opacity-60">{billingLoading ? <><LoaderCircle className="h-4 w-4 animate-spin" />Opening secure checkout…</> : subscription.plan === 'plus' ? 'Continue to update card' : 'Continue to Paystack'}</button>}
          <p className="mt-3 text-center text-[11px] leading-5 text-slate-400">You will review and confirm your payment on Paystack. Bakayise does not receive your full card number or CVV.</p>
        </div>
      </div>
    </section>
  );

  return (
    <section className="h-full min-h-0 bg-[#F5F9F8]">
      <div className="mx-auto flex h-full max-w-[1440px] min-h-0 overflow-hidden border-x border-[#E1EBE9] bg-white shadow-sm">
        <aside className={`${showHistory ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-r border-[#E1EBE9] bg-[#FAFCFB] md:flex md:w-72`}>
          <div className="flex items-center justify-between border-b border-[#E5EEEC] px-4 py-4"><a href="/" className="font-display text-lg font-bold text-[#18353B]">Bakayise</a><button type="button" onClick={() => setShowHistory(false)} className="rounded-lg px-2 py-1 text-xs font-semibold text-[#17666E] md:hidden">Back to chat</button></div>
          <div className="p-3"><button type="button" onClick={startNewSearch} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#CFE1DE] bg-white px-3 py-2.5 text-sm font-semibold text-[#17666E] shadow-sm hover:bg-[#F4FAF9]"><Plus className="h-4 w-4" />New chat</button></div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4"><p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">Your chats</p>{dashboard?.threads.map((item) => <button key={item.id} type="button" onClick={() => void openThread(item)} className={`mb-1 w-full rounded-xl px-3 py-2.5 text-left transition ${thread?.id === item.id ? 'bg-[#E9F5F3] text-[#155D65]' : 'text-slate-700 hover:bg-[#F0F6F5]'}`}><span className="block truncate text-xs font-semibold">{item.title}</span><span className="mt-1 block truncate text-[10px] text-slate-500">{item.preview || (item.updatedAt ? dateLabel(item.updatedAt) : 'Open chat')}</span></button>)}{!dashboard?.threads.length && <p className="px-2 py-3 text-xs leading-5 text-slate-500">Your saved chats will appear here.</p>}</div>
          <div className="border-t border-[#E5EEEC] p-3"><a href="/account/subscription" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold text-[#316269] hover:bg-[#F0F6F5]"><span>Subscription & billing</span><span>{subscription.plan === 'plus' ? 'Plus' : 'Free'}</span></a></div>
        </aside>
        <div className={`${showHistory ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col`}>
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#E8EFEE] px-3 sm:px-5"><button type="button" onClick={() => setShowHistory(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-50 md:hidden" aria-label="Show chat history"><ChevronLeft className="h-5 w-5" /></button><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#E8F5F3] text-[#08717C]"><MessageCircle className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#192E34]">{thread?.title || 'New chat'}</p><p className="text-[10px] text-slate-500">{identity ? `Talking with Bakayise · ${identity.displayName.split(' ')[0]}` : 'Guided help from Bakayise'}</p></div><button type="button" onClick={startNewSearch} className="hidden rounded-lg border border-[#D7E6E4] px-3 py-2 text-xs font-semibold text-[#08717C] hover:bg-[#F3FAF9] sm:block">New chat</button><a href="/account/subscription" className="hidden rounded-lg px-2 py-2 text-xs font-semibold text-[#08717C] hover:bg-[#F3FAF9] sm:block">Manage plan</a></header>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6" ref={bottomRef}><div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end gap-4">
            {!thread && !isGenerating && <div className="my-auto py-12 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#E8F5F3] text-[#08717C]"><Sparkles className="h-5 w-5" /></span><h1 className="mt-4 font-display text-2xl font-bold text-[#19363C]">{identity ? `What would you like help with, ${identity.displayName.split(' ')[0]}?` : 'What would you like help finding?'}</h1><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">Ask a question, look for a service, or search for opportunities that fit you.</p></div>}
            {loading && !thread && <div role="status" className="flex items-center gap-2 self-start text-xs text-slate-500"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />Opening your chat…</div>}
            {currentMessages.map((item) => <MessageView key={item.id} message={item} />)}
            {isGenerating && <div role="status" aria-live="polite" className="flex items-center gap-2.5 self-start rounded-xl border border-[#DDEAE8] bg-[#F8FBFA] px-3.5 py-3 text-sm text-[#31575E]"><LoaderCircle className="h-4 w-4 animate-spin text-[#0B8790]" /><span>{RESPONSE_STAGES[responseStage]}…</span></div>}
            {error && <div role="alert" className="self-start rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
            {notice && <div role="status" className="self-start rounded-xl border border-[#C7E4DF] bg-[#F0FAF8] px-4 py-3 text-sm text-[#175B62]">{notice}</div>}
            <div ref={bottomRef} aria-hidden="true" className="h-1 shrink-0" />
          </div></div>
          <div className="shrink-0 border-t border-[#E7EFEE] bg-white px-3 pb-3 pt-2 sm:px-5 sm:pb-4"><div className="mx-auto max-w-3xl">{(threadLimitReached || freeSearchLimitReached) && <div className="mb-2 flex flex-col gap-2 rounded-xl border border-[#D6E8E6] bg-[#F7FBFA] p-3 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-5 text-slate-600">{threadLimitReached ? 'This chat has used its 20 free messages.' : 'The free plan includes two saved chats.'} Plus gives unlimited use.</p><a href="/account/subscription" className="shrink-0 rounded-lg bg-[#0D6671] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#084F59]">View plans</a></div>}{!identity && !accountLoading && <p className="mb-2 text-center text-xs text-slate-500"><a href={`/account?returnTo=${encodeURIComponent(new URL('/chat', window.location.origin).toString())}`} className="font-semibold text-[#08717C] underline underline-offset-2">Sign in</a> to save searches and continue chatting.</p>}{renderComposer(true)}<p className="mt-1.5 text-center text-[10px] text-slate-400">AI can make mistakes. Check listings and details with their original source.</p></div></div>
        </div>
      </div>
    </section>
  );
};
