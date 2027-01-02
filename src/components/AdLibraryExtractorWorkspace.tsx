import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Brain,
  Check,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  Filter,
  Flame,
  Info,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../types/campaign';
import {
  AD_LIBRARY_AD_TYPES,
  AD_LIBRARY_COUNTRIES,
  AD_LIBRARY_LAST_SESSION_KEY,
  DEFAULT_AD_LIBRARY_URL,
  adsToCsv,
  buildAdLibraryConsoleExtractor,
  buildAdLibraryUrl,
  buildStrategySummaryFromAnalysis,
  loadSavedAdLibraryItems,
  parseAdLibraryUrl,
  parsePastedAdLibraryInput,
  saveAdLibraryItems,
  type AdLibraryActiveStatus,
  type AdLibraryAdType,
  type AdLibraryAnalysis,
  type AdLibraryFilters,
  type AdLibraryGroundedSource,
  type AdLibraryMediaType,
  type AdLibrarySortMode,
  type ExtractedAdItem,
} from '../types/adLibrary';
import { loadLearnedStrategies, saveLearnedStrategies } from '../types/strategyBrain';
import { tr } from '../data/presets';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface AdLibraryExtractorWorkspaceProps {
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
  onOpenStrategyBrief: () => void;
}

type InnerTab = 'ads' | 'analysis' | 'saved';
type SortKey = 'win_score' | 'days_running' | 'original_rank';

function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function AdLibraryExtractorWorkspace({
  business,
  guideLanguage,
  onOpenStrategyBrief,
}: AdLibraryExtractorWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [filters, setFilters] = useState<AdLibraryFilters>(() => parseAdLibraryUrl(DEFAULT_AD_LIBRARY_URL));
  const [urlDraft, setUrlDraft] = useState<string>(DEFAULT_AD_LIBRARY_URL);
  const [innerTab, setInnerTab] = useState<InnerTab>('ads');

  const [extractedAds, setExtractedAds] = useState<ExtractedAdItem[]>(() => {
    try {
      const raw = localStorage.getItem(AD_LIBRARY_LAST_SESSION_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { ads?: ExtractedAdItem[] };
      return Array.isArray(parsed?.ads) ? parsed.ads : [];
    } catch {
      return [];
    }
  });
  const [groundedSources, setGroundedSources] = useState<AdLibraryGroundedSource[]>(() => {
    try {
      const raw = localStorage.getItem(AD_LIBRARY_LAST_SESSION_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { groundedSources?: AdLibraryGroundedSource[] };
      return Array.isArray(parsed?.groundedSources) ? parsed.groundedSources : [];
    } catch {
      return [];
    }
  });
  const [searchSummary, setSearchSummary] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(AD_LIBRARY_LAST_SESSION_KEY);
      if (!raw) return '';
      const parsed = JSON.parse(raw) as { searchSummary?: string };
      return typeof parsed?.searchSummary === 'string' ? parsed.searchSummary : '';
    } catch {
      return '';
    }
  });
  const [analysis, setAnalysis] = useState<AdLibraryAnalysis | null>(() => {
    try {
      const raw = localStorage.getItem(AD_LIBRARY_LAST_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { analysis?: AdLibraryAnalysis | null };
      return parsed?.analysis ?? null;
    } catch {
      return null;
    }
  });
  const [savedAds, setSavedAds] = useState<ExtractedAdItem[]>(loadSavedAdLibraryItems);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<{
    tone: 'success' | 'info' | 'error';
    text: string;
    apiConfigured?: boolean;
  } | null>(null);
  const [isBlockedPanelOpen, setIsBlockedPanelOpen] = useState(false);

  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [showScriptModal, setShowScriptModal] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [savedToBrainDone, setSavedToBrainDone] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image'>('all');
  const [minDays, setMinDays] = useState(0);
  const [sortBy, setSortBy] = useState<SortKey>('win_score');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const consoleScript = useMemo(() => buildAdLibraryConsoleExtractor(), []);

  useEffect(() => {
    try {
      localStorage.setItem(
        AD_LIBRARY_LAST_SESSION_KEY,
        JSON.stringify({ ads: extractedAds.slice(0, 80), analysis, groundedSources, searchSummary })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [extractedAds, analysis, groundedSources, searchSummary]);

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    }
  };

  const updateFilter = <K extends keyof Omit<AdLibraryFilters, 'url'>>(
    key: K,
    value: Omit<AdLibraryFilters, 'url'>[K]
  ) => {
    setFilters((prev) => {
      const nextBase = {
        query: prev.query,
        country: prev.country,
        adType: prev.adType,
        activeStatus: prev.activeStatus,
        mediaType: prev.mediaType,
        sortMode: prev.sortMode,
        sortDirection: prev.sortDirection,
        isTargetedCountry: prev.isTargetedCountry,
        pageId: prev.pageId,
        [key]: value,
      };
      const builtUrl = buildAdLibraryUrl(nextBase);
      setUrlDraft(builtUrl);
      return { ...nextBase, url: builtUrl };
    });
  };

  const handleUrlInput = (value: string) => {
    setUrlDraft(value);
    if (value.includes('facebook.com/ads/library')) {
      setFilters(parseAdLibraryUrl(value));
    }
  };

  const handleAutoFillMyBrand = () => {
    const brandQuery = (business.companyName || business.productOrService || '').trim();
    if (!brandQuery) {
      setExtractNotice({
        tone: 'info',
        text: L(
          'আগে Business Brief ট্যাবে আপনার ব্র্যান্ড বা প্রোডাক্টের নাম লিখুন।',
          'पहले Business Brief टैब में अपना ब्रांड या प्रोडक्ट नाम लिखें।',
          'Enter your brand or product in the Business Brief tab first.'
        ),
      });
      return;
    }
    updateFilter('query', brandQuery);
    updateFilter('pageId', '');
    updateFilter('adType', 'all');
  };

  const handleExtractFromUrl = async () => {
    const targetUrl = urlDraft.trim() || filters.url;
    setIsExtracting(true);
    setExtractNotice(null);
    setAnalyzeError(null);
    try {
      const response = await fetch('/api/ad-library/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl,
          limit: 25,
          business,
          guideLanguage,
        }),
      });

      const parsed = await safeParseJsonResponse<{
        status?: 'ok' | 'meta_blocked';
        source?: string | null;
        apiConfigured?: boolean;
        apiError?: string | null;
        ads?: ExtractedAdItem[];
        groundedSources?: AdLibraryGroundedSource[];
        searchSummary?: string;
        message?: string;
        parsedFilters?: AdLibraryFilters;
      }>(response, 'AI could not search Meta Ad Library right now.');

      if (!parsed.ok || !parsed.data) {
        throw new Error(parsed.error || 'AI could not search Meta Ad Library right now.');
      }

      if (parsed.data.parsedFilters) {
        setFilters(parsed.data.parsedFilters);
      }

      if (parsed.data.status === 'ok' && Array.isArray(parsed.data.ads) && parsed.data.ads.length > 0) {
        setExtractedAds(parsed.data.ads);
        setGroundedSources(Array.isArray(parsed.data.groundedSources) ? parsed.data.groundedSources : []);
        setSearchSummary(typeof parsed.data.searchSummary === 'string' ? parsed.data.searchSummary : '');
        setIsBlockedPanelOpen(false);
        setInnerTab('ads');
        setExtractNotice({
          tone: 'success',
          text:
            parsed.data.message ||
            L(
              `AI ${parsed.data.ads.length}টি রিয়েল উইনিং অ্যাড খুঁজে বের করেছে!`,
              `AI ने ${parsed.data.ads.length} असली विनिंग विज्ञापन ढूँढ़े हैं!`,
              `AI found ${parsed.data.ads.length} real winning Meta Ad Library campaigns.`
            ),
          apiConfigured: parsed.data.apiConfigured,
        });
      } else {
        setIsBlockedPanelOpen(true);
        setExtractNotice({
          tone: 'error',
          text:
            parsed.data.message ||
            L(
              'এই মুহূর্তে AI সার্চ থেকে রেজাল্ট পাওয়া যায়নি। অন্য ব্র্যান্ড বা কিওয়ার্ড দিয়ে চেষ্টা করুন।',
              'अभी AI सर्च से परिणाम नहीं मिले। कोई अन्य ब्रांड या कीवर्ड आज़माएँ।',
              'Could not find matching results right now. Try a more specific brand or keyword.'
            ),
          apiConfigured: parsed.data.apiConfigured,
        });
      }
    } catch (err) {
      setExtractNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Failed to find winning ads.',
      });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleParsePasted = (rawOverride?: string) => {
    const content = (rawOverride ?? pasteText).trim();
    if (!content) {
      setExtractNotice({
        tone: 'info',
        text: L(
          'প্রথমে Meta Ad Library পেজ থেকে কপি করা টেক্সট, Extractor JSON, অথবা CSV পেস্ট করুন।',
          'पहले Meta Ad Library पेज का टेक्स्ट, Extractor JSON, या CSV पेस्ट करें।',
          'Paste copied Meta Ad Library text, Console Extractor JSON, or CSV first.'
        ),
      });
      return;
    }
    const { ads, detectedFormat } = parsePastedAdLibraryInput(
      content,
      filters.sortMode === 'total_impressions'
    );
    if (ads.length === 0) {
      setExtractNotice({
        tone: 'error',
        text: L(
          'কোনো অ্যাড কার্ড চেনা যায়নি। Meta Ad Library পেজ খুলে Ctrl+A তারপর Ctrl+C দিয়ে পেস্ট করুন, অথবা Extractor Script ব্যবহার করুন।',
          'कोई विज्ञापन कार्ड नहीं मिला। Meta Ad Library पेज पर Ctrl+A फिर Ctrl+C करके पेस्ट करें, या Extractor Script का उपयोग करें।',
          'No ad cards detected. Try copying the full Meta Ad Library page (Ctrl+A → Ctrl+C) or using the 1-Click Extractor Script.'
        ),
      });
      return;
    }

    setExtractedAds(ads);
    setShowPasteBox(false);
    setIsBlockedPanelOpen(false);
    setInnerTab('ads');
    const sourceLabel =
      detectedFormat === 'bookmarklet_json'
        ? 'JSON Extractor'
        : detectedFormat === 'csv_import'
          ? 'CSV File'
          : 'Raw Ad Library Text';
    setExtractNotice({
      tone: 'success',
      text: L(
        `${sourceLabel} থেকে ${ads.length}টি অ্যাড ইম্পোর্ট ও Win Score অনুযায়ী র‍্যাঙ্ক করা হয়েছে!`,
        `${sourceLabel} से ${ads.length} विज्ञापन इम्पोर्ट और Win Score के अनुसार रैंक किए गए!`,
        `Imported & ranked ${ads.length} winning ads from ${sourceLabel}.`
      ),
    });
  };

  const handleFileImport = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setPasteText(text);
      handleParsePasted(text);
    };
    reader.readAsText(file);
  };

  const handleRunAiAnalysis = async () => {
    const pool = filteredAds.length > 0 ? filteredAds : extractedAds;
    if (pool.length === 0) {
      setAnalyzeError(
        L(
          'প্রথমে অন্তত ১টি রিয়েল অ্যাড এক্সট্র্যাক্ট বা পেস্ট করুন।',
          'पहले कम से कम 1 असली विज्ञापन निकालें या पेस्ट करें।',
          'Extract or paste at least 1 real ad first.'
        )
      );
      return;
    }
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setSavedToBrainDone(false);
    setInnerTab('analysis');
    try {
      const response = await fetch('/api/ad-library/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ads: pool.slice(0, 20),
          brandName: filters.query || business.companyName || business.productOrService || 'Target Brand',
          business,
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{ analysis?: AdLibraryAnalysis }>(
        response,
        'Could not analyze extracted winning ads right now.'
      );
      if (!parsed.ok || !parsed.data?.analysis) {
        throw new Error(parsed.error || 'Could not analyze extracted winning ads right now.');
      }
      setAnalysis(parsed.data.analysis);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Failed to analyze winning ads.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveToStrategyBrain = () => {
    if (!analysis) return;
    const existing = loadLearnedStrategies();
    const summary = buildStrategySummaryFromAnalysis(analysis, business);
    const newEntry = {
      id: `lib_strat_${Date.now()}`,
      title: `Ad Library Winners: ${analysis.targetBrand}`,
      createdAt: new Date().toISOString(),
      rawInput: summary,
      coreThesis: analysis.overallSummary,
      bestForIndustries: [business.productOrService || 'all'].filter(Boolean).map((s) => s.toLowerCase()),
      bestForGoals: [business.goal || 'leads'],
      budgetTier: 'any' as const,
      rulesToApply: analysis.topPatterns.slice(0, 5),
      doNotDo: [],
      funnelSteps: analysis.testingPlan.slice(0, 4),
      scalingRule: analysis.strategyBrainRule || analysis.longevityInsight,
      timesApplied: 0,
      enabled: true,
    };
    saveLearnedStrategies([newEntry, ...existing].slice(0, 40));
    setSavedToBrainDone(true);
  };

  const toggleSaveAd = (ad: ExtractedAdItem) => {
    setSavedAds((prev) => {
      const exists = prev.some((item) => item.id === ad.id);
      const next = exists
        ? prev.filter((item) => item.id !== ad.id)
        : [{ ...ad, savedAt: new Date().toISOString() }, ...prev];
      saveAdLibraryItems(next);
      return next;
    });
  };

  const savedIdSet = useMemo(() => new Set(savedAds.map((a) => a.id)), [savedAds]);

  const filteredAds = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = extractedAds.filter((ad) => {
      if (mediaFilter === 'video' && !ad.mediaType.includes('video')) return false;
      if (mediaFilter === 'image' && ad.mediaType.includes('video')) return false;
      if (minDays > 0 && (ad.daysRunning === null || ad.daysRunning < minDays)) return false;
      if (q) {
        const hay = `${ad.pageName} ${ad.adCopy} ${ad.headline || ''} ${ad.libraryId || ''} ${ad.ctaLabel || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'days_running') return (b.daysRunning ?? -1) - (a.daysRunning ?? -1);
      if (sortBy === 'original_rank') return a.rankIndex - b.rankIndex;
      return b.winScore - a.winScore;
    });
  }, [extractedAds, searchTerm, mediaFilter, minDays, sortBy]);

  const topWinnerScore = extractedAds.length > 0 ? Math.max(...extractedAds.map((a) => a.winScore)) : 0;
  const avgDaysRunning = useMemo(() => {
    const valid = extractedAds.map((a) => a.daysRunning).filter((d): d is number => typeof d === 'number');
    if (valid.length === 0) return null;
    return Math.round(valid.reduce((s, d) => s + d, 0) / valid.length);
  }, [extractedAds]);

  const openAdLibraryUrl = (target?: string) => {
    const link = (target || urlDraft || filters.url).trim();
    const anchor = document.createElement('a');
    anchor.href = link;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#0B3C96] text-white">
      {/* Top Royal Blue Control Header */}
      <div className="shrink-0 border-b border-white/[0.16] bg-gradient-to-r from-[#0B3C96] via-[#124899] to-[#1D63D8] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38BDF8]/20 text-[#7DD3FC] ring-1 ring-[#38BDF8]/40">
                <Trophy className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight text-white">
                  {L('Meta Ad Library উইনার এক্সট্র্যাক্টর', 'Meta Ad Library विनर एक्सट्रैक्टर', 'Meta Ad Library Winner Extractor')}
                </h1>
                <p className="text-[11px] text-[#BAE6FD]">
                  {L(
                    'যেকোনো ব্র্যান্ড বা ইন্ডিয়ার টপ ইম্প্রেশন অ্যাড এক্সট্র্যাক্ট করে উইনিং হুক, অ্যাঙ্গেল ও অ্যাড কপি বের করুন',
                    'किसी भी ब्रांड या टॉप इम्प्रेशन विज्ञापनों से विनिंग हुक, एंगल और एड कॉपी निकालें',
                    'Extract top-impression Meta Ad Library ads for any brand, score winners & remix ready-to-launch ads'
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoFillMyBrand}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#7DD3FC]" />
              <span>{L('আমার ব্র্যান্ড বসান', 'मेरा ब्रांड भरें', 'Use My Brand')}</span>
            </button>
            <button
              type="button"
              onClick={() => openAdLibraryUrl()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-semibold text-[#E0F2FE] transition-colors hover:bg-[#38BDF8]/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{L('Ad Library খুলুন', 'Ad Library खोलें', 'Open in Ad Library')}</span>
            </button>
          </div>
        </div>

        {/* URL Input + Extract Action */}
        <div className="mt-3 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7DD3FC]" />
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => handleUrlInput(e.target.value)}
              placeholder="https://www.facebook.com/ads/library/?active_status=active&..."
              className="w-full rounded-xl border border-white/25 bg-[#0A2E75]/80 py-2.5 pl-9 pr-3 text-xs text-white placeholder-[#93C5FD]/70 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExtractFromUrl}
              disabled={isExtracting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#082F49] shadow-sm transition-colors hover:bg-[#7DD3FC] disabled:opacity-60"
            >
              {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{isExtracting ? L('AI খুঁজছে...', 'AI ढूँढ़ रहा है...', 'AI Searching Web...') : L('AI দিয়ে উইনার খুঁজুন', 'AI से विनर ढूँढ़ें', 'AI Find Winning Ads')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{L('পেস্ট / ইম্পোর্ট', 'पेस्ट / इम्पोर्ट', 'Paste / Import')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowScriptModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-400/15 px-3 py-2.5 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-400/25"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>{L('1-Click স্ক্রিপ্ট', '1-Click स्क्रिप्ट', 'Extractor Script')}</span>
            </button>
          </div>
        </div>

        {/* Filter Builder Bar */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <input
            type="text"
            value={filters.query}
            onChange={(e) => updateFilter('query', e.target.value)}
            placeholder={L('ব্র্যান্ড / কিওয়ার্ড', 'ब्रांड / कीवर्ड', 'Brand / keyword...')}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder-[#BFDBFE] focus:border-[#38BDF8] focus:outline-none"
          />
          <select
            value={filters.country}
            onChange={(e) => updateFilter('country', e.target.value)}
            className="rounded-lg border border-white/20 bg-[#0F3F93] px-2.5 py-1.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            {AD_LIBRARY_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={filters.adType}
            onChange={(e) => updateFilter('adType', e.target.value as AdLibraryAdType)}
            className="rounded-lg border border-white/20 bg-[#0F3F93] px-2.5 py-1.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            {AD_LIBRARY_AD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            value={filters.activeStatus}
            onChange={(e) => updateFilter('activeStatus', e.target.value as AdLibraryActiveStatus)}
            className="rounded-lg border border-white/20 bg-[#0F3F93] px-2.5 py-1.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="active">Status: Active</option>
            <option value="inactive">Status: Inactive</option>
            <option value="all">Status: All</option>
          </select>
          <select
            value={filters.mediaType}
            onChange={(e) => updateFilter('mediaType', e.target.value as AdLibraryMediaType)}
            className="rounded-lg border border-white/20 bg-[#0F3F93] px-2.5 py-1.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="all">Media: All</option>
            <option value="video">Media: Video</option>
            <option value="image">Media: Image</option>
            <option value="meme">Media: Meme</option>
          </select>
          <select
            value={filters.sortMode}
            onChange={(e) => updateFilter('sortMode', e.target.value as AdLibrarySortMode)}
            className="rounded-lg border border-white/20 bg-[#0F3F93] px-2.5 py-1.5 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            <option value="total_impressions">Sort: Impressions ↓</option>
            <option value="relevancy_monthly_grouped">Sort: Recent / Relevance</option>
          </select>
        </div>
      </div>

      {/* Scrollable Clean Light-Mode Meta Workspace Canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F0F2F5] px-4 py-4 text-[#1C1E21] sm:px-6">
        <div className="mx-auto max-w-7xl space-y-4">
          {/* Status Notice Banner */}
          {extractNotice && (
            <div
              className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                extractNotice.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : extractNotice.tone === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-900'
                    : 'border-blue-200 bg-blue-50 text-blue-950'
              }`}
            >
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium leading-relaxed">{extractNotice.text}</p>
                  {isBlockedPanelOpen && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-blue-900 ring-1 ring-blue-200">
                        1. Open in Ad Library ↗
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-blue-900 ring-1 ring-blue-200">
                        2. Ctrl+A → Ctrl+C (or run Extractor Script in F12 Console)
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-1 font-semibold text-blue-900 ring-1 ring-blue-200">
                        3. Paste below & click Parse Ads
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExtractNotice(null)}
                className="text-[11px] font-semibold opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Live AI Web Search Summary + Verified Source Citations */}
          {(searchSummary || groundedSources.length > 0) && innerTab === 'ads' && (
            <div className="rounded-xl border border-[#BFDBFE] bg-white px-4 py-3 shadow-sm">
              {searchSummary && (
                <p className="text-xs leading-relaxed text-[#1E3A8A]">
                  <strong className="mr-1.5 inline-flex items-center gap-1 text-[#0B3C96]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Live Findings:
                  </strong>
                  {searchSummary}
                </p>
              )}
              {groundedSources.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">Verified Sources:</span>
                  {groundedSources.slice(0, 6).map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-[220px] items-center gap-1 truncate rounded-full border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-0.5 text-[10px] font-medium text-[#0B3C96] hover:bg-[#EFF6FF]"
                      title={src.title || src.url}
                    >
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                      <span className="truncate">{src.title || new URL(src.url).hostname}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Paste / Upload Drawer */}
          {showPasteBox && (
            <div className="rounded-xl border border-[#CED0D4] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#1C1E21]">
                    {L('Meta Ad Library ডেটা পেস্ট / ইম্পোর্ট করুন', 'Meta Ad Library डेटा पेस्ट / इम्पोर्ट करें', 'Paste or Import Real Meta Ad Library Data')}
                  </h2>
                  <p className="text-[11px] text-[#65676B]">
                    Accepts raw Ctrl+A / Ctrl+C page text from Meta Ad Library, 1-Click Extractor JSON, Graph API JSON, or CSV.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.csv,.txt"
                    className="hidden"
                    onChange={(e) => handleFileImport(e.target.files?.[0] || null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-3 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#E4E6EB]"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    <span>Import CSV / JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowScriptModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Copy Console Script</span>
                  </button>
                </div>
              </div>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={7}
                placeholder={'Paste raw Meta Ad Library page text (with "Library ID:..."), OR paste JSON output from the 1-Click Console Extractor, OR paste CSV...'}
                className="mt-3 w-full rounded-lg border border-[#CED0D4] bg-[#F8FAFC] p-3 font-mono text-xs text-[#1C1E21] focus:border-[#1877F2] focus:outline-none focus:ring-2 focus:ring-[#1877F2]/20"
              />
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPasteText('')}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[#65676B] hover:bg-[#F0F2F5]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => handleParsePasted()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{L('উইনিং অ্যাড বের ও র‍্যাঙ্ক করুন', 'विनिंग एड निकालें और रैंक करें', 'Parse & Rank Winning Ads')}</span>
                </button>
              </div>
            </div>
          )}

          {/* KPI Summary Strip + Sub-Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DADDE1] bg-white px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setInnerTab('ads')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  innerTab === 'ads'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#65676B] hover:bg-[#F0F2F5]'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Winning Ads ({extractedAds.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setInnerTab('analysis')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  innerTab === 'analysis'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#65676B] hover:bg-[#F0F2F5]'
                }`}
              >
                <Brain className="h-3.5 w-3.5" />
                <span>AI Reverse-Engineer & Remix</span>
              </button>
              <button
                type="button"
                onClick={() => setInnerTab('saved')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  innerTab === 'saved'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#65676B] hover:bg-[#F0F2F5]'
                }`}
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                <span>Saved Swipe File ({savedAds.length})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              {extractedAds.length > 0 && (
                <div className="hidden items-center gap-3 text-[#65676B] sm:flex">
                  <span>
                    Top Score: <strong className="text-[#1877F2]">{topWinnerScore}/100</strong>
                  </span>
                  {avgDaysRunning !== null && (
                    <span>
                      Avg Active: <strong className="text-[#1C1E21]">{avgDaysRunning}d</strong>
                    </span>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={handleRunAiAnalysis}
                disabled={isAnalyzing || extractedAds.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3C96] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1655C0] disabled:opacity-45"
              >
                {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[#7DD3FC]" />}
                <span>
                  {isAnalyzing
                    ? L('বিশ্লেষণ চলছে...', 'विश्लेषण जारी है...', 'Analyzing...')
                    : L('AI দিয়ে উইনার রিমিক্স করুন', 'AI से विनर रीमिक्स करें', 'AI Reverse-Engineer Ads')}
                </span>
              </button>
            </div>
          </div>

          {/* INNER TAB 1: WINNING ADS LIST */}
          {innerTab === 'ads' && (
            <>
              {extractedAds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DADDE1] bg-white px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B]" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Filter by advertiser, hook, ID..."
                        className="w-52 rounded-lg border border-[#CED0D4] bg-[#F5F6F7] py-1.5 pl-8 pr-2.5 text-xs focus:border-[#1877F2] focus:outline-none"
                      />
                    </div>
                    <select
                      value={mediaFilter}
                      onChange={(e) => setMediaFilter(e.target.value as 'all' | 'video' | 'image')}
                      className="rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-2.5 py-1.5 text-xs"
                    >
                      <option value="all">All Formats</option>
                      <option value="video">Video Only</option>
                      <option value="image">Image / Static</option>
                    </select>
                    <select
                      value={minDays}
                      onChange={(e) => setMinDays(Number(e.target.value))}
                      className="rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-2.5 py-1.5 text-xs"
                    >
                      <option value={0}>Any Run Time</option>
                      <option value={7}>7+ Days Active</option>
                      <option value={14}>14+ Days Active</option>
                      <option value={30}>30+ Days (Proven)</option>
                      <option value={90}>90+ Days (Evergreen)</option>
                    </select>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortKey)}
                      className="rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-2.5 py-1.5 text-xs"
                    >
                      <option value="win_score">Sort: Win Score ↓</option>
                      <option value="days_running">Sort: Days Running ↓</option>
                      <option value="original_rank">Sort: Original Order (Impressions ↓)</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadFile(`ad-library-winners-${Date.now()}.csv`, adsToCsv(filteredAds), 'text/csv;charset=utf-8')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CED0D4] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F0F2F5]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFile(`ad-library-winners-${Date.now()}.json`, JSON.stringify(filteredAds, null, 2), 'application/json')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CED0D4] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F0F2F5]"
                    >
                      <FileJson className="h-3.5 w-3.5" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtractedAds([])}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </div>
              )}

              {extractedAds.length === 0 ? (
                <div className="rounded-2xl border border-[#DADDE1] bg-white p-8 text-center shadow-sm">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E7F3FF] text-[#1877F2]">
                    <TrendingUp className="h-6 w-6" />
                  </div>
                  <h2 className="mt-3 text-base font-bold text-[#1C1E21]">
                    {L('যেকোনো ব্র্যান্ডের রিয়েল উইনিং অ্যাড বের করুন', 'किसी भी ब्रांड के असली विनिंग विज्ञापन निकालें', 'Extract Real Winning Ads from Meta Ad Library')}
                  </h2>
                  <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-[#65676B]">
                    {L(
                      'উপরের URL টি ইতিমধ্যেই ইন্ডিয়ার সবচেয়ে বেশি ইম্প্রেশন (total_impressions ↓) অনুযায়ী সাজানো আছে। Extract চাপুন, অথবা Open in Ad Library → Copy / Script → Paste করুন (কোনো ফেক অ্যাড দেখানো হবে না)।',
                      'ऊपर का URL पहले से भारत के सबसे अधिक इम्प्रेशन (total_impressions ↓) के हिसाब से सेट है। Extract दबाएँ, या Open in Ad Library → Copy / Script → Paste करें।',
                      'Your URL is pre-loaded and sorted by total_impressions (highest reach first). Click Extract Winning Ads, or use Open in Ad Library → 1-Click Extractor Script / Ctrl+A → Paste for 100% real winning ads.'
                    )}
                  </p>
                  <div className="mt-5 grid gap-3 text-left sm:grid-cols-3">
                    <div className="rounded-xl border border-[#E4E6EB] bg-[#F7F8FA] p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#1877F2]">Step 1</div>
                      <div className="mt-1 text-sm font-bold text-[#1C1E21]">Open Filtered Link</div>
                      <p className="mt-1 text-xs text-[#65676B]">
                        Pick any brand, country, or ad type above and open the exact Meta Ad Library page sorted by impressions.
                      </p>
                      <button
                        type="button"
                        onClick={() => openAdLibraryUrl()}
                        className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#1877F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166FE5]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Ad Library</span>
                      </button>
                    </div>
                    <div className="rounded-xl border border-[#E4E6EB] bg-[#F7F8FA] p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#1877F2]">Step 2</div>
                      <div className="mt-1 text-sm font-bold text-[#1C1E21]">Copy Visible Ads</div>
                      <p className="mt-1 text-xs text-[#65676B]">
                        Press Ctrl+A → Ctrl+C on the page, or run our read-only Console Extractor Script (F12) for structured JSON.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowScriptModal(true)}
                        className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#CED0D4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#E4E6EB]"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>Get Extractor Script</span>
                      </button>
                    </div>
                    <div className="rounded-xl border border-[#E4E6EB] bg-[#F7F8FA] p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#1877F2]">Step 3</div>
                      <div className="mt-1 text-sm font-bold text-[#1C1E21]">Rank & AI Remix</div>
                      <p className="mt-1 text-xs text-[#65676B]">
                        Paste back here to auto-score evergreen winners and generate 3 original ads adapted to your brand.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowPasteBox(true)}
                        className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[#0B3C96] bg-[#0B3C96]/10 px-3 py-1.5 text-xs font-semibold text-[#0B3C96] hover:bg-[#0B3C96]/20"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Paste / Import Ads</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredAds.map((ad) => {
                    const isSaved = savedIdSet.has(ad.id);
                    const scoreBadgeClass =
                      ad.winScore >= 75
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : ad.winScore >= 55
                          ? 'bg-amber-100 text-amber-900 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200';
                    return (
                      <article
                        key={ad.id}
                        className="flex flex-col rounded-xl border border-[#DADDE1] bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-[#1C1E21]">{ad.pageName}</h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#65676B]">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                                  ad.status.toLowerCase().includes('active')
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {ad.status}
                              </span>
                              {ad.libraryId && (
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(`id_${ad.id}`, ad.libraryId || '')}
                                  className="inline-flex items-center gap-0.5 font-mono text-[10px] hover:text-[#1877F2]"
                                >
                                  ID: {ad.libraryId}
                                  {copiedId === `id_${ad.id}` ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-2.5 w-2.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                          <span className={`shrink-0 rounded-lg border px-2 py-1 text-center ${scoreBadgeClass}`}>
                            <span className="block text-[9px] font-semibold uppercase leading-none">Win</span>
                            <span className="text-sm font-extrabold leading-tight">{ad.winScore}</span>
                          </span>
                        </div>

                        {/* Real Metrics Row */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {typeof ad.daysRunning === 'number' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#F0F2F5] px-2 py-0.5 font-medium text-[#1C1E21]">
                              <Clock className="h-3 w-3 text-[#1877F2]" />
                              {ad.daysRunning}d running
                            </span>
                          )}
                          {ad.impressionsText && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-medium text-[#0B3C96]">
                              <TrendingUp className="h-3 w-3" />
                              {ad.impressionsText}
                            </span>
                          )}
                          {ad.spendText && (
                            <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-900">
                              Spend: {ad.spendText}
                            </span>
                          )}
                          <span className="rounded-md bg-[#F0F2F5] px-2 py-0.5 capitalize text-[#65676B]">
                            {ad.mediaType}
                          </span>
                        </div>

                        {/* Ad Copy */}
                        <div className="mt-3 flex-1 rounded-lg border border-[#EBEDF0] bg-[#F7F8FA] p-2.5">
                          {ad.headline && (
                            <p className="mb-1 text-xs font-bold text-[#1C1E21]">{ad.headline}</p>
                          )}
                          <p className="line-clamp-6 whitespace-pre-wrap text-xs leading-relaxed text-[#374151]">
                            {ad.adCopy}
                          </p>
                          {ad.ctaLabel && (
                            <span className="mt-2 inline-block rounded bg-[#E4E6EB] px-2 py-0.5 text-[10px] font-bold text-[#1C1E21]">
                              CTA: {ad.ctaLabel}
                            </span>
                          )}
                        </div>

                        {/* Win Reasons */}
                        <div className="mt-2.5 flex flex-wrap gap-1">
                          {ad.winReasons.map((reason) => (
                            <span
                              key={reason}
                              className="rounded-full bg-[#E7F3FF] px-2 py-0.5 text-[10px] font-semibold text-[#0B3C96]"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>

                        {/* Card Actions */}
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EBEDF0] pt-2.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleCopy(`copy_${ad.id}`, ad.adCopy)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#CED0D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F0F2F5]"
                            >
                              {copiedId === `copy_${ad.id}` ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedId === `copy_${ad.id}` ? 'Copied' : 'Copy Ad'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSaveAd(ad)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                                isSaved
                                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                                  : 'border-[#CED0D4] bg-white text-[#65676B] hover:bg-[#F0F2F5]'
                              }`}
                            >
                              {isSaved ? <BookmarkCheck className="h-3 w-3" /> : <Bookmark className="h-3 w-3" />}
                              <span>{isSaved ? 'Saved' : 'Save'}</span>
                            </button>
                          </div>
                          {ad.snapshotUrl && (
                            <button
                              type="button"
                              onClick={() => openAdLibraryUrl(ad.snapshotUrl)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1877F2] hover:underline"
                            >
                              <span>View</span>
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* INNER TAB 2: AI REVERSE-ENGINEER & REMIX */}
          {innerTab === 'analysis' && (
            <div className="space-y-4">
              {analyzeError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {analyzeError}
                </div>
              )}

              {isAnalyzing ? (
                <div className="rounded-2xl border border-[#DADDE1] bg-white p-10 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1877F2]" />
                  <p className="mt-3 text-sm font-bold text-[#1C1E21]">
                    Reverse-engineering winning hooks, angles & creating brand-adapted ads...
                  </p>
                  <p className="mt-1 text-xs text-[#65676B]">
                    Analyzing up to 20 real extracted ads for <strong>{business.companyName || filters.query || 'your brand'}</strong>.
                  </p>
                </div>
              ) : !analysis ? (
                <div className="rounded-2xl border border-[#DADDE1] bg-white p-8 text-center">
                  <Brain className="mx-auto h-8 w-8 text-[#0B3C96]" />
                  <h3 className="mt-2 text-base font-bold text-[#1C1E21]">AI Winning-Ad Breakdown & Brand Remix</h3>
                  <p className="mx-auto mt-1 max-w-lg text-xs text-[#65676B]">
                    Extract or paste real ads first, then click <strong>AI Reverse-Engineer Ads</strong> to discover why they win and generate 3 original ready-to-copy ads tailored to your business.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenStrategyBrief}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-3.5 py-2 text-xs font-semibold text-[#1C1E21] hover:bg-[#E4E6EB]"
                  >
                    <span>Review My Business Brief</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-[#0B3C96]/25 bg-gradient-to-r from-[#0B3C96] to-[#1D63D8] p-5 text-white shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-3xl">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7DD3FC]">
                          Analyzed {analysis.analyzedCount} Real Ads · Adapted for {analysis.targetBrand}
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-white">{analysis.overallSummary}</p>
                        <p className="mt-2 text-xs text-[#BAE6FD]">{analysis.longevityInsight}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveToStrategyBrain}
                        disabled={savedToBrainDone}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-emerald-950 transition-colors hover:bg-emerald-300 disabled:opacity-80"
                      >
                        {savedToBrainDone ? <Check className="h-3.5 w-3.5" /> : <Brain className="h-3.5 w-3.5" />}
                        <span>{savedToBrainDone ? 'Saved to Strategy Brain!' : 'Save to Strategy Brain'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B3C96]">Winning Patterns</h3>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#374151]">
                        {analysis.topPatterns.map((item) => (
                          <li key={item} className="flex gap-1.5">
                            <span className="text-[#1877F2]">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B3C96]">Top Opening Hooks</h3>
                      <ul className="mt-2 space-y-1.5 text-xs text-[#374151]">
                        {analysis.winningHooks.map((item) => (
                          <li key={item} className="flex items-start justify-between gap-2">
                            <span>• {item}</span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(`hook_${item}`, item)}
                              className="shrink-0 text-[#1877F2]"
                              title="Copy hook"
                            >
                              {copiedId === `hook_${item}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-[#DADDE1] bg-white p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#0B3C96]">Angles & CTAs</h3>
                      <div className="mt-2 space-y-2 text-xs text-[#374151]">
                        {analysis.creativeAngles.map((a) => (
                          <div key={a} className="rounded-md bg-[#F0F2F5] px-2.5 py-1.5 font-medium">
                            {a}
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-1 pt-1">
                          {analysis.ctaBreakdown.map((c) => (
                            <span key={c} className="rounded-full bg-[#E7F3FF] px-2 py-0.5 text-[10px] font-semibold text-[#0B3C96]">
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3 Brand-Adapted Winning Ads */}
                  <div>
                    <h3 className="mb-2 text-sm font-bold text-[#1C1E21]">
                      3 Original Winning Ad Drafts Ready for {analysis.targetBrand}
                    </h3>
                    <div className="grid gap-3 lg:grid-cols-3">
                      {analysis.brandAdaptedAds.map((draft, idx) => (
                        <div
                          key={`${draft.angle}_${idx}`}
                          className="flex flex-col rounded-xl border border-[#DADDE1] bg-white p-4 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-[#E7F3FF] px-2.5 py-0.5 text-[10px] font-bold text-[#0B3C96]">
                              Concept {idx + 1} · {draft.angle}
                            </span>
                            <span className="text-[10px] font-semibold text-[#65676B]">{draft.recommendedFormat}</span>
                          </div>
                          <div className="mt-2.5 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-950">
                            Hook: {draft.hook}
                          </div>
                          <p className="mt-2 flex-1 whitespace-pre-wrap text-xs leading-relaxed text-[#374151]">
                            {draft.primaryText}
                          </p>
                          <div className="mt-2 border-t border-[#EBEDF0] pt-2 text-xs">
                            <div className="font-bold text-[#1C1E21]">Headline: {draft.headline}</div>
                            <div className="mt-0.5 text-[11px] font-semibold text-[#1877F2]">CTA: {draft.cta}</div>
                            <div className="mt-1 text-[10px] text-[#65676B]">Inspired by: {draft.inspiredBy}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                `remix_${idx}`,
                                `${draft.primaryText}\n\nHeadline: ${draft.headline}\nCTA: ${draft.cta}`
                              )
                            }
                            className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1877F2] px-3 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                          >
                            {copiedId === `remix_${idx}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            <span>{copiedId === `remix_${idx}` ? 'Copied Ad Draft!' : 'Copy Full Ad Draft'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* INNER TAB 3: SAVED SWIPE FILE */}
          {innerTab === 'saved' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#1C1E21]">Saved Winning Ads Swipe File ({savedAds.length})</h2>
                {savedAds.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadFile(`adpilot-swipe-file.csv`, adsToCsv(savedAds), 'text/csv;charset=utf-8')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CED0D4] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#F0F2F5]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSavedAds([]);
                        saveAdLibraryItems([]);
                      }}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Clear Swipe File
                    </button>
                  </div>
                )}
              </div>

              {savedAds.length === 0 ? (
                <div className="rounded-xl border border-[#DADDE1] bg-white p-8 text-center text-xs text-[#65676B]">
                  Bookmark any winning ad card to build your permanent brand swipe file here.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {savedAds.map((ad) => (
                    <div key={ad.id} className="rounded-xl border border-[#DADDE1] bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-[#1C1E21]">{ad.pageName}</div>
                          <div className="text-[11px] text-[#65676B]">
                            Win {ad.winScore}/100 {typeof ad.daysRunning === 'number' ? `· ${ad.daysRunning}d active` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSaveAd(ad)}
                          className="text-rose-600 hover:text-rose-800"
                          title="Remove from swipe file"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 line-clamp-5 whitespace-pre-wrap text-xs text-[#374151]">{ad.adCopy}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopy(`saved_${ad.id}`, ad.adCopy)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#CED0D4] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F0F2F5]"
                        >
                          {copiedId === `saved_${ad.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          <span>Copy</span>
                        </button>
                        {ad.snapshotUrl && (
                          <button
                            type="button"
                            onClick={() => openAdLibraryUrl(ad.snapshotUrl)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1877F2] hover:underline"
                          >
                            Open in Meta <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 1-Click Console Extractor Script Modal */}
      {showScriptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 text-[#1C1E21] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">1-Click Meta Ad Library Console Extractor</h2>
                <p className="mt-0.5 text-xs text-[#65676B]">
                  Read-only script — extracts visible active ads (Library ID, Page Name, Start Date, Impressions, Spend, Copy, CTA) from your open tab directly to your clipboard as JSON.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowScriptModal(false)}
                className="rounded-lg px-2 py-1 text-xs font-bold text-[#65676B] hover:bg-[#F0F2F5]"
              >
                Close
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-[#374151]">
              <li>Click <strong>Open in Ad Library</strong> and scroll down to load the winning ads sorted by impressions.</li>
              <li>Press <strong>F12</strong> (or Right-click → Inspect) → open the <strong>Console</strong> tab.</li>
              <li>Paste the script below and press <strong>Enter</strong> — JSON auto-copies to your clipboard!</li>
              <li>Return here → click <strong>Paste / Import</strong> → Paste & hit <strong>Parse & Rank Winning Ads</strong>.</li>
            </ol>
            <textarea
              readOnly
              value={consoleScript}
              rows={9}
              className="mt-3 w-full rounded-lg border border-[#CED0D4] bg-[#0F172A] p-3 font-mono text-[11px] text-[#E2E8F0]"
            />
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => openAdLibraryUrl()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] px-3 py-2 text-xs font-semibold hover:bg-[#F0F2F5]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Ad Library Tab
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('console_script', consoleScript)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
              >
                {copiedId === 'console_script' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === 'console_script' ? 'Script Copied!' : 'Copy Extractor Script'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
