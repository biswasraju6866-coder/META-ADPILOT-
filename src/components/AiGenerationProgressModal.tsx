import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

interface AiGenerationProgressModalProps {
  visible: boolean;
  guideLanguage: GuideLanguage;
  companyName?: string;
  dailyBudgetLabel?: string;
}

interface BuildStageItem {
  id: string;
  targetPct: number;
  bn: string;
  hi: string;
  en: string;
  detail: string;
}

const BUILD_STAGES: BuildStageItem[] = [
  {
    id: 'brief',
    targetPct: 14,
    bn: 'ব্যবসার প্রোফাইল ও অফার বিশ্লেষণ হচ্ছে',
    hi: 'बिज़नेस प्रोफाइल और ऑफर का विश्लेषण',
    en: 'Reading your business profile & offer',
    detail: 'profile → offer & target segment',
  },
  {
    id: 'objective',
    targetPct: 28,
    bn: 'সঠিক Meta Objective ও Manual সেটআপ ঠিক হচ্ছে',
    hi: 'सही Meta Objective और Manual सेटअप चुना जा रहा है',
    en: 'Choosing campaign goal & conversion event',
    detail: 'objective → Manual campaign mode',
  },
  {
    id: 'budget',
    targetPct: 44,
    bn: 'দৈনিক ও মাসিক বাজেট এবং Cold vs Retarget ভাগ হচ্ছে',
    hi: 'दैनिक व मासिक बजट और Cold/Retarget विभाजन',
    en: 'Working out daily, monthly & split budget',
    detail: 'budget → ABO testing + retarget %',
  },
  {
    id: 'audience',
    targetPct: 60,
    bn: 'Broad, Interest, Lookalike ও Buyer Exclusion তৈরি হচ্ছে',
    hi: 'Broad, Interest, Lookalike और Exclusion ऑडियंस',
    en: 'Shaping audience & targeting layers',
    detail: 'audiences → include warm / exclude buyers',
  },
  {
    id: 'copy',
    targetPct: 78,
    bn: '৩টি ভিন্ন কনসেপ্টের Ad Copy, Headline ও Hook লেখা হচ্ছে',
    hi: '3 अलग कॉन्सेप्ट की Ad Copy, Headline और Hook',
    en: 'Drafting 3 distinct ad copies & creative concepts',
    detail: 'creatives → 9:16 Reel + 4:5 Offer + 4:5 Proof',
  },
  {
    id: 'checks',
    targetPct: 91,
    bn: 'ট্র্যাকিং, পলিসি ফ্ল্যাগ ও অপ্টিমাইজেশন চেকলিস্ট যাচাই হচ্ছে',
    hi: 'ट्रैकिंग, पॉलिसी और ऑप्टिमाइज़ेशन चेकलिस्ट',
    en: 'Checking tracking, policy flags & optimization rules',
    detail: 'checks → Special Ad Category & 72h rules',
  },
  {
    id: 'sim',
    targetPct: 98,
    bn: '১:১ Meta Ads Manager সিমুলেশন ও প্রো ট্রি প্রস্তুত হচ্ছে',
    hi: '1:1 Meta Ads Manager सिमुलेशन तैयार हो रहा है',
    en: 'Finalizing exact 1:1 Meta Ads Manager walkthrough',
    detail: 'simulator → https://adsmanager.facebook.com/',
  },
];

export function AiGenerationProgressModal({
  visible,
  guideLanguage,
  companyName,
  dailyBudgetLabel,
}: AiGenerationProgressModalProps) {
  const [percent, setPercent] = useState(0);
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  useEffect(() => {
    if (!visible) {
      setPercent(0);
      return;
    }
    setPercent(6);
    const timer = window.setInterval(() => {
      setPercent((prev) => {
        if (prev >= 96) return 96;
        if (prev < 40) return prev + 4;
        if (prev < 76) return prev + 2;
        return prev + 1;
      });
    }, 320);

    return () => window.clearInterval(timer);
  }, [visible]);

  if (!visible) return null;

  const activeIndex = BUILD_STAGES.findIndex((s) => percent < s.targetPct);
  const resolvedActive = activeIndex === -1 ? BUILD_STAGES.length - 1 : activeIndex;
  const activeStage = BUILD_STAGES[resolvedActive];
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent / 100);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B3C96]/82 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-[#38BDF8]/40 bg-[#0E3B82] p-6 text-[#F8FAFC] shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
        {/* Top Row: Circular Percentage Ring + Title */}
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="#1E293B"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="url(#adpilotRingGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300 ease-out"
              />
              <defs>
                <linearGradient id="adpilotRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1877F2" />
                  <stop offset="100%" stopColor="#22C55E" />
                </linearGradient>
              </defs>
            </svg>
            <div className="font-mono-num absolute inset-0 flex items-center justify-center text-lg font-extrabold text-white">
              {percent}%
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6EE7B7]">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              <span>
                {L(
                  `${BUILD_STAGES.filter((s) => percent >= s.targetPct).length}/${BUILD_STAGES.length} ধাপ সম্পন্ন`,
                  `${BUILD_STAGES.filter((s) => percent >= s.targetPct).length}/${BUILD_STAGES.length} स्टेप पूरे`,
                  `${BUILD_STAGES.filter((s) => percent >= s.targetPct).length}/${BUILD_STAGES.length} completed`
                )}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-lg font-bold text-white">
              {L(
                `প্রো প্ল্যান তৈরি হচ্ছে${companyName?.trim() ? ` — ${companyName}` : ''}`,
                `प्रो प्लान बन रहा है${companyName?.trim() ? ` — ${companyName}` : ''}`,
                `Building your plan${companyName?.trim() ? ` for ${companyName}` : ''}`
              )}
            </h2>
            {dailyBudgetLabel && (
              <p className="mt-0.5 text-xs text-[#94A3B8]">{dailyBudgetLabel}</p>
            )}
          </div>
        </div>

        {/* Linear Progress Bar */}
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#124899]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#1877F2] via-[#38BDF8] to-[#22C55E] transition-all duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Step-by-step live checkmark list */}
        <ul className="mt-4 space-y-2">
          {BUILD_STAGES.map((stage, idx) => {
            const isDone = percent >= stage.targetPct;
            const isCurrent = !isDone && idx === resolvedActive;
            return (
              <li
                key={stage.id}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-all ${
                  isDone
                    ? 'border-[#22C55E]/35 bg-[#16A34A]/15 text-[#ECFDF5]'
                    : isCurrent
                      ? 'border-[#3B82F6]/55 bg-[#1877F2]/20 text-white'
                      : 'border-[#334155]/50 bg-[#0B3C96] text-[#64748B]'
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#60A5FA]" />
                ) : (
                  <span className="h-4 w-4 shrink-0 rounded-full border border-[#475569]" />
                )}
                <span className={`flex-1 ${isDone ? 'font-medium' : isCurrent ? 'font-semibold' : ''}`}>
                  {L(stage.bn, stage.hi, stage.en)}
                </span>
                <span className="font-mono-num text-[10px] font-bold">
                  {isDone ? '✓' : `${stage.targetPct}%`}
                </span>
              </li>
            );
          })}
        </ul>

        {/* Live Status Strip */}
        <div className="mt-3 rounded-lg border border-[#334155] bg-[#0B3C96] px-3 py-2 font-mono text-[11px] text-[#93C5FD]">
          &gt; {activeStage.detail}
        </div>
      </div>
    </div>
  );
}
