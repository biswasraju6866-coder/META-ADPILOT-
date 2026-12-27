import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  Link2,
  Loader2,
  MessageSquareText,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, CurrencyCode, GuideLanguage } from '../../types/campaign';
import type {
  ConversationRecord,
  CreativeAuditInput,
  CreativeQualityReport,
  DropOffStage,
  LeadIntelligenceFilters,
  LeadIntentCategory,
  UnitEconomicsInput,
} from '../../types/leadIntelligence';
import {
  DROP_OFF_STAGE_META,
  LEAD_CATEGORY_LABELS,
  buildCacTrend,
  buildCampaignBreakdown,
  buildDropOffReport,
  classifyConversationEvidence,
  computeFunnelAndProfitability,
  evaluateAdCreativeQuality,
  filterConversations,
  generateCsvTemplate,
  generateSmartRecommendations,
  getEffectiveCategory,
  getEffectiveDropOff,
  parseConversationsCSV,
  redactPII,
  runCampaignDiagnosis,
} from '../../engine/leadIntelligenceEngine';
import { CTA_OPTIONS, tr } from '../../data/presets';
import { LeadIntelligenceCharts } from './LeadIntelligenceCharts';
import { safeParseJsonResponse } from '../../utils/safeFetchJson';

interface LeadIntelligenceDashboardProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  activePlan: CampaignPlan | null;
  conversations: ConversationRecord[];
  onConversationsChange: (next: ConversationRecord[]) => void;
  economics: UnitEconomicsInput;
  onEconomicsChange: (next: UnitEconomicsInput) => void;
  creativeInput: CreativeAuditInput;
  onCreativeInputChange: (next: CreativeAuditInput) => void;
  creativeAiOverlay: {
    aiSummary?: string;
    priceMismatchExplanation?: string;
    recommendations?: string[];
  } | null;
  onCreativeAiOverlayChange: (
    next: { aiSummary?: string; priceMismatchExplanation?: string; recommendations?: string[] } | null
  ) => void;
  filters: LeadIntelligenceFilters;
  onFiltersChange: (next: LeadIntelligenceFilters) => void;
  onAskAiManager: (prompt: string) => void;
  onOpenReportToNext?: (summaryReport: string, previousScript: string) => void;
  onOpenSetupGuides?: (tab?: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
}

type SubTab = 'overview' | 'audit' | 'economics' | 'diagnosis';

const CATEGORY_LIST: LeadIntentCategory[] = [
  'HIGH_INTENT',
  'MEDIUM_INTENT',
  'LOW_INTENT',
  'PRICE_MISMATCH',
  'DELIVERY_DROPOFF',
  'UNKNOWN',
];

const DROPOFF_LIST: DropOffStage[] = [
  'AFTER_ASKING_PRICE',
  'AFTER_RECEIVING_PRICE',
  'AFTER_PRODUCT_DETAILS',
  'AFTER_DELIVERY_CHARGES',
  'AFTER_DELIVERY_TIME',
  'AFTER_PAYMENT_INSTRUCTIONS',
  'AFTER_DELAYED_RESPONSE',
  'AFTER_PURCHASE_INTENT',
  'CONVERTED',
  'NONE',
];

function sym(code: CurrencyCode): string {
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return '₹';
}

function fmtCurrency(val: number | null, code: CurrencyCode): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const s = sym(code);
  const abs = Math.abs(Math.round(val)).toLocaleString();
  return val < 0 ? `-${s}${abs}` : `${s}${abs}`;
}

function fmtPct(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return `${val.toFixed(2)}%`;
}

export function LeadIntelligenceDashboard({
  guideLanguage,
  business,
  activePlan,
  conversations,
  onConversationsChange,
  economics,
  onEconomicsChange,
  creativeInput,
  onCreativeInputChange,
  creativeAiOverlay,
  onCreativeAiOverlayChange,
  filters,
  onFiltersChange,
  onAskAiManager,
  onOpenReportToNext,
  onOpenSetupGuides,
}: LeadIntelligenceDashboardProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [copiedSummaryReport, setCopiedSummaryReport] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isClassifyingAi, setIsClassifyingAi] = useState(false);
  const [isAuditingCreative, setIsAuditingCreative] = useState(false);

  // Manual single-conversation entry form
  const [manualChatOpen, setManualChatOpen] = useState(false);
  const [manualCampaign, setManualCampaign] = useState(activePlan?.campaignStep.campaignName || '');
  const [manualAdName, setManualAdName] = useState(activePlan?.adStep.adName || '');
  const [manualProduct, setManualProduct] = useState(economics.productName || business.productOrService.slice(0, 40));
  const [manualTranscript, setManualTranscript] = useState('');
  const [manualDelay, setManualDelay] = useState('');
  const [manualOrderConfirmed, setManualOrderConfirmed] = useState(false);
  const [manualOrderValue, setManualOrderValue] = useState('');

  // Optional Real Meta Graph API Fetch state (token kept strictly in component memory, never persisted)
  const [metaConnectOpen, setMetaConnectOpen] = useState(false);
  const [metaPageId, setMetaPageId] = useState('');
  const [metaToken, setMetaToken] = useState('');
  const [metaFetchCount, setMetaFetchCount] = useState(50);
  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [metaRequiredPerms, setMetaRequiredPerms] = useState<string[]>([]);

  // Recommendation approval state (never auto-modifies live campaigns!)
  const [recApprovals, setRecApprovals] = useState<Record<string, 'approved' | 'dismissed'>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter options derived strictly from actual imported records
  const filterOptions = useMemo(() => {
    const campaigns = new Set<string>();
    const adSets = new Set<string>();
    const ads = new Set<string>();
    const products = new Set<string>();
    for (const c of conversations) {
      if (c.campaignName) campaigns.add(c.campaignName);
      if (c.adSetName) adSets.add(c.adSetName);
      if (c.adName) ads.add(c.adName);
      if (c.productName) products.add(c.productName);
    }
    return {
      campaigns: Array.from(campaigns),
      adSets: Array.from(adSets),
      ads: Array.from(ads),
      products: Array.from(products),
    };
  }, [conversations]);

  const filteredConversations = useMemo(
    () => filterConversations(conversations, filters),
    [conversations, filters]
  );

  const metrics = useMemo(
    () => computeFunnelAndProfitability(filteredConversations, economics),
    [filteredConversations, economics]
  );

  const dropOffReport = useMemo(
    () => buildDropOffReport(filteredConversations),
    [filteredConversations]
  );

  const creativeReport: CreativeQualityReport = useMemo(() => {
    const base = evaluateAdCreativeQuality(creativeInput, metrics, filteredConversations);
    if (!creativeAiOverlay) return base;
    return {
      ...base,
      aiSummary: creativeAiOverlay.aiSummary || base.aiSummary,
      priceMismatchExplanation:
        creativeAiOverlay.priceMismatchExplanation || base.priceMismatchExplanation,
      recommendations:
        creativeAiOverlay.recommendations && creativeAiOverlay.recommendations.length > 0
          ? creativeAiOverlay.recommendations
          : base.recommendations,
    };
  }, [creativeInput, metrics, filteredConversations, creativeAiOverlay]);

  const diagnostics = useMemo(
    () => runCampaignDiagnosis(metrics, dropOffReport, creativeReport),
    [metrics, dropOffReport, creativeReport]
  );

  const recommendations = useMemo(
    () => generateSmartRecommendations(metrics, diagnostics, dropOffReport, creativeReport),
    [metrics, diagnostics, dropOffReport, creativeReport]
  );

  const campaignBreakdown = useMemo(
    () => buildCampaignBreakdown(filteredConversations),
    [filteredConversations]
  );

  const cacTrend = useMemo(
    () => buildCacTrend(filteredConversations, economics),
    [filteredConversations, economics]
  );

  const handleDownloadCsvTemplate = () => {
    const csv = generateCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'adpilot-conversations-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportNotice(null);
    try {
      const text = await file.text();
      const { records, warnings } = parseConversationsCSV(text);
      if (records.length === 0) {
        setImportError(warnings[0] || 'No valid conversation rows were found in this CSV file.');
        return;
      }
      onConversationsChange([...records, ...conversations]);
      setImportNotice(
        `Imported ${records.length} anonymized conversations from ${file.name}.${
          warnings.length > 0 ? ` Note: ${warnings[0]}` : ''
        }`
      );
    } catch {
      setImportError('Could not read CSV file. Please verify UTF-8 CSV format.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddManualConversation = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = redactPII(manualTranscript).trim();
    if (!cleaned) return;
    const delayNum = manualDelay.trim() ? Number(manualDelay) : null;
    const valNum = manualOrderValue.trim() ? Number(manualOrderValue) : 0;
    const classified = classifyConversationEvidence({
      transcript: cleaned,
      orderConfirmed: manualOrderConfirmed,
      responseDelayMinutes: Number.isFinite(delayNum) ? delayNum : null,
    });

    const record: ConversationRecord = {
      id: `manual_${Date.now()}`,
      customerAlias: `Customer #${conversations.length + 1}`,
      date: new Date().toISOString().slice(0, 10),
      campaignName: manualCampaign.trim() || activePlan?.campaignStep.campaignName || 'Manual Entry Campaign',
      adSetName: activePlan?.adSetStep.adSetName || 'Manual Ad Set',
      adName: manualAdName.trim() || activePlan?.adStep.adName || 'Manual Ad',
      productName: manualProduct.trim() || economics.productName || 'Product',
      transcript: cleaned,
      responseDelayMinutes: Number.isFinite(delayNum) ? delayNum : null,
      orderConfirmed: manualOrderConfirmed,
      orderValue: manualOrderConfirmed ? (valNum > 0 ? valNum : economics.productSellingPrice) : 0,
      source: 'manual',
      aiCategory: classified.category,
      aiDropOffStage: classified.dropOffStage,
      evidenceQuote: classified.evidenceQuote,
      reasoning: classified.reasoning,
      classifiedBy: 'rules',
    };

    onConversationsChange([record, ...conversations]);
    setManualTranscript('');
    setManualOrderConfirmed(false);
    setManualOrderValue('');
    setImportNotice('Conversation added with PII redaction and evidence-based classification.');
  };

  const handleFetchMetaConversations = async (e: React.FormEvent) => {
    e.preventDefault();
    setMetaError(null);
    setMetaRequiredPerms([]);
    setIsFetchingMeta(true);
    try {
      const res = await fetch('/api/lead-intelligence/meta-conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId: metaPageId,
          pageAccessToken: metaToken,
          limit: metaFetchCount,
          dateFrom: filters.dateFrom || undefined,
          dateTo: filters.dateTo || undefined,
          campaignName: activePlan?.campaignStep.campaignName || undefined,
          productName: economics.productName || undefined,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        fetchedCount?: number;
        records?: ConversationRecord[];
        error?: string;
        requiredPermissions?: string[];
      }>(res, 'Could not fetch conversations from Meta Graph API.');
      if (!parsed.ok) {
        setMetaError(parsed.error || 'Could not fetch conversations from Meta Graph API.');
        if (parsed.data?.requiredPermissions) setMetaRequiredPerms(parsed.data.requiredPermissions);
        return;
      }
      const fetched = parsed.data?.records ?? [];
      if (fetched.length === 0) {
        setMetaError('Meta Graph API returned 0 conversations for this Page ID and date range.');
        return;
      }
      onConversationsChange([...fetched, ...conversations]);
      setMetaToken(''); // Clear token from memory right after fetch
      setImportNotice(`Fetched ${fetched.length} real anonymized conversations from Meta Graph API.`);
    } catch {
      setMetaError('Network error while contacting Meta Graph API endpoint. Use CSV Import as an alternative.');
    } finally {
      setIsFetchingMeta(false);
    }
  };

  const handleRunGeminiClassification = async () => {
    if (filteredConversations.length === 0) return;
    setIsClassifyingAi(true);
    setImportError(null);
    try {
      const res = await fetch('/api/lead-intelligence/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversations: filteredConversations.slice(0, 60).map((c) => ({
            id: c.id,
            transcript: c.transcript,
            orderConfirmed: c.orderConfirmed,
            responseDelayMinutes: c.responseDelayMinutes,
          })),
          productContext: {
            productName: economics.productName || creativeInput.productName,
            actualPrice: economics.productSellingPrice || creativeInput.actualPrice,
            currency: economics.currency,
          },
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        analyzedCount?: number;
        results?: Array<{
          id: string;
          aiCategory: LeadIntentCategory;
          aiDropOffStage: DropOffStage;
          evidenceQuote: string;
          reasoning: string;
          classifiedBy: 'gemini' | 'rules';
        }>;
        error?: string;
      }>(res, 'Gemini audit could not complete.');
      if (!parsed.ok || !parsed.data?.results) {
        throw new Error(parsed.error || 'Gemini audit could not complete.');
      }
      const results = parsed.data.results;
      const map = new Map(results.map((r) => [r.id, r]));
      onConversationsChange(
        conversations.map((rec) => {
          const updated = map.get(rec.id);
          if (!updated) return rec;
          return {
            ...rec,
            aiCategory: updated.aiCategory,
            aiDropOffStage: updated.aiDropOffStage,
            evidenceQuote: updated.evidenceQuote,
            reasoning: updated.reasoning,
            classifiedBy: updated.classifiedBy,
          };
        })
      );
      setImportNotice(
        `Gemini evidence-based audit completed on ${parsed.data.analyzedCount ?? results.length} real conversations.`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'AI classification failed.');
    } finally {
      setIsClassifyingAi(false);
    }
  };

  const handleRunGeminiCreativeAudit = async () => {
    if (!creativeInput.primaryText.trim() && !creativeInput.headline.trim()) return;
    setIsAuditingCreative(true);
    try {
      const res = await fetch('/api/lead-intelligence/creative-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creativeInput,
          funnelSummary: {
            totalMessages: metrics.totalMessages,
            priceMismatchCount: metrics.categoryCounts.PRICE_MISMATCH,
            deliveryDropOffCount: metrics.categoryCounts.DELIVERY_DROPOFF,
            qualifiedLeads: metrics.qualifiedLeads,
            confirmedOrders: metrics.confirmedOrders,
          },
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        aiSummary?: string;
        priceMismatchExplanation?: string;
        recommendations?: string[];
      }>(res, 'Creative audit could not complete.');
      if (parsed.ok && parsed.data) {
        onCreativeAiOverlayChange(parsed.data);
      }
    } finally {
      setIsAuditingCreative(false);
    }
  };

  const handleLoadActiveCampaignCreative = () => {
    if (!activePlan) return;
    onCreativeInputChange({
      productName: business.productOrService.slice(0, 60) || business.companyName,
      actualPrice: economics.productSellingPrice || creativeInput.actualPrice,
      currency: business.currency,
      adName: activePlan.adStep.adName,
      primaryText: activePlan.adStep.primaryTextVariations[0]?.text || '',
      headline: activePlan.adStep.headlineVariations[0]?.text || '',
      description: activePlan.adStep.descriptionVariations[0]?.text || '',
      callToAction: activePlan.adStep.callToAction,
      deliveryInfo: creativeInput.deliveryInfo,
      targetAudience: business.targetAudience,
    });
    onCreativeAiOverlayChange(null);
  };

  const handleOverrideConversation = (
    id: string,
    patch: Partial<Pick<ConversationRecord, 'manualCategory' | 'manualDropOffStage' | 'orderConfirmed' | 'orderValue'>>
  ) => {
    onConversationsChange(
      conversations.map((rec) => (rec.id === id ? { ...rec, ...patch } : rec))
    );
  };

  const aiManagerPrompts = [
    'Why are my Meta Ads generating messages but not sales?',
    'Analyze my last 60 customer conversations.',
    'Which campaign is generating the highest-quality leads?',
    'Why are customers leaving after asking for the price?',
    'Calculate my actual customer acquisition cost.',
    'Is my campaign profitable?',
    'Which advertisement should I improve first?',
    'Show me my message-to-sale conversion funnel.',
  ];

  // All 12 required KPI Cards (Module 10)
  const kpiCards: Array<{
    label: string;
    value: string;
    sub: string;
    tone?: 'good' | 'warn' | 'bad' | 'neutral';
  }> = [
    {
      label: '1. Total Messages',
      value: metrics.totalMessages > 0 ? metrics.totalMessages.toLocaleString() : '—',
      sub: metrics.usingManualTotals ? 'From manual totals' : `${metrics.sampleSize} audited chats`,
    },
    {
      label: '2. Qualified Leads',
      value: metrics.hasData ? metrics.qualifiedLeads.toLocaleString() : '—',
      sub:
        metrics.totalMessages > 0
          ? `${((metrics.qualifiedLeads / metrics.totalMessages) * 100).toFixed(1)}% of messages`
          : 'High-intent buyers',
      tone: 'good',
    },
    {
      label: '3. Low-Intent Leads',
      value: metrics.hasData ? metrics.lowIntentLeads.toLocaleString() : '—',
      sub: `${metrics.categoryCounts.PRICE_MISMATCH} price-mismatch · ${metrics.categoryCounts.DELIVERY_DROPOFF} delivery`,
      tone: metrics.lowIntentLeads > metrics.qualifiedLeads ? 'warn' : 'neutral',
    },
    {
      label: '4. Confirmed Orders',
      value: metrics.hasData ? metrics.confirmedOrders.toLocaleString() : '—',
      sub: fmtCurrency(metrics.attributedRevenue > 0 ? metrics.attributedRevenue : null, economics.currency),
      tone: 'good',
    },
    {
      label: '5. Cost Per Message',
      value: fmtCurrency(metrics.costPerMessage, economics.currency),
      sub: `Spend: ${fmtCurrency(metrics.advertisingSpend > 0 ? metrics.advertisingSpend : null, economics.currency)}`,
    },
    {
      label: '6. Cost Per Qualified Lead',
      value: fmtCurrency(metrics.costPerQualifiedLead, economics.currency),
      sub: 'Ad spend / Qualified leads',
    },
    {
      label: '7. Customer Acquisition Cost',
      value: fmtCurrency(metrics.customerAcquisitionCost, economics.currency),
      sub:
        metrics.breakEvenCac > 0
          ? `Break-even CAC: ${fmtCurrency(metrics.breakEvenCac, economics.currency)}`
          : 'Ad spend / Confirmed orders',
      tone:
        metrics.isAdSpendSustainable === false
          ? 'bad'
          : metrics.isAdSpendSustainable === true
            ? 'good'
            : 'neutral',
    },
    {
      label: '8. Overall Conversion Rate',
      value: fmtPct(metrics.overallMessageToOrderRate),
      sub: 'Orders / Total Messages',
    },
    {
      label: '9. Qualified Lead Conv. Rate',
      value: fmtPct(metrics.qualifiedLeadToOrderRate),
      sub: 'Orders / High-Intent Leads',
      tone:
        metrics.qualifiedLeadToOrderRate !== null && metrics.qualifiedLeadToOrderRate >= 25
          ? 'good'
          : metrics.qualifiedLeadToOrderRate !== null
            ? 'warn'
            : 'neutral',
    },
    {
      label: '10. ROAS',
      value: metrics.roas !== null ? `${metrics.roas.toFixed(2)}x` : '—',
      sub: 'Revenue / Ad Spend (not profit)',
    },
    {
      label: '11. Contribution Profit',
      value: metrics.hasData ? fmtCurrency(metrics.contributionProfit, economics.currency) : '—',
      sub: `Net after ads: ${metrics.hasData ? fmtCurrency(metrics.netProfitAfterAds, economics.currency) : '—'}`,
      tone:
        metrics.hasData && metrics.netProfitAfterAds < 0
          ? 'bad'
          : metrics.hasData && metrics.netProfitAfterAds > 0
            ? 'good'
            : 'neutral',
    },
    {
      label: '12. Conversation Drop-off Rate',
      value: fmtPct(metrics.dropOffRate),
      sub: `${metrics.dropOffCount} non-converted chats`,
      tone: metrics.dropOffRate !== null && metrics.dropOffRate > 85 ? 'warn' : 'neutral',
    },
  ];

  const sampleBannerText =
    filteredConversations.length === 0
      ? metrics.usingManualTotals
        ? L(
            'বর্তমানে আপনার দেওয়া ম্যানুয়াল স্পেন্ড ও অর্ডার সংখ্যার ভিত্তিতে হিসাব দেখানো হচ্ছে (০টি চ্যাট ট্রান্সক্রিপ্ট আপলোড করা হয়েছে)।',
            'फ़िलहाल आपके द्वारा डाले गए मैनुअल स्पेंड और ऑर्डर डेटा के आधार पर विश्लेषण दिख रहा है (0 चैट ट्रांसक्रिप्ट अपलोड)।',
            'Showing analytics from your manually entered spend & order figures (0 individual transcripts imported yet).'
          )
        : L(
            'কোনো ফেক ডেটা দেখানো হচ্ছে না। আপনার আসল কাস্টমার চ্যাট CSV আপলোড করুন অথবা Economics ট্যাবে আসল অ্যাড স্পেন্ড ও অর্ডার লিখুন।',
            'कोई फेक डेटा नहीं दिखाया गया है। विश्लेषण शुरू करने के लिए Conversation Audit में CSV अपलोड करें या Economics टैब में असली आंकड़े भरें।',
            'No synthetic data is shown. Upload real conversations (CSV / Meta API) or enter actual spend & orders in Unit Economics to begin.'
          )
      : filteredConversations.length < 40
        ? L(
            `উপলব্ধ ${filteredConversations.length}টি আসল কনভার্সেশন বিশ্লেষণ করা হয়েছে (নির্ভরযোগ্য অডিটের জন্য ৪০–৬০টি চ্যাট আদর্শ)।`,
            `उपलब्ध ${filteredConversations.length} असली चैट्स का विश्लेषण किया गया है (सटीक ऑडिट के लिए 40–60 चैट्स आदर्श हैं)।`,
            `Analyzing ${filteredConversations.length} available real conversations (disclosed sample size; 40–60 conversations recommended for stronger statistical confidence).`
          )
        : L(
            `${filteredConversations.length}টি আসল কনভার্সেশন অডিট করা হয়েছে (৪০–৬০+ স্যাম্পল মানদণ্ড পূর্ণ)।`,
            `${filteredConversations.length} असली कन्वर्सेशन ऑडिट किए गए हैं (40–60+ सैंपल मानक पूरा)।`,
            `Analyzing ${filteredConversations.length} real conversations (meets the 40–60 conversation audit benchmark).`
          );

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#38BDF8]/20 pb-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold text-[#7DD3FC]">
            {L(
              'মেটা অ্যাডস সেলস ও ফানেল অডিট মডিউল',
              'मेटा ऐड्स सेल्स और फ़नल ऑडिट मॉड्यूल',
              'Independent Meta Ads Analytics & Diagnostic Module'
            )}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [text-wrap:balance]">
            Lead Quality & Sales Intelligence
          </h1>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
            {sampleBannerText}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#38BDF8]/25 bg-[#0B3C96] p-1 self-start lg:self-auto">
          {(
            [
              { id: 'overview', label: L('ওভারভিউ ও চার্ট', 'ओवरव्यू व चार्ट', 'Overview & Charts'), icon: BarChart3 },
              { id: 'audit', label: L('চ্যাট অডিট / CSV', 'चैट ऑडिट / CSV', 'Conversation Audit'), icon: MessageSquareText },
              { id: 'economics', label: L('খরচ, প্রফিট ও ক্রিয়েটিভ', 'लाभ व क्रिएटिव', 'Economics & Creative'), icon: FileSpreadsheet },
              { id: 'diagnosis', label: L('ডায়াগনোসিস ও অ্যাকশন', 'डायग्नोसिस व एक्शन', 'Diagnosis & Actions'), icon: ShieldAlert },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  subTab === tab.id
                    ? 'bg-[#0EA5E9] text-white'
                    : 'text-[#CBD5E1] hover:bg-[#1D6CE0] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Closed-Loop Report Handoff Strip: Copy Analysis Report → Build Next Campaign */}
      <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#34D399]/30 bg-[#10B981]/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#6EE7B7]">
            {L(
              'পরবর্তী ধাপ: এই রিপোর্ট কপি করে Retargeting / Scaling / Lookalike ক্যাম্পেইন বানান',
              'अगला कदम: यह रिपोर्ट कॉपी करके Retargeting / Scaling / Lookalike कैंपेन बनाएँ',
              'Closed-Loop Next Step: Send This Analysis Report to Campaigns'
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-[#E2E8F0]">
            {L(
              'রিপোর্টটি কপি করে Campaigns-এ পেস্ট করুন এবং আগের অ্যাড স্ক্রিপ্ট দিন—এজেন্ট উইনিং স্ক্রিপ্ট, কাস্টম অডিয়েন্স ও রুলসসহ নতুন ক্যাম্পেইন সাজিয়ে দেবে।',
              'रिपोर्ट कॉपी कर Campaigns में पेस्ट करें और पुरानी स्क्रिप्ट जोड़ें—एजेंट अगला पूरा कैंपेन बना देगा।',
              'Copy this report or open it directly in the Next Campaign Builder along with your previous ad script to detect winners and launch Retargeting, Scaling, or Lookalike.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenSetupGuides && (
            <button
              type="button"
              onClick={() => onOpenSetupGuides('reporting')}
              className="rounded-md border border-[#38BDF8]/35 bg-[#0E3B82] px-3 py-1.5 text-xs font-semibold text-[#BAE6FD] hover:bg-[#185AC0] whitespace-nowrap"
            >
              {L('কোন রিপোর্ট আনবেন?', 'रिपोर्ट गाइड', 'Reporting Guide')}
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              const report = [
                `Campaign Intelligence Report — ${business.companyName || 'AdPilot Campaign'}`,
                `Sample Size: ${metrics.sampleSize} conversations`,
                `Ad Spend: ${fmtCurrency(metrics.advertisingSpend, economics.currency)}`,
                `Total Messages: ${metrics.totalMessages} | Cost Per Message: ${fmtCurrency(metrics.costPerMessage, economics.currency)}`,
                `Qualified Leads: ${metrics.qualifiedLeads} | Low-Intent Leads: ${metrics.lowIntentLeads}`,
                `Confirmed Orders: ${metrics.confirmedOrders} | CAC: ${fmtCurrency(metrics.customerAcquisitionCost, economics.currency)}`,
                `Revenue: ${fmtCurrency(metrics.attributedRevenue, economics.currency)} | ROAS: ${metrics.roas !== null ? `${metrics.roas.toFixed(2)}x` : 'N/A'}`,
                `Net Profit After Ads: ${fmtCurrency(metrics.netProfitAfterAds, economics.currency)}`,
                `Top Drop-offs: ${dropOffReport.rows.slice(0, 3).map((d) => `${d.label} (${d.count})`).join(', ') || 'None'}`,
                `Price Mismatch: ${metrics.categoryCounts.PRICE_MISMATCH} | Delivery Drop-off: ${metrics.categoryCounts.DELIVERY_DROPOFF}`,
                `Key Diagnoses: ${diagnostics.slice(0, 3).map((d) => d.title).join('; ') || 'Enter more data for diagnosis'}`,
              ].join('\n');
              try {
                await navigator.clipboard.writeText(report);
              } catch {
                // ignore
              }
              setCopiedSummaryReport(true);
              window.setTimeout(() => setCopiedSummaryReport(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/40 bg-[#0E3B82] px-3 py-1.5 text-xs font-semibold text-[#E0F7FA] hover:bg-[#0EA5E9] hover:text-white whitespace-nowrap"
          >
            {copiedSummaryReport ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copiedSummaryReport
                ? L('রিপোর্ট কপি হয়েছে!', 'कॉपी हो गया!', 'Report Copied!')
                : L('রিপোর্ট কপি করুন', 'रिपोर्ट कॉपी करें', 'Copy Report')}
            </span>
          </button>
          {onOpenReportToNext && (
            <button
              type="button"
              onClick={() => {
                const report = [
                  `Campaign Intelligence Report — ${business.companyName || 'AdPilot Campaign'}`,
                  `Sample Size: ${metrics.sampleSize} conversations`,
                  `Ad Spend: ${fmtCurrency(metrics.advertisingSpend, economics.currency)}`,
                  `Total Messages: ${metrics.totalMessages} | Cost Per Message: ${fmtCurrency(metrics.costPerMessage, economics.currency)}`,
                  `Qualified Leads: ${metrics.qualifiedLeads} | Low-Intent Leads: ${metrics.lowIntentLeads}`,
                  `Confirmed Orders: ${metrics.confirmedOrders} | CAC: ${fmtCurrency(metrics.customerAcquisitionCost, economics.currency)}`,
                  `Revenue: ${fmtCurrency(metrics.attributedRevenue, economics.currency)} | ROAS: ${metrics.roas !== null ? `${metrics.roas.toFixed(2)}x` : 'N/A'}`,
                  `Net Profit After Ads: ${fmtCurrency(metrics.netProfitAfterAds, economics.currency)}`,
                  `Top Drop-offs: ${dropOffReport.rows.slice(0, 3).map((d) => `${d.label} (${d.count})`).join(', ') || 'None'}`,
                  `Price Mismatch: ${metrics.categoryCounts.PRICE_MISMATCH} | Delivery Drop-off: ${metrics.categoryCounts.DELIVERY_DROPOFF}`,
                  `Key Diagnoses: ${diagnostics.slice(0, 3).map((d) => d.title).join('; ') || 'Enter more data for diagnosis'}`,
                ].join('\n');
                onOpenReportToNext(report, creativeInput.primaryText || '');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-bold text-[#042F2E] hover:bg-[#34D399] whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {L('পরের ক্যাম্পেইন বানান →', 'अगला कैंपेन बनाएँ →', 'Build Next Campaign →')}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Global Filter Bar: Date, Campaign, Ad Set, Ad, Product */}
      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-[#38BDF8]/20 bg-[#0E3B82]/80 p-3.5">
        <div className="flex items-center gap-1.5 self-center text-xs font-semibold text-[#7DD3FC]">
          <Filter className="h-3.5 w-3.5" />
          <span>{L('ফিল্টার:', 'फ़िल्टर:', 'Filters:')}</span>
        </div>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>From</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value })}
            className="mt-0.5 rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          />
        </label>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>To</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value })}
            className="mt-0.5 rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          />
        </label>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>Campaign</span>
          <select
            value={filters.campaign}
            onChange={(e) => onFiltersChange({ ...filters, campaign: e.target.value })}
            className="mt-0.5 max-w-[160px] rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Campaigns</option>
            {filterOptions.campaigns.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>Ad Set</span>
          <select
            value={filters.adSet}
            onChange={(e) => onFiltersChange({ ...filters, adSet: e.target.value })}
            className="mt-0.5 max-w-[140px] rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Ad Sets</option>
            {filterOptions.adSets.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>Ad</span>
          <select
            value={filters.ad}
            onChange={(e) => onFiltersChange({ ...filters, ad: e.target.value })}
            className="mt-0.5 max-w-[140px] rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Ads</option>
            {filterOptions.ads.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-[11px] text-[#94A3B8]">
          <span>Product</span>
          <select
            value={filters.product}
            onChange={(e) => onFiltersChange({ ...filters, product: e.target.value })}
            className="mt-0.5 max-w-[150px] rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
          >
            <option value="ALL">All Products</option>
            {filterOptions.products.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() =>
            onFiltersChange({
              dateFrom: '',
              dateTo: '',
              campaign: 'ALL',
              adSet: 'ALL',
              ad: 'ALL',
              product: 'ALL',
            })
          }
          className="ml-auto rounded-md border border-[#38BDF8]/25 bg-[#124899] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-[#185AC0] hover:text-white"
        >
          Reset
        </button>
      </div>

      {/* TAB 1: OVERVIEW & 6 CHARTS */}
      {subTab === 'overview' && (
        <div className="mt-5 space-y-6">
          {/* Quick Onboarding Action Bar when empty */}
          {!metrics.hasData && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#38BDF8]/35 bg-[#0E3B82]/90 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  {L(
                    'আপনার আসল ক্যাম্পেইন ও কাস্টমার চ্যাট ডেটা যুক্ত করে অডিট শুরু করুন',
                    'अपने असली कैंपेन और कस्टमर चैट डेटा से ऑडिट शुरू करें',
                    'Connect Real Conversations or Spend Data to Activate Lead Intelligence'
                  )}
                </h2>
                <p className="mt-1 text-xs text-[#CBD5E1]">
                  {L(
                    'এই মডিউল কখনোই নকল/ফেক ডেটা দেখায় না। আপনার Messenger/WhatsApp CSV আপলোড করুন অথবা Economics ট্যাবে আসল মেসেজ, অর্ডার ও অ্যাড স্পেন্ড বসান।',
                    'यह मॉड्यूल कभी भी नकली आंकड़े नहीं दिखाता। अपनी CSV अपलोड करें या Economics टैब में असली खर्च और ऑर्डर भरें।',
                    'Zero fake metrics are generated. Import a conversation CSV export, connect authorized Meta Page messaging, or enter your actual ad spend & orders.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSubTab('audit')}
                  className="inline-flex items-center gap-1.5 rounded-lg canva-wave-btn px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import CSV / Chats</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('economics')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#124899] px-3.5 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#1D6CE0] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Enter Spend & Unit Economics</span>
                </button>
              </div>
            </div>
          )}

          {/* 12 KPI Cards Grid (Module 10) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {kpiCards.map((card) => (
              <div
                key={card.label}
                className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-3.5"
              >
                <div className="text-[11px] font-medium text-[#94A3B8]">{card.label}</div>
                <div
                  className={`mt-1.5 font-mono text-lg font-bold tabular-nums ${
                    card.tone === 'good'
                      ? 'text-[#6EE7B7]'
                      : card.tone === 'bad'
                        ? 'text-[#FCA5A5]'
                        : card.tone === 'warn'
                          ? 'text-[#FCD34D]'
                          : 'text-[#F8FAFC]'
                  }`}
                >
                  {card.value}
                </div>
                <div className="mt-1 truncate text-[11px] text-[#94A3B8]">{card.sub}</div>
              </div>
            ))}
          </div>

          {/* Module 04: Separate Conversion Rate Explanation Callout */}
          {metrics.hasData &&
            metrics.overallMessageToOrderRate !== null &&
            metrics.qualifiedLeadToOrderRate !== null && (
              <div className="rounded-xl border border-[#38BDF8]/32 bg-[#0E3B82]/95 p-4">
                <div className="text-xs font-bold text-[#7DD3FC]">
                  {L(
                    'কনভার্সন ব্রেকডাউন ব্যাখ্যা (Message Conversion বনাম Qualified Lead Conversion)',
                    'कन्वर्ज़न विश्लेषण (Message Conversion बनाम Qualified Lead Conversion)',
                    'Qualified Lead Conversion Analytics (Separate Funnel Ratios)'
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#E2E8F0]">
                  Overall Message-to-Order Conversion is{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {metrics.overallMessageToOrderRate.toFixed(2)}%
                  </strong>{' '}
                  ({metrics.confirmedOrders} / {metrics.totalMessages}), while Qualified Lead-to-Order
                  Conversion is{' '}
                  <strong className="font-mono tabular-nums text-[#6EE7B7]">
                    {metrics.qualifiedLeadToOrderRate.toFixed(2)}%
                  </strong>{' '}
                  ({metrics.confirmedOrders} / {metrics.qualifiedLeads}) and Lead-to-Sale Conversion
                  (High + Medium Intent) is{' '}
                  <strong className="font-mono tabular-nums text-[#BAE6FD]">
                    {metrics.leadToSaleConversionRate !== null
                      ? `${metrics.leadToSaleConversionRate.toFixed(2)}%`
                      : '—'}
                  </strong>
                  .{' '}
                  {metrics.qualifiedLeadToOrderRate >= 25 && metrics.overallMessageToOrderRate < 12
                    ? 'Your sales closing ability on qualified buyers is strong — the primary problem is lead quality, targeting relevance, or missing price clarity in your ad creative.'
                    : metrics.qualifiedLeadToOrderRate < 20
                      ? 'Even qualified buyers are not closing reliably — audit your sales conversation script, reply delay, and payment/COD instructions.'
                      : 'Keep monitoring both rates separately so creative issues and sales closing issues are never confused.'}
                </p>
              </div>
            )}

          {/* All 6 Visual Charts */}
          <LeadIntelligenceCharts
            metrics={metrics}
            dropOffReport={dropOffReport}
            campaignBreakdown={campaignBreakdown}
            cacTrend={cacTrend}
            currency={economics.currency}
            guideLanguage={guideLanguage}
          />

          {/* Module 11: Direct AI Manager Evidence-Based Questions */}
          <section className="rounded-xl border border-[#38BDF8]/25 bg-[#0E3B82]/88 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  {L(
                    'AI ম্যানেজারকে সরাসরি আপনার আসল ডেটা থেকে প্রশ্ন করুন',
                    'AI मैनेजर से सीधे अपने असली डेटा के बारे में पूछें',
                    'Ask the AI Manager (Evidence-Backed Queries)'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {L(
                    'যেকোনো প্রশ্নে ক্লিক করলে AI ম্যানেজার এই মডিউলের আসল সংখ্যা দেখে উত্তর দেবে।',
                    'किसी भी सवाल पर क्लिक करें — AI मैनेजर इस मॉड्यूल के असली आंकड़ों के आधार पर जवाब देगा।',
                    'Click any question below to query your existing AI Manager using the live data loaded in this module.'
                  )}
                </p>
              </div>
            </div>
            <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {aiManagerPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onAskAiManager(q)}
                  className="rounded-lg border border-[#38BDF8]/25 bg-[#0E3B82] px-3 py-2.5 text-left text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8] hover:bg-[#185AC0] hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CONVERSATION AUDIT SYSTEM (Modules 02, 03, 07) */}
      {subTab === 'audit' && (
        <div className="mt-5 space-y-5">
          {/* Import Controls Bar */}
          <div className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  Conversation Audit & Privacy-Safe Import
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Phone numbers and emails are automatically redacted on import. Aim for 40–60 conversations for reliable drop-off audits.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg canva-wave-btn px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload CSV Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#124899] px-3 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#185AC0] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>CSV Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManualChatOpen((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#124899] px-3 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#185AC0] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Chat Manually</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMetaConnectOpen((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#124899] px-3 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#185AC0] whitespace-nowrap"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Connect Meta API</span>
                </button>
                <button
                  type="button"
                  disabled={isClassifyingAi || filteredConversations.length === 0}
                  onClick={handleRunGeminiClassification}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#34D399]/40 bg-[#10B981]/20 px-3 py-2 text-xs font-semibold text-[#6EE7B7] hover:bg-[#10B981]/30 disabled:opacity-45 whitespace-nowrap"
                >
                  {isClassifyingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Run Gemini Audit (up to 60)</span>
                </button>
              </div>
            </div>

            {importNotice && (
              <div className="mt-3 rounded-lg border border-[#34D399]/35 bg-[#10B981]/15 px-3 py-2 text-xs text-[#6EE7B7]">
                {importNotice}
              </div>
            )}
            {importError && (
              <div className="mt-3 rounded-lg border border-[#F87171]/35 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#FCA5A5]">
                {importError}
              </div>
            )}

            {/* Optional Real Meta Graph API Panel */}
            {metaConnectOpen && (
              <form
                onSubmit={handleFetchMetaConversations}
                className="mt-4 space-y-3 rounded-lg border border-[#38BDF8]/25 bg-[#0B3C96] p-4"
              >
                <div className="text-xs font-bold text-[#E0F7FA]">
                  Authorized Meta Messaging API Fetch (graph.facebook.com v21.0)
                </div>
                <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                  Requires an authorized Page Access Token with <code className="text-[#BAE6FD]">pages_messaging</code> and{' '}
                  <code className="text-[#BAE6FD]">pages_read_engagement</code> permissions. Tokens are sent directly for this request only and are never saved to storage. If unavailable, use CSV Upload above.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={metaPageId}
                    onChange={(e) => setMetaPageId(e.target.value)}
                    placeholder="Numeric Facebook Page ID"
                    className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                  />
                  <input
                    type="password"
                    value={metaToken}
                    onChange={(e) => setMetaToken(e.target.value)}
                    placeholder="Page Access Token (or server env)"
                    className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={10}
                      max={60}
                      value={metaFetchCount}
                      onChange={(e) => setMetaFetchCount(Math.min(60, Math.max(10, Number(e.target.value) || 50)))}
                      className="w-24 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-2.5 py-2 font-mono text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="submit"
                      disabled={isFetchingMeta}
                      className="flex-1 rounded-md canva-wave-btn px-3 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-50"
                    >
                      {isFetchingMeta ? 'Fetching...' : 'Fetch Live Chats'}
                    </button>
                  </div>
                </div>
                {metaError && (
                  <div className="rounded-md border border-[#F87171]/35 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#FCA5A5]">
                    <div>{metaError}</div>
                    {metaRequiredPerms.length > 0 && (
                      <div className="mt-1 text-[11px] text-[#FDE68A]">
                        Required Meta API Permissions: {metaRequiredPerms.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </form>
            )}

            {/* Manual Real Conversation Entry Form */}
            {manualChatOpen && (
              <form
                onSubmit={handleAddManualConversation}
                className="mt-4 space-y-3 rounded-lg border border-[#38BDF8]/25 bg-[#0B3C96] p-4"
              >
                <div className="text-xs font-bold text-[#E0F7FA]">
                  Paste a Real Customer Conversation (PII Auto-Redacted)
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={manualCampaign}
                    onChange={(e) => setManualCampaign(e.target.value)}
                    placeholder="Campaign Name"
                    className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                  />
                  <input
                    type="text"
                    value={manualAdName}
                    onChange={(e) => setManualAdName(e.target.value)}
                    placeholder="Ad Name"
                    className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                  />
                  <input
                    type="text"
                    value={manualProduct}
                    onChange={(e) => setManualProduct(e.target.value)}
                    placeholder="Product Name"
                    className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={manualTranscript}
                  onChange={(e) => setManualTranscript(e.target.value)}
                  placeholder="Paste actual chat lines here (e.g. Customer: Price please? | Business: ₹4,200 | Customer: ...)"
                  className="w-full rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="number"
                    min={0}
                    value={manualDelay}
                    onChange={(e) => setManualDelay(e.target.value)}
                    placeholder="Reply delay (mins)"
                    className="w-36 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC]"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#E2E8F0]">
                    <input
                      type="checkbox"
                      checked={manualOrderConfirmed}
                      onChange={(e) => setManualOrderConfirmed(e.target.checked)}
                    />
                    <span>Order Confirmed</span>
                  </label>
                  {manualOrderConfirmed && (
                    <input
                      type="number"
                      min={0}
                      value={manualOrderValue}
                      onChange={(e) => setManualOrderValue(e.target.value)}
                      placeholder={`Order Value (${sym(economics.currency)})`}
                      className="w-36 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC]"
                    />
                  )}
                  <button
                    type="submit"
                    className="ml-auto rounded-md canva-wave-btn px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
                  >
                    Add & Classify
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Individual Conversation Classifications & Manual Override Table */}
          <div className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                Individual Conversation Audit ({filteredConversations.length})
              </h3>
              {conversations.length > 0 && (
                <button
                  type="button"
                  onClick={() => onConversationsChange([])}
                  className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/30 bg-[#EF4444]/10 px-2.5 py-1 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear All Conversations</span>
                </button>
              )}
            </div>

            {filteredConversations.length === 0 ? (
              <p className="mt-4 text-xs text-[#94A3B8]">
                No conversations match the current filter. Upload a real CSV export or add conversations above to inspect evidence quotes and apply manual overrides.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#38BDF8]/20 text-[11px] font-semibold text-[#94A3B8]">
                      <th className="py-2 pr-3">Customer / Campaign</th>
                      <th className="px-3 py-2">Evidence Quote & Transcript</th>
                      <th className="px-3 py-2">Lead Category (Manual Override)</th>
                      <th className="px-3 py-2">Drop-off Stage</th>
                      <th className="py-2 pl-3 text-right">Order</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#38BDF8]/12">
                    {filteredConversations.map((rec) => {
                      const effectiveCat = getEffectiveCategory(rec);
                      const effectiveDrop = getEffectiveDropOff(rec);
                      return (
                        <tr key={rec.id} className="align-top hover:bg-[#1D6CE0]/40">
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-[#F8FAFC]">{rec.customerAlias}</div>
                            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                              {rec.date} · {rec.campaignName}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {rec.adName} · {rec.classifiedBy === 'gemini' ? 'Gemini verified' : 'Rule evidence'}
                              {rec.manualCategory ? ' · Manual override' : ''}
                            </div>
                          </td>
                          <td className="max-w-[340px] px-3 py-3">
                            <div className="font-medium text-[#E0F7FA]">“{rec.evidenceQuote}”</div>
                            <div className="mt-1 text-[11px] text-[#94A3B8]">{rec.reasoning}</div>
                            {rec.responseDelayMinutes !== null && (
                              <div className="mt-0.5 font-mono text-[10px] text-[#7DD3FC]">
                                Reply delay: {rec.responseDelayMinutes}m
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={effectiveCat}
                              aria-label={`Override category for ${rec.customerAlias}`}
                              onChange={(e) =>
                                handleOverrideConversation(rec.id, {
                                  manualCategory: e.target.value as LeadIntentCategory,
                                })
                              }
                              className="w-full rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-2 py-1.5 text-xs text-[#F8FAFC]"
                            >
                              {CATEGORY_LIST.map((cat) => (
                                <option key={cat} value={cat}>
                                  {LEAD_CATEGORY_LABELS[cat].en}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <select
                              value={effectiveDrop}
                              aria-label={`Override drop-off stage for ${rec.customerAlias}`}
                              onChange={(e) =>
                                handleOverrideConversation(rec.id, {
                                  manualDropOffStage: e.target.value as DropOffStage,
                                })
                              }
                              className="w-full rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-2 py-1.5 text-xs text-[#F8FAFC]"
                            >
                              {DROPOFF_LIST.map((st) => (
                                <option key={st} value={st}>
                                  {DROP_OFF_STAGE_META[st].label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#E2E8F0]">
                              <input
                                type="checkbox"
                                checked={rec.orderConfirmed}
                                onChange={(e) =>
                                  handleOverrideConversation(rec.id, {
                                    orderConfirmed: e.target.checked,
                                    orderValue: e.target.checked
                                      ? rec.orderValue || economics.productSellingPrice
                                      : 0,
                                  })
                                }
                              />
                              <span className="font-mono tabular-nums">
                                {rec.orderConfirmed
                                  ? fmtCurrency(rec.orderValue || economics.productSellingPrice, economics.currency)
                                  : 'No'}
                              </span>
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: UNIT ECONOMICS & AD CREATIVE QUALITY INTELLIGENCE (Modules 05 & 06) */}
      {subTab === 'economics' && (
        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Module 06: Ad Spend & Profitability Calculator */}
          <section className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#F8FAFC]">
                Ad Spend, Unit Economics & Profitability
              </h2>
              <select
                value={economics.currency}
                onChange={(e) =>
                  onEconomicsChange({ ...economics, currency: e.target.value as CurrencyCode })
                }
                aria-label="Currency"
                className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-2 py-1 text-xs text-[#F8FAFC]"
              >
                <option value="INR">INR (₹)</option>
                <option value="NPR">NPR (रू)</option>
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Profitability is evaluated against true Contribution Margin — never by Revenue or ROAS alone.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                { key: 'productSellingPrice', label: 'Product Selling Price' },
                { key: 'productCost', label: 'Product Cost (COGS)' },
                { key: 'shippingCost', label: 'Shipping Cost / Order' },
                { key: 'packagingCost', label: 'Packaging Cost / Order' },
                { key: 'paymentGatewayFee', label: 'Payment Gateway Fee / Order' },
                { key: 'otherVariableCosts', label: 'Other Variable Costs / Order' },
                { key: 'advertisingSpend', label: 'Total Advertising Spend' },
              ].map((field) => (
                <label key={field.key} className="block text-xs text-[#CBD5E1]">
                  <span>{field.label}</span>
                  <input
                    type="number"
                    min={0}
                    value={economics[field.key as keyof UnitEconomicsInput] as number}
                    onChange={(e) =>
                      onEconomicsChange({
                        ...economics,
                        [field.key]: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 font-mono text-xs tabular-nums text-[#F8FAFC]"
                  />
                </label>
              ))}
            </div>

            {/* Optional Manual Funnel Totals (when user hasn't exported chat transcripts yet) */}
            <div className="mt-5 border-t border-[#38BDF8]/18 pt-4">
              <div className="text-xs font-semibold text-[#7DD3FC]">
                Actual Campaign Totals (Optional override when CSV transcripts are unavailable)
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { key: 'totalMessagesManual', label: 'Total Messages' },
                  { key: 'priceInquiriesManual', label: 'Price Inquiries' },
                  { key: 'productDetailInquiriesManual', label: 'Product Detail Inquiries' },
                  { key: 'qualifiedLeadsManual', label: 'High-Intent Leads' },
                  { key: 'confirmedOrdersManual', label: 'Confirmed Orders' },
                  { key: 'attributedRevenueManual', label: 'Attributed Revenue' },
                ].map((f) => {
                  const val = economics[f.key as keyof UnitEconomicsInput] as number | null;
                  return (
                    <label key={f.key} className="block text-[11px] text-[#94A3B8]">
                      <span>{f.label}</span>
                      <input
                        type="number"
                        min={0}
                        value={val ?? ''}
                        placeholder={conversations.length > 0 ? 'Auto from chats' : '0'}
                        onChange={(e) =>
                          onEconomicsChange({
                            ...economics,
                            [f.key]: e.target.value === '' ? null : Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-[#38BDF8]/25 bg-[#0B3C96] px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#F8FAFC]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Margin Distinction Summary */}
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#38BDF8]/18 pt-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-[#94A3B8]">Gross Margin / Order</div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#F8FAFC]">
                  {fmtCurrency(metrics.grossMarginPerOrder, economics.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">Contribution Margin</div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#BAE6FD]">
                  {fmtCurrency(metrics.contributionMarginPerOrder, economics.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">Break-even CAC</div>
                <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#6EE7B7]">
                  {fmtCurrency(metrics.breakEvenCac, economics.currency)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#94A3B8]">Net Profit After Ads</div>
                <div
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    metrics.netProfitAfterAds < 0 ? 'text-[#FCA5A5]' : 'text-[#6EE7B7]'
                  }`}
                >
                  {fmtCurrency(metrics.netProfitAfterAds, economics.currency)}
                </div>
              </div>
            </div>
          </section>

          {/* Module 05: Ad Creative Quality Intelligence */}
          <section className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#F8FAFC]">
                Ad Creative Quality Intelligence (10-Point Audit)
              </h2>
              <div className="flex gap-2">
                {activePlan && (
                  <button
                    type="button"
                    onClick={handleLoadActiveCampaignCreative}
                    className="rounded-md border border-[#38BDF8]/30 bg-[#124899] px-2.5 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#185AC0]"
                  >
                    Load Active Campaign Ad
                  </button>
                )}
                <button
                  type="button"
                  disabled={isAuditingCreative || (!creativeInput.primaryText.trim() && !creativeInput.headline.trim())}
                  onClick={handleRunGeminiCreativeAudit}
                  className="inline-flex items-center gap-1 rounded-md bg-[#0EA5E9] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2563EB] disabled:opacity-45"
                >
                  {isAuditingCreative ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  <span>AI Creative Audit</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={creativeInput.productName}
                  onChange={(e) => onCreativeInputChange({ ...creativeInput, productName: e.target.value })}
                  placeholder="Product Name (e.g. Premium Leather Backpack)"
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
                />
                <input
                  type="number"
                  min={0}
                  value={creativeInput.actualPrice || ''}
                  onChange={(e) =>
                    onCreativeInputChange({ ...creativeInput, actualPrice: Math.max(0, Number(e.target.value) || 0) })
                  }
                  placeholder={`Actual Product Price (${sym(creativeInput.currency)})`}
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                />
              </div>
              <textarea
                rows={3}
                value={creativeInput.primaryText}
                onChange={(e) => onCreativeInputChange({ ...creativeInput, primaryText: e.target.value })}
                placeholder="Paste your actual Meta Ad Primary Text here..."
                className="w-full rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={creativeInput.headline}
                  onChange={(e) => onCreativeInputChange({ ...creativeInput, headline: e.target.value })}
                  placeholder="Ad Headline"
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
                />
                <select
                  value={creativeInput.callToAction}
                  onChange={(e) => onCreativeInputChange({ ...creativeInput, callToAction: e.target.value })}
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
                >
                  {CTA_OPTIONS.map((cta) => (
                    <option key={cta} value={cta}>
                      CTA: {cta}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={creativeInput.deliveryInfo}
                  onChange={(e) => onCreativeInputChange({ ...creativeInput, deliveryInfo: e.target.value })}
                  placeholder="Delivery info mentioned in ad (leave blank if omitted)"
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
                />
                <input
                  type="text"
                  value={creativeInput.targetAudience}
                  onChange={(e) => onCreativeInputChange({ ...creativeInput, targetAudience: e.target.value })}
                  placeholder="Target Customer Persona"
                  className="rounded-md border border-[#38BDF8]/30 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
            </div>

            {creativeReport.criteria.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-[#38BDF8]/18 pt-4">
                <div
                  className={`rounded-lg border p-3 text-xs ${
                    creativeReport.priceMismatchDetected
                      ? 'border-[#F59E0B]/40 bg-[#F59E0B]/12 text-[#FDE68A]'
                      : 'border-[#34D399]/35 bg-[#10B981]/12 text-[#A7F3D0]'
                  }`}
                >
                  <div className="font-bold">
                    {creativeReport.priceMismatchDetected
                      ? 'Price & Positioning Mismatch Detected (Curiosity Traffic Risk)'
                      : creativeReport.attractsBuyersOrCuriosity === 'purchase_ready'
                        ? 'Creative Signals Purchase-Ready Buyers'
                        : 'Mixed Buyer / Curiosity Signals'}
                  </div>
                  <p className="mt-1 leading-relaxed">{creativeReport.priceMismatchExplanation}</p>
                  {creativeReport.aiSummary && (
                    <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[#E2E8F0]">
                      {creativeReport.aiSummary}
                    </p>
                  )}
                </div>

                <div className="max-h-[260px] divide-y divide-[#38BDF8]/12 overflow-y-auto pr-1 text-xs">
                  {creativeReport.criteria.map((c) => (
                    <div key={c.id} className="py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">{c.criterion}</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            c.status === 'strong'
                              ? 'text-[#6EE7B7]'
                              : c.status === 'weak'
                                ? 'text-[#FCD34D]'
                                : 'text-[#FCA5A5]'
                          }`}
                        >
                          {c.status === 'strong' ? 'Strong' : c.status === 'weak' ? 'Needs Clarity' : 'Missing'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#CBD5E1]">{c.finding}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: INTELLIGENT CAMPAIGN DIAGNOSIS & SMART RECOMMENDATION ENGINE (Modules 08 & 09) */}
      {subTab === 'diagnosis' && (
        <div className="mt-5 space-y-6">
          {/* Module 08: Diagnostic Assessment */}
          <section className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              Intelligent Campaign Diagnosis (Pre-Scaling Assessment)
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Always diagnoses funnel leaks, lead quality gaps, and contribution margin sustainability BEFORE recommending budget increases or new campaigns.
            </p>

            {diagnostics.length === 0 ? (
              <p className="mt-4 text-xs text-[#94A3B8]">
                No diagnostic findings yet. Import real conversations or enter your actual ad spend, messages, and orders to run a diagnosis.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {diagnostics.map((d) => (
                  <div
                    key={d.id}
                    className={`rounded-lg border p-4 text-xs ${
                      d.severity === 'critical'
                        ? 'border-[#F87171]/35 bg-[#EF4444]/10'
                        : d.severity === 'warning'
                          ? 'border-[#F59E0B]/35 bg-[#F59E0B]/10'
                          : 'border-[#34D399]/35 bg-[#10B981]/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-[#F8FAFC]">
                      {d.severity === 'healthy' ? (
                        <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" />
                      ) : (
                        <AlertTriangle
                          className={`h-4 w-4 ${d.severity === 'critical' ? 'text-[#FCA5A5]' : 'text-[#FCD34D]'}`}
                        />
                      )}
                      <span>{d.title}</span>
                    </div>
                    <p className="mt-1.5 text-[#E2E8F0]">
                      <strong className="text-[#7DD3FC]">Evidence:</strong> {d.evidence}
                    </p>
                    <p className="mt-1 text-[#CBD5E1]">
                      <strong className="text-[#7DD3FC]">Diagnosis:</strong> {d.diagnosis}
                    </p>
                    <p className="mt-1 text-[#F8FAFC]">
                      <strong className="text-[#6EE7B7]">Investigate First:</strong> {d.investigateFirst}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Module 09: Smart Recommendation Engine (User Approval Required) */}
          <section className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/88 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC]">
                  Smart Recommendation Engine (Approval Required)
                </h2>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  Active Meta campaigns are NEVER automatically modified. Review each prioritized action and approve explicitly before applying changes.
                </p>
              </div>
              <span className="font-mono text-xs text-[#7DD3FC]">
                {recommendations.length} prioritized actions
              </span>
            </div>

            {recommendations.length === 0 ? (
              <p className="mt-4 text-xs text-[#94A3B8]">
                Import conversations, enter unit economics, or evaluate an ad creative to generate prioritized recommendations.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {recommendations.map((rec) => {
                  const status = recApprovals[rec.id];
                  return (
                    <article
                      key={rec.id}
                      className="rounded-xl border border-[#38BDF8]/24 bg-[#0B3C96]/90 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#FCD34D]">
                            {rec.priorityLevel} · {rec.category.replace(/_/g, ' ')}
                          </div>
                          <h3 className="mt-0.5 text-sm font-bold text-[#F8FAFC]">
                            {rec.identifiedProblem}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {status === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6EE7B7]">
                              <Check className="h-3.5 w-3.5" />
                              Approved for Manual Execution
                            </span>
                          ) : status === 'dismissed' ? (
                            <span className="text-xs text-[#94A3B8]">Dismissed</span>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecApprovals((prev) => ({ ...prev, [rec.id]: 'approved' }))
                                }
                                className="rounded-md canva-wave-btn px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
                              >
                                Approve Action
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setRecApprovals((prev) => ({ ...prev, [rec.id]: 'dismissed' }))
                                }
                                className="rounded-md border border-[#38BDF8]/25 bg-[#124899] px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:text-white"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <span className="font-semibold text-[#7DD3FC]">Supporting Data: </span>
                          <span className="text-[#CBD5E1]">{rec.supportingData}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#7DD3FC]">Root Cause Hypothesis: </span>
                          <span className="text-[#CBD5E1]">{rec.rootCauseHypothesis}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#7DD3FC]">Recommended Solution: </span>
                          <span className="text-[#F8FAFC]">{rec.recommendedSolution}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#6EE7B7]">Expected Impact: </span>
                          <span className="text-[#E2E8F0]">{rec.expectedImpact}</span>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-[#38BDF8]/15 pt-2.5">
                        <div className="font-semibold text-[#E2E8F0]">Implementation Steps:</div>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[#CBD5E1]">
                          {rec.implementationSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
