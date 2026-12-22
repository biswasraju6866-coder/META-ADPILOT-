import { Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import type { GuideLanguage, StageId } from '../types/campaign';
import { getNextCopyGuidance } from '../utils/copyGuidance';

interface NextStepGuidanceBannerProps {
  stage: StageId;
  copiedFieldIds: string[];
  guideLanguage: GuideLanguage;
}

export function NextStepGuidanceBanner({
  stage,
  copiedFieldIds,
  guideLanguage,
}: NextStepGuidanceBannerProps) {
  const guidance = getNextCopyGuidance(stage, copiedFieldIds, guideLanguage);
  if (!guidance.message) return null;

  return (
    <div
      className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs transition-all ${
        guidance.stageComplete
          ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#A7F3D0]'
          : 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#FDE68A]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {guidance.stageComplete ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
        ) : (
          <Sparkles className="h-4 w-4 shrink-0 text-[#FBBF24] animate-pulse" />
        )}
        <p className="font-medium leading-relaxed">{guidance.message}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0 rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold">
        <span>
          {guidance.copiedInStage}/{guidance.totalInStage}
        </span>
        {!guidance.stageComplete && <ArrowRight className="h-3 w-3 text-[#FBBF24]" />}
      </div>
    </div>
  );
}
