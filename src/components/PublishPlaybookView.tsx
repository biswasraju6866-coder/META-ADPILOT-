import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { CopyActionButton } from './CopyActionButton';
import {
  CampaignAndAudiencePrepCard,
  buildDefaultCampaignSteps,
  buildDefaultCustomAudienceSteps,
} from './CampaignAndAudiencePrepCard';
import { BillingPaymentsSimulatorModal } from './BillingPaymentsSimulatorModal';

interface PublishPlaybookViewProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  copiedFieldIds: string[];
  checkedItems: number[];
  completedAudiences?: string[];
  onCopied: (fieldId: string) => void;
  onToggleCheck: (idx: number) => void;
  onBackToAd: () => void;
  onJumpToStage: (stage: 'objective' | 'campaign' | 'adset' | 'ad') => void;
  onOpenSetupGuides?: (tab: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
  onLaunchSimulator?: (mode: 'campaign' | 'audience', audienceIndex?: number) => void;
  onLaunchFullPublish?: (stage: 'campaign' | 'adset' | 'ad') => void;
  isPublished?: boolean;
  onMarkPublished?: () => void;
}

export function PublishPlaybookView({
  business,
  plan,
  guideLanguage,
  copiedFieldIds,
  checkedItems,
  completedAudiences,
  onCopied,
  onToggleCheck,
  onBackToAd,
  onJumpToStage,
  onOpenSetupGuides,
  onLaunchSimulator,
  onLaunchFullPublish,
  isPublished,
  onMarkPublished,
}: PublishPlaybookViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [copiedAll, setCopiedAll] = useState(false);
  const [verifiedIds, setVerifiedIds] = useState<string[]>([]);
  const [billingSimOpen, setBillingSimOpen] = useState(false);

  const buildPlainTextSheet = () => {
    const lines = [
      `=== META ADS CAMPAIGN COPY-PASTE PLAYBOOK ===`,
      `Company: ${business.companyName}`,
      `Facebook Page: ${business.facebookPageName || business.companyName}`,
      `Target Location: ${business.targetLocation}`,
      ``,
      `--- STEP 1: OBJECTIVE ---`,
      `Buying Type: ${plan.objectiveStep.buyingType}`,
      `Campaign Objective: ${plan.objectiveStep.recommendedObjective}`,
      ``,
      `--- STEP 2: CAMPAIGN LEVEL ---`,
      `Campaign Name: ${plan.campaignStep.campaignName}`,
      `Special Ad Category: ${plan.campaignStep.specialAdCategory}`,
      `Advantage+ Campaign Budget (CBO): ${plan.campaignStep.advantagePlusBudgetOn ? 'ON' : 'OFF'}`,
      `Daily Budget: ${plan.campaignStep.recommendedDailyBudget}`,
      `Bid Strategy: ${plan.campaignStep.bidStrategy}`,
      ``,
      `--- STEP 3: AD SET LEVEL ---`,
      `Ad Set Name: ${plan.adSetStep.adSetName}`,
      `Conversion Location: ${plan.adSetStep.conversionLocation}`,
      `Performance Goal: ${plan.adSetStep.performanceGoal}`,
      `Locations: ${plan.adSetStep.locations.join(', ')}`,
      `Age: ${plan.adSetStep.ageMin} - ${plan.adSetStep.ageMax}`,
      `Gender: ${plan.adSetStep.gender}`,
      `Languages: ${plan.adSetStep.languages}`,
      `Detailed Targeting Keywords: ${plan.adSetStep.detailedTargetingInterests.join(', ')}`,
      `Placements: ${plan.adSetStep.placements}`,
      ``,
      `--- STEP 4: AD LEVEL ---`,
      `Ad Name: ${plan.adStep.adName}`,
      `Format: ${plan.adStep.adFormat}`,
      `Call to Action: ${plan.adStep.callToAction}`,
      ``,
      `PRIMARY TEXT VARIATIONS:`,
      ...plan.adStep.primaryTextVariations.map((v, i) => `\n[Option ${i + 1} - ${v.label}]\n${v.text}`),
      ``,
      `HEADLINES:`,
      ...plan.adStep.headlineVariations.map((v, i) => `${i + 1}. ${v.text}`),
      ``,
      `DESCRIPTIONS:`,
      ...plan.adStep.descriptionVariations.map((v, i) => `${i + 1}. ${v.text}`),
      ``,
      `--- STEP 5: AD CREATIVE BRIEF ---`,
      `Format: ${plan.adStep.creativeBlueprint.recommendedFormat} (${plan.adStep.creativeBlueprint.aspectRatios})`,
      `Visual Concept: ${plan.adStep.creativeBlueprint.visualConcept}`,
      `Banner Text: ${plan.adStep.creativeBlueprint.bannerTopText} | ${plan.adStep.creativeBlueprint.bannerMainHeadline} | ${plan.adStep.creativeBlueprint.bannerSubtext} | CTA: ${plan.adStep.creativeBlueprint.bannerCtaButton}`,
      `15s Reels/Video Script:\n${plan.adStep.creativeBlueprint.videoScriptHook}`,
      ``,
      `--- STEP 6: DESTINATION (${plan.adStep.destinationSetup.destinationType}) ---`,
      `Title / Greeting: ${plan.adStep.destinationSetup.formOrGreetingTitle}`,
      `Questions / Quick Replies:\n${plan.adStep.destinationSetup.questionsOrQuickReplies.map((q, i) => `  ${i + 1}. ${q}`).join('\n')}`,
      `Thank You / URL Note: ${plan.adStep.destinationSetup.thankYouOrUrlNote}`,
      ``,
      `--- STEP 7: HOW TO PREPARE CAMPAIGN IN META ADS MANAGER ---`,
      ...(plan.preparationGuide?.campaignSetupSteps ?? buildDefaultCampaignSteps(business, plan, guideLanguage)).map(
        (s, i) => `${i + 1}. ${s}`
      ),
      ``,
      `--- STEP 8: HOW TO CREATE CUSTOM / LOOKALIKE / EXCLUSION AUDIENCES ---`,
      ...(plan.preparationGuide?.customAudienceSteps ?? buildDefaultCustomAudienceSteps(business, plan, guideLanguage)).flatMap(
        (aud) => [
          `\n[${aud.audienceType}] ${aud.audienceName} (${aud.retentionOrPercent}) — Source: ${aud.source}`,
          ...aud.steps.map((s, i) => `  ${i + 1}. ${s}`),
          `  Why: ${aud.whyNeeded}`,
        ]
      ),
    ];
    return lines.join('\n');
  };

  const handleCopyAll = async () => {
    const text = buildPlainTextSheet();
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
    setCopiedAll(true);
    window.setTimeout(() => setCopiedAll(false), 2000);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([buildPlainTextSheet()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${business.companyName.replace(/[^a-zA-Z0-9\u0980-\u09FF]+/g, '_')}_Meta_Ads_Playbook.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ONE unified, sequential Copy + Verify + Simulate list
  const unifiedRows = useMemo<
    Array<{
      id: string;
      section: 'objective' | 'campaign' | 'adset' | 'ad';
      metaField: string;
      value: string;
      checkHintBn: string;
      checkHintHi: string;
      checkHintEn: string;
      linkedChecklistIdx?: number;
    }>
  >(() => {
    return [
      {
        id: 'pub-obj',
        section: 'objective',
        metaField: 'Campaign Objective',
        value: plan.objectiveStep.recommendedObjective,
        checkHintBn: 'Meta-তে সঠিক Objective বেছে নিয়েছেন কিনা মিলান',
        checkHintHi: 'जाँचें कि Meta में सही Objective चुना है',
        checkHintEn: 'Verify the Objective matches in real Meta Ads',
        linkedChecklistIdx: 0,
      },
      {
        id: 'campaignName',
        section: 'campaign',
        metaField: 'Campaign name',
        value: plan.campaignStep.campaignName,
        checkHintBn: 'নামটি কপি করে Campaign name ঘরে বসান',
        checkHintHi: 'नाम कॉपी कर Campaign name में पेस्ट करें',
        checkHintEn: 'Paste exact name into Campaign name field',
      },
      {
        id: 'dailyBudget',
        section: 'campaign',
        metaField: 'Daily Budget',
        value: plan.campaignStep.recommendedDailyBudget,
        checkHintBn: 'প্রতিদিনের বাজেট ঠিক আছে কিনা যাচাই করুন',
        checkHintHi: 'दैनिक बजट सही है यह जाँचें',
        checkHintEn: 'Confirm daily budget matches your plan',
        linkedChecklistIdx: 1,
      },
      {
        id: 'adSetName',
        section: 'adset',
        metaField: 'Ad set name',
        value: plan.adSetStep.adSetName,
        checkHintBn: 'Ad Set নামটি বসিয়ে পরের ধাপে যান',
        checkHintHi: 'Ad set नाम पेस्ट करें',
        checkHintEn: 'Paste exact Ad set name',
      },
      {
        id: 'conversionLocation',
        section: 'adset',
        metaField: 'Conversion location',
        value: plan.adSetStep.conversionLocation,
        checkHintBn: 'WhatsApp / Instant Form / Website ঠিকভাবে সিলেক্ট করুন',
        checkHintHi: 'WhatsApp / Instant Form / Website सही चुनें',
        checkHintEn: 'Verify Conversion location (WhatsApp / Forms / Website)',
        linkedChecklistIdx: 3,
      },
      {
        id: 'locationsAll',
        section: 'adset',
        metaField: 'Locations',
        value: plan.adSetStep.locations.join(', '),
        checkHintBn: 'সবকটি লোকেশন আলাদাভাবে যোগ হয়েছে কিনা দেখুন',
        checkHintHi: 'सभी लोकेशन सही से जुड़ गईं यह देखें',
        checkHintEn: 'Confirm all target cities/areas are added',
        linkedChecklistIdx: 2,
      },
      {
        id: 'pub-age',
        section: 'adset',
        metaField: 'Age & Gender',
        value: `${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax} · ${plan.adSetStep.gender}`,
        checkHintBn: 'বয়স সীমা ও জেন্ডার ঠিক রাখুন',
        checkHintHi: 'उम्र और जेंडर सही रखें',
        checkHintEn: 'Confirm age range & gender targeting',
      },
      {
        id: 'interestsAll',
        section: 'adset',
        metaField: 'Detailed targeting keywords',
        value: plan.adSetStep.detailedTargetingInterests.join(', '),
        checkHintBn: 'ইন্টারেস্ট কিওয়ার্ডগুলো সঠিক কিনা দেখুন',
        checkHintHi: 'इंटरेस्ट कीवर्ड जाँचें',
        checkHintEn: 'Verify detailed targeting keywords',
      },
      {
        id: 'adName',
        section: 'ad',
        metaField: 'Ad name',
        value: plan.adStep.adName,
        checkHintBn: 'Ad name পেস্ট করুন',
        checkHintHi: 'Ad name पेस्ट करें',
        checkHintEn: 'Paste Ad name',
      },
      {
        id: 'primaryText-0',
        section: 'ad',
        metaField: 'Primary text (Option 1)',
        value: plan.adStep.primaryTextVariations[0]?.text ?? '',
        checkHintBn: 'বানান ও অফার ঠিক আছে কিনা পড়ে নিন',
        checkHintHi: 'स्पेलिंग और ऑफर जाँच लें',
        checkHintEn: 'Double-check spelling & offer inside Primary text',
        linkedChecklistIdx: 4,
      },
      {
        id: 'headline-0',
        section: 'ad',
        metaField: 'Headline (Option 1)',
        value: plan.adStep.headlineVariations[0]?.text ?? '',
        checkHintBn: 'হেডলাইনটি কপি করে বসান',
        checkHintHi: 'हेडलाइन कॉपी करें',
        checkHintEn: 'Paste Headline',
      },
      {
        id: 'description-0',
        section: 'ad',
        metaField: 'Description (Option 1)',
        value: plan.adStep.descriptionVariations[0]?.text ?? '',
        checkHintBn: 'সংক্ষিপ্ত ডেসক্রিপশন যোগ করুন',
        checkHintHi: 'छोटा डिस्क्रिप्शन जोड़ें',
        checkHintEn: 'Paste Description',
      },
      {
        id: 'callToAction',
        section: 'ad',
        metaField: 'Call to action',
        value: plan.adStep.callToAction,
        checkHintBn: 'বাটন (Send WhatsApp message / Learn more) মিলিয়ে নিন',
        checkHintHi: 'CTA बटन सही चुनें',
        checkHintEn: 'Match final Call-to-action button',
        linkedChecklistIdx: 5,
      },
    ];
  }, [plan]);

  const isRowVerified = (id: string) => verifiedIds.includes(id);

  // First unchecked row gets the blinking active highlight!
  const activeStepIdx = unifiedRows.findIndex((r) => !isRowVerified(r.id));
  const verifiedCount = unifiedRows.filter((r) => isRowVerified(r.id)).length;
  const totalCount = unifiedRows.length;
  const progressPct = Math.round((verifiedCount / totalCount) * 100);
  const allVerified = verifiedCount >= totalCount;

  const handleVerifyRow = (row: (typeof unifiedRows)[number]) => {
    setVerifiedIds((prev) =>
      prev.includes(row.id) ? prev.filter((x) => x !== row.id) : [...prev, row.id]
    );
    if (
      typeof row.linkedChecklistIdx === 'number' &&
      !verifiedIds.includes(row.id) &&
      !checkedItems.includes(row.linkedChecklistIdx) &&
      row.linkedChecklistIdx < plan.publishStep.prePublishChecklist.length
    ) {
      onToggleCheck(row.linkedChecklistIdx);
    }
  };

  return (
    <div className="left-scrollbar h-full overflow-y-auto bg-transparent p-4 sm:p-6">
      <div className="mx-auto max-w-[1000px] space-y-5">
        {/* Top Hero & Progress Bar */}
        <div className="rounded-2xl border border-white/[0.22] bg-[#0E3B82]/82 p-5 shadow-[0_16px_44px_rgba(4,24,64,0.38)] backdrop-blur-xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-bold text-[#BAE6FD]">
                <Sparkles className="h-3 w-3" />
                <span>
                  {L(
                    'একটাই ফাইনাল চেক ও কপি শিট (ব্লিংকিং বাটনে চাপ দিয়ে ধাপে ধাপে যাচাই করুন)',
                    'एक ही फाइनल चेक और कॉपी शीट (चमकते बटन से क्रम से जाँचें)',
                    'One Simple Verify & Copy Sheet (Follow the blinking button step-by-step)'
                  )}
                </span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold text-white">
                {business.companyName} — {L('পাবলিশ চেকলিস্ট ও যাচাই', 'पब्लिश चेकलिस्ट', 'Publish Checklist & Verify')}
              </h2>
              <p className="mt-1 text-xs text-[#DBEAFE]">
                {L(
                  'যে লাইনটি ব্লিংক করছে, সেটি Meta-তে মিলিয়ে পাশে "✓ ঠিক আছে" ক্লিক করুন—ব্লিংক নিজে থেকেই পরের লাইনে চলে যাবে!',
                  'जो लाइन चमक रही है उसे Meta में मिलाकर "✓ सही है" दबाएं—ब्लिंक अगली लाइन पर चला जाएगा!',
                  'Check the blinking row inside Meta Ads, then click "✓ Done, Next" — the highlight automatically advances.'
                )}
              </p>
            </div>

            <div data-voice-zone="publish-actions" className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
              >
                {copiedAll ? <Check className="h-3.5 w-3.5 text-[#7DD3FC]" /> : <ClipboardList className="h-3.5 w-3.5" />}
                <span>
                  {copiedAll
                    ? L('সব কপি হয়েছে', 'सब कॉपी हो गया', 'Copied All')
                    : L('সম্পূর্ণ প্ল্যান কপি', 'पूरा प्लान कॉपी', 'Copy Full Plan')}
                </span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
              <a
                href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
                target="_blank"
                rel="noopener noreferrer"
                className="canva-wave-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold whitespace-nowrap"
              >
                <span>{L('আসল Meta Ads খুলুন', 'असली Meta Ads खोलें', 'Open Real Meta Ads')}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Live Progress Bar */}
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#DBEAFE]">
              <span>
                {allVerified
                  ? L('🎉 সবকটি ধাপ যাচাই সম্পন্ন! এবার Billing দেখে Publish করুন।', '🎉 सभी स्टेप पूरे! अब Billing देखकर Publish करें।', '🎉 All steps verified! Check Billing below and hit Publish.')
                  : L(`যাচাই অগ্রগতি: ${verifiedCount} / ${totalCount} ধাপ সম্পন্ন`, `प्रगति: ${verifiedCount} / ${totalCount}`, `Verification Progress: ${verifiedCount} / ${totalCount} steps`)}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[#7DD3FC]">{progressPct}%</span>
                {verifiedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setVerifiedIds([])}
                    className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-white/20"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B5BFF] via-[#22A6FF] to-[#38BDF8] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* ONE Unified Blinking Verify + Copy + Simulate Sheet */}
        <div
          data-voice-zone="publish-checklist"
          className="overflow-hidden rounded-2xl border border-white/[0.2] bg-[#0E3B82]/82 backdrop-blur-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.15] px-5 py-3.5">
            <h3 className="text-sm font-bold text-white">
              {L(
                'এক ক্লিকে Copy করুন → Meta-তে মিলান → ব্লিংকিং বাটনে ✓ চাপুন',
                'एक क्लिक में Copy करें → Meta में मिलाएं → चमकते बटन पर ✓ दबाएं',
                'Copy → Match in Meta → Click the blinking ✓ Done button'
              )}
            </h3>
            <button
              type="button"
              onClick={onBackToAd}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] hover:text-white hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{L('Ad এডিটরে ফিরুন', 'Ad एडिटर पर लौटें', 'Back to Ad Editor')}</span>
            </button>
          </div>

          <div className="divide-y divide-white/[0.12]">
            {unifiedRows.map((row, idx) => {
              const verified = isRowVerified(row.id);
              const isActive = idx === activeStepIdx;
              return (
                <div
                  key={row.id}
                  className={`flex flex-col justify-between gap-3 px-5 py-3.5 transition-all sm:flex-row sm:items-center ${
                    verified
                      ? 'bg-[#0EA5E9]/10'
                      : isActive
                        ? 'bg-white/[0.1] ring-1 ring-inset ring-[#38BDF8]/70'
                        : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        verified
                          ? 'bg-[#10B981] text-white'
                          : isActive
                            ? 'bg-gradient-to-br from-[#0B5BFF] to-[#26D6F5] text-white shadow-sm'
                            : 'bg-white/15 text-[#BAE6FD]'
                      }`}
                    >
                      {verified ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-bold ${verified ? 'text-[#BAE6FD] line-through' : 'text-white'}`}>
                          {row.metaField}
                        </span>
                        {isActive && (
                          <span className="meta-blink-pointer rounded-full bg-[#38BDF8] px-2 py-0.5 text-[9.5px] font-extrabold text-[#062447]">
                            {L('এখন এটি যাচাই করুন', 'अभी इसे जाँचें', 'Verify this now')}
                          </span>
                        )}
                      </div>
                      <p className={`mt-0.5 whitespace-pre-line text-xs leading-relaxed ${verified ? 'text-[#93C5FD]' : 'text-[#E0F2FE]'}`}>
                        {row.value}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-[#7DD3FC]">
                        {L(row.checkHintBn, row.checkHintHi, row.checkHintEn)}
                      </p>
                    </div>
                  </div>

                  {/* Action Cluster: Copy + Simulate/Edit + Blinking Verify Button */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2 pl-9 sm:pl-0">
                    <CopyActionButton
                      fieldId={row.id}
                      value={row.value}
                      isCopiedBefore={copiedFieldIds.includes(row.id)}
                      onCopied={onCopied}
                      guideLanguage={guideLanguage}
                      compact
                    />

                    <button
                      type="button"
                      onClick={() => onJumpToStage(row.section)}
                      title="Open this step in simulator"
                      className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#E0F2FE] hover:bg-white/20"
                    >
                      <Play className="h-3 w-3" />
                      <span>{L('সিমুলেশন', 'सिमुलेट', 'Simulate')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleVerifyRow(row)}
                      className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-bold transition-all ${
                        verified
                          ? 'border border-[#34D399]/50 bg-[#10B981]/25 text-[#A7F3D0] hover:bg-[#10B981]/35'
                          : isActive
                            ? 'canva-wave-btn meta-blink-target text-white'
                            : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {verified
                          ? L('ঠিক আছে ✓', 'हो गया ✓', 'Verified ✓')
                          : isActive
                            ? L('ঠিক আছে → পরেরটা', 'सही है → अगला', 'Done → Next')
                            : L('টিক দিন', 'टिक करें', 'Mark Done')}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Final Step Action Bar: Billing Simulator + Start Day 1 Tracker */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.2] bg-[#124899]/80 p-5 backdrop-blur-xl">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <CreditCard className="h-4 w-4 text-[#7DD3FC]" />
                <span>
                  {L(
                    'শেষ ধাপ: Billing ও Add funds সিমুলেশন',
                    'अंतिम स्टेप: Billing और Add funds सिमुलेशन',
                    'Before Publish: Practice Billing & Add Funds'
                  )}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#DBEAFE]">
                {L(
                  'আসল Meta-তে Publish চাপলেই পেমেন্ট মেথড ও Add funds স্ক্রিন আসে—এখান থেকে নিরাপদে প্র্যাকটিস করে নিন।',
                  'Publish दबाते ही Billing स्क्रीन आती है—यहाँ से अभ्यास करें।',
                  'Real Meta prompts for Billing & Add funds immediately after Publish. Practice safely here.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBillingSimOpen(true)}
              className={`inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white ${
                allVerified ? 'canva-wave-btn meta-blink-target' : 'border border-white/25 bg-white/15 hover:bg-white/25'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>{L('Billing & Add Funds সিমুলেটর খুলুন', 'Billing सिम्युलेटर खोलें', 'Open Billing & Add Funds Simulator')}</span>
            </button>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.2] bg-[#124899]/80 p-5 backdrop-blur-xl">
            <div>
              <h3 className="text-sm font-bold text-white">
                {L(
                  'পাবলিশের পর প্রথম ৭২ ঘণ্টায় করণীয়',
                  'पब्लिश के बाद पहले 72 घंटे',
                  'First 72 Hours After Publishing'
                )}
              </h3>
              <ul className="mt-2 space-y-1 text-xs text-[#DBEAFE]">
                {plan.publishStep.first72HoursTips.slice(0, 3).map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-mono-num font-bold text-[#7DD3FC]">{idx + 1}.</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
            {onMarkPublished && (
              <button
                type="button"
                onClick={onMarkPublished}
                className="canva-wave-btn w-full rounded-full px-4 py-2 text-xs font-bold"
              >
                {isPublished
                  ? L('ডেইলি AI ট্র্যাকার খুলুন →', 'डेली AI ट्रैकर खोलें →', 'Open Daily AI Tracker →')
                  : L('পাবলিশ হয়েছে → দিন ১ ট্র্যাকার চালু', 'पब्लिश हो गया → दिन 1 ट्रैकर', 'Published → Start Day 1 Tracker')}
              </button>
            )}
          </div>
        </div>

        {/* Full Step-by-Step Campaign & Custom Audience Preparation Playbook */}
        <CampaignAndAudiencePrepCard
          mode="full"
          business={business}
          plan={plan}
          guideLanguage={guideLanguage}
          completedAudiences={completedAudiences}
          onCopied={onCopied}
          onOpenSetupGuides={onOpenSetupGuides}
          onLaunchSimulator={onLaunchSimulator}
          onLaunchFullPublish={onLaunchFullPublish}
        />
      </div>

      {/* Interactive Billing & Add Funds Simulator */}
      <BillingPaymentsSimulatorModal
        open={billingSimOpen}
        guideLanguage={guideLanguage}
        businessName={business.companyName || 'Your Ad Account'}
        currency={business.currency}
        dailyBudget={business.dailyBudget}
        onClose={() => setBillingSimOpen(false)}
        onConfirmReadyToPublish={() => {
          onMarkPublished?.();
        }}
      />
    </div>
  );
}
