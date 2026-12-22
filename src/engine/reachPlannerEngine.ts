import type { CurrencyCode, MetaObjectiveId } from '../types/campaign';
import type {
  ReachBurstMode,
  ReachComparisonScenario,
  ReachPlacementId,
  ReachPlanForecast,
  ReachPlanInput,
  ReachPlannerColumnId,
  ReachSaturationRisk,
  SavedReachPlan,
} from '../types/metaSuite';

export const DEFAULT_REACH_PLANNER_COLUMNS: Array<{
  id: ReachPlannerColumnId;
  labelEn: string;
  labelBn: string;
  labelHi: string;
}> = [
  { id: 'planName', labelEn: 'Plan Name', labelBn: 'প্ল্যানের নাম', labelHi: 'प्लान का नाम' },
  { id: 'burstMode', labelEn: 'Burst Mode', labelBn: 'বার্স্ট মোড', labelHi: 'बर्स्ट मोड' },
  { id: 'buyingType', labelEn: 'Buying Type', labelBn: 'বাইং টাইপ', labelHi: 'बाइंग टाइप' },
  { id: 'objective', labelEn: 'Objective', labelBn: 'অবজেক্টিভ', labelHi: 'ऑब्जेक्टिव' },
  { id: 'totalBudget', labelEn: 'Total Budget', labelBn: 'মোট বাজেট', labelHi: 'कुल बजट' },
  { id: 'durationDays', labelEn: 'Schedule', labelBn: 'সময়কাল', labelHi: 'अवधि' },
  { id: 'estimatedReach', labelEn: 'Est. Reach', labelBn: 'সম্ভাব্য রিচ', labelHi: 'अनुमानित रीच' },
  { id: 'estimatedImpressions', labelEn: 'Impressions', labelBn: 'ইম্প্রেশন', labelHi: 'इम्प्रेशन' },
  { id: 'estimatedFrequency', labelEn: 'Avg. Frequency', labelBn: 'গড় ফ্রিকোয়েন্সি', labelHi: 'औसत फ्रीक्वेंसी' },
  { id: 'estimatedCpm', labelEn: 'Est. CPM', labelBn: 'সম্ভাব্য CPM', labelHi: 'अनुमानित CPM' },
];

// Realistic baseline CPM per currency for Auction Awareness/Reach campaigns
const BASE_CPM_BY_CURRENCY: Record<CurrencyCode, number> = {
  INR: 85,
  BDT: 115,
  NPR: 110,
  USD: 7.5,
  EUR: 6.8,
  JPY: 680,
};

const OBJECTIVE_CPM_MULTIPLIER: Record<MetaObjectiveId, number> = {
  Awareness: 0.78,
  Traffic: 1.0,
  Engagement: 0.94,
  Leads: 1.24,
  Sales: 1.38,
  'App promotion': 1.18,
};

const OBJECTIVE_CTR_PCT: Record<MetaObjectiveId, number> = {
  Awareness: 0.95,
  Traffic: 1.65,
  Engagement: 1.9,
  Leads: 1.45,
  Sales: 1.35,
  'App promotion': 1.4,
};

const OBJECTIVE_CVR_FROM_CLICK: Record<MetaObjectiveId, number> = {
  Awareness: 0.04,
  Traffic: 0.65,
  Engagement: 0.22,
  Leads: 0.16,
  Sales: 0.055,
  'App promotion': 0.18,
};

function sanitizePositive(value: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function roundTo(value: number, digits = 2): number {
  const factor = Math.pow(10, digits);
  return Math.round(value * factor) / factor;
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  switch (currency) {
    case 'INR':
      return '₹';
    case 'BDT':
      return '৳';
    case 'NPR':
      return 'रू';
    case 'EUR':
      return '€';
    case 'JPY':
      return '¥';
    default:
      return '$';
  }
}

export function formatCompactCount(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.round(num));
}

export function buildReachPlanCopyName(
  companyName: string,
  burstMode: ReachBurstMode,
  durationDays: number,
  currency: CurrencyCode,
  totalBudget: number
): string {
  const cleanBrand = (companyName || 'MyBrand').trim().replace(/\s+/g, '').slice(0, 18) || 'MyBrand';
  const modeTag =
    burstMode === 'super_burst'
      ? 'SuperBurst'
      : burstMode === 'balanced'
        ? 'BalancedReach'
        : 'EvergreenReach';
  return `RP_${modeTag}_${Math.round(durationDays)}d_${cleanBrand}_${currency}${Math.round(totalBudget)}`;
}

/**
 * Pure Meta Reach Planner & Ads Super Burst forecaster.
 * Models CPM, Impressions, Diminishing-Returns Unique Reach, Frequency, Saturation Risk,
 * Burst Velocity Score, and Day-by-Day Spend & Reach Curve.
 */
export function forecastReachPlan(rawInput: ReachPlanInput): ReachPlanForecast {
  const totalBudget = sanitizePositive(rawInput.totalBudget, 3000, 50, 100_000_000);
  const durationDays = Math.round(sanitizePositive(rawInput.durationDays, 5, 1, 90));
  const audienceSize = Math.round(sanitizePositive(rawInput.audienceSize, 250_000, 10_000, 100_000_000));
  const frequencyCapPerWeek = sanitizePositive(rawInput.frequencyCapPerWeek, 2.5, 1, 10);
  const placements: ReachPlacementId[] =
    rawInput.placements && rawInput.placements.length > 0
      ? rawInput.placements
      : ['reels', 'stories', 'feed'];

  const dailyBudget = roundTo(totalBudget / durationDays, 2);

  // Compute CPM adjusted by buying type, burst velocity, placements, and audience size
  const baseCpm = BASE_CPM_BY_CURRENCY[rawInput.currency] ?? BASE_CPM_BY_CURRENCY.INR;
  const objMult = OBJECTIVE_CPM_MULTIPLIER[rawInput.objective] ?? 1.0;
  const buyingMult = rawInput.buyingType === 'Reservation' ? 0.92 : 1.0;

  // Super Burst compresses spend into fewer days (slight auction pressure +5%), Reels/Advantage+ lower CPM
  const burstCpmMult =
    rawInput.burstMode === 'super_burst'
      ? 1.06
      : rawInput.burstMode === 'evergreen'
        ? 0.94
        : 1.0;

  let placementMult = 1.0;
  if (placements.includes('advantage_plus')) {
    placementMult = 0.9;
  } else if (placements.includes('reels') && placements.includes('stories') && placements.includes('feed')) {
    placementMult = 0.93;
  } else if (placements.includes('reels')) {
    placementMult = 0.95;
  } else if (placements.length === 1 && placements[0] === 'feed') {
    placementMult = 1.12;
  }

  // Narrow audiences (<80K) pay slightly higher CPM in auctions
  const audiencePressureMult = audienceSize < 80_000 ? 1.15 : audienceSize > 1_000_000 ? 0.94 : 1.0;

  const estimatedCpm = roundTo(
    Math.max(1, baseCpm * objMult * buyingMult * burstCpmMult * placementMult * audiencePressureMult),
    2
  );

  const estimatedImpressions = Math.max(100, Math.round((totalBudget / estimatedCpm) * 1000));

  // Effective frequency cap scaled by campaign length
  const weeks = Math.max(durationDays / 7, 0.35);
  const maxAllowedFrequency = Math.max(1.05, frequencyCapPerWeek * Math.min(weeks, 4));
  const targetBurstFloorFreq =
    rawInput.burstMode === 'super_burst' ? 1.45 : rawInput.burstMode === 'balanced' ? 1.2 : 1.08;

  // Exponential diminishing-returns unique reach model bounded by 88% addressable cap
  const addressableAudience = Math.round(audienceSize * 0.88);
  const rawReachByCurve = Math.round(
    addressableAudience * (1 - Math.exp(-estimatedImpressions / (addressableAudience * 1.15)))
  );

  // Also respect the minimum frequency floor (people naturally see repeated impressions in short bursts)
  const reachCeilingByFreqFloor = Math.round(estimatedImpressions / targetBurstFloorFreq);
  const reachFloorByFreqCap = Math.min(
    addressableAudience,
    Math.round(estimatedImpressions / Math.max(1.05, maxAllowedFrequency))
  );

  const estimatedReach = Math.max(
    1,
    Math.min(
      estimatedImpressions,
      addressableAudience,
      Math.max(reachFloorByFreqCap, Math.min(rawReachByCurve, reachCeilingByFreqFloor))
    )
  );

  const estimatedFrequency = roundTo(estimatedImpressions / estimatedReach, 2);
  const audiencePenetrationPct = roundTo(Math.min(100, (estimatedReach / audienceSize) * 100), 1);

  let saturationRisk: ReachSaturationRisk = 'LOW';
  if (estimatedFrequency >= 3.6 || audiencePenetrationPct >= 68) {
    saturationRisk = 'HIGH';
  } else if (estimatedFrequency >= 2.4 || audiencePenetrationPct >= 42) {
    saturationRisk = 'MODERATE';
  }

  // Clicks & Results forecast (Super Burst lifts CTR slightly on fresh Reels/Stories hooks, high saturation drags it down)
  const baseCtr = OBJECTIVE_CTR_PCT[rawInput.objective] ?? 1.4;
  const burstCtrBonus = rawInput.burstMode === 'super_burst' ? 1.12 : 1.0;
  const fatigueDrag = saturationRisk === 'HIGH' ? 0.82 : saturationRisk === 'MODERATE' ? 0.94 : 1.0;
  const estimatedCtrPct = roundTo(baseCtr * burstCtrBonus * fatigueDrag, 2);
  const estimatedClicks = Math.max(1, Math.round((estimatedImpressions * estimatedCtrPct) / 100));

  const cvr = OBJECTIVE_CVR_FROM_CLICK[rawInput.objective] ?? 0.14;
  const estimatedResults =
    rawInput.objective === 'Awareness'
      ? Math.max(1, Math.round(estimatedReach / 1000))
      : Math.max(1, Math.round(estimatedClicks * cvr));

  const estimatedCostPerResult =
    estimatedResults > 0 ? roundTo(totalBudget / estimatedResults, 2) : null;

  // Burst Velocity Score (0–100): rewards fast 3-7d reach acceleration without severe saturation
  const paceFactor = Math.min(1, 7 / Math.max(durationDays, 1));
  const penetrationBonus = Math.min(35, audiencePenetrationPct * 0.9);
  const freqSweetSpot =
    estimatedFrequency >= 1.5 && estimatedFrequency <= 3.1
      ? 30
      : estimatedFrequency > 3.8
        ? 10
        : 20;
  const placementBonus = placements.length >= 2 || placements.includes('advantage_plus') ? 15 : 8;
  const burstVelocityScore = Math.round(
    Math.min(100, Math.max(15, paceFactor * 25 + penetrationBonus + freqSweetSpot + placementBonus))
  );

  // Day-by-day spend & cumulative reach curve (up to 14 plotted checkpoints for clean visualization)
  const dailyBreakdown: ReachPlanForecast['dailyBreakdown'] = [];
  const plotDays = Math.min(durationDays, 14);
  for (let d = 1; d <= plotDays; d++) {
    const progress = d / plotDays;
    // Super Burst front-loads slightly on days 1-3 via accelerated delivery
    const frontLoadCurve =
      rawInput.burstMode === 'super_burst'
        ? Math.pow(progress, 0.78)
        : rawInput.burstMode === 'evergreen'
          ? Math.pow(progress, 0.96)
          : Math.pow(progress, 0.88);
    const daySpend = roundTo(totalBudget / plotDays, 2);
    const dayImpr = Math.round(estimatedImpressions / plotDays);
    const cumReach = Math.min(estimatedReach, Math.round(estimatedReach * frontLoadCurve));
    dailyBreakdown.push({
      day: d,
      spend: daySpend,
      impressions: dayImpr,
      cumulativeReach: cumReach,
    });
  }

  const recommendedCopyName =
    rawInput.planName.trim() ||
    buildReachPlanCopyName('AdPilot', rawInput.burstMode, durationDays, rawInput.currency, totalBudget);

  let bookingGuidanceEn =
    'Healthy reach-to-frequency balance. Safe to book in Meta Reach Planner or push directly into Ads Manager.';
  let bookingGuidanceBn =
    'রিচ ও ফ্রিকোয়েন্সির ভারসাম্য একদম ঠিক আছে। আসল Meta Reach Planner-এ এটি বুক বা Ads Manager-এ চালু করা সম্পূর্ণ নিরাপদ।';
  let bookingGuidanceHi =
    'रीच और फ्रीक्वेंसी का संतुलन बिल्कुल सही है। आप इसे Meta Reach Planner में बुक या Ads Manager में लॉन्च कर सकते हैं।';

  if (saturationRisk === 'HIGH') {
    bookingGuidanceEn =
      'High frequency warning: expand target audience size or shorten Super Burst days / add 3 distinct creatives to avoid ad fatigue.';
    bookingGuidanceBn =
      'ফ্রিকোয়েন্সি বেশি হয়ে যাচ্ছে: অডিয়েন্স সাইজ একটু বড় করুন অথবা ৩টি আলাদা ক্রিয়েটিভ ব্যবহার করুন যাতে অ্যাড ফ্যাটিগ না হয়।';
    bookingGuidanceHi =
      'हाई फ्रीक्वेंसी चेतावनी: ऑडियंस साइज़ बढ़ाएं या एड फटीग रोकने के लिए 3 अलग क्रिएटिव इस्तेमाल करें।';
  } else if (rawInput.burstMode === 'super_burst') {
    bookingGuidanceEn =
      'Super Burst blitz ready: run 3–5 days with Reels (9:16) + Feed (4:5) stacked creatives, then rotate fresh hooks after day 5.';
    bookingGuidanceBn =
      'Super Burst ব্লিটজ রেডি: ৩–৫ দিন Reels (9:16) ও Feed (4:5) একসাথে চালিয়ে দ্রুত রিচ তুলুন, আর ৫ দিন পর নতুন হুক দিন।';
    bookingGuidanceHi =
      'Super Burst ब्लिट्ज़ तैयार है: 3–5 दिन Reels (9:16) + Feed (4:5) के साथ तेज़ रीच लें, फिर 5वें दिन नया हुक बदलें।';
  }

  return {
    dailyBudget,
    estimatedCpm,
    estimatedImpressions,
    estimatedReach,
    estimatedFrequency,
    audiencePenetrationPct,
    saturationRisk,
    estimatedCtrPct,
    estimatedClicks,
    estimatedResults,
    estimatedCostPerResult,
    burstVelocityScore,
    dailyBreakdown,
    recommendedCopyName,
    bookingGuidanceEn,
    bookingGuidanceBn,
    bookingGuidanceHi,
  };
}

/**
 * Generates side-by-side comparison scenarios (Super Burst vs Balanced vs Evergreen)
 * using the exact same Total Budget and Target Audience so users can compare impact before booking.
 */
export function compareSuperBurstScenarios(baseInput: ReachPlanInput): ReachComparisonScenario[] {
  const superBurstInput: ReachPlanInput = {
    ...baseInput,
    burstMode: 'super_burst',
    durationDays: Math.min(Math.max(baseInput.durationDays, 3), 5),
    frequencyCapPerWeek: Math.max(baseInput.frequencyCapPerWeek, 2.8),
    placements: ['reels', 'stories', 'feed'],
  };

  const balancedInput: ReachPlanInput = {
    ...baseInput,
    burstMode: 'balanced',
    durationDays: 10,
    frequencyCapPerWeek: 1.8,
    placements: ['advantage_plus'],
  };

  const evergreenInput: ReachPlanInput = {
    ...baseInput,
    burstMode: 'evergreen',
    durationDays: 21,
    frequencyCapPerWeek: 1.2,
    placements: ['advantage_plus'],
  };

  return [
    {
      mode: 'super_burst',
      labelEn: 'Ads Super Burst (3–5d Blitz)',
      labelBn: 'অ্যাডস সুপার বার্স্ট (৩–৫ দিন দ্রুত ব্লিটজ)',
      labelHi: 'ऐड्स सुपर बर्स्ट (3–5 दिन तेज़ ब्लिट्ज़)',
      badgeEn: 'Fastest Impact',
      input: superBurstInput,
      forecast: forecastReachPlan(superBurstInput),
    },
    {
      mode: 'balanced',
      labelEn: 'Balanced Scale (10d)',
      labelBn: 'ব্যালেন্সড স্কেল (১০ দিন)',
      labelHi: 'बैलेंस्ड स्केल (10 दिन)',
      badgeEn: 'Steady CPL',
      input: balancedInput,
      forecast: forecastReachPlan(balancedInput),
    },
    {
      mode: 'evergreen',
      labelEn: 'Evergreen Reach (21d)',
      labelBn: 'এভারগ্রিন রিচ (২১ দিন)',
      labelHi: 'एवरग्रीन रीच (21 दिन)',
      badgeEn: 'Max Unique Reach',
      input: evergreenInput,
      forecast: forecastReachPlan(evergreenInput),
    },
  ];
}

export function createSavedReachPlan(
  input: ReachPlanInput,
  companyName: string
): SavedReachPlan {
  const cleanName =
    input.planName.trim() ||
    buildReachPlanCopyName(
      companyName,
      input.burstMode,
      input.durationDays,
      input.currency,
      input.totalBudget
    );
  const normalizedInput: ReachPlanInput = {
    ...input,
    planName: cleanName,
  };
  const forecast = forecastReachPlan(normalizedInput);
  return {
    id: `rp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    status: normalizedInput.burstMode === 'super_burst' ? 'Super Burst Active' : 'Ready to Book',
    input: normalizedInput,
    forecast,
  };
}

export function filterReachPlans(plans: SavedReachPlan[], query: string): SavedReachPlan[] {
  const q = query.trim().toLowerCase();
  if (!q) return plans;
  return plans.filter((p) => {
    const haystack = [
      p.input.planName,
      p.input.objective,
      p.input.buyingType,
      p.input.burstMode,
      p.input.targetLocation,
      p.status,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function buildDemoSuperBurstPlans(
  companyName: string,
  currency: CurrencyCode,
  targetLocation: string
): SavedReachPlan[] {
  const baseBudget =
    currency === 'USD' || currency === 'EUR' ? 150 : currency === 'JPY' ? 20000 : 5000;
  const brand = companyName.trim() || 'MyBrand';
  const loc = targetLocation.trim() || 'Kolkata & West Bengal';

  const burst = createSavedReachPlan(
    {
      planName: `${brand} — 5-Day Flash Super Burst`,
      buyingType: 'Auction',
      objective: 'Leads',
      burstMode: 'super_burst',
      currency,
      totalBudget: baseBudget,
      durationDays: 5,
      audienceSize: 320_000,
      frequencyCapPerWeek: 3.0,
      targetLocation: loc,
      placements: ['reels', 'stories', 'feed'],
    },
    brand
  );

  const reserved = createSavedReachPlan(
    {
      planName: `${brand} — 14-Day Awareness Reach Lock`,
      buyingType: 'Reservation',
      objective: 'Awareness',
      burstMode: 'balanced',
      currency,
      totalBudget: Math.round(baseBudget * 1.4),
      durationDays: 14,
      audienceSize: 650_000,
      frequencyCapPerWeek: 1.8,
      targetLocation: loc,
      placements: ['advantage_plus'],
    },
    brand
  );

  return [burst, reserved];
}
