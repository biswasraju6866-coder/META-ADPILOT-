import { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  MessageSquare,
  Power,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { GuideLanguage } from '../../types/campaign';
import { tr } from '../../data/presets';
import type { WaAutoReplyRule, WaKnowledgeItem } from '../../types/whatsappSuite';

export interface WaChatMessageItem {
  id: string;
  fromMe: boolean;
  sender: string;
  text: string;
  time: string;
  ts: number;
  source?: string;
}

export interface WaPendingDraftItem {
  id: string;
  jid: string;
  phone: string;
  name: string;
  customerMessage: string;
  draftReply: string;
  source: string;
  createdAt: string;
}

export interface LiveWaSessionState {
  accountId?: string;
  status: 'disconnected' | 'qr_pending' | 'connecting' | 'connected';
  qrDataUrl?: string;
  pairingCode?: string;
  connectedPhone?: string;
  connectedName?: string;
  hasSavedSession?: boolean;
  note: string;
  autoReplyEnabled: boolean;
  aiAutoReplyEnabled: boolean;
  replyMode?: 'auto' | 'draft';
  smartFollowUpEnabled?: boolean;
  followUpDelayMin?: number;
  maxFollowUpNudges?: number;
  replyLanguage?: 'auto' | 'bn' | 'en' | 'hi';
  autoRepliedCount?: number;
  followUpsSentCount?: number;
  pendingDrafts?: WaPendingDraftItem[];
  recentLogs: Array<{
    id: string;
    time: string;
    direction: 'in' | 'out' | 'sys';
    peer: string;
    text: string;
    source?: string;
  }>;
  recentChats: Array<{
    jid: string;
    phone: string;
    name: string;
    lastText: string;
    lastTime: string;
    lastTs?: number;
    fromMe: boolean;
    isGroup?: boolean;
    unread?: number;
    intentTag?: string;
    messages?: WaChatMessageItem[];
  }>;
}

interface WhatsAppQrConnectPanelProps {
  accountId: string;
  guideLanguage: GuideLanguage;
  businessName: string;
  aiBrainPrompt: string;
  rules: WaAutoReplyRule[];
  kbItems: WaKnowledgeItem[];
  onSessionChange?: (session: LiveWaSessionState) => void;
}

export function WhatsAppQrConnectPanel({
  accountId,
  guideLanguage,
  businessName,
  aiBrainPrompt,
  rules,
  kbItems,
  onSessionChange,
}: WhatsAppQrConnectPanelProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [session, setSession] = useState<LiveWaSessionState>({
    accountId,
    status: 'disconnected',
    note: 'Click "Generate Live QR Code" and scan from WhatsApp → Linked Devices.',
    autoReplyEnabled: true,
    aiAutoReplyEnabled: true,
    recentLogs: [],
    recentChats: [],
  });
  const [linkMethod, setLinkMethod] = useState<'qr' | 'code'>('qr');
  const [phoneInput, setPhoneInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const applySession = (next: LiveWaSessionState) => {
    setSession(next);
    onSessionChange?.(next);
  };

  const fetchStatus = async () => {
    try {
      const res = await fetch(`/api/whatsapp-suite/session/status?accountId=${encodeURIComponent(accountId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { session?: LiveWaSessionState };
      if (data.session) applySession(data.session);
    } catch {
      // ignore transient polling error
    }
  };

  // Reset confirm modal when switching company account
  useEffect(() => {
    setConfirmUnlink(false);
    setError(null);
    void fetchStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  // Poll status every 1.8s while connecting/QR pending, every 5s when idle/connected
  useEffect(() => {
    const intervalMs =
      session.status === 'qr_pending' || session.status === 'connecting' ? 1800 : 5000;
    const timer = window.setInterval(() => {
      void fetchStatus();
    }, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, session.status]);

  // Sync latest rules, knowledge base, & AI brain prompt to this company's live backend engine
  useEffect(() => {
    void fetch('/api/whatsapp-suite/session/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        accountId,
        rules,
        knowledgeBase: kbItems,
        businessName,
        aiBrainPrompt,
        guideLanguage,
      }),
    }).catch(() => {});
  }, [accountId, rules, kbItems, businessName, aiBrainPrompt, guideLanguage]);

  const handleConnectQr = async (forceReset = false) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp-suite/session/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, forceReset }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState; error?: string };
      if (!res.ok || !data.session) throw new Error(data.error || 'Could not start WhatsApp QR session.');
      applySession(data.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate QR code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp-suite/session/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, phone: phoneInput }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState; error?: string };
      if (!res.ok || !data.session) throw new Error(data.error || 'Could not get pairing code.');
      applySession(data.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pairing code request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async (wipeAuth: boolean) => {
    setBusy(true);
    setError(null);
    setConfirmUnlink(false);
    try {
      const res = await fetch('/api/whatsapp-suite/session/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, wipeAuth }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState };
      if (data.session) applySession(data.session);
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  };

  const toggleAutomationFlag = async (field: 'autoReplyEnabled' | 'aiAutoReplyEnabled') => {
    const nextVal = !session[field];
    const res = await fetch('/api/whatsapp-suite/session/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountId, [field]: nextVal }),
    });
    const data = (await res.json()) as { session?: LiveWaSessionState };
    if (data.session) applySession(data.session);
  };

  const isConnected = session.status === 'connected';
  const isPending = session.status === 'qr_pending' || session.status === 'connecting';

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Live QR Code / Pairing Code Scanner */}
      <div className="wa-glass-card space-y-4 rounded-2xl p-5 lg:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
              <QrCode className="h-5 w-5 text-emerald-300" />
              <span className="wa-text-gradient">
                {businessName} — {L('লাইভ WhatsApp QR', 'लाइव WhatsApp QR', 'Live WhatsApp QR')}
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-emerald-100/80">
              {L(
                'একবার স্ক্যান করুন — সেশন অটো-ব্যাকআপ ও কখনো লগ আউট হবে না।',
                'एक बार स्कैन करें — सेशन ऑटो-बैकअप रहेगा और लॉग आउट नहीं होगा।',
                'Scan once per company. Credentials auto-backup & never silently log out.'
              )}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
              isConnected
                ? 'wa-wave-btn'
                : isPending
                  ? 'wa-wave-pill'
                  : 'bg-white/10 text-emerald-100/80'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? 'bg-[#022c22]' : isPending ? 'animate-pulse bg-emerald-200' : 'bg-emerald-200/50'
              }`}
            />
            {isConnected ? 'Connected' : session.status === 'qr_pending' ? 'QR Ready' : session.status === 'connecting' ? 'Auto-Restoring...' : 'Disconnected'}
          </span>
        </div>

        {/* Switch between QR Code and 8-digit Pairing Code */}
        {!isConnected && (
          <div className="flex gap-1.5 rounded-xl bg-black/25 p-1">
            <button
              type="button"
              onClick={() => setLinkMethod('qr')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                linkMethod === 'qr' ? 'wa-wave-btn' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" /> Scan QR Code
            </button>
            <button
              type="button"
              onClick={() => setLinkMethod('code')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                linkMethod === 'code' ? 'wa-wave-btn' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Link with Phone Code
            </button>
          </div>
        )}

        {error && (
          <div className="wa-glass-inset rounded-xl border-emerald-300/40 px-3 py-2 text-xs text-emerald-50">
            {error}
          </div>
        )}

        {/* QR / Connected / Pairing Display Box */}
        <div className="wa-glass-inset flex min-h-[285px] flex-col items-center justify-center rounded-2xl p-5 text-center">
          {isConnected ? (
            <div className="space-y-3">
              <div className="wa-icon-badge mx-auto flex h-16 w-16 items-center justify-center rounded-full">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <div className="text-lg font-extrabold text-white">{session.connectedName || businessName}</div>
              <div className="font-mono text-sm font-bold text-emerald-300">{session.connectedPhone}</div>
              <p className="max-w-sm text-xs text-emerald-50">{session.note}</p>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDisconnect(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/30 bg-white/10 px-3.5 py-2 text-xs font-bold text-emerald-50 hover:bg-white/20"
                >
                  <Lock className="h-3.5 w-3.5 text-emerald-300" />
                  Pause (Keep Login)
                </button>
                {!confirmUnlink ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmUnlink(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/20 bg-black/25 px-3.5 py-2 text-xs font-semibold text-emerald-100/80 hover:bg-black/40 hover:text-white"
                  >
                    <Power className="h-3.5 w-3.5" /> Unlink Device
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-xl border border-emerald-300/50 bg-black/45 px-2.5 py-1.5">
                    <span className="text-[11px] font-bold text-emerald-100">Sure logout?</span>
                    <button
                      type="button"
                      onClick={() => void handleDisconnect(true)}
                      className="rounded-lg bg-emerald-400 px-2 py-1 text-[10.5px] font-extrabold text-[#022c22]"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmUnlink(false)}
                      className="rounded-lg bg-white/10 px-2 py-1 text-[10.5px] text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : linkMethod === 'qr' ? (
            session.qrDataUrl ? (
              <div className="space-y-3">
                <div className="wa-qr-pedestal mx-auto w-fit rounded-2xl p-3">
                  <img src={session.qrDataUrl} alt="WhatsApp QR Code" className="h-56 w-56 rounded-xl" />
                </div>
                <p className="max-w-sm text-xs text-emerald-50">{session.note}</p>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConnectQr(!session.hasSavedSession)}
                    className="wa-wave-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    {session.hasSavedSession ? 'Reconnect' : 'Refresh QR'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void fetchStatus()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/30 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/20"
                  >
                    Check Scan
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="wa-icon-badge mx-auto flex h-16 w-16 items-center justify-center rounded-2xl">
                  <Smartphone className="h-8 w-8" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {session.hasSavedSession
                      ? `${businessName} session is safely saved!`
                      : `Link WhatsApp for ${businessName}`}
                  </div>
                  <p className="mt-1 max-w-xs text-xs text-emerald-100/80">{session.note}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConnectQr(false)}
                  className="wa-wave-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                  {busy
                    ? 'Connecting...'
                    : session.hasSavedSession
                      ? 'Reconnect Saved Session'
                      : 'Generate Live QR Code'}
                </button>
              </div>
            )
          ) : (
            <form onSubmit={(e) => void handleRequestPairingCode(e)} className="w-full max-w-sm space-y-3">
              <div className="text-sm font-bold text-white">Link {businessName} with 8-Digit Code</div>
              <input
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="919876543210 (with country code)"
                className="w-full rounded-xl border border-emerald-200/35 bg-black/25 px-3.5 py-2.5 text-center font-mono text-sm text-white focus:border-emerald-300 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="wa-wave-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                Get Pairing Code
              </button>
              {session.pairingCode && (
                <div className="wa-glass-inset rounded-xl border-emerald-300/60 p-3">
                  <div className="text-[11px] font-semibold text-emerald-50">Enter this code in WhatsApp on your phone:</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-widest text-emerald-300">
                    {session.pairingCode}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Anti-Logout Protection Strip */}
        <div className="wa-glass-inset flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-[11px] text-emerald-50">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <div>
            <strong className="text-white">Anti-Logout Shield Active:</strong>{' '}
            Session credentials auto-backup to disk (`creds.backup.json`), auto-restore on restart/update, and auto-reconnect with keep-alive pings. Never logs out unless you confirm unlink manually or unlink from your phone.
          </div>
        </div>
      </div>

      {/* Right: Live AI Automation Switches + Live Incoming/Outgoing Log */}
      <div className="space-y-4 lg:col-span-6">
        <div className="wa-glass-card space-y-3 rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Bot className="h-4 w-4 text-emerald-300" />
            <span className="wa-text-gradient">{businessName} — 24/7 Live AI Brain</span>
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void toggleAutomationFlag('autoReplyEnabled')}
              className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                session.autoReplyEnabled
                  ? 'border-emerald-300/65 bg-emerald-500/20 shadow-[0_0_20px_-6px_rgba(52,211,153,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]'
                  : 'border-emerald-200/20 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-white">Auto-Reply Engine</div>
                <div className="text-[10.5px] text-emerald-100/85">Keyword Rules ({rules.length})</div>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${session.autoReplyEnabled ? 'wa-wave-btn' : 'bg-white/10 text-emerald-100/70'}`}>
                {session.autoReplyEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void toggleAutomationFlag('aiAutoReplyEnabled')}
              className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                session.aiAutoReplyEnabled
                  ? 'border-emerald-300/65 bg-emerald-500/20 shadow-[0_0_20px_-6px_rgba(52,211,153,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]'
                  : 'border-emerald-200/20 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-white">AI Brain Fallback</div>
                <div className="text-[10.5px] text-emerald-100/85">Knowledge Base ({kbItems.length})</div>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${session.aiAutoReplyEnabled ? 'wa-wave-btn' : 'bg-white/10 text-emerald-100/70'}`}>
                {session.aiAutoReplyEnabled ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>
          <div className="wa-glass-inset flex items-start gap-2 rounded-xl px-3 py-2 text-[11px] text-emerald-100/85">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span>
              Each company has its own isolated QR session, AI Brain Prompt, Keyword Rules &amp; Knowledge Base! Incoming messages match Keyword Rules first, then fall back to <strong>{businessName}</strong>&apos;s AI Brain.
            </span>
          </div>
        </div>

        {/* Live Automation Activity Feed */}
        <div className="wa-glass-card rounded-2xl p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="flex items-center gap-1.5 text-xs font-bold text-emerald-50">
              <MessageSquare className="h-3.5 w-3.5 text-emerald-300" />
              Live Automation Activity ({session.recentLogs.length})
            </h4>
            <button type="button" onClick={() => void fetchStatus()} className="text-[10.5px] font-semibold text-emerald-300 hover:underline">
              Refresh
            </button>
          </div>
          {session.recentLogs.length === 0 ? (
            <div className="wa-glass-inset rounded-xl border-dashed p-6 text-center text-xs text-emerald-100/75">
              No live activity yet for <strong>{businessName}</strong>. Generate &amp; scan the QR code to start watching chats and auto-replying with AI!
            </div>
          ) : (
            <div className="max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
              {session.recentLogs.map((log) => (
                <div
                  key={log.id}
                  className={`rounded-xl border px-3 py-2 text-[11px] ${
                    log.direction === 'out'
                      ? 'border-emerald-300/40 bg-emerald-500/20 text-white'
                      : log.direction === 'in'
                        ? 'border-emerald-200/22 bg-black/25 text-white'
                        : 'border-emerald-200/18 bg-white/8 text-emerald-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-emerald-100/75">
                    <span className="font-bold text-emerald-300">
                      {log.direction === 'in' ? '← IN' : log.direction === 'out' ? '→ AI OUT' : '• SYSTEM'} · {log.peer}
                      {log.source ? ` (${log.source})` : ''}
                    </span>
                    <span>{log.time}</span>
                  </div>
                  <div className="mt-0.5">{log.text}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
