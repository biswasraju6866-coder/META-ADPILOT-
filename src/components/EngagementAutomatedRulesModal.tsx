import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Copy,
  Info,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { CurrencyCode, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import {
  getRuleMetricMeta,
  normalizeRuleMetricId,
} from '../data/metaRuleMetrics';
import { MetaMetricPickerDropdown } from './MetaMetricPickerDropdown';
import { MetaLeftMenuScreenshotGuide } from './MetaLeftMenuScreenshotGuide';

export type AutoRuleOperator = 'gt' | 'lt' | 'between' | 'not_between' | 'gte' | 'lte';

export type AutoRuleAction =
  | 'turn_off'
  | 'turn_off_and_notify'
  | 'send_notification'
  | 'decrease_budget_20';

export type AutoRuleScope = 'ad' | 'adset' | 'campaign';

export type AutoRuleWindow =
  | 'last_3d_excl_today'
  | 'last_7d_excl_today'
  | 'last_3d'
  | 'last_7d'
  | 'today'
  | 'yesterday'
  | 'lifetime'
  | 'max_37m';

export type AutoRuleSchedule = 'continuously' | 'daily_kolkata' | 'custom';

export interface RuleConditionItem {
  id: string;
  metric: string;
  operator: AutoRuleOperator;
  value: string;
  valueMax?: string;
}

export interface CustomAutomatedRule {
  id: string;
  enabled: boolean;
  mustHave?: boolean;
  name: string;
  scope: AutoRuleScope;
  action: AutoRuleAction;
  conditions: RuleConditionItem[];
  timeWindow: AutoRuleWindow;
  schedule: AutoRuleSchedule;
  notifyOnFacebook?: boolean;
}

const STORAGE_KEY = 'adpilot_custom_meta_rules_v3';
const LEGACY_KEYS = ['adpilot_custom_meta_rules_v2', 'adpilot_custom_meta_rules_v1'];

const OP_SYMBOL: Record<AutoRuleOperator, string> = {
  gt: '>',
  gte: '≥',
  lt: '<',
  lte: '≤',
  between: 'between',
  not_between: 'not between',
};

const OP_LABEL: Record<AutoRuleOperator, string> = {
  gt: 'is greater than',
  lt: 'is less than',
  between: 'is between',
  not_between: 'is not between',
  gte: 'is at least (≥)',
  lte: 'is at most (≤)',
};

const META_OPERATOR_ORDER: AutoRuleOperator[] = [
  'gt',
  'lt',
  'between',
  'not_between',
];

const SCOPE_LABELS: Record<AutoRuleScope, string> = {
  ad: 'All active ads',
  adset: 'All active ad sets',
  campaign: 'All active campaigns',
};

const SCOPE_NOUN: Record<AutoRuleScope, string> = {
  ad: 'ads',
  adset: 'ad sets',
  campaign: 'campaigns',
};

const ACTION_LABELS: Record<AutoRuleAction, Record<AutoRuleScope, string>> = {
  turn_off: {
    ad: 'Turn off ads',
    adset: 'Turn off ad sets',
    campaign: 'Turn off campaigns',
  },
  turn_off_and_notify: {
    ad: 'Turn off ads & notify',
    adset: 'Turn off ad sets & notify',
    campaign: 'Turn off campaigns & notify',
  },
  send_notification: {
    ad: 'Send notification only',
    adset: 'Send notification only',
    campaign: 'Send notification only',
  },
  decrease_budget_20: {
    ad: 'Decrease daily budget by 20%',
    adset: 'Decrease daily budget by 20%',
    campaign: 'Decrease daily budget by 20%',
  },
};

const WINDOW_LABELS: Record<AutoRuleWindow, string> = {
  last_3d_excl_today: 'Last 3 days, excluding today',
  last_7d_excl_today: 'Last 7 days, excluding today',
  last_3d: 'Last 3 days',
  last_7d: 'Last 7 days',
  today: 'Today',
  yesterday: 'Yesterday',
  lifetime: 'Lifetime',
  max_37m: '37 months (maximum)',
};

const SCHEDULE_LABELS: Record<AutoRuleSchedule, string> = {
  continuously: 'Continuously',
  daily_kolkata: 'Daily (12:00–01:00 Kolkata)',
  custom: 'Custom',
};

function currencySymbol(currency: CurrencyCode): string {
  switch (currency) {
    case 'INR':
      return '₹';
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'BDT':
      return '৳';
    default:
      return `${currency} `;
  }
}

function formatSingleVal(
  metricId: string,
  value: string,
  currency: CurrencyCode
): string {
  const clean = value.trim() || '0';
  const meta = getRuleMetricMeta(metricId);
  if (meta.kind === 'currency') {
    const num = Number(clean);
    const formatted = Number.isFinite(num) ? num.toFixed(2) : clean;
    return `${currencySymbol(currency)}${formatted}`;
  }
  if (meta.kind === 'percent') {
    return `${clean}%`;
  }
  return clean;
}

function formatConditionSummary(
  cond: RuleConditionItem,
  currency: CurrencyCode
): string {
  const meta = getRuleMetricMeta(cond.metric);
  const v1 = formatSingleVal(cond.metric, cond.value, currency);
  if (cond.operator === 'between' || cond.operator === 'not_between') {
    const v2 = formatSingleVal(cond.metric, cond.valueMax || '0', currency);
    return `${meta.label}: ${OP_SYMBOL[cond.operator]} ${v1} – ${v2}`;
  }
  return `${meta.label}: ${OP_SYMBOL[cond.operator]} ${v1}`;
}

function makeDefaultRules(dailyBudget: number): CustomAutomatedRule[] {
  const safeBudget = Math.max(100, Number(dailyBudget) || 100);
  const spendGuard = Math.max(150, Math.round(safeBudget * 1.5));
  const cprGuard = Math.max(45, Math.round(safeBudget * 0.45));
  return [
    {
      id: 'rule_main_combined',
      enabled: true,
      mustHave: true,
      name: 'Auto-Pause Combined Safety Rule',
      scope: 'ad',
      action: 'turn_off',
      conditions: [
        {
          id: 'c_imp_1',
          metric: 'lifetime_impressions',
          operator: 'gt',
          value: '8000',
        },
        {
          id: 'c_cpr_1',
          metric: 'cost_per_result',
          operator: 'gt',
          value: String(cprGuard),
        },
        {
          id: 'c_freq_1',
          metric: 'frequency',
          operator: 'gt',
          value: '3',
        },
        {
          id: 'c_ctr_1',
          metric: 'ctr',
          operator: 'gt',
          value: '8',
        },
      ],
      timeWindow: 'last_3d_excl_today',
      schedule: 'continuously',
      notifyOnFacebook: true,
    },
    {
      id: 'rule_low_ctr',
      enabled: true,
      mustHave: true,
      name: 'Auto-Pause Low CTR (< 0.8%)',
      scope: 'ad',
      action: 'turn_off',
      conditions: [
        {
          id: 'c_spend_2',
          metric: 'spent',
          operator: 'gt',
          value: String(spendGuard),
        },
        {
          id: 'c_ctr_2',
          metric: 'ctr_link',
          operator: 'lt',
          value: '0.8',
        },
      ],
      timeWindow: 'last_3d_excl_today',
      schedule: 'continuously',
      notifyOnFacebook: true,
    },
    {
      id: 'rule_zero_results',
      enabled: true,
      mustHave: true,
      name: 'Stop Spend With Zero Results',
      scope: 'ad',
      action: 'turn_off',
      conditions: [
        {
          id: 'c_spend_3',
          metric: 'spent',
          operator: 'gt',
          value: String(Math.max(250, Math.round(safeBudget * 2))),
        },
        {
          id: 'c_res_3',
          metric: 'results',
          operator: 'lt',
          value: '1',
        },
      ],
      timeWindow: 'last_3d_excl_today',
      schedule: 'daily_kolkata',
      notifyOnFacebook: true,
    },
  ];
}

function migrateRules(raw: unknown): CustomAutomatedRule[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  return raw.map((item, idx) => {
    const r = item as Record<string, unknown>;
    const rawScope = String(r.scope || 'ad');
    const scope: AutoRuleScope =
      rawScope === 'adset' || rawScope === 'campaign' ? rawScope : 'ad';
    const rawAction = String(r.action || 'turn_off');
    const action: AutoRuleAction =
      rawAction === 'turn_off_and_notify' ||
      rawAction === 'send_notification' ||
      rawAction === 'decrease_budget_20'
        ? rawAction
        : 'turn_off';
    const rawWindow = String(r.timeWindow || 'last_3d_excl_today');
    const timeWindow: AutoRuleWindow =
      rawWindow in WINDOW_LABELS
        ? (rawWindow as AutoRuleWindow)
        : 'last_3d_excl_today';
    const rawSched = String(r.schedule || 'continuously');
    const schedule: AutoRuleSchedule =
      rawSched === 'daily_kolkata' || rawSched === 'daily_midnight'
        ? 'daily_kolkata'
        : rawSched === 'custom'
          ? 'custom'
          : 'continuously';

    let conditions: RuleConditionItem[] = [];
    if (Array.isArray(r.conditions) && r.conditions.length > 0) {
      conditions = r.conditions.map((c, cIdx) => {
        const cond = c as Record<string, unknown>;
        const opKey = String(cond.operator || 'gt');
        const operator: AutoRuleOperator =
          opKey in OP_SYMBOL ? (opKey as AutoRuleOperator) : 'gt';
        return {
          id: String(cond.id || `c_${idx}_${cIdx}`),
          metric: normalizeRuleMetricId(String(cond.metric || 'cost_per_result')),
          operator,
          value: String(cond.value ?? '0'),
          valueMax: cond.valueMax ? String(cond.valueMax) : undefined,
        };
      });
    } else {
      const opKey = String(r.operator || 'gt');
      const operator: AutoRuleOperator =
        opKey in OP_SYMBOL ? (opKey as AutoRuleOperator) : 'gt';
      conditions.push({
        id: `c_${idx}_0`,
        metric: normalizeRuleMetricId(String(r.metric || 'cost_per_result')),
        operator,
        value: String(r.threshold ?? '45'),
      });
      if (Number(r.minSpend) > 0) {
        conditions.push({
          id: `c_${idx}_1`,
          metric: 'spent',
          operator: 'gt',
          value: String(r.minSpend),
        });
      }
    }

    return {
      id: String(r.id || `rule_${idx}`),
      enabled: r.enabled !== false,
      mustHave: Boolean(r.mustHave),
      name: String(r.name || 'Custom Rule').replace(/^MUST-HAVE:\s*/i, ''),
      scope,
      action,
      conditions,
      timeWindow,
      schedule,
      notifyOnFacebook: r.notifyOnFacebook !== false,
    };
  });
}

function formatRuleText(rule: CustomAutomatedRule, currency: CurrencyCode): string {
  const condLines = rule.conditions.map(
    (c, i) => `Condition ${i + 1}: ${formatConditionSummary(c, currency)}`
  );
  return [
    `Rule name: ${rule.name}`,
    `Apply rule to: ${SCOPE_LABELS[rule.scope]}`,
    `Action: ${ACTION_LABELS[rule.action][rule.scope]}`,
    ...condLines,
    `Time range: ${WINDOW_LABELS[rule.timeWindow]}`,
    `Schedule: ${SCHEDULE_LABELS[rule.schedule]}`,
    `Notification: On Facebook (${rule.notifyOnFacebook !== false ? 'On' : 'Off'})`,
  ].join('\n');
}

interface EngagementAutomatedRulesModalProps {
  open: boolean;
  guideLanguage: GuideLanguage;
  currency: CurrencyCode;
  dailyBudget: number;
  onClose: () => void;
}

export function EngagementAutomatedRulesModal({
  open,
  guideLanguage,
  currency,
  dailyBudget,
  onClose,
}: EngagementAutomatedRulesModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [rules, setRules] = useState<CustomAutomatedRule[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const migrated = migrateRules(JSON.parse(saved));
        if (migrated) return migrated;
      }
      for (const legacyKey of LEGACY_KEYS) {
        const raw = localStorage.getItem(legacyKey);
        if (raw) {
          const migrated = migrateRules(JSON.parse(raw));
          if (migrated) return migrated;
        }
      }
    } catch {
      // ignore storage errors
    }
    return makeDefaultRules(dailyBudget || 100);
  });

  const [activeRuleId, setActiveRuleId] = useState<string>(() => rules[0]?.id ?? '');
  const [editingCond, setEditingCond] = useState<{
    ruleId: string;
    condId: string;
  } | null>(null);
  // Show the exact Meta inline gray "Add condition" bar right below the chips by default
  const [showAddRow, setShowAddRow] = useState<boolean>(true);
  const [draftMetric, setDraftMetric] = useState<string>('spent');
  const [draftOperator, setDraftOperator] = useState<AutoRuleOperator>('lt');
  const [draftValue, setDraftValue] = useState<string>('');
  const [draftValueMax, setDraftValueMax] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // ignore storage errors
    }
  }, [rules]);

  useEffect(() => {
    if (!rules.some((r) => r.id === activeRuleId) && rules.length > 0) {
      setActiveRuleId(rules[0].id);
    }
  }, [rules, activeRuleId]);

  if (!open) return null;

  const activeRule = rules.find((r) => r.id === activeRuleId) ?? rules[0];
  const draftMeta = getRuleMetricMeta(draftMetric);
  const isDraftRange =
    draftOperator === 'between' || draftOperator === 'not_between';
  const canSubmitDraft =
    draftValue.trim().length > 0 &&
    (!isDraftRange || draftValueMax.trim().length > 0);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  const updateRule = (id: string, patch: Partial<CustomAutomatedRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const updateCondition = (
    ruleId: string,
    condId: string,
    patch: Partial<RuleConditionItem>
  ) => {
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              conditions: r.conditions.map((c) =>
                c.id === condId ? { ...c, ...patch } : c
              ),
            }
          : r
      )
    );
  };

  const removeCondition = (ruleId: string, condId: string) => {
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? { ...r, conditions: r.conditions.filter((c) => c.id !== condId) }
          : r
      )
    );
    if (editingCond?.ruleId === ruleId && editingCond?.condId === condId) {
      setEditingCond(null);
    }
  };

  const confirmAddCondition = (ruleId: string) => {
    if (!canSubmitDraft) return;
    const newCond: RuleConditionItem = {
      id: `cond_${Date.now()}`,
      metric: draftMetric,
      operator: draftOperator,
      value: draftValue.trim(),
      valueMax: isDraftRange ? draftValueMax.trim() : undefined,
    };
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId ? { ...r, conditions: [...r.conditions, newCond] } : r
      )
    );
    setDraftValue('');
    setDraftValueMax('');
  };

  const addNewRule = () => {
    const newId = `rule_${Date.now()}`;
    const newRule: CustomAutomatedRule = {
      id: newId,
      enabled: true,
      mustHave: false,
      name: 'New Custom Rule',
      scope: 'ad',
      action: 'turn_off',
      conditions: [
        {
          id: `c_${Date.now()}_1`,
          metric: 'lifetime_impressions',
          operator: 'gt',
          value: '8000',
        },
        {
          id: `c_${Date.now()}_2`,
          metric: 'cost_per_result',
          operator: 'gt',
          value: String(Math.max(45, Math.round((dailyBudget || 100) * 0.45))),
        },
      ],
      timeWindow: 'last_3d_excl_today',
      schedule: 'continuously',
      notifyOnFacebook: true,
    };
    setRules((prev) => [...prev, newRule]);
    setActiveRuleId(newId);
    setShowAddRow(true);
    setEditingCond(null);
  };

  const deleteRule = (id: string) => {
    setRules((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== id);
    });
  };

  const resetDefaults = () => {
    const fresh = makeDefaultRules(dailyBudget || 100);
    setRules(fresh);
    setActiveRuleId(fresh[0].id);
    setShowAddRow(true);
    setEditingCond(null);
    setDraftMetric('spent');
    setDraftOperator('lt');
    setDraftValue('');
    setDraftValueMax('');
  };

  const enabledRules = rules.filter((r) => r.enabled);
  const allCopyText = enabledRules
    .map((r, i) => `--- RULE ${i + 1} ---\n${formatRuleText(r, currency)}`)
    .join('\n\n');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create a custom rule"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0B3C96]/70 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#DDDFE2] bg-white text-[#1C1E21] shadow-2xl">
        {/* Header matching real Meta */}
        <div className="flex items-center justify-between gap-3 border-b border-[#DDDFE2] bg-white px-5 py-3">
          <h2 className="text-[16px] font-bold text-[#1C1E21]">
            Create a custom rule
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close automated rules modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#606770] hover:bg-[#F0F2F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="left-scrollbar left-scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-[#F0F2F5] p-4 sm:p-5">
          <div className="space-y-4">
            {/* Live interactive Meta left sidebar + All tools drawer */}
            <MetaLeftMenuScreenshotGuide
              mode="automated_rules"
              guideLanguage={guideLanguage}
              defaultExpanded={true}
            />

            {/* Compact Rule Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {rules.map((r, i) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setActiveRuleId(r.id);
                      setEditingCond(null);
                    }}
                    className={`rounded-md border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                      activeRule?.id === r.id
                        ? 'border-[#1877F2] bg-[#1877F2] text-white'
                        : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#E7F3FF]'
                    }`}
                  >
                    {i + 1}. {r.name.length > 22 ? `${r.name.slice(0, 22)}…` : r.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={addNewRule}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CCD0D5] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1877F2] hover:bg-[#E7F3FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{L('নতুন রুল', 'नया रूल', 'New rule')}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={resetDefaults}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#606770] hover:text-[#1877F2]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{L('রিসেট', 'रीसेट', 'Reset')}</span>
              </button>
            </div>

            {/* 1:1 Meta "Create a custom rule" Card */}
            {activeRule && (
              <div className="rounded-lg border border-[#DDDFE2] bg-white p-5 shadow-xs">
                <p className="text-[13.5px] leading-snug text-[#4B4F56]">
                  Automatically update the settings of selected campaigns, ad sets or ads by creating a rule.{' '}
                  <span className="cursor-default text-[#1877F2]">Learn more</span>
                </p>

                {/* Rule name */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="meta-rule-name"
                      className="text-[13.5px] font-bold text-[#1C1E21]"
                    >
                      Rule name
                    </label>
                    <button
                      type="button"
                      onClick={() => void copyText(`name_${activeRule.id}`, activeRule.name)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        copiedId === `name_${activeRule.id}`
                          ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                          : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:border-[#1877F2] hover:bg-[#E7F3FF] hover:text-[#1877F2]'
                      }`}
                    >
                      {copiedId === `name_${activeRule.id}` ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copiedId === `name_${activeRule.id}` ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  </div>
                  <input
                    id="meta-rule-name"
                    type="text"
                    value={activeRule.name}
                    onChange={(e) => updateRule(activeRule.id, { name: e.target.value })}
                    className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[14px] text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                  />
                </div>

                {/* Apply rule to + Action */}
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="meta-rule-scope"
                      className="mb-1 block text-[13.5px] font-bold text-[#1C1E21]"
                    >
                      Apply rule to
                    </label>
                    <select
                      id="meta-rule-scope"
                      value={activeRule.scope}
                      onChange={(e) =>
                        updateRule(activeRule.id, {
                          scope: e.target.value as AutoRuleScope,
                        })
                      }
                      className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[14px] text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                    >
                      {(Object.keys(SCOPE_LABELS) as AutoRuleScope[]).map((s) => (
                        <option key={s} value={s}>
                          {SCOPE_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="meta-rule-action"
                      className="mb-1 block text-[13.5px] font-bold text-[#1C1E21]"
                    >
                      Action
                    </label>
                    <select
                      id="meta-rule-action"
                      value={activeRule.action}
                      onChange={(e) =>
                        updateRule(activeRule.id, {
                          action: e.target.value as AutoRuleAction,
                        })
                      }
                      className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[14px] text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                    >
                      {(Object.keys(ACTION_LABELS) as AutoRuleAction[]).map((a) => (
                        <option key={a} value={a}>
                          {ACTION_LABELS[a][activeRule.scope]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Meta gray info strip */}
                <div className="mt-3.5 flex items-center gap-2 rounded-[6px] bg-[#F0F2F5] px-3 py-2.5 text-[13px] text-[#1C1E21]">
                  <Info className="h-4 w-4 shrink-0 text-[#4B4F56]" />
                  <span>
                    Your rule will apply to {SCOPE_NOUN[activeRule.scope]} that are active at the time the rule runs.
                  </span>
                </div>

                {/* Conditions — Exact Meta wrapped chips + inline gray Add Condition row */}
                <div className="mt-5">
                  <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1C1E21]">
                    <span>Conditions</span>
                    <Info className="h-3.5 w-3.5 text-[#4B4F56]" />
                  </div>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#4B4F56]">
                    All of the following match. Note that some ad metrics can be delayed and would fluctuate for hours. Consider adding some buffers to your metric-based conditions to help avoid false positives.
                  </p>

                  {/* Wrapped Condition Chips matching user's screenshot */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {activeRule.conditions.map((cond) => {
                      const meta = getRuleMetricMeta(cond.metric);
                      const isEditing =
                        editingCond?.ruleId === activeRule.id &&
                        editingCond?.condId === cond.id;
                      const summaryText = formatConditionSummary(cond, currency);
                      return (
                        <div key={cond.id} className="inline-flex items-stretch">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingCond(
                                isEditing
                                  ? null
                                  : { ruleId: activeRule.id, condId: cond.id }
                              )
                            }
                            title={L(
                              'এডিট করতে ক্লিক করুন',
                              'एडिट करने के लिए क्लिक करें',
                              'Click to edit condition'
                            )}
                            className={`inline-flex items-center gap-1.5 rounded-l-[4px] border border-r-0 px-2.5 py-1.5 text-[13px] text-[#1C1E21] transition-colors ${
                              isEditing
                                ? 'border-[#1877F2] bg-[#E7F3FF]'
                                : 'border-[#DDDFE2] bg-[#F0F2F5] hover:bg-[#E4E6EB]'
                            }`}
                          >
                            <span>{summaryText}</span>
                            {meta.info && (
                              <Info className="h-3.5 w-3.5 text-[#4B4F56]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCondition(activeRule.id, cond.id)}
                            aria-label={`Remove ${meta.label} condition`}
                            className="inline-flex w-8 items-center justify-center rounded-r-[4px] border border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#F2F3F5]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}

                    {/* [ + ] button visible when the inline add bar is collapsed */}
                    {!showAddRow && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCond(null);
                          setShowAddRow(true);
                        }}
                        aria-label="Add another condition"
                        title={L(
                          'একই রুলে আরেকটি কন্ডিশন যোগ করুন',
                          'इसी रूल में और कंडीशन जोड़ें',
                          'Add another condition inside this rule'
                        )}
                        className="meta-blink-target inline-flex h-[34px] w-10 items-center justify-center rounded-[4px] border border-[#CCD0D5] bg-white text-[#1C1E21] transition-colors hover:border-[#1877F2] hover:bg-[#E7F3FF] hover:text-[#1877F2]"
                      >
                        <Plus className="h-4 w-4 stroke-[2.2]" />
                      </button>
                    )}
                  </div>

                  {/* Inline editor for clicking any existing chip */}
                  {editingCond?.ruleId === activeRule.id &&
                    (() => {
                      const target = activeRule.conditions.find(
                        (c) => c.id === editingCond.condId
                      );
                      if (!target) return null;
                      const tMeta = getRuleMetricMeta(target.metric);
                      const isRange =
                        target.operator === 'between' ||
                        target.operator === 'not_between';
                      return (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-[6px] border border-[#1877F2]/40 bg-[#E7F3FF]/50 p-2.5">
                          <MetaMetricPickerDropdown
                            value={target.metric}
                            onChange={(metricId) =>
                              updateCondition(activeRule.id, target.id, {
                                metric: metricId,
                              })
                            }
                            ariaLabel="Edit condition metric"
                          />
                          <select
                            value={target.operator}
                            onChange={(e) =>
                              updateCondition(activeRule.id, target.id, {
                                operator: e.target.value as AutoRuleOperator,
                              })
                            }
                            className="rounded-[4px] border border-[#CCD0D5] bg-white px-2 py-1.5 text-[13px] text-[#1C1E21]"
                          >
                            {META_OPERATOR_ORDER.map((op) => (
                              <option key={op} value={op}>
                                {OP_LABEL[op]}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center rounded-[4px] border border-[#CCD0D5] bg-white px-2 py-1.5">
                            {tMeta.kind === 'currency' && (
                              <span className="mr-1 text-[13px] text-[#606770]">
                                {currencySymbol(currency)}
                              </span>
                            )}
                            <input
                              type="text"
                              value={target.value}
                              onChange={(e) =>
                                updateCondition(activeRule.id, target.id, {
                                  value: e.target.value,
                                })
                              }
                              className="w-20 bg-transparent text-[13px] text-[#1C1E21] focus:outline-none"
                            />
                            {tMeta.kind === 'percent' && (
                              <span className="ml-1 text-[13px] text-[#606770]">%</span>
                            )}
                          </div>
                          {isRange && (
                            <div className="flex items-center rounded-[4px] border border-[#CCD0D5] bg-white px-2 py-1.5">
                              {tMeta.kind === 'currency' && (
                                <span className="mr-1 text-[13px] text-[#606770]">
                                  {currencySymbol(currency)}
                                </span>
                              )}
                              <input
                                type="text"
                                value={target.valueMax || ''}
                                onChange={(e) =>
                                  updateCondition(activeRule.id, target.id, {
                                    valueMax: e.target.value,
                                  })
                                }
                                placeholder="max"
                                className="w-20 bg-transparent text-[13px] text-[#1C1E21] focus:outline-none"
                              />
                              {tMeta.kind === 'percent' && (
                                <span className="ml-1 text-[13px] text-[#606770]">%</span>
                              )}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `cond_${target.id}`,
                                formatConditionSummary(target, currency)
                              )
                            }
                            className={`rounded-[4px] border px-2.5 py-1.5 text-[12px] font-semibold ${
                              copiedId === `cond_${target.id}`
                                ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#E7F3FF]'
                            }`}
                          >
                            {copiedId === `cond_${target.id}` ? 'Copied' : 'Copy'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCond(null)}
                            className="rounded-[4px] bg-[#1877F2] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#166FE5]"
                          >
                            Done
                          </button>
                        </div>
                      );
                    })()}

                  {/* Exact Meta inline gray Add Condition row: [ Metric ▾ ] [ is less than ▾ ] [ ₹ ____ ] [ ••• ] [ Add ] [ × ] */}
                  {showAddRow && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-[4px] bg-[#F5F6F7] p-2">
                      <MetaMetricPickerDropdown
                        value={draftMetric}
                        onChange={(metricId) => setDraftMetric(metricId)}
                        ariaLabel="Choose condition metric"
                      />

                      <select
                        value={draftOperator}
                        onChange={(e) =>
                          setDraftOperator(e.target.value as AutoRuleOperator)
                        }
                        aria-label="Condition operator"
                        className="rounded-[4px] border border-[#CCD0D5] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                      >
                        {META_OPERATOR_ORDER.map((op) => (
                          <option key={op} value={op}>
                            {OP_LABEL[op]}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center rounded-[4px] border border-[#CCD0D5] bg-white px-2 py-1.5">
                        {draftMeta.kind === 'currency' && (
                          <span className="mr-1 text-[13px] text-[#606770]">
                            {currencySymbol(currency)}
                          </span>
                        )}
                        <input
                          type="text"
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && canSubmitDraft) {
                              e.preventDefault();
                              confirmAddCondition(activeRule.id);
                            }
                          }}
                          placeholder="value"
                          className="w-[68px] bg-transparent text-[13px] text-[#1C1E21] placeholder-[#8D949E] focus:outline-none"
                        />
                        {draftMeta.kind === 'percent' && (
                          <span className="ml-1 text-[13px] text-[#606770]">%</span>
                        )}
                      </div>

                      {isDraftRange && (
                        <div className="flex items-center rounded-[4px] border border-[#CCD0D5] bg-white px-2 py-1.5">
                          {draftMeta.kind === 'currency' && (
                            <span className="mr-1 text-[13px] text-[#606770]">
                              {currencySymbol(currency)}
                            </span>
                          )}
                          <input
                            type="text"
                            value={draftValueMax}
                            onChange={(e) => setDraftValueMax(e.target.value)}
                            placeholder="max"
                            className="w-[60px] bg-transparent text-[13px] text-[#1C1E21] placeholder-[#8D949E] focus:outline-none"
                          />
                          {draftMeta.kind === 'percent' && (
                            <span className="ml-1 text-[13px] text-[#606770]">%</span>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            'draft_metric_name',
                            draftMeta.label
                          )
                        }
                        title={L(
                          'এই মেট্রিকের নাম কপি করুন',
                          'इस मेट्रिक का नाम कॉपी करें',
                          'Copy metric name'
                        )}
                        className="inline-flex h-[32px] w-8 items-center justify-center rounded-[4px] border border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#E7F3FF]"
                      >
                        {copiedId === 'draft_metric_name' ? (
                          <Check className="h-3.5 w-3.5 text-[#0A7A3A]" />
                        ) : (
                          <MoreHorizontal className="h-4 w-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!canSubmitDraft}
                        onClick={() => confirmAddCondition(activeRule.id)}
                        className={`rounded-[4px] px-3.5 py-1.5 text-[13px] font-semibold text-white transition-colors ${
                          canSubmitDraft
                            ? 'bg-[#42B72A] hover:bg-[#36A420]'
                            : 'cursor-not-allowed bg-[#BCE3B6]'
                        }`}
                      >
                        Add
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowAddRow(false)}
                        aria-label="Hide add condition row"
                        className="inline-flex h-[32px] w-8 items-center justify-center rounded-[4px] text-[#1C1E21] hover:bg-[#E4E6EB]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <p className="mt-1.5 text-[11px] text-[#606770]">
                    {L(
                      'ড্রপডাউনে সার্চ করে Meta-র যেকোনো মেট্রিক (Spent, CTR, Cost per result, Offline, Pixel, App events) বেছে Add চাপুন — সব একই রুলের ভেতরে যুক্ত হবে।',
                      'ड्रॉपडाउन में सर्च करके Meta की कोई भी मेट्रिक चुनें और Add दबाएं।',
                      'Search any Meta metric (Spent, CTR, Pixel, App, Offline) and click Add to stack conditions in one rule.'
                    )}
                  </p>
                </div>

                {/* Time range + Schedule */}
                <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="meta-rule-window"
                      className="mb-1 flex items-center gap-1.5 text-[13.5px] font-bold text-[#1C1E21]"
                    >
                      <span>Time range</span>
                      <Info className="h-3.5 w-3.5 text-[#4B4F56]" />
                    </label>
                    <select
                      id="meta-rule-window"
                      value={activeRule.timeWindow}
                      onChange={(e) =>
                        updateRule(activeRule.id, {
                          timeWindow: e.target.value as AutoRuleWindow,
                        })
                      }
                      className={`w-full rounded-[6px] border px-3 py-2 text-[14px] focus:border-[#1877F2] focus:outline-none ${
                        activeRule.timeWindow === 'max_37m'
                          ? 'border-amber-400 bg-amber-50 text-amber-950'
                          : 'border-[#CCD0D5] bg-white text-[#1C1E21]'
                      }`}
                    >
                      {(Object.keys(WINDOW_LABELS) as AutoRuleWindow[]).map((w) => (
                        <option key={w} value={w}>
                          {WINDOW_LABELS[w]}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-800">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>
                        {L(
                          'Meta-তে "37 months" বদলে "Last 3 days, excluding today" দিন।',
                          'Meta में "37 months" बदलकर "Last 3 days, excluding today" रखें।',
                          'Change Meta default "37 months" to "Last 3 days, excluding today".'
                        )}
                      </span>
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="meta-rule-schedule"
                      className="mb-1 block text-[13.5px] font-bold text-[#1C1E21]"
                    >
                      Schedule
                    </label>
                    <select
                      id="meta-rule-schedule"
                      value={activeRule.schedule}
                      onChange={(e) =>
                        updateRule(activeRule.id, {
                          schedule: e.target.value as AutoRuleSchedule,
                        })
                      }
                      className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[14px] text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                    >
                      {(Object.keys(SCHEDULE_LABELS) as AutoRuleSchedule[]).map((sc) => (
                        <option key={sc} value={sc}>
                          {SCHEDULE_LABELS[sc]}
                        </option>
                      ))}
                    </select>
                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-[#1C1E21]">
                      <input
                        type="checkbox"
                        checked={activeRule.notifyOnFacebook !== false}
                        onChange={(e) =>
                          updateRule(activeRule.id, {
                            notifyOnFacebook: e.target.checked,
                          })
                        }
                        className="accent-[#1877F2]"
                      />
                      <Bell className="h-3.5 w-3.5 text-[#1877F2]" />
                      <span>Notification: On Facebook</span>
                    </label>
                  </div>
                </div>

                {/* Copy & Delete bar */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEDF0] pt-3.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          activeRule.id,
                          formatRuleText(activeRule, currency)
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-1.5 text-[13px] font-semibold text-white transition-colors ${
                        copiedId === activeRule.id
                          ? 'bg-[#0A7A3A]'
                          : 'bg-[#1877F2] hover:bg-[#166FE5]'
                      }`}
                    >
                      {copiedId === activeRule.id ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                      <span>
                        {copiedId === activeRule.id ? 'Copied!' : 'Copy this rule'}
                      </span>
                    </button>

                    {rules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteRule(activeRule.id)}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#CCD0D5] bg-white px-2.5 py-1.5 text-[12.5px] font-medium text-[#606770] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{L('মুছুন', 'हटाएं', 'Delete')}</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={enabledRules.length === 0}
                    onClick={() => void copyText('all_rules', allCopyText)}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[12.5px] font-semibold transition-colors disabled:opacity-50 ${
                      copiedId === 'all_rules'
                        ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                        : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#E7F3FF] hover:text-[#1877F2]'
                    }`}
                  >
                    {copiedId === 'all_rules' ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedId === 'all_rules'
                        ? L('সব কপি হয়েছে', 'सभी कॉपी हुए', 'Copied all')
                        : L(
                            `সব রুল কপি (${enabledRules.length})`,
                            `सभी कॉपी (${enabledRules.length})`,
                            `Copy all (${enabledRules.length})`
                          )}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer matching real Meta: Cancel | Create */}
        <div className="flex items-center justify-end gap-2 border-t border-[#DDDFE2] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] border border-[#CCD0D5] bg-white px-4 py-1.5 text-[13px] font-semibold text-[#1C1E21] hover:bg-[#F0F2F5]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[6px] bg-[#1877F2] px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-[#166FE5]"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
