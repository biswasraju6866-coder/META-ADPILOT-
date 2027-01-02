import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Calendar,
  Check,
  CheckCheck,
  Copy,
  Edit3,
  FileSignature,
  FileText,
  Globe,
  Layers,
  Loader2,
  MessageCircle,
  MessageSquareText,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  QrCode,
  Receipt,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import {
  WA_STORAGE_KEYS,
  buildWaMeUrl,
  parseContactsCsv,
  safeLoadJson,
  safeSaveJson,
  sanitizePhoneForWa,
  waAccountStorageKey,
  type WaAutoReplyRule,
  type WaContact,
  type WaKnowledgeItem,
  type WaSuiteTab,
} from '../types/whatsappSuite';
import {
  BISWAZ_MODULAR_ACCOUNT_ID,
  BISWAZ_MODULAR_AI_BRAIN_PROMPT,
  BISWAZ_MODULAR_FOLLOWUPS,
  BISWAZ_MODULAR_KNOWLEDGE_BASE,
  BISWAZ_MODULAR_MEET_INVITE,
  BISWAZ_MODULAR_PHONE,
  BISWAZ_MODULAR_RULES,
  BISWAZ_MODULAR_WEBSITE,
  BISWAZ_MODULAR_WELCOME_MESSAGE,
  createBiswazModularAccount,
  createBlankWaAccount,
  type WaAccountProfile,
} from '../data/biswazModularBrain';
import { GoogleMeetCalendarPanel } from './whatsapp/GoogleMeetCalendarPanel';
import { BusinessDocsSuite } from './whatsapp/BusinessDocsSuite';
import { WhatsAppQrConnectPanel, type LiveWaSessionState } from './whatsapp/WhatsAppQrConnectPanel';
import { InboxAutoReplyDashboard } from './whatsapp/InboxAutoReplyDashboard';

interface WhatsAppSuiteWorkspaceProps {
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
  onSyncBusiness?: (partial: Partial<BusinessProfile>) => void;
}

type SidebarNavId = WaSuiteTab | 'queue' | 'inbox';

const SIDEBAR_ITEMS: Array<{ id: SidebarNavId; label: string; icon: typeof MessageCircle }> = [
  { id: 'qr_connect', label: 'QR & Live AI', icon: QrCode },
  { id: 'campaign', label: 'AI Campaign Writer', icon: MessageSquareText },
  { id: 'queue', label: 'Queue & Bulk Sender', icon: Layers },
  { id: 'inbox', label: 'Inbox Auto-Reply', icon: Bot },
  { id: 'autoreply', label: 'Auto-Reply Brain', icon: BookOpen },
  { id: 'meet_calendar', label: 'Meeting Calendar', icon: Calendar },
  { id: 'agreement', label: 'Agreement (AI)', icon: FileSignature },
  { id: 'catalog', label: 'Catalog', icon: Package },
  { id: 'quotation', label: 'Quotation (AI)', icon: FileText },
  { id: 'invoice', label: 'Invoice', icon: Receipt },
];

function loadInitialAccounts(): WaAccountProfile[] {
  const saved = safeLoadJson<WaAccountProfile[]>(WA_STORAGE_KEYS.accounts, []);
  if (Array.isArray(saved) && saved.length > 0) {
    // Backfill official BISWAZ Modular website & phone for existing saved profiles
    return saved.map((acc) =>
      acc.id === BISWAZ_MODULAR_ACCOUNT_ID
        ? {
            ...acc,
            website: acc.website || BISWAZ_MODULAR_WEBSITE,
            phone: acc.phone || BISWAZ_MODULAR_PHONE,
          }
        : acc
    );
  }
  const biswaz = createBiswazModularAccount();
  safeSaveJson(WA_STORAGE_KEYS.accounts, [biswaz]);
  safeSaveJson(WA_STORAGE_KEYS.activeAccountId, biswaz.id);
  return [biswaz];
}

export function WhatsAppSuiteWorkspace({
  business,
  guideLanguage,
  onSyncBusiness,
}: WhatsAppSuiteWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  // ==================== MULTI-COMPANY ACCOUNTS ====================
  const [accounts, setAccounts] = useState<WaAccountProfile[]>(loadInitialAccounts);
  const [activeAccountId, setActiveAccountId] = useState<string>(() => {
    const savedId = safeLoadJson<string>(WA_STORAGE_KEYS.activeAccountId, BISWAZ_MODULAR_ACCOUNT_ID);
    const list = loadInitialAccounts();
    return list.some((a) => a.id === savedId) ? savedId : list[0]?.id || BISWAZ_MODULAR_ACCOUNT_ID;
  });

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0] || createBiswazModularAccount(),
    [accounts, activeAccountId]
  );

  // Live session status map across ALL company accounts
  const [sessionsMap, setSessionsMap] = useState<Record<string, LiveWaSessionState>>({});
  const activeSession = sessionsMap[activeAccount.id] || null;

  const [navTab, setNavTab] = useState<SidebarNavId>('qr_connect');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    safeLoadJson<boolean>('adpilot_wa_sidebar_collapsed_v1', false)
  );
  const [sendMode, setSendMode] = useState<'qr_live' | 'wa_web' | 'cloud_api'>('qr_live');

  useEffect(() => safeSaveJson('adpilot_wa_sidebar_collapsed_v1', sidebarCollapsed), [sidebarCollapsed]);

  // Add / Edit Company Modal state
  const [accountModal, setAccountModal] = useState<{
    mode: 'add' | 'edit';
    id?: string;
    name: string;
    category: string;
    location: string;
    tagline: string;
    phone: string;
    website: string;
  } | null>(null);

  // ==================== PER-ACCOUNT DATA STATE ====================
  const defaultDraftFor = (acc: WaAccountProfile) =>
    acc.id === BISWAZ_MODULAR_ACCOUNT_ID
      ? acc.welcomeMessage
      : `Hi {{name}}! 👋\n\nWelcome to *${acc.name}*.\n${acc.tagline || acc.category}\n\nReply *YES* to get our catalog, quotation, or book a quick Google Meet call!`;

  const [messageText, setMessageText] = useState(() =>
    safeLoadJson<string>(waAccountStorageKey(activeAccount.id, 'campaignDraft'), defaultDraftFor(activeAccount))
  );
  const [contacts, setContacts] = useState<WaContact[]>(() =>
    safeLoadJson<WaContact[]>(waAccountStorageKey(activeAccount.id, 'contacts'), [])
  );
  const [rules, setRules] = useState<WaAutoReplyRule[]>(() =>
    safeLoadJson<WaAutoReplyRule[]>(
      waAccountStorageKey(activeAccount.id, 'rules'),
      activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID ? BISWAZ_MODULAR_RULES : []
    )
  );
  const [kbItems, setKbItems] = useState<WaKnowledgeItem[]>(() =>
    safeLoadJson<WaKnowledgeItem[]>(
      waAccountStorageKey(activeAccount.id, 'kb'),
      activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID ? BISWAZ_MODULAR_KNOWLEDGE_BASE : []
    )
  );
  const [brainPrompt, setBrainPrompt] = useState<string>(() =>
    safeLoadJson<string>(waAccountStorageKey(activeAccount.id, 'brainPrompt'), activeAccount.aiBrainPrompt)
  );

  // Reload per-company slices whenever active company switches
  const prevAccountIdRef = useRef<string>(activeAccount.id);
  useEffect(() => {
    if (prevAccountIdRef.current === activeAccount.id) return;
    prevAccountIdRef.current = activeAccount.id;
    setMessageText(
      safeLoadJson<string>(waAccountStorageKey(activeAccount.id, 'campaignDraft'), defaultDraftFor(activeAccount))
    );
    setContacts(safeLoadJson<WaContact[]>(waAccountStorageKey(activeAccount.id, 'contacts'), []));
    setRules(
      safeLoadJson<WaAutoReplyRule[]>(
        waAccountStorageKey(activeAccount.id, 'rules'),
        activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID ? BISWAZ_MODULAR_RULES : []
      )
    );
    setKbItems(
      safeLoadJson<WaKnowledgeItem[]>(
        waAccountStorageKey(activeAccount.id, 'kb'),
        activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID ? BISWAZ_MODULAR_KNOWLEDGE_BASE : []
      )
    );
    setBrainPrompt(
      safeLoadJson<string>(waAccountStorageKey(activeAccount.id, 'brainPrompt'), activeAccount.aiBrainPrompt)
    );
    setAiVariants(null);
    setTestReply(null);
    setQueueStatus(null);
  }, [activeAccount]);

  // Persist accounts & active account ID
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.accounts, accounts), [accounts]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.activeAccountId, activeAccountId), [activeAccountId]);

  // Persist per-company slices
  useEffect(
    () => safeSaveJson(waAccountStorageKey(activeAccount.id, 'campaignDraft'), messageText),
    [activeAccount.id, messageText]
  );
  useEffect(
    () => safeSaveJson(waAccountStorageKey(activeAccount.id, 'contacts'), contacts),
    [activeAccount.id, contacts]
  );
  useEffect(
    () => safeSaveJson(waAccountStorageKey(activeAccount.id, 'rules'), rules),
    [activeAccount.id, rules]
  );
  useEffect(
    () => safeSaveJson(waAccountStorageKey(activeAccount.id, 'kb'), kbItems),
    [activeAccount.id, kbItems]
  );
  useEffect(
    () => safeSaveJson(waAccountStorageKey(activeAccount.id, 'brainPrompt'), brainPrompt),
    [activeAccount.id, brainPrompt]
  );

  // Poll ALL live WhatsApp sessions every 4s for the top Account Cards grid
  useEffect(() => {
    const fetchAllSessions = async () => {
      try {
        const res = await fetch('/api/whatsapp-suite/sessions');
        if (!res.ok) return;
        const data = (await res.json()) as { sessions?: LiveWaSessionState[] };
        if (Array.isArray(data.sessions)) {
          setSessionsMap((prev) => {
            const next = { ...prev };
            for (const s of data.sessions || []) {
              if (s.accountId) next[s.accountId] = s;
            }
            return next;
          });
        }
      } catch {
        // ignore transient polling error
      }
    };
    void fetchAllSessions();
    const timer = window.setInterval(() => {
      void fetchAllSessions();
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  // Build effective BusinessProfile synced to the selected company
  const activeBusiness: BusinessProfile = useMemo(
    () => ({
      ...business,
      companyName: activeAccount.name,
      facebookPageName: activeAccount.name,
      productOrService:
        activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID
          ? 'Customized Modular Kitchens (Standard Plywood, Century Ply, Block Board, STMFR/SMR Plywood, Aluminium, Acrylic Sunmica/Panel), Wardrobes, TV Units & Bespoke Full-Home Interiors, 3D Design & Video Presentation, Chimney, Hob & Water Purifier Packages, EMI Facilities.'
          : activeAccount.category || business.productOrService,
      targetLocation: activeAccount.location || business.targetLocation,
      keyOffer: activeAccount.tagline || business.keyOffer,
      websiteOrPhone: activeAccount.website || business.websiteOrPhone,
    }),
    [business, activeAccount]
  );

  // ==================== CAMPAIGN & QUEUE UI STATE ====================
  const [aiGoal, setAiGoal] = useState('Book Free Google Meet Kitchen Consultation');
  const [aiTone, setAiTone] = useState('Warm, trustworthy & consultative');
  const [aiVariants, setAiVariants] = useState<{
    followUp1?: string;
    followUp2?: string;
    ctaButtons?: string[];
    antiBanTip?: string;
  } | null>(null);
  const [writingAi, setWritingAi] = useState(false);

  const [csvPaste, setCsvPaste] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');

  // Cloud API credentials stay in React state memory only (never written to localStorage!)
  const [cloudPhoneNumberId, setCloudPhoneNumberId] = useState('');
  const [cloudAccessToken, setCloudAccessToken] = useState('');
  const [minDelaySec, setMinDelaySec] = useState(8);
  const [maxDelaySec, setMaxDelaySec] = useState(18);
  const [dailyLimit, setDailyLimit] = useState(50);

  const [isSendingQueue, setIsSendingQueue] = useState(false);
  const stopQueueRef = useRef(false);
  const [queueStatus, setQueueStatus] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto-Reply & KB editor state
  const [newRuleKeyword, setNewRuleKeyword] = useState('');
  const [newRuleReply, setNewRuleReply] = useState('');
  const [newKbTitle, setNewKbTitle] = useState('');
  const [newKbContent, setNewKbContent] = useState('');
  const [testIncoming, setTestIncoming] = useState('নমস্কার, আমার নতুন ফ্ল্যাটে L-shape modular kitchen বানাতে চাই। দাম কত পড়বে আর EMI পাওয়া যাবে?');
  const [testReply, setTestReply] = useState<{ reply: string; source: string } | null>(null);
  const [testingAiReply, setTestingAiReply] = useState(false);
  const [brainSavedToast, setBrainSavedToast] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1500);
  };

  const handleSaveAccountModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountModal || !accountModal.name.trim()) return;
    if (accountModal.mode === 'add') {
      const created = createBlankWaAccount({
        name: accountModal.name,
        category: accountModal.category,
        location: accountModal.location,
        tagline: accountModal.tagline,
        phone: accountModal.phone,
        website: accountModal.website,
      });
      setAccounts((prev) => [...prev, created]);
      setActiveAccountId(created.id);
      setNavTab('qr_connect');
    } else if (accountModal.id) {
      const targetId = accountModal.id;
      const updatedName = accountModal.name.trim();
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === targetId
            ? {
                ...a,
                name: updatedName,
                category: accountModal.category.trim() || a.category,
                location: accountModal.location.trim() || a.location,
                tagline: accountModal.tagline.trim(),
                phone: accountModal.phone.trim(),
                website: accountModal.website.trim(),
                updatedAt: new Date().toISOString(),
              }
            : a
        )
      );
      if (targetId === activeAccount.id && onSyncBusiness) {
        onSyncBusiness({
          companyName: updatedName,
          facebookPageName: updatedName,
          targetLocation: accountModal.location.trim() || undefined,
          websiteOrPhone: accountModal.website.trim() || undefined,
        });
      }
      // Also push renamed businessName to live backend session immediately
      void fetch('/api/whatsapp-suite/session/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: targetId, businessName: updatedName }),
      }).catch(() => {});
    }
    setAccountModal(null);
  };

  const handleDeleteAccount = (acc: WaAccountProfile) => {
    if (accounts.length <= 1) return;
    const remaining = accounts.filter((a) => a.id !== acc.id);
    setAccounts(remaining);
    if (activeAccountId === acc.id && remaining[0]) {
      setActiveAccountId(remaining[0].id);
    }
  };

  const handleReloadBiswazBrain = () => {
    setKbItems(BISWAZ_MODULAR_KNOWLEDGE_BASE);
    setRules(BISWAZ_MODULAR_RULES);
    setBrainPrompt(BISWAZ_MODULAR_AI_BRAIN_PROMPT);
    setMessageText(BISWAZ_MODULAR_WELCOME_MESSAGE);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === activeAccount.id
          ? {
              ...a,
              aiBrainPrompt: BISWAZ_MODULAR_AI_BRAIN_PROMPT,
              welcomeMessage: BISWAZ_MODULAR_WELCOME_MESSAGE,
              meetInviteMessage: BISWAZ_MODULAR_MEET_INVITE,
              followUp1: BISWAZ_MODULAR_FOLLOWUPS.followUp1,
              followUp2: BISWAZ_MODULAR_FOLLOWUPS.followUp2,
              followUp3: BISWAZ_MODULAR_FOLLOWUPS.followUp3,
              website: a.website || BISWAZ_MODULAR_WEBSITE,
              phone: a.phone || BISWAZ_MODULAR_PHONE,
              updatedAt: new Date().toISOString(),
            }
          : a
      )
    );
    setBrainSavedToast('Full BISWAZ Modular AI Brain (11 KB sections + 11 Rules + Website + Meet + Follow-Ups) loaded!');
    window.setTimeout(() => setBrainSavedToast(null), 3500);
  };

  const handleSaveBrainToLiveEngine = async () => {
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === activeAccount.id
          ? { ...a, aiBrainPrompt: brainPrompt, updatedAt: new Date().toISOString() }
          : a
      )
    );
    try {
      await fetch('/api/whatsapp-suite/session/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: activeAccount.id,
          businessName: activeAccount.name,
          aiBrainPrompt: brainPrompt,
          rules,
          knowledgeBase: kbItems,
          guideLanguage,
        }),
      });
      setBrainSavedToast(`Synced ${activeAccount.name}'s AI Brain live to WhatsApp!`);
    } catch {
      setBrainSavedToast('Saved locally — will sync when server reconnects.');
    }
    window.setTimeout(() => setBrainSavedToast(null), 3000);
  };

  const handleGenerateAiMessage = async () => {
    setWritingAi(true);
    setQueueStatus(null);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-write-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: aiGoal,
          offer: activeBusiness.keyOffer || activeBusiness.productOrService,
          audience: activeBusiness.targetAudience,
          tone: aiTone,
          business: activeBusiness,
          guideLanguage,
        }),
      });
      const data = (await res.json()) as {
        result?: {
          primaryMessage: string;
          followUp1?: string;
          followUp2?: string;
          ctaButtons?: string[];
          antiBanTip?: string;
        };
        error?: string;
      };
      if (!res.ok || !data.result) throw new Error(data.error || 'Could not generate message.');
      setMessageText(data.result.primaryMessage);
      setAiVariants({
        followUp1: data.result.followUp1,
        followUp2: data.result.followUp2,
        ctaButtons: data.result.ctaButtons,
        antiBanTip: data.result.antiBanTip,
      });
      setQueueStatus(`AI drafted ${activeAccount.name} WhatsApp message + 2 follow-ups!`);
    } catch (err) {
      setQueueStatus(err instanceof Error ? err.message : 'AI writer failed.');
    } finally {
      setWritingAi(false);
    }
  };

  const handleImportCsv = () => {
    const parsed = parseContactsCsv(csvPaste);
    if (parsed.length === 0) {
      setQueueStatus('No valid phone numbers found. Use format: Name, 919876543210, Tag');
      return;
    }
    setContacts((prev) => [...parsed, ...prev]);
    setCsvPaste('');
    setQueueStatus(`Added ${parsed.length} contact(s) to ${activeAccount.name} queue!`);
  };

  const handleCsvFileUpload = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseContactsCsv(text);
      if (parsed.length > 0) {
        setContacts((prev) => [...parsed, ...prev]);
        setQueueStatus(`Imported ${parsed.length} contact(s) from ${file.name}!`);
      } else {
        setQueueStatus('Could not find valid phone numbers in that CSV file.');
      }
    };
    reader.readAsText(file);
  };

  const handleAddSingleContact = () => {
    if (!singlePhone.trim()) return;
    setContacts((prev) => [
      {
        id: `wac_${Date.now()}`,
        name: singleName.trim() || 'Customer',
        phone: singlePhone.trim(),
        status: 'pending',
      },
      ...prev,
    ]);
    setSingleName('');
    setSinglePhone('');
  };

  const personalizedText = (template: string, name: string) =>
    template.replace(/\{\{\s*name\s*\}\}/gi, name || 'there');

  const handleRunQueue = async () => {
    if (sendMode === 'wa_web') return;
    const pending = contacts.filter((c) => c.status === 'pending').slice(0, dailyLimit);
    if (pending.length === 0) {
      setQueueStatus('No pending contacts in the queue.');
      return;
    }
    if (sendMode === 'cloud_api' && (!cloudPhoneNumberId.trim() || !cloudAccessToken.trim())) {
      setQueueStatus('Enter your Meta Cloud API Phone Number ID and Access Token (or use Linked QR / wa.me mode).');
      return;
    }
    if (sendMode === 'qr_live' && activeSession?.status !== 'connected') {
      setQueueStatus(`Scan the QR Code for "${activeAccount.name}" first to send directly!`);
      setNavTab('qr_connect');
      return;
    }
    stopQueueRef.current = false;
    setIsSendingQueue(true);
    let sentCount = 0;

    for (let i = 0; i < pending.length; i += 1) {
      if (stopQueueRef.current) {
        setQueueStatus(`Queue paused after ${sentCount} sent.`);
        break;
      }
      const contact = pending[i];
      setQueueStatus(`Sending ${i + 1}/${pending.length} to ${contact.name}...`);
      try {
        const endpoint =
          sendMode === 'qr_live'
            ? '/api/whatsapp-suite/session/send'
            : '/api/whatsapp-suite/send-cloud-api';
        const bodyPayload =
          sendMode === 'qr_live'
            ? {
                accountId: activeAccount.id,
                phone: sanitizePhoneForWa(contact.phone),
                message: personalizedText(messageText, contact.name),
              }
            : {
                phone: sanitizePhoneForWa(contact.phone),
                message: personalizedText(messageText, contact.name),
                phoneNumberId: cloudPhoneNumberId.trim(),
                accessToken: cloudAccessToken.trim(),
              };
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(data.error || 'Failed');
        sentCount += 1;
        setContacts((prev) =>
          prev.map((c) =>
            c.id === contact.id ? { ...c, status: 'sent', sentAt: new Date().toLocaleTimeString(), error: undefined } : c
          )
        );
      } catch (err) {
        const errText = err instanceof Error ? err.message : 'Send failed';
        setContacts((prev) =>
          prev.map((c) => (c.id === contact.id ? { ...c, status: 'failed', error: errText } : c))
        );
      }
      if (i < pending.length - 1 && !stopQueueRef.current) {
        const waitMs =
          (Math.max(2, minDelaySec) +
            Math.random() * Math.max(0, maxDelaySec - minDelaySec)) *
          1000;
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
    setIsSendingQueue(false);
    if (!stopQueueRef.current) {
      setQueueStatus(`Batch finished! Sent ${sentCount}/${pending.length} message(s).`);
    }
  };

  const handleTestAutoReply = async () => {
    const incoming = testIncoming.trim();
    if (!incoming) return;
    const lowered = incoming.toLowerCase();
    const matched = rules.find((r) => {
      if (!r.enabled || !r.keyword.trim()) return false;
      const kw = r.keyword.trim().toLowerCase();
      return r.matchType === 'exact' ? lowered === kw : lowered.includes(kw);
    });
    if (matched) {
      setTestReply({ reply: matched.reply, source: `Keyword Rule: "${matched.keyword}"` });
      return;
    }
    setTestingAiReply(true);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerMessage: incoming,
          knowledgeBase: kbItems,
          aiBrainPrompt: brainPrompt,
          business: activeBusiness,
          guideLanguage,
        }),
      });
      const data = (await res.json()) as {
        result?: { reply: string; intent?: string };
        error?: string;
      };
      if (!res.ok || !data.result) throw new Error(data.error || 'Could not generate AI reply.');
      setTestReply({
        reply: data.result.reply,
        source: `${activeAccount.name} AI Brain (${data.result.intent || 'Reply'})`,
      });
    } catch (err) {
      setTestReply({
        reply: err instanceof Error ? err.message : 'Auto-reply error.',
        source: 'Error',
      });
    } finally {
      setTestingAiReply(false);
    }
  };

  const pendingCount = contacts.filter((c) => c.status === 'pending').length;
  const sentCount = contacts.filter((c) => c.status === 'sent').length;
  const failedCount = contacts.filter((c) => c.status === 'failed').length;
  const connectedAccountsCount = accounts.filter((a) => sessionsMap[a.id]?.status === 'connected').length;
  const activeChatsCount = activeSession?.recentChats?.length || 0;

  const pendingInboxBadge =
    (activeSession?.pendingDrafts?.length || 0) +
    (activeSession?.recentChats?.filter((c) => !c.isGroup).length || 0);

  return (
    <div className="wa-backdrop wa-suite-glass flex h-full w-full overflow-hidden text-[#ECFDF5]">
      {/* ==================== COLLAPSIBLE LEFT SIDEBAR (Matches WA Studio Screenshot) ==================== */}
      <aside
        className={`wa-glass-header hidden shrink-0 flex-col justify-between border-r border-emerald-200/25 py-3.5 transition-[width] duration-200 md:flex ${
          sidebarCollapsed ? 'w-[74px] px-2' : 'w-64 px-3.5'
        }`}
      >
        <div className="space-y-4">
          {/* Brand Lockup + Collapse Button */}
          <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2 px-1'}`}>
            <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'justify-center' : 'min-w-0'}`}>
              <div className="wa-icon-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                <MessageCircle className="h-5 w-5" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <div className="wa-text-gradient truncate text-sm font-extrabold tracking-tight">WA Studio</div>
                  <div className="truncate text-[10.5px] font-medium text-emerald-100/75">Automation Agent</div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-200/25 bg-white/10 text-emerald-100 hover:bg-emerald-400/25 hover:text-white"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          {/* Vertical Nav Rail */}
          <nav className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = navTab === item.id;
              const badge =
                item.id === 'queue' && pendingCount > 0
                  ? pendingCount
                  : item.id === 'inbox' && pendingInboxBadge > 0
                    ? pendingInboxBadge
                    : item.id === 'autoreply' && rules.length > 0
                      ? rules.length
                      : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => setNavTab(item.id)}
                  className={`relative flex w-full items-center rounded-xl py-2.5 text-xs font-bold transition-all ${
                    sidebarCollapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3 text-left'
                  } ${
                    active
                      ? 'wa-wave-btn'
                      : 'border border-transparent text-emerald-50/88 hover:border-emerald-200/25 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className={`flex min-w-0 items-center ${sidebarCollapsed ? '' : 'gap-2.5'}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {badge !== null && !sidebarCollapsed && (
                    <span className={`shrink-0 text-[10.5px] font-extrabold tabular-nums ${active ? 'text-[#022c22]' : 'text-emerald-300'}`}>
                      {badge}
                    </span>
                  )}
                  {badge !== null && sidebarCollapsed && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-300 px-1 text-[9px] font-extrabold text-[#022c22]">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sending Engine Mode Card */}
        <div className={`wa-glass-inset space-y-2 rounded-2xl ${sidebarCollapsed ? 'p-1.5' : 'p-3'}`}>
          {!sidebarCollapsed && (
            <div className="px-1 text-[10.5px] font-bold text-emerald-100/80">Sending Engine Mode</div>
          )}
          <button
            type="button"
            title="WhatsApp Web (QR)"
            onClick={() => setSendMode('qr_live')}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-bold transition-all ${
              sidebarCollapsed ? 'justify-center px-1.5' : 'gap-2 px-3'
            } ${
              sendMode === 'qr_live'
                ? 'wa-wave-btn'
                : 'border border-emerald-200/18 bg-white/5 text-emerald-50/85 hover:bg-white/12'
            }`}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">WhatsApp Web (QR)</span>}
          </button>
          <button
            type="button"
            title="wa.me Click-to-Chat"
            onClick={() => setSendMode('wa_web')}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-bold transition-all ${
              sidebarCollapsed ? 'justify-center px-1.5' : 'gap-2 px-3'
            } ${
              sendMode === 'wa_web'
                ? 'wa-wave-btn'
                : 'border border-emerald-200/18 bg-white/5 text-emerald-50/85 hover:bg-white/12'
            }`}
          >
            <Send className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">wa.me Click-to-Chat</span>}
          </button>
          <button
            type="button"
            title="Meta Cloud API"
            onClick={() => setSendMode('cloud_api')}
            className={`flex w-full items-center rounded-xl py-2 text-xs font-bold transition-all ${
              sidebarCollapsed ? 'justify-center px-1.5' : 'gap-2 px-3'
            } ${
              sendMode === 'cloud_api'
                ? 'wa-wave-btn'
                : 'border border-emerald-200/18 bg-white/5 text-emerald-50/85 hover:bg-white/12'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Meta Cloud API</span>}
          </button>
        </div>
      </aside>

      {/* ==================== MAIN SCROLLABLE AREA ==================== */}
      <div className="left-scrollbar wa-left-scrollbar flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-5">
          {/* Mobile Tab Bar */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = navTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold ${
                    active ? 'wa-wave-btn' : 'border border-emerald-200/25 bg-white/10 text-emerald-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Studio Header + Live Multi-Account Status Line */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="wa-text-gradient text-xl font-extrabold tracking-tight sm:text-2xl">
                WhatsApp Automation Studio
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setAccountModal({
                      mode: 'edit',
                      id: activeAccount.id,
                      name: activeAccount.name,
                      category: activeAccount.category,
                      location: activeAccount.location,
                      tagline: activeAccount.tagline || '',
                      phone: activeAccount.phone || '',
                      website: activeAccount.website || '',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/30 bg-white/10 px-3 py-1.5 text-xs font-bold text-emerald-50 backdrop-blur-md hover:bg-white/20"
                >
                  <Edit3 className="h-3.5 w-3.5 text-emerald-300" />
                  Rename / Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAccountModal({
                      mode: 'add',
                      name: '',
                      category: '',
                      location: 'West Bengal, India',
                      tagline: '',
                      phone: '',
                      website: '',
                    })
                  }
                  className="wa-wave-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Company
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-emerald-100/85 tabular-nums">
              <span className="font-semibold text-emerald-200">
                WhatsApp ({connectedAccountsCount}/{accounts.length}):{' '}
                <strong className="text-white">{activeAccount.name}</strong>
                {activeSession?.connectedPhone ? ` (${activeSession.connectedPhone})` : ''}
                {activeChatsCount > 0 ? ` · ${activeChatsCount} chats` : ''}
              </span>
              <span aria-hidden="true" className="text-emerald-200/40">·</span>
              <span>Queue: {pendingCount} Pending / {sentCount} Sent / {failedCount} Failed</span>
            </div>
          </div>

          {/* ==================== WHATSAPP ACCOUNTS GRID (Unlimited Companies!) ==================== */}
          <div className="wa-glass-card space-y-3 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="wa-wave-pill inline-flex items-center gap-2 rounded-xl px-3 py-1 text-xs font-bold">
                <QrCode className="h-3.5 w-3.5" />
                <span>WhatsApp Accounts ({accounts.length})</span>
              </div>
              <span className="text-[11px] text-emerald-100/75">
                {L(
                  'যতগুলো খুশি কোম্পানি অ্যাড করুন — প্রতিটির আলাদা QR ও AI Brain!',
                  'जितनी चाहें उतनी कंपनियाँ जोड़ें — सबका अलग QR और AI Brain!',
                  'Add unlimited companies — each with its own QR session & AI Brain.'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {accounts.map((acc) => {
                const isActive = acc.id === activeAccount.id;
                const sess = sessionsMap[acc.id];
                const isConn = sess?.status === 'connected';
                const hasSaved = sess?.hasSavedSession;
                return (
                  <div
                    key={acc.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveAccountId(acc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveAccountId(acc.id);
                      }
                    }}
                    className={`group relative cursor-pointer rounded-2xl border p-3.5 text-left transition-all ${
                      isActive
                        ? 'border-emerald-300/80 bg-emerald-500/22 shadow-[0_0_24px_-4px_rgba(37,211,102,0.52),inset_0_1px_0_rgba(255,255,255,0.34)]'
                        : 'border-emerald-200/22 bg-black/20 hover:border-emerald-200/50 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold uppercase tracking-tight text-white">
                          {acc.name}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[11px] text-emerald-50/85">
                          {acc.category}
                        </div>
                        <div className="mt-1 truncate text-[11px] font-semibold text-emerald-300">
                          {acc.location}
                        </div>
                        {acc.website && (
                          <a
                            href={acc.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="mt-1 inline-flex max-w-full items-center gap-1 truncate text-[10px] font-medium text-emerald-200/90 underline decoration-emerald-300/40 hover:text-white"
                          >
                            <Globe className="h-3 w-3 shrink-0 text-emerald-300" />
                            <span className="truncate">{acc.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}</span>
                          </a>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          title="Edit / Rename company"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAccountModal({
                              mode: 'edit',
                              id: acc.id,
                              name: acc.name,
                              category: acc.category,
                              location: acc.location,
                              tagline: acc.tagline || '',
                              phone: acc.phone || '',
                              website: acc.website || '',
                            });
                          }}
                          className="rounded-lg bg-white/10 p-1.5 text-emerald-100 hover:bg-emerald-400 hover:text-[#022c22]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {accounts.length > 1 && (
                          <button
                            type="button"
                            title="Delete company"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteAccount(acc);
                            }}
                            className="rounded-lg bg-white/10 p-1.5 text-emerald-100/75 hover:bg-black/40 hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-emerald-200/15 pt-2 text-[10.5px]">
                      <span className={isConn ? 'font-bold text-emerald-300' : 'text-emerald-100/70'}>
                        {isConn
                          ? `Connected · ${sess?.connectedPhone || 'Live'}`
                          : hasSaved
                            ? 'Session saved · Ready'
                            : 'Click QR tab to link'}
                      </span>
                      {isActive && <span className="font-bold text-emerald-200">Active</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ==================== ACTIVE TAB CONTENT ==================== */}
          {navTab === 'inbox' && (
            <InboxAutoReplyDashboard
              accounts={accounts}
              activeAccount={activeAccount}
              onSelectAccount={(id) => setActiveAccountId(id)}
              session={activeSession}
              connectedCount={connectedAccountsCount}
              business={activeBusiness}
              guideLanguage={guideLanguage}
              rules={rules}
              kbItems={kbItems}
              aiBrainPrompt={brainPrompt}
              onSessionUpdate={(s) =>
                setSessionsMap((prev) => ({ ...prev, [activeAccount.id]: s }))
              }
            />
          )}

          {navTab === 'qr_connect' && (
            <WhatsAppQrConnectPanel
              accountId={activeAccount.id}
              guideLanguage={guideLanguage}
              businessName={activeAccount.name}
              aiBrainPrompt={brainPrompt}
              rules={rules}
              kbItems={kbItems}
              onSessionChange={(s) =>
                setSessionsMap((prev) => ({ ...prev, [activeAccount.id]: s }))
              }
            />
          )}

          {navTab === 'campaign' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: AI Message & Campaign Writer */}
              <div className="wa-glass-card space-y-3 rounded-2xl p-5 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="wa-text-gradient text-base font-extrabold">
                      AI Message &amp; Campaign Writer
                    </h3>
                    <p className="text-[11px] text-emerald-100/75">
                      {activeAccount.name} · Personalized with <strong className="text-emerald-300">{'{{name}}'}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={writingAi}
                    onClick={() => void handleGenerateAiMessage()}
                    className="wa-wave-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold disabled:opacity-60"
                  >
                    {writingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Write with AI
                  </button>
                </div>

                {/* Quick Templates for BISWAZ Modular */}
                {activeAccount.id === BISWAZ_MODULAR_ACCOUNT_ID && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMessageText(BISWAZ_MODULAR_WELCOME_MESSAGE)}
                      className="rounded-lg border border-emerald-200/25 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 hover:bg-white/16"
                    >
                      Welcome Template
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageText(BISWAZ_MODULAR_MEET_INVITE)}
                      className="rounded-lg border border-emerald-200/25 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 hover:bg-white/16"
                    >
                      Google Meet Invite
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageText(BISWAZ_MODULAR_FOLLOWUPS.followUp1)}
                      className="rounded-lg border border-emerald-200/25 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 hover:bg-white/16"
                    >
                      Follow-Up 1
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageText(BISWAZ_MODULAR_FOLLOWUPS.followUp2)}
                      className="rounded-lg border border-emerald-200/25 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 hover:bg-white/16"
                    >
                      Follow-Up 2
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageText(BISWAZ_MODULAR_FOLLOWUPS.followUp3)}
                      className="rounded-lg border border-emerald-200/25 bg-white/8 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 hover:bg-white/16"
                    >
                      Follow-Up 3
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    value={aiGoal}
                    onChange={(e) => setAiGoal(e.target.value)}
                    placeholder="Target offer or campaign goal"
                    className="rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
                  />
                  <select
                    value={aiTone}
                    onChange={(e) => setAiTone(e.target.value)}
                    className="rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
                  >
                    <option>Warm, trustworthy &amp; consultative</option>
                    <option>Friendly &amp; concise</option>
                    <option>Urgent limited-time offer</option>
                    <option>Professional B2B pitch</option>
                  </select>
                </div>

                <textarea
                  rows={8}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="w-full rounded-xl border border-emerald-200/25 bg-black/25 px-3.5 py-2.5 text-xs leading-relaxed text-white focus:border-emerald-300 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-100/80">
                  <span>Use <strong className="text-emerald-300">{'{{name}}'}</strong> to personalize per contact.</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('msg', messageText)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-emerald-50 hover:bg-white/20"
                    >
                      {copiedId === 'msg' ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavTab('queue')}
                      className="wa-wave-btn inline-flex items-center gap-1 rounded-lg px-3 py-1 font-extrabold"
                    >
                      <Layers className="h-3 w-3" /> Send via Queue
                    </button>
                  </div>
                </div>

                {queueStatus && (
                  <div className="wa-glass-inset rounded-xl px-3 py-2 text-xs text-emerald-50">
                    {queueStatus}
                  </div>
                )}

                {aiVariants && (
                  <div className="grid grid-cols-1 gap-2 border-t border-emerald-200/20 pt-3 sm:grid-cols-2">
                    {aiVariants.followUp1 && (
                      <div className="wa-glass-inset rounded-xl p-2.5 text-[11px]">
                        <div className="mb-1 flex items-center justify-between font-bold text-emerald-300">
                          <span>Follow-Up #1</span>
                          <button type="button" onClick={() => setMessageText(aiVariants.followUp1 || '')} className="underline">Use</button>
                        </div>
                        <p className="line-clamp-3 text-emerald-50">{aiVariants.followUp1}</p>
                      </div>
                    )}
                    {aiVariants.followUp2 && (
                      <div className="wa-glass-inset rounded-xl p-2.5 text-[11px]">
                        <div className="mb-1 flex items-center justify-between font-bold text-emerald-300">
                          <span>Follow-Up #2</span>
                          <button type="button" onClick={() => setMessageText(aiVariants.followUp2 || '')} className="underline">Use</button>
                        </div>
                        <p className="line-clamp-3 text-emerald-50">{aiVariants.followUp2}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Live WhatsApp Preview */}
              <div className="lg:col-span-5">
                <div className="wa-glass-card sticky top-4 overflow-hidden rounded-2xl">
                  <div className="flex items-center gap-2.5 border-b border-emerald-200/25 bg-emerald-900/50 px-4 py-3 text-white">
                    <div className="wa-icon-badge flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold">
                      {(activeAccount.name || 'B').slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{activeAccount.name}</div>
                      <div className="truncate text-[10.5px] text-emerald-200">
                        {activeAccount.location || 'WhatsApp Business'}
                      </div>
                    </div>
                  </div>
                  <div className="min-h-[320px] space-y-3 bg-black/25 p-4">
                    <div className="mx-auto w-fit rounded-lg bg-white/10 px-3 py-1 text-[10px] text-emerald-100/80">
                      Rendered preview as seen by {contacts[0]?.name || 'Rahul'}
                    </div>
                    <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-none border border-emerald-300/35 bg-gradient-to-br from-emerald-600/85 to-emerald-500/65 px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-lg">
                      <div className="whitespace-pre-wrap">
                        {personalizedText(messageText, contacts[0]?.name || 'Rahul')}
                      </div>
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-emerald-100/80">
                        <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <CheckCheck className="h-3.5 w-3.5 text-sky-200" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-emerald-200/20 px-4 py-2.5">
                    <span className="text-[11px] text-emerald-100/80">Quick test on WhatsApp</span>
                    <a
                      href={buildWaMeUrl(contacts[0]?.phone || '', personalizedText(messageText, contacts[0]?.name || 'Rahul'))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="wa-wave-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold"
                    >
                      <Send className="h-3.5 w-3.5" /> Test Send
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {navTab === 'queue' && (
            <div className="wa-glass-card space-y-4 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="wa-text-gradient text-base font-extrabold">
                    Queue &amp; Bulk Sender — {activeAccount.name}
                  </h3>
                  <p className="text-[11px] text-emerald-100/80">
                    Active engine:{' '}
                    <strong className="text-emerald-300">
                      {sendMode === 'qr_live'
                        ? 'WhatsApp Web (Linked QR)'
                        : sendMode === 'wa_web'
                          ? 'wa.me Click-to-Chat'
                          : 'Meta Cloud API'}
                    </strong>
                  </p>
                </div>
                <div className="flex gap-1 rounded-xl bg-black/25 p-1 text-[11px] font-bold">
                  <button type="button" onClick={() => setSendMode('qr_live')} className={`rounded-lg px-2.5 py-1 ${sendMode === 'qr_live' ? 'wa-wave-btn' : 'text-emerald-100/80'}`}>
                    Linked QR
                  </button>
                  <button type="button" onClick={() => setSendMode('wa_web')} className={`rounded-lg px-2.5 py-1 ${sendMode === 'wa_web' ? 'wa-wave-btn' : 'text-emerald-100/80'}`}>
                    wa.me
                  </button>
                  <button type="button" onClick={() => setSendMode('cloud_api')} className={`rounded-lg px-2.5 py-1 ${sendMode === 'cloud_api' ? 'wa-wave-btn' : 'text-emerald-100/80'}`}>
                    Cloud API
                  </button>
                </div>
              </div>

              {sendMode === 'cloud_api' && (
                <div className="wa-glass-inset grid grid-cols-1 gap-2 rounded-xl p-3 sm:grid-cols-2">
                  <input
                    placeholder="Meta Phone Number ID"
                    value={cloudPhoneNumberId}
                    onChange={(e) => setCloudPhoneNumberId(e.target.value)}
                    className="rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="password"
                    placeholder="Access Token (kept in memory only)"
                    value={cloudAccessToken}
                    onChange={(e) => setCloudAccessToken(e.target.value)}
                    className="rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="text-[10.5px] text-emerald-100/80">
                  Min Delay (sec)
                  <input type="number" min={2} value={minDelaySec} onChange={(e) => setMinDelaySec(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white" />
                </label>
                <label className="text-[10.5px] text-emerald-100/80">
                  Max Delay (sec)
                  <input type="number" min={3} value={maxDelaySec} onChange={(e) => setMaxDelaySec(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white" />
                </label>
                <label className="text-[10.5px] text-emerald-100/80">
                  Batch Limit
                  <input type="number" min={1} max={500} value={dailyLimit} onChange={(e) => setDailyLimit(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white" />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input placeholder="Customer Name" value={singleName} onChange={(e) => setSingleName(e.target.value)} className="rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white" />
                <input placeholder="Phone (e.g. 919876543210)" value={singlePhone} onChange={(e) => setSinglePhone(e.target.value)} className="rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white" />
                <button type="button" onClick={handleAddSingleContact} className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200/35 bg-emerald-600/45 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500/60">
                  <Plus className="h-3.5 w-3.5" /> Add Contact
                </button>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={csvPaste}
                  onChange={(e) => setCsvPaste(e.target.value)}
                  placeholder="Paste CSV lines: Rahul, 919876543210, Hot Lead"
                  className="flex-1 rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white"
                />
                <div className="flex flex-col gap-1.5">
                  <button type="button" onClick={handleImportCsv} className="wa-wave-btn rounded-xl px-3.5 py-1.5 text-xs font-extrabold">
                    Parse CSV
                  </button>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-emerald-200/25 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white">
                    <Upload className="h-3 w-3" /> Upload .csv
                    <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => handleCsvFileUpload(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>

              {queueStatus && (
                <div className="wa-glass-inset rounded-xl px-3 py-2 text-xs text-emerald-50">
                  {queueStatus}
                </div>
              )}

              {(sendMode === 'cloud_api' || sendMode === 'qr_live') && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isSendingQueue}
                    onClick={() => void handleRunQueue()}
                    className="wa-wave-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {sendMode === 'qr_live'
                      ? `Send Batch via ${activeAccount.name} QR`
                      : 'Start Cloud API Batch Send'}
                  </button>
                  {isSendingQueue && (
                    <button
                      type="button"
                      onClick={() => { stopQueueRef.current = true; }}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-200/30 bg-white/10 px-4 py-2 text-xs font-bold text-white"
                    >
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </button>
                  )}
                </div>
              )}

              <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-1">
                {contacts.length === 0 ? (
                  <div className="wa-glass-inset rounded-xl border-dashed p-5 text-center text-xs text-emerald-100/75">
                    No recipients queued for {activeAccount.name} yet.
                  </div>
                ) : (
                  contacts.map((c) => (
                    <div key={c.id} className="wa-glass-inset flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-white">
                          {c.name} <span className="font-mono text-[11px] font-normal text-emerald-200/80">{c.phone}</span>
                        </div>
                        {c.error && <div className="text-[10.5px] text-emerald-100/85">{c.error}</div>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${c.status === 'sent' ? 'bg-emerald-400/25 text-emerald-200' : 'bg-white/10 text-emerald-100/80'}`}>
                          {c.status}
                        </span>
                        <a
                          href={buildWaMeUrl(c.phone, personalizedText(messageText, c.name))}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setContacts((prev) =>
                              prev.map((x) => (x.id === c.id ? { ...x, status: 'sent', sentAt: new Date().toLocaleTimeString() } : x))
                            )
                          }
                          className="wa-wave-btn inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-extrabold"
                        >
                          <Send className="h-3 w-3" /> Open WA
                        </a>
                        <button type="button" onClick={() => setContacts((p) => p.filter((x) => x.id !== c.id))} className="text-emerald-100/70 hover:text-white">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {navTab === 'autoreply' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                {/* Master AI Brain Prompt Card */}
                <div className="wa-glass-card space-y-3 rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-extrabold text-white">
                        <Bot className="h-4 w-4 text-emerald-300" />
                        <span className="wa-text-gradient">{activeAccount.name} — WhatsApp AI Brain</span>
                      </h3>
                      <p className="text-[11px] text-emerald-100/80">
                        System instructions guiding every real WhatsApp auto-reply for this company.
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={handleReloadBiswazBrain}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-50 hover:bg-white/20"
                      >
                        <RotateCcw className="h-3 w-3" /> Load BISWAZ Brain
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveBrainToLiveEngine()}
                        className="wa-wave-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-extrabold"
                      >
                        <Check className="h-3 w-3" /> Save &amp; Sync Live
                      </button>
                    </div>
                  </div>
                  {brainSavedToast && (
                    <div className="wa-glass-inset rounded-xl px-3 py-2 text-xs text-emerald-200">
                      {brainSavedToast}
                    </div>
                  )}
                  <textarea
                    rows={7}
                    value={brainPrompt}
                    onChange={(e) => setBrainPrompt(e.target.value)}
                    className="w-full rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-[11.5px] leading-relaxed text-emerald-50 focus:border-emerald-300 focus:outline-none"
                  />
                </div>

                {/* Keyword Rules */}
                <div className="wa-glass-card space-y-3 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                    Keyword Auto-Reply Rules ({rules.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input placeholder="Keyword (e.g. price, emi, দাম)" value={newRuleKeyword} onChange={(e) => setNewRuleKeyword(e.target.value)} className="rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white" />
                    <input placeholder="Auto-reply message" value={newRuleReply} onChange={(e) => setNewRuleReply(e.target.value)} className="rounded-lg border border-emerald-200/25 bg-black/25 px-2.5 py-1.5 text-xs text-white sm:col-span-2" />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newRuleKeyword.trim() || !newRuleReply.trim()) return;
                      setRules((p) => [{ id: `r_${Date.now()}`, keyword: newRuleKeyword.trim(), matchType: 'contains', reply: newRuleReply.trim(), enabled: true }, ...p]);
                      setNewRuleKeyword('');
                      setNewRuleReply('');
                    }}
                    className="wa-wave-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Rule
                  </button>
                  <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                    {rules.map((r) => (
                      <div key={r.id} className="wa-glass-inset flex items-start justify-between gap-2 rounded-xl p-2.5 text-xs">
                        <div className="min-w-0">
                          <span className="rounded bg-emerald-500/30 px-2 py-0.5 text-[10.5px] font-bold text-emerald-100">IF &quot;{r.keyword}&quot;</span>
                          <p className="mt-1 whitespace-pre-wrap text-emerald-50/90">{r.reply}</p>
                        </div>
                        <button type="button" onClick={() => setRules((p) => p.filter((x) => x.id !== r.id))} className="shrink-0 text-emerald-100/70 hover:text-white">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Knowledge Base */}
                <div className="wa-glass-card space-y-3 rounded-2xl p-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <BookOpen className="h-4 w-4 text-emerald-300" />
                    Business Knowledge Base ({kbItems.length} sections)
                  </h3>
                  <input placeholder="Section Title (e.g. EMI Rules, Kitchen Packages, Payment Policy)" value={newKbTitle} onChange={(e) => setNewKbTitle(e.target.value)} className="w-full rounded-lg border border-emerald-200/25 bg-black/25 px-3 py-1.5 text-xs text-white" />
                  <textarea rows={2} placeholder="Exact facts & rules AI must follow..." value={newKbContent} onChange={(e) => setNewKbContent(e.target.value)} className="w-full rounded-lg border border-emerald-200/25 bg-black/25 px-3 py-1.5 text-xs text-white" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newKbTitle.trim() || !newKbContent.trim()) return;
                      setKbItems((p) => [{ id: `kb_${Date.now()}`, title: newKbTitle.trim(), content: newKbContent.trim() }, ...p]);
                      setNewKbTitle('');
                      setNewKbContent('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/30 bg-emerald-600/45 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500/60"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Knowledge Fact
                  </button>
                  <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                    {kbItems.map((k) => (
                      <div key={k.id} className="wa-glass-inset flex items-start justify-between gap-2 rounded-xl p-2.5 text-xs">
                        <div className="min-w-0">
                          <div className="font-bold text-emerald-300">{k.title}</div>
                          <p className="mt-0.5 whitespace-pre-wrap text-emerald-50/90">{k.content}</p>
                        </div>
                        <button type="button" onClick={() => setKbItems((p) => p.filter((x) => x.id !== k.id))} className="shrink-0 text-emerald-100/70 hover:text-white">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Live AI Brain Simulator */}
              <div className="wa-glass-card h-fit rounded-2xl p-4 lg:sticky lg:top-4 lg:col-span-5">
                <h3 className="wa-text-gradient text-sm font-extrabold">Live Auto-Reply Simulator</h3>
                <p className="mt-0.5 text-[11px] text-emerald-100/80">
                  Test how <strong>{activeAccount.name}</strong>&apos;s WhatsApp AI Brain responds in Bengali or English!
                </p>
                <textarea
                  rows={3}
                  value={testIncoming}
                  onChange={(e) => setTestIncoming(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-emerald-200/25 bg-black/25 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={testingAiReply}
                  onClick={() => void handleTestAutoReply()}
                  className="wa-wave-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-60"
                >
                  {testingAiReply ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
                  Test AI Brain Reply
                </button>
                {testReply && (
                  <div className="wa-glass-inset mt-4 space-y-2 rounded-xl p-3">
                    <div className="w-fit max-w-[88%] rounded-xl rounded-tl-none bg-white/12 px-3 py-2 text-xs text-white">
                      {testIncoming}
                    </div>
                    <div className="ml-auto w-fit max-w-[92%] whitespace-pre-wrap rounded-xl rounded-tr-none border border-emerald-300/35 bg-emerald-600/65 px-3 py-2 text-xs text-white">
                      <div>{testReply.reply}</div>
                      <div className="mt-1 text-[10px] font-semibold text-emerald-200">{testReply.source}</div>
                    </div>
                  </div>
                )}
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-black/25 p-2.5 text-[10.5px] text-emerald-100/80">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span>
                    Exact same Brain Prompt, Rules &amp; Knowledge Base run live whenever a customer texts {activeAccount.name} on WhatsApp!
                  </span>
                </div>
              </div>
            </div>
          )}

          {navTab === 'meet_calendar' && (
            <GoogleMeetCalendarPanel
              guideLanguage={guideLanguage}
              companyName={activeAccount.name}
            />
          )}

          {(navTab === 'agreement' || navTab === 'catalog' || navTab === 'quotation' || navTab === 'invoice') && (
            <BusinessDocsSuite
              mode={navTab}
              business={activeBusiness}
              guideLanguage={guideLanguage}
              onSwitchMode={(next) => setNavTab(next)}
            />
          )}
        </div>
      </div>

      {/* ==================== ADD / EDIT / RENAME COMPANY MODAL ==================== */}
      {accountModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveAccountModal}
            className="wa-glass-card w-full max-w-md space-y-3 rounded-2xl p-5"
          >
            <div className="flex items-center justify-between">
              <h3 className="wa-text-gradient text-base font-extrabold">
                {accountModal.mode === 'add' ? 'Add New Company / WhatsApp' : 'Edit & Rename Company'}
              </h3>
              <button type="button" onClick={() => setAccountModal(null)} className="rounded-lg p-1 text-emerald-100/80 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">Company Name *</label>
              <input
                required
                autoFocus
                placeholder="e.g. BISWAZ Modular"
                value={accountModal.name}
                onChange={(e) => setAccountModal({ ...accountModal, name: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">Business Category / Main Service</label>
              <input
                placeholder="e.g. Modular Kitchen Design & Installation"
                value={accountModal.category}
                onChange={(e) => setAccountModal({ ...accountModal, category: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">Location / Service Area</label>
              <input
                placeholder="e.g. Kolkata, West Bengal"
                value={accountModal.location}
                onChange={(e) => setAccountModal({ ...accountModal, location: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">Tagline / Main USP</label>
              <input
                placeholder="e.g. Your Dream Kitchen, Designed Around Your Lifestyle and Budget."
                value={accountModal.tagline}
                onChange={(e) => setAccountModal({ ...accountModal, tagline: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">WhatsApp Phone (optional note)</label>
              <input
                placeholder="e.g. +91 70015 37834"
                value={accountModal.phone}
                onChange={(e) => setAccountModal({ ...accountModal, phone: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-emerald-100/85">Official Website URL</label>
              <input
                type="url"
                placeholder="https://biswaz-modular.vercel.app/"
                value={accountModal.website}
                onChange={(e) => setAccountModal({ ...accountModal, website: e.target.value })}
                className="w-full rounded-xl border border-emerald-200/30 bg-black/30 px-3 py-2 text-xs text-white focus:border-emerald-300 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAccountModal(null)}
                className="rounded-xl border border-emerald-200/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="wa-wave-btn rounded-xl px-4 py-2 text-xs font-extrabold"
              >
                {accountModal.mode === 'add' ? 'Create Company & QR Slot' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
