import { Globe } from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { FOREIGN_LANGUAGES, INDIAN_LANGUAGES } from '../data/languages';

interface LanguageSelectorProps {
  value: GuideLanguage;
  onChange: (lang: GuideLanguage) => void;
  compact?: boolean;
  ariaLabel?: string;
}

export function LanguageSelector({
  value,
  onChange,
  compact = false,
  ariaLabel = 'Select language',
}: LanguageSelectorProps) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border border-[#818CF8]/30 bg-[#110E35]/95 transition-colors focus-within:border-[#818CF8] ${
        compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      }`}
    >
      <Globe className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} shrink-0 text-[#A5B4FC]`} />
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as GuideLanguage)}
        aria-label={ariaLabel}
        className={`cursor-pointer bg-transparent font-semibold text-[#F8FAFC] focus:outline-none ${
          compact ? 'text-[11px] pr-1' : 'text-xs pr-1.5'
        }`}
      >
        <optgroup label="International / Foreign Languages" className="bg-[#0B092A] text-[#F8FAFC]">
          {FOREIGN_LANGUAGES.map((lang) => (
            <option key={lang.id} value={lang.id} className="bg-[#0B092A] text-[#F8FAFC]">
              {lang.id === 'en' ? 'English (Default)' : `${lang.nativeLabel} (${lang.englishName})`}
            </option>
          ))}
        </optgroup>
        <optgroup label="Indian & South Asian Languages" className="bg-[#0B092A] text-[#F8FAFC]">
          {INDIAN_LANGUAGES.map((lang) => (
            <option key={lang.id} value={lang.id} className="bg-[#0B092A] text-[#F8FAFC]">
              {lang.nativeLabel} ({lang.englishName})
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
}
