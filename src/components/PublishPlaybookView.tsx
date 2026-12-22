import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckSquare,
  ClipboardList,
  Download,
  Square,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { CopyActionButton } from './CopyActionButton';
import {
  CampaignAndAudiencePrepCard,
  buildDefaultCampaignSteps,
  buildDefaultCustomAudienceSteps,
} from './CampaignAndAudiencePrepCard';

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
}: PublishPlaybookViewProps) {
  const [copiedAll, setCopiedAll] = useState(false);
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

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

  const completedChecks = checkedItems.length;
  const totalChecks = plan.publishStep.prePublishChecklist.length;

  const masterRows: Array<{
    id: string;
    section: 'objective' | 'campaign' | 'adset' | 'ad';
    metaField: string;
    value: string;
  }> = [
    { id: 'pub-obj', section: 'objective', metaField: 'Campaign Objective', value: plan.objectiveStep.recommendedObjective },
    { id: 'campaignName', section: 'campaign', metaField: 'Campaign name', value: plan.campaignStep.campaignName },
    { id: 'dailyBudget', section: 'campaign', metaField: 'Daily Budget', value: plan.campaignStep.recommendedDailyBudget },
    { id: 'adSetName', section: 'adset', metaField: 'Ad set name', value: plan.adSetStep.adSetName },
    { id: 'conversionLocation', section: 'adset', metaField: 'Conversion location', value: plan.adSetStep.conversionLocation },
    { id: 'locationsAll', section: 'adset', metaField: 'Locations', value: plan.adSetStep.locations.join(', ') },
    { id: 'pub-age', section: 'adset', metaField: 'Age & Gender', value: `${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax} · ${plan.adSetStep.gender}` },
    { id: 'interestsAll', section: 'adset', metaField: 'Detailed targeting keywords', value: plan.adSetStep.detailedTargetingInterests.join(', ') },
    ...(plan.adSetStep.valueRuleSet && plan.adSetStep.valueRuleSet.rules.length > 0
      ? [
          {
            id: 'valueRuleSetName',
            section: 'adset' as const,
            metaField: `Value rules (${plan.adSetStep.valueRuleSet.ruleSetName})`,
            value: plan.adSetStep.valueRuleSet.rules
              .map(
                (r, idx) =>
                  `Rule ${idx + 1}: ${r.criteria.map((c) => `${c.type} = ${c.value}`).join(' + ')} → ${
                    r.bidAdjustmentDirection === 'increase' ? 'Increase bid by' : 'Decrease bid by'
                  } ${r.bidAdjustmentPercent}%`
              )
              .join('\n'),
          },
        ]
      : []),
    { id: 'adName', section: 'ad', metaField: 'Ad name', value: plan.adStep.adName },
    { id: 'primaryText-0', section: 'ad', metaField: 'Primary text (Option 1)', value: plan.adStep.primaryTextVariations[0]?.text ?? '' },
    { id: 'headline-0', section: 'ad', metaField: 'Headline (Option 1)', value: plan.adStep.headlineVariations[0]?.text ?? '' },
    { id: 'description-0', section: 'ad', metaField: 'Description (Option 1)', value: plan.adStep.descriptionVariations[0]?.text ?? '' },
    { id: 'callToAction', section: 'ad', metaField: 'Call to action', value: plan.adStep.callToAction },
  ];

  return (
    <div className="h-full overflow-y-auto bg-transparent p-4 sm:p-6">
      <div className="mx-auto max-w-[1000px] space-y-5">
        {/* Top Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#818CF8]/25 bg-[#110E35]/90 p-5 backdrop-blur-md sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-semibold text-[#6EE7B7]">
              {L(
                'ফাইনাল ধাপ — পাবলিশ করার জন্য প্রস্তুত',
                'अंतिम स्टेप — पब्लिश करने के लिए तैयार',
                'Final Step — Ready to Publish'
              )}
            </div>
            <h2 className="mt-1 text-xl font-bold text-[#F8FAFC]">
              {L(
                `${business.companyName} — মাস্টার কপি-পেস্ট শীট ও চেকলিস্ট`,
                `${business.companyName} — मास्टर कॉपी-पेस्ट शीट और चेकलिस्ट`,
                `${business.companyName} — Master Copy-Paste Sheet & Checklist`
              )}
            </h2>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {L(
                'এখান থেকে প্রতিটি ফিল্ড এক ক্লিকে কপি করে আপনার আসল Meta Ads Manager-এ বসিয়ে সবুজ "Publish" বাটনে ক্লিক করুন।',
                'यहाँ से हर फील्ड एक क्लिक में कॉपी करके असली Meta Ads Manager में पेस्ट करें और हरे "Publish" बटन पर क्लिक करें।',
                'Copy any field below straight into adsmanager.facebook.com, verify your checklist, and hit Publish.'
              )}
            </p>
          </div>

          <div data-voice-zone="publish-actions" className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/28 bg-[#181447] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#221C60] whitespace-nowrap"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <ClipboardList className="h-3.5 w-3.5" />}
              <span>
                {copiedAll
                  ? L('সব কপি হয়েছে', 'सब कॉपी हो गया', 'Copied All')
                  : L('সম্পূর্ণ প্ল্যান কপি', 'पूरा प्लान कॉपी करें', 'Copy Full Plan')}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/28 bg-[#181447] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#221C60] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{L('ডাউনলোড (.TXT)', 'डाउनलोड (.TXT)', 'Download .TXT')}</span>
            </button>
            <a
              href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(22,163,74,0.4)] hover:bg-[#15803D] whitespace-nowrap"
            >
              <span>{L('আসল Meta Ads-এ যান', 'असली Meta Ads खोलें', 'Open Real Meta Ads')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Master Copy Table (Left 8 cols) */}
          <div className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 backdrop-blur-md lg:col-span-8">
            <div className="flex items-center justify-between border-b border-[#818CF8]/18 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                {L('সব ধাপের কপি-রেডি তালিকা', 'सभी स्टेप्स की कॉपी-रेडी लिस्ट', 'All Ready-to-Paste Fields')}
              </h3>
              <button
                type="button"
                onClick={onBackToAd}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A5B4FC] hover:text-white hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{L('Ad এডিটরে ফিরুন', 'Ad एडिटर पर लौटें', 'Back to Ad Editor')}</span>
              </button>
            </div>

            <div className="divide-y divide-[#818CF8]/15">
              {masterRows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-[#F8FAFC]">{row.metaField}</span>
                      <span aria-hidden="true" className="text-[#64748B]">·</span>
                      <button
                        type="button"
                        onClick={() => onJumpToStage(row.section)}
                        className="text-[11px] font-medium text-[#A5B4FC] hover:text-white hover:underline"
                      >
                        {L('এই ধাপে যান', 'इस स्टेप पर जाएं', 'Edit step')}
                      </button>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#CBD5E1]">
                      {row.value}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <CopyActionButton
                      fieldId={row.id}
                      value={row.value}
                      isCopiedBefore={copiedFieldIds.includes(row.id)}
                      onCopied={onCopied}
                      guideLanguage={guideLanguage}
                      compact
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Interactive Pre-Publish Checklist + First 72 Hours Tips */}
          <div className="space-y-4 lg:col-span-4">
            <div
              data-voice-zone="publish-checklist"
              className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  {L('Publish করার আগে চেকলিস্ট', 'Publish से पहले चेकलिस्ट', 'Pre-Publish Checklist')}
                </h3>
                <span className="font-mono-num text-xs font-semibold text-[#6EE7B7]">
                  {completedChecks}/{totalChecks}
                </span>
              </div>

              <div className="mt-3 space-y-2.5">
                {plan.publishStep.prePublishChecklist.map((item, idx) => {
                  const checked = checkedItems.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onToggleCheck(idx)}
                      className="flex w-full items-start gap-2.5 rounded-md p-1.5 text-left text-xs transition-colors hover:bg-[#181447]"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                      )}
                      <span className={checked ? 'text-[#64748B] line-through' : 'text-[#E2E8F0]'}>
                        {item}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 backdrop-blur-md">
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                {L(
                  'পাবলিশের পর প্রথম ৭২ ঘণ্টায় করণীয়',
                  'पब्लिश के बाद पहले 72 घंटों में क्या करें',
                  'First 72 Hours After Publishing'
                )}
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#CBD5E1]">
                {plan.publishStep.first72HoursTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono-num font-bold text-[#A5B4FC]">{idx + 1}.</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Full Step-by-Step Campaign & Custom Audience Preparation Playbook */}
        <div className="mt-5">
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
      </div>
    </div>
  );
}
