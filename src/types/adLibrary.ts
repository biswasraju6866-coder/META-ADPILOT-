import type { BusinessProfile } from './campaign';

export const DEFAULT_AD_LIBRARY_URL =
  'https://www.facebook.com/ads/library/?active_status=active&ad_type=political_and_issue_ads&country=IN&is_targeted_country=false&media_type=all&sort_data[mode]=total_impressions&sort_data[direction]=desc';

export type AdLibraryAdType =
  | 'all'
  | 'political_and_issue_ads'
  | 'housing_ads'
  | 'employment_ads'
  | 'credit_ads';

export type AdLibraryActiveStatus = 'active' | 'inactive' | 'all';
export type AdLibraryMediaType = 'all' | 'image' | 'video' | 'meme' | 'none';
export type AdLibrarySortMode = 'total_impressions' | 'relevancy_monthly_grouped';
export type AdLibrarySortDirection = 'desc' | 'asc';

export interface AdLibraryFilters {
  url: string;
  query: string;
  country: string;
  adType: AdLibraryAdType;
  activeStatus: AdLibraryActiveStatus;
  mediaType: AdLibraryMediaType;
  sortMode: AdLibrarySortMode;
  sortDirection: AdLibrarySortDirection;
  isTargetedCountry: boolean;
  pageId: string;
}

export type AdLibrarySource =
  | 'meta_api'
  | 'page_html'
  | 'ai_web_search'
  | 'bookmarklet_json'
  | 'pasted_text'
  | 'csv_import';

export interface AdLibraryGroundedSource {
  url: string;
  title?: string;
}

export interface ExtractedAdItem {
  id: string;
  libraryId?: string;
  pageName: string;
  pageId?: string;
  status: string;
  startedRunning?: string;
  stoppedRunning?: string;
  daysRunning: number | null;
  platforms: string[];
  mediaType: string;
  impressionsText?: string;
  spendText?: string;
  currency?: string;
  adCopy: string;
  headline?: string;
  ctaLabel?: string;
  snapshotUrl?: string;
  sourceUrl?: string;
  sourceTitle?: string;
  disclaimer?: string;
  rankIndex: number;
  winScore: number;
  winReasons: string[];
  source: AdLibrarySource;
  savedAt?: string;
}

export interface BrandAdaptedAd {
  angle: string;
  hook: string;
  primaryText: string;
  headline: string;
  cta: string;
  recommendedFormat: string;
  inspiredBy: string;
}

export interface AdLibraryAnalysis {
  analyzedAt: string;
  analyzedCount: number;
  targetBrand: string;
  overallSummary: string;
  topPatterns: string[];
  winningHooks: string[];
  creativeAngles: string[];
  ctaBreakdown: string[];
  longevityInsight: string;
  brandAdaptedAds: BrandAdaptedAd[];
  testingPlan: string[];
  strategyBrainRule: string;
}

export const AD_LIBRARY_SAVED_KEY = 'adpilot_ad_library_saved_v1';
export const AD_LIBRARY_LAST_SESSION_KEY = 'adpilot_ad_library_last_session_v1';

export const AD_LIBRARY_COUNTRIES: Array<{ code: string; label: string }> = [
  { code: 'IN', label: 'India (IN)' },
  { code: 'BD', label: 'Bangladesh (BD)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'AE', label: 'UAE (AE)' },
  { code: 'SG', label: 'Singapore (SG)' },
  { code: 'AU', label: 'Australia (AU)' },
  { code: 'CA', label: 'Canada (CA)' },
  { code: 'ALL', label: 'All Countries' },
];

export const AD_LIBRARY_AD_TYPES: Array<{ value: AdLibraryAdType; apiValue: string; label: string }> = [
  { value: 'political_and_issue_ads', apiValue: 'POLITICAL_AND_ISSUE_ADS', label: 'Political & Issue Ads' },
  { value: 'all', apiValue: 'ALL', label: 'All Commercial Ads' },
  { value: 'housing_ads', apiValue: 'HOUSING_ADS', label: 'Housing' },
  { value: 'employment_ads', apiValue: 'EMPLOYMENT_ADS', label: 'Employment' },
  { value: 'credit_ads', apiValue: 'CREDIT_ADS', label: 'Credit' },
];

const VALID_AD_TYPES = new Set<AdLibraryAdType>([
  'all',
  'political_and_issue_ads',
  'housing_ads',
  'employment_ads',
  'credit_ads',
]);

const VALID_ACTIVE_STATUSES = new Set<AdLibraryActiveStatus>(['active', 'inactive', 'all']);
const VALID_MEDIA_TYPES = new Set<AdLibraryMediaType>(['all', 'image', 'video', 'meme', 'none']);

export function isValidMetaAdLibraryUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    const isMetaHost =
      host === 'facebook.com' ||
      host === 'www.facebook.com' ||
      host === 'web.facebook.com' ||
      host === 'm.facebook.com';
    return isMetaHost && parsed.pathname.toLowerCase().startsWith('/ads/library');
  } catch {
    return false;
  }
}

export function parseAdLibraryUrl(rawUrl: string): AdLibraryFilters {
  const fallback: AdLibraryFilters = {
    url: DEFAULT_AD_LIBRARY_URL,
    query: '',
    country: 'IN',
    adType: 'political_and_issue_ads',
    activeStatus: 'active',
    mediaType: 'all',
    sortMode: 'total_impressions',
    sortDirection: 'desc',
    isTargetedCountry: false,
    pageId: '',
  };

  try {
    const trimmed = rawUrl.trim();
    const parsed = new URL(trimmed);
    const sp = parsed.searchParams;

    const rawAdType = (sp.get('ad_type') || 'political_and_issue_ads').toLowerCase() as AdLibraryAdType;
    const rawStatus = (sp.get('active_status') || 'active').toLowerCase() as AdLibraryActiveStatus;
    const rawMedia = (sp.get('media_type') || 'all').toLowerCase() as AdLibraryMediaType;
    const rawSortMode = sp.get('sort_data[mode]') || 'total_impressions';
    const rawSortDir = sp.get('sort_data[direction]') || 'desc';

    return {
      url: trimmed,
      query: (sp.get('q') || '').trim(),
      country: (sp.get('country') || 'IN').toUpperCase(),
      adType: VALID_AD_TYPES.has(rawAdType) ? rawAdType : 'political_and_issue_ads',
      activeStatus: VALID_ACTIVE_STATUSES.has(rawStatus) ? rawStatus : 'active',
      mediaType: VALID_MEDIA_TYPES.has(rawMedia) ? rawMedia : 'all',
      sortMode: rawSortMode === 'relevancy_monthly_grouped' ? 'relevancy_monthly_grouped' : 'total_impressions',
      sortDirection: rawSortDir === 'asc' ? 'asc' : 'desc',
      isTargetedCountry: sp.get('is_targeted_country') === 'true',
      pageId: (sp.get('view_all_page_id') || '').trim(),
    };
  } catch {
    return fallback;
  }
}

export function buildAdLibraryUrl(filters: Omit<AdLibraryFilters, 'url'>): string {
  const params = new URLSearchParams();
  params.set('active_status', filters.activeStatus || 'active');
  params.set('ad_type', filters.adType || 'political_and_issue_ads');
  params.set('country', (filters.country || 'IN').toUpperCase());
  params.set('is_targeted_country', filters.isTargetedCountry ? 'true' : 'false');
  params.set('media_type', filters.mediaType || 'all');
  if (filters.pageId.trim()) {
    params.set('view_all_page_id', filters.pageId.trim());
    params.set('search_type', 'page');
  } else if (filters.query.trim()) {
    params.set('q', filters.query.trim());
    params.set('search_type', 'keyword_unordered');
  }
  params.set('sort_data[mode]', filters.sortMode || 'total_impressions');
  params.set('sort_data[direction]', filters.sortDirection || 'desc');
  return `https://www.facebook.com/ads/library/?${params.toString()}`;
}

export function computeDaysRunning(startedRunning?: string, stoppedRunning?: string): number | null {
  if (!startedRunning) return null;
  const cleaned = startedRunning
    .replace(/^started running on\s*/i, '')
    .replace(/^on\s*/i, '')
    .trim();
  const startDate = new Date(cleaned);
  if (Number.isNaN(startDate.getTime())) return null;
  const endDate = stoppedRunning ? new Date(stoppedRunning) : new Date();
  const validEnd = Number.isNaN(endDate.getTime()) ? new Date() : endDate;
  const diff = Math.floor((validEnd.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  return diff >= 0 ? diff : 0;
}

function parseUpperRangeNumber(text?: string): number | null {
  if (!text) return null;
  const matches = text.replace(/,/g, '').match(/\d+(?:\.\d+)?\s*[kKmMbB]?/g);
  if (!matches || matches.length === 0) return null;
  const parseToken = (tok: string): number => {
    const clean = tok.trim().toLowerCase();
    const num = parseFloat(clean);
    if (!Number.isFinite(num)) return 0;
    if (clean.endsWith('b')) return num * 1_000_000_000;
    if (clean.endsWith('m')) return num * 1_000_000;
    if (clean.endsWith('k')) return num * 1_000;
    return num;
  };
  return Math.max(...matches.map(parseToken));
}

export function scoreWinningAd(ad: {
  status?: string;
  daysRunning: number | null;
  platforms: string[];
  impressionsText?: string;
  spendText?: string;
  adCopy?: string;
  headline?: string;
  ctaLabel?: string;
  rankIndex: number;
  sortedByImpressions?: boolean;
}): { winScore: number; winReasons: string[] } {
  let score = 35;
  const reasons: string[] = [];

  if ((ad.status || '').toLowerCase().includes('active')) {
    score += 12;
    reasons.push('Currently Active');
  }

  if (typeof ad.daysRunning === 'number') {
    if (ad.daysRunning >= 90) {
      score += 24;
      reasons.push(`Evergreen winner (${ad.daysRunning}d running)`);
    } else if (ad.daysRunning >= 30) {
      score += 18;
      reasons.push(`Strong longevity (${ad.daysRunning}d running)`);
    } else if (ad.daysRunning >= 14) {
      score += 11;
      reasons.push(`Proven past testing (${ad.daysRunning}d)`);
    } else if (ad.daysRunning >= 7) {
      score += 6;
      reasons.push(`Early survivor (${ad.daysRunning}d)`);
    }
  }

  const maxImp = parseUpperRangeNumber(ad.impressionsText);
  if (maxImp !== null) {
    if (maxImp >= 1_000_000) {
      score += 18;
      reasons.push(`Massive reach (${ad.impressionsText})`);
    } else if (maxImp >= 100_000) {
      score += 14;
      reasons.push(`High impressions (${ad.impressionsText})`);
    } else if (maxImp >= 10_000) {
      score += 9;
      reasons.push(`Solid impressions (${ad.impressionsText})`);
    }
  } else if (ad.sortedByImpressions && ad.rankIndex < 5) {
    score += Math.max(4, 14 - ad.rankIndex * 2);
    reasons.push(`Top #${ad.rankIndex + 1} by impressions sort`);
  }

  const maxSpend = parseUpperRangeNumber(ad.spendText);
  if (maxSpend !== null && maxSpend >= 10_000) {
    score += 8;
    reasons.push(`High spend backing (${ad.spendText})`);
  }

  if (ad.platforms.length >= 3) {
    score += 6;
    reasons.push(`Multi-platform (${ad.platforms.length} placements)`);
  } else if (ad.platforms.length === 2) {
    score += 3;
  }

  if ((ad.adCopy || '').trim().length >= 80 && (ad.ctaLabel || '').trim().length > 0) {
    score += 4;
    reasons.push('Complete copy + CTA');
  }

  if (reasons.length === 0) {
    reasons.push('Extracted creative reference');
  }

  return {
    winScore: Math.max(10, Math.min(99, Math.round(score))),
    winReasons: reasons.slice(0, 4),
  };
}

export function buildAdLibraryConsoleExtractor(): string {
  // Safe, read-only DOM extractor the user runs in their own open Meta Ad Library tab.
  return `(() => {
  const blocks = [...document.querySelectorAll('div')].filter(el => {
    const t = el.innerText || '';
    return t.includes('Library ID:') && t.length < 4000 && el.querySelectorAll('div').length < 65;
  });
  const seen = new Set();
  const ads = [];
  for (const el of blocks) {
    const text = (el.innerText || '').trim();
    const idMatch = text.match(/Library ID:\\s*(\\d{6,25})/i);
    if (!idMatch || seen.has(idMatch[1])) continue;
    seen.add(idMatch[1]);
    const startedMatch = text.match(/Started running on\\s+([A-Za-z0-9, ]{4,24})/i);
    const impMatch = text.match(/(?:Impressions|Est\\. impressions)[:\\s]*([<>0-9,.kKmMbB\\s–-]+)/i);
    const spendMatch = text.match(/(?:Spend|Amount spent)[:\\s]*([₹$€£৳INR USD<>0-9,.kKmMbB\\s–-]+)/i);
    const lines = text.split('\\n').map(l => l.trim()).filter(Boolean);
    const sponsoredIdx = lines.findIndex(l => /^Sponsored|^Paid for by/i.test(l));
    const pageName = sponsoredIdx > 0 ? lines[sponsoredIdx - 1] : (lines.find(l => !/Active|Inactive|Library ID|Started running|Platforms|See ad details|Open Dropdown/i.test(l) && l.length > 1 && l.length < 70) || 'Unknown Advertiser');
    const copyLines = lines.filter(l => l.length > 35 && !/Library ID|Started running|multiple versions|Open Dropdown|See ad details|This ad has/i.test(l));
    const ctaBtn = [...el.querySelectorAll('a,button,[role="button"]')].map(b => (b.innerText || '').trim()).find(t => /^(Learn more|Shop now|Sign up|Send message|Send WhatsApp message|Apply now|Contact us|Get quote|Book now|Watch more|Download|Call now|Subscribe)$/i.test(t));
    const platforms = [];
    if (/facebook/i.test(el.innerHTML)) platforms.push('Facebook');
    if (/instagram/i.test(el.innerHTML)) platforms.push('Instagram');
    if (/audience.?network/i.test(el.innerHTML)) platforms.push('Audience Network');
    if (/messenger/i.test(el.innerHTML)) platforms.push('Messenger');
    const hasVideo = !!el.querySelector('video');
    const link = el.querySelector('a[href*="facebook.com"], a[href*="ads/library"]');
    ads.push({
      libraryId: idMatch[1],
      pageName,
      status: /\\bInactive\\b/i.test(text) ? 'Inactive' : 'Active',
      startedRunning: startedMatch ? startedMatch[1].trim() : '',
      impressionsText: impMatch ? impMatch[1].trim() : '',
      spendText: spendMatch ? spendMatch[1].trim() : '',
      platforms: platforms.length ? platforms : ['Facebook'],
      mediaType: hasVideo ? 'video' : 'image',
      adCopy: copyLines.join('\\n').slice(0, 1200),
      ctaLabel: ctaBtn || '',
      snapshotUrl: link ? link.href : ''
    });
  }
  const out = JSON.stringify({ extractedAt: new Date().toISOString(), sourceUrl: location.href, count: ads.length, ads }, null, 2);
  if (typeof copy === 'function') copy(out);
  console.log('AdPilot extracted ' + ads.length + ' ads! Paste it back into AdPilot → Ad Library tab.');
  return out;
})();`;
}

function normalizeRawAdRecord(
  raw: Record<string, unknown>,
  rankIndex: number,
  source: AdLibrarySource,
  sortedByImpressions: boolean
): ExtractedAdItem | null {
  const libraryId = String(raw.libraryId || raw.library_id || raw.id || raw.ad_archive_id || '').trim() || undefined;
  const pageName = String(raw.pageName || raw.page_name || raw.advertiser || raw.brand || 'Advertiser').trim() || 'Advertiser';
  const bodies = Array.isArray(raw.ad_creative_bodies)
    ? raw.ad_creative_bodies.map(String).filter(Boolean).join('\n')
    : '';
  const titles = Array.isArray(raw.ad_creative_link_titles)
    ? raw.ad_creative_link_titles.map(String).filter(Boolean)[0]
    : '';
  const adCopy = String(raw.adCopy || raw.ad_copy || raw.copy || raw.body || bodies || '').trim();
  const headline = String(raw.headline || raw.title || titles || '').trim() || undefined;
  if (!adCopy && !headline && !libraryId) return null;

  const startedRunning =
    String(raw.startedRunning || raw.started_running || raw.ad_delivery_start_time || '').trim() || undefined;
  const stoppedRunning =
    String(raw.stoppedRunning || raw.stopped_running || raw.ad_delivery_stop_time || '').trim() || undefined;
  const daysRunning =
    typeof raw.daysRunning === 'number' && Number.isFinite(raw.daysRunning)
      ? raw.daysRunning
      : computeDaysRunning(startedRunning, stoppedRunning);

  const rawPlatforms = raw.platforms ?? raw.publisher_platforms;
  const platforms = Array.isArray(rawPlatforms)
    ? rawPlatforms.map((p) => String(p).trim()).filter(Boolean)
    : typeof rawPlatforms === 'string' && rawPlatforms.trim()
      ? rawPlatforms.split(/[,;|]/).map((p) => p.trim()).filter(Boolean)
      : ['Facebook'];

  const status = String(raw.status || (stoppedRunning ? 'Inactive' : 'Active')).trim();
  const mediaType = String(raw.mediaType || raw.media_type || 'unknown').trim().toLowerCase();
  const impressionsText =
    typeof raw.impressions === 'object' && raw.impressions !== null
      ? formatRangeObject(raw.impressions as { lower_bound?: string; upper_bound?: string })
      : String(raw.impressionsText || raw.impressions || '').trim() || undefined;
  const spendText =
    typeof raw.spend === 'object' && raw.spend !== null
      ? formatRangeObject(raw.spend as { lower_bound?: string; upper_bound?: string }, String(raw.currency || ''))
      : String(raw.spendText || raw.spend || '').trim() || undefined;
  const ctaLabel = String(raw.ctaLabel || raw.cta || raw.callToAction || '').trim() || undefined;
  const snapshotUrl =
    String(raw.snapshotUrl || raw.snapshot_url || raw.ad_snapshot_url || '').trim() ||
    (libraryId ? `https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}` : undefined);
  const disclaimer = String(raw.disclaimer || raw.bylines || '').trim() || undefined;

  const { winScore, winReasons } = scoreWinningAd({
    status,
    daysRunning,
    platforms,
    impressionsText,
    spendText,
    adCopy,
    headline,
    ctaLabel,
    rankIndex,
    sortedByImpressions,
  });

  return {
    id: libraryId ? `lib_${libraryId}` : `ad_${rankIndex}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    libraryId,
    pageName,
    pageId: raw.page_id ? String(raw.page_id) : raw.pageId ? String(raw.pageId) : undefined,
    status,
    startedRunning,
    stoppedRunning,
    daysRunning,
    platforms,
    mediaType,
    impressionsText,
    spendText,
    currency: raw.currency ? String(raw.currency) : undefined,
    adCopy: adCopy || headline || '(No text captured — open snapshot link to view creative)',
    headline,
    ctaLabel,
    snapshotUrl,
    disclaimer,
    rankIndex,
    winScore,
    winReasons,
    source,
  };
}

function formatRangeObject(range: { lower_bound?: string; upper_bound?: string }, currency = ''): string {
  const prefix = currency ? `${currency} ` : '';
  if (range.lower_bound && range.upper_bound) return `${prefix}${range.lower_bound}–${range.upper_bound}`;
  if (range.lower_bound) return `${prefix}${range.lower_bound}+`;
  if (range.upper_bound) return `${prefix}<${range.upper_bound}`;
  return '';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && inQuotes && line[i + 1] === '"') {
      cur += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function parsePastedAdLibraryInput(
  rawText: string,
  sortedByImpressions = true
): { ads: ExtractedAdItem[]; detectedFormat: AdLibrarySource } {
  const trimmed = rawText.trim();
  if (!trimmed) return { ads: [], detectedFormat: 'pasted_text' };

  // 1) Try JSON (from Bookmarklet/Console Extractor OR Graph API /ads_archive export)
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object'
          ? ((parsed as Record<string, unknown>).ads ||
              (parsed as Record<string, unknown>).data ||
              [])
          : [];
      if (Array.isArray(list) && list.length > 0) {
        const ads = list
          .map((item, idx) =>
            item && typeof item === 'object'
              ? normalizeRawAdRecord(item as Record<string, unknown>, idx, 'bookmarklet_json', sortedByImpressions)
              : null
          )
          .filter((a): a is ExtractedAdItem => a !== null);
        if (ads.length > 0) {
          return { ads, detectedFormat: 'bookmarklet_json' };
        }
      }
    } catch {
      // Fall through to CSV / text parser
    }
  }

  // 2) Try CSV (requires header line containing commas and recognizable ad fields)
  const allLines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (
    allLines.length >= 2 &&
    allLines[0].includes(',') &&
    /(page|advertiser|library|copy|body|headline|impression|spend|status)/i.test(allLines[0])
  ) {
    const headers = parseCsvLine(allLines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]+/g, '_'));
    const ads: ExtractedAdItem[] = [];
    for (let i = 1; i < allLines.length; i += 1) {
      const vals = parseCsvLine(allLines[i]);
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? '';
      });
      const mapped = normalizeRawAdRecord(
        {
          libraryId: obj.library_id || obj.id || obj.ad_id,
          pageName: obj.page_name || obj.advertiser || obj.brand || obj.page,
          status: obj.status || obj.active_status,
          startedRunning: obj.started_running || obj.start_date || obj.date_started,
          impressionsText: obj.impressions || obj.impressions_range,
          spendText: obj.spend || obj.amount_spent,
          platforms: obj.platforms || obj.publisher_platforms,
          mediaType: obj.media_type || obj.format,
          adCopy: obj.ad_copy || obj.copy || obj.primary_text || obj.body || obj.text,
          headline: obj.headline || obj.title,
          ctaLabel: obj.cta || obj.cta_label || obj.call_to_action,
          snapshotUrl: obj.snapshot_url || obj.url || obj.link,
        },
        i - 1,
        'csv_import',
        sortedByImpressions
      );
      if (mapped) ads.push(mapped);
    }
    if (ads.length > 0) return { ads, detectedFormat: 'csv_import' };
  }

  // 3) Smart raw Meta Ad Library Ctrl+A / Ctrl+C page-text parser (splits on "Library ID:")
  if (/Library ID:\s*\d+/i.test(trimmed)) {
    const chunks = trimmed.split(/(?=Library ID:\s*\d{6,25})/i).filter((c) => /Library ID:\s*\d{6,25}/i.test(c));
    const ads: ExtractedAdItem[] = [];
    chunks.forEach((chunk, idx) => {
      const lines = chunk.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const idMatch = chunk.match(/Library ID:\s*(\d{6,25})/i);
      const startedMatch = chunk.match(/Started running on\s+([A-Za-z0-9, ]{4,24})/i);
      const impMatch = chunk.match(/(?:Impressions|Est\.\s*impressions)[:\s]*([<>0-9,.kKmMbB\s–-]+)/i);
      const spendMatch = chunk.match(/(?:Spend|Amount spent)[:\s]*([₹$€£৳<>0-9,.kKmMbB\s–-]+)/i);
      const sponsoredIdx = lines.findIndex((l) => /^Sponsored|^Paid for by/i.test(l));
      const disclaimerLine = lines.find((l) => /^Paid for by/i.test(l));
      const pageName =
        sponsoredIdx > 0 && lines[sponsoredIdx - 1]
          ? lines[sponsoredIdx - 1].replace(/^·\s*/, '')
          : lines.find(
              (l) =>
                !/Library ID|Started running|Active|Inactive|Platforms|See ad details|Open Dropdown|This ad has|About this ad|Sponsored|Paid for by/i.test(
                  l
                ) &&
                l.length >= 2 &&
                l.length <= 70
            ) || 'Advertiser';
      const ctaMatch = lines.find((l) =>
        /^(Learn more|Shop now|Sign up|Send message|Send WhatsApp message|Apply now|Contact us|Get quote|Book now|Watch more|Download|Call now|Subscribe|Get offer|Order now)$/i.test(
          l
        )
      );
      const bodyLines = lines.filter(
        (l) =>
          l !== pageName &&
          l !== ctaMatch &&
          l.length > 20 &&
          !/Library ID:|Started running on|Platforms|See ad details|Open Dropdown|This ad has multiple versions|Use this creative|Ads use this creative|See summary details|About this ad|Active|Inactive/i.test(
            l
          )
      );
      const mapped = normalizeRawAdRecord(
        {
          libraryId: idMatch?.[1],
          pageName,
          status: /\bInactive\b/i.test(chunk) ? 'Inactive' : 'Active',
          startedRunning: startedMatch?.[1]?.trim(),
          impressionsText: impMatch?.[1]?.trim(),
          spendText: spendMatch?.[1]?.trim(),
          disclaimer: disclaimerLine,
          adCopy: bodyLines.slice(0, 8).join('\n').slice(0, 1400),
          ctaLabel: ctaMatch,
          mediaType: /video|\b0:\d{2}\b|\b1:\d{2}\b/i.test(chunk) ? 'video' : 'image',
        },
        idx,
        'pasted_text',
        sortedByImpressions
      );
      if (mapped) ads.push(mapped);
    });
    if (ads.length > 0) return { ads, detectedFormat: 'pasted_text' };
  }

  // 4) Fallback: treat separated paragraphs (blank-line blocks) as individual ad copy snippets
  const blocks = trimmed.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b.length >= 25);
  const ads = blocks
    .slice(0, 40)
    .map((block, idx) =>
      normalizeRawAdRecord(
        {
          pageName: `Ad Snippet #${idx + 1}`,
          status: 'Active',
          adCopy: block.slice(0, 1400),
          mediaType: 'unknown',
        },
        idx,
        'pasted_text',
        sortedByImpressions
      )
    )
    .filter((a): a is ExtractedAdItem => a !== null);

  return { ads, detectedFormat: 'pasted_text' };
}

export function loadSavedAdLibraryItems(): ExtractedAdItem[] {
  try {
    const raw = localStorage.getItem(AD_LIBRARY_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object' && typeof item.id === 'string');
  } catch {
    return [];
  }
}

export function saveAdLibraryItems(items: ExtractedAdItem[]): void {
  try {
    localStorage.setItem(AD_LIBRARY_SAVED_KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

export function adsToCsv(ads: ExtractedAdItem[]): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'Library ID',
    'Page Name',
    'Status',
    'Win Score',
    'Started Running',
    'Days Running',
    'Impressions',
    'Spend',
    'Platforms',
    'Media Type',
    'CTA',
    'Headline',
    'Ad Copy',
    'Snapshot URL',
  ];
  const rows = ads.map((ad) =>
    [
      ad.libraryId || '',
      ad.pageName,
      ad.status,
      ad.winScore,
      ad.startedRunning || '',
      ad.daysRunning ?? '',
      ad.impressionsText || '',
      ad.spendText || '',
      ad.platforms.join(' | '),
      ad.mediaType,
      ad.ctaLabel || '',
      ad.headline || '',
      ad.adCopy,
      ad.snapshotUrl || '',
    ]
      .map(esc)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

export function buildStrategySummaryFromAnalysis(
  analysis: AdLibraryAnalysis,
  business?: Partial<BusinessProfile>
): string {
  const lines = [
    `Winning Ad Library Insights — ${analysis.targetBrand || business?.companyName || 'Market Benchmark'}`,
    analysis.overallSummary,
    '',
    'Winning Rules & Patterns:',
    ...analysis.topPatterns.map((p) => `- ${p}`),
    '',
    'High-Converting Hooks:',
    ...analysis.winningHooks.map((h) => `- ${h}`),
    '',
    'Longevity & Scaling Rule:',
    analysis.longevityInsight,
    analysis.strategyBrainRule,
  ];
  return lines.filter(Boolean).join('\n');
}
