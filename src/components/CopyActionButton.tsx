import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { UI_COPY } from '../data/presets';

interface CopyActionButtonProps {
  fieldId: string;
  value: string;
  isCopiedBefore: boolean;
  onCopied: (fieldId: string) => void;
  guideLanguage: GuideLanguage;
  compact?: boolean;
  labelOverride?: string;
}

export function CopyActionButton({
  fieldId,
  value,
  isCopiedBefore,
  onCopied,
  guideLanguage,
  compact = false,
  labelOverride,
}: CopyActionButtonProps) {
  const [justCopied, setJustCopied] = useState(false);
  const t = UI_COPY[guideLanguage] ?? UI_COPY.en;

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    onCopied(fieldId);
    setJustCopied(true);
    window.setTimeout(() => setJustCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8] ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
      } ${
        justCopied
          ? 'border-[#10B981] bg-[#10B981] text-white'
          : isCopiedBefore
            ? 'border-[#10B981]/45 bg-[#10B981]/15 text-[#6EE7B7] hover:bg-[#10B981]/25'
            : 'border-[#818CF8]/30 bg-[#1B174D] text-[#E2E8F0] hover:border-[#818CF8] hover:bg-[#241F63] hover:text-white'
      }`}
    >
      {justCopied || isCopiedBefore ? (
        <Check className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{justCopied ? t.copied : labelOverride || (isCopiedBefore ? t.copied : t.copy)}</span>
    </button>
  );
}
