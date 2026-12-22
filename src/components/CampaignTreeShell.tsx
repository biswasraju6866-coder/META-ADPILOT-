import {
  ChevronRight,
  Folder,
  LayoutGrid,
  SquarePlay,
} from 'lucide-react';
import type { CampaignPlan, GuideLanguage, StageId } from '../types/campaign';
import { tr } from '../data/presets';

interface CampaignTreeShellProps {
  plan: CampaignPlan;
  activeStage: 'campaign' | 'adset' | 'ad';
  guideLanguage: GuideLanguage;
  copiedCount: number;
  totalCopyableFields: number;
  onSelectStage: (stage: StageId) => void;
  onClose: () => void;
  onBack: () => void;
  onNext: () => void;
  children: React.ReactNode;
}

export function CampaignTreeShell({
  plan,
  activeStage,
  guideLanguage,
  copiedCount,
  totalCopyableFields,
  onSelectStage,
  onClose,
  onBack,
  onNext,
  children,
}: CampaignTreeShellProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  return (
    <div className="flex h-full min-h-0 flex-col bg-transparent">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Campaign Hierarchy Tree */}
        <aside
          data-voice-zone="campaign-tree"
          className="hidden w-[224px] shrink-0 flex-col border-r border-[#818CF8]/20 bg-[#0D0A2E]/90 backdrop-blur-md xl:flex"
        >
          <div className="border-b border-[#818CF8]/18 px-3 py-3 text-[11px] font-semibold text-[#94A3B8]">
            {L('ক্যাম্পেইন স্ট্রাকচার (৩টি ধাপ)', 'कैंपेन स्ट्रक्चर (3 लेवल)', 'Campaign Structure (3 Levels)')}
          </div>
          <nav className="flex-1 space-y-1 p-2" aria-label="Campaign structure">
            {/* Level 1: Campaign */}
            <button
              type="button"
              onClick={() => onSelectStage('campaign')}
              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                activeStage === 'campaign'
                  ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF] shadow-[inset_0_0_0_1px_rgba(129,140,248,0.4)]'
                  : 'text-[#CBD5E1] hover:bg-[#181447] hover:text-white'
              }`}
            >
              <Folder className="h-3.5 w-3.5 shrink-0 text-[#A5B4FC]" />
              <span className="truncate">{plan.campaignStep.campaignName}</span>
            </button>

            {/* Level 2: Ad Set */}
            <button
              type="button"
              onClick={() => onSelectStage('adset')}
              className={`flex w-full items-center gap-2 rounded-md py-2 pr-2.5 pl-6 text-left text-xs font-medium transition-colors ${
                activeStage === 'adset'
                  ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF] shadow-[inset_0_0_0_1px_rgba(129,140,248,0.4)]'
                  : 'text-[#CBD5E1] hover:bg-[#181447] hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-[#A5B4FC]" />
              <span className="truncate">{plan.adSetStep.adSetName}</span>
            </button>

            {/* Level 3: Ad */}
            <button
              type="button"
              onClick={() => onSelectStage('ad')}
              className={`flex w-full items-center gap-2 rounded-md py-2 pr-2.5 pl-10 text-left text-xs font-medium transition-colors ${
                activeStage === 'ad'
                  ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF] shadow-[inset_0_0_0_1px_rgba(129,140,248,0.4)]'
                  : 'text-[#CBD5E1] hover:bg-[#181447] hover:text-white'
              }`}
            >
              <SquarePlay className="h-3.5 w-3.5 shrink-0 text-[#A5B4FC]" />
              <span className="truncate">{plan.adStep.adName}</span>
            </button>
          </nav>

          {/* Real Copy Progress Footer inside Tree */}
          <div className="border-t border-[#818CF8]/18 p-3">
            <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
              <span>{L('কপি সম্পন্ন', 'कॉपी पूरा', 'Fields copied')}</span>
              <span className="font-mono-num font-semibold text-[#E2E8F0]">
                {copiedCount}/{totalCopyableFields}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1E1957]">
              <div
                className="h-full rounded-full bg-[#22C55E] transition-all duration-200"
                style={{
                  width: `${Math.min(100, Math.round((copiedCount / Math.max(1, totalCopyableFields)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </aside>

        {/* Main Editor Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Breadcrumb Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#818CF8]/20 bg-[#0E0B30]/85 px-4 py-2.5 backdrop-blur-md">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => onSelectStage('campaign')}
                className={`inline-flex max-w-[190px] items-center gap-1.5 rounded px-2 py-1 font-medium transition-colors ${
                  activeStage === 'campaign'
                    ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF]'
                    : 'text-[#94A3B8] hover:bg-[#181447] hover:text-white'
                }`}
              >
                <Folder className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{plan.campaignStep.campaignName}</span>
              </button>

              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />

              <button
                type="button"
                onClick={() => onSelectStage('adset')}
                className={`inline-flex max-w-[180px] items-center gap-1.5 rounded px-2 py-1 font-medium transition-colors ${
                  activeStage === 'adset'
                    ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF]'
                    : 'text-[#94A3B8] hover:bg-[#181447] hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">1 Ad set</span>
              </button>

              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#64748B]" />

              <button
                type="button"
                onClick={() => onSelectStage('ad')}
                className={`inline-flex max-w-[160px] items-center gap-1.5 rounded px-2 py-1 font-medium transition-colors ${
                  activeStage === 'ad'
                    ? 'bg-[#6366F1]/25 font-semibold text-[#E0E7FF]'
                    : 'text-[#94A3B8] hover:bg-[#181447] hover:text-white'
                }`}
              >
                <SquarePlay className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">1 Ad</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#94A3B8]">
              <span>In draft</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onSelectStage('publish')}
                className="font-semibold text-[#A5B4FC] hover:text-white hover:underline whitespace-nowrap"
              >
                {L('সব কপি শীট দেখুন', 'मास्टर कॉपी शीट', 'Master Copy Sheet')}
              </button>
            </div>
          </div>

          {/* Scrollable Level Form Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">{children}</div>

          {/* Authentic Bottom Action Bar (Close / Back / Next or Publish) */}
          <div className="flex items-center justify-between border-t border-[#818CF8]/20 bg-[#0E0B30]/92 px-4 py-3 backdrop-blur-md">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#818CF8]/25 bg-[#181447] px-4 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#221C60]"
            >
              Close
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="rounded-md border border-[#818CF8]/25 bg-[#181447] px-4 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#221C60]"
              >
                Back
              </button>
              <button
                type="button"
                data-voice-zone={activeStage === 'ad' ? 'ad-publish' : 'campaign-next'}
                onClick={onNext}
                className={`rounded-md px-5 py-2 text-xs font-semibold text-white transition-colors ${
                  activeStage === 'ad'
                    ? 'bg-[#16A34A] shadow-[0_0_18px_rgba(22,163,74,0.4)] hover:bg-[#15803D]'
                    : 'bg-[#6366F1] shadow-[0_0_18px_rgba(99,102,241,0.45)] hover:bg-[#4F46E5]'
                }`}
              >
                {activeStage === 'ad' ? 'Publish' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
