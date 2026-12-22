import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Compass,
  FileSpreadsheet,
  Film,
  Globe,
  Instagram,
  Layers,
  Sparkles,
  ThumbsUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../../types/campaign';
import type { AudienceUseCase, CustomAudienceSourceId } from '../../types/metaSuite';
import { buildCustomAudienceBlueprint } from '../../engine/adsReportingEngine';
import { tr } from '../../data/presets';
import { CopyActionButton } from '../CopyActionButton';

interface CustomAudiencesViewProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  completedIds: string[];
  onToggleComplete: (id: string) => void;
  onAskCoach: (prompt: string) => void;
}

const AUDIENCE_SOURCES: Array<{
  id: CustomAudienceSourceId;
  titleBn: string;
  titleHi: string;
  titleEn: string;
  subBn: string;
  subHi: string;
  subEn: string;
  noWebsiteOk: boolean;
  icon: typeof Users;
}> = [
  {
    id: 'facebook_page',
    titleBn: 'Facebook Page এনগেজার ও মেসেজার',
    titleHi: 'Facebook Page एंगेजर्स व मैसेजर्स',
    titleEn: 'Facebook Page Engagers',
    subBn: 'ওয়েবসাইট ছাড়াই সেরা ওয়ার্ম অডিয়েন্স',
    subHi: 'बिना वेबसाइट के सबसे अच्छी वार्म ऑडियंस',
    subEn: 'Best warm audience with no website needed',
    noWebsiteOk: true,
    icon: ThumbsUp,
  },
  {
    id: 'instagram_account',
    titleBn: 'Instagram অ্যাকাউন্ট এনগেজার',
    titleHi: 'Instagram अकाउंट एंगेजर्स',
    titleEn: 'Instagram Account Engagers',
    subBn: 'প্রোফাইল ভিজিটর, DM ও পোস্ট সেভকারী',
    subHi: 'प्रोफाइल विज़िटर, DM और पोस्ट सेव करने वाले',
    subEn: 'Profile visitors, DM senders & post savers',
    noWebsiteOk: true,
    icon: Instagram,
  },
  {
    id: 'video_viewers',
    titleBn: 'Reels / ভিডিও ভিউয়ার (৫০%+)',
    titleHi: 'Reels / वीडियो व्यूअर्स (50%+)',
    titleEn: 'Video / Reels Viewers (50%+)',
    subBn: 'যারা আপনার ভিডিওর অর্ধেকের বেশি দেখেছে',
    subHi: 'जिन्होंने आपका आधा से ज़्यादा वीडियो देखा',
    subEn: 'High-interest viewers who watched 50%+ of your ad',
    noWebsiteOk: true,
    icon: Film,
  },
  {
    id: 'lead_form',
    titleBn: 'Lead Form ওপেনার / সাবমিটার',
    titleHi: 'Lead Form ओपनर / सबमिटर',
    titleEn: 'Lead Form Openers / Submitters',
    subBn: 'ফর্ম খুলেও সাবমিট করেনি তাদের ফিরিয়ে আনুন',
    subHi: 'फ़ॉर्म खोलकर छोड़ने वालों को वापस लाएं',
    subEn: 'Recover form drop-offs or exclude past leads',
    noWebsiteOk: true,
    icon: FileSpreadsheet,
  },
  {
    id: 'customer_list',
    titleBn: 'কাস্টমার লিস্ট (ফোন / হোয়াটসঅ্যাপ CSV)',
    titleHi: 'कस्टमर लिस्ट (फ़ोन / व्हाट्सऐप CSV)',
    titleEn: 'Customer List (Phone / CSV)',
    subBn: 'আগের ক্রেতাদের বাদ দিন বা Lookalike বানান',
    subHi: 'पुराने ग्राहकों को Exclude करें या Lookalike बनाएं',
    subEn: 'Upload past buyers for Lookalike or Exclusion',
    noWebsiteOk: true,
    icon: Users,
  },
  {
    id: 'website_pixel',
    titleBn: 'ওয়েবসাইট ভিজিটর (Meta Pixel)',
    titleHi: 'वेबसाइट विज़िटर (Meta Pixel)',
    titleEn: 'Website Visitors (Meta Pixel)',
    subBn: 'AddToCart ও Purchase রিটার্গেটিং',
    subHi: 'AddToCart और Purchase रीटार्गेटिंग',
    subEn: 'Retarget visitors & cart abandoners via Pixel',
    noWebsiteOk: false,
    icon: Globe,
  },
];

const RETENTION_OPTIONS = [7, 14, 30, 60, 90, 180];

export function CustomAudiencesView({
  guideLanguage,
  business,
  completedIds,
  onToggleComplete,
  onAskCoach,
}: CustomAudiencesViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [selectedSource, setSelectedSource] = useState<CustomAudienceSourceId>('facebook_page');
  const [retentionDays, setRetentionDays] = useState<number>(30);
  const [useCase, setUseCase] = useState<AudienceUseCase>('retarget_warm');
  const [copiedIds, setCopiedIds] = useState<string[]>([]);

  const countryCode =
    business.currency === 'BDT'
      ? 'BD'
      : business.currency === 'NPR'
        ? 'NP'
        : business.currency === 'USD'
          ? 'US'
          : 'IN';

  const blueprint = useMemo(
    () =>
      buildCustomAudienceBlueprint({
        sourceId: selectedSource,
        companyName: business.companyName || 'MyBrand',
        retentionDays,
        useCase,
        countryCode,
      }),
    [selectedSource, business.companyName, retentionDays, useCase, countryCode]
  );

  const activeSteps = blueprint.stepsEn.map((enStep, idx) =>
    tr(
      guideLanguage,
      blueprint.stepsBn[idx] ?? enStep,
      blueprint.stepsHi[idx] ?? enStep,
      enStep
    )
  );

  const isSourceDone = completedIds.includes(selectedSource);

  return (
    <div className="space-y-6">
      {/* Top Interactive Selector Header */}
      <section data-voice-zone="suite-audiences-sources" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#A5B4FC]">
              {L(
                'Meta Audiences · কাস্টম ও লুকঅ্যালাইক অডিয়েন্স গাইড',
                'Meta Audiences · कस्टम और लुकअलाइक ऑडियंस गाइड',
                'Meta Audiences · Custom & Lookalike Audience Builder Guide'
              )}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC] [text-wrap:balance]">
              {L(
                'কাস্টম অডিয়েন্স (Custom Audience) কীভাবে বানাবেন — ধাপে ধাপে গাইড',
                'कस्टम ऑडियंस (Custom Audience) कैसे बनाएं — चरणबद्ध गाइड',
                'How to Build Custom Audiences in Real Meta Ads Manager'
              )}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              {L(
                'যেকোনো একটি সোর্স বেছে নিন—নিচেই কপি-রেডি নাম ও আসল Meta Audiences-এ ক্লিক করার সম্পূর্ণ গাইড তৈরি হয়ে যাবে।',
                'कोई भी एक सोर्स चुनें—नीचे कॉपी-रेडी नाम और असली Meta Audiences में बनाने की पूरी प्रक्रिया तैयार हो जाएगी।',
                'Choose an audience source below to generate your copy-paste Meta naming convention and exact step-by-step clicks.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-xs tabular-nums text-[#6EE7B7]">
              {completedIds.length}/{AUDIENCE_SOURCES.length}{' '}
              {L('তৈরি হয়েছে', 'तैयार', 'built')}
            </span>
            <a
              href="https://adsmanager.facebook.com/adsmanager/audiences"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/30 bg-[#181447] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] hover:border-[#818CF8] hover:bg-[#231D63] hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{L('Meta Audiences খুলুন', 'Meta Audiences खोलें', 'Open Meta Audiences')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* 6 Source Cards */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCE_SOURCES.map((src) => {
            const Icon = src.icon;
            const active = selectedSource === src.id;
            const done = completedIds.includes(src.id);
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setSelectedSource(src.id)}
                className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[#6366F1] bg-[#1C1757]'
                    : 'border-[#818CF8]/18 bg-[#0D0A2E]/80 hover:border-[#818CF8]/45 hover:bg-[#141040]'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                    active ? 'bg-[#6366F1] text-white' : 'bg-[#181447] text-[#A5B4FC]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-[#F8FAFC]">
                      {L(src.titleBn, src.titleHi, src.titleEn)}
                    </span>
                    {done && <Check className="h-3.5 w-3.5 shrink-0 text-[#6EE7B7]" />}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {L(src.subBn, src.subHi, src.subEn)}
                  </p>
                  <div className="mt-1 text-[11px] font-medium text-[#A5B4FC]">
                    {src.noWebsiteOk
                      ? L('ওয়েবসাইট লাগবে না', 'वेबसाइट ज़रूरी नहीं', 'No website required')
                      : L('Meta Pixel প্রয়োজন', 'Meta Pixel ज़रूरी', 'Requires Meta Pixel')}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Customizer Controls: Retention Days & Use Case */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#818CF8]/18 pt-4">
          <div>
            <div className="text-[11px] font-semibold text-[#94A3B8]">
              {L('কত দিনের ডেটা নেবেন (Retention Window)', 'कितने दिनों का डेटा (Retention)', 'Retention Window (Days)')}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {RETENTION_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setRetentionDays(d)}
                  className={`font-mono rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
                    retentionDays === d
                      ? 'bg-[#6366F1] text-white'
                      : 'border border-[#818CF8]/22 bg-[#0D0A2E] text-[#CBD5E1] hover:bg-[#1B174D]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#94A3B8]">
              {L('এই অডিয়েন্স দিয়ে কী করবেন?', 'इस ऑडियंस का उपयोग कैसे करेंगे?', 'Audience Purpose')}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(
                [
                  {
                    id: 'retarget_warm',
                    label: L('ওয়ার্ম রিটার্গেটিং', 'वार्म रीटार्गेटिंग', 'Retarget Warm Leads'),
                  },
                  {
                    id: 'exclude_buyers',
                    label: L('আগের ক্রেতা/লিড বাদ দিন (Exclude)', 'पुराने ग्राहक Exclude करें', 'Exclude Buyers / Leads'),
                  },
                  {
                    id: 'lookalike_seed',
                    label: L('Lookalike সিড হিসেবে ব্যবহার', 'Lookalike सीड के लिए', 'Seed for Lookalike'),
                  },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUseCase(u.id)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    useCase === u.id
                      ? 'bg-[#10B981] text-[#042F2E]'
                      : 'border border-[#818CF8]/22 bg-[#0D0A2E] text-[#CBD5E1] hover:bg-[#1B174D]'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Generated Blueprint + Step-by-Step Meta Walkthrough */}
      <section data-voice-zone="suite-audiences-steps" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#818CF8]/18 pb-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A5B4FC]">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>{blueprint.whereInMeta}</span>
            </div>
            <h3 className="mt-1 text-base font-bold text-[#F8FAFC]">
              {blueprint.metaSourceLabel} · {blueprint.retentionDays} Days
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onToggleComplete(selectedSource)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              isSourceDone
                ? 'border-[#34D399]/50 bg-[#10B981]/20 text-[#6EE7B7]'
                : 'border-[#818CF8]/30 bg-[#181447] text-[#E0E7FF] hover:bg-[#231D63]'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {isSourceDone
                ? L('Meta-তে বানানো সম্পন্ন', 'Meta में बन चुका है', 'Marked Built in Meta')
                : L('বানানো হলে টিক দিন', 'बनने पर मार्क करें', 'Mark as Created in Meta')}
            </span>
          </button>
        </div>

        {/* Copy-Paste Fields */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg bg-[#0B092A] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#94A3B8]">
                {L('কপি-রেডি Custom Audience নাম', 'कॉपी-रेडी Custom Audience नाम', 'Copy-Paste Custom Audience Name')}
              </span>
              <CopyActionButton
                fieldId={`ca_name_${selectedSource}`}
                value={blueprint.audienceName}
                isCopiedBefore={copiedIds.includes(`ca_name_${selectedSource}`)}
                onCopied={(id) => setCopiedIds((p) => (p.includes(id) ? p : [...p, id]))}
                guideLanguage={guideLanguage}
                compact
              />
            </div>
            <div className="font-mono mt-1.5 break-all text-sm font-semibold text-[#E0E7FF]">
              {blueprint.audienceName}
            </div>
          </div>

          <div className="rounded-lg bg-[#0B092A] p-3.5">
            <div className="text-[11px] font-semibold text-[#94A3B8]">
              {L('Meta-তে যে Event সিলেক্ট করবেন', 'Meta में कौन सा Event चुनें', 'Exact Event to Select in Meta')}
            </div>
            <div className="mt-1.5 text-xs font-semibold leading-relaxed text-[#6EE7B7]">
              {blueprint.recommendedEvent}
            </div>
          </div>
        </div>

        {/* Numbered Click-by-Click Steps */}
        <div className="mt-5">
          <h4 className="text-xs font-bold text-[#E2E8F0]">
            {L(
              'আসল Meta Ads Manager-এ যেভাবে বানাবেন (ধাপে ধাপে):',
              'असली Meta Ads Manager में बनाने के चरण:',
              'Step-by-Step Clicks in Real Meta Ads Manager:'
            )}
          </h4>
          <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#E2E8F0]">
            {activeSteps.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="font-mono flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-[11px] font-bold text-[#C7D2FE]">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* How to attach in Ad Set + Beginner Mistake */}
        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#818CF8]/18 pt-4 md:grid-cols-2">
          <div className="rounded-lg bg-[#0D1E26]/85 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#6EE7B7]">
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>
                {L(
                  'বানানোর পর Ad Set-এ কীভাবে ব্যবহার করবেন',
                  'बनने के बाद Ad Set में कैसे लगाएं',
                  'How to Attach This Inside Your Ad Set'
                )}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
              {L(blueprint.howToUseInAdSetBn, blueprint.howToUseInAdSetHi, blueprint.howToUseInAdSetEn)}
            </p>
          </div>

          <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FCD34D]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{L('নতুনদের সাধারণ ভুল (এড়িয়ে চলুন)', 'शुरुआती गलती से बचें', 'Beginner Mistake to Avoid')}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#FDE68A]">
              {L(blueprint.mistakeToAvoidBn, blueprint.mistakeToAvoidHi, blueprint.mistakeToAvoidEn)}
            </p>
          </div>
        </div>
      </section>

      {/* Lookalike Audience 1% Scaling Guide */}
      <section data-voice-zone="suite-audiences-lookalike" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <UserPlus className="mt-0.5 h-5 w-5 shrink-0 text-[#A5B4FC]" />
            <div>
              <h3 className="text-base font-bold text-[#F8FAFC]">
                {L(
                  'বোনাস: Lookalike Audience (1%) বানিয়ে নতুন ক্রেতা খুঁজুন',
                  'बोनस: Lookalike Audience (1%) बनाकर नए ग्राहक खोजें',
                  'Next Level: Build a 1% Lookalike Audience from Your Custom Audience'
                )}
              </h3>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">
                {L(
                  'আপনার কাস্টম অডিয়েন্সে ১০০+ মানুষ জমলে Meta-কে বলুন ঠিক ওদের মতো দেখতে লাখ লাখ নতুন ক্রেতা খুঁজে দিতে।',
                  'जब कस्टम ऑडियंस में 100+ लोग जुड़ जाएं, तो Meta से बिल्कुल उन्हीं जैसे नए खरीदार ढूंढने को कहें।',
                  'Once your Custom Audience has at least 100 matched people (ideally 500+), let Meta find millions of similar new buyers.'
                )}
              </p>
            </div>
          </div>

          <CopyActionButton
            fieldId={`lal_name_${selectedSource}`}
            value={blueprint.lookalikeName}
            isCopiedBefore={copiedIds.includes(`lal_name_${selectedSource}`)}
            onCopied={(id) => setCopiedIds((p) => (p.includes(id) ? p : [...p, id]))}
            guideLanguage={guideLanguage}
            labelOverride={L('Lookalike নাম কপি', 'Lookalike नाम कॉपी', 'Copy Lookalike Name')}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg bg-[#0B092A] p-3.5">
            <div className="text-xs font-bold text-[#A5B4FC]">1. Select Source</div>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              {L(
                `Audiences → "Create audience" → "Lookalike audience" → Source-এ "${blueprint.audienceName}" বেছে নিন।`,
                `Audiences → "Create audience" → "Lookalike audience" → Source में "${blueprint.audienceName}" चुनें।`,
                `Go to Audiences → "Create audience" → "Lookalike audience" and select "${blueprint.audienceName}" as the source.`
              )}
            </p>
          </div>
          <div className="rounded-lg bg-[#0B092A] p-3.5">
            <div className="text-xs font-bold text-[#A5B4FC]">2. Location & 1% Size</div>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              {L(
                'Audience Location-এ আপনার দেশ দিন এবং Audience Size স্লাইডার 1% রাখুন (সবচেয়ে নির্ভুল ম্যাচ)।',
                'Audience Location में अपना देश चुनें और Audience Size स्लाइडर को 1% पर रखें।',
                'Pick your country under Audience Location and set Audience Size to 1% for the tightest buyer match.'
              )}
            </p>
          </div>
          <div className="rounded-lg bg-[#0B092A] p-3.5">
            <div className="text-xs font-bold text-[#6EE7B7]">3. Copy-Paste Name</div>
            <div className="font-mono mt-1 break-all text-xs font-semibold text-[#E0E7FF]">
              {blueprint.lookalikeName}
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() =>
              onAskCoach(
                L(
                  `আমার ব্যবসা "${business.companyName || 'My Business'}"-এর জন্য প্রথম কোন ২টি Custom Audience বানানো সবচেয়ে ভালো হবে এবং সেগুলো কীভাবে রিটার্গেট করবো?`,
                  `मेरे बिज़नेस "${business.companyName || 'My Business'}" के लिए पहले कौन-सी 2 Custom Audience बनाना सबसे अच्छा रहेगा?`,
                  `For my business "${business.companyName || 'My Business'}", which 2 Custom Audiences should I build first and how should I retarget them?`
                )
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/35 bg-[#1B174D] px-3.5 py-2 text-xs font-semibold text-[#E0E7FF] hover:bg-[#262068]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{L('AI কোচ থেকে অডিয়েন্স সাজেশন নিন', 'AI कोच से ऑडियंस सलाह लें', 'Ask AI Coach Which Audience to Build First')}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
