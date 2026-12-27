import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Info,
  Plus,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { CurrencyCode, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

export type AwarenessPerformanceGoal =
  | 'reach'
  | 'impressions'
  | 'ad_recall_lift'
  | 'thruplay';

interface AwarenessGoalOption {
  id: AwarenessPerformanceGoal;
  group: 'Awareness goals' | 'Video view goals';
  title: string;
  desc: string;
  recommended?: boolean;
}

const AWARENESS_GOAL_OPTIONS: AwarenessGoalOption[] = [
  {
    id: 'reach',
    group: 'Awareness goals',
    title: 'Maximise reach of ads',
    desc: 'Reach as many people as possible.',
    recommended: true,
  },
  {
    id: 'impressions',
    group: 'Awareness goals',
    title: 'Maximise number of impressions',
    desc: 'Reach people as many times as possible.',
  },
  {
    id: 'ad_recall_lift',
    group: 'Awareness goals',
    title: 'Maximise ad recall lift',
    desc: 'Reach people who are likely to remember seeing them.',
  },
  {
    id: 'thruplay',
    group: 'Video view goals',
    title: 'Maximise ThruPlay views',
    desc: "We'll try to show your video ads to people who will watch the entire video when it's shorter than 15 seconds. For longer videos, we'll try to show it to people who are likely to watch at least 15 seconds.",
  },
];

interface AwarenessAdSetPanelProps {
  guideLanguage: GuideLanguage;
  pageName: string;
  currency: CurrencyCode;
  dailyBudgetLabel: string;
  dailyBudgetNumber: number;
  hasValueRules: boolean;
  valueRulesCount: number;
  valueRuleSetName?: string;
  onOpenValueRules: () => void;
  onOpenAutoRules: () => void;
  onOpenEventsManager: () => void;
  onGoToAdSetup?: () => void;
}

export function AwarenessAdSetPanel({
  guideLanguage,
  pageName,
  currency,
  dailyBudgetLabel,
  dailyBudgetNumber,
  hasValueRules,
  valueRulesCount,
  valueRuleSetName,
  onOpenValueRules,
  onOpenAutoRules,
  onOpenEventsManager,
  onGoToAdSetup,
}: AwarenessAdSetPanelProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [awarenessOpen, setAwarenessOpen] = useState(true);
  const [goalDropdownOpen, setGoalDropdownOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] =
    useState<AwarenessPerformanceGoal>('reach');
  const [costGoal, setCostGoal] = useState('');
  const [freqMode, setFreqMode] = useState<'target' | 'cap'>('cap');
  const [freqTimes, setFreqTimes] = useState<number>(2);
  const [freqDays, setFreqDays] = useState<number>(7);
  const [showValueRuleBanner, setShowValueRuleBanner] = useState(true);
  const [showMoreDelivery, setShowMoreDelivery] = useState(true);
  const [liveVideoOn, setLiveVideoOn] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(true);
  const [setEndDate, setSetEndDate] = useState(false);
  const [showBudgetOptions, setShowBudgetOptions] = useState(true);
  const [scheduleIncreases, setScheduleIncreases] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const currentGoalObj =
    AWARENESS_GOAL_OPTIONS.find((g) => g.id === selectedGoal) ??
    AWARENESS_GOAL_OPTIONS[0];

  const currencySymbol =
    currency === 'INR'
      ? '₹'
      : currency === 'USD'
        ? '$'
        : currency === 'EUR'
          ? '€'
          : currency === 'BDT'
            ? '৳'
            : `${currency} `;

  const maxDailySpend = Math.round(Math.max(100, dailyBudgetNumber) * 1.75);
  const maxWeeklySpend = Math.round(Math.max(100, dailyBudgetNumber) * 7);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const CopyChip = ({ id, value, label = 'Copy' }: { id: string; value: string; label?: string }) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void copyText(id, value);
      }}
      className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-bold transition-colors ${
        copiedKey === id
          ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
          : 'border-[#CBD5E1] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
      }`}
    >
      {copiedKey === id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      <span>{copiedKey === id ? L('হয়েছে!', 'कॉपी हुआ!', 'Copied!') : label}</span>
    </button>
  );

  return (
    <div className="space-y-3 text-[#1C1E21]">
      {/* Quick Action Header Strip (consistent with Engagement / Leads panels) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EB] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#1C1E21]">
            <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
            <span>Awareness</span>
          </span>
          <span className="rounded-full bg-[#E7F3FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0866FF]">
            {dailyBudgetLabel}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAutoRules}
            className="meta-blink-target inline-flex items-center gap-1 rounded-full border border-[#0EA5E9] bg-[#ECFEFF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0E7490] shadow-xs ring-1 ring-[#38BDF8]/50 hover:bg-[#0EA5E9] hover:text-white"
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>① Automated Rules</span>
          </button>
          <button
            type="button"
            onClick={onOpenEventsManager}
            className="meta-blink-target inline-flex items-center gap-1 rounded-full border border-[#16A34A] bg-[#F0FDF4] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857] shadow-xs ring-1 ring-[#34D399]/50 hover:bg-[#16A34A] hover:text-white"
          >
            <Database className="h-3 w-3" />
            <span>② CAPI + Google Sheets</span>
          </button>
        </div>
      </div>

      {/* 1. EXACT META "AWARENESS" CARD (from Screenshots 1 & 2) */}
      <div className="rounded-lg border border-[#DDDFE2] bg-white">
        <button
          type="button"
          onClick={() => setAwarenessOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <span className="flex items-center gap-1.5 text-[14px] font-bold text-[#1C1E21]">
            <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
            <span>Awareness</span>
          </span>
          {awarenessOpen ? (
            <ChevronUp className="h-4 w-4 text-[#606770]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#606770]" />
          )}
        </button>

        {awarenessOpen && (
          <div className="space-y-4 border-t border-[#EBEDF0] px-4 pb-4 pt-3">
            {/* Performance goal dropdown matching Screenshot 1 */}
            <div className="relative">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold text-[#1C1E21]">
                    Performance goal
                  </div>
                  <p className="text-[11px] text-[#606770]">
                    How you measure success for your ads.{' '}
                    <span className="text-[#0866FF]">About performance goals</span>
                  </p>
                </div>
                <CopyChip
                  id="aw_perf_goal"
                  value={currentGoalObj.title}
                  label={L('কপি', 'कॉपी', 'Copy')}
                />
              </div>

              <button
                type="button"
                onClick={() => setGoalDropdownOpen((v) => !v)}
                className={`meta-blink-target flex w-full items-center justify-between rounded-[6px] border bg-white px-3 py-2 text-left text-[13px] font-medium text-[#1C1E21] transition-colors ${
                  goalDropdownOpen
                    ? 'border-[#0866FF] ring-2 ring-[#0866FF]/20'
                    : 'border-[#0866FF]/70 hover:bg-[#F7FAFF]'
                }`}
              >
                <span>{currentGoalObj.title}</span>
                <ChevronDown className="h-4 w-4 text-[#1C1E21]" />
              </button>

              {goalDropdownOpen && (
                <div className="mt-1.5 overflow-hidden rounded-lg border border-[#CCD0D5] bg-white shadow-xl">
                  {(['Awareness goals', 'Video view goals'] as const).map((groupName) => (
                    <div key={groupName}>
                      <div className="bg-[#F8FAFC] px-3 py-1.5 text-[11.5px] font-bold text-[#1C1E21]">
                        {groupName}
                      </div>
                      {AWARENESS_GOAL_OPTIONS.filter((g) => g.group === groupName).map(
                        (opt) => {
                          const isSelected = selectedGoal === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setSelectedGoal(opt.id);
                                setGoalDropdownOpen(false);
                              }}
                              className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors ${
                                isSelected
                                  ? 'bg-[#E7F3FF]'
                                  : 'bg-white hover:bg-[#F0F2F5]'
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  isSelected
                                    ? 'border-[#0866FF]'
                                    : 'border-[#8D949E] bg-white'
                                }`}
                              >
                                {isSelected && (
                                  <span className="h-2 w-2 rounded-full bg-[#0866FF]" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-[#1C1E21]">
                                  <span>{opt.title}</span>
                                  {opt.recommended && (
                                    <span className="rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[9.5px] font-bold text-[#047857]">
                                      {L('প্রস্তাবিত ✓', 'सुझाया गया ✓', 'Recommended ✓')}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-[#606770]">
                                  {opt.desc}
                                </p>
                              </div>
                            </button>
                          );
                        }
                      )}
                    </div>
                  ))}
                </div>
              )}

              <p className="mt-1 text-[10.5px] text-[#606770]">
                {L(
                  'টিপস: সর্বাধিক মানুষের কাছে পৌঁছাতে "Maximise reach of ads" রাখুন; শুধু ভিডিও ভিউ চাইলে "Maximise ThruPlay views" নিন।',
                  'टिप: अधिकतम लोगों तक पहुँचने के लिए "Maximise reach of ads" रखें।',
                  'Tip: Keep "Maximise reach of ads" for broadest awareness, or switch to ThruPlay for video ads.'
                )}
              </p>
            </div>

            {/* Facebook Page selector matching Screenshot 2 */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-[#1C1E21]">Facebook Page</span>
                <CopyChip id="aw_fb_page" value={pageName} label={L('কপি', 'कॉपी', 'Copy')} />
              </div>
              <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center justify-between rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] font-medium text-[#1C1E21]">
                  <span>{pageName}</span>
                  <ChevronDown className="h-4 w-4 text-[#606770]" />
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-[#CCD0D5] bg-white text-[#1C1E21]">
                  <Plus className="h-4 w-4" />
                </span>
              </div>
            </div>

            {/* Cost per result goal */}
            <div>
              <div className="mb-1 flex items-center gap-1 text-[12.5px] font-bold text-[#1C1E21]">
                <span>Cost per result goal</span>
                <Info className="h-3.5 w-3.5 text-[#606770]" />
              </div>
              <input
                type="text"
                value={costGoal}
                onChange={(e) => setCostGoal(e.target.value)}
                placeholder="X.XXX"
                className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] text-[#1C1E21] placeholder-[#8D949E] focus:border-[#0866FF] focus:outline-none"
              />
              <p className="mt-1 text-[10.5px] text-[#606770]">
                Meta will aim to spend your entire budget and get the most 1,000 impressions using the highest-volume bid strategy.{' '}
                <strong className="text-[#047857]">
                  {L('(এটি ফাঁকা রাখুন)', '(इसे खाली छोड़ें)', '(Recommended: leave blank)')}
                </strong>
              </p>
            </div>

            {/* Frequency control matching Screenshot 1 & 2 */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#1C1E21]">
                  <span>Frequency control</span>
                  <Info className="h-3.5 w-3.5 text-[#606770]" />
                </div>
                <CopyChip
                  id="aw_freq_cap"
                  value={`${freqMode === 'cap' ? 'Cap' : 'Target'}: ${freqTimes} times every ${freqDays} days`}
                  label={L('কপি', 'कॉपी', 'Copy')}
                />
              </div>

              <div className="space-y-2">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="radio"
                    name="aw_freq_mode"
                    checked={freqMode === 'target'}
                    onChange={() => setFreqMode('target')}
                    className="mt-0.5 h-4 w-4 accent-[#0866FF]"
                  />
                  <div>
                    <div className="text-[12.5px] font-semibold text-[#1C1E21]">Target</div>
                    <div className="text-[11px] text-[#606770]">
                      The average number of times that you want people to see your ads
                    </div>
                  </div>
                </label>

                <label className="meta-blink-target flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#0A7A3A]/45 bg-[#F0FDF4]/70 p-2.5">
                  <input
                    type="radio"
                    name="aw_freq_mode"
                    checked={freqMode === 'cap'}
                    onChange={() => setFreqMode('cap')}
                    className="mt-0.5 h-4 w-4 accent-[#0866FF]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-[#1C1E21]">
                      <span>Cap</span>
                      <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
                        {L('প্রস্তাবিত ✓', 'सुझाया गया ✓', 'Recommended ✓')}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#606770]">
                      The maximum number of times that you want people to see your ads
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-[#1C1E21]">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={freqTimes}
                        onChange={(e) =>
                          setFreqTimes(Math.max(1, Math.min(20, Number(e.target.value) || 2)))
                        }
                        className="w-16 rounded-[6px] border border-[#CCD0D5] bg-white px-2.5 py-1 text-center font-semibold text-[#1C1E21]"
                      />
                      <span>times every</span>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={freqDays}
                        onChange={(e) =>
                          setFreqDays(Math.max(1, Math.min(90, Number(e.target.value) || 7)))
                        }
                        className="w-16 rounded-[6px] border border-[#CCD0D5] bg-white px-2.5 py-1 text-center font-semibold text-[#1C1E21]"
                      />
                      <span>days</span>
                    </div>
                    <p className="mt-1 text-[10.5px] text-[#475569]">
                      As a maximum, we&apos;ll aim to stay under {freqTimes} impressions every {freqDays} days.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Apply an existing value rule set callout matching Screenshot 2 */}
            {showValueRuleBanner && (
              <div className="rounded-lg border border-[#DADDE1] bg-[#F8FAFC] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1E21]" />
                    <div>
                      <div className="text-[12.5px] font-bold text-[#1C1E21]">
                        Apply an existing value rule set
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#606770]">
                        You could apply (Age and Location) to this ad set to get more outcomes from your preferred audiences, placements or conversion locations.
                      </p>
                      <div className="mt-1.5 flex items-center gap-3 text-[11.5px] font-semibold text-[#0866FF]">
                        <button
                          type="button"
                          onClick={onOpenValueRules}
                          className="hover:underline"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={onOpenValueRules}
                          className="hover:underline"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowValueRuleBanner(false)}
                    aria-label="Dismiss value rule suggestion"
                    className="text-xs text-[#606770] hover:text-[#1C1E21]"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* Value rules dropdown matching Screenshot 2 */}
            <div>
              <div className="mb-1 flex items-center gap-1 text-[12.5px] font-bold text-[#1C1E21]">
                <span>Value rules</span>
                <Info className="h-3.5 w-3.5 text-[#606770]" />
              </div>
              <p className="mb-2 text-[11px] text-[#606770]">
                Prioritise the audiences, placements and other factors that matter most to your business by adjusting bids for them.{' '}
                <button
                  type="button"
                  onClick={onOpenValueRules}
                  className="font-medium text-[#0866FF] hover:underline"
                >
                  About value rules
                </button>
              </p>
              <div className="mb-1 text-[11.5px] font-bold text-[#1C1E21]">Rule set</div>
              <button
                type="button"
                onClick={onOpenValueRules}
                className="flex w-full items-center justify-between rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-left text-[13px] text-[#1C1E21] hover:border-[#0866FF]"
              >
                <span>
                  {hasValueRules
                    ? `${valueRuleSetName || 'Custom rule set'} (${valueRulesCount} rules)`
                    : 'None'}
                </span>
                <ChevronDown className="h-4 w-4 text-[#606770]" />
              </button>
              <p className="mt-1 text-[10.5px] text-[#606770]">
                This rule set is used in {hasValueRules ? valueRulesCount : 0} active ad sets
              </p>
            </div>

            {/* Show more options -> Delivery type */}
            <div className="border-t border-[#EBEDF0] pt-2.5">
              <button
                type="button"
                onClick={() => setShowMoreDelivery((v) => !v)}
                className="text-[11.5px] font-semibold text-[#0866FF] hover:underline"
              >
                {showMoreDelivery ? 'Hide options ▴' : 'Show more options ▾'}
              </button>
              {showMoreDelivery && (
                <div className="mt-2">
                  <div className="flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                    <span>Delivery type</span>
                    <Info className="h-3.5 w-3.5 text-[#606770]" />
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#4B4F56]">Standard</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. EXACT META "DYNAMIC CREATIVE" CARD (from Screenshots 2 & 3) */}
      <div className="rounded-lg border border-[#DDDFE2] bg-white p-4">
        <div className="text-[13.5px] font-bold text-[#1C1E21]">Dynamic creative</div>
        <div className="mt-2 flex items-start gap-2 rounded-[6px] border border-[#E4E6EB] bg-[#F8FAFC] p-3">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4B4F56]" />
          <div className="text-[11.5px] leading-snug text-[#1C1E21]">
            <div className="font-bold">Dynamic creative is no longer available</div>
            <p className="mt-0.5 text-[#4B4F56]">
              You can now select up to 10 media in a single image or video ad to create a variety of media and text combinations, which gives your ad the flexibility to show the best creative to people who see it.
            </p>
            {onGoToAdSetup && (
              <button
                type="button"
                onClick={onGoToAdSetup}
                className="mt-1.5 font-semibold text-[#0866FF] hover:underline"
              >
                Go to ad creative setup
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. EXACT META "LIVE VIDEO AD" CARD (from Screenshot 3) */}
      <div className="flex items-start justify-between gap-3 rounded-lg border border-[#DDDFE2] bg-white p-4">
        <div>
          <div className="text-[13.5px] font-bold text-[#1C1E21]">Live video ad</div>
          <p className="mt-0.5 text-[11px] text-[#606770]">
            Use settings that are suggested for a live video ad. This will adjust your budget and schedule to more efficiently deliver your ads and drive engagement.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[11.5px] font-medium text-[#4B4F56]">
            {liveVideoOn ? 'On' : 'Off'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={liveVideoOn}
            onClick={() => setLiveVideoOn((v) => !v)}
            className={`relative h-5 w-10 rounded-full border transition-colors ${
              liveVideoOn
                ? 'border-[#0866FF] bg-[#0866FF]'
                : 'border-[#CCD0D5] bg-[#E4E6EB]'
            }`}
          >
            <span
              className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all ${
                liveVideoOn ? 'left-[22px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 4. EXACT META "BUDGET & SCHEDULE" CARD (from Screenshot 3) */}
      <div className="rounded-lg border border-[#DDDFE2] bg-white">
        <button
          type="button"
          onClick={() => setBudgetOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <span className="flex items-center gap-1.5 text-[14px] font-bold text-[#1C1E21]">
            <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
            <span>Budget &amp; schedule</span>
          </span>
          {budgetOpen ? (
            <ChevronUp className="h-4 w-4 text-[#606770]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#606770]" />
          )}
        </button>

        {budgetOpen && (
          <div className="space-y-3 border-t border-[#EBEDF0] px-4 pb-4 pt-3">
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#1C1E21]">
                  <span>Budget</span>
                  <Info className="h-3.5 w-3.5 text-[#606770]" />
                </div>
                <CopyChip
                  id="aw_budget"
                  value={String(dailyBudgetNumber)}
                  label={L('বাজেট কপি', 'बजट कॉपी', 'Copy amount')}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] font-medium text-[#1C1E21]">
                  <span>Daily budget</span>
                  <ChevronDown className="h-4 w-4 text-[#606770]" />
                </div>
                <div className="flex items-center justify-between rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] font-semibold text-[#1C1E21]">
                  <span>
                    {currencySymbol} {dailyBudgetNumber.toFixed(2)}
                  </span>
                  <span className="text-[11px] font-normal text-[#606770]">{currency}</span>
                </div>
              </div>
              <p className="mt-1.5 text-[10.5px] leading-snug text-[#606770]">
                You&apos;re using ad set budget sharing and we&apos;ll spend around {currencySymbol}
                {dailyBudgetNumber} per day. Your maximum daily spend is {currencySymbol}
                {maxDailySpend} and your maximum weekly spend is {currencySymbol}
                {maxWeeklySpend}.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[12.5px] font-bold text-[#1C1E21]">Schedule</div>
              <div className="text-[11.5px] font-medium text-[#1C1E21]">Start date</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[12.5px] text-[#1C1E21]">
                  27 December 2026
                </div>
                <div className="flex items-center justify-between rounded-[6px] border border-[#CCD0D5] bg-white px-3 py-2 text-[12.5px] text-[#1C1E21]">
                  <span>13 : 19</span>
                  <span className="text-[11px] text-[#606770]">GMT+5:30</span>
                </div>
              </div>
              <div className="pt-1">
                <div className="text-[11.5px] font-medium text-[#1C1E21]">End date</div>
                <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#1C1E21]">
                  <input
                    type="checkbox"
                    checked={setEndDate}
                    onChange={(e) => setSetEndDate(e.target.checked)}
                    className="accent-[#0866FF]"
                  />
                  <span>Set an end date</span>
                </label>
              </div>
            </div>

            <div className="border-t border-[#EBEDF0] pt-2.5">
              <button
                type="button"
                onClick={() => setShowBudgetOptions((v) => !v)}
                className="text-[11.5px] font-semibold text-[#0866FF] hover:underline"
              >
                {showBudgetOptions ? 'Hide options ▴' : 'Show options ▾'}
              </button>
              {showBudgetOptions && (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                    <span>Budget scheduling</span>
                    <Info className="h-3.5 w-3.5 text-[#606770]" />
                  </div>
                  <p className="text-[11px] text-[#606770]">
                    Increase your budget during specific days or times.
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#606770]">
                      <input
                        type="checkbox"
                        checked={scheduleIncreases}
                        onChange={(e) => setScheduleIncreases(e.target.checked)}
                        className="accent-[#0866FF]"
                      />
                      <span>Schedule budget increases</span>
                    </label>
                    <span className="rounded border border-[#CCD0D5] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#606770]">
                      View ▾
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tiny Advantage+ Placement badge note (matches Screenshot 4 summary) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDDFE2] bg-white px-4 py-2.5 text-[11.5px]">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#1C1E21]">
          <Sparkles className="h-3.5 w-3.5 text-[#0A7A3A]" />
          <span>Placements: Advantage+ placements (Facebook, Instagram, Audience Network, WhatsApp, Threads)</span>
        </span>
      </div>
    </div>
  );
}
