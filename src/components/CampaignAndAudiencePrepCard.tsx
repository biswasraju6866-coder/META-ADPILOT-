import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ListChecks,
  MousePointerClick,
  Play,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AudiencePrepStep,
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
} from '../types/campaign';
import { tr } from '../data/presets';

interface CampaignAndAudiencePrepCardProps {
  mode: 'campaign' | 'audience' | 'full';
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  completedAudiences?: string[];
  onCopied?: (fieldId: string) => void;
  onOpenSetupGuides?: (tab: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
  onLaunchSimulator?: (mode: 'campaign' | 'audience', audienceIndex?: number) => void;
  onLaunchFullPublish?: (stage: 'campaign' | 'adset' | 'ad') => void;
}

function makeSlug(name: string): string {
  const ascii = (name || '').replace(/[^a-zA-Z0-9]+/g, '');
  if (ascii.length >= 3) return ascii.slice(0, 14);
  return 'Brand';
}

export function buildDefaultCampaignSteps(
  business: BusinessProfile,
  plan: CampaignPlan,
  guideLanguage: GuideLanguage
): string[] {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const company = business.companyName || business.facebookPageName || 'Your Brand';
  const obj = plan.objectiveStep.recommendedObjective;
  const c = plan.campaignStep;

  return [
    L(
      `Meta Ads Manager-এ গিয়ে সবুজ "+ Create" বাটনে ক্লিক করুন (পুরনো ক্যাম্পেইন এডিট করবেন না)।`,
      `Meta Ads Manager में हरे "+ Create" बटन पर क्लिक करें।`,
      `Open Meta Ads Manager and click the green "+ Create" button.`
    ),
    L(
      `Buying type "Auction" রেখে Objective "${obj}" সিলেক্ট করুন।`,
      `Objective "${obj}" चुनें और Continue दबाएँ।`,
      `Keep Buying type "${plan.objectiveStep.buyingType}", choose "${obj}", and click Continue.`
    ),
    L(
      `Campaign name বক্সে "${c.campaignName}" পেস্ট করুন।`,
      `Campaign name "${c.campaignName}" पेस्ट करें।`,
      `Paste "${c.campaignName}" into Campaign name for ${company}.`
    ),
    L(
      `Budget: ${c.recommendedDailyBudget} | Special Ad Category: ${c.specialAdCategory}।`,
      `Budget: ${c.recommendedDailyBudget} | Special Ad Category जाँचें।`,
      `Set Budget to ${c.recommendedDailyBudget} and verify ${c.specialAdCategory}.`
    ),
  ];
}

export function buildDefaultCustomAudienceSteps(
  business: BusinessProfile,
  plan: CampaignPlan,
  guideLanguage: GuideLanguage
): AudiencePrepStep[] {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const company = business.companyName || business.facebookPageName || 'Your Brand';
  const slug = makeSlug(company);
  const location = plan.adSetStep.locations.join(', ') || business.targetLocation || 'your area';

  return [
    {
      audienceName: `CA_${slug}_Page_IG_Engagers_30d`,
      audienceType: 'Custom Audience',
      source: `${company} Facebook Page & Instagram`,
      retentionOrPercent: '30 days',
      steps: [
        'Meta Ads Manager → All Tools (≡) → Audiences',
        'Create audience → Custom audience → Facebook Page',
        `Select "${company}" → Everyone who engaged / Sent a message → 30 days → Save`,
      ],
      whyNeeded: L(
        `${location}-এ যারা আগে ${company}-এর পোস্টে লাইক/কমেন্ট/মেসেজ করেছে তাদের আবার অফার দেখাতে।`,
        `${location} के warm लोगों को दोबारा ऑफर दिखाने हेतु।`,
        `Re-engages warm people in ${location} who interacted with ${company}.`
      ),
    },
    {
      audienceName: `CA_${slug}_Video50_30d`,
      audienceType: 'Custom Audience',
      source: `Video views (50% watched) — ${company}`,
      retentionOrPercent: '30 days',
      steps: [
        'Audiences → Create audience → Custom audience → Video',
        'People who have watched at least 50% of your video → 30 days → Save',
      ],
      whyNeeded: L(
        'ভিডিওর অর্ধেক দেখেছেন এমন সিরিয়াস আগ্রহীদের জন্য।',
        'वीडियो 50% देखने वाले गंभीर दर्शकों के लिए।',
        'Captures high-intent video viewers who convert at lower cost.'
      ),
    },
    {
      audienceName: `EXCL_${slug}_Buyers_Joined_90d`,
      audienceType: 'Exclusion Audience',
      source: 'Customer List CSV / Lead Form Submitters',
      retentionOrPercent: '90 days',
      steps: [
        'Audiences → Create audience → Custom audience → Customer list',
        'Upload buyers/members list → Attach inside Ad Set "Exclude"',
      ],
      whyNeeded: L(
        'যারা ইতিমধ্যে কিনেছে বা জয়েন করেছে তাদের টাকা নষ্ট হওয়া আটকাতে।',
        'पुराने ग्राहकों पर बजट बर्बाद होने से रोकने हेतु।',
        'Prevents showing new-customer offers to existing buyers.'
      ),
    },
  ];
}

export function CampaignAndAudiencePrepCard({
  mode,
  business,
  plan,
  guideLanguage,
  completedAudiences = [],
  onCopied,
  onOpenSetupGuides,
  onLaunchSimulator,
  onLaunchFullPublish,
}: CampaignAndAudiencePrepCardProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
    onCopied?.(id);
    window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
  };

  const audienceSteps =
    plan.preparationGuide?.customAudienceSteps &&
    plan.preparationGuide.customAudienceSteps.length > 0
      ? plan.preparationGuide.customAudienceSteps
      : buildDefaultCustomAudienceSteps(business, plan, guideLanguage);

  const automatedRules = plan.preparationGuide?.automatedRules ?? [];

  const showCampaign = mode === 'campaign' || mode === 'full';
  const showAudience = mode === 'audience' || mode === 'full';
  const showRules = mode === 'full' && automatedRules.length > 0;

  return (
    <div className="space-y-4">
      {showCampaign && (
        <section className="rounded-xl border border-[#38BDF8]/35 bg-[#124899]/82 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-[#38BDF8]" />
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  {L(
                    'রিয়েল Meta Ads-এর মতো ক্যাম্পেইন বানানোর লাইভ গাইড',
                    'असली Meta Ads की तरह कैंपेन बनाने का लाइव गाइड',
                    'Interactive Campaign Creation Guide (Real Meta UI)'
                  )}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#CBD5E1]">
                {L(
                  'কোন বাটনে এরপর ক্লিক করতে হবে তা লাল রঙে ব্লিংক করবে (+ Create → Objective → Name → Budget)।',
                  'अगला बटन लाल रंग में ब्लिंक करेगा।',
                  'Follow real blinking buttons step-by-step: + Create → Objective → Name → Budget.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onLaunchFullPublish && (
                <button
                  type="button"
                  onClick={() => onLaunchFullPublish('campaign')}
                  className="meta-blink-target inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#042F2E] shadow-lg hover:bg-[#34D399]"
                >
                  <MousePointerClick className="h-4 w-4" />
                  <span>
                    {L(
                      'সম্পূর্ণ কপি-পেস্ট → Publish গাইড',
                      'पूरा कॉपी-पेस्ट → Publish गाइड',
                      'Full Copy → Publish Guide'
                    )}
                  </span>
                </button>
              )}
              {onLaunchSimulator && (
                <button
                  type="button"
                  onClick={() => onLaunchSimulator('campaign')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#1877F2] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#166FE5]"
                >
                  <MousePointerClick className="h-4 w-4" />
                  <span>
                    {L(
                      'ক্যাম্পেইন সেটআপ সিমুলেটর',
                      'कैंपेन सिम्युलेटर',
                      'Campaign Setup Sim'
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {showAudience && (
        <section className="rounded-xl border border-[#34D399]/38 bg-[#124899]/82 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#34D399]" />
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  {L(
                    'রিয়েল Facebook/Meta-র মতো Custom Audience বানানো ও সেভ করার গাইড',
                    'असली Meta Ads की तरह Custom Audience बनाएँ व Ad Set में जोड़ें',
                    'Interactive Custom Audience Builder (Real Meta Click-by-Click)'
                  )}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#CBD5E1]">
                {L(
                  'All tools → Audiences → Create audience → Source → Save → কোথায় Ad Set-এ যুক্ত করবেন—প্রতিটি বাটন ব্লিংক করবে।',
                  'हर अगला बटन ब्लिंक करेगा और ऑडियंस सेव होकर Ad Set में जुड़ने का तरीका दिखेगा।',
                  'Every next button blinks from All tools → Audiences → Create → Save → exactly where to attach in Ad Set.'
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {onLaunchSimulator && (
                <button
                  type="button"
                  onClick={() => onLaunchSimulator('audience', 0)}
                  className="meta-blink-target inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#042F2E] shadow-lg hover:bg-[#34D399]"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>
                    {L(
                      'ব্লিঙ্কিং অডিয়েন্স গাইড খুলুন',
                      'लाइव ऑडियंस गाइड खोलें',
                      'Launch Blinking Audience Guide'
                    )}
                  </span>
                </button>
              )}
              {onOpenSetupGuides && (
                <button
                  type="button"
                  onClick={() => onOpenSetupGuides('audiences')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/35 bg-[#0E3B82] px-3 py-2 text-xs font-semibold text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{L('গাইড', 'गाइड', 'Cheat Sheet')}</span>
                </button>
              )}
            </div>
          </div>

          {/* Clickable Audience Chips — click any audience to launch the real blinking Meta walkthrough directly for THAT audience! */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {audienceSteps.map((aud, idx) => {
              const id = `aud-chip-${idx}`;
              const isDone = completedAudiences.includes(aud.audienceName);
              const isExclusion = aud.audienceType === 'Exclusion Audience';
              const isLookalike = aud.audienceType === 'Lookalike Audience';
              const badgeClass = isExclusion
                ? 'border-[#F87171]/40 bg-[#EF4444]/15 text-[#FCA5A5]'
                : isLookalike
                  ? 'border-[#38BDF8]/40 bg-[#0EA5E9]/20 text-[#BAE6FD]'
                  : 'border-[#34D399]/40 bg-[#10B981]/15 text-[#6EE7B7]';

              return (
                <div
                  key={`${aud.audienceName}-${idx}`}
                  className="flex flex-col justify-between rounded-lg border border-[#38BDF8]/24 bg-[#0B3C96]/85 p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${badgeClass}`}
                      >
                        {aud.audienceType}
                      </span>
                      {isDone && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#6EE7B7]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Saved
                        </span>
                      )}
                    </div>
                    <div className="mt-2 truncate font-mono text-xs font-bold text-[#F8FAFC]" title={aud.audienceName}>
                      {aud.audienceName}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                      {aud.retentionOrPercent} · {aud.source}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5">
                    {onLaunchSimulator && (
                      <button
                        type="button"
                        onClick={() => onLaunchSimulator('audience', idx)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#1877F2] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#166FE5]"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>
                          {L('ধাপে ধাপে বানান', 'बनाकर দেখें', 'Build Step-by-Step')}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => copyText(id, aud.audienceName)}
                      aria-label="Copy audience name"
                      className="inline-flex items-center justify-center rounded-md border border-[#38BDF8]/35 bg-[#0E3B82] p-1.5 text-[#E0F7FA] hover:bg-[#0EA5E9] hover:text-white"
                    >
                      {copiedId === id ? (
                        <Check className="h-3.5 w-3.5 text-[#6EE7B7]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showRules && (
        <section className="rounded-xl border border-[#F59E0B]/30 bg-[#124899]/82 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#FBBF24]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              {L(
                'প্রস্তাবিত Automated Rules (বাজেট সুরক্ষার জন্য)',
                'सुझाए गए Automated Rules (बजट सुरक्षा)',
                'Recommended Meta Automated Rules'
              )}
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {automatedRules.map((rule, idx) => (
              <div
                key={`${rule.ruleName}-${idx}`}
                className="rounded-lg border border-[#F59E0B]/25 bg-[#0B3C96]/85 p-3 text-xs"
              >
                <div className="font-bold text-[#FDE68A]">{rule.ruleName}</div>
                <div className="mt-0.5 text-[10.5px] text-[#94A3B8]">
                  Level: {rule.level} · {rule.schedule}
                </div>
                <div className="mt-1.5 text-[#E2E8F0]">
                  <strong>If:</strong> {rule.condition}
                </div>
                <div className="mt-0.5 text-[#6EE7B7]">
                  <strong>Then:</strong> {rule.action}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
