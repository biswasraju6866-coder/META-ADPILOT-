import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../types/campaign';
import {
  computeRoiAndScaling,
  formatCurrencyAmount,
  loadLearnedStrategies,
  loadRoiDeals,
  matchLearnedStrategiesToBusiness,
  saveLearnedStrategies,
  saveRoiDeals,
  type LearnedStrategyRule,
  type ProjectSaleRecord,
  type ScalingVerdictId,
} from '../types/strategyBrain';
import { tr } from '../data/presets';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface StrategyBrainPanelProps {
  business: Partial<BusinessProfile>;
  guideLanguage: GuideLanguage;
  onLearnedStrategiesChange?: (list: LearnedStrategyRule[]) => void;
}

type PanelTab = 'brain' | 'roi';

function getBusinessKey(companyName?: string): string {
  const cleaned = (companyName || '').trim().toLowerCase().replace(/\s+/g, '_');
  return cleaned || 'default_business';
}

function copyTextSafe(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => false);
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

export function StrategyBrainPanel({
  business,
  guideLanguage,
  onLearnedStrategiesChange,
}: StrategyBrainPanelProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [activeTab, setActiveTab] = useState<PanelTab>('brain');
  const [strategies, setStrategies] = useState<LearnedStrategyRule[]>(() => loadLearnedStrategies());
  const [deals, setDeals] = useState<ProjectSaleRecord[]>(() => loadRoiDeals());

  // Strategy Brain learning state
  const [rawStrategyText, setRawStrategyText] = useState('');
  const [isLearning, setIsLearning] = useState(false);
  const [learnError, setLearnError] = useState<string | null>(null);
  const [learnSuccessMsg, setLearnSuccessMsg] = useState<string | null>(null);

  // Deal logger form state
  const [dealType, setDealType] = useState<'project' | 'sale'>('project');
  const [dealTitle, setDealTitle] = useState('');
  const [revenueInput, setRevenueInput] = useState('');
  const [costInput, setCostInput] = useState('');
  const [adSpendInput, setAdSpendInput] = useState('');
  const [leadsInput, setLeadsInput] = useState('');
  const [reinvestPct, setReinvestPct] = useState(30);
  const [dealError, setDealError] = useState<string | null>(null);

  // Auto-resetting copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const currency = business.currency || 'INR';
  const currentDailyBudget = Number(business.dailyBudget) || 500;
  const businessKey = useMemo(() => getBusinessKey(business.companyName), [business.companyName]);

  useEffect(() => {
    saveLearnedStrategies(strategies);
    onLearnedStrategiesChange?.(strategies);
  }, [strategies, onLearnedStrategiesChange]);

  useEffect(() => {
    saveRoiDeals(deals);
  }, [deals]);

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (!ok) return;
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const matchedResults = useMemo(
    () => matchLearnedStrategiesToBusiness(strategies, business),
    [strategies, business]
  );

  const matchedIds = useMemo(
    () => new Set(matchedResults.map((m) => m.strategy.id)),
    [matchedResults]
  );

  const businessDeals = useMemo(
    () => deals.filter((d) => d.businessKey === businessKey),
    [deals, businessKey]
  );

  const roiAnalysis = useMemo(
    () => computeRoiAndScaling(businessDeals, currentDailyBudget, reinvestPct),
    [businessDeals, currentDailyBudget, reinvestPct]
  );

  const handleLearnStrategy = async () => {
    const trimmed = rawStrategyText.trim();
    if (trimmed.length < 20) {
      setLearnError(
        L(
          'অন্তত ২০ অক্ষরের একটি আসল স্ট্র্যাটেজি, নোট বা কেস স্টাডি পেস্ট করুন।',
          'कम से कम 20 अक्षरों की एक वास्तविक स्ट्रैटेजी, नोट या केस स्टडी पेस्ट करें।',
          'Paste a real strategy, note, or case study (at least 20 characters).'
        )
      );
      return;
    }

    setIsLearning(true);
    setLearnError(null);
    setLearnSuccessMsg(null);
    try {
      const response = await fetch('/api/agent/learn-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: trimmed,
          guideLanguage,
          currentBusiness: {
            companyName: business.companyName,
            productOrService: business.productOrService,
            goal: business.goal,
            dailyBudget: business.dailyBudget,
            currency: business.currency,
          },
        }),
      });

      const parsed = await safeParseJsonResponse<{
        learned?: Omit<LearnedStrategyRule, 'id' | 'createdAt' | 'rawInput' | 'timesApplied' | 'enabled'>;
      }>(response, 'Could not analyze this strategy right now.');

      if (!parsed.ok || !parsed.data?.learned) {
        throw new Error(parsed.error || 'Could not analyze this strategy right now.');
      }

      const newRule: LearnedStrategyRule = {
        ...parsed.data.learned,
        id: `lstrat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        rawInput: trimmed,
        timesApplied: 0,
        enabled: true,
      };

      setStrategies((prev) => [newRule, ...prev]);
      setRawStrategyText('');
      setLearnSuccessMsg(
        L(
          `"${newRule.title}" পড়া ও সেভ করা হয়েছে — এরপর উপযুক্ত ব্যবসার সাথে অটো-ম্যাচ হবে।`,
          `"${newRule.title}" पढ़कर सेव किया गया — आगे सही बिज़नेस से ऑटो-मैच होगा।`,
          `Learned & saved "${newRule.title}" — it will now auto-match suitable businesses.`
        )
      );
      window.setTimeout(() => setLearnSuccessMsg(null), 5000);
    } catch (err) {
      setLearnError(
        err instanceof Error ? err.message : 'Could not analyze this strategy right now.'
      );
    } finally {
      setIsLearning(false);
    }
  };

  const toggleStrategyEnabled = (id: string) => {
    setStrategies((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const deleteStrategy = (id: string) => {
    setStrategies((prev) => prev.filter((item) => item.id !== id));
  };

  const applyMarginPreset = (marginPct: number) => {
    const rev = Number(revenueInput);
    if (!Number.isFinite(rev) || rev <= 0) return;
    const fulfillment = Math.round(rev * (1 - marginPct / 100));
    setCostInput(String(fulfillment));
  };

  const previewRev = Math.max(0, Number(revenueInput) || 0);
  const previewCost = Math.max(0, Number(costInput) || 0);
  const previewSpend = Math.max(0, Number(adSpendInput) || 0);
  const previewNet = previewRev - previewCost - previewSpend;
  const previewRoi = previewSpend > 0 ? (previewNet / previewSpend) * 100 : 0;

  const handleAddDeal = () => {
    const rev = Number(revenueInput);
    const cost = Number(costInput || 0);
    const spend = Number(adSpendInput);
    const leads = leadsInput.trim() ? Number(leadsInput) : undefined;

    if (!dealTitle.trim()) {
      setDealError(
        L(
          'প্রজেক্ট বা সেল-এর নাম লিখুন।',
          'प्रोजेक्ट या सेल का नाम लिखें।',
          'Enter a project or sale name.'
        )
      );
      return;
    }
    if (!Number.isFinite(rev) || rev <= 0 || !Number.isFinite(spend) || spend <= 0) {
      setDealError(
        L(
          'সঠিক প্রজেক্ট ভ্যালু এবং বিজ্ঞাপন খরচ (Ad Spend) দিন।',
          'सही प्रोजेक्ट वैल्यू और विज्ञापन खर्च (Ad Spend) भरें।',
          'Enter valid positive Revenue Value and Ad Spend Used.'
        )
      );
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setDealError(
        L(
          'ডেলিভারি/প্রোডাকশন খরচ শূন্য বা তার বেশি হতে হবে।',
          'डिलीवरी/प्रोडक्शन खर्च 0 या उससे ज़्यादा होना चाहिए।',
          'Fulfillment cost must be 0 or higher.'
        )
      );
      return;
    }

    setDealError(null);
    const record: ProjectSaleRecord = {
      id: `deal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      businessKey,
      date: new Date().toISOString().slice(0, 10),
      type: dealType,
      title: dealTitle.trim(),
      revenueValue: Math.round(rev),
      fulfillmentCost: Math.round(cost),
      adSpendUsed: Math.round(spend),
      leadsGenerated: leads && Number.isFinite(leads) && leads > 0 ? Math.round(leads) : undefined,
    };

    setDeals((prev) => [record, ...prev]);
    setDealTitle('');
    setRevenueInput('');
    setCostInput('');
    setAdSpendInput('');
    setLeadsInput('');
  };

  const deleteDeal = (id: string) => {
    setDeals((prev) => prev.filter((d) => d.id !== id));
  };

  const verdictMeta: Record<
    ScalingVerdictId,
    { label: string; badge: string; tone: string; advice: string }
  > = {
    fix: {
      label: L('FIX MODE — এখন স্কেল করবেন না', 'FIX MODE — अभी स्केल न करें', 'FIX MODE — Do Not Scale'),
      badge: 'HOLD BUDGET',
      tone: 'border-rose-400/45 bg-rose-500/15 text-rose-100',
      advice: L(
        'নেট লাভ কম বা লোকসান হচ্ছে। বাজেট না বাড়িয়ে আগে অফার, অ্যাড ক্রিয়েটিভ এবং কল/হোয়াটসঅ্যাপ ফলো-আপ ঠিক করুন।',
        'नेट प्रॉफिट कम या नुकसान में है। बजट बढ़ाए बिना पहले ऑफर, ऐड क्रिएटिव और फॉलो-अप सुधारें।',
        'Net profit is negative or razor-thin. Fix offer, creative hook, and sales follow-up before adding budget.'
      ),
    },
    hold: {
      label: L('HOLD & OPTIMIZE — স্থির রাখুন', 'HOLD & OPTIMIZE — स्थिर रखें', 'HOLD & OPTIMIZE'),
      badge: 'OPTIMIZE FIRST',
      tone: 'border-amber-400/45 bg-amber-500/15 text-amber-100',
      advice: L(
        'ব্যবসা লাভে আছে, কিন্তু ROI এখনো ৮০%-এর নিচে। খরচ বেশি এমন অ্যাড বন্ধ করুন ও রিটার্গেটিং চালু করে লাভ বাড়ান।',
        'बिज़नेस प्रॉफिट में है, पर ROI 80% से कम है। महंगे ऐड बंद करें और रिटारगेटिंग से मार्जिन सुधारें।',
        'Profitable, but ROI is below 80%. Cut expensive ads, improve closing rate, and add retargeting first.'
      ),
    },
    scale_steady: {
      label: L(
        'CONTROLLED SCALE — নিরাপদভাবে +১২% / সপ্তাহ',
        'CONTROLLED SCALE — सुरक्षित +12% / सप्ताह',
        'CONTROLLED SCALE — +12% / Week'
      ),
      badge: 'SAFE TO SCALE',
      tone: 'border-[#38BDF8]/50 bg-[#2473EE]/20 text-sky-50',
      advice: L(
        'ভালো ROI (৮০%–১৯৯%)। একসাথে বাজেট ডাবল করবেন না—প্রতি ৭২ ঘণ্টা দেখে সপ্তাহে ১২% করে বাড়ান।',
        'अच्छा ROI (80%–199%)। बजट अचानक डबल न करें—हर 72 घंटे में देखकर सप्ताह में 12% बढ़ाएं।',
        'Healthy ROI (80%–199%). Avoid doubling spend—step up winners +12% weekly after checking 72-hr stability.'
      ),
    },
    scale_growth: {
      label: L(
        'PROFITABLE GROWTH — লাভ থেকে +১৮% / সপ্তাহ',
        'PROFITABLE GROWTH — प्रॉफिट से +18% / सप्ताह',
        'PROFITABLE GROWTH — +18% / Week'
      ),
      badge: 'PROVEN WINNER',
      tone: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-50',
      advice: L(
        'শক্তিশালী ROI (২০০%+)। শুধুমাত্র নেট লাভের একটি নিরাপদ অংশ (২০%–৪০%) পুনরায় বিনিয়োগ করুন এবং বাকি টাকা ব্যাংকে রাখুন।',
        'मज़बूत ROI (200%+)। नेट प्रॉफिट का केवल सुरक्षित हिस्सा (20%–40%) री-इन्वेस्ट करें, बाकी बैंक में रखें।',
        'Strong ROI (200%+). Reinvest only a safe slice (20%–40%) of net profit into ads and keep the rest in cash reserves.'
      ),
    },
  };

  const activeVerdict = verdictMeta[roiAnalysis.verdict];

  const revTotalSafe = Math.max(1, roiAnalysis.totalRevenue);
  const costBarPct = Math.min(100, (roiAnalysis.totalFulfillmentCost / revTotalSafe) * 100);
  const adBarPct = Math.min(100 - costBarPct, (roiAnalysis.totalAdSpend / revTotalSafe) * 100);
  const profitBarPct = Math.max(0, 100 - costBarPct - adBarPct);

  const buildScalingCopyText = () => {
    const lines = [
      `ROI & Scaling Plan — ${business.companyName || 'Business'}`,
      `Logged Deals: ${roiAnalysis.dealCount}`,
      `Total Revenue: ${formatCurrencyAmount(roiAnalysis.totalRevenue, currency)}`,
      `Fulfillment Cost: ${formatCurrencyAmount(roiAnalysis.totalFulfillmentCost, currency)}`,
      `Total Ad Spend: ${formatCurrencyAmount(roiAnalysis.totalAdSpend, currency)}`,
      `Net Profit: ${formatCurrencyAmount(roiAnalysis.netProfit, currency)}`,
      `Real ROI: ${Math.round(roiAnalysis.roiPct)}% | ROAS: ${roiAnalysis.roas.toFixed(2)}x (Break-even: ${roiAnalysis.breakevenRoas.toFixed(2)}x)`,
      `Verdict: ${activeVerdict.label}`,
      '',
      `Profit Reinvestment (${reinvestPct}%): ${formatCurrencyAmount(roiAnalysis.reinvestableCash, currency)} (Kept in Bank: ${formatCurrencyAmount(roiAnalysis.keptInBankCash, currency)})`,
      `Recommended Next Daily Budget: ${formatCurrencyAmount(roiAnalysis.recommendedNextDailyBudget, currency)}/day`,
      `- 70% Cold Testing/Acquisition: ${formatCurrencyAmount(roiAnalysis.coldSplitDaily, currency)}/day`,
      `- 20% Retargeting: ${formatCurrencyAmount(roiAnalysis.retargetingSplitDaily, currency)}/day`,
      `- 10% New Creative Testing: ${formatCurrencyAmount(roiAnalysis.testingSplitDaily, currency)}/day`,
      '',
      '4-Week Realistic Scaling Roadmap:',
      ...roiAnalysis.weeklyRoadmap.map(
        (step) =>
          `Week ${step.week}: ${formatCurrencyAmount(step.dailyBudget, currency)}/day (${formatCurrencyAmount(step.weeklySpend, currency)}/wk) | Est. Rev: ${formatCurrencyAmount(step.projectedRevenue, currency)} | Est. Net: ${formatCurrencyAmount(step.projectedNetProfit, currency)} — ${step.actionNote}`
      ),
    ];
    return lines.join('\n');
  };

  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-[#0B3C96]/90 shadow-[0_14px_34px_rgba(6,28,74,0.35)]">
      {/* Header & Tabs */}
      <div className="flex flex-col gap-3 border-b border-white/[0.12] bg-[#0E3B82]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <h4 className="text-xs font-bold tracking-wide text-white sm:text-sm">
              {L(
                'Strategy Brain ও বাস্তবসম্মত ROI স্কেলিং',
                'Strategy Brain और रियलिस्टिक ROI स्केलिंग',
                'Strategy Brain & Realistic ROI Scaling'
              )}
            </h4>
          </div>
          <p className="mt-0.5 text-[11px] text-blue-100/80">
            {L(
              'নিজের স্ট্র্যাটেজি শিখিয়ে রাখুন এবং আসল প্রজেক্ট/সেলের ROI থেকে নিরাপদভাবে স্কেল করুন।',
              'अपनी स्ट्रैटेजी सिखाएं और असली प्रोजेक्ट/सेल के ROI से सुरक्षित स्केल करें।',
              'Teach custom playbooks for auto-matching and scale budgets strictly from real deal profit.'
            )}
          </p>
        </div>

        <div className="inline-flex shrink-0 rounded-xl border border-white/[0.16] bg-[#0B3C96] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('brain')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
              activeTab === 'brain'
                ? 'bg-[#2473EE] text-white shadow-sm'
                : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{L('Strategy Brain', 'Strategy Brain', 'Strategy Brain')}</span>
            {strategies.length > 0 && (
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                {strategies.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('roi')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
              activeTab === 'roi'
                ? 'bg-[#1557C4] text-white shadow-sm ring-1 ring-[#38BDF8]/40'
                : 'text-blue-100/80 hover:text-white'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{L('বাজেট, ROI ও স্কেলিং', 'बजट, ROI व स्केलिंग', 'Budget, ROI & Scaling')}</span>
            {businessDeals.length > 0 && (
              <span className="rounded-full bg-emerald-400/25 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                {businessDeals.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: SELF-LEARNING STRATEGY BRAIN */}
      {activeTab === 'brain' && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Teach Input Box */}
          <div className="rounded-xl border border-white/[0.14] bg-[#124899]/70 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="strategy-brain-input"
                className="text-xs font-semibold text-white"
              >
                {L(
                  'নতুন স্ট্র্যাটেজি / প্লেবুক দিন — AI পড়ে নিয়ম বানিয়ে নেবে',
                  'नई स्ट्रैटेजी / प्लेबुक पेस्ट करें — AI पढ़कर नियम बना लेगा',
                  'Paste a Strategy, Playbook, or Case Study to Teach the Brain'
                )}
              </label>
              <span className="text-[10px] font-medium text-[#38BDF8]">
                {L('বাংলা · হিন্দি · ইংরেজি', 'हिंदी · बांग्ला · English', 'BN · HI · EN supported')}
              </span>
            </div>

            <textarea
              id="strategy-brain-input"
              rows={4}
              value={rawStrategyText}
              onChange={(e) => setRawStrategyText(e.target.value)}
              placeholder={L(
                'উদাহরণ: "হাই-টিকিট ইন্টেরিয়র বা মার্বেল ব্যবসার জন্য প্রথমে ১৫ সেকেন্ডের রিভিউ ভিডিও চালিয়ে ভিডিও ভিউয়ারদের কাস্টম অডিয়েন্স বানাও। তারপর ৫০% ভিউয়ারদের ওপর হোয়াটসঅ্যাপ ও প্রাইস-অ্যাঙ্কর অফার দিয়ে রিটার্গেটিং করো..."',
                'उदाहरण: "हाई-टिकट इंटीरियर या मार्बल बिज़नेस के लिए पहले 15 सेकंड के वीडियो से व्यूअर्स का ऑडियंस बनाएं, फिर 50% व्यूअर्स को WhatsApp ऑफर से रिटारगेट करें..."',
                'Example: "For high-ticket interior or marble clients, start with a 15s site-walkthrough video ad to build a 50% Video Viewers custom audience, then retarget with a price-anchored WhatsApp offer. Never send cold traffic straight to a discount form..."'
              )}
              className="mt-2.5 w-full rounded-xl border border-white/[0.16] bg-[#0B3C96] px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder:text-blue-200/50 focus:border-[#38BDF8] focus:outline-none"
            />

            {learnError && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-100">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{learnError}</span>
              </div>
            )}

            {learnSuccessMsg && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-100">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{learnSuccessMsg}</span>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-blue-100/75">
                {L(
                  'সেভ করার পর "AI দিয়ে বাছুন" এবং ক্যাম্পেইন জেনারেটরে উপযুক্ত ব্যবসার জন্য অটো-অ্যাপ্লাই হবে।',
                  'सेव होने के बाद यह "AI से चुनें" और कैंपेन जेनरेटर में अपने-आप लागू होगा।',
                  'Once saved, matching rules automatically feed into "Let AI Pick" and campaign generation.'
                )}
              </p>

              <button
                type="button"
                onClick={handleLearnStrategy}
                disabled={isLearning || rawStrategyText.trim().length < 20}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2473EE] px-4 text-xs font-semibold text-white transition-all hover:bg-[#38BDF8] hover:text-[#08245C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLearning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{L('পড়ছে ও বিশ্লেষণ করছে...', 'पढ़कर सीख रहा है...', 'Reading & Learning...')}</span>
                  </>
                ) : (
                  <>
                    <Brain className="h-3.5 w-3.5" />
                    <span>{L('পড়ে শিখুন ও সেভ করুন', 'पढ़कर सीखें और सेव करें', 'Read, Learn & Save')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Auto-Match Status Banner */}
          {matchedResults.length > 0 && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {L(
                    `এই ব্যবসার সাথে ${matchedResults.length}টি শেখা স্ট্র্যাটেজি অটো-ম্যাচ হয়েছে:`,
                    `इस बिज़नेस से ${matchedResults.length} सीखी हुई स्ट्रैटेजी ऑटो-मैच हुईं:`,
                    `${matchedResults.length} learned strateg${matchedResults.length === 1 ? 'y' : 'ies'} auto-matched for this business:`
                  )}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {matchedResults.map(({ strategy, score, reasons }) => (
                  <div
                    key={strategy.id}
                    className="rounded-lg border border-emerald-400/35 bg-[#0B3C96]/80 px-2.5 py-1.5 text-[11px] text-white"
                  >
                    <span className="font-semibold">{strategy.title}</span>
                    <span className="ml-1.5 font-mono text-[10px] text-emerald-300">
                      {score} pts
                    </span>
                    <span className="ml-1.5 text-[10px] text-blue-100/75">
                      ({reasons.join(' · ')})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Learned Library List */}
          {strategies.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.18] bg-[#0E3B82]/50 px-4 py-6 text-center">
              <Brain className="mx-auto h-6 w-6 text-[#38BDF8]/70" />
              <p className="mt-2 text-xs font-semibold text-white">
                {L(
                  'এখনো কোনো কাস্টম স্ট্র্যাটেজি শেখানো হয়নি',
                  'अभी तक कोई कस्टम स्ट्रैटेजी नहीं सिखाई गई है',
                  'No learned strategies saved yet'
                )}
              </p>
              <p className="mt-1 text-[11px] text-blue-100/70">
                {L(
                  'উপরের বক্সে আপনার সফল কোনো ক্যাম্পেইন নোট বা স্ট্র্যাটেজি পেস্ট করুন—AI সেটি নিয়ম আকারে মনে রাখবে।',
                  'ऊपर के बॉक्स में अपनी सफल कैंपेन स्ट्रैटेजी पेस्ट करें—AI उसे हमेशा के लिए नियम बनाकर याद रखेगा।',
                  'Paste a proven campaign SOP or note above. The Brain extracts rules, funnel steps, and scaling guardrails automatically.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {strategies.map((item) => {
                const isMatched = matchedIds.has(item.id);
                const copyPayload = [
                  `Strategy: ${item.title}`,
                  `Thesis: ${item.coreThesis}`,
                  `Best for: ${item.bestForIndustries.join(', ')} | Goals: ${item.bestForGoals.join(', ')} | Budget: ${item.budgetTier}`,
                  `Rules:\n${item.rulesToApply.map((r) => `- ${r}`).join('\n')}`,
                  `Funnel: ${item.funnelSteps.join(' → ')}`,
                  `Avoid:\n${item.doNotDo.map((r) => `- ${r}`).join('\n')}`,
                  item.retargetingNote ? `Retargeting: ${item.retargetingNote}` : '',
                  item.scalingRule ? `Scaling Rule: ${item.scalingRule}` : '',
                ]
                  .filter(Boolean)
                  .join('\n');

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-all sm:p-4 ${
                      !item.enabled
                        ? 'border-white/[0.08] bg-[#0B3C96]/45 opacity-65'
                        : isMatched
                          ? 'border-emerald-400/50 bg-[#124899]/95 shadow-[0_0_0_1px_rgba(52,211,153,0.18)]'
                          : 'border-white/[0.14] bg-[#124899]/75'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h5 className="text-xs font-bold text-white sm:text-sm">
                            {item.title}
                          </h5>
                          {isMatched && item.enabled && (
                            <span className="rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                              {L('অটো-ম্যাচড ✓', 'ऑटो-मैच्ड ✓', 'Matched ✓')}
                            </span>
                          )}
                          <span className="rounded-full border border-white/[0.14] bg-[#0B3C96] px-2 py-0.5 text-[10px] font-medium text-[#38BDF8]">
                            {item.budgetTier.toUpperCase()} BUDGET
                          </span>
                          {item.recommendedObjective && (
                            <span className="rounded-full border border-white/[0.14] bg-[#0B3C96] px-2 py-0.5 text-[10px] font-medium text-blue-100">
                              {item.recommendedObjective}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-blue-100/90">
                          {item.coreThesis}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="mr-1 text-[10px] text-blue-200/75">
                          {L(`ব্যবহৃত: ${item.timesApplied}বার`, `उपयोग: ${item.timesApplied}`, `Applied ${item.timesApplied}×`)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, copyPayload)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/[0.16] bg-[#0B3C96] px-2 text-[10px] font-semibold text-blue-100 transition-colors hover:border-[#38BDF8] hover:text-white"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-300" />
                              <span className="text-emerald-200">{L('কপি হয়েছে', 'कॉपी हुआ', 'Copied')}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>{L('কপি', 'कॉपी', 'Copy')}</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleStrategyEnabled(item.id)}
                          title={item.enabled ? 'Disable strategy' : 'Enable strategy'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.16] bg-[#0B3C96] text-blue-100 hover:border-[#38BDF8]"
                        >
                          {item.enabled ? (
                            <ToggleRight className="h-4 w-4 text-emerald-300" />
                          ) : (
                            <ToggleLeft className="h-4 w-4 text-blue-200/50" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStrategy(item.id)}
                          title="Delete strategy"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.14] bg-[#0B3C96] text-rose-200/80 hover:border-rose-400/50 hover:text-rose-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Structured details */}
                    <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-white/[0.1] pt-3 md:grid-cols-2">
                      {item.rulesToApply.length > 0 && (
                        <div className="rounded-lg border border-white/[0.08] bg-[#0B3C96]/70 p-2.5">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                            {L('যে নিয়মগুলো মানতে হবে', 'लागू करने योग्य नियम', 'Rules to Apply')}
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[11px] text-blue-50/90">
                            {item.rulesToApply.map((rule, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="mt-0.5 text-emerald-300">•</span>
                                <span>{rule}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {item.doNotDo.length > 0 && (
                        <div className="rounded-lg border border-white/[0.08] bg-[#0B3C96]/70 p-2.5">
                          <div className="text-[10px] font-bold uppercase tracking-wide text-amber-300">
                            {L('যা করা যাবে না', 'क्या नहीं करना है', 'Do Not Do')}
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[11px] text-blue-50/90">
                            {item.doNotDo.map((rule, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <span className="mt-0.5 text-amber-300">×</span>
                                <span>{rule}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {item.funnelSteps.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-blue-100">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-[#38BDF8]">
                          {L('ফানেল:', 'फ़नल:', 'Funnel:')}
                        </span>
                        {item.funnelSteps.map((step, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1.5">
                            <span className="rounded-md bg-[#0B3C96] px-2 py-0.5 text-[10px] text-white">
                              {step}
                            </span>
                            {idx < item.funnelSteps.length - 1 && (
                              <ArrowRight className="h-3 w-3 text-[#38BDF8]/75" />
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {(item.retargetingNote || item.scalingRule) && (
                      <div className="mt-2.5 grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
                        {item.retargetingNote && (
                          <div className="rounded-lg border border-[#38BDF8]/25 bg-[#1557C4]/45 px-2.5 py-2 text-blue-50">
                            <span className="font-semibold text-[#38BDF8]">
                              {L('রিটার্গেটিং: ', 'रिटारगेटिंग: ', 'Retargeting: ')}
                            </span>
                            {item.retargetingNote}
                          </div>
                        )}
                        {item.scalingRule && (
                          <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-2 text-emerald-50">
                            <span className="font-semibold text-emerald-300">
                              {L('স্কেলিং নিয়ম: ', 'स्केलिंग नियम: ', 'Scaling Rule: ')}
                            </span>
                            {item.scalingRule}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: REALISTIC BUDGET USAGE, ROI & PROFIT SCALING */}
      {activeTab === 'roi' && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* Deal Logger Form */}
          <div className="rounded-xl border border-white/[0.14] bg-[#124899]/75 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-300" />
                <h5 className="text-xs font-bold text-white">
                  {L(
                    'আসল প্রজেক্ট বা সেল যোগ করুন (রিয়েল ROI হিসাবের জন্য)',
                    'असली प्रोजेक्ट या सेल जोड़ें (रियल ROI निकालने के लिए)',
                    'Log a Closed Project or Sale (Real ROI Tracker)'
                  )}
                </h5>
              </div>
              <span className="text-[10px] text-blue-200/80">
                {L(
                  `ব্যবসা: ${business.companyName || 'Default'}`,
                  `बिज़नेस: ${business.companyName || 'Default'}`,
                  `Business: ${business.companyName || 'Default'}`
                )}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-2">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L('ধরণ', 'प्रकार', 'Type')}
                </label>
                <select
                  value={dealType}
                  onChange={(e) => setDealType(e.target.value as 'project' | 'sale')}
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-2.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
                >
                  <option value="project">{L('প্রজেক্ট', 'प्रोजेक्ट', 'Project')}</option>
                  <option value="sale">{L('সেল / অর্ডার', 'सेल / ऑर्डर', 'Sale')}</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L('প্রজেক্ট / প্রোডাক্টের নাম', 'प्रोजेक्ट / सेल का नाम', 'Project / Sale Name')}
                </label>
                <input
                  type="text"
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  placeholder={L('যেমন: ২BHK মার্বেল কাজ', 'जैसे: 2BHK मार्बल प्रोजेक्ट', 'e.g. 2BHK Marble Project')}
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-3 text-xs text-white placeholder:text-blue-200/45 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L(`ক্লোজড ভ্যালু (${currency})`, `क्लोज़्ड वैल्यू (${currency})`, `Closed Value (${currency})`)}
                </label>
                <input
                  type="number"
                  min={0}
                  value={revenueInput}
                  onChange={(e) => setRevenueInput(e.target.value)}
                  placeholder="85000"
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-3 text-xs font-mono text-white placeholder:text-blue-200/45 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L(`মাল/কাজের খরচ (${currency})`, `डिलीवरी/लागत (${currency})`, `Fulfillment Cost (${currency})`)}
                </label>
                <input
                  type="number"
                  min={0}
                  value={costInput}
                  onChange={(e) => setCostInput(e.target.value)}
                  placeholder="45000"
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-3 text-xs font-mono text-white placeholder:text-blue-200/45 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L(`ব্যবহৃত অ্যাড বাজেট (${currency})`, `लगाया गया ऐड खर्च (${currency})`, `Ad Spend Used (${currency})`)}
                </label>
                <input
                  type="number"
                  min={0}
                  value={adSpendInput}
                  onChange={(e) => setAdSpendInput(e.target.value)}
                  placeholder="9000"
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-3 text-xs font-mono text-white placeholder:text-blue-200/45 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="text-[10px] font-medium text-blue-100/80">
                  {L('মোট লিড (ঐচ্ছিক)', 'कुल लीड (वैकल्पिक)', 'Leads Generated (opt.)')}
                </label>
                <input
                  type="number"
                  min={0}
                  value={leadsInput}
                  onChange={(e) => setLeadsInput(e.target.value)}
                  placeholder="28"
                  className="mt-1 h-9 w-full rounded-lg border border-white/[0.16] bg-[#0B3C96] px-3 text-xs font-mono text-white placeholder:text-blue-200/45 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-end sm:col-span-4">
                <span className="text-[10px] font-medium text-blue-100/75">
                  {L('কুইক প্রফিট মার্জিন সেট:', 'क्विक मार्जिन से लागत भरें:', 'Quick margin → auto-fill cost:')}
                </span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {[20, 35, 50, 65].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => applyMarginPreset(pct)}
                      disabled={previewRev <= 0}
                      className="rounded-md border border-white/[0.15] bg-[#0B3C96] px-2 py-1 text-[10px] font-semibold text-blue-100 hover:border-[#38BDF8] hover:text-white disabled:opacity-40"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddDeal}
                  className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-[#052B1E] transition-colors hover:bg-emerald-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{L('যোগ করুন', 'जोड़ें', 'Add Deal')}</span>
                </button>
              </div>
            </div>

            {previewRev > 0 && previewSpend > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-white/[0.1] bg-[#0B3C96]/70 px-3 py-1.5 text-[11px]">
                <span className="text-blue-100/80">
                  {L('লাইভ হিসাব:', 'लाइव प्रीव्यू:', 'Preview:')}
                </span>
                <span className={previewNet >= 0 ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>
                  {L('নেট লাভ', 'नेट प्रॉफिट', 'Net Profit')}: {formatCurrencyAmount(previewNet, currency)}
                </span>
                <span className="font-mono text-[#38BDF8]">
                  ROI: {Math.round(previewRoi)}%
                </span>
              </div>
            )}

            {dealError && (
              <div className="mt-2.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-[11px] text-rose-100">
                {dealError}
              </div>
            )}
          </div>

          {/* Empty state vs full Analytics */}
          {businessDeals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.18] bg-[#0E3B82]/50 px-4 py-6 text-center">
              <TrendingUp className="mx-auto h-6 w-6 text-emerald-300/75" />
              <p className="mt-2 text-xs font-semibold text-white">
                {L(
                  'কোনো প্রজেক্ট বা সেল এখনো যোগ করা হয়নি',
                  'अभी कोई प्रोजेक्ट या सेल दर्ज नहीं है',
                  'No closed projects or sales logged yet'
                )}
              </p>
              <p className="mt-1 text-[11px] text-blue-100/75">
                {L(
                  'কমপক্ষে ১টি আসল ডিল যোগ করলেই নেট লাভ, আসল ROI, ব্রেক-ইভেন ROAS এবং ৪ সপ্তাহের বাস্তবসম্মত স্কেলিং প্ল্যান তৈরি হয়ে যাবে।',
                  'कम से कम 1 असली डील जोड़ते ही नेट प्रॉफिट, असली ROI, ब्रेक-ईवन ROAS और 4-सप्ताह का रियलिस्टिक स्केलिंग प्लान दिखेगा।',
                  'Log at least 1 real project or sale above to unlock real net profit, break-even ROAS, safe reinvestment split, and a 4-week scaling roadmap.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Logged Deals Table */}
              <div className="overflow-x-auto rounded-xl border border-white/[0.12] bg-[#0E3B82]/60">
                <table className="w-full min-w-[540px] text-left text-[11px]">
                  <thead className="border-b border-white/[0.12] bg-[#0B3C96] text-[10px] uppercase tracking-wide text-blue-200/80">
                    <tr>
                      <th className="px-3 py-2">{L('প্রজেক্ট / সেল', 'प्रोजेक्ट / सेल', 'Deal')}</th>
                      <th className="px-3 py-2 text-right">{L('ভ্যালু', 'वैल्यू', 'Revenue')}</th>
                      <th className="px-3 py-2 text-right">{L('খরচ', 'लागत', 'Cost')}</th>
                      <th className="px-3 py-2 text-right">{L('অ্যাড খরচ', 'ऐड खर्च', 'Ad Spend')}</th>
                      <th className="px-3 py-2 text-right">{L('নেট লাভ', 'नेट प्रॉफिट', 'Net Profit')}</th>
                      <th className="px-3 py-2 text-right">ROI</th>
                      <th className="w-10 px-2 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.08]">
                    {businessDeals.map((d) => {
                      const dNet = d.revenueValue - d.fulfillmentCost - d.adSpendUsed;
                      const dRoi = d.adSpendUsed > 0 ? (dNet / d.adSpendUsed) * 100 : 0;
                      return (
                        <tr key={d.id} className="hover:bg-white/[0.04]">
                          <td className="px-3 py-2 font-medium text-white">
                            <span className="mr-1.5 rounded bg-[#1557C4] px-1.5 py-0.5 text-[9px] uppercase text-[#38BDF8]">
                              {d.type}
                            </span>
                            {d.title}
                            {d.leadsGenerated ? (
                              <span className="ml-1.5 text-[10px] text-blue-200/70">
                                ({d.leadsGenerated} leads)
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-white">
                            {formatCurrencyAmount(d.revenueValue, currency)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-amber-200">
                            {formatCurrencyAmount(d.fulfillmentCost, currency)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-[#38BDF8]">
                            {formatCurrencyAmount(d.adSpendUsed, currency)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-semibold ${
                              dNet >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {formatCurrencyAmount(dNet, currency)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-bold ${
                              dRoi >= 80
                                ? 'text-emerald-300'
                                : dRoi > 0
                                  ? 'text-amber-200'
                                  : 'text-rose-300'
                            }`}
                          >
                            {Math.round(dRoi)}%
                          </td>
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => deleteDeal(d.id)}
                              className="inline-flex h-6 w-6 items-center justify-center rounded text-rose-200/70 hover:bg-rose-500/20 hover:text-rose-200"
                              title="Remove deal"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                <div className="rounded-xl border border-white/[0.12] bg-[#124899]/80 p-3">
                  <div className="text-[10px] font-medium text-blue-200/80">
                    {L('মোট অ্যাড খরচ', 'कुल ऐड खर्च', 'Total Ad Spend')}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-[#38BDF8]">
                    {formatCurrencyAmount(roiAnalysis.totalAdSpend, currency)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-100/70">
                    {L('গড় খরচ/ডিল:', 'औसत खर्च/डील:', 'Avg/deal:')}{' '}
                    {formatCurrencyAmount(roiAnalysis.avgAdSpendPerDeal, currency)}
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.12] bg-[#124899]/80 p-3">
                  <div className="text-[10px] font-medium text-blue-200/80">
                    {L('মোট ক্লোজড ভ্যালু', 'कुल क्लोज़्ड वैल्यू', 'Closed Revenue')}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-white">
                    {formatCurrencyAmount(roiAnalysis.totalRevenue, currency)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-100/70">
                    {L('গড় ডিল:', 'औसत डील:', 'Avg deal:')}{' '}
                    {formatCurrencyAmount(roiAnalysis.avgDealValue, currency)}
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.12] bg-[#124899]/80 p-3">
                  <div className="text-[10px] font-medium text-blue-200/80">
                    {L('নেট লাভ (সব খরচ বাদে)', 'नेट प्रॉफिट (सब खर्च बाद)', 'Net Profit')}
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-bold ${
                      roiAnalysis.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatCurrencyAmount(roiAnalysis.netProfit, currency)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-100/70">
                    {L('গ্রস মার্জিন:', 'ग्रॉस मार्जिन:', 'Gross margin:')}{' '}
                    {roiAnalysis.grossMarginPct.toFixed(1)}%
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.12] bg-[#124899]/80 p-3">
                  <div className="text-[10px] font-medium text-blue-200/80">
                    {L('আসল ROI ও ROAS', 'असली ROI और ROAS', 'Real ROI & ROAS')}
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-bold ${
                      roiAnalysis.roiPct >= 80
                        ? 'text-emerald-300'
                        : roiAnalysis.roiPct > 0
                          ? 'text-amber-200'
                          : 'text-rose-300'
                    }`}
                  >
                    {Math.round(roiAnalysis.roiPct)}% ROI
                  </div>
                  <div className="mt-0.5 text-[10px] text-blue-100/80">
                    ROAS {roiAnalysis.roas.toFixed(2)}x · BE {roiAnalysis.breakevenRoas.toFixed(2)}x
                  </div>
                </div>
              </div>

              {roiAnalysis.totalLeads > 0 && (
                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-white/[0.1] bg-[#0E3B82]/70 px-3 py-2 text-[11px] text-blue-100">
                  <span>
                    {L('মোট লিড:', 'कुल लीड:', 'Total Leads:')}{' '}
                    <strong className="font-mono text-white">{roiAnalysis.totalLeads}</strong>
                  </span>
                  <span>
                    {L('খরচ প্রতি লিড (CPL):', 'प्रति लीड खर्च (CPL):', 'CPL:')}{' '}
                    <strong className="font-mono text-[#38BDF8]">
                      {formatCurrencyAmount(roiAnalysis.costPerLead, currency)}
                    </strong>
                  </span>
                  <span>
                    {L('ক্লোজিং রেট:', 'क्लोज़िंग रेट:', 'Closing Rate:')}{' '}
                    <strong className="font-mono text-emerald-300">
                      {roiAnalysis.closingRatePct.toFixed(1)}%
                    </strong>
                  </span>
                </div>
              )}

              {/* Revenue Breakdown Bar */}
              <div className="rounded-xl border border-white/[0.12] bg-[#0E3B82]/80 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-white">
                    {L(
                      'প্রতিটি টাকার বাস্তব হিসাব (খরচ বনাম বিজ্ঞাপন বনাম লাভ)',
                      'रेवेन्यू का असली बंटवारा (लागत बनाम विज्ञापन बनाम प्रॉफिट)',
                      'Revenue Breakdown (Cost vs Ad Spend vs Net Profit)'
                    )}
                  </span>
                  <span className="font-mono text-[10px] text-blue-200/80">
                    {formatCurrencyAmount(roiAnalysis.totalRevenue, currency)}
                  </span>
                </div>

                <div className="mt-2.5 flex h-4 w-full overflow-hidden rounded-full bg-[#0B3C96]">
                  {costBarPct > 0 && (
                    <div
                      style={{ width: `${costBarPct}%` }}
                      className="h-full bg-amber-400/90 transition-all"
                      title={`Fulfillment Cost: ${costBarPct.toFixed(1)}%`}
                    />
                  )}
                  {adBarPct > 0 && (
                    <div
                      style={{ width: `${adBarPct}%` }}
                      className="h-full bg-[#38BDF8] transition-all"
                      title={`Ad Spend: ${adBarPct.toFixed(1)}%`}
                    />
                  )}
                  {profitBarPct > 0 && (
                    <div
                      style={{ width: `${profitBarPct}%` }}
                      className="h-full bg-emerald-400 transition-all"
                      title={`Net Profit: ${profitBarPct.toFixed(1)}%`}
                    />
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-amber-100">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                    {L('ডেলিভারি/মাল খরচ', 'लागत', 'Fulfillment Cost')}:{' '}
                    <strong className="font-mono">{costBarPct.toFixed(0)}%</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sky-100">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#38BDF8]" />
                    {L('বিজ্ঞাপন খরচ', 'ऐड खर्च', 'Ad Spend')}:{' '}
                    <strong className="font-mono">{adBarPct.toFixed(0)}%</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-100">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                    {L('নেট লাভ', 'नेट प्रॉफिट', 'Net Profit')}:{' '}
                    <strong className="font-mono">{profitBarPct.toFixed(0)}%</strong>
                  </span>
                </div>
              </div>

              {/* Decision Verdict Card */}
              <div className={`rounded-xl border p-3.5 ${activeVerdict.tone}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold">{activeVerdict.label}</span>
                  </div>
                  <span className="rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-bold tracking-wide">
                    {activeVerdict.badge}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed opacity-95">
                  {activeVerdict.advice}
                </p>
              </div>

              {/* Profit Reinvestment Slider & 70/20/10 Split */}
              <div className="rounded-xl border border-white/[0.14] bg-[#124899]/80 p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {L(
                        'লাভের কত % বিজ্ঞাপনে রি-ইনভেস্ট করবেন?',
                        'प्रॉफिट का कितना % फिर से विज्ञापनों में लगाएंगे?',
                        'Profit Reinvestment Guardrail'
                      )}
                    </div>
                    <p className="mt-0.5 text-[10px] text-blue-200/80">
                      {L(
                        'সব লাভ বিজ্ঞাপনে ঢালবেন না — নিরাপদ সীমা ২০%–৪০%।',
                        'पूरा प्रॉफिट ऐड में न लगाएं — सुरक्षित रेंज 20%–40% है।',
                        'Never reinvest 100% of profit — recommended operating range is 20%–40%.'
                      )}
                    </p>
                  </div>
                  <span className="rounded-lg border border-[#38BDF8]/40 bg-[#0B3C96] px-3 py-1 font-mono text-sm font-bold text-[#38BDF8]">
                    {reinvestPct}%
                  </span>
                </div>

                <input
                  type="range"
                  min={10}
                  max={60}
                  step={5}
                  value={reinvestPct}
                  onChange={(e) => setReinvestPct(Number(e.target.value))}
                  className="mt-3 h-2 w-full cursor-pointer accent-[#38BDF8]"
                />

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-lg border border-white/[0.1] bg-[#0B3C96] p-2.5">
                    <div className="text-[10px] text-blue-200/75">
                      {L('রি-ইনভেস্ট পুল (নিরাপদ)', 'री-इन्वेस्ट पूल', 'Reinvestable Cash')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#38BDF8]">
                      {formatCurrencyAmount(roiAnalysis.reinvestableCash, currency)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.1] bg-[#0B3C96] p-2.5">
                    <div className="text-[10px] text-blue-200/75">
                      {L('ব্যাংকে নিরাপদ লাভ', 'बैंक में सुरक्षित कैश', 'Kept in Bank')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300">
                      {formatCurrencyAmount(roiAnalysis.keptInBankCash, currency)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/[0.1] bg-[#0B3C96] p-2.5">
                    <div className="text-[10px] text-blue-200/75">
                      {L('প্রস্তাবিত দৈনিক বাজেট', 'अगला सुरक्षित दैनिक बजट', 'Next Daily Budget')}
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-white">
                      {formatCurrencyAmount(roiAnalysis.recommendedNextDailyBudget, currency)}/day
                    </div>
                  </div>
                </div>

                {/* 70 / 20 / 10 Daily Split */}
                <div className="mt-3 rounded-lg border border-white/[0.1] bg-[#0E3B82]/85 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-blue-200/85">
                    {L(
                      'দৈনিক বাজেট ভাগ করার নিয়ম (70 / 20 / 10)',
                      'दैनिक बजट बंटवारा (70 / 20 / 10 नियम)',
                      'Recommended Daily Split (70% Cold / 20% Retargeting / 10% Testing)'
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-[#0B3C96] px-2.5 py-2">
                      <div className="text-[10px] text-[#38BDF8]">70% Cold Audience</div>
                      <div className="font-mono text-xs font-bold text-white">
                        {formatCurrencyAmount(roiAnalysis.coldSplitDaily, currency)}/day
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#0B3C96] px-2.5 py-2">
                      <div className="text-[10px] text-emerald-300">20% Retargeting</div>
                      <div className="font-mono text-xs font-bold text-white">
                        {formatCurrencyAmount(roiAnalysis.retargetingSplitDaily, currency)}/day
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#0B3C96] px-2.5 py-2">
                      <div className="text-[10px] text-amber-300">10% Creative Tests</div>
                      <div className="font-mono text-xs font-bold text-white">
                        {formatCurrencyAmount(roiAnalysis.testingSplitDaily, currency)}/day
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4-Week Realistic Scaling Roadmap */}
              <div className="overflow-hidden rounded-xl border border-white/[0.14] bg-[#0E3B82]/80">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.12] bg-[#0B3C96] px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-bold text-white">
                      {L(
                        '৪ সপ্তাহের বাস্তবসম্মত স্কেলিং প্ল্যান (ধাপে ধাপে বৃদ্ধি)',
                        '4-सप्ताह का रियलिस्टिक स्केलिंग रोडमैप',
                        '4-Week Realistic Scaling Roadmap'
                      )}
                    </div>
                    <p className="text-[10px] text-blue-200/75">
                      {L(
                        'বাজেট বাড়লে সামান্য ROAS কমে (প্রতি সপ্তাহে ~৫% decay ধরে হিসাব করা)।',
                        'बजट बढ़ने पर हल्का ROAS गिरता है (~5% साप्ताहिक decay जोड़कर अनुमान)।',
                        'Conservative projection factoring ~5% weekly efficiency decay as reach expands.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('scaling_plan', buildScalingCopyText())}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#1557C4] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#2473EE]"
                  >
                    {copiedId === 'scaling_plan' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        <span className="text-emerald-200">
                          {L('কপি হয়েছে', 'कॉपी हुआ', 'Copied Plan')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{L('স্কেলিং প্ল্যান কপি', 'प्लान कॉपी करें', 'Copy Scaling Plan')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-[11px]">
                    <thead className="border-b border-white/[0.1] bg-[#0B3C96]/60 text-[10px] uppercase tracking-wide text-blue-200/80">
                      <tr>
                        <th className="px-3 py-2">{L('সপ্তাহ', 'सप्ताह', 'Week')}</th>
                        <th className="px-3 py-2 text-right">{L('দৈনিক বাজেট', 'दैनिक बजट', 'Daily')}</th>
                        <th className="px-3 py-2 text-right">{L('সাপ্তাহিক খরচ', 'साप्ताहिक खर्च', 'Wk Spend')}</th>
                        <th className="px-3 py-2 text-right">{L('আনুমানিক বিক্রি', 'अनुमानित रेवेन्यू', 'Est. Rev')}</th>
                        <th className="px-3 py-2 text-right">{L('আনুমানিক লাভ', 'अनुमानित नेट', 'Est. Net')}</th>
                        <th className="px-3 py-2">{L('করণীয় কাজ', 'क्या करना है', 'Action')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.08]">
                      {roiAnalysis.weeklyRoadmap.map((step) => (
                        <tr key={step.week} className="hover:bg-white/[0.04]">
                          <td className="px-3 py-2.5 font-bold text-[#38BDF8]">
                            W{step.week}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-white">
                            {formatCurrencyAmount(step.dailyBudget, currency)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-blue-100">
                            {formatCurrencyAmount(step.weeklySpend, currency)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono text-white">
                            {formatCurrencyAmount(step.projectedRevenue, currency)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right font-mono font-bold ${
                              step.projectedNetProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {formatCurrencyAmount(step.projectedNetProfit, currency)}
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-blue-100/90">
                            {step.actionNote}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
