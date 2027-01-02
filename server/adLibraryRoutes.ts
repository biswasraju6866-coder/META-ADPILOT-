import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  AD_LIBRARY_AD_TYPES,
  buildAdLibraryUrl,
  computeDaysRunning,
  isValidMetaAdLibraryUrl,
  parseAdLibraryUrl,
  scoreWinningAd,
  type AdLibraryFilters,
  type AdLibraryGroundedSource,
  type ExtractedAdItem,
} from '../src/types/adLibrary.ts';
import {
  getAdCopyLanguageInstruction,
  getLanguagePromptInstruction,
  normalizeGuideLanguage,
} from '../src/data/languages.ts';
import type { BusinessProfile, GuideLanguage } from '../src/types/campaign.ts';

interface AdLibraryRouterDeps {
  runWithKeyFailover: <T>(
    operation: (client: GoogleGenAI, keyLabel: string) => Promise<T>,
    options?: { liveApi?: boolean; model?: string; skipIfAllCooling?: boolean }
  ) => Promise<T>;
  runStructuredJsonWithHeliumFallback: (params: {
    systemInstruction: string;
    input: string;
    schema: Record<string, unknown>;
    timeoutMs?: number;
  }) => Promise<string>;
  formatGeminiError: (err: unknown) => { status: number; message: string };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractGroundedCitations(steps: unknown): AdLibraryGroundedSource[] {
  const byUrl = new Map<string, AdLibraryGroundedSource>();
  if (!Array.isArray(steps)) return [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }> };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === 'url_citation' && typeof ann.url === 'string' && ann.url.startsWith('http')) {
          if (!byUrl.has(ann.url)) {
            byUrl.set(ann.url, { url: ann.url, title: ann.title });
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 12);
}

function decodeJsonEscaped(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
  } catch {
    return raw
      .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\n/g, '\n')
      .replace(/\\\//g, '/');
  }
}

function extractBalancedObjectsForArchiveIds(html: string, sortedByImpressions: boolean): ExtractedAdItem[] {
  const ads: ExtractedAdItem[] = [];
  const seen = new Set<string>();
  const archiveRe = /"ad_archive_id"\s*:\s*"(\d{6,25})"/g;
  let match: RegExpExecArray | null;

  while ((match = archiveRe.exec(html)) !== null && ads.length < 30) {
    const libraryId = match[1];
    if (seen.has(libraryId)) continue;
    seen.add(libraryId);

    // Inspect a local slice around the matched ad_archive_id for real embedded snapshot fields
    const start = Math.max(0, match.index - 400);
    const end = Math.min(html.length, match.index + 2400);
    const slice = html.slice(start, end);

    const pageNameMatch = slice.match(/"page_name"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const pageIdMatch = slice.match(/"page_id"\s*:\s*"(\d+)"/);
    const bodyMatch =
      slice.match(/"body"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/) ||
      slice.match(/"markup"\s*:\s*\{\s*"__html"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const titleMatch = slice.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const ctaMatch = slice.match(/"cta_text"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const activeMatch = slice.match(/"is_active"\s*:\s*(true|false)/);
    const startTsMatch = slice.match(/"start_date"\s*:\s*(\d{9,11})/);
    const bylineMatch = slice.match(/"byline"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    const displayFormatMatch = slice.match(/"display_format"\s*:\s*"([A-Z_]+)"/);

    const pageName = pageNameMatch ? decodeJsonEscaped(pageNameMatch[1]).trim() : 'Advertiser';
    const adCopy = bodyMatch
      ? decodeJsonEscaped(bodyMatch[1]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      : '';
    const headline = titleMatch ? decodeJsonEscaped(titleMatch[1]).trim() : undefined;
    const ctaLabel = ctaMatch ? decodeJsonEscaped(ctaMatch[1]).trim() : undefined;
    const startedRunning = startTsMatch
      ? new Date(Number(startTsMatch[1]) * 1000).toISOString().slice(0, 10)
      : undefined;
    const daysRunning = computeDaysRunning(startedRunning);
    const status = activeMatch?.[1] === 'false' ? 'Inactive' : 'Active';
    const mediaType = displayFormatMatch
      ? displayFormatMatch[1].toLowerCase().includes('video')
        ? 'video'
        : displayFormatMatch[1].toLowerCase()
      : slice.includes('"video_sd_url"') || slice.includes('"video_hd_url"')
        ? 'video'
        : 'image';

    const platforms: string[] = [];
    if (/"FACEBOOK"/i.test(slice)) platforms.push('Facebook');
    if (/"INSTAGRAM"/i.test(slice)) platforms.push('Instagram');
    if (/"AUDIENCE_NETWORK"/i.test(slice)) platforms.push('Audience Network');
    if (/"MESSENGER"/i.test(slice)) platforms.push('Messenger');

    if (!adCopy && !headline && pageName === 'Advertiser') continue;

    const { winScore, winReasons } = scoreWinningAd({
      status,
      daysRunning,
      platforms: platforms.length > 0 ? platforms : ['Facebook'],
      adCopy,
      headline,
      ctaLabel,
      rankIndex: ads.length,
      sortedByImpressions,
    });

    ads.push({
      id: `lib_${libraryId}`,
      libraryId,
      pageName,
      pageId: pageIdMatch?.[1],
      status,
      startedRunning,
      daysRunning,
      platforms: platforms.length > 0 ? platforms : ['Facebook'],
      mediaType,
      adCopy: adCopy || headline || '(Open Meta Ad Library snapshot link to view creative)',
      headline,
      ctaLabel,
      snapshotUrl: `https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}`,
      disclaimer: bylineMatch ? decodeJsonEscaped(bylineMatch[1]).trim() : undefined,
      rankIndex: ads.length,
      winScore,
      winReasons,
      source: 'page_html',
    });
  }

  return ads;
}

export function createAdLibraryRouter(deps: AdLibraryRouterDeps): express.Router {
  const router = express.Router();

  async function discoverWinningAdsWithAiSearch(params: {
    filters: AdLibraryFilters;
    business?: Partial<BusinessProfile> | null;
    guideLanguage?: GuideLanguage;
  }): Promise<{
    ads: ExtractedAdItem[];
    groundedSources: AdLibraryGroundedSource[];
    searchSummary: string;
  }> {
    const { filters, business, guideLanguage } = params;
    const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
    const guideLangDesc = getLanguagePromptInstruction(lang);
    const sortedByImpressions = filters.sortMode === 'total_impressions';

    const countryName =
      filters.country === 'IN'
        ? 'India'
        : filters.country === 'BD'
          ? 'Bangladesh'
          : filters.country === 'US'
            ? 'United States'
            : filters.country === 'GB'
              ? 'United Kingdom'
              : filters.country === 'AE'
                ? 'United Arab Emirates'
                : filters.country || 'India';

    const categoryDesc =
      filters.adType === 'political_and_issue_ads'
        ? 'political, election, and social issue ads (Meta Ad Library transparency reports & top spenders/impressions)'
        : filters.adType === 'all'
          ? 'commercial / brand Meta ads (Facebook & Instagram winning ads)'
          : `${filters.adType.replace(/_/g, ' ')} Meta ads`;

    const queryFocus = filters.query.trim()
      ? `specifically for brand/keyword/competitor: "${filters.query.trim()}"`
      : business?.companyName?.trim() || business?.productOrService?.trim()
        ? filters.adType === 'political_and_issue_ads'
          ? `top highest-impression / highest-spend active advertisers in ${countryName} (also note insights usable for "${business?.productOrService || business?.companyName}")`
          : `for industry/brand: "${business?.companyName || business?.productOrService}" (${business?.productOrService || ''})`
        : `for the highest-impression, top-spending advertisers in ${countryName}`;

    const systemInstruction = `You are a Meta Ad Library live web research engine using Google Search.
Search the LIVE web for real, documented ${categoryDesc} in ${countryName} ${queryFocus}.
Target reference URL: ${filters.url}

STRICT GROUNDING RULES:
1. Report ONLY real advertisers, real organizations/brands, and real documented Meta ad campaigns/reports returned by Google Search. NEVER fabricate fake Library IDs, fake spend figures, or fake advertisers.
2. If an exact numeric spend/impression range or start date is NOT confirmed in search results, leave that field as "".
3. For each real advertiser/campaign found (return 6 to 10 results), capture:
   - pageName (exact real advertiser/brand/party/organization name)
   - libraryId (ONLY if an exact Meta Ad Library ID appeared in search results, else "")
   - status ("Active" or "Reported High-Reach")
   - startedRunning (YYYY-MM-DD or month/year ONLY if confirmed in search results, else "")
   - impressionsText (real reported impressions/reach figure/range if found, else "")
   - spendText (real reported spend figure/range if found, else "")
   - platforms (array like ["Facebook", "Instagram"])
   - mediaType ("video", "image", "carousel", or "unknown")
   - headline (short campaign headline / core message)
   - adCopy (real documented ad theme, messaging hook, or quoted copy snippet found in search results, 2-4 crisp sentences written clearly in ${guideLangDesc})
   - ctaLabel (likely/reported CTA like "Learn more", "Send WhatsApp message", "Sign up", or "")
   - disclaimer (e.g., "Paid for by ..." if political/issue ad and found, else "")
   - sourceUrl (exact webpage URL from your search findings backing this entry, or "")
   - sourceTitle (title of that source webpage, or "")
   - winNote (1 crisp line explaining WHY this campaign achieves high impressions/performance)

Return ONLY a valid JSON object (no markdown fences, no commentary before or after) with this exact shape:
{
  "searchSummary": "2-3 sentence summary of what live web research found in ${guideLangDesc}",
  "ads": [ { ...fields above... } ]
}`;

    const userInput = `Use Google Search right now to find the top winning / highest-impression Meta Ad Library advertisers & campaigns matching:
- URL: ${filters.url}
- Country: ${countryName} (${filters.country})
- Category: ${filters.adType}
- Status: ${filters.activeStatus}
- Media Filter: ${filters.mediaType}
- Sort: ${filters.sortMode} (${filters.sortDirection})
- Keyword / Brand: ${filters.query || '(Top Advertisers Overall)'}

Return strictly the JSON object described in the system instruction.`;

    const interaction = await deps.runWithKeyFailover(
      async (client) => {
        return client.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: systemInstruction,
          input: userInput,
          tools: [{ type: 'google_search' }],
          generation_config: {
            thinking_level: 'low',
          },
        });
      },
      { model: 'gemini-helium', skipIfAllCooling: false }
    );

    const rawText = (interaction.output_text ?? '').trim();
    const groundedSources = extractGroundedCitations(interaction.steps);
    const parsed = extractJsonObject(rawText);

    if (!parsed || !Array.isArray(parsed.ads) || parsed.ads.length === 0) {
      throw new Error(
        rawText
          ? 'AI completed web search, but returned an unexpected format. Please try again with a more specific brand or keyword.'
          : 'AI web search returned no matching Meta Ad Library results for that query.'
      );
    }

    const searchSummary = String(parsed.searchSummary || '').trim();
    const ads: ExtractedAdItem[] = (parsed.ads as Array<Record<string, unknown>>)
      .slice(0, 12)
      .map((item, idx) => {
        const pageName = String(item.pageName || '').trim();
        const adCopy = String(item.adCopy || '').trim();
        if (!pageName) return null;

        const libraryId = String(item.libraryId || '').replace(/[^\d]/g, '') || undefined;
        const status = String(item.status || 'Active').trim();
        const startedRunning = String(item.startedRunning || '').trim() || undefined;
        const daysRunning = computeDaysRunning(startedRunning);
        const platforms = Array.isArray(item.platforms)
          ? item.platforms.map(String).filter(Boolean)
          : ['Facebook', 'Instagram'];
        const impressionsText = String(item.impressionsText || '').trim() || undefined;
        const spendText = String(item.spendText || '').trim() || undefined;
        const headline = String(item.headline || '').trim() || undefined;
        const ctaLabel = String(item.ctaLabel || '').trim() || undefined;
        const disclaimer = String(item.disclaimer || '').trim() || undefined;
        const winNote = String(item.winNote || '').trim();

        const rawSourceUrl = String(item.sourceUrl || '').trim();
        const fallbackSource = groundedSources[idx] || groundedSources[0];
        const sourceUrl = rawSourceUrl.startsWith('http') ? rawSourceUrl : fallbackSource?.url;
        const sourceTitle = String(item.sourceTitle || '').trim() || fallbackSource?.title;

        const snapshotUrl = libraryId
          ? `https://www.facebook.com/ads/library/?id=${encodeURIComponent(libraryId)}`
          : buildAdLibraryUrl({
              query: pageName,
              country: filters.country || 'IN',
              adType: filters.adType || 'political_and_issue_ads',
              activeStatus: filters.activeStatus || 'active',
              mediaType: filters.mediaType || 'all',
              sortMode: filters.sortMode || 'total_impressions',
              sortDirection: filters.sortDirection || 'desc',
              isTargetedCountry: filters.isTargetedCountry,
              pageId: '',
            });

        const { winScore, winReasons } = scoreWinningAd({
          status,
          daysRunning,
          platforms,
          impressionsText,
          spendText,
          adCopy,
          headline,
          ctaLabel,
          rankIndex: idx,
          sortedByImpressions,
        });

        const mergedReasons = winNote
          ? [winNote.slice(0, 56), ...winReasons.filter((r) => r !== winNote)].slice(0, 4)
          : winReasons;

        return {
          id: libraryId ? `lib_${libraryId}` : `ai_${idx}_${pageName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`,
          libraryId,
          pageName,
          status,
          startedRunning,
          daysRunning,
          platforms,
          mediaType: String(item.mediaType || 'unknown').toLowerCase(),
          impressionsText,
          spendText,
          adCopy: adCopy || headline || 'Click "View" to inspect this advertiser’s active creatives in Meta Ad Library.',
          headline,
          ctaLabel,
          snapshotUrl,
          sourceUrl,
          sourceTitle,
          disclaimer,
          rankIndex: idx,
          winScore,
          winReasons: mergedReasons,
          source: 'ai_web_search' as const,
        } as ExtractedAdItem;
      })
      .filter((a): a is ExtractedAdItem => a !== null);

    if (ads.length === 0) {
      throw new Error('AI web search did not return any verified advertisers for that query. Try a broader keyword or brand name.');
    }

    ads.sort((a, b) => b.winScore - a.winScore);
    return { ads, groundedSources, searchSummary };
  }

  /**
   * POST /api/ad-library/ai-discover
   * Uses Gemini with live Google Search grounding to find REAL active/top-impression
   * Meta Ad Library advertisers, documented campaigns, hooks, spend/impression facts,
   * and clickable source links automatically in 1 click.
   */
  router.post('/ai-discover', async (req, res) => {
    try {
      const { url, query, country, adType, activeStatus, mediaType, sortMode, business, guideLanguage } =
        (req.body ?? {}) as {
          url?: string;
          query?: string;
          country?: string;
          adType?: AdLibraryFilters['adType'];
          activeStatus?: AdLibraryFilters['activeStatus'];
          mediaType?: AdLibraryFilters['mediaType'];
          sortMode?: AdLibraryFilters['sortMode'];
          business?: Partial<BusinessProfile> | null;
          guideLanguage?: GuideLanguage;
        };

      let filters: AdLibraryFilters;
      if (url && isValidMetaAdLibraryUrl(url)) {
        filters = parseAdLibraryUrl(url);
        if (typeof query === 'string' && query.trim() && !filters.query) {
          filters = { ...filters, query: query.trim() };
        }
      } else {
        const base = {
          query: (query || '').trim(),
          country: (country || 'IN').toUpperCase(),
          adType: adType || 'political_and_issue_ads',
          activeStatus: activeStatus || 'active',
          mediaType: mediaType || 'all',
          sortMode: sortMode || 'total_impressions',
          sortDirection: 'desc' as const,
          isTargetedCountry: false,
          pageId: '',
        };
        filters = { ...base, url: buildAdLibraryUrl(base) };
      }

      const result = await discoverWinningAdsWithAiSearch({
        filters,
        business,
        guideLanguage,
      });

      res.json({
        status: 'ok',
        source: 'ai_web_search',
        parsedFilters: filters,
        normalizedUrl: filters.url,
        ads: result.ads,
        groundedSources: result.groundedSources,
        searchSummary: result.searchSummary,
        message: `AI searched the live web and found ${result.ads.length} real top-performing Meta Ad Library advertisers & campaigns.`,
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/ad-library/extract
   * Real extraction pipeline (zero mock/fabricated ads):
   * 1) Validates official facebook.com/ads/library URL and parses all filters.
   * 2) If server-side META_AD_LIBRARY_TOKEN or META_PAGE_ACCESS_TOKEN is configured, queries official Graph API /ads_archive.
   * 3) Otherwise performs a real best-effort public HTML fetch & parses any embedded ad_archive_id snapshots.
   * 4) If Meta returns a login/bot wall, reports `status: 'meta_blocked'` cleanly with instructions for the 2-second copy/extractor workflow.
   */
  router.post('/extract', async (req, res) => {
    try {
      const { url, limit } = (req.body ?? {}) as { url?: string; limit?: number };
      const rawUrl = typeof url === 'string' ? url.trim() : '';

      if (!rawUrl || !isValidMetaAdLibraryUrl(rawUrl)) {
        res.status(400).json({
          error: 'Please enter a valid Meta Ad Library URL (must start with https://www.facebook.com/ads/library/).',
        });
        return;
      }

      const parsedFilters = parseAdLibraryUrl(rawUrl);
      const sortedByImpressions = parsedFilters.sortMode === 'total_impressions';
      const maxItems = Math.max(5, Math.min(50, Number(limit) || 25));
      const metaToken = (process.env.META_AD_LIBRARY_TOKEN || process.env.META_PAGE_ACCESS_TOKEN || '').trim();
      const apiConfigured = Boolean(metaToken);

      // Tier 1: Official Meta Graph API ads_archive (works for Political & Issue ads in IN + all ads in EU/UK when verified token exists)
      let apiErrorMessage: string | null = null;
      if (apiConfigured) {
        try {
          const adTypeMeta =
            AD_LIBRARY_AD_TYPES.find((t) => t.value === parsedFilters.adType)?.apiValue || 'POLITICAL_AND_ISSUE_ADS';
          const graphParams = new URLSearchParams();
          graphParams.set('access_token', metaToken);
          graphParams.set('ad_type', adTypeMeta);
          graphParams.set(
            'ad_active_status',
            parsedFilters.activeStatus === 'active'
              ? 'ACTIVE'
              : parsedFilters.activeStatus === 'inactive'
                ? 'INACTIVE'
                : 'ALL'
          );
          if (parsedFilters.country && parsedFilters.country !== 'ALL') {
            graphParams.set('ad_reached_countries', JSON.stringify([parsedFilters.country]));
          } else {
            graphParams.set('ad_reached_countries', JSON.stringify(['IN']));
          }
          if (parsedFilters.pageId) {
            graphParams.set('search_page_ids', parsedFilters.pageId);
          } else if (parsedFilters.query) {
            graphParams.set('search_terms', parsedFilters.query);
          } else if (adTypeMeta === 'POLITICAL_AND_ISSUE_ADS') {
            graphParams.set('search_terms', 'a');
          }
          if (parsedFilters.mediaType && parsedFilters.mediaType !== 'all') {
            graphParams.set('media_type', parsedFilters.mediaType.toUpperCase());
          }
          graphParams.set(
            'fields',
            'id,page_id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_captions,ad_delivery_start_time,ad_delivery_stop_time,publisher_platforms,impressions,spend,ad_snapshot_url,bylines,currency'
          );
          graphParams.set('limit', String(maxItems));

          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 14000);
          const apiRes = await fetch(`https://graph.facebook.com/v21.0/ads_archive?${graphParams.toString()}`, {
            signal: controller.signal,
          });
          clearTimeout(timer);

          const apiData = (await apiRes.json()) as {
            data?: Array<Record<string, unknown>>;
            error?: { message?: string };
          };

          if (!apiRes.ok) {
            apiErrorMessage = apiData?.error?.message || `Meta Graph API returned HTTP ${apiRes.status}`;
          } else if (Array.isArray(apiData.data) && apiData.data.length > 0) {
            const ads: ExtractedAdItem[] = apiData.data.map((row, idx) => {
              const id = String(row.id || idx);
              const bodies = Array.isArray(row.ad_creative_bodies)
                ? row.ad_creative_bodies.map(String).filter(Boolean).join('\n')
                : '';
              const titles = Array.isArray(row.ad_creative_link_titles)
                ? row.ad_creative_link_titles.map(String).filter(Boolean)[0]
                : undefined;
              const startStr = row.ad_delivery_start_time ? String(row.ad_delivery_start_time).slice(0, 10) : undefined;
              const stopStr = row.ad_delivery_stop_time ? String(row.ad_delivery_stop_time).slice(0, 10) : undefined;
              const daysRunning = computeDaysRunning(startStr, stopStr);
              const platforms = Array.isArray(row.publisher_platforms)
                ? row.publisher_platforms.map((p) => String(p))
                : ['Facebook'];
              const impObj = row.impressions as { lower_bound?: string; upper_bound?: string } | undefined;
              const spendObj = row.spend as { lower_bound?: string; upper_bound?: string } | undefined;
              const cur = row.currency ? `${String(row.currency)} ` : '';
              const impressionsText = impObj
                ? impObj.lower_bound && impObj.upper_bound
                  ? `${impObj.lower_bound}–${impObj.upper_bound}`
                  : impObj.lower_bound
                    ? `${impObj.lower_bound}+`
                    : undefined
                : undefined;
              const spendText = spendObj
                ? spendObj.lower_bound && spendObj.upper_bound
                  ? `${cur}${spendObj.lower_bound}–${spendObj.upper_bound}`
                  : spendObj.lower_bound
                    ? `${cur}${spendObj.lower_bound}+`
                    : undefined
                : undefined;
              const status = stopStr ? 'Inactive' : 'Active';
              const { winScore, winReasons } = scoreWinningAd({
                status,
                daysRunning,
                platforms,
                impressionsText,
                spendText,
                adCopy: bodies,
                headline: titles,
                rankIndex: idx,
                sortedByImpressions,
              });
              return {
                id: `lib_${id}`,
                libraryId: id,
                pageName: String(row.page_name || 'Advertiser'),
                pageId: row.page_id ? String(row.page_id) : undefined,
                status,
                startedRunning: startStr,
                stoppedRunning: stopStr,
                daysRunning,
                platforms,
                mediaType: parsedFilters.mediaType === 'video' ? 'video' : 'unknown',
                impressionsText,
                spendText,
                currency: row.currency ? String(row.currency) : undefined,
                adCopy: bodies || titles || '(Open snapshot URL to preview creative)',
                headline: titles,
                snapshotUrl: row.ad_snapshot_url
                  ? String(row.ad_snapshot_url)
                  : `https://www.facebook.com/ads/library/?id=${encodeURIComponent(id)}`,
                disclaimer: row.bylines ? String(row.bylines) : undefined,
                rankIndex: idx,
                winScore,
                winReasons,
                source: 'meta_api' as const,
              };
            });

            ads.sort((a, b) => b.winScore - a.winScore);
            res.json({
              status: 'ok',
              source: 'meta_api',
              apiConfigured: true,
              parsedFilters,
              normalizedUrl: parsedFilters.url,
              ads,
              message: `Fetched ${ads.length} live ads from the official Meta Ad Library API.`,
            });
            return;
          }
        } catch (apiErr) {
          apiErrorMessage = apiErr instanceof Error ? apiErr.message : 'Meta Graph API request failed';
        }
      }

      // Tier 2: Best-effort direct HTML fetch of the provided public Meta Ad Library URL
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 11000);
        const pageRes = await fetch(parsedFilters.url, {
          signal: controller.signal,
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
          },
        });
        clearTimeout(timer);

        const html = await pageRes.text();
        const extracted = extractBalancedObjectsForArchiveIds(html, sortedByImpressions);
        if (extracted.length > 0) {
          extracted.sort((a, b) => b.winScore - a.winScore);
          res.json({
            status: 'ok',
            source: 'page_html',
            apiConfigured,
            parsedFilters,
            normalizedUrl: parsedFilters.url,
            ads: extracted,
            message: `Extracted ${extracted.length} live ads directly from the Meta Ad Library page.`,
          });
          return;
        }
      } catch {
        // Fall through cleanly to meta_blocked response
      }

      // Tier 3: Automatically use Gemini live Google Search grounding so the AI finds real winning ads in 1 click!
      try {
        const { business, guideLanguage } = (req.body ?? {}) as {
          business?: Partial<BusinessProfile> | null;
          guideLanguage?: GuideLanguage;
        };
        const aiResult = await discoverWinningAdsWithAiSearch({
          filters: parsedFilters,
          business,
          guideLanguage,
        });
        res.json({
          status: 'ok',
          source: 'ai_web_search',
          apiConfigured,
          parsedFilters,
          normalizedUrl: parsedFilters.url,
          ads: aiResult.ads,
          groundedSources: aiResult.groundedSources,
          searchSummary: aiResult.searchSummary,
          message: `AI searched the live web and found ${aiResult.ads.length} real top-performing Meta Ad Library advertisers & campaigns.`,
        });
        return;
      } catch (aiErr) {
        const formatted = deps.formatGeminiError(aiErr);
        res.json({
          status: 'meta_blocked',
          source: null,
          apiConfigured,
          apiError: apiErrorMessage || formatted.message,
          parsedFilters,
          normalizedUrl: parsedFilters.url,
          ads: [],
          message: formatted.message,
        });
      }
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/ad-library/analyze
   * Uses Gemini to reverse-engineer real extracted winning ads and produce
   * 3 original, policy-safe brand-adapted winning ads for the user's business.
   */
  router.post('/analyze', async (req, res) => {
    try {
      const { ads, brandName, business, guideLanguage } = (req.body ?? {}) as {
        ads?: ExtractedAdItem[];
        brandName?: string;
        business?: Partial<BusinessProfile> | null;
        guideLanguage?: GuideLanguage;
      };

      if (!Array.isArray(ads) || ads.length === 0) {
        res.status(400).json({
          error: 'Extract or paste at least 1 real ad from Meta Ad Library before running AI winning-ad analysis.',
        });
        return;
      }

      const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
      const guideLangDesc = getLanguagePromptInstruction(lang);
      const copyLangDesc = getAdCopyLanguageInstruction(
        business?.adCopyLanguage ?? lang,
        business?.additionalAdLanguages
      );

      const compactAds = ads
        .slice(0, 20)
        .map((ad, idx) => ({
          rank: idx + 1,
          libraryId: ad.libraryId || undefined,
          pageName: ad.pageName,
          status: ad.status,
          daysRunning: ad.daysRunning,
          impressions: ad.impressionsText || undefined,
          spend: ad.spendText || undefined,
          mediaType: ad.mediaType,
          platforms: ad.platforms,
          cta: ad.ctaLabel || undefined,
          headline: ad.headline || undefined,
          adCopy: (ad.adCopy || '').slice(0, 600),
          winScore: ad.winScore,
        }));

      const targetBrand =
        brandName?.trim() || business?.companyName?.trim() || business?.productOrService?.trim() || 'Your Brand';

      const analysisSchema = {
        type: 'object',
        properties: {
          overallSummary: {
            type: 'string',
            description: '2-3 crisp sentences explaining what makes the top winning ads stand out.',
          },
          topPatterns: {
            type: 'array',
            items: { type: 'string' },
            description: '4 to 5 concrete winning patterns observed directly in the provided ads.',
          },
          winningHooks: {
            type: 'array',
            items: { type: 'string' },
            description: '3 to 5 strong opening hook formulas extracted from the real ads.',
          },
          creativeAngles: {
            type: 'array',
            items: { type: 'string' },
            description: '3 to 4 repeatable creative angles (visual + message structure).',
          },
          ctaBreakdown: {
            type: 'array',
            items: { type: 'string' },
            description: '2 to 4 observations on CTAs, offers, and trust proof used.',
          },
          longevityInsight: {
            type: 'string',
            description: 'Key takeaway from how long top ads ran and how impressions/reach relate to scaling.',
          },
          brandAdaptedAds: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                angle: { type: 'string' },
                hook: { type: 'string' },
                primaryText: { type: 'string' },
                headline: { type: 'string' },
                cta: { type: 'string' },
                recommendedFormat: { type: 'string' },
                inspiredBy: { type: 'string' },
              },
              required: ['angle', 'hook', 'primaryText', 'headline', 'cta', 'recommendedFormat', 'inspiredBy'],
            },
            description: 'Exactly 3 original, Meta-policy-safe winning ad drafts adapted for the target brand.',
          },
          testingPlan: {
            type: 'array',
            items: { type: 'string' },
            description: '3 to 4 practical steps to test these 3 adapted ads in Meta Ads Manager.',
          },
          strategyBrainRule: {
            type: 'string',
            description: 'One concise reusable rule to save into the Strategy Brain.',
          },
        },
        required: [
          'overallSummary',
          'topPatterns',
          'winningHooks',
          'creativeAngles',
          'ctaBreakdown',
          'longevityInsight',
          'brandAdaptedAds',
          'testingPlan',
          'strategyBrainRule',
        ],
      };

      const systemInstruction = `You are a senior Meta Ads creative strategist reverse-engineering REAL winning ads from Meta Ad Library.
RULES:
1. Base EVERY pattern, hook, angle, and longevity takeaway strictly on the actual ads supplied below. Never fabricate impressions, spend, or fake advertisers.
2. When writing "overallSummary", "topPatterns", "winningHooks", "creativeAngles", "ctaBreakdown", "longevityInsight", "testingPlan", and "strategyBrainRule", write in ${guideLangDesc}.
3. For the 3 "brandAdaptedAds" ("hook", "primaryText", "headline"), write crisp, original, ready-to-paste copy in ${copyLangDesc} — never copy/plagiarize competitor names or protected text; adapt the winning STRUCTURE & PERSUASION ANGLE cleanly for the user's brand.`;

      const userPrompt = `Analyze these ${compactAds.length} real extracted Meta Ad Library ads and adapt 3 winning ad concepts for:
- Brand / Company: ${targetBrand}
- Product / Service: ${business?.productOrService || 'Not specified'}
- Key Offer / USP: ${business?.keyOffer || 'Not specified'}
- Target Audience: ${business?.targetAudience || 'Broad local buyers'}
- Target Location: ${business?.targetLocation || 'India'}
- Goal: ${business?.goal || 'leads'}

Extracted Real Meta Ad Library Ads:
${JSON.stringify(compactAds, null, 2)}`;

      const rawOutput = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction,
        input: userPrompt,
        schema: analysisSchema,
        timeoutMs: 32000,
      });

      if (!rawOutput) {
        res.status(502).json({
          error: 'AI returned an empty analysis. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawOutput) as Record<string, unknown>;
      res.json({
        analysis: {
          ...parsed,
          analyzedAt: new Date().toISOString(),
          analyzedCount: compactAds.length,
          targetBrand,
        },
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  return router;
}
