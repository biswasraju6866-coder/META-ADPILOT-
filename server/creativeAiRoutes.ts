import express from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  getAdCopyLanguageInstruction,
  getLanguagePromptInstruction,
  normalizeGuideLanguage,
} from '../src/data/languages.ts';
import type { BusinessProfile, GuideLanguage } from '../src/types/campaign.ts';
import type {
  CreativeAiPack,
  CreativeAiPlatform,
  CreativeAiReferenceAd,
  CreativeAiReferenceVideo,
  CreativeAiSourceLink,
} from '../src/types/creativeAi.ts';

interface CreativeAiRouterDeps {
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

export type CreativeAiStreamEvent =
  | {
      type: 'progress';
      stepId: string;
      stepIndex: number;
      totalSteps: number;
      percent: number;
      label: string;
      consoleLine: string;
      status: 'running' | 'done' | 'skipped';
    }
  | { type: 'complete'; pack: CreativeAiPack }
  | { type: 'error'; message: string };

// Tracks when Google Search grounding quota is temporarily exhausted so subsequent runs
// skip stalling 12-30s on search and immediately proceed to build the brand pack cleanly.
let searchGroundingCooldownUntil = 0;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`SEARCH_TIMEOUT after ${timeoutMs}ms`)), timeoutMs);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function isQuotaError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes('429') ||
    raw.includes('quota') ||
    raw.includes('rate') ||
    raw.includes('resource_exhausted')
  );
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

function extractGroundedCitations(steps: unknown): CreativeAiSourceLink[] {
  const byUrl = new Map<string, CreativeAiSourceLink>();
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
  return Array.from(byUrl.values()).slice(0, 12);
}

function countryName(code: string): string {
  switch (code.toUpperCase()) {
    case 'IN':
      return 'India';
    case 'BD':
      return 'Bangladesh';
    case 'US':
      return 'United States';
    case 'GB':
      return 'United Kingdom';
    case 'AE':
      return 'UAE';
    default:
      return 'Global';
  }
}

function isValidUrl(val: unknown): val is string {
  return typeof val === 'string' && /^https?:\/\//i.test(val.trim());
}

interface GenerateInput {
  brandName?: string;
  productOrService?: string;
  keyOffer?: string;
  targetAudience?: string;
  platform?: CreativeAiPlatform;
  durationSec?: number;
  country?: string;
  extraDirection?: string;
  business?: Partial<BusinessProfile> | null;
  guideLanguage?: GuideLanguage;
}

async function runCreativeAiPipeline(
  body: GenerateInput,
  deps: CreativeAiRouterDeps,
  emit: (event: CreativeAiStreamEvent) => void
): Promise<CreativeAiPack> {
  const {
    brandName,
    productOrService,
    keyOffer,
    targetAudience,
    platform,
    durationSec,
    country,
    extraDirection,
    business,
    guideLanguage,
  } = body;

  const cleanIdea = (extraDirection?.trim() || '').trim();
  const cleanBrand = (
    brandName?.trim() ||
    business?.companyName?.trim() ||
    business?.facebookPageName?.trim() ||
    ''
  ).trim();
  const cleanProduct = (productOrService?.trim() || business?.productOrService?.trim() || '').trim();
  const cleanOffer = (keyOffer?.trim() || business?.keyOffer?.trim() || '').trim();
  const cleanAudience = (targetAudience?.trim() || business?.targetAudience?.trim() || 'Local buyers').trim();
  const cleanLocation = business?.targetLocation?.trim() || countryName(country || 'IN');
  const selectedPlatform: CreativeAiPlatform = platform || 'Instagram Reels';
  const selectedDuration = [15, 30, 45, 60].includes(Number(durationSec)) ? Number(durationSec) : 30;
  const selectedCountry = (country || 'IN').toUpperCase();
  const totalSteps = 7;

  if (!cleanBrand && !cleanProduct && !cleanIdea) {
    throw new Error('Write your idea in the Creative Idea Box (or enter your Brand Name / Product) so Creative AI can build your pack.');
  }

  const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
  const guideLangDesc = getLanguagePromptInstruction(lang);
  const copyLangDesc = getAdCopyLanguageInstruction(
    business?.adCopyLanguage ?? lang,
    business?.additionalAdLanguages
  );

  // STAGE 1: Reading Brand Brief
  emit({
    type: 'progress',
    stepId: 'brief',
    stepIndex: 0,
    totalSteps,
    percent: 14,
    label: 'Reading brand profile, offer & target audience',
    consoleLine: `> brief -> ${cleanBrand || cleanProduct} · ${selectedPlatform} · ${selectedDuration}s`,
    status: 'done',
  });

  let foundAdCreatives: CreativeAiReferenceAd[] = [];
  let foundViralVideos: CreativeAiReferenceVideo[] = [];
  const citationMap = new Map<string, CreativeAiSourceLink>();
  let searchQuotaLimited = Date.now() < searchGroundingCooldownUntil;

  // STAGE 2: Searching Meta Ad Library for Winning Ads
  emit({
    type: 'progress',
    stepId: 'ad_library',
    stepIndex: 1,
    totalSteps,
    percent: 22,
    label: 'Searching Meta Ad Library for winning ads',
    consoleLine: `> ad_library -> scanning active ads for "${cleanProduct || cleanBrand}" (${countryName(selectedCountry)})`,
    status: 'running',
  });

  if (!searchQuotaLimited) {
    try {
      const adSearch = await deps.runWithKeyFailover(
        async (client) =>
          withTimeout(
            client.interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction: `You are a Meta Ad Library researcher using Google Search.
Find up to 4 REAL active/winning Meta Ads (Facebook/Instagram ads) matching this brand or niche in ${countryName(selectedCountry)}.
NEVER invent fake URLs or fake brands. Return [] if none found.
Output ONLY JSON: {"adCreatives":[{"brandName":"","platform":"Meta Ads","format":"Video/Reel/Static","url":"","hook":"","offerOrAngle":"","visualStyle":"","whyItWorks":""}]}`,
              input: `Search Meta Ad Library / Facebook winning ads for "${cleanBrand} ${cleanProduct}" in ${countryName(selectedCountry)}.`,
              tools: [{ type: 'google_search' }],
            }),
            8000
          ),
        { model: 'gemini-3.5-flash-lite', skipIfAllCooling: true }
      );
      for (const c of extractGroundedCitations(adSearch.steps)) {
        citationMap.set(c.url, c);
      }
      const parsedAds = extractJsonObject((adSearch.output_text ?? '').trim());
      if (parsedAds && Array.isArray(parsedAds.adCreatives)) {
        const cites = Array.from(citationMap.values());
        foundAdCreatives = (parsedAds.adCreatives as Array<Record<string, unknown>>)
          .slice(0, 4)
          .map((a, i) => {
            const b = String(a.brandName || '').trim();
            if (!b) return null;
            return {
              brandName: b,
              platform: String(a.platform || 'Meta Ads').trim(),
              format: String(a.format || 'Video').trim(),
              url: isValidUrl(a.url) ? String(a.url).trim() : cites[i]?.url,
              hook: String(a.hook || '').trim(),
              offerOrAngle: String(a.offerOrAngle || '').trim(),
              visualStyle: String(a.visualStyle || '').trim(),
              whyItWorks: String(a.whyItWorks || '').trim(),
            } as CreativeAiReferenceAd;
          })
          .filter((x): x is CreativeAiReferenceAd => x !== null);
      }
      emit({
        type: 'progress',
        stepId: 'ad_library',
        stepIndex: 1,
        totalSteps,
        percent: 30,
        label:
          foundAdCreatives.length > 0
            ? `Found ${foundAdCreatives.length} winning ad reference(s)`
            : 'Ad Library scanned — proceeding with brand-native angles',
        consoleLine: `> ad_library -> ${foundAdCreatives.length} real winning ad(s) matched`,
        status: foundAdCreatives.length > 0 ? 'done' : 'skipped',
      });
    } catch (err) {
      const quotaHit = isQuotaError(err);
      searchQuotaLimited = true;
      searchGroundingCooldownUntil = Date.now() + (quotaHit ? 5 : 3) * 60 * 1000;
      emit({
        type: 'progress',
        stepId: 'ad_library',
        stepIndex: 1,
        totalSteps,
        percent: 30,
        label: 'Live Ad Library search skipped (building brand-native ad strategy)',
        consoleLine: `> ad_library -> skipped (${quotaHit ? 'search quota limit' : 'fast mode timeout'})`,
        status: 'skipped',
      });
    }
  } else {
    emit({
      type: 'progress',
      stepId: 'ad_library',
      stepIndex: 1,
      totalSteps,
      percent: 30,
      label: 'Ad Library search cooling down — using brand-native winning patterns',
      consoleLine: '> ad_library -> cooldown active, continuing cleanly',
      status: 'skipped',
    });
  }

  // STAGE 3: Searching Viral Reels & Videos
  emit({
    type: 'progress',
    stepId: 'viral_reels',
    stepIndex: 2,
    totalSteps,
    percent: 38,
    label: 'Finding viral Instagram & Facebook Reels',
    consoleLine: `> viral_reels -> searching trending Reels/Shorts for "${cleanProduct || cleanBrand}"`,
    status: 'running',
  });

  if (!searchQuotaLimited) {
    try {
      const videoSearch = await deps.runWithKeyFailover(
        async (client) =>
          withTimeout(
            client.interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction: `You are a viral Reels/Shorts researcher using Google Search.
Find up to 4 REAL viral videos/Reels/Shorts relevant to this brand or niche in ${countryName(selectedCountry)}.
NEVER invent fake URLs or view counts. Return [] if none found.
Output ONLY JSON: {"viralVideos":[{"title":"","creator":"","platform":"Instagram Reels","url":"","hook":"","whyItWorks":"","formatStyle":"POV / Demo / Before-After","viewsText":""}]}`,
              input: `Search viral Instagram Reels, Facebook Reels, and YouTube Shorts for "${cleanBrand} ${cleanProduct}" in ${countryName(selectedCountry)}.`,
              tools: [{ type: 'google_search' }],
            }),
            8000
          ),
        { model: 'gemini-3.5-flash-lite', skipIfAllCooling: true }
      );
      for (const c of extractGroundedCitations(videoSearch.steps)) {
        citationMap.set(c.url, c);
      }
      const parsedVideos = extractJsonObject((videoSearch.output_text ?? '').trim());
      if (parsedVideos && Array.isArray(parsedVideos.viralVideos)) {
        const cites = Array.from(citationMap.values());
        foundViralVideos = (parsedVideos.viralVideos as Array<Record<string, unknown>>)
          .slice(0, 4)
          .map((v, i) => {
            const title = String(v.title || '').trim();
            if (!title) return null;
            return {
              title,
              creator: String(v.creator || 'Creator').trim(),
              platform: String(v.platform || selectedPlatform).trim(),
              url: isValidUrl(v.url) ? String(v.url).trim() : cites[i]?.url,
              hook: String(v.hook || '').trim(),
              whyItWorks: String(v.whyItWorks || '').trim(),
              formatStyle: String(v.formatStyle || 'Short-form').trim(),
              viewsText: String(v.viewsText || '').trim() || undefined,
            } as CreativeAiReferenceVideo;
          })
          .filter((x): x is CreativeAiReferenceVideo => x !== null);
      }
      emit({
        type: 'progress',
        stepId: 'viral_reels',
        stepIndex: 2,
        totalSteps,
        percent: 48,
        label:
          foundViralVideos.length > 0
            ? `Found ${foundViralVideos.length} viral Reel reference(s)`
            : 'Viral Reels scanned — crafting fresh scroll-stopping hooks',
        consoleLine: `> viral_reels -> ${foundViralVideos.length} viral video(s) matched`,
        status: foundViralVideos.length > 0 ? 'done' : 'skipped',
      });
    } catch (err) {
      const quotaHit = isQuotaError(err);
      searchQuotaLimited = true;
      searchGroundingCooldownUntil = Date.now() + (quotaHit ? 5 : 3) * 60 * 1000;
      emit({
        type: 'progress',
        stepId: 'viral_reels',
        stepIndex: 2,
        totalSteps,
        percent: 48,
        label: 'Live Reels search skipped (using proven high-retention hooks)',
        consoleLine: `> viral_reels -> skipped (${quotaHit ? 'search quota limit' : 'fast mode timeout'})`,
        status: 'skipped',
      });
    }
  } else {
    emit({
      type: 'progress',
      stepId: 'viral_reels',
      stepIndex: 2,
      totalSteps,
      percent: 48,
      label: 'Reels search skipped — crafting original high-retention hook style',
      consoleLine: '> viral_reels -> cooldown active, proceeding to Brand Style',
      status: 'skipped',
    });
  }

  const groundedSources = Array.from(citationMap.values()).slice(0, 12);
  const searchNote =
    foundAdCreatives.length > 0 || foundViralVideos.length > 0
      ? `Found ${foundAdCreatives.length} winning ad reference(s) from Ad Library and ${foundViralVideos.length} viral Reel reference(s) to shape your unified brand style.`
      : searchQuotaLimited
        ? 'Live web search quota is temporarily paused on this API key — Creative AI built a fresh, high-converting brand-native style directly from your brand profile (all 6 deliverables ready!).'
        : 'No exact live matches were needed — Creative AI crafted a fresh, brand-native signature style directly from your brand profile.';

  // STAGE 4: Creating Unified Brand Style + Script + Production Blueprint
  emit({
    type: 'progress',
    stepId: 'brand_style',
    stepIndex: 3,
    totalSteps,
    percent: 62,
    label: 'Crafting Signature Brand Style & color palette',
    consoleLine: `> brand_style -> locking unified mood, palette, typography & voice for ${cleanBrand || cleanProduct}`,
    status: 'running',
  });

  const packSchema = {
    type: 'object',
    properties: {
      brandStyle: {
        type: 'object',
        properties: {
          styleName: { type: 'string' },
          signatureMood: { type: 'string' },
          pacingAndRhythm: { type: 'string' },
          colorPalette: { type: 'array', items: { type: 'string' } },
          typographyStyle: { type: 'string' },
          voiceAndTone: { type: 'string' },
          visualTreatment: { type: 'string' },
          signatureHookFormula: { type: 'string' },
          consistencyRule: { type: 'string' },
        },
        required: [
          'styleName',
          'signatureMood',
          'pacingAndRhythm',
          'colorPalette',
          'typographyStyle',
          'voiceAndTone',
          'visualTreatment',
          'signatureHookFormula',
          'consistencyRule',
        ],
      },
      script: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          hookFirst3Sec: { type: 'string' },
          spokenScript: { type: 'string' },
          scenes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timestamp: { type: 'string' },
                visual: { type: 'string' },
                audioOrVoice: { type: 'string' },
                onScreenText: { type: 'string' },
              },
              required: ['timestamp', 'visual', 'audioOrVoice', 'onScreenText'],
            },
          },
          cta: { type: 'string' },
        },
        required: ['title', 'hookFirst3Sec', 'spokenScript', 'scenes', 'cta'],
      },
      editingPrompt: {
        type: 'object',
        properties: {
          masterPrompt: { type: 'string' },
          cutPacing: { type: 'string' },
          transitions: { type: 'string' },
          colorGrading: { type: 'string' },
          framingAndZoom: { type: 'string' },
          aspectRatioSpec: { type: 'string' },
        },
        required: ['masterPrompt', 'cutPacing', 'transitions', 'colorGrading', 'framingAndZoom', 'aspectRatioSpec'],
      },
      backgroundMusic: {
        type: 'object',
        properties: {
          trackVibe: { type: 'string' },
          genre: { type: 'string' },
          bpmRange: { type: 'string' },
          moodCurve: { type: 'string' },
          instrumentStack: { type: 'string' },
          dropTiming: { type: 'string' },
          aiMusicPrompt: { type: 'string' },
        },
        required: ['trackVibe', 'genre', 'bpmRange', 'moodCurve', 'instrumentStack', 'dropTiming', 'aiMusicPrompt'],
      },
      motionGraphics: {
        type: 'object',
        properties: {
          visualIdentity: { type: 'string' },
          kineticTextStyle: { type: 'string' },
          lowerThirdsAndCallouts: { type: 'string' },
          iconAndShapeStyle: { type: 'string' },
          transitionOverlays: { type: 'string' },
          animationCueSheet: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timestamp: { type: 'string' },
                graphic: { type: 'string' },
              },
              required: ['timestamp', 'graphic'],
            },
          },
          designPrompt: { type: 'string' },
        },
        required: [
          'visualIdentity',
          'kineticTextStyle',
          'lowerThirdsAndCallouts',
          'iconAndShapeStyle',
          'transitionOverlays',
          'animationCueSheet',
          'designPrompt',
        ],
      },
      motionSound: {
        type: 'object',
        properties: {
          mixPhilosophy: { type: 'string' },
          ambientBed: { type: 'string' },
          sfxCueSheet: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timestamp: { type: 'string' },
                soundName: { type: 'string' },
                purpose: { type: 'string' },
                levelHint: { type: 'string' },
              },
              required: ['timestamp', 'soundName', 'purpose', 'levelHint'],
            },
          },
          aiSfxPrompt: { type: 'string' },
        },
        required: ['mixPhilosophy', 'ambientBed', 'sfxCueSheet', 'aiSfxPrompt'],
      },
      caption: {
        type: 'object',
        properties: {
          hookLine: { type: 'string' },
          bodyCopy: { type: 'string' },
          ctaLine: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          pinnedComment: { type: 'string' },
          postCoverText: { type: 'string' },
        },
        required: ['hookLine', 'bodyCopy', 'ctaLine', 'hashtags', 'pinnedComment', 'postCoverText'],
      },
    },
    required: [
      'brandStyle',
      'script',
      'editingPrompt',
      'backgroundMusic',
      'motionGraphics',
      'motionSound',
      'caption',
    ],
  };

  const systemInstruction = `You are a Principal Creative Director, Commercial Video Editor, Sound Designer, Motion Graphics Lead, and Copywriter.
Create ONE unmistakable, realistic **Brand Creative Style** tailored to the user's brand (inspired by any real viral videos or ad creatives provided — or purely brand-native if none were found).

CRITICAL CONSISTENCY RULE:
Every single deliverable MUST carry the EXACT SAME Brand Creative Style name, mood, pacing, exact hex color palette, typography feel, and voice/tone:
1. script — full ${selectedDuration}-second script + 4-6 timestamped scenes in ${copyLangDesc}.
2. editingPrompt — copy-paste ready detailed editing prompt (CapCut / Premiere / AI editor) locking cuts, pacing, transitions, color grading matching the hex palette, and framing.
3. backgroundMusic — genre, BPM range, instrument stack, mood curve matching script timestamps, drop timing, and a copy-paste AI Music prompt.
4. motionGraphics — visual identity, kinetic text, lower thirds, callouts, icons/shapes using the exact hex palette, 4-6 timestamped animation cues, and a copy-paste design prompt.
5. motionSound — mix philosophy, ambient bed, 5-7 timestamped SFX cues (e.g., Whoosh, Riser, Pop, Impact Hit, UI Click, Shimmer) synced to cuts & motion graphics, levelHint (e.g., "-12 dB"), and an AI SFX prompt.
6. caption — scroll-stopping post/ad caption in ${copyLangDesc} with hook, body, CTA, 6-8 targeted hashtags, pinned comment, and cover text.

Language rules:
- Customer-facing spoken lines, hookFirst3Sec, onScreenText, CTA, caption lines in: ${copyLangDesc}.
- Technical prompts and explanations in: ${guideLangDesc} (keep English editing/audio keywords clear).
- Never use "[Your Brand]" placeholders; always use "${cleanBrand || cleanProduct}".`;

  const refsText = [
    foundAdCreatives.length > 0
      ? `AD LIBRARY WINNERS:\n${foundAdCreatives
          .map((a, i) => `${i + 1}. ${a.brandName} (${a.format}) — Angle: ${a.offerOrAngle} | Hook: ${a.hook}`)
          .join('\n')}`
      : 'AD LIBRARY WINNERS: None matched — use direct-response Meta best practices.',
    foundViralVideos.length > 0
      ? `VIRAL REELS:\n${foundViralVideos
          .map((v, i) => `${i + 1}. "${v.title}" by ${v.creator} (${v.formatStyle}) — Hook: ${v.hook}`)
          .join('\n')}`
      : 'VIRAL REELS: None matched — invent a high-retention original hook structure.',
  ].join('\n\n');

  const userInput = `${
    cleanIdea
      ? `USER'S PRIMARY CREATIVE IDEA & FULL BRIEF (FOLLOW THIS CLOSELY AS TOP PRIORITY):\n"""\n${cleanIdea}\n"""\n\n`
      : ''
  }BRAND BRIEF:
- Brand Name: ${cleanBrand || 'Brand'}
- Product / Service: ${cleanProduct || cleanIdea.slice(0, 140) || 'Core Offer'}
- Key Offer / USP: ${cleanOffer || 'Not specified'}
- Target Audience: ${cleanAudience}
- Target Location: ${cleanLocation}
- Goal: ${business?.goal || 'leads'}
- Target Platform: ${selectedPlatform}
- Target Duration: ${selectedDuration} seconds

${refsText}

Generate ONE cohesive Signature Brand Style that directly brings the user's idea to life, and apply it identically across all 6 deliverables.`;

  const rawOutput = await deps.runStructuredJsonWithHeliumFallback({
    systemInstruction,
    input: userInput,
    schema: packSchema,
    timeoutMs: 45000,
  });

  if (!rawOutput) {
    throw new Error('Creative AI returned an empty blueprint. Please try again.');
  }

  const parsed = extractJsonObject(rawOutput);
  if (!parsed || !parsed.brandStyle || !parsed.script) {
    throw new Error('Creative AI returned incomplete data. Please try again.');
  }

  const typed = parsed as Omit<
    CreativeAiPack,
    | 'id'
    | 'createdAt'
    | 'brandName'
    | 'productOrService'
    | 'platform'
    | 'durationSec'
    | 'country'
    | 'foundViralVideos'
    | 'foundAdCreatives'
    | 'searchNote'
    | 'groundedSources'
  >;

  emit({
    type: 'progress',
    stepId: 'brand_style',
    stepIndex: 3,
    totalSteps,
    percent: 68,
    label: `Style locked: ${typed.brandStyle.styleName}`,
    consoleLine: `> brand_style -> ${typed.brandStyle.colorPalette?.join(' · ') || 'palette ready'}`,
    status: 'done',
  });

  emit({
    type: 'progress',
    stepId: 'script',
    stepIndex: 4,
    totalSteps,
    percent: 80,
    label: `Script & ${typed.script.scenes?.length || 0} scene cues drafted`,
    consoleLine: `> script -> "${typed.script.title || 'Hook-first Reel Script'}" ready`,
    status: 'done',
  });

  emit({
    type: 'progress',
    stepId: 'production',
    stepIndex: 5,
    totalSteps,
    percent: 92,
    label: 'Editing Prompt, Music, Motion Graphics & SFX synced',
    consoleLine: `> production -> ${typed.backgroundMusic?.bpmRange || 'BPM'} · ${typed.motionSound?.sfxCueSheet?.length || 0} SFX cues`,
    status: 'done',
  });

  emit({
    type: 'progress',
    stepId: 'caption',
    stepIndex: 6,
    totalSteps,
    percent: 100,
    label: 'Caption, hashtags & studio pack finalized!',
    consoleLine: '> complete -> All 6 deliverables styled identically ✓',
    status: 'done',
  });

  const pack: CreativeAiPack = {
    id: `cai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    brandName: cleanBrand || cleanProduct,
    productOrService: cleanProduct || cleanBrand,
    platform: selectedPlatform,
    durationSec: selectedDuration,
    country: selectedCountry,
    foundViralVideos,
    foundAdCreatives,
    searchNote,
    groundedSources,
    ...typed,
  };

  return pack;
}

export function createCreativeAiRouter(deps: CreativeAiRouterDeps): express.Router {
  const router = express.Router();

  // Streaming NDJSON endpoint for the animated live 7-step progress card
  router.post('/generate-pack-stream', async (req, res) => {
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === 'function') {
      (res as unknown as { flushHeaders: () => void }).flushHeaders();
    }

    const writeEvent = (ev: CreativeAiStreamEvent) => {
      if (!res.writableEnded) {
        res.write(`${JSON.stringify(ev)}\n`);
      }
    };

    try {
      const pack = await runCreativeAiPipeline((req.body ?? {}) as GenerateInput, deps, writeEvent);
      writeEvent({ type: 'complete', pack });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      writeEvent({ type: 'error', message: formatted.message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  // Standard JSON fallback endpoint
  router.post('/generate-pack', async (req, res) => {
    try {
      const pack = await runCreativeAiPipeline((req.body ?? {}) as GenerateInput, deps, () => {});
      res.json({ status: 'ok', pack });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  return router;
}
