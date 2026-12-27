import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { CopyActionButton } from './CopyActionButton';
import { CampaignAndAudiencePrepCard } from './CampaignAndAudiencePrepCard';

interface CampaignLevelViewProps {
  business?: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  copiedFieldIds: string[];
  onCopied: (fieldId: string) => void;
  onUpdateCampaignName: (name: string) => void;
  onToggleAdvantageBudget: (enabled: boolean) => void;
  onOpenSetupGuides?: (tab: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
  onLaunchSimulator?: (mode: 'campaign' | 'audience', audienceIndex?: number) => void;
  onLaunchFullPublish?: (stage: 'campaign' | 'adset' | 'ad') => void;
}

export function CampaignLevelView({
  business,
  plan,
  guideLanguage,
  copiedFieldIds,
  onCopied,
  onUpdateCampaignName,
  onToggleAdvantageBudget,
  onOpenSetupGuides,
  onLaunchSimulator,
  onLaunchFullPublish,
}: CampaignLevelViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const c = plan.campaignStep;
  const hasSpecialCategory =
    c.specialAdCategory &&
    !c.specialAdCategory.toLowerCase().startsWith('none');

  return (
    <div className="mx-auto grid max-w-[980px] grid-cols-1 items-start gap-4 lg:grid-cols-12">
      {/* Main Meta Form Cards (Left 8 cols) */}
      <div className="space-y-4 lg:col-span-8">
        {/* Card 1: Campaign name */}
        <section
          data-voice-zone="campaign-name"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">Campaign name</h3>
            </div>
            <CopyActionButton
              fieldId="campaignName"
              value={c.campaignName}
              isCopiedBefore={copiedFieldIds.includes('campaignName')}
              onCopied={onCopied}
              guideLanguage={guideLanguage}
            />
          </div>

          <input
            type="text"
            value={c.campaignName}
            onChange={(e) => onUpdateCampaignName(e.target.value)}
            className="mt-3 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
          />
          <p className="mt-2 text-xs text-[#94A3B8]">
            {L(
              'আসল Meta Ads-এ "Campaign name" বক্সে এই নামটি কপি করে পেস্ট করুন। এতে পরে রিপোর্ট বুঝতে সহজ হবে।',
              'असली Meta Ads में "Campaign name" बॉक्स में इसे कॉपी करके पेस्ट करें।',
              'Paste this into the "Campaign name" box in real Meta Ads Manager for clean tracking.'
            )}
          </p>
        </section>

        {/* Card 2: Campaign details */}
        <section
          data-voice-zone="campaign-details"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Campaign details</h3>
          </div>

          <div className="mt-4 divide-y divide-[#818CF8]/18">
            <div className="flex items-center justify-between py-2.5 first:pt-0">
              <div>
                <div className="text-xs font-semibold text-[#E2E8F0]">Buying type</div>
                <div className="mt-0.5 text-xs text-[#94A3B8]">{plan.objectiveStep.buyingType}</div>
              </div>
              <span className="text-xs font-medium text-[#6EE7B7]">
                {L('এটাই রাখুন', 'यही रखें', 'Keep default')}
              </span>
            </div>

            <div className="flex items-center justify-between py-2.5">
              <div>
                <div className="flex items-center gap-1 text-xs font-semibold text-[#E2E8F0]">
                  <span>Campaign objective</span>
                  <Info className="h-3.5 w-3.5 text-[#94A3B8]" />
                </div>
                <div className="mt-0.5 text-xs text-[#94A3B8]">
                  {plan.objectiveStep.recommendedObjective}
                </div>
              </div>
              <span className="text-xs font-medium text-[#A5B4FC]">
                {L('আগের ধাপে নির্বাচিত', 'पिछले स्टेप में चुना गया', 'Selected in Step 2')}
              </span>
            </div>

            <div className="pt-3">
              <div className="text-xs font-semibold text-[#E2E8F0]">Special Ad Categories</div>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{c.specialAdCategory}</p>
              {hasSpecialCategory && (
                <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-3 py-2 text-xs text-[#FDE68A]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                  <span>
                    {L(
                      'গুরুত্বপূর্ণ: আপনার ব্যবসা চাকরি/হাউজিং/লোন সম্পর্কিত হলে Meta Ads-এ অবশ্যই সঠিক Special Ad Category সিলেক্ট করবেন, নাহলে অ্যাড রিজেক্ট হতে পারে।',
                      'महत्वपूर्ण: यदि आपका बिज़नेस नौकरी/हाउसिंग/लोन से जुड़ा है, तो Meta Ads में सही Special Ad Category ज़रूर चुनें, वरना ऐड रिजेक्ट हो सकता है।',
                      'Important: Declare the matching Special Ad Category in Meta Ads Manager to avoid ad rejection.'
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card 3: Budget */}
        <section
          data-voice-zone="campaign-budget"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">Budget</h3>
            </div>
            <CopyActionButton
              fieldId="dailyBudget"
              value={c.recommendedDailyBudget}
              isCopiedBefore={copiedFieldIds.includes('dailyBudget')}
              onCopied={onCopied}
              guideLanguage={guideLanguage}
            />
          </div>

          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-lg border border-[#818CF8]/20 bg-[#124899]/80 px-3.5 py-3">
              <div>
                <div className="text-xs font-semibold text-[#F8FAFC]">
                  Advantage+ campaign budget (CBO)
                </div>
                <div className="mt-0.5 text-xs text-[#CBD5E1]">
                  {c.advantagePlusBudgetOn
                    ? L(
                        'এজেন্ট সাজেশন: এটি ON রাখুন যাতে Meta স্বয়ংক্রিয়ভাবে সেরা অ্যাড সেটে বাজেট খরচ করে।',
                        'एजेंट सुझाव: इसे ON रखें ताकि Meta अपने-आप सही जगह बजट खर्च करे।',
                        'Agent recommends turning this ON so Meta optimizes spend automatically.'
                      )
                    : L(
                        'এজেন্ট সাজেশন: এটি OFF রাখুন এবং পরের ধাপে (Ad Set-এ) বাজেট সেট করুন।',
                        'एजेंट सुझाव: इसे OFF रखें और अगले स्टेप (Ad Set) में बजट सेट करें।',
                        'Agent recommends keeping this OFF and setting your budget in the Ad Set step.'
                      )}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={c.advantagePlusBudgetOn}
                aria-label="Toggle Advantage+ campaign budget"
                onClick={() => onToggleAdvantageBudget(!c.advantagePlusBudgetOn)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  c.advantagePlusBudgetOn ? 'bg-[#6366F1]' : 'bg-[#334155]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    c.advantagePlusBudgetOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/65 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Budget strategy</div>
                <div className="mt-1 text-xs font-semibold text-[#F8FAFC]">{c.budgetStrategy}</div>
              </div>

              <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/65 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Recommended daily amount</div>
                <div className="font-mono-num mt-1 text-sm font-bold text-[#A5B4FC]">
                  {c.recommendedDailyBudget}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#CBD5E1]">
              <span className="font-semibold text-[#F8FAFC]">Bid strategy:</span> {c.bidStrategy}
            </div>
          </div>
        </section>

        {/* Step-by-Step How to Prepare This Campaign in Meta Ads Manager */}
        <CampaignAndAudiencePrepCard
          mode="campaign"
          business={
            business ?? {
              companyName: '',
              facebookPageName: '',
              productOrService: '',
              keyOffer: '',
              targetAudience: '',
              targetLocation: '',
              goal: 'leads',
              dailyBudget: 500,
              currency: 'INR',
              websiteOrPhone: '',
              adCopyLanguage: guideLanguage,
              guideLanguage,
            }
          }
          plan={plan}
          guideLanguage={guideLanguage}
          onCopied={onCopied}
          onOpenSetupGuides={onOpenSetupGuides}
          onLaunchSimulator={onLaunchSimulator}
          onLaunchFullPublish={onLaunchFullPublish}
        />
      </div>

      {/* Right Column Summary Card */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md">
          <h4 className="text-xs font-bold text-[#F8FAFC]">
            {L('ক্যাম্পেইন লেভেল সারাংশ', 'कैंपेन लेवल सारांश', 'Campaign Level Summary')}
          </h4>
          <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{plan.summary}</p>
          <div className="mt-3 space-y-2 border-t border-[#818CF8]/18 pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Objective</span>
              <span className="font-semibold text-[#F8FAFC]">
                {plan.objectiveStep.recommendedObjective}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Daily Budget</span>
              <span className="font-mono-num font-semibold text-[#F8FAFC]">
                {c.recommendedDailyBudget}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Advantage+ Budget</span>
              <span className="font-semibold text-[#6EE7B7]">
                {c.advantagePlusBudgetOn ? 'On' : 'Off (Ad Set level)'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
