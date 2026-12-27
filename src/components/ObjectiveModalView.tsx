import { useState } from 'react';
import {
  CheckCircle2,
  Filter,
  Info,
  Megaphone,
  MessageSquare,
  MousePointerClick,
  ShoppingBag,
  Smartphone,
  X,
} from 'lucide-react';
import type { CampaignPlan, GuideLanguage, MetaObjectiveId } from '../types/campaign';
import { META_OBJECTIVES, UI_COPY, tr } from '../data/presets';

interface ObjectiveModalViewProps {
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  onCancel: () => void;
  onContinue: (chosenObjective: MetaObjectiveId) => void;
}

const OBJECTIVE_ICONS: Record<MetaObjectiveId, typeof Megaphone> = {
  Awareness: Megaphone,
  Traffic: MousePointerClick,
  Engagement: MessageSquare,
  Leads: Filter,
  'App promotion': Smartphone,
  Sales: ShoppingBag,
};

export function ObjectiveModalView({
  plan,
  guideLanguage,
  onCancel,
  onContinue,
}: ObjectiveModalViewProps) {
  const recommended = plan.objectiveStep.recommendedObjective;
  const [selectedObjective, setSelectedObjective] = useState<MetaObjectiveId>(recommended);
  const [buyingType, setBuyingType] = useState<'Auction' | 'Reservation'>(
    plan.objectiveStep.buyingType
  );

  const t = UI_COPY[guideLanguage] ?? UI_COPY.en;
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const currentMeta = META_OBJECTIVES.find((o) => o.id === selectedObjective) ?? META_OBJECTIVES[3];
  const SelectedIcon = OBJECTIVE_ICONS[selectedObjective] ?? OBJECTIVE_ICONS.Leads;
  const isRecommendedSelected = selectedObjective === recommended;

  return (
    <div className="flex min-h-full items-center justify-center bg-[#0B3C96]/70 p-4 backdrop-blur-xs sm:p-6">
      {/* Authentic Meta "Create new campaign" Dialog in Midnight-Indigo Glass */}
      <div className="w-full max-w-[740px] overflow-hidden rounded-2xl border border-[#818CF8]/30 bg-[#0E3B82] shadow-[0_24px_64px_rgba(3,2,18,0.85)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#818CF8]/20 px-5 py-3.5">
          <div className="rounded-md bg-[#6366F1]/25 px-3 py-1.5 text-xs font-semibold text-[#E0E7FF]">
            Create new campaign
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#185AC0] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6">
          {/* Buying Type */}
          <div data-voice-zone="objective-buying-type">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#F8FAFC]">
              <span>Choose a buying type</span>
              <Info className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span className="ml-auto text-[11px] font-medium text-[#A5B4FC]">
                {L('এজেন্ট সাজেশন: Auction রাখুন', 'एजेंट सुझाव: Auction ही रखें', 'Agent recommends: Keep Auction')}
              </span>
            </label>
            <select
              value={buyingType}
              onChange={(e) => setBuyingType(e.target.value as 'Auction' | 'Reservation')}
              className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
            >
              <option value="Auction">Auction</option>
              <option value="Reservation">Reservation</option>
            </select>
          </div>

          {/* Choose a campaign objective */}
          <div className="mt-5">
            <h3 className="mb-3 text-sm font-bold text-[#F8FAFC]">Choose a campaign objective</h3>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
              {/* Left Radio List */}
              <div className="space-y-1.5 md:col-span-6" data-voice-zone="objective-list">
                {META_OBJECTIVES.map((obj) => {
                  const Icon = OBJECTIVE_ICONS[obj.id];
                  const isSelected = selectedObjective === obj.id;
                  const isRec = obj.id === recommended;

                  return (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => setSelectedObjective(obj.id)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8] ${
                        isSelected
                          ? 'border-[#818CF8] bg-[#6366F1]/25 shadow-[0_0_16px_rgba(99,102,241,0.3)]'
                          : isRec
                            ? 'border-[#34D399]/40 bg-[#10B981]/12 hover:bg-[#10B981]/20'
                            : 'border-transparent bg-[#124899]/50 hover:border-[#818CF8]/25 hover:bg-[#185AC0]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          isSelected ? 'border-[#A5B4FC]' : 'border-[#64748B]'
                        }`}
                      >
                        {isSelected && <span className="h-2 w-2 rounded-full bg-[#A5B4FC]" />}
                      </span>

                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                          isSelected
                            ? 'bg-[#6366F1] text-white'
                            : 'bg-[#185AC0] text-[#C7D2FE]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#F8FAFC]">{obj.title}</span>
                          {isRec && (
                            <span className="text-[11px] font-semibold text-[#6EE7B7]">
                              {t.recommendedBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Preview Pane matching Meta's modal */}
              <div className="flex flex-col justify-between rounded-xl border border-[#818CF8]/22 bg-[#124899]/80 p-4 md:col-span-6">
                <div>
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-[#6366F1]/25 text-[#A5B4FC] shadow-[0_0_24px_rgba(99,102,241,0.35)]">
                    <SelectedIcon className="h-8 w-8" />
                  </div>
                  <h4 className="text-sm font-bold text-[#F8FAFC]">{currentMeta.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                    {currentMeta.description}
                  </p>

                  <div className="mt-3">
                    <div className="text-xs font-semibold text-[#E2E8F0]">Good for:</div>
                    <div className="mt-1.5 text-xs text-[#94A3B8]">
                      {currentMeta.goodFor.join(' · ')}
                    </div>
                  </div>
                </div>

                {/* Agent Tailored Rationale Box */}
                <div className="mt-4 border-t border-[#818CF8]/20 pt-3">
                  {isRecommendedSelected ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#6EE7B7]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {L(
                            `আপনার ব্যবসার জন্য "${recommended}" সেরা পছন্দ`,
                            `आपके बिज़नेस के लिए "${recommended}" सबसे सही विकल्प है`,
                            `"${recommended}" is the best fit for your business`
                          )}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#E2E8F0]">
                        {plan.objectiveStep.whyThisObjective}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs leading-relaxed text-[#FDE68A]">
                        {L(
                          `এজেন্ট আপনার লক্ষ্য অনুযায়ী "${recommended}" সাজেস্ট করেছে। তবে আপনি চাইলে এটিও দেখে নিতে পারেন।`,
                          `एजेंट ने आपके लक्ष्य के अनुसार "${recommended}" सुझाया है। आप चाहें तो इसे भी देख सकते हैं।`,
                          `Based on your business goal, the Agent recommends "${recommended}".`
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSelectedObjective(recommended)}
                        className="text-xs font-semibold text-[#A5B4FC] hover:text-white hover:underline"
                      >
                        {L(
                          `"${recommended}" সিলেক্ট করুন (প্রস্তাবিত)`,
                          `"${recommended}" चुनें (सुझाया गया)`,
                          `Switch back to "${recommended}"`
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-[#818CF8]/20 bg-[#0B3C96] px-5 py-3.5">
          <span className="text-xs text-[#94A3B8]">
            {L(
              'রিয়েল Meta Ads-এও একই অপশন বেছে নিয়ে "Continue" ক্লিক করুন',
              'असली Meta Ads में भी यही ऑब्जेक्टिव चुनकर "Continue" पर क्लिक करें',
              'Select the same objective in real Meta Ads, then click Continue'
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border border-[#818CF8]/28 bg-[#185AC0] px-4 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#185AC0]"
            >
              Cancel
            </button>
            <button
              type="button"
              data-voice-zone="objective-continue"
              onClick={() => onContinue(selectedObjective)}
              className="rounded-md bg-[#6366F1] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(99,102,241,0.45)] transition-colors hover:bg-[#4F46E5]"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
