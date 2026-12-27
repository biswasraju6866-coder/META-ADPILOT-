import type {
  BudgetStrategyId,
  ContentStrategyId,
} from '../data/marketingStrategies';
import type { BusinessGoal, BusinessProfile, CurrencyCode } from './campaign';

export interface LearnedStrategyRule {
  id: string;
  title: string;
  createdAt: string;
  rawInput: string;
  coreThesis: string;
  bestForIndustries: string[];
  bestForGoals: BusinessGoal[];
  budgetTier: 'any' | 'low' | 'mid' | 'high';
  rulesToApply: string[];
  doNotDo: string[];
  funnelSteps: string[];
  recommendedContentStrategy?: ContentStrategyId;
  recommendedBudgetStrategy?: BudgetStrategyId;
  recommendedObjective?: string;
  retargetingNote?: string;
  scalingRule?: string;
  timesApplied: number;
  enabled: boolean;
}

export interface StrategyMatchResult {
  strategy: LearnedStrategyRule;
  score: number;
  reasons: string[];
}

export interface ProjectSaleRecord {
  id: string;
  businessKey: string;
  date: string;
  type: 'project' | 'sale';
  title: string;
  revenueValue: number;
  fulfillmentCost: number;
  adSpendUsed: number;
  leadsGenerated?: number;
}

export type ScalingVerdictId = 'fix' | 'hold' | 'scale_steady' | 'scale_growth';

export interface WeeklyScaleStep {
  week: number;
  dailyBudget: number;
  weeklySpend: number;
  projectedRevenue: number;
  projectedNetProfit: number;
  actionNote: string;
}

export interface RoiAndScalingAnalysis {
  dealCount: number;
  totalRevenue: number;
  totalFulfillmentCost: number;
  totalAdSpend: number;
  grossProfit: number;
  netProfit: number;
  grossMarginPct: number;
  roas: number;
  roiPct: number;
  breakevenRoas: number;
  avgDealValue: number;
  avgAdSpendPerDeal: number;
  totalLeads: number;
  costPerLead: number;
  closingRatePct: number;
  verdict: ScalingVerdictId;
  reinvestableCash: number;
  keptInBankCash: number;
  recommendedNextDailyBudget: number;
  recommendedMonthlyAdBudget: number;
  coldSplitDaily: number;
  retargetingSplitDaily: number;
  testingSplitDaily: number;
  weeklyRoadmap: WeeklyScaleStep[];
}

export const LEARNED_STRATEGIES_KEY = 'adpilot_learned_strategies_v1';
export const ROI_DEALS_KEY = 'adpilot_roi_deals_v1';

export function loadLearnedStrategies(): LearnedStrategyRule[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LEARNED_STRATEGIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `lstrat_recovered_${idx}`,
        title: typeof item.title === 'string' ? item.title : 'Saved Strategy',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        rawInput: typeof item.rawInput === 'string' ? item.rawInput : '',
        coreThesis: typeof item.coreThesis === 'string' ? item.coreThesis : '',
        bestForIndustries: Array.isArray(item.bestForIndustries)
          ? item.bestForIndustries.map((x) => String(x || '').trim()).filter(Boolean)
          : ['all'],
        bestForGoals: Array.isArray(item.bestForGoals)
          ? (item.bestForGoals.filter((g) => typeof g === 'string') as BusinessGoal[])
          : ['leads'],
        budgetTier:
          item.budgetTier === 'low' ||
          item.budgetTier === 'mid' ||
          item.budgetTier === 'high' ||
          item.budgetTier === 'any'
            ? item.budgetTier
            : 'any',
        rulesToApply: Array.isArray(item.rulesToApply)
          ? item.rulesToApply.map((x) => String(x || '').trim()).filter(Boolean)
          : [],
        doNotDo: Array.isArray(item.doNotDo)
          ? item.doNotDo.map((x) => String(x || '').trim()).filter(Boolean)
          : [],
        funnelSteps: Array.isArray(item.funnelSteps)
          ? item.funnelSteps.map((x) => String(x || '').trim()).filter(Boolean)
          : [],
        recommendedContentStrategy:
          typeof item.recommendedContentStrategy === 'string'
            ? (item.recommendedContentStrategy as ContentStrategyId)
            : undefined,
        recommendedBudgetStrategy:
          typeof item.recommendedBudgetStrategy === 'string'
            ? (item.recommendedBudgetStrategy as BudgetStrategyId)
            : undefined,
        recommendedObjective:
          typeof item.recommendedObjective === 'string' ? item.recommendedObjective : undefined,
        retargetingNote:
          typeof item.retargetingNote === 'string' ? item.retargetingNote : undefined,
        scalingRule: typeof item.scalingRule === 'string' ? item.scalingRule : undefined,
        timesApplied: Number.isFinite(Number(item.timesApplied)) ? Number(item.timesApplied) : 0,
        enabled: item.enabled !== false,
      }));
  } catch {
    return [];
  }
}

export function saveLearnedStrategies(list: LearnedStrategyRule[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LEARNED_STRATEGIES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function loadRoiDeals(): ProjectSaleRecord[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(ROI_DEALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `deal_recovered_${idx}`,
        businessKey:
          typeof item.businessKey === 'string' && item.businessKey
            ? item.businessKey
            : 'default_business',
        date: typeof item.date === 'string' ? item.date : new Date().toISOString().slice(0, 10),
        type: item.type === 'sale' ? 'sale' : 'project',
        title: typeof item.title === 'string' ? item.title : 'Closed Deal',
        revenueValue: Number.isFinite(Number(item.revenueValue)) ? Number(item.revenueValue) : 0,
        fulfillmentCost: Number.isFinite(Number(item.fulfillmentCost))
          ? Number(item.fulfillmentCost)
          : 0,
        adSpendUsed: Number.isFinite(Number(item.adSpendUsed)) ? Number(item.adSpendUsed) : 0,
        leadsGenerated:
          item.leadsGenerated != null && Number.isFinite(Number(item.leadsGenerated))
            ? Number(item.leadsGenerated)
            : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveRoiDeals(list: ProjectSaleRecord[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(ROI_DEALS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function formatCurrencyAmount(value: number, currency: CurrencyCode): string {
  const sym =
    currency === 'INR'
      ? '₹'
      : currency === 'USD'
        ? '$'
        : currency === 'EUR'
          ? '€'
          : currency === 'BDT'
            ? '৳'
            : `${currency} `;
  const abs = Math.abs(Math.round(value));
  const formatted =
    currency === 'INR'
      ? abs.toLocaleString('en-IN')
      : abs.toLocaleString('en-US');
  return `${value < 0 ? '-' : ''}${sym}${formatted}`;
}

export function matchLearnedStrategiesToBusiness(
  strategies: LearnedStrategyRule[],
  business: Partial<BusinessProfile>
): StrategyMatchResult[] {
  const haystack = `${business.companyName || ''} ${business.productOrService || ''} ${business.keyOffer || ''} ${business.targetAudience || ''} ${business.targetLocation || ''}`
    .toLowerCase();
  const goal = business.goal;
  const budget = Number(business.dailyBudget || 0);
  const currency = business.currency || 'INR';

  const normalizedDailyInInr =
    currency === 'USD'
      ? budget * 84
      : currency === 'EUR'
        ? budget * 91
        : currency === 'BDT'
          ? budget * 0.7
          : budget;

  const currentTier: 'low' | 'mid' | 'high' =
    normalizedDailyInInr < 500
      ? 'low'
      : normalizedDailyInInr < 2000
        ? 'mid'
        : 'high';

  const results: StrategyMatchResult[] = [];

  for (const strategy of strategies) {
    if (!strategy.enabled) continue;
    let score = 0;
    const reasons: string[] = [];

    // 1. Industry / keyword match
    const matchedKeywords = strategy.bestForIndustries.filter((kw) => {
      const clean = kw.trim().toLowerCase();
      if (!clean) return false;
      if (clean === 'all' || clean === 'any' || clean === 'general') return true;
      return haystack.includes(clean);
    });

    if (matchedKeywords.length > 0) {
      const isGeneric = matchedKeywords.every((k) =>
        ['all', 'any', 'general'].includes(k.toLowerCase())
      );
      score += isGeneric ? 2 : Math.min(6, 2 + matchedKeywords.length * 2);
      reasons.push(
        isGeneric
          ? 'Universal strategy'
          : `Matches: ${matchedKeywords.slice(0, 3).join(', ')}`
      );
    }

    // 2. Goal match
    if (goal && strategy.bestForGoals.includes(goal)) {
      score += 3;
      reasons.push(`Goal match (${goal})`);
    }

    // 3. Budget tier match
    if (strategy.budgetTier === 'any') {
      score += 1;
    } else if (strategy.budgetTier === currentTier) {
      score += 2;
      reasons.push(`Budget tier match (${currentTier})`);
    }

    if (score >= 3) {
      results.push({ strategy, score, reasons });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}

export function computeRoiAndScaling(
  deals: ProjectSaleRecord[],
  currentDailyBudget: number,
  reinvestPct: number
): RoiAndScalingAnalysis {
  const safeCurrentDaily = Math.max(100, Number(currentDailyBudget) || 300);
  const clampedReinvestPct = Math.max(10, Math.min(60, Number(reinvestPct) || 30));

  const totalRevenue = deals.reduce((sum, d) => sum + Math.max(0, d.revenueValue), 0);
  const totalFulfillmentCost = deals.reduce(
    (sum, d) => sum + Math.max(0, d.fulfillmentCost),
    0
  );
  const totalAdSpend = deals.reduce((sum, d) => sum + Math.max(0, d.adSpendUsed), 0);
  const totalLeads = deals.reduce((sum, d) => sum + Math.max(0, d.leadsGenerated || 0), 0);

  const grossProfit = totalRevenue - totalFulfillmentCost;
  const netProfit = grossProfit - totalAdSpend;
  const grossMarginPct = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
  const roas = totalAdSpend > 0 ? totalRevenue / totalAdSpend : 0;
  const roiPct = totalAdSpend > 0 ? (netProfit / totalAdSpend) * 100 : 0;
  const breakevenRoas = grossMarginPct > 1 ? 100 / grossMarginPct : 0;
  const avgDealValue = deals.length > 0 ? totalRevenue / deals.length : 0;
  const avgAdSpendPerDeal = deals.length > 0 ? totalAdSpend / deals.length : 0;
  const costPerLead = totalLeads > 0 ? totalAdSpend / totalLeads : 0;
  const closingRatePct = totalLeads > 0 ? (deals.length / totalLeads) * 100 : 0;

  let verdict: ScalingVerdictId = 'fix';
  if (totalAdSpend <= 0 || deals.length === 0) {
    verdict = 'fix';
  } else if (netProfit <= 0 || roiPct < 10) {
    verdict = 'fix';
  } else if (roiPct < 80) {
    verdict = 'hold';
  } else if (roiPct < 200) {
    verdict = 'scale_steady';
  } else {
    verdict = 'scale_growth';
  }

  const positiveProfit = Math.max(0, netProfit);
  const reinvestableCash =
    verdict === 'fix' ? 0 : Math.round((positiveProfit * clampedReinvestPct) / 100);
  const keptInBankCash = Math.round(positiveProfit - reinvestableCash);

  // Realistic next daily budget: never jump >20% blindly; cap by actual reinvested cash pool
  const rampRate =
    verdict === 'scale_growth' ? 1.2 : verdict === 'scale_steady' ? 1.15 : 1.0;
  const cashBackedDaily =
    reinvestableCash > 0 ? Math.round((totalAdSpend + reinvestableCash) / 30) : safeCurrentDaily;
  const recommendedNextDailyBudget =
    verdict === 'fix' || verdict === 'hold'
      ? Math.round(safeCurrentDaily)
      : Math.max(
          Math.round(safeCurrentDaily),
          Math.min(Math.round(safeCurrentDaily * rampRate), Math.max(Math.round(safeCurrentDaily * rampRate), cashBackedDaily))
        );

  const recommendedMonthlyAdBudget = recommendedNextDailyBudget * 30;

  // Practical Meta budget allocation: 70% Cold / 20% Retargeting / 10% Testing
  const coldSplitDaily = Math.round(recommendedNextDailyBudget * 0.7);
  const retargetingSplitDaily = Math.round(recommendedNextDailyBudget * 0.2);
  const testingSplitDaily = Math.max(
    0,
    recommendedNextDailyBudget - coldSplitDaily - retargetingSplitDaily
  );

  // Realistic 4-week ramp assuming slight efficiency decay (~4% per step) as reach expands
  const weeklyRoadmap: WeeklyScaleStep[] = [];
  let stepDaily = safeCurrentDaily;
  const marginRatio = grossMarginPct > 0 ? grossMarginPct / 100 : 0.35;

  for (let w = 1; w <= 4; w++) {
    if (w > 1) {
      if (verdict === 'scale_growth') stepDaily = Math.round(stepDaily * 1.18);
      else if (verdict === 'scale_steady') stepDaily = Math.round(stepDaily * 1.12);
    }
    const weeklySpend = stepDaily * 7;
    const decayFactor = Math.max(0.78, 1 - (w - 1) * 0.05);
    const projectedRoas = roas > 0 ? roas * decayFactor : 0;
    const projectedRevenue = Math.round(weeklySpend * projectedRoas);
    const projectedGross = Math.round(projectedRevenue * marginRatio);
    const projectedNetProfit = projectedGross - weeklySpend;

    let actionNote = 'Hold spend & fix conversion / offer before scaling.';
    if (verdict === 'hold') {
      actionNote =
        w === 1
          ? 'Keep budget steady; cut high-cost ads & improve follow-up.'
          : 'Retarget warm viewers & refresh weakest creative angle.';
    } else if (verdict === 'scale_steady') {
      actionNote =
        w === 1
          ? 'Baseline week: verify consistent CPL & closing rate.'
          : w === 2
            ? 'Increase winning ad set +12% (wait 72 hrs).'
            : w === 3
              ? 'Launch Video/Warm retargeting (20% share).'
              : 'Increase winner +12% only if ROI stays > 80%.';
    } else if (verdict === 'scale_growth') {
      actionNote =
        w === 1
          ? 'Bump winning ad set +18% & lock automated rules.'
          : w === 2
            ? 'Duplicate winner into fresh angle + 20% retargeting.'
            : w === 3
              ? 'Raise budget +18% if Frequency < 2.8 & cash flow healthy.'
              : 'Add 2 new creatives to prevent fatigue at higher spend.';
    }

    weeklyRoadmap.push({
      week: w,
      dailyBudget: Math.round(stepDaily),
      weeklySpend: Math.round(weeklySpend),
      projectedRevenue,
      projectedNetProfit,
      actionNote,
    });
  }

  return {
    dealCount: deals.length,
    totalRevenue,
    totalFulfillmentCost,
    totalAdSpend,
    grossProfit,
    netProfit,
    grossMarginPct,
    roas,
    roiPct,
    breakevenRoas,
    avgDealValue,
    avgAdSpendPerDeal,
    totalLeads,
    costPerLead,
    closingRatePct,
    verdict,
    reinvestableCash,
    keptInBankCash,
    recommendedNextDailyBudget,
    recommendedMonthlyAdBudget,
    coldSplitDaily,
    retargetingSplitDaily,
    testingSplitDaily,
    weeklyRoadmap,
  };
}

export function formatLearnedStrategiesForPrompt(
  matches: StrategyMatchResult[] | LearnedStrategyRule[] | undefined
): string {
  if (!matches || matches.length === 0) return '';
  const list: LearnedStrategyRule[] = matches.map((m) =>
    'strategy' in m ? m.strategy : m
  );
  if (list.length === 0) return '';

  return [
    '',
    'USER-TAUGHT STRATEGY BRAIN (MANDATORY — AUTO-MATCHED TO THIS BUSINESS):',
    'The user explicitly taught the system these proven strategies. Incorporate their rules, funnel sequence, retargeting approach, and scaling logic directly into your strategy recommendation and blueprint:',
    ...list.slice(0, 3).map((s, idx) =>
      [
        `${idx + 1}. "${s.title}" — ${s.coreThesis}`,
        s.rulesToApply.length ? `   Rules to apply: ${s.rulesToApply.join(' | ')}` : '',
        s.funnelSteps.length ? `   Funnel: ${s.funnelSteps.join(' → ')}` : '',
        s.doNotDo.length ? `   Avoid: ${s.doNotDo.join(' | ')}` : '',
        s.retargetingNote ? `   Retargeting: ${s.retargetingNote}` : '',
        s.scalingRule ? `   Scaling rule: ${s.scalingRule}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    ),
  ].join('\n');
}
