import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Columns3,
  Copy,
  ExternalLink,
  Flame,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type {
  BusinessProfile,
  CurrencyCode,
  GuideLanguage,
  MetaObjectiveId,
} from '../../types/campaign';
import type {
  ReachBurstMode,
  ReachBuyingType,
  ReachPlacementId,
  ReachPlanInput,
  ReachPlannerColumnId,
  SavedReachPlan,
} from '../../types/metaSuite';
import { tr } from '../../data/presets';
import { CopyActionButton } from '../CopyActionButton';
import {
  buildDemoSuperBurstPlans,
  buildReachPlanCopyName,
  compareSuperBurstScenarios,
  createSavedReachPlan,
  DEFAULT_REACH_PLANNER_COLUMNS,
  filterReachPlans,
  forecastReachPlan,
  formatCompactCount,
  getCurrencySymbol,
} from '../../engine/reachPlannerEngine';

interface ReachPlannerViewProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  plans: SavedReachPlan[];
  onPlansChange: (plans: SavedReachPlan[]) => void;
  completedStepIds: string[];
  onToggleStepComplete: (id: string) => void;
  onAskCoach: (prompt: string) => void;
}

interface BurstPresetConfig {
  id: string;
  labelEn: string;
  labelBn: string;
  labelHi: string;
  subEn: string;
  subBn: string;
  subHi: string;
  burstMode: ReachBurstMode;
  durationDays: number;
  budgetMultiplier: number;
  frequencyCapPerWeek: number;
  buyingType: ReachBuyingType;
  placements: ReachPlacementId[];
}

const BURST_PRESETS: BurstPresetConfig[] = [
  {
    id: 'flash_3d',
    labelEn: '3-Day Flash Super Burst',
    labelBn: '৩-দিনের ফ্ল্যাশ সুপার বার্স্ট',
    labelHi: '3-दिन फ्लैश सुपर बर्स्ट',
    subEn: 'Max urgency · Weekend / offer blitz',
    subBn: 'সর্বোচ্চ গতি · উইকেন্ড বা ফ্ল্যাশ অফার',
    subHi: 'अधिकतम स्पीड · वीकेंड / फ्लैश ऑफर',
    burstMode: 'super_burst',
    durationDays: 3,
    budgetMultiplier: 8,
    frequencyCapPerWeek: 3.2,
    buyingType: 'Auction',
    placements: ['reels', 'stories', 'feed'],
  },
  {
    id: 'launch_5d',
    labelEn: '5-Day Launch Super Burst',
    labelBn: '৫-দিনের লঞ্চ সুপার বার্স্ট',
    labelHi: '5-दिन लॉन्च सुपर बर्स्ट',
    subEn: 'High reach + strong lead velocity',
    subBn: 'দ্রুত রিচ ও লিড স্পাইক (সেরা ব্যালেন্স)',
    subHi: 'तेज़ रीच और ज़्यादा लीड्स',
    burstMode: 'super_burst',
    durationDays: 5,
    budgetMultiplier: 12,
    frequencyCapPerWeek: 2.8,
    buyingType: 'Auction',
    placements: ['reels', 'stories', 'feed'],
  },
  {
    id: 'week_7d',
    labelEn: '7-Day Payday Burst',
    labelBn: '৭-দিনের পে-ডে বার্স্ট',
    labelHi: '7-दिन पे-डे बर्स्ट',
    subEn: 'Full week capture · Reservation or Auction',
    subBn: 'পুরো সপ্তাহ জুড়ে হাই-ভিজিবিলিটি',
    subHi: 'पूरे हफ्ते हाई विज़िबिलिटी',
    burstMode: 'balanced',
    durationDays: 7,
    budgetMultiplier: 15,
    frequencyCapPerWeek: 2.2,
    buyingType: 'Reservation',
    placements: ['advantage_plus'],
  },
  {
    id: 'evergreen_21d',
    labelEn: '21-Day Evergreen Reach',
    labelBn: '২১-দিনের এভারগ্রিন রিচ',
    labelHi: '21-दिन एवरग्रीन रीच',
    subEn: 'Lowest CPM · Max unique audience',
    subBn: 'সবচেয়ে কম CPM · সর্বোচ্চ ইউনিক মানুষ',
    subHi: 'सबसे कम CPM · अधिकतम नए लोग',
    burstMode: 'evergreen',
    durationDays: 21,
    budgetMultiplier: 25,
    frequencyCapPerWeek: 1.3,
    buyingType: 'Reservation',
    placements: ['advantage_plus'],
  },
];

const REAL_META_REACH_STEPS: Array<{
  id: string;
  titleEn: string;
  titleBn: string;
  titleHi: string;
  descEn: string;
  descBn: string;
  descHi: string;
}> = [
  {
    id: 'rp_step_1',
    titleEn: 'Open Meta Business Suite → Reach Planner → Click green "+ Create plan"',
    titleBn: 'আসল Meta Business Suite → Reach Planner খুলে সবুজ "+ Create plan" বাটনে ক্লিক করুন',
    titleHi: 'असली Meta Business Suite → Reach Planner खोलें और हरे "+ Create plan" पर क्लिक करें',
    descEn: 'Go to business.facebook.com/latest/reach_planner/ and choose your Ad Account before creating a plan.',
    descBn: 'business.facebook.com/latest/reach_planner/ এ গিয়ে উপরে আপনার সঠিক Ad Account সিলেক্ট করে নিন।',
    descHi: 'business.facebook.com/latest/reach_planner/ खोलकर सही Ad Account चुनें।',
  },
  {
    id: 'rp_step_2',
    titleEn: 'Select Buying Type (Auction for Leads/Sales · Reservation for guaranteed Reach)',
    titleBn: 'Buying Type বেছে নিন (লিড/সেলসের জন্য Auction, আর নিশ্চিত রিচের জন্য Reservation)',
    titleHi: 'Buying Type चुनें (लीड्स/सेल्स के लिए Auction, पक्की रीच के लिए Reservation)',
    descEn: 'For 3–5 day Ads Super Burst lead/sales pushes use Auction; for brand/event launches with fixed CPM use Reservation.',
    descBn: '৩–৫ দিনের সুপার বার্স্ট লিড/অফার ক্যাম্পেইনে Auction নিন; আর ফিক্সড CPM ব্র্যান্ড লঞ্চে Reservation নিন।',
    descHi: '3–5 दिन के सुपर बर्स्ट ऑफर के लिए Auction और फिक्स्ड CPM ब्रांड लॉन्च के लिए Reservation चुनें।',
  },
  {
    id: 'rp_step_3',
    titleEn: 'Enter Total Super Burst Budget, Start/End Schedule & Target Location',
    titleBn: 'উপরে তৈরি করা Total Budget, শুরুর ও শেষের তারিখ এবং Target Location বসান',
    titleHi: 'ऊपर बनाया गया Total Budget, शेड्यूल की तारीखें और Target Location भरें',
    descEn: 'Keep Super Burst windows tight (3–5 days) so Meta accelerates impressions during peak offer days instead of diluting budget.',
    descBn: 'সুপার বার্স্ট ৩–৫ দিনের মধ্যে রাখুন যাতে অফারের দিনগুলোতে মেটা দ্রুত ইম্প্রেশন ডেলিভার করে।',
    descHi: 'सुपर बर्स्ट 3–5 दिन का रखें ताकि ऑफर के दिनों में तेज़ी से इम्प्रेशन मिलें।',
  },
  {
    id: 'rp_step_4',
    titleEn: 'Set Frequency Cap & Stack Reels (9:16) + Stories + Feed (4:5) Placements',
    titleBn: 'Frequency Cap সেট করুন এবং Reels (9:16) + Stories + Feed (4:5) একসাথে অন রাখুন',
    titleHi: 'Frequency Cap सेट करें और Reels (9:16) + Stories + Feed (4:5) साथ में चालू रखें',
    descEn: 'Target 2.5–3.2 impressions/week for Super Burst recall without hitting >3.6 fatigue; multi-format stacking cuts CPM by ~7–10%.',
    descBn: 'সুপার বার্স্টে সপ্তাহে ২.৫–৩.২ ফ্রিকোয়েন্সি রাখুন (৩.৬ পেরোলে অ্যাড ফ্যাটিগ হয়), আর ৩টি ফরম্যাট রাখলে CPM কমে।',
    descHi: 'सुपर बर्स्ट में 2.5–3.2 फ्रीक्वेंसी रखें और मल्टी-फॉर्मेट से CPM कम करें।',
  },
  {
    id: 'rp_step_5',
    titleEn: 'Compare 2–3 Scenarios Side-by-Side inside Reach Planner Before Booking',
    titleBn: 'বুক বা চালু করার আগে Reach Planner-এ ২–৩টি সিনারিও (Super Burst বনাম Balanced) তুলনা করুন',
    titleHi: 'बुक करने से पहले Reach Planner में 2–3 सिनेरियो (Super Burst बनाम Balanced) की तुलना करें',
    descEn: 'Check unique Reach vs Saturation %—if Saturation exceeds 65%, widen your location radius or add broader interests.',
    descBn: 'Unique Reach বনাম Saturation % দেখুন—Saturation ৬৫% ছাড়ালে লোকেশন বা অডিয়েন্স একটু বড় করুন।',
    descHi: 'Unique Reach और Saturation % देखें—65% से ऊपर जाने पर ऑडियंस थोड़ा बढ़ाएं।',
  },
  {
    id: 'rp_step_6',
    titleEn: 'Save Plan & Convert directly into a Live Ads Manager Campaign',
    titleBn: 'প্ল্যান সেভ করুন এবং সরাসরি Ads Manager ক্যাম্পেইনে কনভার্ট করে ৩টি ভিন্ন ক্রিয়েটিভ দিন',
    titleHi: 'प्लान सेव करें और सीधे Ads Manager कैंपेन में बदलकर 3 अलग क्रिएटिव लगाएं',
    descEn: 'Never run a Super Burst with only 1 static image—pair at least 1 Reel + 1 Offer Poster + 1 Social Proof ad.',
    descBn: 'কখনোই ১টি ছবি দিয়ে সুপার বার্স্ট চালাবেন না—অন্তত ১টি রিলস, ১টি অফার পোস্টার ও ১টি কাস্টমার রিভিউ অ্যাড দিন।',
    descHi: 'सुपर बर्स्ट में सिर्फ 1 इमेज न चलाएं—कम से कम 1 रील, 1 ऑफर पोस्टर और 1 रिव्यू ऐड जोड़ें।',
  },
];

export function ReachPlannerView({
  guideLanguage,
  business,
  plans,
  onPlansChange,
  completedStepIds,
  onToggleStepComplete,
  onAskCoach,
}: ReachPlannerViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const initialCurrency: CurrencyCode = business.currency || 'INR';
  const initialDaily = Math.max(business.dailyBudget || 500, 100);
  const defaultBudget =
    initialCurrency === 'USD' || initialCurrency === 'EUR'
      ? Math.max(100, Math.round(initialDaily * 5))
      : Math.max(2500, Math.round(initialDaily * 10));

  const [builderOpen, setBuilderOpen] = useState<boolean>(plans.length > 0);
  const [searchQuery, setSearchQuery] = useState('');
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<ReachPlannerColumnId[]>(
    DEFAULT_REACH_PLANNER_COLUMNS.map((c) => c.id)
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState<ReachPlanInput>({
    planName: buildReachPlanCopyName(
      business.companyName || 'MyBrand',
      'super_burst',
      5,
      initialCurrency,
      defaultBudget
    ),
    buyingType: 'Auction',
    objective:
      business.goal === 'sales'
        ? 'Sales'
        : business.goal === 'awareness'
          ? 'Awareness'
          : business.goal === 'traffic'
            ? 'Traffic'
            : business.goal === 'messages'
              ? 'Engagement'
              : 'Leads',
    burstMode: 'super_burst',
    currency: initialCurrency,
    totalBudget: defaultBudget,
    durationDays: 5,
    audienceSize: 320_000,
    frequencyCapPerWeek: 2.8,
    targetLocation: business.targetLocation || 'Kolkata, West Bengal',
    placements: ['reels', 'stories', 'feed'],
  });

  const forecast = useMemo(() => forecastReachPlan(draft), [draft]);
  const scenarios = useMemo(() => compareSuperBurstScenarios(draft), [draft]);
  const filteredPlans = useMemo(() => filterReachPlans(plans, searchQuery), [plans, searchQuery]);

  const sym = getCurrencySymbol(draft.currency);
  const maxChartReach = Math.max(
    1,
    ...forecast.dailyBreakdown.map((pt) => pt.cumulativeReach)
  );

  const applyPreset = (preset: BurstPresetConfig) => {
    const baseDaily =
      draft.currency === 'USD' || draft.currency === 'EUR'
        ? 25
        : draft.currency === 'JPY'
          ? 3000
          : Math.max(400, business.dailyBudget || 500);
    const nextBudget = Math.round(baseDaily * preset.budgetMultiplier);
    setDraft((prev) => ({
      ...prev,
      burstMode: preset.burstMode,
      durationDays: preset.durationDays,
      totalBudget: nextBudget,
      frequencyCapPerWeek: preset.frequencyCapPerWeek,
      buyingType: preset.buyingType,
      placements: preset.placements,
      planName: buildReachPlanCopyName(
        business.companyName || 'MyBrand',
        preset.burstMode,
        preset.durationDays,
        prev.currency,
        nextBudget
      ),
    }));
    setBuilderOpen(true);
  };

  const togglePlacement = (id: ReachPlacementId) => {
    setDraft((prev) => {
      if (id === 'advantage_plus') {
        return { ...prev, placements: ['advantage_plus'] };
      }
      const withoutAuto = prev.placements.filter((p) => p !== 'advantage_plus');
      const exists = withoutAuto.includes(id);
      const next = exists
        ? withoutAuto.filter((p) => p !== id)
        : [...withoutAuto, id];
      return {
        ...prev,
        placements: next.length > 0 ? next : ['reels'],
      };
    });
  };

  const toggleColumn = (id: ReachPlannerColumnId) => {
    setVisibleColumns((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev; // Keep at least 2 columns readable
        return prev.filter((c) => c !== id);
      }
      return DEFAULT_REACH_PLANNER_COLUMNS.map((c) => c.id).filter(
        (c) => prev.includes(c) || c === id
      );
    });
  };

  const handleSavePlan = (inputOverride?: ReachPlanInput) => {
    const targetInput = inputOverride ?? draft;
    const saved = createSavedReachPlan(targetInput, business.companyName || 'MyBrand');
    onPlansChange([saved, ...plans]);
    setSaveNotice(
      L(
        `"${saved.input.planName}" সেভ হয়েছে — নিচে All plans তালিকায় দেখুন।`,
        `"${saved.input.planName}" सेव हो गया — नीचे All plans में देखें।`,
        `Saved "${saved.input.planName}" to All plans.`
      )
    );
    window.setTimeout(() => setSaveNotice(null), 3500);
  };

  const handleLoadDemoPlans = () => {
    const demos = buildDemoSuperBurstPlans(
      business.companyName || 'Jobwala',
      draft.currency,
      draft.targetLocation
    );
    onPlansChange([...demos, ...plans]);
    setBuilderOpen(true);
  };

  const handleDeletePlan = (id: string) => {
    onPlansChange(plans.filter((p) => p.id !== id));
  };

  const handleCopyBookingSheet = async (planItem?: SavedReachPlan) => {
    const inp = planItem ? planItem.input : draft;
    const fc = planItem ? planItem.forecast : forecast;
    const s = getCurrencySymbol(inp.currency);
    const sheet = [
      `META REACH PLANNER — ADS SUPER BURST SHEET`,
      `Plan Name: ${inp.planName || fc.recommendedCopyName}`,
      `Mode: ${inp.burstMode.toUpperCase()} | Buying Type: ${inp.buyingType} | Objective: ${inp.objective}`,
      `Total Budget: ${s}${inp.totalBudget.toLocaleString()} (${s}${fc.dailyBudget}/day for ${inp.durationDays} days)`,
      `Target Location: ${inp.targetLocation} | Audience Size: ${inp.audienceSize.toLocaleString()}`,
      `Frequency Cap: ${inp.frequencyCapPerWeek}/week | Placements: ${inp.placements.join(', ')}`,
      `Forecast: Reach ~${formatCompactCount(fc.estimatedReach)} | Impressions ~${formatCompactCount(fc.estimatedImpressions)} | Avg Freq ${fc.estimatedFrequency}x | Est CPM ${s}${fc.estimatedCpm} | Saturation ${fc.audiencePenetrationPct}% (${fc.saturationRisk})`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(sheet);
    } catch {
      // Fallback ignored in restricted environments
    }
    const key = planItem ? `sheet_${planItem.id}` : 'sheet_draft';
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
  };

  const completedCount = REAL_META_REACH_STEPS.filter((s) =>
    completedStepIds.includes(s.id)
  ).length;

  return (
    <div className="space-y-6">
      {/* Authentic Meta Reach Planner Toolbar (Matches Meta Business Suite Reach Planner) */}
      <section
        data-voice-zone="suite-reach-toolbar"
        className="rounded-xl border border-[#818CF8]/25 bg-[#110E35]/95 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 border-r border-[#818CF8]/20 pr-3">
              <Flame className="h-4 w-4 text-[#F59E0B]" />
              <span className="text-sm font-bold text-[#F8FAFC]">
                {L(`সব প্ল্যান (${plans.length})`, `सभी प्लान (${plans.length})`, `All plans (${plans.length})`)}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setColumnsOpen((prev) => !prev)}
                aria-expanded={columnsOpen}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#818CF8]/25 bg-[#161245] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#818CF8]/50 hover:text-white"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#A5B4FC]" />
                <span>
                  {L(
                    `কলাম সম্পাদনা (${visibleColumns.length})`,
                    `कॉलम बदलें (${visibleColumns.length})`,
                    `Edit columns (${visibleColumns.length})`
                  )}
                </span>
              </button>

              {columnsOpen && (
                <div className="absolute left-0 top-10 z-30 w-60 rounded-xl border border-[#818CF8]/35 bg-[#0D0A2E] p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#A5B4FC]">
                    <span>{L('টেবিল কলাম (১০টি)', 'टेबल कॉलम (10)', 'Visible Columns (10)')}</span>
                    <button
                      type="button"
                      onClick={() => setColumnsOpen(false)}
                      className="text-[#94A3B8] hover:text-white"
                    >
                      {L('বন্ধ', 'बंद', 'Done')}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {DEFAULT_REACH_PLANNER_COLUMNS.map((col) => {
                      const checked = visibleColumns.includes(col.id);
                      return (
                        <label
                          key={col.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-[#E2E8F0] hover:bg-[#1B174D]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleColumn(col.id)}
                            className="h-3.5 w-3.5 accent-[#6366F1]"
                          />
                          <span>{L(col.labelBn, col.labelHi, col.labelEn)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search reach plans"
                placeholder={L('প্ল্যান খুঁজুন...', 'प्लान खोजें...', 'Search plans...')}
                className="w-44 rounded-lg border border-[#818CF8]/25 bg-[#0A0724] py-1.5 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none sm:w-52"
              />
            </div>

            <button
              type="button"
              onClick={() => setBuilderOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7B3E] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#0D944B] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{L('নতুন প্ল্যান তৈরি', 'नया प्लान बनाएं', 'Create plan')}</span>
            </button>

            <a
              href="https://business.facebook.com/latest/reach_planner/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#818CF8]/30 bg-[#181447] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] transition-colors hover:bg-[#241E66] hover:text-white whitespace-nowrap"
            >
              <span>{L('আসল Reach Planner', 'असली Reach Planner', 'Open Reach Planner')}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {saveNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#34D399]/35 bg-[#10B981]/15 px-3 py-2 text-xs font-medium text-[#6EE7B7]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{saveNotice}</span>
          </div>
        )}
      </section>

      {/* Welcome State (Matches Meta Reach Planner empty screen when 0 plans and builder collapsed) */}
      {plans.length === 0 && !builderOpen && (
        <section
          data-voice-zone="suite-reach-builder"
          className="rounded-xl border border-[#818CF8]/25 bg-[#110E35]/90 px-6 py-10 text-center"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#818CF8]/35 bg-[#1B174D] text-[#818CF8]">
            <Zap className="h-7 w-7 text-[#F59E0B]" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-[#F8FAFC]">
            {L(
              'Reach Planner — Ads Super Burst-এ স্বাগতম',
              'Reach Planner — Ads Super Burst में आपका स्वागत है',
              'Welcome to Reach Planner — Ads Super Burst'
            )}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
            {L(
              'বুক বা টাকা খরচ করার আগেই আলাদা আলাদা বাজেট, ফ্রিকোয়েন্সি ও অডিয়েন্স সাইজে কত রিচ ও লিড আসবে তা তুলনা করুন—এবং ৩–৫ দিনের Super Burst প্ল্যান সাজান।',
              'बजट खर्च करने से पहले तुलना करें कि अलग-अलग बजट, फ्रीक्वेंसी और ऑडियंस से आपकी रीच पर क्या असर पड़ता है और अपना Super Burst प्लान तैयार करें।',
              'Compare how different budgets, frequency caps, and audience sizes impact your reach—and build a high-velocity Ads Super Burst plan before booking.'
            )}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setBuilderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7B3E] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0D944B]"
            >
              <Zap className="h-4 w-4" />
              <span>
                {L(
                  'Super Burst প্ল্যান তৈরি করুন (+ Create plan)',
                  'Super Burst प्लान बनाएं (+ Create plan)',
                  'Build Ads Super Burst Plan (+ Create plan)'
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={handleLoadDemoPlans}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#818CF8]/35 bg-[#1B174D] px-4 py-2 text-xs font-semibold text-[#E0E7FF] transition-colors hover:bg-[#262068]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {L(
                  'উদাহরণ Super Burst প্ল্যান লোড করুন',
                  'सैंपल Super Burst प्लान लोड करें',
                  'Load Sample Super Burst Plans'
                )}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Interactive Ads Super Burst & Reach Plan Builder */}
      {builderOpen && (
        <section
          data-voice-zone="suite-reach-builder"
          className="rounded-xl border border-[#818CF8]/28 bg-[#110E35]/95 p-5"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24]">
                <Flame className="h-3.5 w-3.5" />
                <span>
                  {L(
                    'অ্যাডস সুপার বার্স্ট ফোরকাস্ট ইঞ্জিন · Meta Reach Planner সিমুলেটর',
                    'ऐड्स सुपर बर्स्ट फोरकास्ट इंजन · Meta Reach Planner सिम्युलेटर',
                    'Ads Super Burst Forecast Engine · Meta Reach Planner Simulator'
                  )}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-bold text-[#F8FAFC]">
                {L(
                  'আপনার Super Burst রিচ ও ফ্রিকোয়েন্সি প্ল্যান সাজান',
                  'अपना Super Burst रीच और फ्रीक्वेंसी प्लान बनाएं',
                  'Configure & Forecast Your Ads Super Burst Plan'
                )}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyBookingSheet()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#818CF8]/30 bg-[#181447] px-3 py-1.5 text-xs font-semibold text-[#E0E7FF] hover:bg-[#251F66]"
              >
                {copiedId === 'sheet_draft' ? (
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedId === 'sheet_draft'
                    ? L('কপি হয়েছে', 'कॉपी हो गया', 'Copied Sheet')
                    : L('পুরো প্ল্যান কপি', 'पूरा प्लान कॉपी', 'Copy Plan Sheet')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSavePlan()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0A7B3E] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0D944B]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{L('প্ল্যান সেভ করুন', 'प्लान सेव करें', 'Save to All Plans')}</span>
              </button>
            </div>
          </div>

          {/* 1-Click Super Burst Presets */}
          <div className="mt-4">
            <p className="text-[11px] font-semibold text-[#A5B4FC]">
              {L(
                'দ্রুত প্রিসেট বেছে নিন (১ ক্লিকে Super Burst সেটআপ):',
                'क्विक प्रीसेट चुनें (1 क्लिक में Super Burst सेटअप):',
                'Quick-select a Burst Template:'
              )}
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {BURST_PRESETS.map((preset) => {
                const isSelected =
                  draft.burstMode === preset.burstMode &&
                  draft.durationDays === preset.durationDays;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#F59E0B]/70 bg-[#F59E0B]/12 text-white'
                        : 'border-[#818CF8]/22 bg-[#0D0A2E]/90 text-[#CBD5E1] hover:border-[#818CF8]/50 hover:bg-[#171345]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold text-[#F8FAFC]">
                      <span>{L(preset.labelBn, preset.labelHi, preset.labelEn)}</span>
                      {preset.burstMode === 'super_burst' && (
                        <Zap className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      {L(preset.subBn, preset.subHi, preset.subEn)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Form Controls + Live Forecast Split */}
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Controls */}
            <div className="space-y-4 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="reach-plan-name"
                    className="text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('প্ল্যানের নাম (Meta-তে পেস্ট করুন)', 'प्लान का नाम (Meta में पेस्ट करें)', 'Plan Name (Copy into Meta)')}
                  </label>
                  <CopyActionButton
                    fieldId="reach_plan_name"
                    value={draft.planName || forecast.recommendedCopyName}
                    isCopiedBefore={copiedId === 'reach_plan_name'}
                    onCopied={(id) => {
                      setCopiedId(id);
                      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
                    }}
                    guideLanguage={guideLanguage}
                    compact
                  />
                </div>
                <input
                  id="reach-plan-name"
                  type="text"
                  value={draft.planName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, planName: e.target.value }))}
                  className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reach-buying-type"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('বাইং টাইপ (Buying Type)', 'बाइंग टाइप (Buying Type)', 'Buying Type')}
                  </label>
                  <select
                    id="reach-buying-type"
                    value={draft.buyingType}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        buyingType: e.target.value as ReachBuyingType,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 text-xs text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  >
                    <option value="Auction">Auction (Leads / Sales)</option>
                    <option value="Reservation">Reservation (Fixed Reach)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reach-objective"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('অবজেক্টিভ (Objective)', 'ऑब्जेक्टिव (Objective)', 'Objective')}
                  </label>
                  <select
                    id="reach-objective"
                    value={draft.objective}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        objective: e.target.value as MetaObjectiveId,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 text-xs text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  >
                    <option value="Leads">Leads</option>
                    <option value="Sales">Sales</option>
                    <option value="Awareness">Awareness</option>
                    <option value="Engagement">Engagement</option>
                    <option value="Traffic">Traffic</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="reach-currency"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('কারেন্সি', 'करेंसी', 'Currency')}
                  </label>
                  <select
                    id="reach-currency"
                    value={draft.currency}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        currency: e.target.value as CurrencyCode,
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2 py-2 text-xs text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="BDT">BDT (৳)</option>
                    <option value="NPR">NPR (रू)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="JPY">JPY (¥)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reach-budget"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('মোট বাজেট', 'कुल बजट', 'Total Budget')}
                  </label>
                  <input
                    id="reach-budget"
                    type="number"
                    min={50}
                    step={100}
                    value={draft.totalBudget}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        totalBudget: Math.max(50, Number(e.target.value) || 0),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reach-days"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('সময় (দিন)', 'अवधि (दिन)', 'Days')}
                  </label>
                  <input
                    id="reach-days"
                    type="number"
                    min={1}
                    max={60}
                    value={draft.durationDays}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        durationDays: Math.min(60, Math.max(1, Number(e.target.value) || 1)),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reach-audience-size"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('অডিয়েন্স সাইজ', 'ऑडियंस साइज़', 'Target Audience Size')}
                  </label>
                  <input
                    id="reach-audience-size"
                    type="number"
                    min={10000}
                    step={10000}
                    value={draft.audienceSize}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        audienceSize: Math.max(10_000, Number(e.target.value) || 50_000),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reach-freq-cap"
                    className="block text-xs font-semibold text-[#E2E8F0]"
                  >
                    {L('ফ্রিকোয়েন্সি ক্যাপ / সপ্তাহ', 'फ्रीक्वेंसी कैप / सप्ताह', 'Freq Cap / Week')}
                  </label>
                  <input
                    id="reach-freq-cap"
                    type="number"
                    min={1}
                    max={8}
                    step={0.2}
                    value={draft.frequencyCapPerWeek}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        frequencyCapPerWeek: Math.min(
                          8,
                          Math.max(1, Number(e.target.value) || 1.5)
                        ),
                      }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#818CF8]/28 bg-[#090722] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#E2E8F0]">
                  {L('প্লেসমেন্ট স্ট্যাক (Super Burst ফরম্যাট)', 'प्लेसमेंट स्टैक (Super Burst फॉर्मेट)', 'Placement Stack')}
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'reels', label: 'Reels (9:16)' },
                      { id: 'stories', label: 'Stories (9:16)' },
                      { id: 'feed', label: 'Feed (4:5)' },
                      { id: 'advantage_plus', label: 'Advantage+ All' },
                    ] as const
                  ).map((pl) => {
                    const active = draft.placements.includes(pl.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => togglePlacement(pl.id)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-[#6366F1] bg-[#6366F1]/25 text-white'
                            : 'border-[#818CF8]/25 bg-[#0D0A2E] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {pl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Live Forecast KPIs + Daily Velocity Curve */}
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#818CF8]/25 bg-[#0D0A2E] p-3">
                  <div className="text-[11px] text-[#94A3B8]">
                    {L('সম্ভাব্য রিচ (Reach)', 'अनुमानित रीच', 'Estimated Reach')}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F8FAFC]">
                    {formatCompactCount(forecast.estimatedReach)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#A5B4FC]">
                    {forecast.audiencePenetrationPct}% {L('অডিয়েন্স কভার', 'ऑडियंस कवर', 'of audience')}
                  </div>
                </div>

                <div className="rounded-xl border border-[#818CF8]/25 bg-[#0D0A2E] p-3">
                  <div className="text-[11px] text-[#94A3B8]">
                    {L('মোট ইম্প্রেশন', 'कुल इम्प्रेशन', 'Impressions')}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F8FAFC]">
                    {formatCompactCount(forecast.estimatedImpressions)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#CBD5E1]">
                    {sym}
                    {forecast.dailyBudget.toLocaleString()}/{L('দিন', 'दिन', 'day')}
                  </div>
                </div>

                <div className="rounded-xl border border-[#818CF8]/25 bg-[#0D0A2E] p-3">
                  <div className="text-[11px] text-[#94A3B8]">
                    {L('গড় ফ্রিকোয়েন্সি', 'औसत फ्रीक्वेंसी', 'Avg. Frequency')}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#F8FAFC]">
                    {forecast.estimatedFrequency.toFixed(2)}x
                  </div>
                  <div
                    className={`mt-0.5 text-[10px] font-semibold ${
                      forecast.saturationRisk === 'HIGH'
                        ? 'text-[#FCA5A5]'
                        : forecast.saturationRisk === 'MODERATE'
                          ? 'text-[#FDE68A]'
                          : 'text-[#6EE7B7]'
                    }`}
                  >
                    {forecast.saturationRisk === 'HIGH'
                      ? L('ফ্যাটিগ ঝুঁকি বেশি', 'हाई फटीग रिस्क', 'High Fatigue Risk')
                      : forecast.saturationRisk === 'MODERATE'
                        ? L('মাঝারি স্যাচুরেশন', 'मध्यम सैचुरेशन', 'Moderate Saturation')
                        : L('নিরাপদ ফ্রিকোয়েন্সি', 'सुरक्षित फ्रीक्वेंसी', 'Healthy Pacing')}
                  </div>
                </div>

                <div className="rounded-xl border border-[#F59E0B]/35 bg-[#1B1338] p-3">
                  <div className="text-[11px] text-[#FDE68A]">
                    {L('Super Burst স্পিড', 'Super Burst स्पीड', 'Burst Velocity')}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#FBBF24]">
                    {forecast.burstVelocityScore}/100
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#CBD5E1]">
                    CPM {sym}
                    {forecast.estimatedCpm} · ~{forecast.estimatedResults}{' '}
                    {draft.objective === 'Awareness' ? 'K-Reach' : draft.objective}
                  </div>
                </div>
              </div>

              {/* Cumulative Reach Acceleration Curve */}
              <div className="rounded-xl border border-[#818CF8]/22 bg-[#0D0A2E] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
                    <TrendingUp className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>
                      {L(
                        'দিন অনুযায়ী রিচ ও স্পেন্ড প্রবৃদ্ধি কার্ভ',
                        'दिन के अनुसार रीच ग्रोथ कर्व',
                        'Daily Cumulative Reach & Burst Acceleration Curve'
                      )}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#A5B4FC]">
                    {draft.durationDays} {L('দিন', 'दिन', 'days')} · {sym}
                    {draft.totalBudget.toLocaleString()}
                  </span>
                </div>

                <div className="mt-3 flex h-32 items-end gap-1.5">
                  {forecast.dailyBreakdown.map((pt) => {
                    const heightPct = Math.max(
                      10,
                      Math.round((pt.cumulativeReach / maxChartReach) * 100)
                    );
                    return (
                      <div
                        key={pt.day}
                        className="flex flex-1 flex-col items-center gap-1"
                        title={`Day ${pt.day}: ${formatCompactCount(pt.cumulativeReach)} reach`}
                      >
                        <span className="font-mono text-[9px] tabular-nums text-[#94A3B8]">
                          {formatCompactCount(pt.cumulativeReach)}
                        </span>
                        <div className="flex h-20 w-full items-end rounded bg-[#171342] p-0.5">
                          <div
                            className={`w-full rounded-sm transition-all duration-300 ${
                              draft.burstMode === 'super_burst'
                                ? 'bg-gradient-to-t from-[#6366F1] to-[#F59E0B]'
                                : 'bg-gradient-to-t from-[#4F46E5] to-[#34D399]'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#CBD5E1]">D{pt.day}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AI Coach Verdict Banner */}
              <div
                className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                  forecast.saturationRisk === 'HIGH'
                    ? 'border-[#F87171]/40 bg-[#EF4444]/12 text-[#FECACA]'
                    : 'border-[#34D399]/35 bg-[#10B981]/12 text-[#D1FAE5]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {forecast.saturationRisk === 'HIGH' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCA5A5]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
                  )}
                  <p className="leading-relaxed">
                    {L(
                      forecast.bookingGuidanceBn,
                      forecast.bookingGuidanceHi,
                      forecast.bookingGuidanceEn
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onAskCoach(
                      L(
                        `আমার "${draft.planName}" Super Burst প্ল্যান (${sym}${draft.totalBudget}, ${draft.durationDays} দিন, সম্ভাব্য রিচ ${formatCompactCount(forecast.estimatedReach)}, ফ্রিকোয়েন্সি ${forecast.estimatedFrequency}x) কি আরও ভালো করা যাবে?`,
                        `मेरे "${draft.planName}" Super Burst प्लान (${sym}${draft.totalBudget}, ${draft.durationDays} दिन) को और बेहतर कैसे करें?`,
                        `Review my "${draft.planName}" Ads Super Burst Reach Plan (${sym}${draft.totalBudget} over ${draft.durationDays} days, est. reach ${formatCompactCount(forecast.estimatedReach)}, freq ${forecast.estimatedFrequency}x) and advise how to maximize results.`
                      )
                    )
                  }
                  className="shrink-0 rounded-md border border-white/20 bg-[#1B174D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#6366F1]"
                >
                  {L('AI পরামর্শ নিন', 'AI सलाह लें', 'Ask Coach')}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3-Way Side-by-Side Scenario Comparison (Super Burst vs Balanced vs Evergreen) */}
      <section
        data-voice-zone="suite-reach-compare"
        className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-[#818CF8]/18 pb-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              {L(
                'তুলনা করুন: Ads Super Burst বনাম Balanced বনাম Evergreen Reach',
                'तुलना करें: Ads Super Burst बनाम Balanced बनाम Evergreen Reach',
                'Compare Scenarios: Ads Super Burst vs Balanced vs Evergreen Reach'
              )}
            </h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {L(
                `একই বাজেট (${sym}${draft.totalBudget.toLocaleString()}) ও অডিয়েন্স (${formatCompactCount(draft.audienceSize)}) দিয়ে ৩টি গতির ফলাফল দেখুন।`,
                `समान बजट (${sym}${draft.totalBudget.toLocaleString()}) और ऑडियंस (${formatCompactCount(draft.audienceSize)}) पर 3 रणनीतियों की तुलना करें।`,
                `Same total budget (${sym}${draft.totalBudget.toLocaleString()}) & audience (${formatCompactCount(draft.audienceSize)}) modeled across 3 pacing speeds.`
              )}
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#818CF8]/20 text-[11px] text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold">{L('সিনারিও', 'सिनेरियो', 'Scenario')}</th>
                <th className="px-3 py-2 font-semibold">{L('দৈনিক স্পেন্ড', 'दैनिक खर्च', 'Daily Pace')}</th>
                <th className="px-3 py-2 font-semibold">{L('সম্ভাব্য রিচ', 'अनुमानित रीच', 'Est. Reach')}</th>
                <th className="px-3 py-2 font-semibold">{L('ফ্রিকোয়েন্সি', 'फ्रीक्वेंसी', 'Avg. Freq')}</th>
                <th className="px-3 py-2 font-semibold">Est. CPM</th>
                <th className="px-3 py-2 font-semibold">{L('সম্ভাব্য ফলাফল', 'अनुमानित रिज़ल्ट', 'Est. Results')}</th>
                <th className="py-2 pl-3 text-right font-semibold">{L('অ্যাকশন', 'एक्शन', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#818CF8]/14">
              {scenarios.map((sc) => {
                const isBurst = sc.mode === 'super_burst';
                return (
                  <tr
                    key={sc.mode}
                    className={isBurst ? 'bg-[#F59E0B]/8' : 'hover:bg-[#171345]/60'}
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2 font-bold text-[#F8FAFC]">
                        {isBurst && <Flame className="h-3.5 w-3.5 text-[#FBBF24]" />}
                        <span>{L(sc.labelBn, sc.labelHi, sc.labelEn)}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#A5B4FC]">
                        {sc.input.durationDays} {L('দিন', 'दिन', 'days')} ·{' '}
                        {sc.input.placements.join(', ')}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-[#E2E8F0]">
                      {sym}
                      {Math.round(sc.forecast.dailyBudget).toLocaleString()}/d
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold tabular-nums text-[#F8FAFC]">
                      {formatCompactCount(sc.forecast.estimatedReach)}
                      <span className="ml-1 text-[10px] font-normal text-[#94A3B8]">
                        ({sc.forecast.audiencePenetrationPct}%)
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-[#CBD5E1]">
                      {sc.forecast.estimatedFrequency.toFixed(2)}x
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-[#CBD5E1]">
                      {sym}
                      {sc.forecast.estimatedCpm.toFixed(1)}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold tabular-nums text-[#6EE7B7]">
                      ~{sc.forecast.estimatedResults}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(sc.input);
                          setBuilderOpen(true);
                          handleSavePlan(sc.input);
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isBurst
                            ? 'bg-[#0A7B3E] text-white hover:bg-[#0D944B]'
                            : 'border border-[#818CF8]/30 bg-[#1B174D] text-[#E0E7FF] hover:bg-[#6366F1]'
                        }`}
                      >
                        {L('ব্যবহার ও সেভ', 'चुनें और सेव', 'Use & Save')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Saved Reach Plans Table (All plans) */}
      {plans.length > 0 && (
        <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#818CF8]/18 pb-3">
            <h2 className="text-base font-bold text-[#F8FAFC]">
              {L(
                `সেভ করা রিচ প্ল্যানসমূহ (${filteredPlans.length})`,
                `सेव किए गए रीच प्लान (${filteredPlans.length})`,
                `Saved Reach Plans (${filteredPlans.length})`
              )}
            </h2>
          </div>

          {filteredPlans.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#94A3B8]">
              {L(
                'সার্চের সাথে কোনো প্ল্যান মেলেনি।',
                'सर्च से कोई प्लान मेल नहीं खाया।',
                'No plans match your search query.'
              )}
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#818CF8]/20 text-[11px] text-[#94A3B8]">
                    {DEFAULT_REACH_PLANNER_COLUMNS.filter((c) =>
                      visibleColumns.includes(c.id)
                    ).map((col) => (
                      <th key={col.id} className="px-2.5 py-2 font-semibold whitespace-nowrap">
                        {L(col.labelBn, col.labelHi, col.labelEn)}
                      </th>
                    ))}
                    <th className="sticky right-0 bg-[#110E35] border-l border-[#818CF8]/18 px-2.5 py-2 text-right font-semibold">
                      {L('অ্যাকশন', 'एक्शन', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#818CF8]/14">
                  {filteredPlans.map((item) => {
                    const itemSym = getCurrencySymbol(item.input.currency);
                    return (
                      <tr key={item.id} className="hover:bg-[#171345]/70">
                        {visibleColumns.includes('planName') && (
                          <td className="px-2.5 py-2.5 font-semibold text-[#F8FAFC]">
                            {item.input.planName}
                          </td>
                        )}
                        {visibleColumns.includes('burstMode') && (
                          <td className="px-2.5 py-2.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold ${
                                item.input.burstMode === 'super_burst'
                                  ? 'bg-[#F59E0B]/20 text-[#FCD34D]'
                                  : item.input.burstMode === 'balanced'
                                    ? 'bg-[#6366F1]/25 text-[#C7D2FE]'
                                    : 'bg-[#10B981]/20 text-[#6EE7B7]'
                              }`}
                            >
                              {item.input.burstMode === 'super_burst'
                                ? 'Super Burst'
                                : item.input.burstMode === 'balanced'
                                  ? 'Balanced'
                                  : 'Evergreen'}
                            </span>
                          </td>
                        )}
                        {visibleColumns.includes('buyingType') && (
                          <td className="px-2.5 py-2.5 text-[#CBD5E1]">{item.input.buyingType}</td>
                        )}
                        {visibleColumns.includes('objective') && (
                          <td className="px-2.5 py-2.5 text-[#CBD5E1]">{item.input.objective}</td>
                        )}
                        {visibleColumns.includes('totalBudget') && (
                          <td className="px-2.5 py-2.5 font-mono tabular-nums text-[#F8FAFC]">
                            {itemSym}
                            {item.input.totalBudget.toLocaleString()}
                          </td>
                        )}
                        {visibleColumns.includes('durationDays') && (
                          <td className="px-2.5 py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                            {item.input.durationDays}d
                          </td>
                        )}
                        {visibleColumns.includes('estimatedReach') && (
                          <td className="px-2.5 py-2.5 font-mono font-semibold tabular-nums text-[#6EE7B7]">
                            {formatCompactCount(item.forecast.estimatedReach)}
                          </td>
                        )}
                        {visibleColumns.includes('estimatedImpressions') && (
                          <td className="px-2.5 py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                            {formatCompactCount(item.forecast.estimatedImpressions)}
                          </td>
                        )}
                        {visibleColumns.includes('estimatedFrequency') && (
                          <td className="px-2.5 py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                            {item.forecast.estimatedFrequency.toFixed(2)}x
                          </td>
                        )}
                        {visibleColumns.includes('estimatedCpm') && (
                          <td className="px-2.5 py-2.5 font-mono tabular-nums text-[#CBD5E1]">
                            {itemSym}
                            {item.forecast.estimatedCpm.toFixed(1)}
                          </td>
                        )}
                        <td className="sticky right-0 bg-[#110E35] border-l border-[#818CF8]/18 px-2.5 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopyBookingSheet(item)}
                              aria-label={`Copy ${item.input.planName}`}
                              title={L('প্ল্যান কপি করুন', 'प्लान कॉपी करें', 'Copy plan sheet')}
                              className="rounded border border-[#818CF8]/30 bg-[#1B174D] p-1.5 text-[#C7D2FE] hover:bg-[#6366F1] hover:text-white"
                            >
                              {copiedId === `sheet_${item.id}` ? (
                                <Check className="h-3.5 w-3.5 text-[#34D399]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlan(item.id)}
                              aria-label={`Delete ${item.input.planName}`}
                              title={L('মুছে ফেলুন', 'हटाएं', 'Delete plan')}
                              className="rounded border border-[#F87171]/25 bg-[#EF4444]/10 p-1.5 text-[#FCA5A5] hover:bg-[#EF4444]/25"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Step-by-Step Walkthrough for Real Meta Business Suite Reach Planner */}
      <section
        data-voice-zone="suite-reach-steps"
        className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#A5B4FC]">
              {L(
                'আসল Meta Business Suite → Reach Planner ধাপে ধাপে গাইড',
                'असली Meta Business Suite → Reach Planner चरणबद्ध गाइड',
                'Real Meta Business Suite → Reach Planner Step-by-Step Guide'
              )}
            </p>
            <h2 className="mt-0.5 text-base font-bold text-[#F8FAFC]">
              {L(
                '৬টি ধাপে আসল Reach Planner-এ আপনার Ads Super Burst সেটআপ করুন',
                '6 चरणों में असली Reach Planner में अपना Ads Super Burst सेटअप करें',
                'Execute Your Ads Super Burst Inside Real Meta Reach Planner (6 Steps)'
              )}
            </h2>
          </div>

          <div className="font-mono text-xs font-bold tabular-nums text-[#6EE7B7]">
            {completedCount}/{REAL_META_REACH_STEPS.length} {L('সম্পন্ন', 'पूरा', 'done')}
          </div>
        </div>

        <ol className="mt-4 space-y-2.5">
          {REAL_META_REACH_STEPS.map((step, idx) => {
            const done = completedStepIds.includes(step.id);
            return (
              <li
                key={step.id}
                className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 transition-colors ${
                  done
                    ? 'border-[#34D399]/35 bg-[#0F1E2E]/90'
                    : 'border-[#818CF8]/18 bg-[#0D0A2E]/90'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                      done
                        ? 'bg-[#10B981]/25 text-[#6EE7B7]'
                        : 'bg-[#6366F1]/25 text-[#C7D2FE]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-xs font-bold text-[#F8FAFC]">
                      {L(step.titleBn, step.titleHi, step.titleEn)}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                      {L(step.descBn, step.descHi, step.descEn)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleStepComplete(step.id)}
                  className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    done
                      ? 'border-[#34D399]/50 bg-[#10B981]/20 text-[#6EE7B7]'
                      : 'border-[#818CF8]/30 bg-[#1B174D] text-[#E0E7FF] hover:bg-[#6366F1]'
                  }`}
                >
                  {done ? L('সম্পন্ন ✓', 'पूरा ✓', 'Done ✓') : L('টিক দিন', 'मार्क करें', 'Mark Done')}
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
