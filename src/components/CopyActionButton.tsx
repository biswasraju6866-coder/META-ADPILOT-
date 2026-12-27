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
    window.setTimeout(() => setJustCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={isCopiedBefore ? 'Copied earlier — click to copy again' : 'Copy text'}
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
      } ${
        justCopied
          ? 'border-[#10B981] bg-[#10B981] text-white'
          : isCopiedBefore
            ? 'border-[#10B981]/55 bg-[#0E3B82] text-[#E0F2FE] hover:border-[#38BDF8] hover:bg-[#1D6CE0] hover:text-white'
            : 'border-[#38BDF8]/40 bg-[#0E3B82] text-[#F8FAFC] hover:border-[#38BDF8] hover:bg-[#185AC0] hover:text-white'
      }`}
    >
      {justCopied ? (
        <Check className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{justCopied ? t.copied : labelOverride || t.copy}</span>
    </button>
  );
}
