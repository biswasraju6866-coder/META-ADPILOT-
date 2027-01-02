import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  Hourglass,
  Loader2,
  Lock,
  MousePointerClick,
  PauseCircle,
  RefreshCw,
  Rocket,
  Sparkles,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import type {
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
  SavedCampaignRecord,
} from '../types/campaign';
import type {
  DailyAiAnalysis,
  DailyCheckInRecord,
  PostPublishAction,
  PostPublishOverallStatus,
  PostPublishTrackerState,
  SimulationGuideStep,
} from '../types/postPublish';
import { tr } from '../data/presets';
import { speakGuideNow } from '../utils/voiceBus';
import { buildProCampaignStructure } from '../utils/proCampaignStructure';
import {
  buildDailyStageDefinitions,
  buildMetaAiPromptForDay,
  computeElapsedDays,
  getSuggestedStageDay,
} from '../utils/postPublishRequirements';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface PostPublishTrackerWorkspaceProps {
  activeRecord: SavedCampaignRecord | null;
  publishedRecords: SavedCampaignRecord[];
  guideLanguage: GuideLanguage;
  onSelectRecord: (recordId: string) => void;
  onMarkPublished: (recordId: string, publishedAtIso?: string) => void;
  onSaveCheckIn: (recordId: string, checkIn: DailyCheckInRecord) => void;
  onUpdatePublishedAt: (recordId: string, publishedAtIso: string) => void;
  onLaunchOptimizedCampaign: (
    parentRecord: SavedCampaignRecord,
    newPlan: CampaignPlan,
    changeSummary: string[]
  ) => void;
  onBackToCampaign: () => void;
}

function formatCountdown(hours: number, minutes: number): string {
  if (hours <= 0 && minutes <= 0) return '< 1m';
  if (hours <= 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

function useNowTick(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

async function copyPlainText(text: string): Promise<void> {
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
}

function MetaAnalyseAiGuideCard({
  guideLanguage,
  selectedDay,
}: {
  guideLanguage: GuideLanguage;
  selectedDay: number;
}) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [activeSpot, setActiveSpot] = useState<number>(0);
  const [expanded, setExpanded] = useState<boolean>(true);

  const spots = [
    {
      num: 1,
      left: '3.4%',
      top: '35.1%',
      shortBn: 'ক্যাম্পেইন টিক দিন',
      shortHi: 'कैंपेन चुनें',
      shortEn: 'Select campaign',
      titleBn: '১. প্রথমে বাম পাশের চেকবক্সে টিক দিন',
      titleHi: '1. पहले बाईं तरफ़ चेकबॉक्स पर टिक करें',
      titleEn: '1. Check your campaign row checkbox (1 selected)',
      descBn:
        'Ads Manager-এর Campaigns ট্যাবে আপনার ক্যাম্পেইনের নামের বাম পাশে চেকবক্সে টিক দিন। টিক না দিলে "Analyse" AI বাটনটি সক্রিয় হবে না!',
      descHi: 'कैंपेन के नाम के बाईं ओर टिक करें ताकि "Analyse" बटन चालू हो सके।',
      descEn: 'Select your campaign row first so the toolbar "Analyse" AI button activates.',
    },
    {
      num: 2,
      left: '22.1%',
      top: '28.5%',
      shortBn: 'Analyse AI ক্লিক করুন',
      shortHi: 'Analyse AI दबाएं',
      shortEn: 'Click Analyse AI',
      titleBn: '২. উপরের বেগুনি স্পার্কেল "Analyse" AI বাটনে ক্লিক করুন',
      titleHi: '2. ऊपर "Analyse" (AI स्पार्कल) बटन पर क्लिक करें',
      titleEn: '2. Click the "Analyse" AI button in the toolbar',
      descBn:
        'Trash আইকন ও "A/B test"-এর মাঝখানে এই "Analyse" AI বাটনটি আছে। এতে ক্লিক করলেই Meta AI প্যানেল খুলবে — এখানেই নিচের "Copy Report Request" পেস্ট করে Send করবেন! (বিকল্প: নিচের বাম কোণায় বেগুনি Meta AI আইকন।)',
      descHi:
        'Trash आइकन और A/B test के बीच "Analyse" बटन है। इसमें क्लिक करके अपना कॉपी किया प्रॉम्प्ट पेस्ट करें।',
      descEn:
        'Located between the Trash icon and A/B test. Click it, paste the Day prompt below, and press Send. Copy its entire reply back into Step 2!',
    },
    {
      num: 3,
      left: '27.6%',
      top: '34.8%',
      shortBn: 'Delivery / Payment চেক',
      shortHi: 'Delivery / Payment जांचें',
      shortEn: 'Check Delivery',
      titleBn: '৩. Delivery কলামে "Payment error" আছে কি না দেখুন',
      titleHi: '3. Delivery कॉलम में "Payment error" देखें',
      titleEn: '3. Check Delivery column for "Payment error"',
      descBn:
        'যদি এখানে "Payment error" দেখায়, তবে অ্যাড চলবে না — আগে বাম মেনু → "Billing & payments"-এ গিয়ে Add funds করুন, তারপর রিপোর্ট চেক করুন।',
      descHi: 'अगर "Payment error" दिखे तो पहले Billing & payments में फंड जोड़ें।',
      descEn: 'If Delivery shows "Payment error", add funds in Billing & payments before pulling reports.',
    },
    {
      num: 4,
      left: '1.3%',
      top: '85.3%',
      shortBn: 'বিকল্প Meta AI',
      shortHi: 'वैकल्पिक Meta AI',
      shortEn: 'Alt: Meta AI icon',
      titleBn: '৪. বিকল্প: নিচের বাম কোণার বেগুনি Meta AI আইকন',
      titleHi: '4. विकल्प: नीचे बाएँ कोने में Meta AI आइकन',
      titleEn: '4. Backup: purple Meta AI business assistant icon',
      descBn:
        'কখনও "Analyse" বাটন না পেলে নিচের বাম কোণায় এই বেগুনি স্পার্কেল আইকনে ক্লিক করেও একইভাবে Day রিপোর্ট প্রম্পট পেস্ট করতে পারবেন। উত্তর এলে পুরোটা কপি করে নিচের Step 2 বক্সে পেস্ট করুন।',
      descHi: 'Analyse न दिखे तो नीचे इस आइकन पर क्लिक कर प्रॉम्प्ट पेस्ट करें।',
      descEn: 'If "Analyse" is hidden on smaller screens, click this purple Meta AI icon instead.',
    },
  ];

  const current = spots[activeSpot] || spots[1];

  return (
    <div className="overflow-hidden rounded-xl border border-[#38BDF8]/40 bg-gradient-to-br from-[#0E3B82]/90 via-[#124899]/88 to-[#0B3270]/92 p-4 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="meta-blink-pointer inline-flex items-center gap-1 rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-extrabold text-[#0F172A]">
            <Sparkles className="h-3 w-3" />
            <span>{L('গুরুত্বপূর্ণ গাইড', 'ज़रुरी गाइड', 'Must-See Guide')}</span>
          </span>
          <h3 className="text-xs font-extrabold text-white sm:text-sm">
            {L(
              `দিন ${selectedDay}-এর ডেটা নিতে Meta Ads Manager-এ কোন AI বাটনে ("Analyse") ক্লিক করবেন?`,
              `दिन ${selectedDay} के डेटा के लिए Meta में कौन-सा AI बटन ("Analyse") दबाएं?`,
              `Where to click the "Analyse" AI button in Meta Ads Manager (Day ${selectedDay})`
            )}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-bold text-[#E0F2FE] hover:bg-white/20"
        >
          {expanded ? L('ছবি লুকান', 'छुपाएं', 'Hide screenshot') : L('ছবি দেখুন', 'देखें', 'Show screenshot')}
        </button>
      </div>

      {/* Step selector pills */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {spots.map((sp, idx) => (
          <button
            key={sp.num}
            type="button"
            onClick={() => {
              setActiveSpot(idx);
              setExpanded(true);
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-all ${
              activeSpot === idx
                ? 'meta-blink-target border-[#38BDF8] bg-white text-[#0E3B82] shadow-sm'
                : 'border-white/20 bg-white/10 text-[#E0F2FE] hover:bg-white/20'
            }`}
          >
            <span className="font-mono-num">{sp.num}.</span>
            <span>{L(sp.shortBn, sp.shortHi, sp.shortEn)}</span>
          </button>
        ))}
      </div>

      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Real Meta Screenshot with Blinking Numbered Hotspots */}
          <div className="relative overflow-hidden rounded-lg border border-white/25 bg-[#0E3B82] lg:col-span-8">
            <img
              src="/assets/aistudio/image_47726b01.png"
              alt="Meta Ads Manager Campaigns toolbar showing the Analyse AI button"
              className="block h-auto w-full select-none object-cover"
            />
            {spots.map((sp, idx) => {
              const isAct = activeSpot === idx;
              return (
                <button
                  key={sp.num}
                  type="button"
                  onClick={() => setActiveSpot(idx)}
                  style={{ left: sp.left, top: sp.top }}
                  title={sp.titleEn}
                  className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[11px] font-extrabold text-white shadow-lg transition-transform ${
                    isAct
                      ? 'meta-blink-target z-20 scale-125 bg-[#F59E0B] text-[#0F172A]'
                      : 'z-10 bg-[#0B5BFF]/90 hover:scale-110'
                  }`}
                >
                  {sp.num}
                </button>
              );
            })}
          </div>

          {/* Active Step Instruction Box */}
          <div className="flex flex-col justify-between rounded-lg border border-white/20 bg-[#0B3270]/85 p-3 lg:col-span-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1 rounded bg-[#F59E0B]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#FDE047]">
                <MousePointerClick className="h-3 w-3" />
                <span>
                  {L(`ধাপ ${current.num} / 4`, `कदम ${current.num} / 4`, `Step ${current.num} / 4`)}
                </span>
              </div>
              <div className="text-xs font-extrabold text-white">
                {L(current.titleBn, current.titleHi, current.titleEn)}
              </div>
              <p className="text-[11px] leading-relaxed text-[#DBEAFE]">
                {L(current.descBn, current.descHi, current.descEn)}
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/15 pt-2.5">
              <button
                type="button"
                disabled={activeSpot === 0}
                onClick={() => setActiveSpot((i) => Math.max(0, i - 1))}
                className="rounded border border-white/25 bg-white/10 px-2.5 py-1 text-[10.5px] font-bold text-white disabled:opacity-40"
              >
                ← {L('আগেরটি', 'पिछला', 'Back')}
              </button>
              <button
                type="button"
                onClick={() => setActiveSpot((i) => (i + 1) % spots.length)}
                className="canva-wave-btn rounded px-3 py-1 text-[10.5px] font-bold text-white"
              >
                {activeSpot < spots.length - 1
                  ? L('পরের ক্লিক →', 'अगला →', 'Next →')
                  : L('আবার দেখুন ↺', 'फिर देखें ↺', 'Replay ↺')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick 1-line summary */}
      <div className="mt-2.5 rounded-lg border border-[#34D399]/35 bg-[#10B981]/15 px-3 py-1.5 text-[11px] font-semibold text-[#A7F3D0]">
        {L(
          'সংক্ষেপে: নিচের "রিপোর্ট লিস্ট কপি করুন" চাপুন → Meta-তে ক্যাম্পেইন টিক দিয়ে "Analyse" AI বাটনে পেস্ট করুন → Meta AI-এর পুরো উত্তর কপি করে নিচের Step 2 বক্সে পেস্ট করুন!',
          'संक्षेप में: नीचे प्रॉम्प्ट कॉपी करें → Meta में "Analyse" बटन में पेस्ट करें → जवाब कॉपी कर Step 2 में पेस्ट करें!',
          'Quick flow: Copy report request below → Select campaign & paste in Meta "Analyse" AI → Copy AI’s reply into Step 2 below!'
        )}
      </div>
    </div>
  );
}

function MetaPostAnalysisSimulationGuide({
  steps,
  guideLanguage,
  dayNumber,
}: {
  steps: SimulationGuideStep[];
  guideLanguage: GuideLanguage;
  dayNumber: number;
}) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [activeIdx, setActiveIdx] = useState(0);
  const [doneIndices, setDoneIndices] = useState<number[]>([]);
  const [copiedVal, setCopiedVal] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
    setDoneIndices([]);
  }, [dayNumber, steps.length]);

  if (!steps || steps.length === 0) return null;
  const current = steps[activeIdx] || steps[0];
  const metaTabs: SimulationGuideStep['metaTab'][] = [
    'Campaigns',
    'Ad sets',
    'Ads',
    'Audiences',
    'Ads Reporting',
    'Billing',
  ];

  const actionButtonLabel = (type: SimulationGuideStep['actionType']) => {
    switch (type) {
      case 'PAUSE_TOGGLE':
        return L('Toggle OFF করুন', 'Toggle OFF करें', 'Toggle OFF');
      case 'EDIT_BUDGET':
        return L('Budget এডিট করুন', 'Budget बदलें', 'Edit Budget');
      case 'DUPLICATE':
        return L('Duplicate করুন', 'Duplicate करें', 'Duplicate');
      case 'EDIT_AUDIENCE':
        return L('Audience এডিট করুন', 'Audience बदलें', 'Edit Audience');
      case 'EDIT_CREATIVE':
        return L('Creative / Ad বদলান', 'Creative बदलें', 'Swap Creative');
      case 'CREATE_NEW':
        return L('+ Create নতুন', '+ Create नया', '+ Create');
      case 'PUBLISH':
        return L('Publish করুন', 'Publish करें', 'Publish');
      case 'WAIT':
        return L('এখন অপেক্ষা করুন', 'अभी इंतज़ार करें', 'Hold · Wait');
      default:
        return L('চেক / ভেরিফাই করুন', 'जाँचें', 'Inspect');
    }
  };

  const markDoneAndNext = () => {
    setDoneIndices((prev) => (prev.includes(activeIdx) ? prev : [...prev, activeIdx]));
    if (activeIdx + 1 < steps.length) {
      setActiveIdx(activeIdx + 1);
    }
  };

  const allDone = doneIndices.length >= steps.length;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#38BDF8]/45 bg-[#F2F4F7] text-[#1C1E21] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
      {/* Light-mode Chrome / Meta URL bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDFE2] bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-3 py-1 text-[11px] font-medium text-[#334155]">
            <Lock className="h-3 w-3 text-[#0A7A3A]" />
            <span className="truncate">https://adsmanager.facebook.com/</span>
          </div>
          <span className="hidden rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10px] font-bold text-white sm:inline-flex">
            {L(`দিন ${dayNumber} লাইভ সিমুলেশন গাইড`, `दिन ${dayNumber} सिम्युलेशन गाइड`, `Day ${dayNumber} Simulation Guide`)}
          </span>
        </div>

        <a
          href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
          target="_blank"
          rel="noopener noreferrer"
          className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap"
        >
          <span>{L('আসল Meta খুলুন', 'असली Meta खोलें', 'Open Real Meta')}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Interactive Step Progress Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#DDDFE2] bg-[#F8FAFC] px-4 py-2">
        {steps.map((st, idx) => {
          const isCurrent = idx === activeIdx;
          const isDone = doneIndices.includes(idx);
          return (
            <button
              key={st.stepNumber + '-' + idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all whitespace-nowrap ${
                isCurrent
                  ? 'canva-wave-btn text-white'
                  : isDone
                    ? 'border border-[#10B981]/45 bg-[#ECFDF5] text-[#047857]'
                    : 'border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {isDone ? <Check className="h-3 w-3" /> : <span>{idx + 1}.</span>}
              <span>{st.metaTab}</span>
            </button>
          );
        })}
      </div>

      {/* Simulated Meta Ads Manager Tabs */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-t-xl border border-[#DDDFE2] bg-white px-3 py-2">
          {metaTabs.map((tab) => {
            const isTargetTab = tab === current.metaTab;
            return (
              <div
                key={tab}
                className={`relative rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition-all ${
                  isTargetTab
                    ? 'meta-blink-target bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] text-white'
                    : 'bg-[#F1F5F9] text-[#64748B]'
                }`}
              >
                {tab}
              </div>
            );
          })}
        </div>

        {/* Simulated Target Row + Exact Guided Instruction */}
        <div className="space-y-4 rounded-b-xl border-x border-b border-[#DDDFE2] bg-white p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#BAE6FD] bg-gradient-to-r from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold uppercase tracking-wide text-[#0E7490]">
                {L(`ধাপ ${activeIdx + 1} / ${steps.length}`, `स्टेप ${activeIdx + 1} / ${steps.length}`, `Step ${activeIdx + 1} of ${steps.length}`)} · {current.metaTab}
              </div>
              <h4 className="mt-0.5 text-sm font-extrabold text-[#0F172A] sm:text-base">
                {current.title}
              </h4>
              <p className="mt-1 truncate text-[11.5px] font-semibold text-[#334155]">
                Target: <span className="font-mono-num text-[#0369A1]">{current.targetName}</span>
              </p>
            </div>

            <div className="relative shrink-0">
              <span className="meta-blink-target inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-4 py-2 text-xs font-bold text-white whitespace-nowrap">
                <MousePointerClick className="h-3.5 w-3.5" />
                <span>{actionButtonLabel(current.actionType)}</span>
              </span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#1E293B] sm:text-sm">{current.instruction}</p>

          {current.exactValueToApply && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[#64748B]">
                  {L('যে মান / লেখা বসাবেন', 'जो वैल्यू डालनी है', 'Exact Value to Apply')}
                </div>
                <div className="font-mono-num mt-0.5 text-xs font-bold text-[#0F172A] break-all">
                  {current.exactValueToApply}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await copyPlainText(current.exactValueToApply || '');
                  setCopiedVal(true);
                  window.setTimeout(() => setCopiedVal(false), 1600);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#0EA5E9]/50 bg-white px-3 py-1 text-[11px] font-bold text-[#0E7490] hover:bg-[#ECFEFF]"
              >
                {copiedVal ? <Check className="h-3 w-3 text-[#059669]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedVal ? L('কপি হয়েছে', 'कॉपी हुआ', 'Copied') : L('কপি', 'कॉपी', 'Copy')}</span>
              </button>
            </div>
          )}

          {current.tip && (
            <div className="rounded-lg border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2 text-[11.5px] font-medium text-[#92400E]">
              <strong>Tip:</strong> {current.tip}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{L('আগের ধাপ', 'पिछला', 'Back')}</span>
            </button>

            <span className="text-[11px] font-semibold text-[#64748B]">
              {doneIndices.length}/{steps.length} {L('সম্পন্ন', 'पूरा', 'done')}
            </span>

            <button
              type="button"
              onClick={markDoneAndNext}
              className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-bold"
            >
              {activeIdx + 1 < steps.length ? (
                <>
                  <span>{L('করেছি → পরের ধাপ', 'हो गया → अगला स्टेप', 'Done → Next Step')}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {allDone
                      ? L('সব ধাপ সম্পন্ন!', 'सभी स्टेप पूरे!', 'All Steps Complete!')
                      : L('এই ধাপ সম্পন্ন করুন', 'पूरा चिह्नিত करें', 'Mark Complete')}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PostPublishBottomBar({
  record,
  guideLanguage,
  onStartTracking,
  onOpenTracker,
  hasVoiceGuide,
}: {
  record: SavedCampaignRecord | null;
  guideLanguage: GuideLanguage;
  onStartTracking: () => void;
  onOpenTracker: () => void;
  hasVoiceGuide?: boolean;
}) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const now = useNowTick();

  if (!record) return null;

  const tracker = record.postPublishTracker;
  const publishedAt = tracker?.publishedAt || record.publishedAt;
  const leftPad = hasVoiceGuide ? 'md:pl-[330px]' : '';

  if (!publishedAt) {
    return (
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#38BDF8]/25 bg-[#0E3B82]/96 px-3 py-2 backdrop-blur-xl sm:px-5 ${leftPad}`}
      >
        <div className="flex min-w-0 items-center gap-2 text-xs text-[#CBD5E1]">
          <CalendarClock className="h-4 w-4 shrink-0 text-[#38BDF8]" />
          <span className="truncate">
            {L(
              'ক্যাম্পেইন পাবলিশ করেছেন? প্রতিদিন ট্র্যাক ও AI এনালাইসিস চালু করুন।',
              'कैंपेन पब्लिश कर दिया? डेली ट्रैकर और AI विश्लेषण शुरू करें।',
              'Published this campaign? Start daily AI check-ins & optimization tracking.'
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={onStartTracking}
          className="canva-wave-btn inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap"
        >
          <Rocket className="h-3.5 w-3.5" />
          <span>
            {L(
              'পাবলিশ হয়েছে → দিন ১ ট্র্যাকার চালু',
              'पब्लिश हो गया → दिन 1 ट्रैकर शुरू',
              'Published → Start Day 1 Tracker'
            )}
          </span>
        </button>
      </div>
    );
  }

  const elapsed = computeElapsedDays(publishedAt, now);
  const suggestedDay = getSuggestedStageDay(elapsed.currentDayNumber);
  const doneDays = new Set((tracker?.checkIns || []).map((c) => c.dayNumber));
  const todayAnalyzed = doneDays.has(suggestedDay);

  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#38BDF8]/30 bg-[#0E3B82]/96 px-3 py-2 backdrop-blur-xl sm:px-5 ${leftPad}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#7DD3FC]">
          <Clock className="h-3 w-3" />
          <span>
            {L(
              `দিন ${elapsed.currentDayNumber} আজ`,
              `दिन ${elapsed.currentDayNumber} आज`,
              `Day ${elapsed.currentDayNumber} Today`
            )}
          </span>
        </span>
        <span className="hidden truncate text-xs text-[#CBD5E1] sm:inline">
          {todayAnalyzed
            ? L(
                `আজকের এনালাইসিস সম্পন্ন · পরের চেক-ইন ${formatCountdown(elapsed.hoursUntilNextDay, elapsed.minutesUntilNextDay)} পর`,
                `आज का विश्लेषण पूरा · अगला चेक-इन ${formatCountdown(elapsed.hoursUntilNextDay, elapsed.minutesUntilNextDay)} में`,
                `Day ${suggestedDay} analyzed · Waiting for Day ${elapsed.currentDayNumber + 1} in ${formatCountdown(elapsed.hoursUntilNextDay, elapsed.minutesUntilNextDay)}`
              )
            : L(
                `দিন ${suggestedDay}-এর রিপোর্ট প্রম্পট কপি করুন → Meta AI রিপোর্ট পেস্ট করুন`,
                `दिन ${suggestedDay} प्रॉम्प्ट कॉपी करें → Meta AI रिपोर्ट पेस्ट करें`,
                `Copy Day ${suggestedDay} prompt for Meta AI → paste report back`
              )}
        </span>
      </div>

      <button
        type="button"
        onClick={onOpenTracker}
        className="canva-wave-btn inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>
          {todayAnalyzed
            ? L(
                `দিন ${elapsed.currentDayNumber} গাইড দেখুন`,
                `दिन ${elapsed.currentDayNumber} गाइड देखें`,
                `View Day ${suggestedDay} Guide`
              )
            : L(
                `দিন ${suggestedDay} রিপোর্ট দিন →`,
                `दिन ${suggestedDay} रिपोर्ट दें →`,
                `Open Day ${suggestedDay} Tracker →`
              )}
        </span>
      </button>
    </div>
  );
}

export function PostPublishTrackerWorkspace({
  activeRecord,
  publishedRecords,
  guideLanguage,
  onSelectRecord,
  onMarkPublished,
  onSaveCheckIn,
  onUpdatePublishedAt,
  onLaunchOptimizedCampaign,
  onBackToCampaign,
}: PostPublishTrackerWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const now = useNowTick();

  const record = activeRecord || publishedRecords[0] || null;
  const business: BusinessProfile | null = record?.business || null;
  const plan: CampaignPlan | null = record?.plan || null;

  const tracker: PostPublishTrackerState | undefined = record?.postPublishTracker;
  const publishedAt = tracker?.publishedAt || record?.publishedAt;

  const elapsed = useMemo(
    () => (publishedAt ? computeElapsedDays(publishedAt, now) : null),
    [publishedAt, now]
  );

  const stageDefs = useMemo(
    () => (business ? buildDailyStageDefinitions(business, plan, guideLanguage) : []),
    [business, plan, guideLanguage]
  );

  const structure = useMemo(
    () => (business && plan ? buildProCampaignStructure(business, plan, guideLanguage) : null),
    [business, plan, guideLanguage]
  );

  const [selectedDay, setSelectedDay] = useState<number>(() =>
    elapsed ? getSuggestedStageDay(elapsed.currentDayNumber) : 1
  );

  useEffect(() => {
    if (elapsed) {
      setSelectedDay(getSuggestedStageDay(elapsed.currentDayNumber));
    } else {
      setSelectedDay(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record?.id]);

  const activeStage = useMemo(
    () => stageDefs.find((s) => s.dayNumber === selectedDay) || stageDefs[0],
    [stageDefs, selectedDay]
  );

  useEffect(() => {
    if (!activeStage) return;
    const t = window.setTimeout(() => {
      speakGuideNow(
        L(
          `দিন ${activeStage.dayNumber} ট্র্যাকার খোলা আছে। প্রথমে কপি বাটনে ক্লিক করে Meta AI প্রম্পট নিন, তারপর রিপোর্ট পেস্ট করে Analyze ক্লিক করুন।`,
          `दिन ${activeStage.dayNumber} ट्रैकर खुला है। पहले कॉपी बटन से Meta AI प्रॉम्प्ट लें, फिर रिपोर्ट पेस्ट करके Analyze दबाएं।`,
          `Day ${activeStage.dayNumber} tracker is open. Copy the Meta AI prompt, paste your report below, and click Analyze.`
        ),
        { key: `tracker_day:${record?.id ?? 'none'}:${activeStage.dayNumber}` }
      );
    }, 260);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStage?.dayNumber, record?.id, guideLanguage]);

  const existingCheckIn = useMemo(
    () => tracker?.checkIns.find((c) => c.dayNumber === selectedDay) || null,
    [tracker, selectedDay]
  );

  const campaignNames = useMemo(
    () => (structure ? structure.campaigns.map((c) => c.campaignName) : []),
    [structure]
  );

  const metaAiPrompt = useMemo(() => {
    if (!business || !activeStage) return '';
    return buildMetaAiPromptForDay({
      business,
      plan,
      stage: activeStage,
      campaignNames,
      lang: guideLanguage,
    });
  }, [business, plan, activeStage, campaignNames, guideLanguage]);

  const [pastedReport, setPastedReport] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [draftSavedToast, setDraftSavedToast] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [editingDate, setEditingDate] = useState(false);
  const [dateInput, setDateInput] = useState('');

  // Optimized v2 setup generation state
  const [extraNotes, setExtraNotes] = useState('');
  const [isBuildingV2, setIsBuildingV2] = useState(false);
  const [v2Error, setV2Error] = useState<string | null>(null);
  const [generatedV2, setGeneratedV2] = useState<{
    plan: CampaignPlan;
    changeSummary: string[];
  } | null>(null);

  useEffect(() => {
    setPastedReport(existingCheckIn?.pastedNotes || '');
    setAnalyzeError(null);
    setPromptCopied(false);
    setDraftSavedToast(false);
  }, [record?.id, selectedDay]);

  // Auto-save pasted report draft for this exact day so Day 1, Day 2, Day 3, Day 4 are never lost
  useEffect(() => {
    if (!record?.id) return;
    const trimmed = pastedReport;
    const existingText = existingCheckIn?.pastedNotes || '';
    if (trimmed === existingText) return;
    if (!trimmed.trim() && !existingText) return;
    const timer = window.setTimeout(() => {
      onSaveCheckIn(record.id, {
        dayNumber: selectedDay,
        submittedAt: existingCheckIn?.submittedAt || new Date().toISOString(),
        campaignEntries: existingCheckIn?.campaignEntries || [],
        pastedNotes: trimmed,
        analysis: existingCheckIn?.analysis,
      });
    }, 600);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pastedReport, record?.id, selectedDay]);

  const savedHistoryList = useMemo(
    () =>
      [...(tracker?.checkIns || [])]
        .filter((c) => (c.pastedNotes || '').trim().length > 0 || Boolean(c.analysis))
        .sort((a, b) => a.dayNumber - b.dayNumber),
    [tracker?.checkIns]
  );

  useEffect(() => {
    setGeneratedV2(null);
    setV2Error(null);
  }, [record?.id]);

  if (!record || !business || !plan || !structure) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-[#38BDF8]/25 bg-[#124899]/85 p-6 text-center">
          <CalendarClock className="mx-auto h-10 w-10 text-[#38BDF8]" />
          <h2 className="mt-3 text-lg font-bold text-white">
            {L(
              'এখনো কোনো ক্যাম্পেইন তৈরি হয়নি',
              'अभी कोई कैंपेन तैयार नहीं है',
              'No Campaign Ready to Track Yet'
            )}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
            {L(
              'প্রথমে একটি ক্যাম্পেইন তৈরি ও পাবলিশ করুন। তারপর প্রতিদিন এখানে কপি-প্রম্পট পাবেন ও Meta AI রিপোর্ট পেস্ট করে সিমুলেশন গাইড পাবেন।',
              'पहले एक कैंपेन बनाएं और पब्लिश करें। फिर रोज़ यहाँ प्रॉम्प्ट कॉपी करके Meta AI रिपोर्ट पेस्ट कर सकेंगे।',
              'Create and publish a campaign first. Then each day you will copy a single report prompt for Meta AI, paste the report back, and get a guided simulation walkthrough.'
            )}
          </p>
          <button
            type="button"
            onClick={onBackToCampaign}
            className="canva-wave-btn mt-4 inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold"
          >
            <span>{L('ক্যাম্পেইনে ফিরুন', 'कैंपेन पर जाएँ', 'Go to Campaigns')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const handleCopyPrompt = async () => {
    await copyPlainText(metaAiPrompt);
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 2400);
  };

  const handleAnalyzeReport = async () => {
    if (!pastedReport.trim()) {
      setAnalyzeError(
        L(
          'প্রথমে Meta AI বা Ads Manager থেকে পাওয়া রিপোর্টটি নিচের বক্সে পেস্ট করুন।',
          'पहले Meta AI या Ads Manager से मिली रिपोर्ट नीचे बॉक्स में पेस्ट करें।',
          'Please paste the report you copied from Meta AI or Meta Ads Manager into the box below.'
        )
      );
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const res = await fetch('/api/post-publish/analyze-day', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: { ...business, guideLanguage },
          plan,
          dayNumber: selectedDay,
          dayStageTitle: activeStage?.title || `Day ${selectedDay}`,
          campaignNames,
          pastedNotes: pastedReport.trim(),
          previousCheckIns: tracker?.checkIns || [],
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{ analysis?: DailyAiAnalysis; error?: string }>(
        res,
        L(
          'AI এনালাইসিস করা যায়নি। আবার চেষ্টা করুন।',
          'AI विश्लेषण नहीं हो पाया। दोबारा प्रयास करें।',
          'Could not analyze the pasted report. Please try again.'
        )
      );
      if (!parsed.ok || !parsed.data?.analysis) {
        throw new Error(parsed.error || 'Could not analyze the pasted report.');
      }

      onSaveCheckIn(record.id, {
        dayNumber: selectedDay,
        submittedAt: new Date().toISOString(),
        campaignEntries: [],
        pastedNotes: pastedReport.trim(),
        analysis: parsed.data.analysis,
      });
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateV2 = async () => {
    setIsBuildingV2(true);
    setV2Error(null);
    try {
      const latestCheckIn =
        existingCheckIn?.analysis
          ? existingCheckIn
          : [...(tracker?.checkIns || [])]
              .sort((a, b) => b.dayNumber - a.dayNumber)
              .find((c) => Boolean(c.analysis));

      const res = await fetch('/api/post-publish/generate-optimized-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: { ...business, guideLanguage },
          currentPlan: plan,
          checkIns: tracker?.checkIns || [],
          latestAnalysis: latestCheckIn?.analysis,
          userExtraNotes: extraNotes.trim(),
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        plan?: CampaignPlan;
        changeSummary?: string[];
        error?: string;
      }>(
        res,
        L(
          'নতুন অপ্টিমাইজড সেটআপ তৈরি করা যায়নি। আবার চেষ্টা করুন।',
          'नया ऑप्टिमाइज़्ड सेटअप नहीं बन पाया। दोबारा प्रयास करें।',
          'Could not generate the new optimized campaign setup.'
        )
      );
      if (!parsed.ok || !parsed.data?.plan) {
        throw new Error(parsed.error || 'Could not generate optimized setup.');
      }
      setGeneratedV2({
        plan: parsed.data.plan,
        changeSummary: parsed.data.changeSummary || [],
      });
    } catch (err) {
      setV2Error(err instanceof Error ? err.message : 'Setup generation failed.');
    } finally {
      setIsBuildingV2(false);
    }
  };

  const renderStatusBadge = (status: PostPublishOverallStatus) => {
    switch (status) {
      case 'WAIT_LEARNING':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-3 py-1 text-xs font-bold text-[#7DD3FC]">
            <Hourglass className="h-3.5 w-3.5" />
            <span>{L('অপেক্ষা করুন (Learning Phase)', 'इंतज़ार करें (Learning Phase)', 'Wait · Learning Phase')}</span>
          </span>
        );
      case 'SCALE_WINNER':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/45 bg-[#10B981]/18 px-3 py-1 text-xs font-bold text-[#6EE7B7]">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{L('উইনার — স্কেল করুন', 'विनर — स्केल करें', 'Winner · Scale Safely')}</span>
          </span>
        );
      case 'PAUSE_AND_FIX':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F87171]/45 bg-[#EF4444]/16 px-3 py-1 text-xs font-bold text-[#FCA5A5]">
            <PauseCircle className="h-3.5 w-3.5" />
            <span>{L('থেমে ঠিক করুন', 'रोकें और सुधारें', 'Pause & Fix Issues')}</span>
          </span>
        );
      case 'READY_TO_RELAUNCH':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/55 bg-[#38BDF8]/18 px-3 py-1 text-xs font-bold text-[#7DD3FC]">
            <Rocket className="h-3.5 w-3.5" />
            <span>{L('নতুন সেটআপের জন্য প্রস্তুত', 'नए सेटअप के लिए तैयार', 'Ready for v2 Setup')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FBBF24]/45 bg-[#F59E0B]/16 px-3 py-1 text-xs font-bold text-[#FDE68A]">
            <Wrench className="h-3.5 w-3.5" />
            <span>{L('অপ্টিমাইজ করুন', 'ऑप्टिमाइज़ करें', 'Optimize Now')}</span>
          </span>
        );
    }
  };

  const renderActionStyle = (action: PostPublishAction) => {
    switch (action) {
      case 'SCALE':
        return 'border-[#34D399]/40 bg-[#10B981]/15 text-[#6EE7B7]';
      case 'PAUSE':
        return 'border-[#F87171]/40 bg-[#EF4444]/15 text-[#FCA5A5]';
      case 'DUPLICATE_RELAUNCH':
        return 'border-[#38BDF8]/50 bg-[#38BDF8]/18 text-[#7DD3FC]';
      case 'OPTIMIZE':
        return 'border-[#FBBF24]/45 bg-[#F59E0B]/15 text-[#FDE68A]';
      case 'KEEP':
        return 'border-[#38BDF8]/40 bg-[#2563EB]/18 text-[#93C5FD]';
      default:
        return 'border-white/20 bg-white/[0.06] text-[#CBD5E1]';
    }
  };

  const doneDays = new Set((tracker?.checkIns || []).map((c) => c.dayNumber));
  const analysis = existingCheckIn?.analysis;

  // Not yet marked published view
  if (!publishedAt) {
    return (
      <div className="left-scrollbar h-full overflow-y-auto p-4 pb-24 sm:p-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[#38BDF8]/30 bg-[#124899]/85 p-6 text-center backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/14 px-3 py-1 text-xs font-bold text-[#7DD3FC]">
            <CalendarClock className="h-3.5 w-3.5" />
            <span>{L('পোস্ট-পাবলিশ ডেইলি ট্র্যাকার', 'पोस्ट-पब्लिश डेली ट्रैकर', 'Post-Publish Daily AI Tracker')}</span>
          </span>
          <h2 className="mt-3 text-xl font-bold text-white sm:text-2xl">
            {business.companyName} — {plan.campaignStep.campaignName}
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
            {L(
              'ক্যাম্পেইন Publish করার পর নিচের বাটনে ক্লিক করুন। প্রতিদিন একটি রেডিমেড রিপোর্ট প্রম্পট পাবেন — সেটি কপি করে Meta AI-কে দিন, তার দেওয়া রিপোর্ট এখানে পেস্ট করলেই আমি এনালাইসিস ও স্টেপ-বাই-স্টেপ সিমুলেশন গাইড করে দেব!',
              'कैंपेन पब्लिश करने के बाद नीचे क्लिक करें। रोज़ एक कॉपी-रेडी रिपोर्ट प्रॉम्प्ट मिलेगा — Meta AI से रिपोर्ट लेकर यहाँ पेस्ट करें और सिम्युलेशन गाइड पाएं!',
              'After publishing on Meta Ads Manager, start the tracker below. Every day you get one copy-ready report prompt for Meta AI — paste the report back here to get a full analysis and step-by-step simulation guide!'
            )}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5 text-left sm:grid-cols-4">
            {stageDefs.slice(0, 4).map((st) => (
              <div
                key={st.id}
                className="rounded-xl border border-white/[0.08] bg-[#0E3B82]/85 p-3"
              >
                <div className="text-[11px] font-bold text-[#7DD3FC]">{st.shortLabel}</div>
                <div className="mt-1 line-clamp-2 text-[11px] text-[#E2E8F0]">
                  {st.title.split('—')[1]?.trim() || st.title}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onMarkPublished(record.id, new Date().toISOString())}
              className="canva-wave-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold sm:text-sm"
            >
              <Rocket className="h-4 w-4" />
              <span>
                {L(
                  'আমি Publish করেছি — দিন ১ শুরু করুন',
                  'मैंने Publish कर दिया — दिन 1 शुरू करें',
                  'I Published This — Start Day 1 Tracker'
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={onBackToCampaign}
              className="rounded-full border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white"
            >
              {L('ক্যাম্পেইন সেটআপে ফিরুন', 'कैंपेन सेटअप पर लौटें', 'Back to Campaign Setup')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="left-scrollbar h-full overflow-y-auto p-4 pb-28 sm:p-6">
      <div className="mx-auto max-w-[1060px] space-y-5">
        {/* Top Live Waiting & Campaign Switcher Header */}
        <div className="rounded-2xl border border-[#38BDF8]/30 bg-[#124899]/85 p-5 backdrop-blur-md">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="canva-wave-pill inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-bold">
                  <Clock className="h-3 w-3" />
                  <span>
                    {L(
                      `আজ দিন ${elapsed?.currentDayNumber ?? 1}`,
                      `आज दिन ${elapsed?.currentDayNumber ?? 1}`,
                      `Day ${elapsed?.currentDayNumber ?? 1} Today`
                    )}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-[#CBD5E1]">
                  <Hourglass className="h-3 w-3 text-[#34D399]" />
                  <span>
                    {L(
                      `পরের দিন আসতে বাকি: ${formatCountdown(elapsed?.hoursUntilNextDay ?? 0, elapsed?.minutesUntilNextDay ?? 0)}`,
                      `अगले दिन में बाकी: ${formatCountdown(elapsed?.hoursUntilNextDay ?? 0, elapsed?.minutesUntilNextDay ?? 0)}`,
                      `Next day in ${formatCountdown(elapsed?.hoursUntilNextDay ?? 0, elapsed?.minutesUntilNextDay ?? 0)}`
                    )}
                  </span>
                </span>
                {publishedRecords.length > 1 && (
                  <select
                    value={record.id}
                    onChange={(e) => onSelectRecord(e.target.value)}
                    aria-label="Select tracked campaign"
                    className="rounded-full border border-[#38BDF8]/35 bg-[#0E3B82]/82 px-3 py-0.5 text-[11px] font-semibold text-white focus:border-[#38BDF8] focus:outline-none"
                  >
                    {publishedRecords.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.business.companyName} — {rec.plan.campaignStep.campaignName.slice(0, 28)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <h1 className="text-lg font-bold text-white sm:text-xl">
                {business.companyName} · {plan.objectiveStep.recommendedObjective}{' '}
                {L('ডেইলি AI অপ্টিমাইজার', 'डेली AI ऑप्टिमाइज़र', 'Daily AI Optimizer')}
              </h1>
              <p className="text-xs text-[#CBD5E1]">
                {structure.totalCampaigns} {structure.totalCampaigns === 1 ? 'Campaign' : 'Campaigns'} · {structure.totalAdSets} {structure.totalAdSets === 1 ? 'Ad Set' : 'Ad Sets'} · {structure.totalAds} Ads ·{' '}
                {business.currency} {business.dailyBudget}/day ·{' '}
                <button
                  type="button"
                  onClick={() => {
                    setDateInput(publishedAt.slice(0, 10));
                    setEditingDate((v) => !v);
                  }}
                  className="font-semibold text-[#7DD3FC] hover:underline"
                >
                  {L('পাবলিশের তারিখ বদলান', 'पब्लिश तारीख बदलें', 'Adjust publish date')}
                </button>
              </p>

              {editingDate && (
                <div className="mt-2 flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="date"
                    value={dateInput}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDateInput(e.target.value)}
                    className="rounded-lg border border-[#38BDF8]/35 bg-[#0E3B82]/82 px-2.5 py-1 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (dateInput) {
                        const iso = new Date(`${dateInput}T09:00:00`).toISOString();
                        onUpdatePublishedAt(record.id, iso);
                        setEditingDate(false);
                      }
                    }}
                    className="rounded-lg bg-[#0EA5E9] px-3 py-1 text-xs font-bold text-white hover:bg-[#38BDF8]"
                  >
                    {L('সেভ করুন', 'सेव करें', 'Save date')}
                  </button>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBackToCampaign}
                className="rounded-full border border-white/15 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-[#E2E8F0] hover:bg-white/[0.1]"
              >
                {L('সিমুলেটরে ফিরুন', 'सिम्युलेटर पर लौटें', 'Back to Simulator')}
              </button>
            </div>
          </div>

          {/* Published Campaigns Grid — Every Published Campaign Has Its Tracker Directly Underneath */}
          {publishedRecords.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {publishedRecords.map((rec) => {
                const pub = rec.postPublishTracker?.publishedAt || rec.publishedAt || '';
                const el = pub ? computeElapsedDays(pub, now) : null;
                const sDay = el ? getSuggestedStageDay(el.currentDayNumber) : 1;
                const isSelected = rec.id === record.id;
                const isDone = Boolean(
                  rec.postPublishTracker?.checkIns?.some((c) => c.dayNumber === sDay)
                );
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onSelectRecord(rec.id)}
                    className={`overflow-hidden rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#38BDF8] bg-[#0B3C96] shadow-[0_0_20px_rgba(0,196,204,0.22)]'
                        : 'border-white/[0.1] bg-[#0E3B82]/85 hover:border-[#38BDF8]/50'
                    }`}
                  >
                    <div className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-white">
                          {rec.business.companyName}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-bold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          {L('পাবলিশড', 'पब्लिश्ड', 'Published')}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] text-[#94A3B8]">
                        {rec.plan.campaignStep.campaignName}
                      </div>
                    </div>
                    <div
                      className={`flex items-center justify-between gap-2 border-t px-3 py-1.5 text-[10.5px] font-semibold ${
                        isSelected
                          ? 'border-[#38BDF8]/35 bg-gradient-to-r from-[#2563EB]/25 via-[#38BDF8]/20 to-[#10B981]/22 text-white'
                          : 'border-white/[0.08] bg-white/[0.03] text-[#CBD5E1]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-[#7DD3FC]" />
                        {el
                          ? L(
                              `ট্র্যাকার · দিন ${el.currentDayNumber} (${isDone ? 'সম্পন্ন ✓' : `দিন ${sDay} ডেটা দিন`})`,
                              `ट्रैकर · दिन ${el.currentDayNumber} (${isDone ? 'पूरा ✓' : `दिन ${sDay} डेटा दें`})`,
                              `Tracker · Day ${el.currentDayNumber} (${isDone ? 'Done ✓' : `Day ${sDay} due`})`
                            )
                          : 'Tracker'}
                      </span>
                      <span className="text-[#7DD3FC]">→</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Day Timeline Bar */}
          <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
            {stageDefs.map((st) => {
              const isSelected = st.dayNumber === selectedDay;
              const isDone = doneDays.has(st.dayNumber);
              const isTodayStage = elapsed
                ? getSuggestedStageDay(elapsed.currentDayNumber) === st.dayNumber
                : false;

              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedDay(st.dayNumber)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    isSelected
                      ? 'canva-wave-btn'
                      : isDone
                        ? 'border border-[#34D399]/40 bg-[#10B981]/14 text-[#6EE7B7] hover:bg-[#10B981]/25'
                        : isTodayStage
                          ? 'border border-[#38BDF8]/55 bg-[#38BDF8]/15 text-[#7DD3FC]'
                          : 'border border-white/10 bg-[#0E3B82]/80 text-[#94A3B8] hover:border-white/25 hover:text-white'
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : isTodayStage ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : null}
                  <span>{st.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 1: Copy Required Report List / Prompt for Meta AI */}
        {activeStage && (
          <div className="space-y-4 rounded-2xl border border-[#38BDF8]/30 bg-[#124899]/85 p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/14 px-2.5 py-0.5 text-[10.5px] font-bold text-[#7DD3FC]">
                  <span>{L('ধাপ ১ · Meta AI-এর জন্য কপি করুন', 'स्टेप 1 · Meta AI के लिए कॉपी करें', 'Step 1 · Copy Prompt for Meta AI')}</span>
                </div>
                <h2 className="mt-2 text-base font-bold text-white sm:text-lg">{activeStage.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{activeStage.goalHeadline}</p>
              </div>
              {existingCheckIn?.submittedAt && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-2.5 py-1 text-[11px] font-semibold text-[#6EE7B7]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{L('বিশ্লেষণ সম্পন্ন', 'विश्लेषण पूरा', 'Analyzed')}</span>
                </span>
              )}
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FDE68A]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">{activeStage.waitingMessage}</div>
                <div className="mt-0.5 text-[11px] text-[#FEF3C7]/90">{activeStage.dontDoYet}</div>
              </div>
            </div>

            {/* Interactive Real Screenshot Guide: Where to click "Analyse" AI in Meta Ads Manager */}
            <MetaAnalyseAiGuideCard guideLanguage={guideLanguage} selectedDay={selectedDay} />

            {/* Clean Required Metrics Checklist Chips */}
            <div className="rounded-xl border border-white/[0.1] bg-[#0E3B82]/90 p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">
                  {L(
                    `দিন ${selectedDay}-এ যে রিপোর্ট / তথ্যগুলো দরকার:`,
                    `दिन ${selectedDay} में जो रिपोर्ट / डेटा चाहिए:`,
                    `What I need for Day ${selectedDay}:`
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold text-[#E2E8F0] hover:bg-white/[0.12]"
                  >
                    <span>{L('Meta Ads Manager খুলুন', 'Meta Ads खोलें', 'Open Meta AI / Ads')}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="canva-wave-btn meta-blink-target inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold"
                  >
                    {promptCopied ? (
                      <>
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        <span>{L('কপি হয়েছে! Analyse AI-তে পেস্ট করুন', 'कॉपी हो गया! Analyse AI में पेस्ट करें', 'Copied! Paste into Analyse AI')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{L('রিপোর্ট লিস্ট কপি করুন', 'रिपोर्ट लिस्ट कॉपी करें', 'Copy Report Request for Meta AI')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {activeStage.requirements.map((req) => (
                  <span
                    key={req.key}
                    className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-1 text-[11px] font-medium text-[#BAE6FD]"
                  >
                    <Check className="h-3 w-3 text-[#34D399]" />
                    <span>{req.label}</span>
                  </span>
                ))}
              </div>

              <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-[#0B3C96]/85 p-3.5 font-mono text-[11px] leading-relaxed text-[#E2E8F0]">
                {metaAiPrompt}
              </pre>
            </div>

            {/* STEP 2: Single Paste Box for Meta AI's Returned Report */}
            <div className="rounded-xl border border-[#34D399]/35 bg-[#0E3B82]/90 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-2.5 py-0.5 text-[10.5px] font-bold text-[#6EE7B7]">
                    {L('ধাপ ২ · Meta AI-এর রিপোর্ট এখানে পেস্ট করুন', 'स्टेप 2 · Meta AI रिपोर्ट यहाँ पेस्ट करें', 'Step 2 · Paste Report from Meta AI')}
                  </span>
                  <p className="mt-1 text-xs text-[#CBD5E1]">
                    {L(
                      'Meta AI বা Ads Manager থেকে যে পুরো রিপোর্টটা পেলেন, সেটি একবারে নিচে পেস্ট করে দিন — আলাদা আলাদা বক্স ভরতে হবে না!',
                      'Meta AI या Ads Manager से मिली पूरी रिपोर्ट एक साथ नीचे पेस्ट करें — अलग-अलग बॉक्स नहीं भरने हैं!',
                      'Paste the full report Meta AI returned directly below — no manual box-by-box typing needed.'
                    )}
                  </p>
                </div>
                {pastedReport.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPastedReport('')}
                    className="text-[11px] font-semibold text-[#94A3B8] hover:text-white"
                  >
                    {L('ক্লিয়ার', 'साफ़ करें', 'Clear')}
                  </button>
                )}
              </div>

              <textarea
                rows={7}
                value={pastedReport}
                onChange={(e) => setPastedReport(e.target.value)}
                placeholder={L(
                  'এখানে Meta AI থেকে পাওয়া পুরো রিপোর্টটা Ctrl+V দিয়ে পেস্ট করুন...\n(যেমন: Campaign 1: Spend ₹420, Impressions 5,120, Reach 4,300, CPM ₹82, CTR 1.8%, Results 9 Messages...)',
                  'यहाँ Meta AI से मिली पूरी रिपोर्ट Ctrl+V करके पेस्ट करें...',
                  'Paste the entire report returned by Meta AI here...\n(e.g. Campaign 1: Spend ₹420, Impressions 5,120, Reach 4,300, CPM ₹82, Link CTR 1.8%, Results 9 messages, Top Ad: Ad01_HookReel...)'
                )}
                className="w-full rounded-xl border border-[#38BDF8]/35 bg-[#0B3C96]/85 p-3.5 text-xs leading-relaxed text-white placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />

              {analyzeError && (
                <div className="rounded-lg border border-[#F87171]/40 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                  {analyzeError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#94A3B8]">
                  {savedHistoryList.length > 0
                    ? L(
                        `মোট ${savedHistoryList.length} দিনের ডেটা সেভ আছে (${savedHistoryList.map((d) => `দিন ${d.dayNumber}`).join(', ')}) — সবগুলো একসাথে AI-কে দেওয়া হবে!`,
                        `कुल ${savedHistoryList.length} दिन का डेटा सेव है (${savedHistoryList.map((d) => `दिन ${d.dayNumber}`).join(', ')}) — सब एक साथ विश्लेषण होंगे!`,
                        `${savedHistoryList.length} saved day(s) (${savedHistoryList.map((d) => `D${d.dayNumber}`).join(', ')}) will be analyzed together.`
                      )
                    : L(
                        'পেস্ট করা ডেটা স্বয়ংক্রিয়ভাবে এই দিনের জন্য সেভ হয়ে যাবে।',
                        'पेस्ट किया डेटा इस दिन के लिए अपने-आप सेव हो जाएगा।',
                        'Every day you paste is auto-saved for combined multi-day AI analysis.'
                      )}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!pastedReport.trim()}
                    onClick={() => {
                      onSaveCheckIn(record.id, {
                        dayNumber: selectedDay,
                        submittedAt: new Date().toISOString(),
                        campaignEntries: existingCheckIn?.campaignEntries || [],
                        pastedNotes: pastedReport.trim(),
                        analysis: existingCheckIn?.analysis,
                      });
                      setDraftSavedToast(true);
                      window.setTimeout(() => setDraftSavedToast(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/40 bg-[#10B981]/14 px-4 py-2 text-xs font-bold text-[#6EE7B7] hover:bg-[#10B981]/25 disabled:opacity-40"
                  >
                    {draftSavedToast ? <Check className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>
                      {draftSavedToast
                        ? L(`দিন ${selectedDay} সেভ হয়েছে!`, `दिन ${selectedDay} सेव हुआ!`, `Day ${selectedDay} Saved!`)
                        : L(`দিন ${selectedDay} সেভ করুন`, `दिन ${selectedDay} सेव करें`, `Save Day ${selectedDay} Data`)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={handleAnalyzeReport}
                    className="canva-wave-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>
                          {L(
                            'সব সেভড দিনের ডেটা বিশ্লেষণ হচ্ছে...',
                            'सभी सेव्ड दिनों का विश्लेषण हो रहा है...',
                            'Analyzing All Saved Days...'
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        <span>
                          {savedHistoryList.length > 1
                            ? L(
                                `সব ${savedHistoryList.length} দিন বিশ্লেষণ ও গাইড →`,
                                `सभी ${savedHistoryList.length} दिन विश्लेषण →`,
                                `Analyze All (${savedHistoryList.length} Days) & Guide →`
                              )
                            : existingCheckIn?.analysis
                              ? L(
                                  `দিন ${selectedDay} আবার বিশ্লেষণ করুন`,
                                  `दिन ${selectedDay} दोबारा विश्लेषण करें`,
                                  `Re-analyze Report & Guide →`
                                )
                              : L(
                                  `এনালাইসিস করুন ও সিমুলেশন গাইড দিন →`,
                                  `विश्लेषण करें और सिम्युलेशन गाइड दें →`,
                                  `Analyze Report & Build Step Guide →`
                                )}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* ALL SAVED DAYS HISTORY TIMELINE (DAY 1, DAY 2, DAY 3, DAY 4...) */}
            {savedHistoryList.length > 0 && (
              <div className="rounded-xl border border-white/[0.1] bg-[#0E3B82]/85 p-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <CalendarClock className="h-4 w-4 text-[#38BDF8]" />
                    <span>
                      {L(
                        `সেভড ডেইলি হিস্ট্রি (${savedHistoryList.length} দিন সংরক্ষিত)`,
                        `सेव्ड डेली हिस्ट्री (${savedHistoryList.length} दिन सुरक्षित)`,
                        `Saved Daily History (${savedHistoryList.length} Day${savedHistoryList.length > 1 ? 's' : ''} Stored)`
                      )}
                    </span>
                  </div>
                  <span className="text-[10.5px] text-[#6EE7B7]">
                    {L('AI সবগুলো একসাথে পড়ে সাজেশন দেয়', 'AI सभी दिन मिलाकर सुझाव देता है', 'All days combined in AI analysis')}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {savedHistoryList.map((item) => {
                    const isActive = item.dayNumber === selectedDay;
                    return (
                      <button
                        key={item.dayNumber}
                        type="button"
                        onClick={() => setSelectedDay(item.dayNumber)}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          isActive
                            ? 'border-[#38BDF8] bg-[#0B3C96]'
                            : 'border-white/[0.08] bg-[#0B3C96]/85 hover:border-[#38BDF8]/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#7DD3FC]">
                            {L(`দিন ${item.dayNumber}`, `दिन ${item.dayNumber}`, `Day ${item.dayNumber}`)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                              item.analysis
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-200'
                            }`}
                          >
                            {item.analysis
                              ? L('বিশ্লেষিত ✓', 'विश्लेषित ✓', 'Analyzed ✓')
                              : L('সেভড ড্রাফট', 'सेव्ड ड्राफ्ट', 'Saved Draft')}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#CBD5E1]">
                          {item.analysis?.overallVerdict || item.pastedNotes.slice(0, 110)}
                        </p>
                        <div className="mt-1.5 text-[10px] text-[#64748B]">
                          {new Date(item.submittedAt).toLocaleDateString()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* AI Analysis, Interactive Simulation Guide & Per-Campaign Action Suggestions */}
        {analysis && (
          <div className="space-y-5">
            {/* Overall Verdict Header */}
            <div className="space-y-3 rounded-2xl border border-[#34D399]/35 bg-[#0E3B82]/92 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  {renderStatusBadge(analysis.overallStatus)}
                  <h2 className="pt-1 text-base font-bold text-white sm:text-lg">
                    {L(
                      `দিন ${selectedDay} AI বিশ্লেষণ ও প্রতিটি ক্যাম্পেইনের সাজেশন`,
                      `दिन ${selectedDay} AI विश्लेषण और हर कैंपेन के सुझाव`,
                      `Day ${selectedDay} AI Verdict & Per-Campaign Actions`
                    )}
                  </h2>
                </div>
                <span className="text-[11px] text-[#94A3B8]">
                  {new Date(analysis.analyzedAt).toLocaleString()}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
                {analysis.overallVerdict}
              </p>

              {analysis.waitReason && (
                <div className="rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-4 py-2.5 text-xs text-[#E0F7FA]">
                  <strong className="text-[#7DD3FC]">
                    {analysis.shouldWait
                      ? L('অপেক্ষা করুন: ', 'इंतज़ार करें: ', 'Should Wait: ')
                      : L('এখনই পদক্ষেপ নিন: ', 'अभी एक्शन लें: ', 'Action Timing: ')}
                  </strong>
                  {analysis.waitReason}
                </div>
              )}

              {/* Per-Campaign Suggestion Cards */}
              <div className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2">
                {analysis.campaignActions.map((ca, idx) => (
                  <div
                    key={`${ca.campaignName}-${idx}`}
                    className="space-y-2.5 rounded-xl border border-white/[0.1] bg-[#0E3B82]/92 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="break-all text-xs font-bold text-white">{ca.campaignName}</span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${renderActionStyle(ca.action)}`}
                      >
                        {ca.action.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#7DD3FC]">{ca.headline}</div>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#E2E8F0]">
                      {ca.whatToDo.map((step, si) => (
                        <li key={si} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="border-t border-white/[0.08] pt-2 text-[11px] text-[#94A3B8]">
                      {ca.why}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* INTERACTIVE LIGHT-MODE META ADS MANAGER SIMULATION GUIDE */}
            {analysis.simulationSteps && analysis.simulationSteps.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#7DD3FC]">
                  <MousePointerClick className="h-4 w-4" />
                  <span>
                    {L(
                      'আপনার রিপোর্ট অনুযায়ী স্টেপ-বাই-স্টেপ Meta সিমুলেশন গাইড',
                      'आपकी रिपोर्ट के अनुसार स्टेप-बाय-स्टेप Meta सिम्युलेशन गाइड',
                      'Interactive Step-by-Step Meta Ads Manager Simulation Guide'
                    )}
                  </span>
                </div>
                <MetaPostAnalysisSimulationGuide
                  steps={analysis.simulationSteps}
                  guideLanguage={guideLanguage}
                  dayNumber={selectedDay}
                />
              </div>
            )}

            {/* Tomorrow's Requirements */}
            {analysis.whatToPrepareForTomorrow.length > 0 && (
              <div className="rounded-xl border border-white/[0.1] bg-[#0E3B82]/85 p-4">
                <h3 className="text-xs font-bold text-[#7DD3FC]">
                  {L(
                    'পরবর্তী দিনে AI যা চাইবে (প্রস্তুত রাখুন)',
                    'अगले दिन AI क्या मांगेगा (तैयार रखें)',
                    'What to Pull on Your Next Check-in'
                  )}
                </h3>
                <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-[#CBD5E1] sm:grid-cols-2">
                  {analysis.whatToPrepareForTomorrow.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Generate Brand-New Upgraded v2 Setup Card */}
            <div className="space-y-3 rounded-2xl border border-[#38BDF8]/45 bg-gradient-to-br from-[#0E3B82] via-[#0E3B82] to-[#0E3B82] p-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#6EE7B7]">
                  {analysis.needsNewSetup
                    ? L('AI সুপারিশ: নতুন সেটআপ তৈরি করুন', 'AI सुझाव: नया सेटअप बनाएं', 'AI Recommended: Build Upgraded Setup')
                    : L('ঐচ্ছিক: চাইলে নতুন ভার্সন তৈরি করুন', 'वैकल्पिक: नया ऑप्टिमाइज़्ड सेटअप', 'Build Upgraded v2 Setup Anytime')}
                </div>
                <h3 className="mt-0.5 text-base font-bold text-white">
                  {L(
                    'এই এনালাইসিস দেখে নতুন ক্যাম্পেইন সেটআপ (v2) তৈরি করুন',
                    'इस विश्लेषण से नया कैंपेन सेटअप (v2) तैयार करें',
                    'Create a Brand-New Optimized Campaign Setup (v2)'
                  )}
                </h3>
              </div>

              {(analysis.relaunchReason || analysis.nextSetupBrief) && (
                <p className="text-xs leading-relaxed text-[#E2E8F0]">
                  {analysis.relaunchReason} {analysis.nextSetupBrief}
                </p>
              )}

              <input
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                placeholder={L(
                  'ঐচ্ছিক নির্দেশনা (যেমন: বাজেট ৪০০ টাকা রাখো, বা সিরিয়াস কাস্টমার ফিল্টার করো)...',
                  'वैकल्पिक निर्देश (जैसे: बजट 400 रखो या ज़्यादा क्वालिफाइड लीड)...',
                  'Optional tweaks (e.g., "keep daily budget ₹400", "focus on price-qualified buyers")...'
                )}
                className="w-full rounded-xl border border-[#38BDF8]/35 bg-[#0B3C96]/90 px-3.5 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />

              {v2Error && (
                <div className="rounded-lg border border-[#F87171]/40 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#FCA5A5]">
                  {v2Error}
                </div>
              )}

              {!generatedV2 ? (
                <button
                  type="button"
                  disabled={isBuildingV2}
                  onClick={handleGenerateV2}
                  className="canva-wave-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-bold disabled:opacity-50"
                >
                  {isBuildingV2 ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {L(
                          'নতুন ক্যাম্পেইন সেটআপ তৈরি হচ্ছে...',
                          'नया कैंपेन सेटअप बन रहा है...',
                          'Building New Optimized Setup...'
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" />
                      <span>
                        {L(
                          'সাজেশন অনুযায়ী নতুন সেটআপ তৈরি করুন',
                          'सुझावों के अनुसार नया सेटअप बनाएं',
                          'Generate New Optimized Setup (v2)'
                        )}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-3 rounded-xl border border-[#34D399]/45 bg-[#0B3C96]/90 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#6EE7B7]">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {L(
                        'নতুন অপ্টিমাইজড ক্যাম্পেইন সেটআপ প্রস্তুত!',
                        'नया ऑप्टिमाइज़्ड कैंपेन सेटअप तैयार!',
                        'New Optimized Campaign Setup Ready!'
                      )}{' '}
                      — {generatedV2.plan.campaignStep.campaignName}
                    </span>
                  </div>
                  {generatedV2.changeSummary.length > 0 && (
                    <ul className="space-y-1 text-xs text-[#E2E8F0]">
                      {generatedV2.changeSummary.map((ch, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="font-bold text-[#7DD3FC]">→</span>
                          <span>{ch}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchOptimizedCampaign(
                          record,
                          generatedV2.plan,
                          generatedV2.changeSummary
                        )
                      }
                      className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-bold"
                    >
                      <span>
                        {L(
                          'নতুন সেটআপ সিমুলেটরে খুলুন',
                          'नया सेटअप सिम्युलेटर में खोलें',
                          'Open New Setup in Meta Simulator'
                        )}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setGeneratedV2(null)}
                      className="rounded-full border border-white/15 px-3.5 py-2 text-xs font-semibold text-[#CBD5E1] hover:text-white"
                    >
                      {L('আবার জেনারেট করুন', 'दोबारा बनाएं', 'Regenerate')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
