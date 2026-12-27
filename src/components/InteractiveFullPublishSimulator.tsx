import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  FolderKanban,
  LayoutGrid,
  MousePointerClick,
  Rocket,
  Sparkles,
  SquarePlay,
  ThumbsUp,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

export type FullSimStage = 'campaign' | 'adset' | 'ad' | 'done';

interface InteractiveFullPublishSimulatorProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  initialStage?: 'campaign' | 'adset' | 'ad';
  customCreativeImage?: string;
  onCopied?: (fieldId: string) => void;
  onOpenAudienceSim?: () => void;
  onClose: () => void;
}

function BlinkTip({
  text,
  position = 'top',
}: {
  text: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}) {
  const posClass =
    position === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2'
      : position === 'left'
        ? 'right-full top-1/2 -translate-y-1/2 mr-2'
        : position === 'bottom'
          ? 'top-full left-1/2 -translate-x-1/2 mt-2'
          : 'bottom-full left-1/2 -translate-x-1/2 mb-2';
  return (
    <span
      className={`meta-blink-pointer pointer-events-none absolute z-40 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-1 text-[10.5px] font-bold text-white shadow-[0_6px_18px_rgba(0,196,204,0.45)] ${posClass}`}
    >
      <MousePointerClick className="h-3 w-3 shrink-0" />
      <span>{text}</span>
    </span>
  );
}

export function InteractiveFullPublishSimulator({
  business,
  plan,
  guideLanguage,
  initialStage = 'campaign',
  customCreativeImage,
  onCopied,
  onOpenAudienceSim,
  onClose,
}: InteractiveFullPublishSimulatorProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const company = business.companyName || business.facebookPageName || 'Your Brand';
  const pageName = business.facebookPageName || company;

  const [stage, setStage] = useState<FullSimStage>(initialStage);
  // Ordered copy-paste / confirm keys inside each level so EXACTLY one target blinks next!
  const [subStep, setSubStep] = useState(0);
  const [doneFields, setDoneFields] = useState<string[]>([]);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  const primaryText =
    plan.adStep.primaryTextVariations?.[0]?.text ||
    `Check out ${company}'s special offer today!`;
  const headline =
    plan.adStep.headlineVariations?.[0]?.text || `${company} — Book Now`;
  const description =
    plan.adStep.descriptionVariations?.[0]?.text || 'Fast reply & clear details';
  const quickReplies =
    plan.adStep.destinationSetup?.questionsOrQuickReplies?.join('\n') ||
    'What is the price?\nPlease share details\nI want to book now';

  const markCopyAndAdvance = async (
    fieldId: string,
    value: string,
    expectedSubStep: number,
    nextSubStep: number
  ) => {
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
    onCopied?.(fieldId);
    setDoneFields((prev) => (prev.includes(fieldId) ? prev : [...prev, fieldId]));
    setCopiedToast(value.slice(0, 42) + (value.length > 42 ? '…' : ''));
    window.setTimeout(() => setCopiedToast(null), 1600);
    if (subStep === expectedSubStep) setSubStep(nextSubStep);
  };

  const markConfirmAndAdvance = (
    fieldId: string,
    expectedSubStep: number,
    nextSubStep: number
  ) => {
    setDoneFields((prev) => (prev.includes(fieldId) ? prev : [...prev, fieldId]));
    if (subStep === expectedSubStep) setSubStep(nextSubStep);
  };

  const goStage = (next: FullSimStage) => {
    setStage(next);
    setSubStep(0);
  };

  const isFieldDone = (id: string) => doneFields.includes(id);

  // Instruction banner at the very top so user always knows the exact next move
  const guideMessage = (() => {
    if (stage === 'campaign') {
      if (subStep === 0)
        return L(
          'ধাপ ১ (Campaign): ব্লিঙ্কিং "Copy" ক্লিক করে Campaign Name কপি করুন।',
          'Campaign: ब्लिंक हो रहे "Copy" से Campaign Name कॉपी करें।',
          'Campaign (1/4): Click blinking "Copy" to copy your Campaign Name.'
        );
      if (subStep === 1)
        return L(
          'Special Ad Category ও Objective চেক করে ব্লিঙ্কিং বাটনে ক্লিক করুন।',
          'Objective व Special Ad Category कन्फ़र्म करें।',
          'Campaign (2/4): Confirm Objective & Special Ad Category.'
        );
      if (subStep === 2)
        return L(
          'Daily Budget কপি করে Meta Ads-এর Budget বক্সে বসান।',
          'Daily Budget कॉपी करके Meta Ads में पेस्ट करें।',
          'Campaign (3/4): Click blinking "Copy" for Daily Budget.'
        );
      return L(
        'চমৎকার! Campaign শেষ — এবার ব্লিঙ্কিং "Next: Ad Set →" ক্লিক করুন।',
        'Campaign पूरा! अब "Next: Ad Set →" क्लिक करें।',
        'Campaign ready! Click blinking "Next: Ad Set →".'
      );
    }
    if (stage === 'adset') {
      if (subStep === 0)
        return L(
          'ধাপ ২ (Ad Set): ব্লিঙ্কিং "Copy" দিয়ে Ad Set Name কপি করুন।',
          'Ad Set Name कॉपी करें।',
          'Ad Set (1/5): Click blinking "Copy" for Ad Set Name.'
        );
      if (subStep === 1)
        return L(
          'Conversion Location কপি করে Meta ড্রপডাউনে একই অপশন সিলেক্ট করুন।',
          'Conversion Location कॉपी व सेलेक्ट करें।',
          'Ad Set (2/5): Copy & match Conversion Location.'
        );
      if (subStep === 2)
        return L(
          'Target Location কপি করে Meta Locations বক্সে পেস্ট করুন।',
          'Target Location कॉपी करके Locations में डालें।',
          'Ad Set (3/5): Copy Location(s) to paste in Meta Ads.'
        );
      if (subStep === 3)
        return L(
          'Targeting Keywords / Custom Audience কপি বা কনফার্ম করুন।',
          'Targeting Keywords / Custom Audience कॉपी करें।',
          'Ad Set (4/5): Copy Targeting Keywords (or attach Custom Audience).'
        );
      return L(
        'Ad Set সম্পন্ন! এবার ব্লিঙ্কিং "Next: Ad Setup →" ক্লিক করুন।',
        'Ad Set पूरा! अब "Next: Ad Setup →" दबाएँ।',
        'Ad Set ready! Click blinking "Next: Ad Setup →".'
      );
    }
    if (stage === 'ad') {
      if (subStep === 0)
        return L(
          'ধাপ ৩ (Ad Setup): প্রথমে ব্লিঙ্কিং "Copy" দিয়ে Ad Name কপি করুন।',
          'Ad Setup: पहले Ad Name कॉपी करें।',
          'Ad Setup (1/6): Click blinking "Copy" for Ad Name.'
        );
      if (subStep === 1)
        return L(
          'এবার ব্লিঙ্কিং "Copy Primary Text" ক্লিক করে আসল অ্যাডের লেখাটি কপি করুন (ডানদিকে লাইভ প্রিভিউ দেখুন!)।',
          'Primary Text कॉपी करें (दाएँ लाइव प्रीव्यू देखें)।',
          'Ad Setup (2/6): Copy Primary Text (watch the live preview update!).'
        );
      if (subStep === 2)
        return L(
          'এবার ব্লিঙ্কিং "Copy Headline" ক্লিক করে হেডলাইন কপি করুন।',
          'Headline कॉपी करें।',
          'Ad Setup (3/6): Click blinking "Copy Headline".'
        );
      if (subStep === 3)
        return L(
          'এবার ব্লিঙ্কিং "Copy Description" ক্লিক করুন।',
          'Description कॉपी करें।',
          'Ad Setup (4/6): Click blinking "Copy Description".'
        );
      if (subStep === 4)
        return L(
          'Call to Action বাটন কনফার্ম করুন ও Greeting / Quick Replies কপি করুন।',
          'Call to Action और Quick Replies कॉपी करें।',
          'Ad Setup (5/6): Copy Message Greeting / Quick Replies & confirm CTA.'
        );
      return L(
        'সব ফিল্ড কপি ও রেডি! এবার সবুজ ব্লিঙ্কিং "Publish" বাটনে ক্লিক করুন!',
        'सब तैयार है! अब हरे "Publish" बटन पर क्लिक करें!',
        'All fields ready! Click the blinking green "Publish" button!'
      );
    }
    return L(
      `অভিনন্দন! ${company}-এর সম্পূর্ণ Campaign → Ad Set → Ad → Publish গাইড সম্পন্ন হয়েছে!`,
      `बधाई हो! ${company} का पूरा Publish गाइड पूरा हुआ!`,
      `Complete! ${company}'s full Campaign → Ad Set → Ad → Publish walkthrough is done!`
    );
  })();

  const totalStepBadge =
    stage === 'campaign'
      ? `Campaign ${Math.min(subStep + 1, 4)}/4`
      : stage === 'adset'
        ? `Ad Set ${Math.min(subStep + 1, 5)}/5`
        : stage === 'ad'
          ? `Ad Setup ${Math.min(subStep + 1, 6)}/6`
          : 'Published ✓';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0B3C96]/88 p-2 backdrop-blur-xs sm:p-4"
    >
      <div className="flex h-[95vh] w-full max-w-[1260px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] shadow-[0_32px_96px_rgba(0,0,0,0.8)]">
        {/* Top Live Blinking Instruction Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 bg-[#0E3B82] px-4 py-2.5 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 text-[10.5px] font-bold uppercase tracking-wide text-white shadow-[0_4px_14px_rgba(0,196,204,0.4)]">
              {stage !== 'done' && <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />}
              {totalStepBadge}
            </span>
            <p className="text-xs font-semibold leading-snug text-[#F8FAFC] sm:text-[13px]">
              {guideMessage}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {copiedToast && (
              <span className="hidden rounded bg-[#10B981]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#6EE7B7] md:inline">
                Copied: {copiedToast}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full guided setup"
              className="inline-flex items-center gap-1 rounded-md bg-white/12 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Authentic Meta 3-Pane Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Pane: Meta 3-Level Campaign Tree */}
          <aside className="hidden w-60 shrink-0 flex-col border-r border-[#DADDE1] bg-white md:flex">
            <div className="border-b border-[#EBEDF0] px-3.5 py-3">
              <div className="text-[10.5px] font-bold uppercase text-[#65676B]">
                Meta Ads Manager
              </div>
              <div className="mt-0.5 truncate text-xs font-bold text-[#1C1E21]">{company}</div>
            </div>
            <div className="flex-1 space-y-1 p-2 text-xs">
              <button
                type="button"
                onClick={() => goStage('campaign')}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2.5 text-left font-semibold ${
                  stage === 'campaign' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#1C1E21] hover:bg-[#F0F2F5]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <FolderKanban className="h-4 w-4 shrink-0" />
                  <span className="truncate">{plan.campaignStep.campaignName}</span>
                </span>
                {(stage === 'adset' || stage === 'ad' || stage === 'done') && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => goStage('adset')}
                className={`ml-3 flex w-[calc(100%-12px)] items-center justify-between rounded-md px-2.5 py-2.5 text-left font-semibold ${
                  stage === 'adset' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#1C1E21] hover:bg-[#F0F2F5]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  <span className="truncate">{plan.adSetStep.adSetName}</span>
                </span>
                {(stage === 'ad' || stage === 'done') && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => goStage('ad')}
                className={`ml-6 flex w-[calc(100%-24px)] items-center justify-between rounded-md px-2.5 py-2.5 text-left font-semibold ${
                  stage === 'ad' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#1C1E21] hover:bg-[#F0F2F5]'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <SquarePlay className="h-4 w-4 shrink-0" />
                  <span className="truncate">{plan.adStep.adName}</span>
                </span>
                {stage === 'done' && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                )}
              </button>
            </div>

            {onOpenAudienceSim && (
              <div className="border-t border-[#EBEDF0] p-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAudienceSim();
                  }}
                  className="w-full rounded-md border border-[#1877F2]/30 bg-[#E7F3FF] px-3 py-2 text-[11px] font-bold text-[#1877F2] hover:bg-[#D8ECFF]"
                >
                  {L('Custom Audience বিল্ডার খুলুন', 'Custom Audience बिल्डर', 'Open Custom Audience Sim')}
                </button>
              </div>
            )}
          </aside>

          {/* Center Pane: Real Meta Copy-Paste Form */}
          <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {/* Compact mobile level bar */}
            <div className="mb-3 flex items-center gap-1.5 md:hidden">
              {(['campaign', 'adset', 'ad'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => goStage(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold capitalize ${
                    stage === st ? 'bg-[#1877F2] text-white' : 'bg-white text-[#4B4F56]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* ================= STAGE 1: CAMPAIGN ================= */}
            {stage === 'campaign' && (
              <div className="mx-auto max-w-[660px] space-y-4">
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Campaign name</label>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance('sim-f-cname', plan.campaignStep.campaignName, 0, 1)
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-cname')
                          ? 'bg-[#16A34A]'
                          : subStep === 0
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#1877F2]'
                      }`}
                    >
                      {isFieldDone('sim-f-cname') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-cname') ? 'Copied!' : 'Copy'}</span>
                      {subStep === 0 && <BlinkTip text={L('কপি করুন!', 'कॉपी करें!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={isFieldDone('sim-f-cname') ? plan.campaignStep.campaignName : ''}
                    placeholder="Paste copied Campaign name here..."
                    className={`mt-2 w-full rounded-md border px-3 py-2 font-mono text-xs font-bold ${
                      isFieldDone('sim-f-cname')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#65676B]'
                    }`}
                  />
                </div>

                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">
                        Objective &amp; Special Ad Category
                      </div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        {plan.objectiveStep.recommendedObjective} · {plan.campaignStep.specialAdCategory}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => markConfirmAndAdvance('sim-f-obj', 1, 2)}
                      className={`relative rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-obj')
                          ? 'bg-[#16A34A]'
                          : subStep === 1
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-obj') ? 'Confirmed ✓' : 'Confirm'}
                      {subStep === 1 && <BlinkTip text={L('কনফার্ম!', 'कन्फ़र्म!', 'Confirm!')} position="top" />}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">Daily Budget &amp; CBO</div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        {plan.campaignStep.recommendedDailyBudget} · Advantage+ Budget:{' '}
                        <strong>{plan.campaignStep.advantagePlusBudgetOn ? 'ON' : 'OFF'}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance(
                          'sim-f-budget',
                          plan.campaignStep.recommendedDailyBudget,
                          2,
                          3
                        )
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-budget')
                          ? 'bg-[#16A34A]'
                          : subStep === 2
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-budget') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-budget') ? 'Copied!' : 'Copy Budget'}</span>
                      {subStep === 2 && <BlinkTip text={L('কপি করুন!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ================= STAGE 2: AD SET ================= */}
            {stage === 'adset' && (
              <div className="mx-auto max-w-[660px] space-y-4">
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Ad set name</label>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance('sim-f-asname', plan.adSetStep.adSetName, 0, 1)
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-asname')
                          ? 'bg-[#16A34A]'
                          : subStep === 0
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#1877F2]'
                      }`}
                    >
                      {isFieldDone('sim-f-asname') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-asname') ? 'Copied!' : 'Copy'}</span>
                      {subStep === 0 && <BlinkTip text={L('কপি করুন!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={isFieldDone('sim-f-asname') ? plan.adSetStep.adSetName : ''}
                    placeholder="Paste Ad set name here..."
                    className={`mt-2 w-full rounded-md border px-3 py-2 font-mono text-xs font-bold ${
                      isFieldDone('sim-f-asname')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#65676B]'
                    }`}
                  />
                </div>

                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">Conversion Location</div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        {plan.adSetStep.conversionLocation} · {plan.adSetStep.performanceGoal}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance(
                          'sim-f-conv',
                          plan.adSetStep.conversionLocation,
                          1,
                          2
                        )
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-conv')
                          ? 'bg-[#16A34A]'
                          : subStep === 1
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-conv') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-conv') ? 'Copied!' : 'Copy'}</span>
                      {subStep === 1 && <BlinkTip text={L('কপি!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">Locations &amp; Age / Gender</div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        {plan.adSetStep.locations.join(', ')} · Age {plan.adSetStep.ageMin}–
                        {plan.adSetStep.ageMax} · {plan.adSetStep.gender}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance(
                          'sim-f-loc',
                          plan.adSetStep.locations.join(', '),
                          2,
                          3
                        )
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-loc')
                          ? 'bg-[#16A34A]'
                          : subStep === 2
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-loc') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-loc') ? 'Copied!' : 'Copy Locations'}</span>
                      {subStep === 2 && <BlinkTip text={L('কপি!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1C1E21]">
                        Detailed Targeting / Custom Audience
                      </div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        {plan.adSetStep.detailedTargetingInterests.join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance(
                          'sim-f-int',
                          plan.adSetStep.detailedTargetingInterests.join(', '),
                          3,
                          4
                        )
                      }
                      className={`relative shrink-0 inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-int')
                          ? 'bg-[#16A34A]'
                          : subStep === 3
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-int') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-int') ? 'Copied!' : 'Copy'}</span>
                      {subStep === 3 && <BlinkTip text={L('কপি!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ================= STAGE 3: AD SETUP & PUBLISH ================= */}
            {stage === 'ad' && (
              <div className="mx-auto max-w-[660px] space-y-4">
                {/* 1. Ad Name */}
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Ad name</label>
                    <button
                      type="button"
                      onClick={() =>
                        markCopyAndAdvance('sim-f-adname', plan.adStep.adName, 0, 1)
                      }
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-adname')
                          ? 'bg-[#16A34A]'
                          : subStep === 0
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#1877F2]'
                      }`}
                    >
                      {isFieldDone('sim-f-adname') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-adname') ? 'Copied!' : 'Copy'}</span>
                      {subStep === 0 && <BlinkTip text={L('কপি করুন!', 'कॉपी!', 'Copy Ad Name!')} position="top" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={isFieldDone('sim-f-adname') ? plan.adStep.adName : ''}
                    placeholder="Paste Ad name here..."
                    className={`mt-2 w-full rounded-md border px-3 py-2 font-mono text-xs font-bold ${
                      isFieldDone('sim-f-adname')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#65676B]'
                    }`}
                  />
                </div>

                {/* 2. Primary Text */}
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Primary text</label>
                    <button
                      type="button"
                      onClick={() => markCopyAndAdvance('sim-f-pt', primaryText, 1, 2)}
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-pt')
                          ? 'bg-[#16A34A]'
                          : subStep === 1
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-pt') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-pt') ? 'Copied!' : 'Copy Primary Text'}</span>
                      {subStep === 1 && <BlinkTip text={L('এটি কপি করুন!', 'कॉपी करें!', 'Copy Text!')} position="top" />}
                    </button>
                  </div>
                  <div
                    className={`mt-2 whitespace-pre-line rounded-md border p-3 text-xs leading-relaxed ${
                      isFieldDone('sim-f-pt')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#4B4F56]'
                    }`}
                  >
                    {primaryText}
                  </div>
                </div>

                {/* 3. Headline */}
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Headline</label>
                    <button
                      type="button"
                      onClick={() => markCopyAndAdvance('sim-f-hl', headline, 2, 3)}
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-hl')
                          ? 'bg-[#16A34A]'
                          : subStep === 2
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-hl') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-hl') ? 'Copied!' : 'Copy Headline'}</span>
                      {subStep === 2 && <BlinkTip text={L('কপি!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={headline}
                    className={`mt-2 w-full rounded-md border px-3 py-2 text-xs font-bold ${
                      isFieldDone('sim-f-hl')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#4B4F56]'
                    }`}
                  />
                </div>

                {/* 4. Description */}
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[#1C1E21]">Description</label>
                    <button
                      type="button"
                      onClick={() => markCopyAndAdvance('sim-f-desc', description, 3, 4)}
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-desc')
                          ? 'bg-[#16A34A]'
                          : subStep === 3
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-desc') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-desc') ? 'Copied!' : 'Copy Description'}</span>
                      {subStep === 3 && <BlinkTip text={L('কপি!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={description}
                    className={`mt-2 w-full rounded-md border px-3 py-2 text-xs ${
                      isFieldDone('sim-f-desc')
                        ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                        : 'border-[#CCD0D5] bg-[#F5F6F7] text-[#4B4F56]'
                    }`}
                  />
                </div>

                {/* 5. CTA & Quick Replies */}
                <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">
                        Call to Action &amp; {plan.adStep.destinationSetup.destinationType}
                      </div>
                      <div className="mt-0.5 text-xs text-[#4B4F56]">
                        Button: <strong>{plan.adStep.callToAction}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => markCopyAndAdvance('sim-f-qr', quickReplies, 4, 5)}
                      className={`relative inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-bold text-white ${
                        isFieldDone('sim-f-qr')
                          ? 'bg-[#16A34A]'
                          : subStep === 4
                            ? 'meta-blink-target bg-[#1877F2]'
                            : 'bg-[#64748B]'
                      }`}
                    >
                      {isFieldDone('sim-f-qr') ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{isFieldDone('sim-f-qr') ? 'Copied!' : 'Copy Quick Replies'}</span>
                      {subStep === 4 && <BlinkTip text={L('কপি করুন!', 'कॉपी!', 'Copy!')} position="top" />}
                    </button>
                  </div>
                  <div className="mt-2 whitespace-pre-line rounded-md bg-[#F5F6F7] p-2.5 text-[11px] text-[#4B4F56]">
                    {quickReplies}
                  </div>
                </div>
              </div>
            )}

            {/* ================= STAGE 4: PUBLISHED CELEBRATION ================= */}
            {stage === 'done' && (
              <div className="mx-auto max-w-[640px] rounded-2xl border border-[#16A34A]/40 bg-white p-6 text-center shadow-lg">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                  <Rocket className="h-7 w-7" />
                </div>
                <h3 className="mt-3 text-xl font-bold text-[#1C1E21]">
                  {L(
                    'অসাধারণ! সম্পূর্ণ Campaign → Ad Set → Ad → Publish ধাপ শেষ!',
                    'शानदार! Campaign → Ad Set → Ad → Publish पूरा हुआ!',
                    'Ready to Publish in Meta Ads Manager!'
                  )}
                </h3>
                <p className="mt-1.5 text-xs text-[#65676B]">
                  {company} · {plan.campaignStep.campaignName}
                </p>

                <div className="mt-5 rounded-xl border border-[#EBEDF0] bg-[#F5F6F7] p-4 text-left">
                  <div className="mb-2 text-xs font-bold text-[#1C1E21]">
                    {L('পাবলিশের পর প্রথম ৭২ ঘণ্টায় করণীয়:', 'पब्लिश के बाद पहले 72 घंटे:', 'First 72 Hours After Publishing:')}
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#4B4F56]">
                    {plan.publishStep.first72HoursTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => goStage('ad')}
                    className="rounded-md border border-[#CCD0D5] bg-white px-4 py-2 text-xs font-bold text-[#1C1E21] hover:bg-[#F5F6F7]"
                  >
                    Review Ad Copy
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-md bg-[#16A34A] px-5 py-2 text-xs font-bold text-white hover:bg-[#15803D]"
                  >
                    Done ✓
                  </button>
                </div>
              </div>
            )}
          </main>

          {/* Right Pane: Live Real Facebook Ad Preview during Ad Setup */}
          {stage === 'ad' && (
            <aside className="hidden w-[300px] shrink-0 flex-col border-l border-[#DADDE1] bg-[#E4E6EB]/55 p-4 xl:flex">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1C1E21]">
                <Sparkles className="h-3.5 w-3.5 text-[#1877F2]" />
                <span>Live Ad Preview</span>
              </div>
              <div className="overflow-hidden rounded-xl border border-[#DADDE1] bg-white shadow-sm">
                <div className="flex items-center gap-2 p-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1877F2] text-xs font-bold text-white">
                    {pageName.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#1C1E21]">{pageName}</div>
                    <div className="text-[10px] text-[#65676B]">Sponsored · 🌐</div>
                  </div>
                </div>
                <div className="px-3 pb-2.5 text-[11px] leading-relaxed text-[#1C1E21]">
                  {isFieldDone('sim-f-pt') ? (
                    <span className="line-clamp-4">{primaryText}</span>
                  ) : (
                    <span className="italic text-[#8D949E]">
                      Copy Primary text to see it appear here...
                    </span>
                  )}
                </div>
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-[#0E3B82] text-center text-white">
                  {customCreativeImage ? (
                    <img
                      src={customCreativeImage}
                      alt="Ad creative preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="p-4">
                      <div className="text-[10px] font-bold uppercase text-[#6EE7B7]">
                        {plan.adStep.creativeBlueprint.bannerTopText}
                      </div>
                      <div className="mt-1 text-sm font-black">
                        {plan.adStep.creativeBlueprint.bannerMainHeadline}
                      </div>
                      <div className="mt-1 text-[10.5px] text-[#CBD5E1]">
                        {plan.adStep.creativeBlueprint.bannerSubtext}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 bg-[#F0F2F5] px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-[#1C1E21]">
                      {isFieldDone('sim-f-hl') ? headline : 'Headline preview'}
                    </div>
                    <div className="truncate text-[10px] text-[#65676B]">
                      {isFieldDone('sim-f-desc') ? description : 'Description'}
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-[#E4E6EB] px-2.5 py-1 text-[10px] font-bold text-[#1C1E21]">
                    {plan.adStep.callToAction}
                  </span>
                </div>
                <div className="flex items-center justify-around border-t border-[#EBEDF0] py-2 text-[10.5px] font-semibold text-[#65676B]">
                  <span className="inline-flex items-center gap-1">
                    <ThumbsUp className="h-3 w-3" /> Like
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="h-3 w-3" /> Comment
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Share2 className="h-3 w-3" /> Share
                  </span>
                </div>
              </div>
            </aside>
          )}
        </div>

        {/* Bottom Sticky Real Meta Footer Bar */}
        {stage !== 'done' && (
          <footer className="flex shrink-0 items-center justify-between border-t border-[#DADDE1] bg-white px-5 py-3">
            <button
              type="button"
              onClick={() => {
                if (stage === 'adset') goStage('campaign');
                else if (stage === 'ad') goStage('adset');
                else onClose();
              }}
              className="rounded-md border border-[#CCD0D5] bg-white px-4 py-2 text-xs font-bold text-[#1C1E21] hover:bg-[#F5F6F7]"
            >
              {stage === 'campaign' ? 'Close' : '← Back'}
            </button>

            <div className="flex items-center gap-2">
              {stage === 'campaign' && (
                <button
                  type="button"
                  onClick={() => goStage('adset')}
                  className={`relative inline-flex items-center gap-1 rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white hover:bg-[#166FE5] ${
                    subStep >= 3 ? 'meta-blink-target' : ''
                  }`}
                >
                  <span>Next: Ad Set</span>
                  <ChevronRight className="h-4 w-4" />
                  {subStep >= 3 && (
                    <BlinkTip text={L('Next ক্লিক!', 'Next!', 'Click Next!')} position="top" />
                  )}
                </button>
              )}

              {stage === 'adset' && (
                <button
                  type="button"
                  onClick={() => goStage('ad')}
                  className={`relative inline-flex items-center gap-1 rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white hover:bg-[#166FE5] ${
                    subStep >= 4 ? 'meta-blink-target' : ''
                  }`}
                >
                  <span>Next: Ad Setup</span>
                  <ChevronRight className="h-4 w-4" />
                  {subStep >= 4 && (
                    <BlinkTip text={L('Next ক্লিক!', 'Next!', 'Click Next!')} position="top" />
                  )}
                </button>
              )}

              {stage === 'ad' && (
                <button
                  type="button"
                  onClick={() => setStage('done')}
                  className={`relative inline-flex items-center gap-1.5 rounded-md bg-[#0A7E07] px-6 py-2 text-xs font-bold text-white hover:bg-[#086906] ${
                    subStep >= 5 ? 'meta-blink-target' : ''
                  }`}
                >
                  <Rocket className="h-3.5 w-3.5" />
                  <span>Publish</span>
                  {subStep >= 5 && (
                    <BlinkTip text={L('Publish ক্লিক করুন!', 'Publish करें!', 'Click Publish!')} position="top" />
                  )}
                </button>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
