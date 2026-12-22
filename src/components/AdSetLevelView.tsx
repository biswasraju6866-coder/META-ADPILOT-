import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  SlidersHorizontal,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
  MetaValueRuleSet,
} from '../types/campaign';
import { tr } from '../data/presets';
import { CopyActionButton } from './CopyActionButton';
import {
  ValueRulesModal,
  buildRecommendedValueRuleSet,
  getValueRulesGuidance,
  normalizeCriteriaType,
} from './ValueRulesModal';
import { CampaignAndAudiencePrepCard } from './CampaignAndAudiencePrepCard';

interface AdSetLevelViewProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  copiedFieldIds: string[];
  completedAudiences?: string[];
  onCopied: (fieldId: string) => void;
  onUpdateAdSetName: (name: string) => void;
  onUpdateValueRuleSet?: (ruleSet: MetaValueRuleSet | undefined) => void;
  onOpenSetupGuides?: (tab: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
  onLaunchSimulator?: (mode: 'campaign' | 'audience', audienceIndex?: number) => void;
  onLaunchFullPublish?: (stage: 'campaign' | 'adset' | 'ad') => void;
}

export function AdSetLevelView({
  business,
  plan,
  guideLanguage,
  copiedFieldIds,
  completedAudiences,
  onCopied,
  onUpdateAdSetName,
  onUpdateValueRuleSet,
  onOpenSetupGuides,
  onLaunchSimulator,
  onLaunchFullPublish,
}: AdSetLevelViewProps) {
  const [valueRulesOpen, setValueRulesOpen] = useState(false);
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const a = plan.adSetStep;
  const ruleSet = a.valueRuleSet;
  const valueRulesAdvice = getValueRulesGuidance(business, plan, guideLanguage);

  const copyPlainText = async (id: string, text: string) => {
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
    onCopied(id);
  };

  return (
    <div className="mx-auto grid max-w-[980px] grid-cols-1 items-start gap-4 lg:grid-cols-12">
      {/* Main Form Column (Left 8 cols) */}
      <div className="space-y-4 lg:col-span-8">
        {/* Card 1: Ad set name */}
        <section
          data-voice-zone="adset-name"
          className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">Ad set name</h3>
            </div>
            <CopyActionButton
              fieldId="adSetName"
              value={a.adSetName}
              isCopiedBefore={copiedFieldIds.includes('adSetName')}
              onCopied={onCopied}
              guideLanguage={guideLanguage}
            />
          </div>

          <input
            type="text"
            value={a.adSetName}
            onChange={(e) => onUpdateAdSetName(e.target.value)}
            className="mt-3 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
          />
        </section>

        {/* Card 2: Conversion */}
        <section
          data-voice-zone="adset-conversion"
          className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Conversion</h3>
          </div>

          <div className="mt-4 space-y-3.5">
            <div>
              <div className="text-xs font-semibold text-[#E2E8F0]">Conversion location</div>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                {L(
                  'আসল Meta Ads-এ ড্রপডাউন থেকে ঠিক নিচের অপশনটি বেছে নিন:',
                  'असली Meta Ads में ड्रॉपडाउन से ठीक नीचे दिया गया विकल्प चुनें:',
                  'Select this exact option in the Meta Ads Conversion location dropdown:'
                )}
              </p>
              <div className="mt-1.5 flex items-center justify-between rounded-lg border border-[#818CF8]/40 bg-[#6366F1]/20 px-3 py-2 text-xs font-semibold text-[#F8FAFC]">
                <span>{a.conversionLocation}</span>
                <CopyActionButton
                  fieldId="conversionLocation"
                  value={a.conversionLocation}
                  isCopiedBefore={copiedFieldIds.includes('conversionLocation')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#E2E8F0]">Facebook Page</div>
              <div className="mt-1.5 flex items-center gap-2.5 rounded-lg border border-[#818CF8]/22 bg-[#161242]/80 px-3 py-2 text-xs font-semibold text-[#F8FAFC]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6366F1] text-[11px] font-bold text-white">
                  {(business.facebookPageName || business.companyName).slice(0, 1)}
                </span>
                <span>{business.facebookPageName || business.companyName}</span>
              </div>
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                {L(
                  'টিপস: প্রথমবার Instant Forms চালালে Meta Lead Ads Terms-এ "Accept" ক্লিক করতে হবে।',
                  'टिप: पहली बार Instant Forms चलाने पर Meta Lead Ads Terms में "Accept" पर क्लिक करना होगा।',
                  'Tip: If using Instant Forms for the first time, click Accept on Meta Lead Ads Terms.'
                )}
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#E2E8F0]">Performance goal</div>
              <div className="mt-1 rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 px-3 py-2 text-xs font-medium text-[#E2E8F0]">
                {a.performanceGoal}
              </div>
            </div>

            {/* Meta Value Rules Section (matches Meta Ads Manager Ad Set > Value rules) */}
            <div
              data-voice-zone="adset-value-rules"
              className="rounded-lg border border-[#818CF8]/28 bg-[#0B092A]/90 p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#A5B4FC]" />
                    <span>Value rules</span>
                    <span className="rounded bg-[#1E1B4B] px-1.5 py-0.5 text-[10px] font-semibold text-[#C7D2FE]">
                      {ruleSet ? `${ruleSet.rules.length}/10 active` : L('ঐচ্ছিক', 'वैकल्पिक', 'Optional')}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-start gap-1.5 rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-2 text-[11px] leading-relaxed text-[#FDE68A]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
                    <div>
                      <div className="font-bold">{valueRulesAdvice.verdictTitle}</div>
                      <div className="mt-0.5 text-[#E2E8F0]">{valueRulesAdvice.verdictReason}</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!ruleSet && onUpdateValueRuleSet && (
                    <button
                      type="button"
                      onClick={() => onUpdateValueRuleSet(buildRecommendedValueRuleSet(business, plan))}
                      className="rounded-md border border-[#34D399]/35 bg-[#10B981]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981] hover:text-[#042F2E] whitespace-nowrap"
                    >
                      {L('নিরাপদ রুল সাজান', 'सुरक्षित रूल भरें', 'Safe Preset')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setValueRulesOpen(true)}
                    className="rounded-md bg-[#6366F1] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#4F46E5] whitespace-nowrap"
                  >
                    {ruleSet
                      ? L('রুল এডিট করুন', 'रूल एडिट करें', 'Edit Value rules')
                      : L('ভ্যালু রুল তৈরি করুন', 'वैल्यू रूल बनाएं', 'Open Value rules')}
                  </button>
                </div>
              </div>

              {/* Explicit Do vs Don't Guide directly visible in Ad Set */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-md border border-[#34D399]/28 bg-[#10B981]/10 p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6EE7B7]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{L('এখানে কী অ্যাড করা উচিত', 'यहाँ क्या ऐड करना चाहिए', 'What TO add here')}</span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[#E2E8F0]">
                    {valueRulesAdvice.whatToAdd.map((tip, idx) => (
                      <li key={idx}>• {tip}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-md border border-[#F87171]/28 bg-[#EF4444]/10 p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FCA5A5]">
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{L('কী একদমই অ্যাড করবেন না', 'क्या बिल्कुल ऐड न करें', 'What NOT to add')}</span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-[#FEE2E2]">
                    {valueRulesAdvice.whatNotToAdd.map((tip, idx) => (
                      <li key={idx}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {ruleSet && ruleSet.rules.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-[#818CF8]/18 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#E0E7FF]">
                      Rule set: <span className="font-mono-num text-[#6EE7B7]">{ruleSet.ruleSetName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CopyActionButton
                        fieldId="valueRuleSetName"
                        value={ruleSet.ruleSetName}
                        isCopiedBefore={copiedFieldIds.includes('valueRuleSetName')}
                        onCopied={onCopied}
                        guideLanguage={guideLanguage}
                        compact
                        labelOverride={L('নাম কপি', 'नाम कॉपी', 'Copy name')}
                      />
                      {onUpdateValueRuleSet && (
                        <button
                          type="button"
                          onClick={() => onUpdateValueRuleSet(undefined)}
                          aria-label="Remove value rule set"
                          className="rounded-md p-1 text-[#94A3B8] hover:bg-[#EF4444]/15 hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {ruleSet.rules.map((r, idx) => (
                      <div key={r.id}>
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#818CF8]/18 bg-[#110E35] px-2.5 py-1.5 text-[11px]">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#F8FAFC]">Rule {idx + 1}:</span>{' '}
                            <span className="text-[#CBD5E1]">
                              {r.criteria
                                .map((c) => `${normalizeCriteriaType(c.type)}: ${c.value}`)
                                .join(' + ')}
                            </span>
                          </div>
                          <span
                            className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              r.bidAdjustmentDirection === 'increase'
                                ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                                : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                            }`}
                          >
                            {r.bidAdjustmentDirection === 'increase' ? 'Increase bid +' : 'Decrease bid -'}
                            {r.bidAdjustmentPercent}%
                          </span>
                        </div>
                        {idx < ruleSet.rules.length - 1 && (
                          <div className="flex justify-center py-1">
                            <span className="rounded border border-[#818CF8]/25 bg-[#161242] px-1.5 py-0.5 text-[9px] font-bold text-[#CBD5E1]">
                              OR
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                    {ruleSet.rules.length >= 2 && (
                      <p className="text-[10.5px] text-[#94A3B8]">
                        {L(
                          'মনে রাখবেন: একাধিক রুল মিলে গেলে Meta শুধু উপরের প্রথম রুলটিই (Rule 1) প্রয়োগ করে।',
                          'ध्यान दें: कई रूल मैच होने पर Meta सिर्फ ऊपर वाला पहला रूल (Rule 1) लागू करता है।',
                          'Note: If a person meets multiple rules, Meta only applies the first applicable rule in the list.'
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card 3: Budget & schedule */}
        <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md sm:p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Budget & schedule</h3>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">Daily Budget</div>
              <div className="font-mono-num mt-1 text-sm font-bold text-[#A5B4FC]">
                {plan.campaignStep.recommendedDailyBudget}
              </div>
            </div>
            <div className="rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">Schedule advice</div>
              <div className="mt-1 text-xs text-[#E2E8F0]">{a.scheduleTip}</div>
            </div>
          </div>
        </section>

        {/* Card 4: Audience Controls & Detailed Targeting */}
        <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md sm:p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Audience controls & Advantage+ audience</h3>
          </div>

          <div className="mt-4 space-y-4">
            {/* Locations */}
            <div data-voice-zone="adset-locations">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                  <MapPin className="h-3.5 w-3.5 text-[#A5B4FC]" />
                  <span>Locations</span>
                </div>
                <CopyActionButton
                  fieldId="locationsAll"
                  value={a.locations.join(', ')}
                  isCopiedBefore={copiedFieldIds.includes('locationsAll')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                  labelOverride={L('সব লোকেশন কপি', 'सभी लोकेशन कॉपी', 'Copy all locations')}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {a.locations.map((loc, idx) => {
                  const id = `loc-${idx}`;
                  const isCopied = copiedFieldIds.includes(id);
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => copyPlainText(id, loc)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isCopied
                          ? 'border-[#34D399]/50 bg-[#10B981]/20 text-[#6EE7B7]'
                          : 'border-[#818CF8]/25 bg-[#161242] text-[#E2E8F0] hover:border-[#818CF8] hover:bg-[#1E1957] hover:text-white'
                      }`}
                    >
                      <span>{loc}</span>
                      {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 opacity-70" />}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8]">{a.locationRadiusTip}</p>
            </div>

            {/* Age, Gender, Languages */}
            <div
              data-voice-zone="adset-demographics"
              className="grid grid-cols-1 gap-3 border-t border-[#818CF8]/18 pt-4 sm:grid-cols-3"
            >
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Age</div>
                <div className="font-mono-num mt-1 text-sm font-bold text-[#F8FAFC]">
                  {a.ageMin} – {a.ageMax}
                </div>
              </div>
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Gender</div>
                <div className="mt-1 text-sm font-bold text-[#F8FAFC]">{a.gender}</div>
              </div>
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#161242]/70 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Languages</div>
                <div className="mt-1 text-xs font-semibold text-[#F8FAFC]">{a.languages}</div>
              </div>
            </div>

            {/* Detailed Targeting Interests */}
            <div data-voice-zone="adset-interests" className="border-t border-[#818CF8]/18 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                    <Users className="h-3.5 w-3.5 text-[#A5B4FC]" />
                    <span>Detailed targeting (Interests, Job titles, Behaviors)</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {L(
                      'যেকোনো কিওয়ার্ডে ক্লিক করলেই কপি হয়ে যাবে—একে একে Meta-র Detailed Targeting সার্চ বক্সে পেস্ট করুন:',
                      'किसी भी कीवर्ड पर क्लिक करते ही कॉपी हो जाएगा—एक-एक करके Meta के Detailed Targeting बॉक्स में पेस्ट करें:',
                      'Click any keyword below to copy and paste it into Meta Detailed Targeting search:'
                    )}
                  </p>
                </div>
                <CopyActionButton
                  fieldId="interestsAll"
                  value={a.detailedTargetingInterests.join(', ')}
                  isCopiedBefore={copiedFieldIds.includes('interestsAll')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                  labelOverride={L('সবগুলো কপি', 'सभी कॉपी करें', 'Copy all')}
                />
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2">
                {a.detailedTargetingInterests.map((interest, idx) => {
                  const id = `interest-${idx}`;
                  const isCopied = copiedFieldIds.includes(id);
                  return (
                    <button
                      key={interest}
                      type="button"
                      onClick={() => copyPlainText(id, interest)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isCopied
                          ? 'border-[#34D399]/50 bg-[#10B981]/20 text-[#6EE7B7]'
                          : 'border-[#818CF8]/28 bg-[#0B092A] text-[#E2E8F0] hover:border-[#818CF8] hover:bg-[#1B174D] hover:text-white'
                      }`}
                    >
                      <span>{interest}</span>
                      {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3 opacity-65" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Card 5: Placements */}
        <section
          data-voice-zone="adset-placements"
          className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Placements</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{a.placements}</p>
        </section>

        {/* Card 6: Step-by-Step Custom, Lookalike & Exclusion Audience Preparation */}
        <CampaignAndAudiencePrepCard
          mode="audience"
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

      {/* Right Column: Estimated Audience Card */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-4 backdrop-blur-md">
          <h4 className="text-xs font-bold text-[#F8FAFC]">Audience definition</h4>
          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">{a.estimatedAudienceNote}</p>

          <div className="mt-4 space-y-2 border-t border-[#818CF8]/18 pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Locations</span>
              <span className="font-mono-num font-semibold text-[#F8FAFC]">{a.locations.length} areas</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Age group</span>
              <span className="font-mono-num font-semibold text-[#F8FAFC]">
                {a.ageMin}–{a.ageMax}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Interest keywords</span>
              <span className="font-mono-num font-semibold text-[#F8FAFC]">
                {a.detailedTargetingInterests.length} ready
              </span>
            </div>
          </div>
        </div>
      </div>
      {valueRulesOpen && (
        <ValueRulesModal
          business={business}
          plan={plan}
          guideLanguage={guideLanguage}
          initialRuleSet={ruleSet}
          onClose={() => setValueRulesOpen(false)}
          onSave={(nextSet) => {
            onUpdateValueRuleSet?.(nextSet);
            setValueRulesOpen(false);
          }}
        />
      )}
    </div>
  );
}
