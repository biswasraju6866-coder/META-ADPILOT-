import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderKanban,
  Gauge,
  Globe,
  Home,
  Layers,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeft,
  PanelRight,
  Repeat,
  Save,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AdCopyLanguage,
  BusinessGoal,
  BusinessProfile,
  CurrencyCode,
  GuideLanguage,
  SavedBusinessRecord,
  SavedCampaignRecord,
} from '../types/campaign';
import { tr } from '../data/presets';
import {
  ASPECT_RATIO_OPTIONS,
  BUDGET_STRATEGIES,
  CONTENT_STRATEGIES,
  RETARGETING_LAYERS,
  type AdAspectRatioId,
  type RetargetingLayerId,
  type StrategySelection,
} from '../data/marketingStrategies';
import { LanguageSelector } from './LanguageSelector';
import { FOREIGN_LANGUAGES, INDIAN_LANGUAGES, SUPPORTED_LANGUAGES } from '../data/languages';
import { appendVoiceText, useVoiceTyping } from '../hooks/useVoiceTyping';
import { safeParseJsonResponse } from '../utils/safeFetchJson';
import { normalizeStrategySelection } from '../utils/normalizePlan';
import { AiGenerationProgressModal } from './AiGenerationProgressModal';
import { computeElapsedDays, getSuggestedStageDay } from '../utils/postPublishRequirements';
import { SavedBusinessesBar } from './SavedBusinessesBar';
import { speakGuideNow } from '../utils/voiceBus';
import { StrategyBrainPanel } from './StrategyBrainPanel';
import {
  loadLearnedStrategies,
  matchLearnedStrategiesToBusiness,
  saveLearnedStrategies,
} from '../types/strategyBrain';

interface BusinessIntakeFormProps {
  initialProfile: BusinessProfile;
  onChangeProfile?: (profile: BusinessProfile) => void;
  guideLanguage: GuideLanguage;
  onGuideLanguageChange: (lang: GuideLanguage) => void;
  onGenerate: (profile: BusinessProfile) => Promise<void>;
  isGenerating: boolean;
  errorMessage: string | null;
  savedBusinesses: SavedBusinessRecord[];
  activeBusinessId: string | null;
  onLoadBusiness: (record: SavedBusinessRecord) => void;
  onSaveBusiness: (profile: BusinessProfile, options?: { id?: string; label?: string }) => SavedBusinessRecord;
  onDeleteBusiness: (id: string) => void;
  onImportBusinesses: (records: SavedBusinessRecord[]) => number;
  savedCampaigns: SavedCampaignRecord[];
  onLoadSaved: (record: SavedCampaignRecord) => void;
  onOpenSavedPublish?: (record: SavedCampaignRecord) => void;
  onOpenSavedTracker?: (record: SavedCampaignRecord) => void;
  onDeleteSaved: (id: string) => void;
}

type BriefSectionId =
  | 'overview'
  | 'business'
  | 'audience'
  | 'budget'
  | 'strategy'
  | 'score'
  | 'saved';

type DockSide = 'left' | 'right';

const GOAL_OPTIONS: Array<{
  id: BusinessGoal;
  labelBn: string;
  labelHi: string;
  labelEn: string;
  metaTarget: string;
  icon: typeof Target;
}> = [
  { id: 'leads', labelBn: 'লিড / ফর্ম / কল পাওয়া', labelHi: 'लीड / फॉर्म / कॉल पाना', labelEn: 'Get Leads & Calls', metaTarget: 'Leads', icon: Target },
  { id: 'sales', labelBn: 'প্রোডাক্ট বিক্রি করা', labelHi: 'प्रोडक्ट बेचना (Sales)', labelEn: 'Product Sales', metaTarget: 'Sales', icon: ShoppingBag },
  { id: 'messages', labelBn: 'WhatsApp / মেসেজ পাওয়া', labelHi: 'WhatsApp / मैसेज पाना', labelEn: 'WhatsApp / Messages', metaTarget: 'Engagement', icon: MessageSquare },
  { id: 'traffic', labelBn: 'ওয়েবসাইট ভিজিটর আনা', labelHi: 'वेबसाइट विज़िटर लाना', labelEn: 'Website Traffic', metaTarget: 'Traffic', icon: Globe },
  { id: 'awareness', labelBn: 'ব্র্যান্ড প্রচার ও রিচ', labelHi: 'ब्रांड प्रचार और रीच', labelEn: 'Brand Awareness', metaTarget: 'Awareness', icon: Megaphone },
  { id: 'app_installs', labelBn: 'অ্যাপ ইনস্টল বাড়ানো', labelHi: 'ऐप इंस्टॉल बढ़ाना', labelEn: 'App Installs', metaTarget: 'App promotion', icon: Smartphone },
];

const NAV_STORAGE_SIDE_KEY = 'adpilot_brief_rail_side_v1';
const NAV_STORAGE_EXPANDED_KEY = 'adpilot_brief_rail_expanded_v1';

function AdPilotMonogram() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-white"
    >
      <path
        d="M5.5 4.25L12 19.75L18.5 4.25H14.6L12 11.2L9.4 4.25H5.5Z"
        fill="currentColor"
      />
      <circle cx="12" cy="5.2" r="1.75" fill="#38BDF8" />
    </svg>
  );
}

const INPUT_CLASS =
  'w-full rounded-xl border border-white/[0.16] bg-[#0B3C96]/85 px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#BFDBFE]/75 transition-colors focus:border-[#34D399]/80 focus:bg-[#185AC0] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25';

export function BusinessIntakeForm({
  initialProfile,
  onChangeProfile,
  guideLanguage,
  onGuideLanguageChange,
  onGenerate,
  isGenerating,
  errorMessage,
  savedBusinesses,
  activeBusinessId,
  onLoadBusiness,
  onSaveBusiness,
  onDeleteBusiness,
  onImportBusinesses,
  savedCampaigns,
  onLoadSaved,
  onOpenSavedPublish,
  onOpenSavedTracker,
  onDeleteSaved,
}: BusinessIntakeFormProps) {
  const [form, setForm] = useState<BusinessProfile>(initialProfile);
  const formRef = useRef<BusinessProfile>(initialProfile);
  const [voiceField, setVoiceField] = useState<keyof BusinessProfile | null>(null);
  const [strategyOpen, setStrategyOpen] = useState(false);
  const [isRecommendingStrategy, setIsRecommendingStrategy] = useState(false);
  const [strategyRecError, setStrategyRecError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<BriefSectionId>('overview');
  const [justSavedMsg, setJustSavedMsg] = useState<string | null>(null);

  const [railSide, setRailSide] = useState<DockSide>(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_SIDE_KEY);
      return saved === 'right' ? 'right' : 'left';
    } catch {
      return 'left';
    }
  });

  const [railExpanded, setRailExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_EXPANDED_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const voiceTyping = useVoiceTyping();
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  useEffect(() => {
    formRef.current = initialProfile;
    setForm(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_STORAGE_SIDE_KEY, railSide);
    } catch {
      // ignore storage errors
    }
  }, [railSide]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_STORAGE_EXPANDED_KEY, String(railExpanded));
    } catch {
      // ignore storage errors
    }
  }, [railExpanded]);

  useEffect(() => {
    const ids: BriefSectionId[] = [
      'overview',
      'business',
      'audience',
      'budget',
      'strategy',
      'score',
      'saved',
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-brief-section') as BriefSectionId | null;
          if (id && ids.includes(id)) {
            setActiveSection(id);
          }
        }
      },
      { rootMargin: '-18% 0px -55% 0px', threshold: [0.15, 0.4, 0.7] }
    );

    ids.forEach((id) => {
      const el = document.getElementById(`brief-sec-${id}`);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: BriefSectionId) => {
    setActiveSection(id);
    const el = document.getElementById(`brief-sec-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const strategy: StrategySelection = normalizeStrategySelection(form.strategySelection);
  const isAiAutoMode = strategy.mode !== 'manual';

  const updateField = <K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) => {
    const next = { ...formRef.current, [key]: value };
    formRef.current = next;
    setForm(next);
    onChangeProfile?.(next);
  };

  const updateStrategy = (patch: Partial<StrategySelection>, markManual = true) => {
    const current = normalizeStrategySelection(formRef.current.strategySelection);
    updateField(
      'strategySelection',
      normalizeStrategySelection({
        ...current,
        ...patch,
        mode: markManual ? 'manual' : (patch.mode ?? current.mode ?? 'ai_auto'),
      })
    );
  };

  const handleAiRecommendStrategy = async () => {
    const current = formRef.current;
    if (!current.productOrService.trim() && !current.companyName.trim()) {
      setStrategyRecError(
        L(
          'আগে উপরে আপনার কোম্পানি বা প্রোডাক্ট/সার্ভিসের নাম লিখুন, তাহলে AI আপনার ব্যবসার জন্য সেরা স্ট্র্যাটেজি বেছে দেবে।',
          'पहले ऊपर कंपनी या प्रोडक्ट/सर्विस लिखें, ताकि AI आपके बिज़नेस के लिए बेस्ट स्ट्रैटेजी चुन सके।',
          'Enter your company or product/service above first so AI can pick the best strategy.'
        )
      );
      return;
    }
    setIsRecommendingStrategy(true);
    setStrategyRecError(null);
    try {
      const savedLearned = loadLearnedStrategies();
      const matched = matchLearnedStrategiesToBusiness(savedLearned, {
        ...current,
        guideLanguage,
      });
      const response = await fetch('/api/agent/recommend-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          guideLanguage,
          learnedStrategies: matched.map((m) => m.strategy),
        }),
      });
      const parsed = await safeParseJsonResponse<{ recommendation?: StrategySelection }>(
        response,
        'Could not recommend strategy right now.'
      );
      if (!parsed.ok || !parsed.data?.recommendation) {
        throw new Error(parsed.error || 'Could not recommend strategy right now.');
      }
      if (matched.length > 0) {
        const matchedIds = new Set(matched.map((m) => m.strategy.id));
        saveLearnedStrategies(
          savedLearned.map((s) =>
            matchedIds.has(s.id) ? { ...s, timesApplied: s.timesApplied + 1 } : s
          )
        );
      }
      updateField('strategySelection', normalizeStrategySelection(parsed.data.recommendation));
    } catch (err) {
      setStrategyRecError(
        err instanceof Error ? err.message : 'Could not recommend strategy right now.'
      );
    } finally {
      setIsRecommendingStrategy(false);
    }
  };

  const toggleAspectRatio = (id: AdAspectRatioId) => {
    const exists = strategy.aspectRatios.includes(id);
    const next = exists
      ? strategy.aspectRatios.length > 1
        ? strategy.aspectRatios.filter((r) => r !== id)
        : strategy.aspectRatios
      : [...strategy.aspectRatios, id];
    updateStrategy({ aspectRatios: next }, true);
  };

  const toggleRetargetingLayer = (id: RetargetingLayerId) => {
    const exists = strategy.retargetingLayers.includes(id);
    const next = exists
      ? strategy.retargetingLayers.filter((r) => r !== id)
      : [...strategy.retargetingLayers, id];
    updateStrategy({ retargetingLayers: next }, true);
  };

  const handleSaveFromForm = (saveAsNew = false) => {
    const current = formRef.current;
    if (!current.companyName.trim() || !current.productOrService.trim()) {
      setJustSavedMsg(
        L(
          'আগে কোম্পানির নাম ও প্রোডাক্ট/সার্ভিস লিখুন',
          'पहले कंपनी का नाम और प्रोडक्ट/सर्विस लिखें',
          'Enter company name & product/service first'
        )
      );
      window.setTimeout(() => setJustSavedMsg(null), 2600);
      return;
    }
    const existing =
      !saveAsNew && activeBusinessId
        ? savedBusinesses.find((b) => b.id === activeBusinessId)
        : undefined;
    const saved = onSaveBusiness(
      { ...current, guideLanguage },
      { id: existing?.id, label: existing?.label }
    );
    const msg = existing
      ? L(
          `"${saved.profile.companyName}" আপডেট সেভ হয়েছে ✓`,
          `"${saved.profile.companyName}" अपडेट सेव हुआ ✓`,
          `Updated "${saved.profile.companyName}" ✓`
        )
      : L(
          `"${saved.profile.companyName}" পার্মানেন্টলি সেভ হয়েছে ✓`,
          `"${saved.profile.companyName}" स्थायी रूप से सेव हुआ ✓`,
          `Saved "${saved.profile.companyName}" ✓`
        );
    setJustSavedMsg(msg);
    speakGuideNow(msg, { key: `form-biz-save-${Date.now()}`, force: false });
    window.setTimeout(() => setJustSavedMsg(null), 2800);
  };

  const micPressStartRef = useRef<number | null>(null);

  const startVoiceForField = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation',
    holdMode: boolean
  ) => {
    const baseText = String(formRef.current[field] || '').trim();
    setVoiceField(field);
    voiceTyping.startListening({
      language: guideLanguage,
      holdMode,
      onInterim: (interim) => {
        const nextVal = appendVoiceText(baseText, interim);
        const next = { ...formRef.current, [field]: nextVal };
        formRef.current = next;
        setForm(next);
        onChangeProfile?.(next);
      },
      onFinal: (transcript) => {
        setVoiceField(null);
        const nextVal = appendVoiceText(baseText, transcript);
        const next = { ...formRef.current, [field]: nextVal };
        formRef.current = next;
        setForm(next);
        onChangeProfile?.(next);
      },
      onCancel: () => {
        setVoiceField(null);
      },
    });
  };

  const handleFieldMicPointerDown = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation'
  ) => {
    if (voiceTyping.isListening && voiceField === field) {
      micPressStartRef.current = null;
      voiceTyping.stopListening();
      setVoiceField(null);
      return;
    }
    micPressStartRef.current = Date.now();
    startVoiceForField(field, true);
  };

  const handleFieldMicPointerUp = () => {
    const startedAt = micPressStartRef.current;
    if (startedAt === null) return;
    micPressStartRef.current = null;
    const heldMs = Date.now() - startedAt;
    if (heldMs >= 420) {
      voiceTyping.stopListening();
    } else {
      voiceTyping.setHoldMode(false);
    }
  };

  const renderFieldMicButton = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation'
  ) => {
    const active = voiceTyping.isListening && voiceField === field;
    const busy = voiceTyping.isTranscribing && voiceField === field;
    return (
      <button
        type="button"
        onPointerDown={() => handleFieldMicPointerDown(field)}
        onPointerUp={handleFieldMicPointerUp}
        onPointerCancel={handleFieldMicPointerUp}
        title={L('ক্লিক করে বা চেপে ধরে মুখে বলুন', 'क्लिक करके या दबाए रखकर बोलें', 'Click or press-and-hold to voice type')}
        className={`ml-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
          active
            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
            : 'border-white/[0.1] bg-white/[0.04] text-[#D4D4D8] hover:border-[#38BDF8]/60 hover:bg-[#38BDF8]/15 hover:text-white'
        }`}
      >
        {busy ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : active ? (
          <MicOff className="h-3 w-3" />
        ) : (
          <Mic className="h-3 w-3" />
        )}
        <span>{active ? L('শুনছি...', 'सुन रहा...', 'Listening') : L('বলুন', 'बोलें', 'Voice')}</span>
      </button>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.productOrService.trim()) return;
    await onGenerate({ ...form, guideLanguage });
  };

  const scoreChecks = [
    { ok: Boolean(form.companyName.trim()), label: L('কোম্পানির নাম', 'कंपनी का नाम', 'Business name') },
    { ok: Boolean(form.productOrService.trim()), label: L('প্রোডাক্ট / সার্ভিস', 'प्रोडक्ट / सर्विस', 'Product or service') },
    { ok: Boolean(form.keyOffer.trim()), label: L('অফার / USP', 'ऑफर / USP', 'Key offer / USP') },
    { ok: Boolean(form.targetAudience.trim()), label: L('টার্গেট অডিয়েন্স', 'टारगेट ऑडियंस', 'Target audience') },
    { ok: Boolean(form.targetLocation.trim()), label: L('লোকেশন', 'लोकेशन', 'Target location') },
    { ok: Number(form.dailyBudget) > 0, label: L('দৈনিক বাজেট', 'दैनिक बजट', 'Daily budget') },
    { ok: Boolean(form.strategySelection?.aiRationale), label: L('AI স্ট্র্যাটেজি চেক', 'AI स्ट्रैटेजी चेक', 'AI strategy check') },
  ];
  const score = Math.round((scoreChecks.filter((c) => c.ok).length / scoreChecks.length) * 100);
  const dailyBudgetNum = Math.max(0, Number(form.dailyBudget) || 0);
  const monthlyBudgetNum = dailyBudgetNum * 30;
  const tierName =
    dailyBudgetNum < 450
      ? 'Starter · 1C / 2AS / 6 Ads'
      : dailyBudgetNum < 1200
        ? 'Growth · 2C / 3AS / 9 Ads'
        : 'Scale · 2C / 4AS / 12 Ads';

  const howItWorksSteps =
    guideLanguage === 'bn'
      ? [
          'আসল Meta Ads Manager-এর মতো হুবহু ড্যাশবোর্ডে "+ Create" থেকে শুরু করে "Publish" পর্যন্ত প্রতিটি স্ক্রিন দেখানো হবে।',
          'কোন Objective সিলেক্ট করবেন, কী নাম দেবেন, কোন Location ও Interest বসাবেন—সব এজেন্ট আগে থেকেই তৈরি করে দেবে।',
          'প্রতিটি ঘরের পাশে "কপি করুন" বাটন থাকবে—ক্লিক করে সরাসরি আপনার আসল Meta Ads-এ পেস্ট করে দিন।',
          'শেষে আপনার অ্যাড Facebook ও Instagram ফিডে কেমন দেখাবে তার লাইভ প্রিভিউ এবং ফাইনাল চেকলিস্ট পাবেন।',
        ]
      : guideLanguage === 'hi'
        ? [
            'असली Meta Ads Manager की तरह डैशबोर्ड में "+ Create" से लेकर "Publish" तक हर स्क्रीन स्टेप-बाय-स्टेप दिखाई जाएगी।',
            'कौन सा Objective चुनना है, क्या नाम लिखना है, कौन सा Location और Interest डालना है—सब एजेंट पहले से तैयार देगा।',
            'हर बॉक्स के पास "कॉपी करें" बटन होगा—यहाँ से कॉपी करके सीधे असली Meta Ads Manager में पेस्ट कर दें।',
            'अंत में Facebook और Instagram फीड पर आपका ऐड कैसा दिखेगा उसका लाइव प्रीव्यू और फाइनल चेकलिस्ट मिलेगी।',
          ]
        : [
            'Walk through an interactive mirror of Meta Ads Manager from "+ Create" all the way to "Publish".',
            'Every screen pre-fills your recommended Objective, Campaign Name, Budget, Audience Interests, and Ad Copy.',
            'Click "Copy" beside any field and paste directly into your real adsmanager.facebook.com tab.',
            'Preview how your ad looks on Facebook & Instagram Feeds, then follow the final launch checklist.',
          ];

  const navGroupPrimary: Array<{ id: BriefSectionId; label: string; icon: typeof Home }> = [
    { id: 'overview', label: L('ওভারভিউ', 'ओवरव्यू', 'Overview'), icon: Home },
    { id: 'business', label: L('ব্যবসা ও অফার', 'बिज़नेस व ऑफर', 'Business'), icon: Briefcase },
  ];

  const navGroupSetup: Array<{ id: BriefSectionId; label: string; icon: typeof Target; count?: number }> = [
    { id: 'audience', label: L('অডিয়েন্স ও লক্ষ্য', 'ऑडियंस व लक्ष्य', 'Audience'), icon: Users },
    { id: 'budget', label: L('বাজেট ও ভাষা', 'बजट व भाषा', 'Budget & Copy'), icon: Wallet },
    { id: 'strategy', label: L('AI স্ট্র্যাটেজি', 'AI स्ट्रैटेजी', 'AI Strategy'), icon: Layers },
    { id: 'score', label: L('স্কোর ও গাইড', 'स्कोर व गाइड', 'Score'), icon: Gauge },
    { id: 'saved', label: L('সেভড ক্যাম্পেইন', 'सेव्ड कैंपेन', 'Saved'), icon: FolderKanban, count: savedCampaigns.length },
  ];

  const renderNavItem = (item: { id: BriefSectionId; label: string; icon: typeof Home; count?: number }) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => scrollToSection(item.id)}
        title={item.label}
        aria-current={isActive ? 'location' : undefined}
        className={`group relative flex w-full items-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/75 ${
          railExpanded
            ? 'h-11 justify-between rounded-full px-3.5'
            : 'mx-auto h-11 w-11 justify-center rounded-full'
        } ${
          isActive
            ? 'canva-wave-pill font-semibold'
            : 'border border-transparent text-[#A1A1AA] hover:bg-white/[0.04] hover:text-white'
        }`}
      >
        {/* Active vertical edge indicator notch matching reference aesthetic */}
        {isActive && (
          <span
            aria-hidden="true"
            className={`absolute top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-[#38BDF8] via-[#38BDF8] to-[#34D399] shadow-[0_0_12px_rgba(0,196,204,0.95)] ${
              railSide === 'left'
                ? railExpanded
                  ? '-left-3'
                  : '-left-2.5'
                : railExpanded
                  ? '-right-3'
                  : '-right-2.5'
            }`}
          />
        )}

        <span className="flex min-w-0 items-center gap-3">
          <Icon
            strokeWidth={1.75}
            className={`h-[19px] w-[19px] shrink-0 transition-colors ${
              isActive ? 'text-white drop-shadow-[0_0_8px_rgba(0,196,204,0.75)]' : 'text-[#A1A1AA] group-hover:text-white'
            }`}
          />
          {railExpanded && (
            <span className="truncate text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap">
              {item.label}
            </span>
          )}
        </span>

        {railExpanded && typeof item.count === 'number' && item.count > 0 && (
          <span className="font-mono-num ml-2 inline-flex h-5 min-w-[22px] items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] px-1.5 text-[11px] font-medium text-[#D4D4D8]">
            {item.count}
          </span>
        )}
      </button>
    );
  };

  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - score / 100);

  return (
    <div
      className="relative min-h-full w-full overflow-x-clip bg-transparent text-[#F8FAFC]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 62% 46% at 62% -8%, rgba(0, 196, 204, 0.14), transparent 68%), radial-gradient(ellipse 50% 42% at 14% 12%, rgba(37, 99, 235, 0.12), transparent 64%), radial-gradient(ellipse 46% 36% at 88% 85%, rgba(16, 185, 129, 0.09), transparent 65%)',
      }}
    >
      {/* Mobile / Tablet Compact Floating Section Rail (kept lean under 15% height) */}
      <div className="sticky top-2 z-30 mx-3 mb-3 lg:hidden">
        <nav
          aria-label="Brief sections"
          className="flex items-center gap-1 overflow-x-auto rounded-full border border-white/[0.16] bg-[#0E3B82]/90 px-2 py-1.5 shadow-[0_12px_32px_rgba(11, 50, 112,0.4)] backdrop-blur-xl"
        >
          {[...navGroupPrimary, ...navGroupSetup].map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? 'border border-[#38BDF8]/65 bg-gradient-to-r from-[#2563EB]/25 via-[#38BDF8]/18 to-[#10B981]/18 text-white shadow-[0_0_16px_rgba(0,196,204,0.28)]'
                    : 'border border-transparent text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mx-auto flex max-w-[1440px] items-start gap-6 px-4 py-5 sm:px-6 lg:gap-8 lg:px-7 lg:py-7">
        {/* Floating Obsidian Sidebar Rail (Left or Right Dockable, Collapsible Capsule) */}
        <aside
          aria-label="Business brief navigation"
          className={`sticky top-5 z-20 hidden shrink-0 self-start lg:block ${
            railSide === 'right' ? 'order-2' : 'order-1'
          }`}
        >
          <div
            className={`left-scrollbar left-scrollbar-thin relative flex max-h-[calc(100vh-110px)] flex-col overflow-y-auto border border-white/[0.16] bg-[#0E3B82]/88 shadow-[0_24px_60px_rgba(11, 50, 112,0.42),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl transition-all duration-200 ${
              railExpanded
                ? 'w-[242px] rounded-[28px] px-3.5 py-5'
                : 'w-[70px] rounded-[35px] px-2 py-5'
            }`}
          >
            {/* Brand Lockup */}
            <button
              type="button"
              onClick={() => scrollToSection('overview')}
              className={`mb-5 flex items-center gap-2.5 px-1.5 text-left transition-opacity hover:opacity-90 ${
                railExpanded ? 'justify-start' : 'justify-center'
              }`}
            >
              <AdPilotMonogram />
              {railExpanded && (
                <span className="text-[15px] font-semibold tracking-[-0.02em] text-white whitespace-nowrap">
                  AdPilot Brief
                </span>
              )}
            </button>

            {/* Group 1: Overview & Identity */}
            <div className="space-y-1.5">{navGroupPrimary.map(renderNavItem)}</div>

            <div className="my-4 h-px w-full bg-white/[0.07]" />

            {/* Group 2: Campaign Setup Sections */}
            <div className="space-y-1.5">{navGroupSetup.map(renderNavItem)}</div>

            <div className="my-4 h-px w-full bg-white/[0.07]" />

            {/* Group 3: Real Dock Controls (Collapse/Expand & Left/Right Flip) */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setRailSide((prev) => (prev === 'left' ? 'right' : 'left'))}
                title={
                  railSide === 'left'
                    ? L('মেনু ডান দিকে নিন', 'मेनू दाईं ओर ले जाएं', 'Move panel to right side')
                    : L('মেনু বাম দিকে নিন', 'मेनू बाईं ओर ले जाएं', 'Move panel to left side')
                }
                className={`flex w-full items-center gap-3 rounded-full border border-transparent text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-white ${
                  railExpanded ? 'h-10 justify-start px-3.5' : 'mx-auto h-10 w-10 justify-center'
                }`}
              >
                {railSide === 'left' ? (
                  <PanelRight className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                ) : (
                  <PanelLeft className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                )}
                {railExpanded && (
                  <span className="truncate text-[13px] font-medium whitespace-nowrap">
                    {railSide === 'left'
                      ? L('ডান দিকে নিন', 'दाईं ओर रखें', 'Dock Right')
                      : L('বাম দিকে নিন', 'बाईं ओर रखें', 'Dock Left')}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setRailExpanded((prev) => !prev)}
                title={
                  railExpanded
                    ? L('মেনু ছোট করুন', 'मेनू छोटा करें', 'Collapse rail')
                    : L('মেনু বড় করুন', 'मेनू बड़ा करें', 'Expand rail')
                }
                className={`flex w-full items-center gap-3 rounded-full border border-transparent text-[#A1A1AA] transition-colors hover:bg-white/[0.04] hover:text-white ${
                  railExpanded ? 'h-10 justify-start px-3.5' : 'mx-auto h-10 w-10 justify-center'
                }`}
              >
                <SlidersHorizontal className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                {railExpanded && (
                  <span className="truncate text-[13px] font-medium whitespace-nowrap">
                    {L('মেনু ছোট করুন', 'कॉम्पैक्ट रेल', 'Compact Rail')}
                  </span>
                )}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Brief Workspace */}
        <div
          className={`min-w-0 flex-1 space-y-8 ${
            railSide === 'right' ? 'order-1' : 'order-2'
          }`}
        >
          {/* Section 0: Header & Quick Presets */}
          <section
            id="brief-sec-overview"
            data-brief-section="overview"
            className="scroll-mt-6 space-y-6"
          >
            <div className="flex flex-col justify-between gap-5 border-b border-white/[0.07] pb-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="bg-gradient-to-r from-[#38BDF8] via-[#38BDF8] to-[#34D399] bg-clip-text text-xs font-semibold tracking-wide text-transparent">
                  {L(
                    'নতুনদের জন্য ধাপে ধাপে Meta Ads গাইড',
                    'नए यूज़र्स के लिए स्टेप-बाय-स्टेप Meta Ads गाइड',
                    'Step-by-step Meta Ads Campaign Brief'
                  )}
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-[34px] sm:leading-[1.15] [text-wrap:balance]">
                  {L(
                    'প্রথমে আপনার ব্যবসা সম্পর্কে এজেন্টকে বলুন',
                    'पहले अपने बिज़नेस के बारे में एजेंट को बताएं',
                    'Tell the Agent about your business first'
                  )}
                </h1>
                <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#A1A1AA]">
                  {L(
                    'আপনার কোম্পানি, প্রোডাক্ট, অডিয়েন্স ও লোকেশন জানালে এজেন্ট আসল Meta Ads Manager-এর মতো হুবহু প্রতিটি ধাপ সাজিয়ে দেবে।',
                    'अपनी कंपनी, प्रोडक्ट, ऑडियंस और लोकेशन बताएं—एजेंट असली Meta Ads Manager की तरह हर स्टेप तैयार कर देगा।',
                    'Enter your company, offer, audience, and budget to generate an exact Meta Ads Manager walkthrough ready to copy and paste.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
                <LanguageSelector
                  value={guideLanguage}
                  onChange={(lang) => {
                    onGuideLanguageChange(lang);
                    updateField('guideLanguage', lang);
                  }}
                  ariaLabel="Guide language"
                />
              </div>
            </div>

            {/* Permanent Saved Businesses Vault (No Demo Presets) */}
            <SavedBusinessesBar
              guideLanguage={guideLanguage}
              businesses={savedBusinesses}
              activeBusinessId={activeBusinessId}
              currentForm={form}
              onLoadBusiness={onLoadBusiness}
              onSaveBusiness={onSaveBusiness}
              onDeleteBusiness={onDeleteBusiness}
              onImportBusinesses={onImportBusinesses}
            />
          </section>

          {/* Main 2-Column Workspace Grid */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
            {/* Primary Structured Form */}
            <form
              onSubmit={handleSubmit}
              className="overflow-hidden rounded-[24px] border border-white/[0.16] bg-[#124899]/82 shadow-[0_24px_60px_rgba(11, 50, 112,0.34)] backdrop-blur-xl xl:col-span-8"
            >
              {/* 01. Business Identity */}
              <div
                id="brief-sec-business"
                data-brief-section="business"
                className="scroll-mt-6 p-6 sm:p-7"
              >
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold tracking-[-0.01em] text-white">
                      {L('01. ব্যবসা ও অফারের পরিচিতি', '01. बिज़नेस और ऑफर की जानकारी', '01. Business & Offer Identity')}
                    </h2>
                    <p className="mt-1 text-xs text-[#C8E4EC]">
                      {L(
                        'কোম্পানির নাম, ফেসবুক পেজ এবং আপনি কী বিক্রি করছেন তা পরিষ্কারভাবে লিখুন।',
                        'कंपनी का नाम, Facebook पेज और आप क्या बेच रहे हैं, साफ लिखें।',
                        'Share your brand name, Facebook Page, core product or service, and main offer.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeBusinessId && savedBusinesses.some((b) => b.id === activeBusinessId) ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSaveFromForm(false)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-400/55 bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500 hover:text-[#0B3C96] whitespace-nowrap"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>{L('আপডেট সেভ করুন', 'अपडेट सेव करें', 'Save Changes')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveFromForm(true)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.18] bg-[#0B3C96]/85 px-3 text-xs font-medium text-[#D8EEF5] transition-colors hover:border-[#5EEAD4]/60 hover:text-white whitespace-nowrap"
                        >
                          <span>{L('নতুন হিসেবে সেভ', 'नए रूप में सेव', 'Save as New')}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSaveFromForm(true)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#5EEAD4]/55 bg-[#38BDF8]/18 px-3 text-xs font-semibold text-[#E0F9FA] transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96] whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{L('ব্যবসাটি সেভ করে রাখুন', 'बिज़नेस सेव करें', 'Save Business')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {justSavedMsg && (
                  <div className="mb-4 rounded-xl border border-emerald-400/45 bg-emerald-500/18 px-3.5 py-2 text-xs font-semibold text-emerald-100">
                    {justSavedMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div data-voice-zone="intake-company">
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                      <Building2 className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>{L('কোম্পানি বা ব্যবসার নাম *', 'कंपनी या बिज़नेस का नाम *', 'Company / Brand Name *')}</span>
                      {renderFieldMicButton('companyName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.companyName}
                      onChange={(e) => updateField('companyName', e.target.value)}
                      placeholder={L(
                        'যেমন: জবওয়ালা, আরণ্যক বুটিক...',
                        'जैसे: Jobwala, Aranyak Boutique...',
                        'e.g. Jobwala, Aranyak Boutique...'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div data-voice-zone="intake-page">
                    <label className="mb-2 block text-xs font-medium text-[#E4E4E7]">
                      {L('আপনার Facebook পেজের নাম', 'आपके Facebook पेज का नाम', 'Facebook Page Name')}
                    </label>
                    <input
                      type="text"
                      value={form.facebookPageName}
                      onChange={(e) => updateField('facebookPageName', e.target.value)}
                      placeholder={L(
                        'যেমন: জবওয়ালা (অ্যাড প্রিভিউতে দেখাবে)',
                        'जैसे: आपका ऑफिशियल Facebook पेज',
                        'e.g. Your Official Facebook Page'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2" data-voice-zone="intake-product">
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                      <span>
                        {L(
                          'আপনার প্রোডাক্ট বা সার্ভিস কী? *',
                          'आपका प्रोडक्ट या सर्विस क्या है? *',
                          'What product or service are you promoting? *'
                        )}
                      </span>
                      {renderFieldMicButton('productOrService')}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={form.productOrService}
                      onChange={(e) => updateField('productOrService', e.target.value)}
                      placeholder={L(
                        'সংক্ষেপে লিখুন বা "বলুন" ক্লিক করে মুখে বলুন আপনি কী বিক্রি করছেন বা কী সার্ভিস দিচ্ছেন...',
                        'संक्षेप में लिखें या "बोलें" पर क्लिक करके बोलें कि आप क्या बेच रहे हैं...',
                        'Briefly describe or voice-type what you sell or offer...'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2" data-voice-zone="intake-offer">
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                      <span>
                        {L(
                          'বিশেষ অফার / আকর্ষণ (ঐচ্ছিক)',
                          'खास ऑफर / USP (वैकल्पिक)',
                          'Special Offer / Unique Selling Point'
                        )}
                      </span>
                      {renderFieldMicButton('keyOffer')}
                    </label>
                    <input
                      type="text"
                      value={form.keyOffer}
                      onChange={(e) => updateField('keyOffer', e.target.value)}
                      placeholder={L(
                        'যেমন: ফ্রি রেজিস্ট্রেশন, ২০% ছাড়, ফ্রি হোম ডেলিভারি...',
                        'जैसे: फ्री रजिस्ट्रेशन, 20% छूट, फ्री होम डिलीवरी, फ्री डेमो क्लास...',
                        'e.g. Free consultation, 20% off first order, Free shipping...'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              <div className="h-px w-full bg-white/[0.07]" />

              {/* 02. Audience & Goal */}
              <div
                id="brief-sec-audience"
                data-brief-section="audience"
                className="scroll-mt-6 p-6 sm:p-7"
              >
                <div className="mb-5">
                  <h2 className="text-base font-semibold tracking-[-0.01em] text-white">
                    {L('02. অডিয়েন্স, লোকেশন ও মূল লক্ষ্য', '02. ऑडियंस, लोकेशन और लक्ष्य', '02. Audience, Location & Goal')}
                  </h2>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    {L(
                      'কাদের কাছে অ্যাড দেখাবেন, কোন শহরে দেখাবেন এবং আপনার মূল ফলাফল কী হবে তা বাছুন।',
                      'किन्हें ऐड दिखाना है, किस शहर में और आपका मुख्य लक्ष्य क्या है, चुनें।',
                      'Define who sees your ads, where they live, and the conversion outcome you want.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div data-voice-zone="intake-audience">
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                      <Users className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>{L('আপনার টার্গেট অডিয়েন্স কারা?', 'आपकी टारगेट ऑडियंस कौन है?', 'Target Audience')}</span>
                      {renderFieldMicButton('targetAudience')}
                    </label>
                    <input
                      type="text"
                      value={form.targetAudience}
                      onChange={(e) => updateField('targetAudience', e.target.value)}
                      placeholder={L(
                        'যেমন: ১৮-৩৫ বছর বয়সী চাকরিপ্রার্থী / কর্মজীবী নারী',
                        'जैसे: 18-35 साल के छात्र, नौकरी खोजने वाले या ग्राहक',
                        'e.g. Graduates aged 20-35, small business owners'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div data-voice-zone="intake-location">
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                      <MapPin className="h-3.5 w-3.5 text-[#A1A1AA]" />
                      <span>{L('কোন লোকেশনে অ্যাড চালাবেন?', 'किस लोकेशन में ऐड चलाना है?', 'Target Location')}</span>
                      {renderFieldMicButton('targetLocation')}
                    </label>
                    <input
                      type="text"
                      value={form.targetLocation}
                      onChange={(e) => updateField('targetLocation', e.target.value)}
                      placeholder={L(
                        'যেমন: Kolkata, Howrah, West Bengal বা Dhaka',
                        'जैसे: Delhi NCR, Mumbai, Jaipur, Kolkata, India',
                        'e.g. Kolkata, West Bengal or Delhi, India'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2" data-voice-zone="intake-goal">
                    <label className="mb-2.5 block text-xs font-medium text-[#E4E4E7]">
                      {L(
                        'এই অ্যাড থেকে আপনার মূল লক্ষ্য কী?',
                        'इस ऐड से आपका मुख्य लक्ष्य क्या है?',
                        'Primary Campaign Goal'
                      )}
                    </label>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {GOAL_OPTIONS.map((goal) => {
                        const Icon = goal.icon;
                        const active = form.goal === goal.id;
                        return (
                          <button
                            key={goal.id}
                            type="button"
                            onClick={() => updateField('goal', goal.id)}
                            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${
                              active
                                ? 'border-[#38BDF8]/70 bg-gradient-to-br from-[#2563EB]/24 via-[#38BDF8]/14 to-[#10B981]/14 text-white shadow-[0_0_20px_rgba(0,196,204,0.2)]'
                                : 'border-white/[0.07] bg-[#0B3C96]/85 text-[#D4D4D8] hover:border-white/[0.16] hover:bg-[#1D6CE0]'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${active ? 'text-[#2DD4BF]' : 'text-[#8E8E95]'}`}
                              strokeWidth={1.75}
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold">
                                {L(goal.labelBn, goal.labelHi, goal.labelEn)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#A1A1AA]">
                                {goal.metaTarget}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="h-px w-full bg-white/[0.07]" />

              {/* 03. Budget & Languages */}
              <div
                id="brief-sec-budget"
                data-brief-section="budget"
                className="scroll-mt-6 p-6 sm:p-7"
              >
                <div className="mb-5">
                  <h2 className="text-base font-semibold tracking-[-0.01em] text-white">
                    {L('03. বাজেট, যোগাযোগ ও অ্যাডের ভাষা', '03. बजट, संपर्क और ऐड की भाषा', '03. Budget, Contact & Languages')}
                  </h2>
                  <p className="mt-1 text-xs text-[#A1A1AA]">
                    {L(
                      'দৈনিক বাজেটের ওপর ভিত্তি করে প্রো ক্যাম্পেইন স্ট্রাকচার স্বয়ংক্রিয়ভাবে হিসাব হবে।',
                      'दैनिक बजट के आधार पर प्रो कैंपेन स्ट्रक्चर अपने-आप तय होगा।',
                      'Your daily spend determines how many campaigns, ad sets, and ads we recommend.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div data-voice-zone="intake-budget">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-[#E4E4E7]">
                        <Wallet className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        <span>{L('দৈনিক বাজেট', 'दैनिक बजट', 'Daily Budget')}</span>
                      </label>
                      <span className="font-mono-num text-[11px] text-[#A1A1AA]">
                        ≈ {form.currency} {monthlyBudgetNum.toLocaleString('en-US')}/mo
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <select
                        value={form.currency}
                        onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                        aria-label="Currency"
                        className="rounded-xl border border-white/[0.09] bg-[#0B3C96]/85 px-3 py-2.5 text-sm font-medium text-[#F4F4F5] focus:border-[#38BDF8]/80 focus:outline-none"
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="NPR">NPR (रू)</option>
                        <option value="BDT">BDT (৳)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="JPY">JPY (¥)</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={form.dailyBudget}
                        onChange={(e) => updateField('dailyBudget', Math.max(1, Number(e.target.value) || 0))}
                        className={`font-mono-num ${INPUT_CLASS}`}
                      />
                    </div>
                  </div>

                  <div data-voice-zone="intake-website">
                    <label className="mb-2 block text-xs font-medium text-[#E4E4E7]">
                      {L(
                        'ওয়েবসাইট লিংক বা WhatsApp / ফোন',
                        'वेबसाइट लिंक या WhatsApp / फ़ोन',
                        'Website URL or WhatsApp / Phone'
                      )}
                    </label>
                    <input
                      type="text"
                      value={form.websiteOrPhone}
                      onChange={(e) => updateField('websiteOrPhone', e.target.value)}
                      placeholder={L(
                        'না থাকলে ফাঁকা রাখুন (Instant Form ব্যবহার হবে)',
                        'नहीं है तो खाली छोड़ें (Instant Form सुझाया जाएगा)',
                        'Optional — leave blank for Instant Form'
                      )}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-3" data-voice-zone="intake-ad-lang">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="primary-ad-copy-lang"
                        className="text-xs font-medium text-[#E4E4E7]"
                      >
                        {L(
                          'অ্যাডের লেখা (Primary Text ও Headline) কোন ভাষায় চান?',
                          'ऐड का टेक्स्ट (Primary Text और Headline) किस भाषा में चाहिए?',
                          'Primary Ad Copy Language'
                        )}
                      </label>
                      <span className="text-[11px] text-[#A1A1AA]">
                        {L(
                          '১৩টি ভাষা · মাল্টি-ল্যাঙ্গুয়েজ সাপোর্ট',
                          '13 भाषाएँ · मल्टी-लैंग्वेज सपोर्ट',
                          '13 languages · Multi-language ads supported'
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <select
                          id="primary-ad-copy-lang"
                          value={form.adCopyLanguage}
                          onChange={(e) => updateField('adCopyLanguage', e.target.value as AdCopyLanguage)}
                          className="w-full rounded-xl border border-white/[0.09] bg-[#0B3C96]/85 px-3 py-2.5 text-xs font-medium text-[#F4F4F5] focus:border-[#38BDF8]/80 focus:outline-none"
                        >
                          <optgroup label="International / Foreign Languages" className="bg-[#0B3C96]/85">
                            {FOREIGN_LANGUAGES.map((lang) => (
                              <option key={lang.id} value={lang.id}>
                                {lang.id === 'en'
                                  ? 'English (Default)'
                                  : `${lang.nativeLabel} (${lang.englishName})`}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Indian & South Asian Languages" className="bg-[#0B3C96]/85">
                            {INDIAN_LANGUAGES.map((lang) => (
                              <option key={lang.id} value={lang.id}>
                                {lang.nativeLabel} ({lang.englishName})
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Mixed / Bilingual" className="bg-[#0B3C96]/85">
                            <option value="bilingual">Bilingual (Local + English Mix)</option>
                          </optgroup>
                        </select>
                      </div>

                      <div className="sm:col-span-7 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#0B3C96]/75 p-2">
                        {SUPPORTED_LANGUAGES.filter((l) => l.id !== form.adCopyLanguage).map((lang) => {
                          const extras = form.additionalAdLanguages ?? [];
                          const selected = extras.includes(lang.id);
                          return (
                            <button
                              key={lang.id}
                              type="button"
                              onClick={() => {
                                const nextExtras = selected
                                  ? extras.filter((x) => x !== lang.id)
                                  : [...extras, lang.id];
                                updateField('additionalAdLanguages', nextExtras);
                              }}
                              className={`rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                                selected
                                  ? 'border-[#38BDF8]/70 bg-gradient-to-r from-[#2563EB]/25 via-[#38BDF8]/18 to-[#10B981]/18 text-white'
                                  : 'border-white/[0.07] bg-white/[0.02] text-[#A1A1AA] hover:border-white/[0.16] hover:text-white'
                              }`}
                            >
                              {selected ? '✓ ' : '+ '}
                              {lang.nativeLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="h-px w-full bg-white/[0.07]" />

              {/* 04. AI Algorithm Strategy & Retargeting */}
              <div
                id="brief-sec-strategy"
                data-brief-section="strategy"
                className="scroll-mt-6 p-6 sm:p-7"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2 text-base font-semibold tracking-[-0.01em] text-white">
                      <span>
                        {L(
                          '04. AI Meta অ্যালগরিদম স্ট্র্যাটেজি',
                          '04. AI Meta एल्गोरिदम स्ट्रैटेजी',
                          '04. AI Meta Algorithm Strategy'
                        )}
                      </span>
                      <span className="text-xs font-normal text-[#A1A1AA]">·</span>
                      <span
                        className={`text-xs font-medium ${
                          isAiAutoMode ? 'text-emerald-400' : 'text-[#38BDF8]'
                        }`}
                      >
                        {isAiAutoMode
                          ? L('AI Auto চালু', 'AI Auto चालू', 'AI Auto')
                          : L('ম্যানুয়াল', 'मैनुअल', 'Manual')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                      {L(
                        'AI আপনার ব্যবসা ও বাজেট বিশ্লেষণ করে সেরা কন্টেন্ট ফরম্যাট, বাজেট পেসিং, সর্বোচ্চ কতদিন চালাবেন ও রিটার্গেটিং ঠিক করে দেবে।',
                        'AI आपके बिज़नेस और बजट का विश्लेषण कर बेस्ट कंटेंट, बजट, मैक्स डेज़ और रीटारगेटिंग तय करेगा।',
                        'Let AI match your business and daily spend to the best content concept, pacing, run duration, aspect ratios, and retargeting layers.'
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRecommendingStrategy}
                      onClick={handleAiRecommendStrategy}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-500 px-4 text-xs font-semibold text-[#042F2E] transition-colors hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {isRecommendingStrategy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{L('বিশ্লেষণ করছে...', 'चुन रहा है...', 'Analyzing...')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>
                            {strategy.aiRationale
                              ? L('আবার বাছুন', 'फिर चुनें', 'Re-run AI Pick')
                              : L('AI দিয়ে বাছুন', 'AI से चुनें', 'Let AI Pick')}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setStrategyOpen((prev) => !prev)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.03] px-3.5 text-xs font-medium text-[#E4E4E7] transition-colors hover:border-white/[0.24] hover:text-white whitespace-nowrap shrink-0"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>
                        {strategyOpen
                          ? L('লুকান', 'छुपाएं', 'Hide Options')
                          : L('কাস্টমাইজ', 'कस्टमाइज़', 'Customize')}
                      </span>
                      {strategyOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {strategyRecError && (
                  <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                    {strategyRecError}
                  </div>
                )}

                {strategy.aiRationale && (
                  <div className="mt-5 space-y-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {L(
                            'AI-র বাছাই করা সেরা স্ট্র্যাটেজি',
                            'AI की चुनी हुई बेस्ट स्ट्रैटेजी',
                            'Recommended Strategy'
                          )}
                        </span>
                      </div>
                      <span className="font-mono-num text-[11px] font-medium text-emerald-200/90">
                        {strategy.aiRationale.recommendedMaxRunDays}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-[#E4E4E7]">
                      {strategy.aiRationale.whyBestForThisBusiness}
                    </p>

                    <div className="grid grid-cols-1 gap-x-6 gap-y-4 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                      <div>
                        <div className="text-[11px] font-medium text-[#A1A1AA]">
                          {L('কন্টেন্ট স্ট্র্যাটেজি', 'कंटेंट स्ट्रैटेजी', 'Content Strategy')}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-white">
                          {(() => {
                            const c = CONTENT_STRATEGIES.find((x) => x.id === strategy.contentStrategy);
                            return c ? L(c.titleBn, c.titleHi, c.titleEn) : strategy.contentStrategy;
                          })()}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#B4B4BC]">
                          {strategy.aiRationale.contentReason}
                        </p>
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-[#A1A1AA]">
                          {L('বাজেট ও সময়কাল', 'बजट व ड्यूरेशन', 'Budget & Run Duration')}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-white">
                          {(() => {
                            const b = BUDGET_STRATEGIES.find((x) => x.id === strategy.budgetStrategy);
                            return b ? L(b.titleBn, b.titleHi, b.titleEn) : strategy.budgetStrategy;
                          })()}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#B4B4BC]">
                          {strategy.aiRationale.budgetReason}
                        </p>
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-[#A1A1AA]">
                          {L('সেরা অ্যাসপেক্ট রেশিও', 'बेस्ट एस्पेक्ट रेशियो', 'Aspect Ratios & Formats')}
                        </div>
                        <div className="mt-1 font-mono-num text-xs font-semibold text-white">
                          {ASPECT_RATIO_OPTIONS.filter((r) => strategy.aspectRatios.includes(r.id))
                            .map((r) => `${r.ratio} (${r.pixels})`)
                            .join(' · ')}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#B4B4BC]">
                          {strategy.aiRationale.formatReason}
                        </p>
                      </div>

                      <div>
                        <div className="text-[11px] font-medium text-[#A1A1AA]">
                          {L('রিটার্গেটিং ও এক্সক্লুশন', 'रीटारगेटिंग और एक्सक्लूज़न', 'Retargeting Layers')}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-amber-200">
                          {RETARGETING_LAYERS.filter((l) => strategy.retargetingLayers.includes(l.id))
                            .map((l) => `${L(l.titleBn, l.titleHi, l.titleEn).split('(')[0].trim()} (${l.window})`)
                            .join(' · ')}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#B4B4BC]">
                          {strategy.aiRationale.retargetingReason}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {strategyOpen && (
                  <div className="mt-5 space-y-6 border-t border-white/[0.07] pt-5">
                    {!isAiAutoMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B3C96]/85 px-3.5 py-2.5 text-xs text-[#D4D4D8]">
                        <span>
                          {L(
                            'আপনি ম্যানুয়ালি পরিবর্তন করেছেন। চাইলে আবার AI Auto চালু করুন।',
                            'आपने मैनुअल विकल्प बदले हैं। चाहें तो AI Auto वापस चालू करें।',
                            'Manual overrides active. Reset to AI Auto anytime.'
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateStrategy({ mode: 'ai_auto' }, false)}
                          className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500 hover:text-[#0B3C96]"
                        >
                          {L('AI Auto চালু করুন', 'AI Auto चालू करें', 'Reset to AI Auto')}
                        </button>
                      </div>
                    )}

                    {/* Content Strategy */}
                    <div>
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#E4E4E7]">
                        <Layers className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        <span>
                          {L(
                            'কন্টেন্ট স্ট্র্যাটেজি',
                            'कंटेंट स्ट्रैटेजी',
                            'Content Strategy'
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {CONTENT_STRATEGIES.map((item) => {
                          const active = strategy.contentStrategy === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => updateStrategy({ contentStrategy: item.id })}
                              className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                                active
                                  ? 'border-[#38BDF8]/70 bg-gradient-to-br from-[#2563EB]/18 via-[#38BDF8]/12 to-[#10B981]/12 text-white'
                                  : 'border-white/[0.07] bg-[#0B3C96]/85 text-[#D4D4D8] hover:border-white/[0.16]'
                              }`}
                            >
                              <div className="text-xs font-semibold text-white">
                                {L(item.titleBn, item.titleHi, item.titleEn)}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#A1A1AA]">
                                {L(item.whyItWorksBn, item.whyItWorksHi, item.whyItWorksEn)}
                              </p>
                              <div className="mt-2 text-[11px] text-[#2DD4BF]">
                                {item.maxRunDays} · {L(item.bestForBn, item.bestForHi, item.bestForEn)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Budget Strategy */}
                    <div>
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#E4E4E7]">
                        <Wallet className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        <span>
                          {L('বাজেট স্ট্র্যাটেজি', 'बजट स्ट्रैटेजी', 'Budget Pacing Strategy')}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                        {BUDGET_STRATEGIES.map((item) => {
                          const active = strategy.budgetStrategy === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => updateStrategy({ budgetStrategy: item.id })}
                              className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                                active
                                  ? 'border-emerald-400/60 bg-emerald-500/12 text-white'
                                  : 'border-white/[0.07] bg-[#0B3C96]/85 text-[#D4D4D8] hover:border-white/[0.16]'
                              }`}
                            >
                              <div className="text-xs font-semibold text-white">
                                {L(item.titleBn, item.titleHi, item.titleEn)}
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#A1A1AA]">
                                {L(item.whyItWorksBn, item.whyItWorksHi, item.whyItWorksEn)}
                              </p>
                              <div className="mt-2 text-[11px] font-medium text-emerald-300">
                                {item.maxRunDays}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Aspect Ratios */}
                    <div>
                      <div className="mb-2.5 text-xs font-semibold text-[#E4E4E7]">
                        {L('অ্যাসপেক্ট রেশিও ও অ্যাড ফরম্যাট', 'एस्पेक्ट रेशियो व फॉर्मेट', 'Aspect Ratios & Formats')}
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {ASPECT_RATIO_OPTIONS.map((opt) => {
                          const checked = strategy.aspectRatios.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => toggleAspectRatio(opt.id)}
                              className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                                checked
                                  ? 'border-[#38BDF8]/70 bg-gradient-to-br from-[#2563EB]/18 via-[#38BDF8]/12 to-[#10B981]/12 text-white'
                                  : 'border-white/[0.07] bg-[#0B3C96]/85 text-[#D4D4D8] hover:border-white/[0.16]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  {opt.ratio} · {L(opt.placementBn, opt.placementHi, opt.placementEn)}
                                </div>
                                <div className="mt-0.5 text-[11px] text-[#A1A1AA]">
                                  {opt.pixels} · {L(opt.adTypeBn, opt.adTypeHi, opt.adTypeEn)}
                                </div>
                                <div className="mt-1 text-[11px] text-[#2DD4BF]">{opt.maxRunDays}</div>
                              </div>
                              <CheckCircle2
                                className={`mt-0.5 h-4 w-4 shrink-0 ${checked ? 'text-[#2DD4BF]' : 'text-white/15'}`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Retargeting Layers */}
                    <div>
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#E4E4E7]">
                        <Repeat className="h-3.5 w-3.5 text-[#A1A1AA]" />
                        <span>{L('রিটার্গেটিং ও এক্সক্লুশন লেয়ার', 'रीटारगेटिंग और एक्सक्लूज़न लेयर', 'Retargeting & Exclusion Layers')}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                        {RETARGETING_LAYERS.map((layer) => {
                          const checked = strategy.retargetingLayers.includes(layer.id);
                          return (
                            <button
                              key={layer.id}
                              type="button"
                              onClick={() => toggleRetargetingLayer(layer.id)}
                              className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                                checked
                                  ? 'border-amber-400/55 bg-amber-500/10 text-white'
                                  : 'border-white/[0.07] bg-[#0B3C96]/85 text-[#D4D4D8] hover:border-white/[0.16]'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white">
                                  {L(layer.titleBn, layer.titleHi, layer.titleEn)}
                                </span>
                                <span className="font-mono-num shrink-0 text-[11px] text-amber-300">
                                  {layer.window}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] leading-relaxed text-[#A1A1AA]">
                                {L(layer.setupBn, layer.setupHi, layer.setupEn)}
                              </p>
                              <span className="mt-1 text-[11px] text-amber-200/80">{layer.maxRunDays}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <StrategyBrainPanel business={form} guideLanguage={guideLanguage} />
              </div>

              {errorMessage && (
                <div className="mx-6 mb-5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-300 sm:mx-7">
                  {errorMessage}
                </div>
              )}

              {/* Primary Submit Footer */}
              <div className="flex flex-col items-stretch justify-between gap-4 border-t border-white/[0.14] bg-[#0E3B82]/85 px-6 py-5 sm:flex-row sm:items-center sm:px-7">
                <p className="text-xs text-[#A1A1AA]">
                  {L(
                    'এজেন্ট আপনার কোম্পানির জন্য পুরো ৬টি ধাপ এবং কপি-পেস্ট রেডি অ্যাড তৈরি করবে।',
                    'एजेंट आपकी कंपनी के लिए पूरे 6 स्टेप्स और कॉपी-पेस्ट रेडी ऐड तैयार करेगा।',
                    'Generates all 6 Meta Ads Manager steps with copy-paste-ready ad fields.'
                  )}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSaveFromForm(false)}
                    disabled={!form.companyName.trim() || !form.productOrService.trim()}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#5EEAD4]/50 bg-[#0B3C96]/85 px-4 text-xs font-semibold text-[#E0F9FA] transition-colors hover:border-[#34D399] hover:bg-[#1D6CE0] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {activeBusinessId && savedBusinesses.some((b) => b.id === activeBusinessId)
                        ? L('পরিবর্তন সেভ', 'बदलाव सेव', 'Save Updates')
                        : L('ব্যবসা সেভ করুন', 'बिज़नेस सेव करें', 'Save Business')}
                    </span>
                  </button>

                  <button
                    type="submit"
                    data-voice-zone="intake-submit"
                    disabled={isGenerating || !form.companyName.trim() || !form.productOrService.trim()}
                    className="canva-wave-btn inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-white whitespace-nowrap disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>
                          {L(
                            'এজেন্ট তৈরি করছে...',
                            'एजेंट बना रहा है...',
                            'Building your campaign...'
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          {L(
                            'সম্পূর্ণ Meta Ads গাইড তৈরি করুন',
                            'पूरा Meta Ads गाइड बनाएं',
                            'Generate Complete Ad Guide'
                          )}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Right Quiet Summary Column: Live Optimization Score + Guide + Saved */}
            <div className="space-y-5 xl:col-span-4 xl:sticky xl:top-5">
              {/* Live Optimization Score Card */}
              <section
                id="brief-sec-score"
                data-brief-section="score"
                className="scroll-mt-6 rounded-[24px] border border-white/[0.16] bg-[#124899]/82 p-6 shadow-[0_20px_50px_rgba(11, 50, 112,0.32)] backdrop-blur-xl"
              >
                <div className="flex items-center gap-4">
                  <div className="relative h-16 w-16 shrink-0">
                    <svg className="h-16 w-16 -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
                      <circle cx="34" cy="34" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5.5" />
                      <defs>
                        <linearGradient id="canvaBriefRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#2563EB" />
                          <stop offset="50%" stopColor="#38BDF8" />
                          <stop offset="100%" stopColor="#10B981" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="34"
                        cy="34"
                        r={ringRadius}
                        fill="none"
                        stroke="url(#canvaBriefRingGrad)"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-300"
                      />
                    </svg>
                    <div className="font-mono-num absolute inset-0 flex items-center justify-center text-sm font-semibold text-white">
                      {score}%
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-medium text-[#A1A1AA]">
                      {L('লাইভ অপ্টিমাইজেশন স্কোর', 'लाइव ऑप्टिमाइज़ेशन स्कोर', 'Brief readiness')}
                    </div>
                    <div className="mt-0.5 truncate text-base font-semibold text-white">
                      {form.companyName.trim() || L('আপনার ব্যবসা', 'आपका बिज़नेस', 'Your Business')}
                    </div>
                    <div className="font-mono-num mt-0.5 bg-gradient-to-r from-[#38BDF8] via-[#38BDF8] to-[#34D399] bg-clip-text text-xs font-medium text-transparent">
                      {form.currency} {dailyBudgetNum}/day · ≈ {form.currency} {monthlyBudgetNum.toLocaleString('en-US')}/mo
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-y border-white/[0.07] py-3 text-xs">
                  <span className="text-[#A1A1AA]">
                    {L('প্রস্তাবিত স্ট্রাকচার', 'प्रस्तावित स्ट्रक्चर', 'Pro Structure')}
                  </span>
                  <span className="font-mono-num font-medium text-emerald-300">{tierName}</span>
                </div>

                <ul className="mt-4 space-y-2 text-xs">
                  {scoreChecks.map((c, idx) => (
                    <li
                      key={idx}
                      className={`flex items-center gap-2 ${c.ok ? 'text-[#F4F4F5]' : 'text-[#71717A]'}`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${c.ok ? 'text-emerald-400' : 'text-white/15'}`}
                      />
                      <span>{c.label}</span>
                    </li>
                  ))}
                </ul>

                {/* Compact How It Works */}
                <div className="mt-6 border-t border-white/[0.07] pt-5">
                  <h2 className="text-xs font-semibold text-white">
                    {L(
                      'এই এজেন্ট কীভাবে কাজ করে',
                      'यह एजेंट कैसे काम करता है',
                      'How the Guided Simulator Works'
                    )}
                  </h2>
                  <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#A1A1AA]">
                    {howItWorksSteps.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono-num mt-0.5 shrink-0 text-[11px] font-semibold text-[#2DD4BF]">
                          0{idx + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </section>

              {/* Saved Campaigns Card */}
              <section
                id="brief-sec-saved"
                data-brief-section="saved"
                className="scroll-mt-6 rounded-[24px] border border-white/[0.16] bg-[#124899]/82 p-6 shadow-[0_20px_50px_rgba(11, 50, 112,0.32)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">
                    {L('আগের তৈরি ক্যাম্পেইন', 'सेव किए गए कैंपेन', 'Saved Campaigns')}
                  </h2>
                  <span className="font-mono-num text-xs text-[#A1A1AA]">{savedCampaigns.length}</span>
                </div>

                {savedCampaigns.length === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-[#71717A]">
                    {L(
                      'এখনও কোনো ক্যাম্পেইন সেভ নেই। ফর্ম পূরণ করে প্রথম ক্যাম্পেইন তৈরি করুন।',
                      'अभी कोई कैंपेन सेव नहीं है। फॉर्म भरकर अपना पहला कैंपेन बनाएं।',
                      'No saved campaigns yet. Complete the brief to generate your first plan.'
                    )}
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {savedCampaigns.map((rec) => {
                      const pubIso = rec.postPublishTracker?.publishedAt || rec.publishedAt;
                      const elapsed = pubIso ? computeElapsedDays(pubIso) : null;
                      const stageDay = elapsed ? getSuggestedStageDay(elapsed.currentDayNumber) : 1;
                      const isStageDone = Boolean(
                        elapsed && rec.postPublishTracker?.checkIns?.some((c) => c.dayNumber === stageDay)
                      );
                      return (
                        <div
                          key={rec.id}
                          className={`overflow-hidden rounded-2xl border transition-colors ${
                            pubIso
                              ? 'border-[#7DD3FC]/75 bg-[#1860D4]/90 hover:bg-[#2473EE]/95'
                              : 'border-white/20 bg-[#1557C4]/85 hover:border-[#7DD3FC]/65 hover:bg-[#2473EE]/90'
                          }`}
                        >
                          <div className="space-y-2.5 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => onLoadSaved(rec)}
                                className="min-w-0 flex-1 text-left transition-colors hover:text-[#BAE6FD]"
                              >
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-xs font-semibold text-white">
                                    {rec.business.companyName}
                                  </span>
                                  {pubIso && (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#7DD3FC]/60 bg-[#38BDF8]/25 px-2 py-0.5 text-[9.5px] font-bold text-white">
                                      <span className="h-1.5 w-1.5 rounded-full bg-[#7DD3FC]" />
                                      {L('পাবলিশড', 'पब्लिश्ड', 'Published')}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#DBEAFE]">
                                  <span>{rec.plan.objectiveStep.recommendedObjective}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-num">{rec.plan.campaignStep.recommendedDailyBudget}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {new Date(rec.updatedAt).toLocaleDateString()}
                                  </span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSaved(rec.id)}
                                aria-label="Delete saved campaign"
                                className="rounded-lg p-1.5 text-[#BFDBFE] transition-colors hover:bg-red-500/25 hover:text-white"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onLoadSaved(rec)}
                                className="flex-1 rounded-full border border-white/25 bg-[#1D6CE0]/60 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:border-[#7DD3FC] hover:bg-[#38BDF8]/35 hover:text-white whitespace-nowrap"
                              >
                                {L('ক্যাম্পেইন খুলুন', 'कैंपेन खोलें', 'Open Campaign')}
                              </button>
                              {onOpenSavedPublish && (
                                <button
                                  type="button"
                                  onClick={() => onOpenSavedPublish(rec)}
                                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#7DD3FC]/55 bg-[#38BDF8]/22 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96] whitespace-nowrap"
                                >
                                  <BookOpen className="h-3 w-3" />
                                  <span>{L('পাবলিশ শিট', 'पब्लिश शीट', 'Publish Sheet')}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* INLINE TRACKER DIRECTLY UNDERNEATH EACH CAMPAIGN */}
                          {onOpenSavedTracker && (
                            <button
                              type="button"
                              onClick={() => onOpenSavedTracker(rec)}
                              className={`flex w-full items-center justify-between gap-2 border-t px-3.5 py-2.5 text-left transition-all ${
                                pubIso
                                  ? 'border-[#7DD3FC]/40 bg-gradient-to-r from-[#0B5BFF]/45 via-[#1A8CFF]/40 to-[#38BDF8]/35 hover:from-[#1D6CE0]/70 hover:to-[#38BDF8]/55'
                                  : 'border-white/15 bg-[#1D6CE0]/40 hover:bg-[#2473EE]/70'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <CalendarClock
                                  className={`h-3.5 w-3.5 shrink-0 ${pubIso ? 'text-[#7DD3FC]' : 'text-[#94A3B8]'}`}
                                />
                                <div className="min-w-0">
                                  <div
                                    className={`truncate text-[11px] font-bold ${pubIso ? 'text-white' : 'text-[#CBD5E1]'}`}
                                  >
                                    {pubIso && elapsed
                                      ? L(
                                          `ট্র্যাকার · আজ দিন ${elapsed.currentDayNumber} (${isStageDone ? 'রিপোর্ট সম্পন্ন ✓' : `দিন ${stageDay}-এর ডেটা দিন`})`,
                                          `ट्रैकर · दिन ${elapsed.currentDayNumber} (${isStageDone ? 'विश्लेषण पूरा ✓' : `दिन ${stageDay} डेटा दें`})`,
                                          `Tracker · Day ${elapsed.currentDayNumber} (${isStageDone ? 'Analyzed ✓' : `Day ${stageDay} data needed`})`
                                        )
                                      : L(
                                          'পাবলিশ করার পর এই ক্যাম্পেইনের ট্র্যাকার চালু করুন',
                                          'पब्लिश के बाद इस कैंपेन का ट्रैकर शुरू करें',
                                          'Start tracker once this campaign is published'
                                        )}
                                  </div>
                                  {pubIso && elapsed && (
                                    <div className="text-[10px] text-[#BAE6FD]/90">
                                      {L(
                                        `পরের দিন আসতে বাকি: ${elapsed.hoursUntilNextDay}ঘ ${elapsed.minutesUntilNextDay}মি · ক্লিক করে প্রম্পট কপি করুন`,
                                        `अगले दिन में ${elapsed.hoursUntilNextDay}घं ${elapsed.minutesUntilNextDay}मि · क्लिक करके प्रॉम्प्ट कॉपी करें`,
                                        `Next day in ${elapsed.hoursUntilNextDay}h ${elapsed.minutesUntilNextDay}m · Click to see which report to copy`
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${
                                  pubIso
                                    ? 'canva-wave-btn text-white'
                                    : 'border border-white/15 bg-white/[0.06] text-[#CBD5E1]'
                                }`}
                              >
                                {pubIso
                                  ? L(`দিন ${stageDay} →`, `दिन ${stageDay} →`, `Day ${stageDay} →`)
                                  : L('চালু করুন', 'शुरू करें', 'Start')}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>

      <AiGenerationProgressModal
        visible={isGenerating}
        guideLanguage={guideLanguage}
        companyName={form.companyName}
        dailyBudgetLabel={`${form.currency} ${dailyBudgetNum}/day`}
      />
    </div>
  );
}
