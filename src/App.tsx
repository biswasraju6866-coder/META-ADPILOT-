import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Check,
  Flame,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  MessageCircle,
  PanelRightOpen,
  Plus,
  Rocket,
  SquarePlay,
  Trophy,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  BusinessProfile,
  CampaignPlan,
  ChatMessage,
  GuideLanguage,
  MetaObjectiveId,
  SavedBusinessRecord,
  SavedCampaignRecord,
  StageId,
} from './types/campaign';
import type {
  ConversationRecord,
  CreativeAuditInput,
  LeadIntelligenceFilters,
  UnitEconomicsInput,
} from './types/leadIntelligence';
import { BUSINESS_PRESETS, UI_COPY, tr } from './data/presets';
import { DEFAULT_GUIDE_LANGUAGE } from './data/languages';
import { DEFAULT_STRATEGY_SELECTION } from './data/marketingStrategies';
import {
  loadLearnedStrategies,
  matchLearnedStrategiesToBusiness,
  saveLearnedStrategies,
} from './types/strategyBrain';
import {
  buildLeadIntelligenceSnapshot,
  computeFunnelAndProfitability,
  evaluateAdCreativeQuality,
  filterConversations,
} from './engine/leadIntelligenceEngine';
import { BusinessIntakeForm } from './components/BusinessIntakeForm';
import { MetaAdsDashboardView } from './components/MetaAdsDashboardView';
import { ObjectiveModalView } from './components/ObjectiveModalView';
import { CampaignTreeShell } from './components/CampaignTreeShell';
import { CampaignLevelView } from './components/CampaignLevelView';
import { AdSetLevelView } from './components/AdSetLevelView';
import { AdLevelView } from './components/AdLevelView';
import { PublishPlaybookView } from './components/PublishPlaybookView';
import { AgentCopilotSidebar } from './components/AgentCopilotSidebar';
import { FloatingVoiceGuide } from './components/FloatingVoiceGuide';
import { LeadIntelligenceDashboard } from './components/lead-intelligence/LeadIntelligenceDashboard';
import { LanguageSelector } from './components/LanguageSelector';
import { MetaSetupGuidesModal, type SetupGuideTab } from './components/MetaSetupGuidesModal';
import { NextCampaignFromReportModal } from './components/NextCampaignFromReportModal';
import {
  InteractiveMetaAudienceSimulator,
  type SimulatorMode,
} from './components/InteractiveMetaAudienceSimulator';
import { InteractiveFullPublishSimulator } from './components/InteractiveFullPublishSimulator';
import { MetaAdsExactSimulator } from './components/MetaAdsExactSimulator';
import { BusinessSuiteReplicaWorkspace } from './components/BusinessSuiteReplicaWorkspace';
import { AdLibraryExtractorWorkspace } from './components/AdLibraryExtractorWorkspace';
import { ViralVideoFinderWorkspace } from './components/ViralVideoFinderWorkspace';
import { CreativeAiWorkspace } from './components/CreativeAiWorkspace';
import { WhatsAppSuiteWorkspace } from './components/WhatsAppSuiteWorkspace';
import { buildDefaultCustomAudienceSteps } from './components/CampaignAndAudiencePrepCard';
import type { ExtractedReportBusiness } from './types/nextCampaign';
import { safeParseJsonResponse } from './utils/safeFetchJson';
import {
  normalizeBusinessProfile,
  normalizeCampaignPlan,
  normalizeSavedCampaignRecord,
} from './utils/normalizePlan';
import {
  PostPublishBottomBar,
  PostPublishTrackerWorkspace,
} from './components/PostPublishTrackerWorkspace';
import type { DailyCheckInRecord } from './types/postPublish';
import { computeElapsedDays } from './utils/postPublishRequirements';

const STORAGE_KEY = 'adpilot_saved_campaigns_v1';
const LAST_ACTIVE_KEY = 'adpilot_last_active_campaign_id_v1';
const SAVED_BUSINESSES_KEY = 'adpilot_saved_businesses_v1';
const LAST_ACTIVE_BUSINESS_KEY = 'adpilot_last_active_business_id_v1';
const INTEL_CONV_KEY = 'adpilot_lead_intel_conversations_v1';
const INTEL_ECON_KEY = 'adpilot_lead_intel_economics_v1';
const INTEL_CREATIVE_KEY = 'adpilot_lead_intel_creative_v1';

const DEFAULT_PROFILE: BusinessProfile = {
  ...BUSINESS_PRESETS[0].profile,
  strategySelection: DEFAULT_STRATEGY_SELECTION,
};

const EMPTY_ECONOMICS: UnitEconomicsInput = {
  currency: 'INR',
  productName: '',
  productSellingPrice: 0,
  productCost: 0,
  shippingCost: 0,
  packagingCost: 0,
  paymentGatewayFee: 0,
  otherVariableCosts: 0,
  advertisingSpend: 0,
  totalMessagesManual: null,
  priceInquiriesManual: null,
  productDetailInquiriesManual: null,
  qualifiedLeadsManual: null,
  confirmedOrdersManual: null,
  attributedRevenueManual: null,
};

const EMPTY_CREATIVE_INPUT: CreativeAuditInput = {
  productName: '',
  actualPrice: 0,
  currency: 'INR',
  adName: '',
  primaryText: '',
  headline: '',
  description: '',
  callToAction: 'Send Message',
  deliveryInfo: '',
  targetAudience: '',
};

const DEFAULT_FILTERS: LeadIntelligenceFilters = {
  dateFrom: '',
  dateTo: '',
  campaign: '',
  adSet: '',
  ad: '',
  product: '',
};

const TOTAL_CORE_COPY_FIELDS = 12;

function readInitialSavedCampaigns(): SavedCampaignRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeSavedCampaignRecord(item, DEFAULT_PROFILE))
      .filter((item): item is SavedCampaignRecord => item !== null);
  } catch {
    return [];
  }
}

export default function App() {
  const [guideLanguage, setGuideLanguage] = useState<GuideLanguage>(DEFAULT_GUIDE_LANGUAGE);
  const [activeWorkspace, setActiveWorkspace] = useState<
    | 'campaign'
    | 'intelligence'
    | 'tracker'
    | 'business_suite'
    | 'ad_library'
    | 'viral_videos'
    | 'creative_ai'
    | 'whatsapp_suite'
  >('campaign');

  const [savedCampaigns, setSavedCampaigns] = useState<SavedCampaignRecord[]>(readInitialSavedCampaigns);

  const [savedBusinesses, setSavedBusinesses] = useState<SavedBusinessRecord[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_BUSINESSES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item === 'object' && item.profile)
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : undefined,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
          profile: normalizeBusinessProfile(item.profile, DEFAULT_PROFILE),
        }));
    } catch {
      return [];
    }
  });

  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_ACTIVE_BUSINESS_KEY);
    } catch {
      return null;
    }
  });

  const initialActiveRecord = useMemo(() => {
    try {
      const lastId = localStorage.getItem(LAST_ACTIVE_KEY);
      if (lastId) {
        const matched = savedCampaigns.find((r) => r.id === lastId);
        if (matched) return matched;
      }
    } catch {
      // ignore
    }
    return savedCampaigns[0] ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [stage, setStage] = useState<StageId>('intake');
  const [activeRecordId, setActiveRecordId] = useState<string | null>(initialActiveRecord?.id ?? null);
  const [business, setBusiness] = useState<BusinessProfile>(
    initialActiveRecord?.business ?? DEFAULT_PROFILE
  );
  const [plan, setPlan] = useState<CampaignPlan | null>(initialActiveRecord?.plan ?? null);
  const [copiedFieldIds, setCopiedFieldIds] = useState<string[]>(
    initialActiveRecord?.copiedFieldIds ?? []
  );
  const [checkedPublishItems, setCheckedPublishItems] = useState<number[]>(
    initialActiveRecord?.checkedPublishItems ?? []
  );
  const [customCreativeImage, setCustomCreativeImage] = useState<string | undefined>(
    initialActiveRecord?.customCreativeImage
  );

  // Independent Lead Quality & Sales Intelligence state (starts strictly empty — ZERO fake analytics)
  const [intelConversations, setIntelConversations] = useState<ConversationRecord[]>(() => {
    try {
      const raw = localStorage.getItem(INTEL_CONV_KEY);
      return raw ? (JSON.parse(raw) as ConversationRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [intelEconomics, setIntelEconomics] = useState<UnitEconomicsInput>(() => {
    try {
      const raw = localStorage.getItem(INTEL_ECON_KEY);
      return raw ? { ...EMPTY_ECONOMICS, ...(JSON.parse(raw) as Partial<UnitEconomicsInput>) } : EMPTY_ECONOMICS;
    } catch {
      return EMPTY_ECONOMICS;
    }
  });

  const [intelCreativeInput, setIntelCreativeInput] = useState<CreativeAuditInput>(() => {
    try {
      const raw = localStorage.getItem(INTEL_CREATIVE_KEY);
      return raw
        ? { ...EMPTY_CREATIVE_INPUT, ...(JSON.parse(raw) as Partial<CreativeAuditInput>) }
        : EMPTY_CREATIVE_INPUT;
    } catch {
      return EMPTY_CREATIVE_INPUT;
    }
  });

  const [intelCreativeAiOverlay, setIntelCreativeAiOverlay] = useState<{
    aiSummary?: string;
    priceMismatchExplanation?: string;
    recommendations?: string[];
  } | null>(null);

  const [intelFilters, setIntelFilters] = useState<LeadIntelligenceFilters>(DEFAULT_FILTERS);
  const [coachTabOverride, setCoachTabOverride] = useState<'guide' | 'chat' | undefined>(undefined);
  const [coachTabSignal, setCoachTabSignal] = useState(0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [isRefining, setIsRefining] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [mobileCoachOpen, setMobileCoachOpen] = useState(false);
  const [coachCollapsed, setCoachCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('adpilot_coach_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('adpilot_coach_collapsed_v1', String(coachCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [coachCollapsed]);
  const [setupGuidesTab, setSetupGuidesTab] = useState<SetupGuideTab | null>(null);
  const [nextCampaignModalOpen, setNextCampaignModalOpen] = useState(false);
  const [nextCampaignInitialReport, setNextCampaignInitialReport] = useState('');
  const [nextCampaignInitialScript, setNextCampaignInitialScript] = useState('');
  const [simState, setSimState] = useState<{
    mode: SimulatorMode;
    audienceIndex: number;
  } | null>(null);
  const [fullSimStage, setFullSimStage] = useState<'campaign' | 'adset' | 'ad' | null>(null);
  const [completedAudiences, setCompletedAudiences] = useState<string[]>([]);

  const t = UI_COPY[guideLanguage] ?? UI_COPY.en;

  const leadIntelligenceSnapshot = useMemo(() => {
    const filtered = filterConversations(intelConversations, intelFilters);
    const metrics = computeFunnelAndProfitability(filtered, intelEconomics);
    const baseCreative = evaluateAdCreativeQuality(intelCreativeInput, metrics, filtered);
    const mergedCreative = intelCreativeAiOverlay
      ? {
          ...baseCreative,
          aiSummary: intelCreativeAiOverlay.aiSummary ?? baseCreative.aiSummary,
          priceMismatchExplanation:
            intelCreativeAiOverlay.priceMismatchExplanation ?? baseCreative.priceMismatchExplanation,
          recommendations:
            intelCreativeAiOverlay.recommendations && intelCreativeAiOverlay.recommendations.length > 0
              ? intelCreativeAiOverlay.recommendations
              : baseCreative.recommendations,
        }
      : baseCreative;

    return buildLeadIntelligenceSnapshot(
      intelConversations,
      intelEconomics,
      intelFilters,
      mergedCreative
    );
  }, [intelConversations, intelEconomics, intelCreativeInput, intelCreativeAiOverlay, intelFilters]);

  // Persist saved campaigns to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedCampaigns));
    } catch {
      // Ignore quota errors on large custom images
    }
  }, [savedCampaigns]);

  useEffect(() => {
    try {
      if (activeRecordId) localStorage.setItem(LAST_ACTIVE_KEY, activeRecordId);
      else localStorage.removeItem(LAST_ACTIVE_KEY);
    } catch {
      // ignore
    }
  }, [activeRecordId]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_BUSINESSES_KEY, JSON.stringify(savedBusinesses));
    } catch {
      // ignore
    }
  }, [savedBusinesses]);

  useEffect(() => {
    try {
      if (activeBusinessId) localStorage.setItem(LAST_ACTIVE_BUSINESS_KEY, activeBusinessId);
      else localStorage.removeItem(LAST_ACTIVE_BUSINESS_KEY);
    } catch {
      // ignore
    }
  }, [activeBusinessId]);

  const handleSaveBusiness = (
    profileInput: BusinessProfile,
    options?: { id?: string; label?: string }
  ): SavedBusinessRecord => {
    const now = new Date().toISOString();
    const normalized = normalizeBusinessProfile(profileInput, DEFAULT_PROFILE);
    const existingIdx = options?.id
      ? savedBusinesses.findIndex((b) => b.id === options.id)
      : -1;

    if (existingIdx >= 0) {
      const updated: SavedBusinessRecord = {
        ...savedBusinesses[existingIdx],
        label: options?.label,
        updatedAt: now,
        profile: normalized,
      };
      setSavedBusinesses((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setActiveBusinessId(updated.id);
      if (activeBusinessId === updated.id) {
        setBusiness(normalized);
      }
      return updated;
    }

    const created: SavedBusinessRecord = {
      id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label: options?.label,
      createdAt: now,
      updatedAt: now,
      profile: normalized,
    };
    setSavedBusinesses((prev) => [created, ...prev]);
    setActiveBusinessId(created.id);
    setBusiness(normalized);
    return created;
  };

  const handleLoadSavedBusiness = (rec: SavedBusinessRecord) => {
    const nextProfile: BusinessProfile = {
      ...normalizeBusinessProfile(rec.profile, DEFAULT_PROFILE),
      guideLanguage,
    };
    setActiveBusinessId(rec.id);
    setBusiness(nextProfile);
  };

  const handleDeleteSavedBusiness = (id: string) => {
    setSavedBusinesses((prev) => prev.filter((item) => item.id !== id));
    if (activeBusinessId === id) {
      setActiveBusinessId(null);
    }
  };

  const handleImportSavedBusinesses = (rawList: SavedBusinessRecord[]): number => {
    const now = new Date().toISOString();
    const valid: SavedBusinessRecord[] = rawList
      .filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          item.profile &&
          typeof item.profile.companyName === 'string' &&
          item.profile.companyName.trim().length > 0
      )
      .map((item) => ({
        id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : now,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : now,
        profile: normalizeBusinessProfile(item.profile, DEFAULT_PROFILE),
      }));

    if (valid.length === 0) return 0;
    setSavedBusinesses((prev) => [...valid, ...prev]);
    return valid.length;
  };

  useEffect(() => {
    try {
      localStorage.setItem(INTEL_CONV_KEY, JSON.stringify(intelConversations));
    } catch {
      // ignore
    }
  }, [intelConversations]);

  useEffect(() => {
    try {
      localStorage.setItem(INTEL_ECON_KEY, JSON.stringify(intelEconomics));
    } catch {
      // ignore
    }
  }, [intelEconomics]);

  useEffect(() => {
    try {
      localStorage.setItem(INTEL_CREATIVE_KEY, JSON.stringify(intelCreativeInput));
    } catch {
      // ignore
    }
  }, [intelCreativeInput]);

  // Sync active record edits back into savedCampaigns
  const persistActiveRecord = (
    nextPlan: CampaignPlan,
    nextCopied: string[],
    nextChecked: number[],
    nextImage?: string
  ) => {
    if (!activeRecordId) return;
    setSavedCampaigns((prev) =>
      prev.map((rec) =>
        rec.id === activeRecordId
          ? {
              ...rec,
              updatedAt: new Date().toISOString(),
              plan: nextPlan,
              copiedFieldIds: nextCopied,
              checkedPublishItems: nextChecked,
              customCreativeImage: nextImage,
            }
          : rec
      )
    );
  };

  const handleGeneratePlan = async (profile: BusinessProfile) => {
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const savedLearned = loadLearnedStrategies();
      const matched = matchLearnedStrategiesToBusiness(savedLearned, profile);
      const response = await fetch('/api/agent/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...profile,
          learnedStrategies: matched.map((m) => m.strategy),
        }),
      });
      const parsed = await safeParseJsonResponse<{ plan?: CampaignPlan }>(
        response,
        'Could not generate campaign plan. Please try again.'
      );
      if (!parsed.ok || !parsed.data?.plan) {
        throw new Error(parsed.error || 'Could not generate campaign plan. Please try again.');
      }
      if (matched.length > 0) {
        const matchedIds = new Set(matched.map((m) => m.strategy.id));
        saveLearnedStrategies(
          savedLearned.map((s) =>
            matchedIds.has(s.id) ? { ...s, timesApplied: s.timesApplied + 1 } : s
          )
        );
      }

      const safeProfile = normalizeBusinessProfile(profile, DEFAULT_PROFILE);
      const generatedPlan = normalizeCampaignPlan(parsed.data.plan, safeProfile);
      const newId = `cmp_${Date.now()}`;
      const newRecord: SavedCampaignRecord = {
        id: newId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        business: safeProfile,
        plan: generatedPlan,
        copiedFieldIds: [],
        checkedPublishItems: [],
      };

      setBusiness(safeProfile);
      setPlan(generatedPlan);
      setActiveRecordId(newId);
      setCopiedFieldIds([]);
      setCheckedPublishItems([]);
      setCustomCreativeImage(undefined);
      setChatMessages([]);
      setSavedCampaigns((prev) => [newRecord, ...prev.slice(0, 9)]);
      setActiveWorkspace('campaign');
      setStage('dashboard');
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : 'Unexpected error occurred.');
    } finally {
      setIsGenerating(false);
    }
  };

  const loadRecordAtStage = (record: SavedCampaignRecord, targetStage: StageId) => {
    setActiveRecordId(record.id);
    setBusiness(record.business);
    setPlan(record.plan);
    setGuideLanguage(record.business.guideLanguage || 'bn');
    setCopiedFieldIds(record.copiedFieldIds || []);
    setCheckedPublishItems(record.checkedPublishItems || []);
    setCustomCreativeImage(record.customCreativeImage);
    setChatMessages([]);
    setActiveWorkspace('campaign');
    setStage(targetStage);
  };

  const handleLoadSaved = (record: SavedCampaignRecord) => {
    loadRecordAtStage(record, 'dashboard');
  };

  const handleOpenSavedPublish = (record?: SavedCampaignRecord) => {
    if (record) {
      loadRecordAtStage(record, 'publish');
      return;
    }
    if (plan) {
      setActiveWorkspace('campaign');
      setStage('publish');
      return;
    }
    if (savedCampaigns.length > 0) {
      loadRecordAtStage(savedCampaigns[0], 'publish');
    }
  };

  const handleJumpCampaignStage = (targetStage: StageId) => {
    setActiveWorkspace('campaign');
    if (targetStage === 'intake') {
      setStage('intake');
      return;
    }
    if (plan) {
      setStage(targetStage);
      return;
    }
    if (savedCampaigns.length > 0) {
      loadRecordAtStage(savedCampaigns[0], targetStage);
    }
  };

  const handleDeleteSaved = (id: string) => {
    setSavedCampaigns((prev) => {
      const remaining = prev.filter((r) => r.id !== id);
      if (activeRecordId === id) {
        const nextRec = remaining[0] ?? null;
        setActiveRecordId(nextRec?.id ?? null);
        if (!nextRec) {
          setPlan(null);
          setStage('intake');
        }
      }
      return remaining;
    });
  };

  const handleMarkCopied = (fieldId: string) => {
    if (!plan || copiedFieldIds.includes(fieldId)) return;
    const next = [...copiedFieldIds, fieldId];
    setCopiedFieldIds(next);
    persistActiveRecord(plan, next, checkedPublishItems, customCreativeImage);
  };

  const handleTogglePublishCheck = (idx: number) => {
    if (!plan) return;
    const next = checkedPublishItems.includes(idx)
      ? checkedPublishItems.filter((i) => i !== idx)
      : [...checkedPublishItems, idx];
    setCheckedPublishItems(next);
    persistActiveRecord(plan, copiedFieldIds, next, customCreativeImage);
  };

  const handleUpdatePlan = (updater: (prev: CampaignPlan) => CampaignPlan) => {
    if (!plan) return;
    const next = updater(plan);
    setPlan(next);
    persistActiveRecord(next, copiedFieldIds, checkedPublishItems, customCreativeImage);
  };

  const handleUploadCreativeImage = (dataUrl: string | undefined) => {
    setCustomCreativeImage(dataUrl);
    if (plan) {
      persistActiveRecord(plan, copiedFieldIds, checkedPublishItems, dataUrl);
    }
  };

  const handleChooseObjective = (chosen: MetaObjectiveId) => {
    handleUpdatePlan((prev) => ({
      ...prev,
      objectiveStep: {
        ...prev.objectiveStep,
        recommendedObjective: chosen,
      },
    }));
    setStage('campaign');
  };

  const handleRefineStep = async (step: 'campaign' | 'adset' | 'ad', instruction: string) => {
    if (!plan) return;
    setIsRefining(true);
    setRefineError(null);
    try {
      const response = await fetch('/api/agent/refine-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: { ...business, guideLanguage },
          currentPlan: plan,
          step,
          instruction,
        }),
      });
      const parsed = await safeParseJsonResponse<{ updatedSection?: unknown }>(
        response,
        'Could not refine this step.'
      );
      if (!parsed.ok || !parsed.data?.updatedSection) {
        throw new Error(parsed.error || 'Could not refine this step.');
      }

      const updatedSection = parsed.data.updatedSection;
      handleUpdatePlan((prev) => {
        const merged =
          step === 'campaign'
            ? { ...prev, campaignStep: { ...prev.campaignStep, ...(updatedSection as Partial<CampaignPlan['campaignStep']>) } }
            : step === 'adset'
              ? { ...prev, adSetStep: { ...prev.adSetStep, ...(updatedSection as Partial<CampaignPlan['adSetStep']>) } }
              : { ...prev, adStep: { ...prev.adStep, ...(updatedSection as Partial<CampaignPlan['adStep']>) } };
        return normalizeCampaignPlan(merged, business);
      });
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleSendChat = async (userMessage: string) => {
    const userEntry: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: userMessage,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userEntry];
    setChatMessages(nextHistory);
    setIsChatLoading(true);
    setChatError(null);

    try {
      const response = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: { ...business, guideLanguage },
          currentPlan: plan,
          currentStage: activeWorkspace === 'intelligence' ? 'lead_intelligence' : stage,
          history: chatMessages.map((m) => ({ role: m.role, text: m.text })),
          userMessage,
          leadIntelligenceSnapshot,
        }),
      });
      const parsed = await safeParseJsonResponse<{ reply?: string }>(
        response,
        'Coach could not respond right now.'
      );
      if (!parsed.ok || !parsed.data?.reply) {
        throw new Error(parsed.error || 'Coach could not respond right now.');
      }
      const assistantEntry: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: parsed.data.reply,
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantEntry]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Chat error occurred.');
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleAskAiManagerFromIntelligence = (prompt: string) => {
    setCoachTabOverride('chat');
    setCoachTabSignal((s) => s + 1);
    setCoachCollapsed(false);
    setMobileCoachOpen(true);
    void handleSendChat(prompt);
  };

  const intelligenceSummaryReport = useMemo(() => {
    const m = leadIntelligenceSnapshot.metrics;
    if (!m.hasData) return '';
    return [
      `Campaign Intelligence Report — ${business.companyName || 'AdPilot Campaign'}`,
      `Sample Size: ${m.sampleSize} conversations`,
      `Ad Spend: ${m.advertisingSpend} ${intelEconomics.currency}`,
      `Total Messages: ${m.totalMessages} | Cost Per Message: ${m.costPerMessage ?? 'N/A'}`,
      `Qualified Leads: ${m.qualifiedLeads} | Low-Intent Leads: ${m.lowIntentLeads}`,
      `Confirmed Orders: ${m.confirmedOrders} | CAC: ${m.customerAcquisitionCost ?? 'N/A'}`,
      `Revenue: ${m.attributedRevenue} | ROAS: ${m.roas !== null ? `${m.roas.toFixed(2)}x` : 'N/A'}`,
      `Net Profit After Ads: ${m.netProfitAfterAds}`,
      `Top Drop-offs: ${leadIntelligenceSnapshot.topDropOffs.slice(0, 3).map((d) => `${d.label} (${d.count})`).join(', ') || 'None'}`,
      `Price Mismatch: ${m.categoryCounts.PRICE_MISMATCH} | Delivery Drop-off: ${m.categoryCounts.DELIVERY_DROPOFF}`,
      `Key Diagnoses: ${leadIntelligenceSnapshot.diagnostics.slice(0, 3).map((d) => d.title).join('; ') || 'N/A'}`,
    ].join('\n');
  }, [leadIntelligenceSnapshot, business.companyName, intelEconomics.currency]);

  const handleOpenReportToNext = (summaryReport = '', previousScript = '') => {
    setNextCampaignInitialReport(summaryReport);
    setNextCampaignInitialScript(previousScript);
    setNextCampaignModalOpen(true);
  };

  const handleLoadGeneratedNextCampaign = (
    generatedPlan: CampaignPlan,
    _label: string,
    extractedBusiness?: ExtractedReportBusiness
  ) => {
    const nextBusiness: BusinessProfile = extractedBusiness
      ? {
          companyName: extractedBusiness.companyName,
          facebookPageName: extractedBusiness.facebookPageName || extractedBusiness.companyName,
          productOrService: extractedBusiness.productOrService,
          keyOffer: extractedBusiness.keyOffer,
          targetAudience: extractedBusiness.targetAudience,
          targetLocation: extractedBusiness.targetLocation,
          websiteOrPhone: '',
          dailyBudget: extractedBusiness.dailyBudget,
          currency: extractedBusiness.currency,
          goal: extractedBusiness.goal,
          guideLanguage,
          adCopyLanguage: guideLanguage,
          strategySelection: DEFAULT_STRATEGY_SELECTION,
        }
      : { ...business, guideLanguage };

    const safePlan = normalizeCampaignPlan(generatedPlan, nextBusiness);
    const newId = `cmp_${Date.now()}`;
    const newRecord: SavedCampaignRecord = {
      id: newId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      business: nextBusiness,
      plan: safePlan,
      copiedFieldIds: [],
      checkedPublishItems: [],
    };
    setSavedCampaigns((prev) => [newRecord, ...prev.slice(0, 9)]);
    setActiveRecordId(newId);
    setBusiness(nextBusiness);
    setPlan(safePlan);
    setCopiedFieldIds([]);
    setCheckedPublishItems([]);
    setCompletedAudiences([]);
    setCustomCreativeImage(undefined);
    setChatMessages([]);
    setNextCampaignModalOpen(false);
    setActiveWorkspace('campaign');
    setStage('campaign');
  };

  const handleMarkCampaignPublished = (recordId: string, publishedAtIso?: string) => {
    const iso = publishedAtIso || new Date().toISOString();
    setSavedCampaigns((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              updatedAt: new Date().toISOString(),
              publishedAt: rec.publishedAt || iso,
              postPublishTracker: rec.postPublishTracker || {
                publishedAt: iso,
                checkIns: [],
              },
            }
          : rec
      )
    );
    setActiveRecordId(recordId);
    setActiveWorkspace('tracker');
  };

  const handleSaveDailyCheckIn = (recordId: string, checkIn: DailyCheckInRecord) => {
    setSavedCampaigns((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        const baseTracker = rec.postPublishTracker || {
          publishedAt: rec.publishedAt || new Date().toISOString(),
          checkIns: [],
        };
        const nextCheckIns = [
          ...baseTracker.checkIns.filter((c) => c.dayNumber !== checkIn.dayNumber),
          checkIn,
        ].sort((a, b) => a.dayNumber - b.dayNumber);
        return {
          ...rec,
          updatedAt: new Date().toISOString(),
          publishedAt: baseTracker.publishedAt,
          postPublishTracker: {
            ...baseTracker,
            lastActiveDay: checkIn.dayNumber,
            checkIns: nextCheckIns,
          },
        };
      })
    );
  };

  const handleUpdatePublishedAt = (recordId: string, publishedAtIso: string) => {
    setSavedCampaigns((prev) =>
      prev.map((rec) => {
        if (rec.id !== recordId) return rec;
        return {
          ...rec,
          updatedAt: new Date().toISOString(),
          publishedAt: publishedAtIso,
          postPublishTracker: {
            ...(rec.postPublishTracker || { checkIns: [] }),
            publishedAt: publishedAtIso,
          },
        };
      })
    );
  };

  const handleLaunchOptimizedCampaign = (
    parentRecord: SavedCampaignRecord,
    newPlan: CampaignPlan,
    _changeSummary: string[]
  ) => {
    const nextBusiness: BusinessProfile = {
      ...parentRecord.business,
      guideLanguage,
    };
    const safePlan = normalizeCampaignPlan(newPlan, nextBusiness);
    const newId = `cmp_${Date.now()}`;
    const newRecord: SavedCampaignRecord = {
      id: newId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      business: nextBusiness,
      plan: safePlan,
      copiedFieldIds: [],
      checkedPublishItems: [],
      parentCampaignId: parentRecord.id,
    };
    setSavedCampaigns((prev) => [newRecord, ...prev.slice(0, 14)]);
    setActiveRecordId(newId);
    setBusiness(nextBusiness);
    setPlan(safePlan);
    setCopiedFieldIds([]);
    setCheckedPublishItems([]);
    setCompletedAudiences([]);
    setCustomCreativeImage(undefined);
    setChatMessages([]);
    setActiveWorkspace('campaign');
    setStage('dashboard');
  };

  const activeRecord = useMemo(
    () => savedCampaigns.find((r) => r.id === activeRecordId) || savedCampaigns[0] || null,
    [savedCampaigns, activeRecordId]
  );

  const publishedRecords = useMemo(
    () => savedCampaigns.filter((r) => Boolean(r.postPublishTracker?.publishedAt || r.publishedAt)),
    [savedCampaigns]
  );

  const activeTrackedDay = useMemo(() => {
    const pub = activeRecord?.postPublishTracker?.publishedAt || activeRecord?.publishedAt;
    if (!pub) return null;
    return computeElapsedDays(pub).currentDayNumber;
  }, [activeRecord]);

  const showBottomTrackerBar = Boolean(activeRecord && plan && activeWorkspace === 'campaign' && stage !== 'intake');

  const hasAnyCampaign = Boolean(plan) || savedCampaigns.length > 0;

  const stepperStages: Array<{ id: StageId; label: string }> = [
    { id: 'intake', label: t.stepIntake },
    { id: 'dashboard', label: t.stepDashboard },
    { id: 'objective', label: t.stepObjective },
    { id: 'campaign', label: t.stepCampaign },
    { id: 'adset', label: t.stepAdSet },
    { id: 'ad', label: t.stepAd },
    { id: 'publish', label: t.stepPublish },
  ];

  const currentStageIndex = stepperStages.findIndex((s) => s.id === stage);

  return (
    <div className="studio-backdrop flex h-screen flex-col overflow-hidden text-[#F1F5F9]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.16] bg-[#0E3B82]/82 px-3 backdrop-blur-xl sm:gap-8 sm:px-5">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setActiveWorkspace('campaign');
            setStage(plan ? 'dashboard' : 'intake');
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          AdPilot
        </button>

        {/* Zone 2: Clean single-line nav links */}
        <nav className="hidden items-center gap-3 text-[13px] font-medium text-[#A1A1AA] md:flex lg:gap-4">
          <button
            type="button"
            onClick={() => handleJumpCampaignStage('intake')}
            className={`transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activeWorkspace === 'campaign' && stage === 'intake' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            {tr(guideLanguage, 'ব্যবসার তথ্য', 'बिज़नेस जानकारी', 'Business Brief')}
          </button>
          <button
            type="button"
            disabled={!hasAnyCampaign}
            onClick={() => handleJumpCampaignStage('dashboard')}
            className={`transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 ${
              activeWorkspace === 'campaign' &&
              (stage === 'dashboard' || stage === 'objective' || stage === 'campaign' || stage === 'adset')
                ? 'canva-text-gradient font-semibold'
                : ''
            }`}
          >
            Campaigns
          </button>
          <button
            type="button"
            disabled={!hasAnyCampaign}
            onClick={() => handleJumpCampaignStage('ad')}
            className={`transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 ${
              activeWorkspace === 'campaign' && stage === 'ad' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            Ad Copy
          </button>
          <button
            type="button"
            disabled={!hasAnyCampaign}
            onClick={() => setActiveWorkspace('tracker')}
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-35 whitespace-nowrap shrink-0 ${
              activeWorkspace === 'tracker' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>
              {activeTrackedDay
                ? tr(guideLanguage, `ট্র্যাকার (দিন ${activeTrackedDay})`, `ट्रैकर (दिन ${activeTrackedDay})`, `Tracker · D${activeTrackedDay}`)
                : tr(guideLanguage, 'ডেইলি ট্র্যাকার', 'डेली ट्रैकर', 'Daily Tracker')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('business_suite')}
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activeWorkspace === 'business_suite' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>Business Suite</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('ad_library')}
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activeWorkspace === 'ad_library' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            <Trophy className="h-3.5 w-3.5" />
            <span>Ad Library</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('viral_videos')}
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activeWorkspace === 'viral_videos' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Viral Videos</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('creative_ai')}
            className={`inline-flex items-center gap-1.5 transition-colors hover:text-white whitespace-nowrap shrink-0 ${
              activeWorkspace === 'creative_ai' ? 'canva-text-gradient font-semibold' : ''
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Creative AI</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveWorkspace('whatsapp_suite')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 transition-all whitespace-nowrap shrink-0 ${
              activeWorkspace === 'whatsapp_suite'
                ? 'wa-wave-btn font-extrabold'
                : 'border border-emerald-300/35 bg-emerald-500/15 text-emerald-200 backdrop-blur-md hover:border-emerald-200/70 hover:bg-emerald-400/25 hover:text-white hover:shadow-[0_0_16px_rgba(37,211,102,0.38)]'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp Suite</span>
          </button>
        </nav>

        {/* Zone 3: Language Selector (English default) + Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSelector
            value={guideLanguage}
            onChange={(lang) => {
              setGuideLanguage(lang);
              setBusiness((prev) => ({ ...prev, guideLanguage: lang }));
            }}
            compact
            ariaLabel="App language"
          />
          {(activeWorkspace === 'intelligence' || (plan && stage !== 'intake')) && (
            <button
              type="button"
              onClick={() => setMobileCoachOpen(true)}
              className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold lg:hidden whitespace-nowrap shrink-0"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>{tr(guideLanguage, 'গাইড', 'गाइड', 'Coach')}</span>
            </button>
          )}
          <button
            type="button"
            aria-label={t.newBusinessBtn}
            onClick={() => {
              setActiveWorkspace('campaign');
              setStage('intake');
            }}
            className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 sm:px-3.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.newBusinessBtn}</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Workspace Switcher Bar */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-white/[0.16] bg-[#0E3B82]/86 px-3 py-1.5 md:hidden">
        <button
          type="button"
          onClick={() => handleJumpCampaignStage('intake')}
          className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            activeWorkspace === 'campaign' && stage === 'intake'
              ? 'canva-wave-pill'
              : 'text-[#A1A1AA]'
          }`}
        >
          {tr(guideLanguage, 'তথ্য', 'बिज़नेस', 'Brief')}
        </button>
        {hasAnyCampaign && (
          <>
            <button
              type="button"
              onClick={() => handleJumpCampaignStage('dashboard')}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                activeWorkspace === 'campaign' && stage !== 'intake' && stage !== 'publish'
                  ? 'canva-wave-pill'
                  : 'text-[#A1A1AA]'
              }`}
            >
              Campaigns
            </button>
          </>
        )}
        {hasAnyCampaign && (
          <button
            type="button"
            onClick={() => setActiveWorkspace('tracker')}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
              activeWorkspace === 'tracker'
                ? 'canva-wave-pill'
                : 'text-[#7DD3FC]'
            }`}
          >
            <CalendarClock className="h-3 w-3" />
            <span>{activeTrackedDay ? `Day ${activeTrackedDay}` : 'Tracker'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveWorkspace('business_suite')}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            activeWorkspace === 'business_suite'
              ? 'canva-wave-pill'
              : 'text-[#7DD3FC]'
          }`}
        >
          <LayoutDashboard className="h-3 w-3" />
          <span>Suite</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveWorkspace('ad_library')}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            activeWorkspace === 'ad_library'
              ? 'canva-wave-pill'
              : 'text-[#7DD3FC]'
          }`}
        >
          <Trophy className="h-3 w-3" />
          <span>Ad Lib</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveWorkspace('viral_videos')}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            activeWorkspace === 'viral_videos'
              ? 'canva-wave-pill'
              : 'text-[#7DD3FC]'
          }`}
        >
          <Flame className="h-3 w-3" />
          <span>Viral</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveWorkspace('creative_ai')}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
            activeWorkspace === 'creative_ai'
              ? 'canva-wave-pill'
              : 'text-[#7DD3FC]'
          }`}
        >
          <Wand2 className="h-3 w-3" />
          <span>Creative AI</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveWorkspace('whatsapp_suite')}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap transition-all ${
            activeWorkspace === 'whatsapp_suite'
              ? 'wa-wave-btn'
              : 'wa-wave-pill'
          }`}
        >
          <MessageCircle className="h-3 w-3" />
          <span>WhatsApp</span>
        </button>
      </div>

      {/* Stepper Sub-Bar when a campaign plan is active in Campaign Workspace */}
      {activeWorkspace === 'campaign' && plan && stage !== 'intake' && (
        <div className="flex shrink-0 items-center justify-between gap-3 overflow-x-auto border-b border-white/[0.15] bg-[#124899]/80 px-4 py-2 backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            {stepperStages.map((stepItem, index) => {
              const isCurrent = stepItem.id === stage;
              const isDone = index < currentStageIndex;
              return (
                <button
                  key={stepItem.id}
                  type="button"
                  onClick={() => setStage(stepItem.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'canva-wave-btn font-semibold'
                      : isDone
                        ? 'border border-[#38BDF8]/35 bg-[#38BDF8]/14 text-[#7DD3FC] hover:bg-[#38BDF8]/25'
                        : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {isDone && <Check className="h-3 w-3" />}
                  <span>{stepItem.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 text-xs text-[#A1A1AA] xl:flex shrink-0">
            <span>{t.copyProgress}:</span>
            <span className="font-mono-num font-bold text-emerald-300">
              {Math.min(copiedFieldIds.length, TOTAL_CORE_COPY_FIELDS)}/{TOTAL_CORE_COPY_FIELDS}
            </span>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      {activeWorkspace === 'tracker' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.12] bg-[#124899]/85 px-4 py-1.5 text-[11px] text-[#E0F7FA]">
            <span>
              {tr(
                guideLanguage,
                'সব দৈনিক রিপোর্ট এখানে দিলেই যথেষ্ট—আলাদা করে Lead Intelligence লাগবে না।',
                'सभी डेली रिपोर्ट यहीं देना काफी है—अलग Lead Intelligence ज़रूरी नहीं।',
                'Daily Tracker covers your regular reports—no extra tab needed.'
              )}
            </span>
            <button
              type="button"
              onClick={() => setActiveWorkspace('intelligence')}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2.5 py-0.5 font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/25 hover:text-white"
            >
              <Activity className="h-3 w-3" />
              <span>
                {tr(
                  guideLanguage,
                  'ঐচ্ছিক: চ্যাট কোয়ালিটি / CSV অডিট',
                  'वैकल्पिक: चैट क्वालिटी / CSV ऑडिट',
                  'Optional: Chat Quality / CSV Audit'
                )}
              </span>
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <PostPublishTrackerWorkspace
              activeRecord={activeRecord}
              publishedRecords={publishedRecords}
              guideLanguage={guideLanguage}
              onSelectRecord={(recId) => {
                const found = savedCampaigns.find((r) => r.id === recId);
                if (found) {
                  setActiveRecordId(found.id);
                  setBusiness(found.business);
                  setPlan(found.plan);
                }
              }}
              onMarkPublished={handleMarkCampaignPublished}
              onSaveCheckIn={handleSaveDailyCheckIn}
              onUpdatePublishedAt={handleUpdatePublishedAt}
              onLaunchOptimizedCampaign={handleLaunchOptimizedCampaign}
              onBackToCampaign={() => {
                setActiveWorkspace('campaign');
                setStage(plan ? 'dashboard' : 'intake');
              }}
            />
          </div>
        </main>
      ) : activeWorkspace === 'intelligence' ? (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <main className="left-scrollbar min-w-0 flex-1 overflow-y-auto">
            <LeadIntelligenceDashboard
              guideLanguage={guideLanguage}
              business={business}
              activePlan={plan}
              conversations={intelConversations}
              onConversationsChange={setIntelConversations}
              economics={intelEconomics}
              onEconomicsChange={setIntelEconomics}
              creativeInput={intelCreativeInput}
              onCreativeInputChange={setIntelCreativeInput}
              creativeAiOverlay={intelCreativeAiOverlay}
              onCreativeAiOverlayChange={setIntelCreativeAiOverlay}
              filters={intelFilters}
              onFiltersChange={setIntelFilters}
              onAskAiManager={handleAskAiManagerFromIntelligence}
              onOpenReportToNext={(summary, script) => handleOpenReportToNext(summary, script)}
              onOpenSetupGuides={(tab) => setSetupGuidesTab(tab || 'reporting')}
            />
          </main>

          {/* Docked AI Manager Sidebar (Collapsible on Desktop) */}
          <div className="hidden h-full shrink-0 lg:block">
            {coachCollapsed ? (
              <button
                type="button"
                onClick={() => setCoachCollapsed(false)}
                title={tr(guideLanguage, 'AI অ্যাডস কোচ খুলুন', 'AI ऐड्स कोच खोलें', 'Open AI Ads Coach')}
                className="flex h-full w-11 flex-col items-center justify-between border-l border-white/[0.15] bg-[#0E3B82]/90 py-4 text-[#7DD3FC] transition-colors hover:bg-[#185AC0] hover:text-white"
              >
                <PanelRightOpen className="h-4 w-4" />
                <span className="text-[11px] font-bold tracking-wider [writing-mode:vertical-rl] rotate-180">
                  {tr(guideLanguage, 'AI অ্যাডস কোচ', 'AI ऐड्स कोच', 'AI Ads Coach')}
                </span>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </button>
            ) : (
              <AgentCopilotSidebar
                business={business}
                plan={plan}
                currentStage={stage}
                guideLanguage={guideLanguage}
                onGuideLanguageChange={setGuideLanguage}
                onRefineStep={handleRefineStep}
                isRefining={isRefining}
                refineError={refineError}
                chatMessages={chatMessages}
                onSendChat={handleSendChat}
                isChatLoading={isChatLoading}
                chatError={chatError}
                onCollapseDesktop={() => setCoachCollapsed(true)}
                isIntelligenceMode
                activeTabOverride={coachTabOverride}
                tabSignal={coachTabSignal}
              />
            )}
          </div>

          {mobileCoachOpen && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs lg:hidden">
              <div className="h-full w-full max-w-[380px] bg-[#0E3B82] shadow-2xl">
                <AgentCopilotSidebar
                  business={business}
                  plan={plan}
                  currentStage={stage}
                  guideLanguage={guideLanguage}
                  onGuideLanguageChange={setGuideLanguage}
                  onRefineStep={handleRefineStep}
                  isRefining={isRefining}
                  refineError={refineError}
                  chatMessages={chatMessages}
                  onSendChat={handleSendChat}
                  isChatLoading={isChatLoading}
                  chatError={chatError}
                  onCloseMobile={() => setMobileCoachOpen(false)}
                  isIntelligenceMode
                  activeTabOverride={coachTabOverride}
                  tabSignal={coachTabSignal}
                />
              </div>
            </div>
          )}
        </div>
      ) : activeWorkspace === 'business_suite' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <BusinessSuiteReplicaWorkspace
            business={business}
            plan={plan}
            activeCampaignId={activeRecordId}
            guideLanguage={guideLanguage}
            onOpenAdsManager={() => {
              setActiveWorkspace('campaign');
              setStage(plan ? 'dashboard' : 'intake');
            }}
          />
        </main>
      ) : activeWorkspace === 'ad_library' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <AdLibraryExtractorWorkspace
            business={business}
            guideLanguage={guideLanguage}
            onOpenStrategyBrief={() => handleJumpCampaignStage('intake')}
          />
        </main>
      ) : activeWorkspace === 'viral_videos' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ViralVideoFinderWorkspace
            business={business}
            guideLanguage={guideLanguage}
          />
        </main>
      ) : activeWorkspace === 'creative_ai' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <CreativeAiWorkspace
            business={business}
            guideLanguage={guideLanguage}
          />
        </main>
      ) : activeWorkspace === 'whatsapp_suite' ? (
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <WhatsAppSuiteWorkspace
            business={business}
            guideLanguage={guideLanguage}
            onSyncBusiness={(partial) =>
              setBusiness((prev) => ({ ...prev, ...partial }))
            }
          />
        </main>
      ) : stage === 'intake' || !plan ? (
        <main className="left-scrollbar flex-1 overflow-y-auto">
          <BusinessIntakeForm
            initialProfile={business}
            onChangeProfile={setBusiness}
            guideLanguage={guideLanguage}
            onGuideLanguageChange={setGuideLanguage}
            onGenerate={handleGeneratePlan}
            isGenerating={isGenerating}
            errorMessage={generateError}
            savedBusinesses={savedBusinesses}
            activeBusinessId={activeBusinessId}
            onLoadBusiness={handleLoadSavedBusiness}
            onSaveBusiness={handleSaveBusiness}
            onDeleteBusiness={handleDeleteSavedBusiness}
            onImportBusinesses={handleImportSavedBusinesses}
            savedCampaigns={savedCampaigns}
            onLoadSaved={handleLoadSaved}
            onOpenSavedPublish={handleOpenSavedPublish}
            onOpenSavedTracker={(rec) => {
              const isPub = Boolean(rec.postPublishTracker?.publishedAt || rec.publishedAt);
              setActiveRecordId(rec.id);
              setBusiness(rec.business);
              setPlan(rec.plan);
              setGuideLanguage(rec.business.guideLanguage || 'en');
              if (isPub) {
                setActiveWorkspace('tracker');
              } else {
                handleMarkCampaignPublished(rec.id);
              }
            }}
            onDeleteSaved={handleDeleteSaved}
          />
        </main>
      ) : (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Authentic Narrow Left Rail in unified Canva obsidian theme */}
          <nav
            aria-label="Meta Ads quick navigation"
            className="hidden w-12 shrink-0 flex-col items-center gap-2 border-r border-white/[0.16] bg-[#0E3B82]/82 py-3 backdrop-blur-md sm:flex"
          >
            <button
              type="button"
              title="Campaigns Dashboard"
              onClick={() => setStage('dashboard')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                stage === 'dashboard' || stage === 'objective'
                  ? 'canva-wave-pill'
                  : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <FolderKanban className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Ad Set & Audience"
              onClick={() => setStage('adset')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                stage === 'adset'
                  ? 'canva-wave-pill'
                  : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Ad Copy & Preview"
              onClick={() => setStage('ad')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                stage === 'ad'
                  ? 'canva-wave-pill'
                  : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <SquarePlay className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Master Copy-Paste Playbook"
              onClick={() => setStage('publish')}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
                stage === 'publish'
                  ? 'canva-wave-pill'
                  : 'text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              title="Lead Quality & Sales Intelligence"
              onClick={() => setActiveWorkspace('intelligence')}
              className="mt-2 flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/12 text-emerald-300 transition-colors hover:bg-emerald-500 hover:text-[#0B3C96]"
            >
              <Activity className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'Meta Business Suite ও পোস্ট প্ল্যানার', 'Meta Business Suite और पोस्ट प्लानर', 'Meta Business Suite & Post Planner')}
              onClick={() => setActiveWorkspace('business_suite')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC] transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96]"
            >
              <LayoutDashboard className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'Meta Ad Library উইনার এক্সট্র্যাক্টর', 'Meta Ad Library विनर एक्सट्रैक्टर', 'Meta Ad Library Winner Extractor')}
              onClick={() => setActiveWorkspace('ad_library')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/45 bg-amber-400/15 text-amber-200 transition-colors hover:bg-amber-400 hover:text-[#0B3C96]"
            >
              <Trophy className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'রিয়েল ভাইরাল ভিডিও কন্টেন্ট ফাইন্ডার', 'रियल वायरल वीडियो फाइंडर', 'Viral Video Content Finder')}
              onClick={() => setActiveWorkspace('viral_videos')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-300/45 bg-rose-400/15 text-rose-200 transition-colors hover:bg-rose-400 hover:text-[#0B3C96]"
            >
              <Flame className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'Creative AI — ব্র্যান্ড স্টাইল ও প্রোডাকশন প্যাক', 'Creative AI — ब्रांड स्टाइल पैक', 'Creative AI — Brand Style & Production Studio')}
              onClick={() => setActiveWorkspace('creative_ai')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-fuchsia-300/45 bg-fuchsia-400/15 text-fuchsia-200 transition-colors hover:bg-fuchsia-400 hover:text-[#0B3C96]"
            >
              <Wand2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'Custom Audience লাইভ বিল্ডার', 'Custom Audience बिल्डर', 'Interactive Custom Audience Builder')}
              onClick={() => setSimState({ mode: 'audience', audienceIndex: 0 })}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC] transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96]"
            >
              <Users className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'সম্পূর্ণ কপি → Publish গাইড', 'पूरा कॉपी → Publish गाइड', 'Full Blinking Copy → Publish Guide')}
              onClick={() => setFullSimStage(stage === 'ad' ? 'ad' : stage === 'adset' ? 'adset' : 'campaign')}
              className="canva-wave-btn flex h-9 w-9 items-center justify-center rounded-xl text-white"
            >
              <Rocket className="h-4 w-4" />
            </button>
            <button
              type="button"
              title={tr(guideLanguage, 'মেটা সেটআপ ও রিপোর্ট গাইড', 'मेटा सेटअप और रिपोर्ट गाइड', 'Meta Setup & Guides')}
              onClick={() => setSetupGuidesTab('reporting')}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2563EB]/45 bg-[#2563EB]/16 text-[#93C5FD] transition-colors hover:bg-gradient-to-r hover:from-[#2563EB] hover:to-[#38BDF8] hover:text-white"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </nav>

          {/* Center 1:1 Light-Mode Meta Ads Manager Exact Simulator Viewport */}
          <main className="min-w-0 flex-1 overflow-hidden">
            {stage !== 'publish' && (
              <MetaAdsExactSimulator
                business={business}
                plan={plan}
                guideLanguage={guideLanguage}
                copiedFieldIds={copiedFieldIds}
                checkedPublishItems={checkedPublishItems}
                customCreativeImage={customCreativeImage}
                initialStep={
                  stage === 'objective'
                    ? 'objective'
                    : stage === 'campaign' || stage === 'adset' || stage === 'ad'
                      ? 'editor'
                      : 'browser'
                }
                onCopied={handleMarkCopied}
                onTogglePublishCheck={handleTogglePublishCheck}
                onChooseObjective={(chosen) => {
                  handleUpdatePlan((prev) => ({
                    ...prev,
                    objectiveStep: {
                      ...prev.objectiveStep,
                      recommendedObjective: chosen,
                    },
                  }));
                }}
                onOpenAudienceSim={() => setSimState({ mode: 'audience', audienceIndex: 0 })}
                onOpenSetupGuides={(tab) => setSetupGuidesTab(tab || 'reporting')}
                onOpenReportToNext={() => handleOpenReportToNext('', '')}
                onOpenLeadIntelligence={() => setActiveWorkspace('intelligence')}
                onSwitchToClassicPlaybook={() => setStage('publish')}
                activeTrackedDay={activeTrackedDay}
                onOpenTracker={() => {
                  if (activeRecordId) {
                    const isPub = Boolean(
                      activeRecord?.postPublishTracker?.publishedAt || activeRecord?.publishedAt
                    );
                    if (isPub) setActiveWorkspace('tracker');
                    else handleMarkCampaignPublished(activeRecordId);
                  } else {
                    setActiveWorkspace('tracker');
                  }
                }}
                onCampaignPublished={() => {
                  if (activeRecordId) {
                    handleMarkCampaignPublished(activeRecordId);
                  } else {
                    setActiveWorkspace('tracker');
                  }
                }}
              />
            )}

            {stage === 'publish' && (
              <PublishPlaybookView
                business={business}
                plan={plan}
                guideLanguage={guideLanguage}
                copiedFieldIds={copiedFieldIds}
                checkedItems={checkedPublishItems}
                completedAudiences={completedAudiences}
                onCopied={handleMarkCopied}
                onToggleCheck={handleTogglePublishCheck}
                onBackToAd={() => setStage('ad')}
                onJumpToStage={(target) => setStage(target)}
                onOpenSetupGuides={(tab) => setSetupGuidesTab(tab)}
                onLaunchSimulator={(simMode, idx = 0) =>
                  setSimState({ mode: simMode, audienceIndex: idx })
                }
                onLaunchFullPublish={(st) => setFullSimStage(st)}
                isPublished={Boolean(
                  activeRecord?.postPublishTracker?.publishedAt || activeRecord?.publishedAt
                )}
                onMarkPublished={() => {
                  if (activeRecordId) {
                    if (activeRecord?.postPublishTracker?.publishedAt || activeRecord?.publishedAt) {
                      setActiveWorkspace('tracker');
                    } else {
                      handleMarkCampaignPublished(activeRecordId);
                    }
                  }
                }}
              />
            )}
          </main>

          {/* Docked Right-Hand AI Ads Agent Coach (Collapsible on Desktop) */}
          <div className="hidden h-full shrink-0 lg:block">
            {coachCollapsed ? (
              <button
                type="button"
                onClick={() => setCoachCollapsed(false)}
                title={tr(guideLanguage, 'AI অ্যাডস কোচ খুলুন', 'AI ऐड्स कोच खोलें', 'Open AI Ads Coach')}
                className="flex h-full w-11 flex-col items-center justify-between border-l border-white/[0.15] bg-[#0E3B82]/90 py-4 text-[#7DD3FC] transition-colors hover:bg-[#185AC0] hover:text-white"
              >
                <PanelRightOpen className="h-4 w-4" />
                <span className="text-[11px] font-bold tracking-wider [writing-mode:vertical-rl] rotate-180">
                  {tr(guideLanguage, 'AI অ্যাডস কোচ', 'AI ऐड्स कोच', 'AI Ads Coach')}
                </span>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </button>
            ) : (
              <AgentCopilotSidebar
                business={business}
                plan={plan}
                currentStage={stage}
                guideLanguage={guideLanguage}
                onGuideLanguageChange={setGuideLanguage}
                onRefineStep={handleRefineStep}
                isRefining={isRefining}
                refineError={refineError}
                chatMessages={chatMessages}
                onSendChat={handleSendChat}
                isChatLoading={isChatLoading}
                chatError={chatError}
                onCollapseDesktop={() => setCoachCollapsed(true)}
              />
            )}
          </div>

          {/* Mobile/Tablet Slide-Over AI Coach Drawer */}
          {mobileCoachOpen && (
            <div className="fixed inset-0 z-50 flex justify-end bg-[#0B3C96]/65 backdrop-blur-xs lg:hidden">
              <div className="h-full w-full max-w-[380px] bg-[#0E3B82] shadow-2xl">
                <AgentCopilotSidebar
                  business={business}
                  plan={plan}
                  currentStage={stage}
                  guideLanguage={guideLanguage}
                  onGuideLanguageChange={setGuideLanguage}
                  onRefineStep={handleRefineStep}
                  isRefining={isRefining}
                  refineError={refineError}
                  chatMessages={chatMessages}
                  onSendChat={handleSendChat}
                  isChatLoading={isChatLoading}
                  chatError={chatError}
                  onCloseMobile={() => setMobileCoachOpen(false)}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Docked Post-Publish Daily Waiting & Check-In Bottom Bar */}
      {showBottomTrackerBar && (
        <PostPublishBottomBar
          record={activeRecord}
          guideLanguage={guideLanguage}
          hasVoiceGuide={activeWorkspace === 'campaign'}
          onStartTracking={() => {
            if (activeRecordId) handleMarkCampaignPublished(activeRecordId);
          }}
          onOpenTracker={() => setActiveWorkspace('tracker')}
        />
      )}

      {/* Proactive Mouse-Following Voice Agent with Interactive Field Suggestions & Voice Typing */}
      {activeWorkspace === 'campaign' && (
        <FloatingVoiceGuide
          stage={stage}
          guideLanguage={guideLanguage}
          business={business}
          plan={plan}
          liftForBottomBar={showBottomTrackerBar}
          onApplySuggestion={(zoneId, text) => {
            const clean = text.trim();
            if (!clean) return false;

            if (stage === 'intake' || !plan) {
              switch (zoneId) {
                case 'intake-company':
                  setBusiness((prev) => ({ ...prev, companyName: clean }));
                  return true;
                case 'intake-page':
                  setBusiness((prev) => ({ ...prev, facebookPageName: clean }));
                  return true;
                case 'intake-product':
                  setBusiness((prev) => ({ ...prev, productOrService: clean }));
                  return true;
                case 'intake-offer':
                  setBusiness((prev) => ({ ...prev, keyOffer: clean }));
                  return true;
                case 'intake-audience':
                  setBusiness((prev) => ({ ...prev, targetAudience: clean }));
                  return true;
                case 'intake-location':
                  setBusiness((prev) => ({ ...prev, targetLocation: clean }));
                  return true;
                case 'intake-website':
                  setBusiness((prev) => ({ ...prev, websiteOrPhone: clean }));
                  return true;
                case 'intake-budget': {
                  const digits = Number(clean.replace(/[^\d]/g, ''));
                  if (digits > 0) {
                    setBusiness((prev) => ({ ...prev, dailyBudget: digits }));
                    return true;
                  }
                  return false;
                }
                default:
                  return false;
              }
            }

            switch (zoneId) {
              case 'campaign-name':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  campaignStep: { ...prev.campaignStep, campaignName: clean },
                }));
                return true;
              case 'campaign-budget':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  campaignStep: { ...prev.campaignStep, recommendedDailyBudget: clean },
                }));
                return true;
              case 'adset-name':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adSetStep: { ...prev.adSetStep, adSetName: clean },
                }));
                return true;
              case 'adset-locations': {
                const items = clean
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                if (items.length === 0) return false;
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adSetStep: { ...prev.adSetStep, locations: items },
                }));
                return true;
              }
              case 'adset-interests': {
                const items = clean
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                if (items.length === 0) return false;
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adSetStep: {
                    ...prev.adSetStep,
                    detailedTargetingInterests: Array.from(
                      new Set([...items, ...prev.adSetStep.detailedTargetingInterests])
                    ).slice(0, 12),
                  },
                }));
                return true;
              }
              case 'ad-name':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adStep: { ...prev.adStep, adName: clean },
                }));
                return true;
              case 'ad-primary-text':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adStep: {
                    ...prev.adStep,
                    primaryTextVariations: prev.adStep.primaryTextVariations.map((item, idx) =>
                      idx === 0 ? { ...item, text: clean } : item
                    ),
                  },
                }));
                return true;
              case 'ad-headline':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adStep: {
                    ...prev.adStep,
                    headlineVariations: prev.adStep.headlineVariations.map((item, idx) =>
                      idx === 0 ? { ...item, text: clean } : item
                    ),
                  },
                }));
                return true;
              case 'ad-description':
                handleUpdatePlan((prev) => ({
                  ...prev,
                  adStep: {
                    ...prev.adStep,
                    descriptionVariations: prev.adStep.descriptionVariations.map((item, idx) =>
                      idx === 0 ? { ...item, text: clean } : item
                    ),
                  },
                }));
                return true;
              default:
                return false;
            }
          }}
        />
      )}

      {setupGuidesTab && (
        <MetaSetupGuidesModal
          guideLanguage={guideLanguage}
          initialTab={setupGuidesTab}
          onClose={() => setSetupGuidesTab(null)}
          onOpenReportToNext={() => {
            setSetupGuidesTab(null);
            handleOpenReportToNext(intelligenceSummaryReport, '');
          }}
        />
      )}

      {nextCampaignModalOpen && (
        <NextCampaignFromReportModal
          business={{ ...business, guideLanguage }}
          currentPlan={plan}
          guideLanguage={guideLanguage}
          initialReportText={nextCampaignInitialReport}
          initialPreviousScript={nextCampaignInitialScript}
          intelligenceSummaryReport={intelligenceSummaryReport}
          onClose={() => setNextCampaignModalOpen(false)}
          onLoadGeneratedCampaign={handleLoadGeneratedNextCampaign}
          onOpenSetupGuides={(tab) => {
            setNextCampaignModalOpen(false);
            setSetupGuidesTab(tab);
          }}
        />
      )}

      {simState && plan && (
        <InteractiveMetaAudienceSimulator
          mode={simState.mode}
          business={business}
          plan={plan}
          guideLanguage={guideLanguage}
          audiences={
            plan.preparationGuide?.customAudienceSteps &&
            plan.preparationGuide.customAudienceSteps.length > 0
              ? plan.preparationGuide.customAudienceSteps
              : buildDefaultCustomAudienceSteps(business, plan, guideLanguage)
          }
          initialAudienceIndex={simState.audienceIndex}
          onClose={() => setSimState(null)}
          onSwitchToAudience={() => setSimState({ mode: 'audience', audienceIndex: 0 })}
          onAudienceCompleted={(audName) =>
            setCompletedAudiences((prev) => (prev.includes(audName) ? prev : [...prev, audName]))
          }
          onCopied={handleMarkCopied}
        />
      )}

      {fullSimStage && plan && (
        <InteractiveFullPublishSimulator
          business={business}
          plan={plan}
          guideLanguage={guideLanguage}
          initialStage={fullSimStage}
          customCreativeImage={customCreativeImage}
          onCopied={handleMarkCopied}
          onOpenAudienceSim={() => setSimState({ mode: 'audience', audienceIndex: 0 })}
          onClose={() => setFullSimStage(null)}
        />
      )}
    </div>
  );
}
