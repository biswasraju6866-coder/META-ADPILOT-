import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  getAdCopyLanguageInstruction,
  getLanguagePromptInstruction,
  normalizeGuideLanguage,
} from '../src/data/languages.ts';
import type { BusinessProfile, GuideLanguage } from '../src/types/campaign.ts';
import type {
  ViralPlatform,
  ViralTimeframe,
  ViralVideoItem,
  ViralVideoSource,
} from '../src/types/viralVideos.ts';

interface ViralVideoRouterDeps {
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

function extractGroundedCitations(steps: unknown): ViralVideoSource[] {
  const byUrl = new Map<string, ViralVideoSource>();
  if (!Array.isArray(steps)) return [];
  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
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
  return Array.from(byUrl.values()).slice(0, 14);
}

function buildDirectPlatformSearchUrl(platform: string, title: string, creator: string): string {
  const q = encodeURIComponent(`${title} ${creator}`.trim());
  const p = platform.toLowerCase();
  if (p.includes('youtube')) return `https://www.youtube.com/results?search_query=${q}`;
  if (p.includes('instagram')) return `https://www.google.com/search?q=site:instagram.com/reel+${q}`;
  if (p.includes('facebook')) return `https://www.facebook.com/watch/search/?q=${q}`;
  if (p.includes('tiktok')) return `https://www.tiktok.com/search?q=${q}`;
  return `https://www.youtube.com/results?search_query=${q}`;
}

export function createViralVideoRouter(deps: ViralVideoRouterDeps): express.Router {
  const router = express.Router();

  /**
   * POST /api/viral-videos/discover
   * Uses Gemini with live Google Search grounding to find REAL viral/trending
   * short-form & long-form videos across Instagram Reels, YouTube Shorts,
   * Facebook Reels, YouTube, and TikTok for any niche, brand, or keyword.
   */
  router.post('/discover', async (req, res) => {
    try {
      const { topic, platform, country, timeframe, business, guideLanguage } = (req.body ?? {}) as {
        topic?: string;
        platform?: ViralPlatform;
        country?: string;
        timeframe?: ViralTimeframe;
        business?: Partial<BusinessProfile> | null;
        guideLanguage?: GuideLanguage;
      };

      const cleanTopic = (
        topic?.trim() ||
        business?.productOrService?.trim() ||
        business?.companyName?.trim() ||
        ''
      ).trim();

      if (!cleanTopic) {
        res.status(400).json({
          error: 'Enter a niche, keyword, product, or brand name to find real viral video content.',
        });
        return;
      }

      const selectedPlatform = platform || 'all';
      const selectedCountry = (country || 'IN').toUpperCase();
      const selectedTimeframe = timeframe || '30d';
      const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
      const guideLangDesc = getLanguagePromptInstruction(lang);

      const platformLabel =
        selectedPlatform === 'all'
          ? 'Instagram Reels, YouTube Shorts, Facebook Reels, YouTube, and TikTok'
          : selectedPlatform.replace(/_/g, ' ');

      const countryLabel =
        selectedCountry === 'IN'
          ? 'India'
          : selectedCountry === 'BD'
            ? 'Bangladesh'
            : selectedCountry === 'US'
              ? 'United States'
              : selectedCountry === 'GB'
                ? 'United Kingdom'
                : selectedCountry === 'AE'
                  ? 'UAE'
                  : 'Global';

      const timeframeLabel =
        selectedTimeframe === '7d'
          ? 'the last 7 days (trending right now)'
          : selectedTimeframe === '30d'
            ? 'the last 30 days'
            : selectedTimeframe === '90d'
              ? 'the last 90 days'
              : 'all-time evergreen high-performing viral videos';

      const systemInstruction = `You are a real-time Viral Video Content Finder powered by live Google Search.
Search the LIVE web right now for REAL viral/high-performing videos, Reels, and Shorts in ${countryLabel} matching the user's topic across ${platformLabel} from ${timeframeLabel}.

STRICT GROUNDING RULES:
1. Return ONLY real videos, real creators/brands, and real documented viral trends returned by Google Search. NEVER invent fake URLs, fake view counts, or fake creators.
2. If an exact view count or video URL was NOT present in search results, leave viewsText or videoUrl as "".
3. Write "trendSummary", "hookText", "whyItWentViral", "reusableAngle", and "topPatterns" clearly in ${guideLangDesc}.
4. Find 7 to 10 real viral videos / Reels / Shorts entries, each with:
   - title (exact or accurate title/topic of the viral video)
   - creator (real channel / creator / brand handle found)
   - platform ("Instagram Reels" | "YouTube Shorts" | "Facebook Reels" | "YouTube" | "TikTok")
   - videoUrl (exact real URL from search results if found, e.g. youtube.com/shorts/..., instagram.com/reel/..., etc., else "")
   - sourceUrl (exact webpage/article/post URL backing this finding, or "")
   - sourceTitle (source page title, or "")
   - publishedHint (e.g., "2 weeks ago", "2026", etc., only if found, else "")
   - viewsText (real reported views/plays like "2.4M views", only if found, else "")
   - engagementHint (real likes/shares/comments if reported, else "")
   - durationHint (e.g., "30s", "45s", "8 min", if known, else "")
   - hookText (the opening 3-second hook / visual opener that stopped the scroll)
   - whyItWentViral (1-2 crisp sentences on retention, emotion, proof, or trend mechanic)
   - formatStyle (e.g., "POV Story", "Before/After", "Talking Head Myth-Bust", "Street Interview", "Product Demo", "Tutorial")
   - reusableAngle (how the user can remake this idea for their own brand)
   - viralScore (integer 60 to 99 reflecting real strength/reach signals found)

Return ONLY a valid JSON object (no markdown fences, no commentary) with shape:
{
  "trendSummary": "2-3 sentence overview of what is going viral right now for this niche",
  "topPatterns": ["3 to 5 winning video patterns spotted in real results"],
  "videos": [ { ...fields above... } ]
}`;

      const userInput = `Use Google Search to find REAL viral/trending video content right now:
- Niche / Topic / Brand: "${cleanTopic}"
- Platforms: ${platformLabel}
- Country / Region: ${countryLabel}
- Timeframe: ${timeframeLabel}
- User's Business Context: ${business?.companyName || ''} ${business?.productOrService || ''}

Return strictly the JSON object specified in the system instruction.`;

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

      if (!parsed || !Array.isArray(parsed.videos) || parsed.videos.length === 0) {
        throw new Error(
          rawText
            ? 'AI searched the web but returned an unexpected format. Please try again with a clearer topic.'
            : 'No matching viral videos were found in live search. Try a broader niche keyword.'
        );
      }

      const videos: ViralVideoItem[] = (parsed.videos as Array<Record<string, unknown>>)
        .slice(0, 12)
        .map((item, idx) => {
          const title = String(item.title || '').trim();
          const creator = String(item.creator || 'Creator').trim();
          if (!title) return null;

          const plat = String(item.platform || (selectedPlatform === 'all' ? 'YouTube Shorts' : platformLabel)).trim();
          const rawVideoUrl = String(item.videoUrl || '').trim();
          const rawSourceUrl = String(item.sourceUrl || '').trim();
          const fallbackCite = groundedSources[idx] || groundedSources[0];
          const sourceUrl = rawSourceUrl.startsWith('http') ? rawSourceUrl : fallbackCite?.url;
          const videoUrl = rawVideoUrl.startsWith('http')
            ? rawVideoUrl
            : rawSourceUrl.startsWith('http') && /(youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.watch|tiktok\.com)/i.test(rawSourceUrl)
              ? rawSourceUrl
              : buildDirectPlatformSearchUrl(plat, title, creator);

          const rawScore = Number(item.viralScore);
          const viralScore = Number.isFinite(rawScore) ? Math.max(50, Math.min(99, Math.round(rawScore))) : 80 - idx * 2;

          return {
            id: `vv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            title,
            creator,
            platform: plat,
            videoUrl,
            sourceUrl,
            sourceTitle: String(item.sourceTitle || '').trim() || fallbackCite?.title,
            publishedHint: String(item.publishedHint || '').trim() || undefined,
            viewsText: String(item.viewsText || '').trim() || undefined,
            engagementHint: String(item.engagementHint || '').trim() || undefined,
            durationHint: String(item.durationHint || '').trim() || undefined,
            hookText: String(item.hookText || '').trim() || title,
            whyItWentViral: String(item.whyItWentViral || '').trim(),
            formatStyle: String(item.formatStyle || 'Short-form Reel').trim(),
            reusableAngle: String(item.reusableAngle || '').trim(),
            viralScore,
          } as ViralVideoItem;
        })
        .filter((v): v is ViralVideoItem => v !== null);

      videos.sort((a, b) => b.viralScore - a.viralScore);

      res.json({
        status: 'ok',
        topic: cleanTopic,
        platform: selectedPlatform,
        country: selectedCountry,
        timeframe: selectedTimeframe,
        trendSummary: String(parsed.trendSummary || '').trim(),
        topPatterns: Array.isArray(parsed.topPatterns)
          ? parsed.topPatterns.map(String).filter(Boolean).slice(0, 6)
          : [],
        videos,
        groundedSources,
        searchedAt: new Date().toISOString(),
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/viral-videos/remix-script
   * Turns any real discovered viral video into a ready-to-shoot Reel/Short script
   * tailored specifically to the user's business & target audience.
   */
  router.post('/remix-script', async (req, res) => {
    try {
      const { video, business, guideLanguage } = (req.body ?? {}) as {
        video?: ViralVideoItem;
        business?: Partial<BusinessProfile> | null;
        guideLanguage?: GuideLanguage;
      };

      if (!video || !video.title) {
        res.status(400).json({ error: 'Select a viral video first to generate a brand remix script.' });
        return;
      }

      const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
      const copyLangDesc = getAdCopyLanguageInstruction(
        business?.adCopyLanguage ?? lang,
        business?.additionalAdLanguages
      );

      const scriptSchema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          hookFirst3Sec: { type: 'string', description: 'Exact scroll-stopping opening line + visual action for seconds 0–3.' },
          visualShotList: {
            type: 'array',
            items: { type: 'string' },
            description: '4 to 6 timestamped shots (e.g., "0–3s: Close-up ...", "3–8s: ...").',
          },
          spokenScript: { type: 'string', description: 'Complete ready-to-record 25–45 second voiceover/talking-head script.' },
          onScreenText: {
            type: 'array',
            items: { type: 'string' },
            description: '3 to 5 punchy text overlays for Reels/Shorts.',
          },
          caption: { type: 'string', description: 'Engaging Facebook/Instagram Reel caption with soft CTA.' },
          cta: { type: 'string' },
          audioStyle: { type: 'string', description: 'Recommended pacing, voice tone, and music vibe.' },
          hashtags: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'hookFirst3Sec', 'visualShotList', 'spokenScript', 'onScreenText', 'caption', 'cta', 'audioStyle', 'hashtags'],
      };

      const systemInstruction = `You are a top viral Reels/Shorts scriptwriter and Meta creative director.
Adapt the STRUCTURE & VIRAL MECHANIC of the real reference video into an ORIGINAL, high-retention 30–45 second video script for the user's business.
Write ALL spoken script, hook, on-screen text, and caption lines in ${copyLangDesc}. Never plagiarize the creator's exact brand name or words.`;

      const userPrompt = `Reference Viral Video:
- Title: ${video.title}
- Creator: ${video.creator} (${video.platform})
- Format Style: ${video.formatStyle}
- Hook Mechanic: ${video.hookText}
- Why It Went Viral: ${video.whyItWentViral}
- Reusable Angle: ${video.reusableAngle}

Adapt for My Brand:
- Company: ${business?.companyName || 'My Brand'}
- Product / Service: ${business?.productOrService || 'Core Offer'}
- Key Offer / USP: ${business?.keyOffer || 'Not specified'}
- Target Audience: ${business?.targetAudience || 'Local buyers'}
- Target Location: ${business?.targetLocation || 'India'}
- Goal: ${business?.goal || 'leads'}`;

      const rawOutput = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction,
        input: userPrompt,
        schema: scriptSchema,
        timeoutMs: 28000,
      });

      if (!rawOutput) {
        res.status(502).json({ error: 'AI returned an empty script. Please try again.' });
        return;
      }

      res.json({ script: JSON.parse(rawOutput) });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  return router;
}
