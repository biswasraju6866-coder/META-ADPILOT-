import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MousePointerClick,
  Search,
} from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

export interface NavPathStep {
  id: string;
  shortLabel: string;
  whereLabel: string;
  titleBn: string;
  titleHi: string;
  titleEn: string;
  detailBn: string;
  detailHi: string;
  detailEn: string;
  copyValue?: string;
  copyLabel?: string;
  visualMenuHint?: {
    highlightItem: string;
    section?: string;
    searchText?: string;
  };
}

interface MetaNavPathStepperProps {
  guideLanguage: GuideLanguage;
  headingBn: string;
  headingHi: string;
  headingEn: string;
  steps: NavPathStep[];
  accent?: 'teal' | 'emerald';
  defaultCollapsed?: boolean;
  onAllStepsDone?: () => void;
  doneButtonLabelBn?: string;
  doneButtonLabelHi?: string;
  doneButtonLabelEn?: string;
}

export function MetaNavPathStepper({
  guideLanguage,
  headingBn,
  headingHi,
  headingEn,
  steps,
  accent = 'teal',
  defaultCollapsed = false,
  onAllStepsDone,
  doneButtonLabelBn = 'হ্যাঁ, ফর্ম খুলেছি →',
  doneButtonLabelHi = 'हाँ, फॉर्म खुल गया →',
  doneButtonLabelEn = 'I reached the form →',
}: MetaNavPathStepperProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [stepIdx, setStepIdx] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const current = steps[stepIdx] ?? steps[0];
  const isLast = stepIdx >= steps.length - 1;

  const copyValue = async (id: string, text: string) => {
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
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const borderClass =
    accent === 'emerald'
      ? 'border-[#10B981]/50 from-[#ECFDF5] via-[#F0FDFA] to-[#F0F9FF]'
      : 'border-[#0EA5E9]/50 from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5]';

  const headingColor =
    accent === 'emerald' ? 'text-[#047857]' : 'text-[#0E7490]';

  if (collapsed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-[11px] shadow-2xs">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
          <span>{L(headingBn, headingHi, headingEn)}</span>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="rounded-full border border-[#0EA5E9]/50 bg-[#ECFEFF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0E7490] hover:bg-[#0EA5E9] hover:text-white"
        >
          {L('ক্লিক পাথ আবার দেখুন', 'क्लिक पाथ फिर देखें', 'Show click-path steps')}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border bg-gradient-to-br p-3.5 shadow-2xs ${borderClass}`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${headingColor}`}>
          <MapPin className="h-4 w-4 shrink-0" />
          <span>{L(headingBn, headingHi, headingEn)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#0F172A] shadow-2xs">
            {L(
              `ধাপ ${stepIdx + 1} / ${steps.length}`,
              `कदम ${stepIdx + 1} / ${steps.length}`,
              `Step ${stepIdx + 1} / ${steps.length}`
            )}
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="text-[10.5px] font-semibold text-[#64748B] hover:text-[#0F172A]"
          >
            {L('লুকান', 'छुपाएं', 'Hide')}
          </button>
        </div>
      </div>

      {/* Clickable Step Number Pills */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {steps.map((st, idx) => {
          const active = idx === stepIdx;
          const done = idx < stepIdx;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-all ${
                active
                  ? 'meta-blink-target border-[#0EA5E9] bg-white text-[#0E7490] shadow-xs'
                  : done
                    ? 'border-[#16A34A]/45 bg-[#DCFCE7] text-[#047857]'
                    : 'border-[#CBD5E1] bg-white/75 text-[#64748B] hover:bg-white'
              }`}
            >
              {done ? (
                <Check className="h-3 w-3" />
              ) : (
                <span className="font-mono-num">{idx + 1}.</span>
              )}
              <span>{st.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Active Step Instruction Card */}
      <div className="mt-3 rounded-xl border border-[#CBD5E1] bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="inline-flex items-center gap-1 rounded bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-bold text-[#0369A1]">
              <MousePointerClick className="h-3 w-3" />
              <span>{current.whereLabel}</span>
            </div>
            <div className="text-[12.5px] font-extrabold text-[#0F172A]">
              {stepIdx + 1}. {L(current.titleBn, current.titleHi, current.titleEn)}
            </div>
            <p className="text-[11px] leading-relaxed text-[#334155]">
              {L(current.detailBn, current.detailHi, current.detailEn)}
            </p>

            {current.copyValue && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void copyValue(current.id, current.copyValue!)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                    copiedId === current.id
                      ? 'bg-[#0A7A3A] text-white'
                      : 'bg-[#1877F2] text-white hover:bg-[#166FE5]'
                  }`}
                >
                  {copiedId === current.id ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {copiedId === current.id
                      ? `Copied: ${current.copyValue}`
                      : current.copyLabel || `Copy: ${current.copyValue}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Mini Visual Meta Menu Replica when visualMenuHint is provided */}
          {current.visualMenuHint && (
            <div className="w-full shrink-0 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5 sm:w-56">
              <div className="mb-1.5 flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wide text-[#64748B]">
                <span>Meta Screen Preview</span>
                <span className="meta-blink-pointer rounded bg-[#F59E0B] px-1.5 py-0.5 text-[8.5px] text-[#0F172A]">
                  {L('এখানে ক্লিক ↓', 'यहाँ क्लिक ↓', 'Click ↓')}
                </span>
              </div>
              {current.visualMenuHint.searchText && (
                <div className="mb-1.5 flex items-center gap-1.5 rounded border border-[#1877F2]/60 bg-white px-2 py-1 text-[10.5px] font-bold text-[#0F172A]">
                  <Search className="h-3 w-3 text-[#1877F2]" />
                  <span>{current.visualMenuHint.searchText}</span>
                </div>
              )}
              {current.visualMenuHint.section && (
                <div className="mb-1 text-[9.5px] font-bold text-[#64748B]">
                  {current.visualMenuHint.section}
                </div>
              )}
              <div className="meta-blink-target rounded-md border border-[#0EA5E9] bg-[#ECFEFF] px-2.5 py-1.5 text-[11px] font-extrabold text-[#0E7490]">
                {current.visualMenuHint.highlightItem}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1 text-[11px] font-semibold text-[#475569] disabled:opacity-40"
          >
            ← {L('আগের ধাপ', 'पिछला', 'Back')}
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
              className="canva-wave-btn inline-flex items-center gap-1 rounded-md px-3.5 py-1 text-[11px] font-bold text-white"
            >
              <span>{L('পরের ক্লিক দেখুন', 'अगला क्लिक देखें', 'Next Click')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCollapsed(true);
                onAllStepsDone?.();
              }}
              className="inline-flex items-center gap-1 rounded-md bg-[#0A7A3A] px-3.5 py-1 text-[11px] font-bold text-white hover:bg-[#086530]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{L(doneButtonLabelBn, doneButtonLabelHi, doneButtonLabelEn)}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
