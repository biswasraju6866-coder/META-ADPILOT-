import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Clapperboard,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Film,
  Flame,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../types/campaign';
import {
  VIRAL_COUNTRIES,
  VIRAL_PLATFORMS,
  VIRAL_TIMEFRAMES,
  VIRAL_VIDEO_LAST_SEARCH_KEY,
  loadSavedViralVideos,
  saveViralVideos,
  type ViralPlatform,
  type ViralRemixScript,
  type ViralSearchResponse,
  type ViralTimeframe,
  type ViralVideoItem,
  type ViralVideoSource,
} from '../types/viralVideos';
import { tr } from '../data/presets';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface ViralVideoFinderWorkspaceProps {
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
}

type InnerTab = 'results' | 'saved';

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

function downloadCsv(videos: ViralVideoItem[]): void {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Viral Score', 'Title', 'Creator', 'Platform', 'Views', 'Engagement', 'Format', 'Hook', 'Why Viral', 'Video URL'];
  const rows = videos.map((v) =>
    [v.viralScore, v.title, v.creator, v.platform, v.viewsText || '', v.engagementHint || '', v.formatStyle, v.hookText, v.whyItWentViral, v.videoUrl]
      .map(esc)
      .join(',')
  );
  const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `viral-videos-${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ViralVideoFinderWorkspace({ business, guideLanguage }: ViralVideoFinderWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [topic, setTopic] = useState<string>(() => business.productOrService || business.companyName || '');
  const [platform, setPlatform] = useState<ViralPlatform>('all');
  const [country, setCountry] = useState<string>('IN');
  const [timeframe, setTimeframe] = useState<ViralTimeframe>('30d');
  const [innerTab, setInnerTab] = useState<InnerTab>('results');

  const [videos, setVideos] = useState<ViralVideoItem[]>(() => {
    try {
      const raw = localStorage.getItem(VIRAL_VIDEO_LAST_SEARCH_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Partial<ViralSearchResponse>;
      return Array.isArray(parsed.videos) ? parsed.videos : [];
    } catch {
      return [];
    }
  });
  const [trendSummary, setTrendSummary] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(VIRAL_VIDEO_LAST_SEARCH_KEY);
      if (!raw) return '';
      const parsed = JSON.parse(raw) as Partial<ViralSearchResponse>;
      return typeof parsed.trendSummary === 'string' ? parsed.trendSummary : '';
    } catch {
      return '';
    }
  });
  const [topPatterns, setTopPatterns] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(VIRAL_VIDEO_LAST_SEARCH_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Partial<ViralSearchResponse>;
      return Array.isArray(parsed.topPatterns) ? parsed.topPatterns : [];
    } catch {
      return [];
    }
  });
  const [groundedSources, setGroundedSources] = useState<ViralVideoSource[]>(() => {
    try {
      const raw = localStorage.getItem(VIRAL_VIDEO_LAST_SEARCH_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Partial<ViralSearchResponse>;
      return Array.isArray(parsed.groundedSources) ? parsed.groundedSources : [];
    } catch {
      return [];
    }
  });
  const [savedVideos, setSavedVideos] = useState<ViralVideoItem[]>(loadSavedViralVideos);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [activeRemixVideo, setActiveRemixVideo] = useState<ViralVideoItem | null>(null);
  const [remixScript, setRemixScript] = useState<ViralRemixScript | null>(null);
  const [isRemixing, setIsRemixing] = useState(false);
  const [remixError, setRemixError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        VIRAL_VIDEO_LAST_SEARCH_KEY,
        JSON.stringify({ videos, trendSummary, topPatterns, groundedSources })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [videos, trendSummary, topPatterns, groundedSources]);

  const savedIdSet = useMemo(() => new Set(savedVideos.map((v) => v.id)), [savedVideos]);

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    }
  };

  const handleToggleSave = (video: ViralVideoItem) => {
    setSavedVideos((prev) => {
      const exists = prev.some((item) => item.id === video.id);
      const next = exists
        ? prev.filter((item) => item.id !== video.id)
        : [{ ...video, savedAt: new Date().toISOString() }, ...prev];
      saveViralVideos(next);
      return next;
    });
  };

  const handleDiscover = async (topicOverride?: string) => {
    const q = (topicOverride ?? topic).trim();
    if (!q) {
      setSearchError(
        L(
          'যেকোনো নিশ, প্রোডাক্ট বা ব্র্যান্ডের নাম লিখুন—AI রিয়েল ভাইরাল ভিডিও খুঁজে দেবে।',
          'कोई निश, प्रोडक्ट या ब्रांड नाम लिखें—AI असली वायरल वीडियो ढूँढ़ेगा।',
          'Enter any niche, product, or brand name so AI can search real viral videos.'
        )
      );
      return;
    }
    setIsSearching(true);
    setSearchError(null);
    setInnerTab('results');
    try {
      const response = await fetch('/api/viral-videos/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: q,
          platform,
          country,
          timeframe,
          business,
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<ViralSearchResponse>(
        response,
        'AI could not search viral videos right now.'
      );
      if (!parsed.ok || !parsed.data || !Array.isArray(parsed.data.videos)) {
        throw new Error(parsed.error || 'AI could not search viral videos right now.');
      }
      setVideos(parsed.data.videos);
      setTrendSummary(parsed.data.trendSummary || '');
      setTopPatterns(parsed.data.topPatterns || []);
      setGroundedSources(parsed.data.groundedSources || []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Failed to search viral videos.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleRemixScript = async (video: ViralVideoItem) => {
    setActiveRemixVideo(video);
    setRemixScript(null);
    setRemixError(null);
    setIsRemixing(true);
    try {
      const response = await fetch('/api/viral-videos/remix-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video,
          business,
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{ script?: ViralRemixScript }>(
        response,
        'Could not generate a brand remix script right now.'
      );
      if (!parsed.ok || !parsed.data?.script) {
        throw new Error(parsed.error || 'Could not generate a brand remix script right now.');
      }
      setRemixScript(parsed.data.script);
    } catch (err) {
      setRemixError(err instanceof Error ? err.message : 'Failed to remix script.');
    } finally {
      setIsRemixing(false);
    }
  };

  const quickTopics = [
    business.productOrService?.trim(),
    'Real estate reels',
    'Local clinic / healthcare',
    'Coaching & courses',
    'Fashion & jewelry',
    'Restaurant / food',
  ].filter((t): t is string => Boolean(t));

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#0B3C96] text-white">
      {/* Top Royal Blue Search Bar */}
      <div className="shrink-0 border-b border-white/[0.16] bg-gradient-to-r from-[#0B3C96] via-[#124899] to-[#1D63D8] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-400/20 text-rose-200 ring-1 ring-rose-300/40">
              <Flame className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-white">
                {L('রিয়েল ভাইরাল ভিডিও কন্টেন্ট ফাইন্ডার', 'रियल वायरल वीडियो कंटेंट फाइंडर', 'Viral Video Content Finder (Live Web)')}
              </h1>
              <p className="text-[11px] text-[#BAE6FD]">
                {L(
                  'AI লাইভ ওয়েব সার্চ করে Instagram Reels, YouTube Shorts, Facebook Reels ও TikTok থেকে আসল ভাইরাল ভিডিও, হুক ও রিমিক্স স্ক্রিপ্ট খুঁজে দেয়',
                  'AI लाइव वेब सर्च करके असली वायरल Reels, Shorts, YouTube और TikTok वीडियो व स्क्रिप्ट ढूँढ़ता है',
                  'AI searches the live web for real viral Reels, Shorts & videos — complete with hooks, verified links & brand remix scripts'
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInnerTab('results')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                innerTab === 'results' ? 'bg-white text-[#0B3C96]' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Found Videos ({videos.length})
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('saved')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                innerTab === 'saved' ? 'bg-white text-[#0B3C96]' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Saved ({savedVideos.length})</span>
            </button>
          </div>
        </div>

        {/* Search Input + Filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleDiscover();
          }}
          className="mt-3 grid gap-2 lg:grid-cols-[1fr_165px_135px_175px_auto]"
        >
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={L('যেকোনো নিশ, প্রোডাক্ট বা ব্র্যান্ড লিখুন...', 'कोई निश, प्रोडक्ट या ब्रांड लिखें...', 'Enter niche, product, or brand (e.g., marble flooring, skincare, coaching)...')}
            className="w-full rounded-xl border border-white/25 bg-[#0A2E75]/85 px-3.5 py-2.5 text-xs text-white placeholder-[#93C5FD]/80 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
          />
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value as ViralPlatform)}
            className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            {VIRAL_PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            {VIRAL_COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as ViralTimeframe)}
            className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
          >
            {VIRAL_TIMEFRAMES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#38BDF8] px-4 py-2.5 text-xs font-bold text-[#082F49] shadow-sm transition-colors hover:bg-[#7DD3FC] disabled:opacity-60 whitespace-nowrap"
          >
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{isSearching ? L('AI খুঁজছে...', 'AI ढूँढ़ रहा है...', 'Searching Live...') : L('ভাইরাল ভিডিও খুঁজুন', 'वायरल वीडियो ढूँढ़ें', 'Find Viral Videos')}</span>
          </button>
        </form>

        {/* Quick Topic Chips */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#93C5FD]">Quick Search:</span>
          {Array.from(new Set(quickTopics)).slice(0, 6).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setTopic(chip);
                void handleDiscover(chip);
              }}
              className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E0F2FE] hover:bg-white/20"
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Canvas */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#F0F2F5] px-4 py-4 text-[#1C1E21] sm:px-6">
        <div className="mx-auto max-w-7xl space-y-4">
          {searchError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              {searchError}
            </div>
          )}

          {innerTab === 'results' && (
            <>
              {isSearching ? (
                <div className="rounded-2xl border border-[#DADDE1] bg-white p-12 text-center shadow-sm">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#1877F2]" />
                  <h2 className="mt-3 text-base font-bold text-[#1C1E21]">
                    AI is searching the live web for real viral videos...
                  </h2>
                  <p className="mt-1 text-xs text-[#65676B]">
                    Scanning {VIRAL_PLATFORMS.find((p) => p.value === platform)?.label} trends for <strong>{topic}</strong>.
                  </p>
                </div>
              ) : videos.length === 0 ? (
                <div className="rounded-2xl border border-[#DADDE1] bg-white p-10 text-center shadow-sm">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                    <Clapperboard className="h-6 w-6" />
                  </div>
                  <h2 className="mt-3 text-base font-bold text-[#1C1E21]">
                    {L('যেকোনো নিশের আসল ভাইরাল ভিডিও ও রিলস খুঁজে নিন', 'किसी भी निश के असली वायरल वीडियो व रील्स ढूँढ़ें', 'Discover Real Viral Videos & Reels Instantly')}
                  </h2>
                  <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-[#65676B]">
                    Click <strong>Find Viral Videos</strong> above (or tap any Quick Search chip). AI searches live web trends, ranks real viral creators & hooks, includes clickable source links, and lets you generate a ready-to-shoot script for your brand in 1 click.
                  </p>
                </div>
              ) : (
                <>
                  {/* Trend Summary & Verified Grounded Sources */}
                  <div className="rounded-xl border border-[#BFDBFE] bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#0B3C96]">
                          <TrendingUp className="h-3.5 w-3.5" />
                          <span>Live Viral Trend Summary</span>
                        </div>
                        {trendSummary && (
                          <p className="mt-1 text-xs leading-relaxed text-[#1E293B]">{trendSummary}</p>
                        )}
                        {topPatterns.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {topPatterns.map((pat) => (
                              <span
                                key={pat}
                                className="rounded-full bg-[#E7F3FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0B3C96]"
                              >
                                {pat}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadCsv(videos)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#CED0D4] bg-[#F5F6F7] px-3 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#E4E6EB]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export CSV</span>
                      </button>
                    </div>
                    {groundedSources.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#EBEDF0] pt-2.5">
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

                  {/* Viral Video Cards */}
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {videos.map((v) => {
                      const isSaved = savedIdSet.has(v.id);
                      return (
                        <article
                          key={v.id}
                          className="flex flex-col rounded-xl border border-[#DADDE1] bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                  <Film className="h-2.5 w-2.5" />
                                  {v.platform}
                                </span>
                                <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[10px] font-semibold text-[#4B5563]">
                                  {v.formatStyle}
                                </span>
                              </div>
                              <h3 className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-[#1C1E21]">
                                {v.title}
                              </h3>
                              <p className="mt-0.5 text-[11px] font-medium text-[#65676B]">
                                By <strong className="text-[#1C1E21]">{v.creator}</strong>
                                {v.publishedHint ? ` · ${v.publishedHint}` : ''}
                              </p>
                            </div>
                            <div className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-center text-rose-800">
                              <span className="block text-[9px] font-bold uppercase leading-none">Viral</span>
                              <span className="text-sm font-extrabold leading-tight">{v.viralScore}</span>
                            </div>
                          </div>

                          {/* Real Reported Metrics */}
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                            {v.viewsText && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-semibold text-[#0B3C96]">
                                <Eye className="h-3 w-3" />
                                {v.viewsText}
                              </span>
                            )}
                            {v.engagementHint && (
                              <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                                {v.engagementHint}
                              </span>
                            )}
                            {v.durationHint && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#F0F2F5] px-2 py-0.5 text-[#4B5563]">
                                <Clock className="h-3 w-3" />
                                {v.durationHint}
                              </span>
                            )}
                          </div>

                          {/* Hook & Why Viral */}
                          <div className="mt-3 flex-1 space-y-2">
                            <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-950">
                              <span className="font-bold">Hook: </span>
                              {v.hookText}
                            </div>
                            {v.whyItWentViral && (
                              <p className="text-xs leading-relaxed text-[#374151]">
                                <strong className="text-[#1C1E21]">Why it went viral:</strong> {v.whyItWentViral}
                              </p>
                            )}
                            {v.reusableAngle && (
                              <p className="text-[11px] leading-relaxed text-[#0B3C96]">
                                <strong>Brand angle:</strong> {v.reusableAngle}
                              </p>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EBEDF0] pt-2.5">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleRemixScript(v)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#0B3C96] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#1655C0]"
                              >
                                <Sparkles className="h-3 w-3 text-[#7DD3FC]" />
                                <span>Remix Script</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSave(v)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold ${
                                  isSaved
                                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                                    : 'border-[#CED0D4] bg-white text-[#65676B] hover:bg-[#F0F2F5]'
                                }`}
                              >
                                {isSaved ? <BookmarkCheck className="h-3 w-3" /> : <Bookmark className="h-3 w-3" />}
                              </button>
                            </div>
                            <a
                              href={v.videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1877F2] hover:underline"
                            >
                              <Play className="h-3 w-3" />
                              <span>Watch</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* SAVED TAB */}
          {innerTab === 'saved' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1C1E21]">Saved Viral Video Swipe File ({savedVideos.length})</h2>
                {savedVideos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => downloadCsv(savedVideos)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CED0D4] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#F0F2F5]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                )}
              </div>
              {savedVideos.length === 0 ? (
                <div className="rounded-xl border border-[#DADDE1] bg-white p-8 text-center text-xs text-[#65676B]">
                  Bookmark any viral video card to save it here for your next Reels/Ads shoot.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {savedVideos.map((v) => (
                    <div key={v.id} className="rounded-xl border border-[#DADDE1] bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#1C1E21]">{v.title}</div>
                          <div className="text-[11px] text-[#65676B]">{v.creator} · {v.platform}</div>
                        </div>
                        <button type="button" onClick={() => handleToggleSave(v)} className="text-rose-600">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-950">{v.hookText}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => void handleRemixScript(v)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#0B3C96] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Sparkles className="h-3 w-3" />
                          Remix Script
                        </button>
                        <a
                          href={v.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1877F2]"
                        >
                          Watch <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Brand Remix Script Modal */}
      {activeRemixVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl bg-white p-5 text-[#1C1E21] shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#EBEDF0] pb-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#0B3C96]">
                  Adapted Reel / Short Script · Inspired by {activeRemixVideo.creator}
                </div>
                <h2 className="text-base font-bold">{activeRemixVideo.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveRemixVideo(null);
                  setRemixScript(null);
                }}
                className="rounded-lg px-2 py-1 text-xs font-bold text-[#65676B] hover:bg-[#F0F2F5]"
              >
                Close
              </button>
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto space-y-3 text-xs">
              {isRemixing ? (
                <div className="py-12 text-center">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1877F2]" />
                  <p className="mt-2 font-semibold">Writing a ready-to-shoot viral script for {business.companyName || 'your brand'}...</p>
                </div>
              ) : remixError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">{remixError}</div>
              ) : remixScript ? (
                <>
                  <div className="rounded-lg bg-amber-50 p-3">
                    <div className="font-bold text-amber-900">0–3s Scroll-Stopper Hook</div>
                    <p className="mt-0.5 text-amber-950">{remixScript.hookFirst3Sec}</p>
                  </div>
                  <div className="rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-3">
                    <div className="font-bold text-[#0B3C96]">Visual Shot List</div>
                    <ul className="mt-1 space-y-1 text-[#374151]">
                      {remixScript.visualShotList.map((shot) => (
                        <li key={shot}>• {shot}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-lg border border-[#E4E6EB] bg-white p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1C1E21]">Spoken Script (Voiceover / Camera)</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('remix_spoken', remixScript.spokenScript)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1877F2]"
                      >
                        {copiedId === 'remix_spoken' ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        {copiedId === 'remix_spoken' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#374151]">{remixScript.spokenScript}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-[#F0F2F5] p-3">
                      <div className="font-bold text-[#1C1E21]">On-Screen Text Overlays</div>
                      <ul className="mt-1 space-y-0.5 text-[#374151]">
                        {remixScript.onScreenText.map((t) => (
                          <li key={t}>— {t}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg bg-[#F0F2F5] p-3">
                      <div className="font-bold text-[#1C1E21]">Audio Vibe & CTA</div>
                      <p className="mt-1 text-[#374151]">{remixScript.audioStyle}</p>
                      <p className="mt-1 font-bold text-[#1877F2]">CTA: {remixScript.cta}</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3">
                    <div className="font-bold text-[#0B3C96]">Ready-to-Post Caption</div>
                    <p className="mt-1 whitespace-pre-wrap text-[#1E3A8A]">{remixScript.caption}</p>
                    <p className="mt-1.5 text-[11px] text-[#2563EB]">{remixScript.hashtags.join(' ')}</p>
                  </div>
                </>
              ) : null}
            </div>

            {remixScript && (
              <div className="mt-3 flex justify-end border-t border-[#EBEDF0] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'remix_all',
                      `${remixScript.title}\n\nHOOK:\n${remixScript.hookFirst3Sec}\n\nSCRIPT:\n${remixScript.spokenScript}\n\nSHOTS:\n${remixScript.visualShotList.join('\n')}\n\nCAPTION:\n${remixScript.caption}\n${remixScript.hashtags.join(' ')}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  {copiedId === 'remix_all' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === 'remix_all' ? 'Copied Full Script!' : 'Copy Complete Script'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
