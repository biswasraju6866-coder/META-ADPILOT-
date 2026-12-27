import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import {
  META_RULE_METRIC_CATEGORIES,
  META_RULE_METRICS,
  getRuleMetricMeta,
} from '../data/metaRuleMetrics';

interface MetaMetricPickerDropdownProps {
  value: string;
  onChange: (metricId: string) => void;
  ariaLabel?: string;
}

export function MetaMetricPickerDropdown({
  value,
  onChange,
  ariaLabel = 'Select condition metric',
}: MetaMetricPickerDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = getRuleMetricMeta(value);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return META_RULE_METRIC_CATEGORIES.map((category) => {
      const items = META_RULE_METRICS.filter((m) => {
        if (m.category !== category) return false;
        if (!q) return true;
        return (
          m.label.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
        );
      });
      return { category, items };
    }).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <div ref={wrapperRef} className="relative min-w-[190px] flex-1">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery('');
          setOpen((prev) => !prev);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-[4px] border bg-white px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1C1E21] transition-colors ${
          open
            ? 'border-[#1877F2] ring-1 ring-[#1877F2]/30'
            : 'border-[#CCD0D5] hover:border-[#8D949E]'
        }`}
      >
        <span className="truncate">{selected.label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#1C1E21]" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute bottom-[calc(100%+4px)] left-0 z-50 w-[265px] max-w-[85vw] overflow-hidden rounded-[6px] border border-[#CCD0D5] bg-white shadow-2xl"
        >
          {/* Search box matching real Meta */}
          <div className="border-b border-[#E4E6EB] bg-white p-1.5">
            <div className="flex items-center gap-1.5 rounded-[4px] border border-[#1877F2] bg-white px-2 py-1 ring-1 ring-[#1877F2]/20">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#1C1E21]" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search metrics..."
                className="w-full bg-transparent text-[13px] text-[#1C1E21] placeholder-[#8D949E] focus:outline-none"
              />
            </div>
          </div>

          {/* Scrollable categorized radio list */}
          <div className="left-scrollbar left-scrollbar-thin max-h-[260px] overflow-y-auto py-1">
            {grouped.length === 0 ? (
              <div className="px-3 py-4 text-center text-[12px] text-[#606770]">
                No metrics found for &ldquo;{query}&rdquo;
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.category} className="pb-1">
                  {group.category !== 'Common' && (
                    <div className="px-3 pt-2 pb-1 text-[12px] font-bold text-[#1C1E21]">
                      {group.category}
                    </div>
                  )}
                  {group.items.map((item) => {
                    const isSelected = item.id === selected.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChange(item.id);
                          setOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-[#E7F3FF] font-semibold text-[#1877F2]'
                            : 'text-[#1C1E21] hover:bg-[#F0F2F5]'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected
                              ? 'border-[#1877F2]'
                              : 'border-[#CCD0D5] bg-white'
                          }`}
                        >
                          {isSelected && (
                            <span className="h-2 w-2 rounded-full bg-[#1877F2]" />
                          )}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
