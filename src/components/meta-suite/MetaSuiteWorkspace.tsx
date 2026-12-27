import { BarChart2, CreditCard, Flame, SlidersHorizontal, Users } from 'lucide-react';
import type { BusinessProfile, CurrencyCode, GuideLanguage } from '../../types/campaign';
import type {
  AdsReportRowInput,
  AdsReportSummary,
  AiReportReview,
  MetaSuiteTab,
  SavedReachPlan,
} from '../../types/metaSuite';
import { tr } from '../../data/presets';
import { AdsReportingView } from './AdsReportingView';
import { CustomAudiencesView } from './CustomAudiencesView';
import { ReachPlannerView } from './ReachPlannerView';
import { AdvertisingSettingsView } from './AdvertisingSettingsView';
import { BillingPaymentsView } from './BillingPaymentsView';

interface MetaSuiteWorkspaceProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  activeTab: MetaSuiteTab;
  onTabChange: (tab: MetaSuiteTab) => void;
  // Ads Reporting state
  reportRows: AdsReportRowInput[];
  onReportRowsChange: (rows: AdsReportRowInput[]) => void;
  reportCurrency: CurrencyCode;
  onReportCurrencyChange: (currency: CurrencyCode) => void;
  targetCpl: string;
  onTargetCplChange: (val: string) => void;
  reportSummary: AdsReportSummary;
  aiReportReview: AiReportReview | null;
  onAiReportReviewChange: (review: AiReportReview | null) => void;
  // Reach Planner (Super Burst) state
  reachPlans: SavedReachPlan[];
  onReachPlansChange: (plans: SavedReachPlan[]) => void;
  completedReachStepIds: string[];
  onToggleReachStepComplete: (id: string) => void;
  // Checklists
  completedAudienceIds: string[];
  onToggleAudienceComplete: (id: string) => void;
  completedSettingIds: string[];
  onToggleSettingComplete: (id: string) => void;
  completedBillingIds: string[];
  onToggleBillingComplete: (id: string) => void;
  // Coach integration
  onAskCoach: (prompt: string) => void;
  onCreateCampaignFromReport?: (mode: 'retargeting' | 'lookalike' | 'scale', summaryText: string) => void;
}

export function MetaSuiteWorkspace({
  guideLanguage,
  business,
  activeTab,
  onTabChange,
  reportRows,
  onReportRowsChange,
  reportCurrency,
  onReportCurrencyChange,
  targetCpl,
  onTargetCplChange,
  reportSummary,
  aiReportReview,
  onAiReportReviewChange,
  reachPlans,
  onReachPlansChange,
  completedReachStepIds,
  onToggleReachStepComplete,
  completedAudienceIds,
  onToggleAudienceComplete,
  completedSettingIds,
  onToggleSettingComplete,
  completedBillingIds,
  onToggleBillingComplete,
  onAskCoach,
  onCreateCampaignFromReport,
}: MetaSuiteWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const tabs: Array<{
    id: MetaSuiteTab;
    label: string;
    icon: typeof BarChart2;
  }> = [
    {
      id: 'reporting',
      label: L('অ্যাডস রিপোর্টিং ও অডিট', 'ऐड्स रिपोर्टिंग व ऑडिट', 'Ads Reporting & Audit'),
      icon: BarChart2,
    },
    {
      id: 'audiences',
      label: L('কাস্টম অডিয়েন্স', 'कस्टम ऑडियंस', 'Custom Audiences'),
      icon: Users,
    },
    {
      id: 'reach_planner',
      label: L('রিচ প্ল্যানার · সুপার বার্স্ট', 'रीच प्लानर · सुपर बर्स्ट', 'Reach Planner · Super Burst'),
      icon: Flame,
    },
    {
      id: 'settings',
      label: L('অ্যাডভার্টাইজিং সেটিংস', 'एडवरटाइजिंग सेटिंग्स', 'Advertising Settings'),
      icon: SlidersHorizontal,
    },
    {
      id: 'billing',
      label: L('বিলিং অ্যান্ড পেমেন্টস', 'बिलिंग व पेमेंट्स', 'Billing & Payments'),
      icon: CreditCard,
    },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Workspace Sub-Navigation */}
      <div className="flex flex-col gap-4 border-b border-[#38BDF8]/20 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#7DD3FC]">
            {L(
              'মেটা অ্যাডস অল-টুলস গাইড হাব (সব টুল একসাথে)',
              'मेटा ऐड्स ऑल-टूल्स गाइड हब',
              'Meta Ads Manager All-Tools Guided Hub'
            )}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [text-wrap:balance]">
            {activeTab === 'reporting'
              ? L('অ্যাডস রিপোর্টিং ও পারফরম্যান্স অডিট', 'ऐड्स रिपोर्टिंग व प्रदर्शन ऑडिट', 'Ads Reporting & Performance Audit')
              : activeTab === 'audiences'
                ? L('কাস্টম ও লুকঅ্যালাইক অডিয়েন্স', 'कस्टम व लुकअलाइक ऑडियंस', 'Custom & Lookalike Audiences')
                : activeTab === 'reach_planner'
                  ? L('রিচ প্ল্যানার — অ্যাডস সুপার বার্স্ট', 'रीच प्लानर — ऐड्स सुपर बर्स्ट', 'Reach Planner — Ads Super Burst')
                  : activeTab === 'settings'
                    ? L('অ্যাডভার্টাইজিং সেটিংস গাইড', 'एडवरटाइजिंग सेटिंग्स गाइड', 'Advertising Settings Guide')
                    : L('বিলিং অ্যান্ড পেমেন্টস গাইড', 'बिलिंग व पेमेंट्स गाइड', 'Billing & Payments Guide')}
          </h1>
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
            {L(
              'আসল Meta Ads Manager-এর প্রতিটি টুল (Ads Reporting, Audiences, Reach Planner Super Burst, Advertising Settings, Billing & Payments) ধাপে ধাপে দেখে সেটআপ করুন।',
              'असली Meta Ads Manager के हर टूल (Ads Reporting, Audiences, Reach Planner Super Burst, Advertising Settings, Billing & Payments) को चरणबद्ध तरीके से सेटअप करें।',
              'Step-by-step interactive guides for every Meta Ads Manager tool — export & audit Ads Reporting, build Custom Audiences, forecast Ads Super Burst Reach Plans, configure Advertising Settings, and set up Billing & Payments.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Meta Ads tools sections"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-white/[0.16] bg-[#0B3C96]/88 p-1 self-start"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0EA5E9] text-white'
                    : 'text-[#CBD5E1] hover:bg-[#1D6CE0] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tool Panel */}
      <div className="mt-6">
        {activeTab === 'reporting' && (
          <AdsReportingView
            guideLanguage={guideLanguage}
            business={business}
            rows={reportRows}
            onRowsChange={onReportRowsChange}
            currency={reportCurrency}
            onCurrencyChange={onReportCurrencyChange}
            targetCpl={targetCpl}
            onTargetCplChange={onTargetCplChange}
            summary={reportSummary}
            aiReview={aiReportReview}
            onAiReviewChange={onAiReportReviewChange}
            onAskCoach={onAskCoach}
            onCreateCampaignFromReport={onCreateCampaignFromReport}
          />
        )}

        {activeTab === 'audiences' && (
          <CustomAudiencesView
            guideLanguage={guideLanguage}
            business={business}
            completedIds={completedAudienceIds}
            onToggleComplete={onToggleAudienceComplete}
            onAskCoach={onAskCoach}
          />
        )}

        {activeTab === 'reach_planner' && (
          <ReachPlannerView
            guideLanguage={guideLanguage}
            business={business}
            plans={reachPlans}
            onPlansChange={onReachPlansChange}
            completedStepIds={completedReachStepIds}
            onToggleStepComplete={onToggleReachStepComplete}
            onAskCoach={onAskCoach}
          />
        )}

        {activeTab === 'settings' && (
          <AdvertisingSettingsView
            guideLanguage={guideLanguage}
            business={business}
            completedIds={completedSettingIds}
            onToggleComplete={onToggleSettingComplete}
            onAskCoach={onAskCoach}
          />
        )}

        {activeTab === 'billing' && (
          <BillingPaymentsView
            guideLanguage={guideLanguage}
            business={business}
            completedIds={completedBillingIds}
            onToggleComplete={onToggleBillingComplete}
            onAskCoach={onAskCoach}
          />
        )}
      </div>
    </div>
  );
}
