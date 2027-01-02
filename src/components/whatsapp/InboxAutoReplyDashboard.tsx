import { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Globe,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../../types/campaign';
import { buildWaMeUrl, type WaAutoReplyRule, type WaKnowledgeItem } from '../../types/whatsappSuite';
import type { WaAccountProfile } from '../../data/biswazModularBrain';
import type { LiveWaSessionState } from './WhatsAppQrConnectPanel';

interface InboxAutoReplyDashboardProps {
  accounts: WaAccountProfile[];
  activeAccount: WaAccountProfile;
  onSelectAccount: (id: string) => void;
  session: LiveWaSessionState | null;
  connectedCount: number;
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
  rules: WaAutoReplyRule[];
  kbItems: WaKnowledgeItem[];
  aiBrainPrompt: string;
  onSessionUpdate: (next: LiveWaSessionState) => void;
}

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0] || 'C').slice(0, 2).toUpperCase();
}

export function InboxAutoReplyDashboard({
  accounts,
  activeAccount,
  onSelectAccount,
  session,
  connectedCount,
  business,
  guideLanguage,
  rules,
  kbItems,
  aiBrainPrompt,
  onSessionUpdate,
}: InboxAutoReplyDashboardProps) {
  const [subView, setSubView] = useState<'chats' | 'logs'>('chats');
  const [showGroups, setShowGroups] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedJid, setSelectedJid] = useState<string | null>(null);
  const [chatLang, setChatLang] = useState<'auto' | 'bn' | 'en' | 'hi'>(session?.replyLanguage || 'auto');

  const [composerText, setComposerText] = useState('');
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Test incoming modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testIncoming, setTestIncoming] = useState('নমস্কার, আমার নতুন ফ্ল্যাটের জন্য modular kitchen বানাতে চাই। দাম কত আর EMI হবে?');
  const [testReply, setTestReply] = useState<{ reply: string; source: string } | null>(null);
  const [testingAi, setTestingAi] = useState(false);

  // Draft editing state
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [busyDraftId, setBusyDraftId] = useState<string | null>(null);

  const chats = session?.recentChats || [];
  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      if (!showGroups && c.isGroup) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastText.toLowerCase().includes(q)
      );
    });
  }, [chats, showGroups, searchQuery]);

  const activeChat = useMemo(() => {
    if (!selectedJid) return filteredChats[0] || null;
    return filteredChats.find((c) => c.jid === selectedJid) || filteredChats[0] || null;
  }, [filteredChats, selectedJid]);

  useEffect(() => {
    if (session?.replyLanguage) setChatLang(session.replyLanguage);
  }, [session?.replyLanguage]);

  const showNotice = (msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote((prev) => (prev === msg ? null : prev)), 3200);
  };

  const updateWatcherConfig = async (patch: Record<string, unknown>) => {
    try {
      const res = await fetch('/api/whatsapp-suite/session/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: activeAccount.id,
          ...patch,
        }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState };
      if (data.session) onSessionUpdate(data.session);
    } catch {
      showNotice('Could not update watcher settings right now.');
    }
  };

  const refreshStatus = async () => {
    try {
      const res = await fetch(`/api/whatsapp-suite/session/status?accountId=${encodeURIComponent(activeAccount.id)}`);
      const data = (await res.json()) as { session?: LiveWaSessionState };
      if (data.session) onSessionUpdate(data.session);
    } catch {
      // ignore
    }
  };

  const handleGenerateDraftForActiveChat = async () => {
    if (!activeChat) return;
    const latestInbound =
      [...(activeChat.messages || [])].reverse().find((m) => !m.fromMe)?.text || activeChat.lastText;
    if (!latestInbound) return;

    setGeneratingDraft(true);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMessage: latestInbound,
          knowledgeBase: kbItems,
          aiBrainPrompt,
          business,
          guideLanguage: chatLang === 'auto' ? guideLanguage : chatLang,
        }),
      });
      const data = (await res.json()) as { result?: { reply: string }; error?: string };
      if (!res.ok || !data.result?.reply) throw new Error(data.error || 'Could not draft reply.');
      setComposerText(data.result.reply);
      showNotice(`AI drafted a reply for ${activeChat.name}!`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Draft failed.');
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleSendChatReply = async () => {
    if (!activeChat || !composerText.trim()) return;
    setSendingMsg(true);
    try {
      if (session?.status === 'connected') {
        const res = await fetch('/api/whatsapp-suite/session/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: activeAccount.id,
            phone: activeChat.phone,
            message: composerText.trim(),
          }),
        });
        const data = (await res.json()) as {
          status?: string | LiveWaSessionState;
          session?: LiveWaSessionState;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Send failed.');
        if (data.session) onSessionUpdate(data.session);
        else if (data.status && typeof data.status === 'object') onSessionUpdate(data.status);
        setComposerText('');
        showNotice(`Sent reply to ${activeChat.name}!`);
      } else {
        window.open(buildWaMeUrl(activeChat.phone, composerText.trim()), '_blank', 'noopener,noreferrer');
        showNotice('Opened WhatsApp link (scan QR to send silently from here).');
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Send failed.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleApproveDraft = async (draftId: string) => {
    setBusyDraftId(draftId);
    try {
      const res = await fetch('/api/whatsapp-suite/session/drafts/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: activeAccount.id,
          draftId,
          text: draftEdits[draftId],
        }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState; error?: string };
      if (!res.ok || !data.session) throw new Error(data.error || 'Could not send draft.');
      onSessionUpdate(data.session);
      showNotice('Approved & sent via WhatsApp!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Approve failed.');
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleDismissDraft = async (draftId: string) => {
    setBusyDraftId(draftId);
    try {
      const res = await fetch('/api/whatsapp-suite/session/drafts/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: activeAccount.id, draftId }),
      });
      const data = (await res.json()) as { session?: LiveWaSessionState };
      if (data.session) onSessionUpdate(data.session);
    } finally {
      setBusyDraftId(null);
    }
  };

  const handleRunTestIncoming = async () => {
    const msg = testIncoming.trim();
    if (!msg) return;
    const lowered = msg.toLowerCase();
    const matched = rules.find((r) => {
      if (!r.enabled || !r.keyword.trim()) return false;
      const kw = r.keyword.trim().toLowerCase();
      return r.matchType === 'exact' ? lowered === kw : lowered.includes(kw);
    });
    if (matched) {
      setTestReply({ reply: matched.reply, source: `Keyword Rule: "${matched.keyword}"` });
      return;
    }
    setTestingAi(true);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMessage: msg,
          knowledgeBase: kbItems,
          aiBrainPrompt,
          business,
          guideLanguage: chatLang === 'auto' ? guideLanguage : chatLang,
        }),
      });
      const data = (await res.json()) as { result?: { reply: string; intent?: string }; error?: string };
      if (!res.ok || !data.result) throw new Error(data.error || 'Could not test AI reply.');
      setTestReply({
        reply: data.result.reply,
        source: `${activeAccount.name} AI Brain (${data.result.intent || 'Reply'})`,
      });
    } catch (err) {
      setTestReply({ reply: err instanceof Error ? err.message : 'Test error', source: 'Error' });
    } finally {
      setTestingAi(false);
    }
  };

  const watcherActive = session?.autoReplyEnabled ?? true;
  const replyMode = session?.replyMode ?? 'draft';
  const smartFollowUp = session?.smartFollowUpEnabled ?? true;
  const pendingDrafts = session?.pendingDrafts || [];
  const logs = session?.recentLogs || [];
  const autoRepliedCount = session?.autoRepliedCount || 0;
  const followUpsSentCount = session?.followUpsSentCount || 0;
  const unreadCount = chats.filter((c) => !c.isGroup && (c.unread || 0) > 0).length;

  return (
    <div className="space-y-4">
      {/* ==================== TOP WATCHER CARD (Matches Screenshot 2!) ==================== */}
      <div className="wa-glass-card space-y-3.5 rounded-2xl p-5">
        <div>
          <h3 className="wa-text-gradient text-lg font-extrabold tracking-tight">
            AI Auto-Reply Watcher (Live Inbox Assistant)
          </h3>
          <p className="mt-0.5 text-xs text-emerald-100/80">
            {connectedCount} WhatsApp account(s) live · Each linked number automatically replies from its own Brain in Bengali, English &amp; Hindi
          </p>
        </div>

        {/* Row 1: Watcher toggle + Draft / Auto-Reply mode */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void updateWatcherConfig({ autoReplyEnabled: !watcherActive })}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
              watcherActive
                ? 'border-emerald-300/70 bg-emerald-500/25 text-white shadow-[0_0_18px_-4px_rgba(37,211,102,0.5)]'
                : 'border-emerald-200/20 bg-black/25 text-emerald-100/75'
            }`}
          >
            <Bot className="h-3.5 w-3.5 text-emerald-300" />
            <span>Watcher: {watcherActive ? 'Active' : 'Paused'}</span>
          </button>

          <div className="inline-flex rounded-xl border border-emerald-200/25 bg-black/30 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => void updateWatcherConfig({ replyMode: 'draft' })}
              className={`rounded-lg px-3.5 py-1.5 transition-all ${
                replyMode === 'draft' ? 'wa-wave-btn' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              Draft Approval Mode
            </button>
            <button
              type="button"
              onClick={() => void updateWatcherConfig({ replyMode: 'auto' })}
              className={`rounded-lg px-3.5 py-1.5 transition-all ${
                replyMode === 'auto' ? 'wa-wave-btn' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              Auto-Reply Mode
            </button>
          </div>
        </div>

        {/* Row 2: Account & Brain selector + stats + action buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-emerald-100/85">
            <span className="whitespace-nowrap font-semibold">WhatsApp Account &amp; Brain</span>
            <select
              value={activeAccount.id}
              onChange={(e) => onSelectAccount(e.target.value)}
              className="rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-1.5 text-xs font-bold text-white focus:border-emerald-300 focus:outline-none"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} {acc.phone ? `(${acc.phone})` : ''}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 tabular-nums">
            <span>Auto-replied: <strong className="text-white">{autoRepliedCount}</strong></span>
            <span aria-hidden="true" className="text-emerald-200/40">·</span>
            <span>Follow-ups sent: <strong className="text-white">{followUpsSentCount}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingDraft || !activeChat}
            onClick={() => {
              setSubView('chats');
              void handleGenerateDraftForActiveChat();
            }}
            className="wa-wave-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold disabled:opacity-60"
          >
            <Zap className="h-3.5 w-3.5" />
            Draft All Unread ({unreadCount || pendingDrafts.length})
          </button>
          <button
            type="button"
            onClick={() => setShowTestModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/28 bg-white/10 px-3.5 py-2 text-xs font-bold text-emerald-50 hover:bg-white/20"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-emerald-300" />
            Test Incoming Message
          </button>
        </div>

        {/* Row 3: Smart Follow-Up + Delay + Max Nudges + Language */}
        <div className="flex flex-wrap items-center gap-3 border-t border-emerald-200/18 pt-3 text-xs">
          <button
            type="button"
            onClick={() => void updateWatcherConfig({ smartFollowUpEnabled: !smartFollowUp })}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition-all ${
              smartFollowUp
                ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                : 'border-emerald-200/20 bg-black/25 text-emerald-100/70'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-emerald-300" />
            Smart Follow-Up: {smartFollowUp ? 'Active' : 'Off'}
          </button>

          <label className="flex items-center gap-1.5 text-emerald-100/80">
            <span>Wait if silent</span>
            <select
              value={session?.followUpDelayMin ?? 15}
              onChange={(e) => void updateWatcherConfig({ followUpDelayMin: Number(e.target.value) })}
              className="rounded-lg border border-emerald-200/25 bg-black/30 px-2.5 py-1 text-xs text-white"
            >
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={60}>1 hour</option>
              <option value={180}>3 hours</option>
              <option value={1440}>24 hours</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-emerald-100/80">
            <span>Max nudges</span>
            <select
              value={session?.maxFollowUpNudges ?? 1}
              onChange={(e) => void updateWatcherConfig({ maxFollowUpNudges: Number(e.target.value) })}
              className="rounded-lg border border-emerald-200/25 bg-black/30 px-2.5 py-1 text-xs text-white"
            >
              <option value={1}>1 follow-up</option>
              <option value={2}>2 follow-ups</option>
              <option value={3}>3 follow-ups</option>
            </select>
          </label>

          <label className="ml-auto flex items-center gap-1.5 text-emerald-100/80">
            <Globe className="h-3.5 w-3.5 text-emerald-300" />
            <span>Auto-Reply Language</span>
            <select
              value={chatLang}
              onChange={(e) => {
                const v = e.target.value as 'auto' | 'bn' | 'en' | 'hi';
                setChatLang(v);
                void updateWatcherConfig({ replyLanguage: v });
              }}
              className="rounded-lg border border-emerald-200/25 bg-black/30 px-2.5 py-1 text-xs font-semibold text-white"
            >
              <option value="auto">Auto (BN / EN / HI)</option>
              <option value="bn">Bengali</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </label>
        </div>
      </div>

      {/* Sub-View Toggle Bar (Real WhatsApp Chats | Auto-Reply Log & Test Leads) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="wa-glass-card inline-flex rounded-2xl p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubView('chats')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition-all ${
              subView === 'chats' ? 'wa-wave-btn' : 'text-emerald-100/85 hover:text-white'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Real WhatsApp Chats ({chats.filter((c) => !c.isGroup).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('logs')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition-all ${
              subView === 'logs' ? 'wa-wave-btn' : 'text-emerald-100/85 hover:text-white'
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Auto-Reply Log &amp; Drafts ({logs.length + pendingDrafts.length})</span>
          </button>
        </div>

        <span className="text-[11.5px] text-emerald-100/80">
          Showing synced WhatsApp chats for <strong className="text-white">{activeAccount.name}</strong>
        </span>
      </div>

      {/* Connection Notice Strip */}
      <div className="wa-glass-inset flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-xs text-emerald-50">
        <span>
          <strong className="text-emerald-300">
            {session?.status === 'connected'
              ? `${activeAccount.name} Connected (${session.connectedPhone || 'Live'})`
              : `${activeAccount.name} not linked yet`}
          </strong>{' '}
          ·{' '}
          {replyMode === 'draft'
            ? 'Auto-Reply is in Draft Approval Mode — AI writes drafts for you to approve before sending.'
            : 'Auto-Reply Mode is LIVE — every new incoming DM is answered automatically from its Brain.'}
        </span>
        {statusNote && <span className="rounded-lg bg-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold text-white">{statusNote}</span>}
      </div>

      {/* ==================== SPLIT LIVE WHATSAPP INBOX (Matches Screenshot 1!) ==================== */}
      {subView === 'chats' ? (
        <div className="grid min-h-[540px] grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Real WhatsApp Chats List */}
          <div className="wa-glass-card flex flex-col overflow-hidden rounded-2xl p-4 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-white">Real WhatsApp Chats</h4>
                <p className="text-[11px] text-emerald-200/80">
                  {filteredChats.length} synced {showGroups ? 'chat(s)' : 'DM chat(s)'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGroups((p) => !p)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                    showGroups
                      ? 'border-emerald-300/70 bg-emerald-500/25 text-white'
                      : 'border-emerald-200/25 bg-white/8 text-emerald-100/85 hover:bg-white/15'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" /> Groups
                </button>
                <button
                  type="button"
                  title="Refresh chats"
                  onClick={() => void refreshStatus()}
                  className="rounded-xl border border-emerald-200/25 bg-white/8 p-1.5 text-emerald-100 hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-emerald-200/70" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, phone, or message..."
                className="w-full rounded-xl border border-emerald-200/25 bg-black/25 py-2 pl-9 pr-3 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>

            <div className="max-h-[430px] flex-1 space-y-2 overflow-y-auto pr-1">
              {filteredChats.length === 0 ? (
                <div className="wa-glass-inset flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-dashed p-5 text-center">
                  <MessageSquare className="h-7 w-7 text-emerald-300" />
                  <div className="mt-2 text-xs font-bold text-white">No synced chats yet</div>
                  <p className="mt-1 max-w-xs text-[11px] text-emerald-100/75">
                    Link <strong>{activeAccount.name}</strong> in the <strong>QR &amp; Live AI</strong> tab. Every incoming &amp; outgoing WhatsApp chat will appear right here automatically!
                  </p>
                </div>
              ) : (
                filteredChats.map((chat) => {
                  const isSelected = activeChat?.jid === chat.jid;
                  return (
                    <button
                      key={chat.jid}
                      type="button"
                      onClick={() => setSelectedJid(chat.jid)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-all ${
                        isSelected
                          ? 'border-emerald-300/75 bg-emerald-500/25 shadow-[0_0_20px_-6px_rgba(37,211,102,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]'
                          : 'border-emerald-200/18 bg-black/20 hover:border-emerald-200/40 hover:bg-white/10'
                      }`}
                    >
                      <div className="wa-icon-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
                        {getInitials(chat.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-extrabold text-white">{chat.name}</span>
                          <span className="shrink-0 text-[10px] text-emerald-100/75 tabular-nums">{chat.lastTime}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10.5px] text-emerald-200/80">
                          <span className="truncate font-mono">{chat.phone}</span>
                          {chat.intentTag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="shrink-0 font-bold text-emerald-300">{chat.intentTag}</span>
                            </>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-emerald-50/85">
                          {chat.fromMe ? 'You: ' : ''}{chat.lastText}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Live Conversation Thread & AI Draft Reply */}
          <div className="wa-glass-card flex flex-col overflow-hidden rounded-2xl p-4 lg:col-span-7">
            {activeChat ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/20 pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="wa-icon-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold">
                      {getInitials(activeChat.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-white">{activeChat.name}</span>
                        {activeChat.intentTag && (
                          <span className="text-[11px] font-bold text-emerald-300">· {activeChat.intentTag}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-emerald-200/80">
                        {activeChat.phone} · {(activeChat.messages || []).length || 1} message(s) synced
                      </div>
                    </div>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] text-emerald-100/80">
                    <span>AI Language</span>
                    <select
                      value={chatLang}
                      onChange={(e) => setChatLang(e.target.value as 'auto' | 'bn' | 'en' | 'hi')}
                      className="rounded-lg border border-emerald-200/28 bg-black/30 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      <option value="auto">Auto (BN / EN / HI)</option>
                      <option value="bn">Bengali</option>
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                    </select>
                  </label>
                </div>

                {/* Chat Messages Stream */}
                <div className="wa-glass-inset my-3 max-h-[340px] flex-1 space-y-2.5 overflow-y-auto rounded-2xl p-4">
                  {(activeChat.messages && activeChat.messages.length > 0
                    ? activeChat.messages
                    : [
                        {
                          id: 'fallback_last',
                          fromMe: activeChat.fromMe,
                          sender: activeChat.name,
                          text: activeChat.lastText,
                          time: activeChat.lastTime,
                          ts: activeChat.lastTs || Date.now(),
                        },
                      ]
                  ).map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.fromMe
                          ? 'ml-auto rounded-tr-none border border-emerald-300/35 bg-gradient-to-br from-emerald-600/85 to-emerald-500/65 text-white shadow-md'
                          : 'rounded-tl-none border border-emerald-200/22 bg-black/30 text-emerald-50'
                      }`}
                    >
                      <div className="mb-0.5 flex items-center justify-between gap-3 text-[10px] text-emerald-100/75">
                        <span className="font-semibold">{m.fromMe ? activeAccount.name : activeChat.name}</span>
                        <span>{m.time}</span>
                      </div>
                      <div className="whitespace-pre-wrap">{m.text}</div>
                      {m.source && (
                        <div className="mt-1 text-[9.5px] font-semibold text-emerald-200">{m.source}</div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Reply Composer + AI Draft Button */}
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder={`Write a reply or click "Draft with AI Brain" for ${activeChat.name}...`}
                    className="w-full rounded-xl border border-emerald-200/25 bg-black/28 px-3.5 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={generatingDraft}
                      onClick={() => void handleGenerateDraftForActiveChat()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-white/10 px-3.5 py-2 text-xs font-bold text-emerald-50 hover:bg-white/20 disabled:opacity-60"
                    >
                      {generatingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-emerald-300" />}
                      Draft with AI Brain
                    </button>
                    <button
                      type="button"
                      disabled={sendingMsg || !composerText.trim()}
                      onClick={() => void handleSendChatReply()}
                      className="wa-wave-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-60"
                    >
                      {sendingMsg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {session?.status === 'connected' ? 'Approve & Send Live' : 'Send via wa.me'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <Bot className="h-10 w-10 text-emerald-300" />
                <div className="mt-3 text-sm font-extrabold text-white">Select a chat to view &amp; reply with AI</div>
                <p className="mt-1 max-w-sm text-xs text-emerald-100/75">
                  Once your WhatsApp is linked, all incoming messages and full replies appear here in real time. Use Draft Approval Mode to review replies before sending, or Auto-Reply Mode for 24/7 hands-free replies!
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ==================== AUTO-REPLY LOG & PENDING DRAFTS VIEW ==================== */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="wa-glass-card space-y-3 rounded-2xl p-4 lg:col-span-6">
            <h4 className="wa-text-gradient text-sm font-extrabold">
              Pending AI Drafts for Approval ({pendingDrafts.length})
            </h4>
            {pendingDrafts.length === 0 ? (
              <div className="wa-glass-inset rounded-xl border-dashed p-6 text-center text-xs text-emerald-100/75">
                No pending drafts. When customers message you in Draft Approval Mode, AI drafts will appear here ready for 1-click Approve &amp; Send!
              </div>
            ) : (
              <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                {pendingDrafts.map((d) => (
                  <div key={d.id} className="wa-glass-inset space-y-2 rounded-xl p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">{d.name} · <span className="font-mono text-emerald-200">{d.phone}</span></span>
                      <span className="text-[10px] text-emerald-100/70">{d.createdAt}</span>
                    </div>
                    <div className="rounded-lg bg-black/25 px-2.5 py-1.5 text-[11px] text-emerald-100/90">
                      Customer: &ldquo;{d.customerMessage}&rdquo;
                    </div>
                    <textarea
                      rows={3}
                      value={draftEdits[d.id] ?? d.draftReply}
                      onChange={(e) => setDraftEdits((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      className="w-full rounded-lg border border-emerald-200/25 bg-black/30 px-2.5 py-1.5 text-[11.5px] text-white"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-emerald-300">{d.source}</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={busyDraftId === d.id}
                          onClick={() => void handleDismissDraft(d.id)}
                          className="rounded-lg border border-emerald-200/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          disabled={busyDraftId === d.id}
                          onClick={() => void handleApproveDraft(d.id)}
                          className="wa-wave-btn inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-extrabold"
                        >
                          <Check className="h-3 w-3" /> Approve &amp; Send
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="wa-glass-card space-y-3 rounded-2xl p-4 lg:col-span-6">
            <h4 className="wa-text-gradient text-sm font-extrabold">
              Live Automation Activity Log ({logs.length})
            </h4>
            {logs.length === 0 ? (
              <div className="wa-glass-inset rounded-xl border-dashed p-6 text-center text-xs text-emerald-100/75">
                No activity logs yet for {activeAccount.name}.
              </div>
            ) : (
              <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                {logs.map((log) => (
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
                        {log.direction === 'in' ? '← IN' : log.direction === 'out' ? '→ OUT' : '• SYSTEM'} · {log.peer}
                        {log.source ? ` (${log.source})` : ''}
                      </span>
                      <span>{log.time}</span>
                    </div>
                    <div className="mt-0.5 whitespace-pre-wrap">{log.text}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TEST INCOMING MESSAGE MODAL ==================== */}
      {showTestModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="wa-glass-card w-full max-w-lg space-y-3 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h4 className="wa-text-gradient text-base font-extrabold">
                Test Incoming Message — {activeAccount.name}
              </h4>
              <button type="button" onClick={() => setShowTestModal(false)} className="rounded-lg p-1 text-emerald-100 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={testIncoming}
              onChange={(e) => setTestIncoming(e.target.value)}
              placeholder="Type a sample customer message in Bengali, English, or Hindi..."
              className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              disabled={testingAi}
              onClick={() => void handleRunTestIncoming()}
              className="wa-wave-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-60"
            >
              {testingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
              Simulate AI Brain Reply
            </button>
            {testReply && (
              <div className="wa-glass-inset space-y-2 rounded-xl p-3">
                <div className="w-fit max-w-[88%] rounded-xl rounded-tl-none bg-white/12 px-3 py-2 text-xs text-white">
                  {testIncoming}
                </div>
                <div className="ml-auto w-fit max-w-[92%] whitespace-pre-wrap rounded-xl rounded-tr-none border border-emerald-300/40 bg-emerald-600/65 px-3 py-2 text-xs text-white">
                  <div>{testReply.reply}</div>
                  <div className="mt-1 text-[10px] font-semibold text-emerald-200">{testReply.source}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
