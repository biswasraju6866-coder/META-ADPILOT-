import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, LiveServerMessage } from '@google/genai';
import type { BusinessGoal, BusinessProfile, CampaignPlan, GuideLanguage, StageId } from './src/types/campaign.ts';
import type { LeadIntelligenceSnapshot } from './src/types/leadIntelligence.ts';
import type { AdsReportSnapshotForChat } from './src/types/metaSuite.ts';
import { formatLearnedStrategiesForPrompt } from './src/types/strategyBrain.ts';
import { normalizeCampaignPlan } from './src/utils/normalizePlan.ts';
import {
  getAdCopyLanguageInstruction,
  getLanguageMeta,
  getLanguagePromptInstruction,
  getTtsLanguageInstruction,
  normalizeGuideLanguage,
} from './src/data/languages.ts';
import {
  ASPECT_RATIO_OPTIONS,
  BUDGET_STRATEGIES,
  CONTENT_STRATEGIES,
  RETARGETING_LAYERS,
  summarizeStrategyForPrompt,
  type AdAspectRatioId,
  type BudgetStrategyId,
  type ContentStrategyId,
  type RetargetingLayerId,
} from './src/data/marketingStrategies.ts';
import { createLeadIntelligenceRouter } from './server/leadIntelligenceRoutes.ts';
import { createMetaSuiteRouter } from './server/metaSuiteRoutes.ts';
import { createPostPublishRouter } from './server/postPublishRoutes.ts';
import { createAdLibraryRouter } from './server/adLibraryRoutes.ts';
import { createViralVideoRouter } from './server/viralVideoRoutes.ts';
import { createCreativeAiRouter } from './server/creativeAiRoutes.ts';
import { createWhatsAppSuiteRouter } from './server/whatsappSuiteRoutes.ts';
import {
  getActiveClient,
  getConfiguredKeyCount,
  getModelCooldownRemainingMs,
  isRateLimitOrQuotaError,
  parseRetryCooldownMs,
  runWithKeyFailover,
} from './server/geminiKeyPool.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const LIVE_VOICE_MODEL = 'gemini-4-live';
const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

process.on('unhandledRejection', (reason) => {
  console.error('[AdPilot server] Handled background rejection:', reason);
});

const ttsCache = new Map<string, string>();
const inFlightTts = new Map<string, Promise<string>>();
let ttsCooldownUntil = 0;
let ttsBurstTimestamps: number[] = [];
const TTS_MAX_PER_WINDOW = 6;
const TTS_WINDOW_MS = 12_000;
const MAX_TTS_CACHE = 320;
const TTS_DISK_CACHE_DIR = path.join(os.tmpdir(), 'adpilot-tts-cache-v2');

try {
  fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if tmp dir cannot be created
}

function getTtsDiskPath(cacheKey: string): string {
  const hash = crypto.createHash('sha256').update(cacheKey).digest('hex');
  return path.join(TTS_DISK_CACHE_DIR, `${hash}.b64`);
}

function readTtsCache(cacheKey: string): string | null {
  const mem = ttsCache.get(cacheKey);
  if (mem) return mem;
  try {
    const filePath = getTtsDiskPath(cacheKey);
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      if (data) {
        ttsCache.set(cacheKey, data);
        return data;
      }
    }
  } catch {
    // Ignore disk read errors
  }
  return null;
}

function writeTtsCache(cacheKey: string, base64Audio: string): void {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(cacheKey, base64Audio);
  try {
    fs.writeFileSync(getTtsDiskPath(cacheKey), base64Audio, 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

function pcm24kMonoToWavBase64(pcm: Buffer): string {
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]).toString('base64');
}

let liveSynthQueue: Promise<void> = Promise.resolve();

async function synthesizeSpeechWithTtsModel(text: string, langKey: GuideLanguage): Promise<string> {
  const langMeta = getLanguageMeta(langKey);
  const style = `Warm, clear, friendly narrator speaking ${getTtsLanguageInstruction(langKey)}. Read ONLY the exact text verbatim.`;

  return runWithKeyFailover(
    async (audioAi) => {
      const interaction = await withTimeout(
        audioAi.interactions.create({
          model: TTS_MODEL,
          input: [
            {
              type: 'text',
              text,
              annotations: [
                {
                  type: 'speech_metadata',
                  style,
                },
              ],
            },
          ],
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: langMeta.speechLocale || 'en-US',
                voice: 'Kore',
              },
            ],
          },
          store: false,
        }),
        18000
      );

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        throw new Error('Empty audio payload returned from TTS model.');
      }
      return audioData;
    },
    { liveApi: true, model: TTS_MODEL, skipIfAllCooling: true }
  );
}

async function synthesizeNaturalVoiceWithLive(text: string, langKey: GuideLanguage): Promise<string> {
  const runSynthesis = async (): Promise<string> =>
    runWithKeyFailover(
      async (liveAi) => {
        const langInstruction = `Speak in ${getTtsLanguageInstruction(langKey)} with warm, everyday human intonation.`;

    const pcmChunks: Buffer[] = [];
    let resolved = false;
    let finishResolve: (() => void) | null = null;
    let finishReject: ((err: unknown) => void) | null = null;

    const donePromise = new Promise<void>((resolve, reject) => {
      finishResolve = () => {
        if (!resolved) {
          resolved = true;
          resolve();
        }
      };
      finishReject = (err: unknown) => {
        if (!resolved) {
          resolved = true;
          reject(err);
        }
      };
    });

    // Prevent Node unhandledRejection if socket errors after timeout
    donePromise.catch(() => {});

    const session = await withTimeout(
      liveAi.live.connect({
        model: LIVE_VOICE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
          systemInstruction: `You are a voice narrator for a Meta Ads beginner guide. ${langInstruction} Read aloud ONLY the exact text provided by the user verbatim—do not add any greeting, extra words, translation, or commentary.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                pcmChunks.push(Buffer.from(part.inlineData.data, 'base64'));
              }
            }
            if (message.serverContent?.turnComplete) {
              finishResolve?.();
            }
          },
          onerror: (err: unknown) => {
            finishReject?.(err);
          },
          onclose: () => {
            finishResolve?.();
          },
        },
      }),
      10000
    );

    try {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text }] }],
        turnComplete: true,
      });

      let timeoutId: ReturnType<typeof setTimeout> | null = null;
      await Promise.race([
        donePromise,
        new Promise<void>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('Voice synthesis timed out')), 14000);
        }),
      ]).finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });
    } finally {
      resolved = true;
      try {
        session.close();
      } catch {
        // Ignore close errors
      }
    }

    const combinedPcm = Buffer.concat(pcmChunks);
    if (combinedPcm.length === 0) {
      throw new Error('Empty audio payload returned from Gemini Live voice.');
    }

        return pcm24kMonoToWavBase64(combinedPcm);
      },
      { liveApi: true, model: LIVE_VOICE_MODEL, skipIfAllCooling: true }
    );

  // Serialize live voice turns gently so rapid hover requests stay clean and reliable
  const resultPromise = liveSynthQueue.then(runSynthesis, runSynthesis);
  liveSynthQueue = resultPromise.then(
    () => undefined,
    () => undefined
  );
  return resultPromise;
}

function createAiClient(): GoogleGenAI {
  return getActiveClient(false);
}

function isTransientError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes('503') ||
    raw.includes('502') ||
    raw.includes('504') ||
    raw.includes('unavailable') ||
    raw.includes('high demand') ||
    raw.includes('overloaded') ||
    raw.includes('deadline_exceeded') ||
    raw.includes('request_timeout') ||
    raw.includes('500') ||
    raw.includes('internal') ||
    raw.includes('fetch failed')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`REQUEST_TIMEOUT after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function extractJsonString(raw: string): string {
  const cleaned = (raw || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return '';
  if ((cleaned.startsWith('{') && cleaned.endsWith('}')) || (cleaned.startsWith('[') && cleaned.endsWith(']'))) {
    return cleaned;
  }
  const objStart = cleaned.indexOf('{');
  const objEnd = cleaned.lastIndexOf('}');
  if (objStart >= 0 && objEnd > objStart) {
    return cleaned.slice(objStart, objEnd + 1);
  }
  const arrStart = cleaned.indexOf('[');
  const arrEnd = cleaned.lastIndexOf(']');
  if (arrStart >= 0 && arrEnd > arrStart) {
    return cleaned.slice(arrStart, arrEnd + 1);
  }
  return cleaned;
}

async function generateWithRetry(
  _ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, 'model'>,
  options?: { preferFast?: boolean; timeoutMs?: number }
): Promise<GenerateContentResponse> {
  // Primary fast model (gemini-3.5-flash-lite ~1-5s) runs first so requests never stall at 70s+.
  // gemini-4-hydrogen acts as secondary fallback with a generous timeout when needed.
  const primaryTimeout = options?.timeoutMs ?? 45000;
  const fallbackTimeout = Math.max(primaryTimeout, 85000);
  const modelPlan: Array<{ model: string; delayMs: number; timeoutMs: number }> = [
    { model: PRIMARY_MODEL, delayMs: 0, timeoutMs: primaryTimeout },
    { model: FALLBACK_MODEL, delayMs: 200, timeoutMs: fallbackTimeout },
  ];

  let lastError: unknown;
  for (const step of modelPlan) {
    const isLastModel = step === modelPlan[modelPlan.length - 1];
    if (!isLastModel && getModelCooldownRemainingMs(step.model) > 0) {
      continue;
    }

    if (step.delayMs > 0) {
      await sleep(step.delayMs + Math.floor(Math.random() * 150));
    }

    try {
      return await runWithKeyFailover(
        async (client) => {
          const config = { ...(params.config ?? {}) };
          if (step.model === 'gemini-4-hydrogen') {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          } else {
            delete config.thinkingConfig;
          }

          return await withTimeout(
            client.models.generateContent({
              ...params,
              model: step.model,
              config,
            }),
            step.timeoutMs
          );
        },
        { model: step.model, skipIfAllCooling: !isLastModel }
      );
    } catch (err) {
      lastError = err;
      console.warn(
        `[AdPilot] generateWithRetry model=${step.model} failed:`,
        err instanceof Error ? err.message.slice(0, 220) : err
      );
      if (isRateLimitOrQuotaError(err) || isTransientError(err)) {
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

/**
 * Generates structured JSON using fast `gemini-3.5-flash-lite` via Interactions API (~2-5s),
 * falling back seamlessly to `generateWithRetry` (`gemini-3.5-flash-lite` -> `gemini-4-hydrogen`)
 * if needed so requests stay responsive and never falsely time out.
 */
async function runStructuredJsonWithHeliumFallback(params: {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  timeoutMs?: number;
}): Promise<string> {
  const timeoutMs = Math.max(params.timeoutMs ?? 40000, 35000);
  try {
    const interaction = await runWithKeyFailover(
      async (client) => {
        return await withTimeout(
          client.interactions.create({
            model: PRIMARY_MODEL,
            store: false,
            system_instruction: params.systemInstruction,
            input: params.input,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: params.schema,
            },
          }),
          timeoutMs
        );
      },
      { model: PRIMARY_MODEL, skipIfAllCooling: true }
    );
    const out = extractJsonString(interaction.output_text ?? '');
    if (out) return out;
    throw new Error('Empty output returned from gemini-3.5-flash-lite');
  } catch (err) {
    console.warn(
      '[AdPilot] Primary Interactions JSON call failed; falling back to generateWithRetry:',
      err instanceof Error ? err.message.slice(0, 220) : err
    );
    if (
      !isRateLimitOrQuotaError(err) &&
      !isTransientError(err) &&
      !(err instanceof Error && (err.message.includes('Empty output') || err.message.toLowerCase().includes('400')))
    ) {
      throw err;
    }
    const ai = createAiClient();
    const fallbackResponse = await generateWithRetry(
      ai,
      {
        contents: `${params.input}\n\nRespond strictly with valid JSON matching this schema:\n${JSON.stringify(params.schema)}`,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
        },
      },
      { preferFast: true, timeoutMs }
    );
    return extractJsonString(fallbackResponse.text ?? '');
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  console.error('[AdPilot Gemini Error]', raw.slice(0, 500));

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || /\b403\b/.test(lower)) {
    return {
      status: 403,
      message:
        'Gemini API key is invalid or missing permissions. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (isRateLimitOrQuotaError(err) || lower.includes('rate_limit_cooldown')) {
    const totalKeys = getConfiguredKeyCount();
    const waitSec = Math.max(5, Math.min(60, Math.round(parseRetryCooldownMs(err) / 1000)));
    return {
      status: 429,
      message:
        totalKeys > 1
          ? `Rate limit reached across ${totalKeys} configured Gemini keys. Please wait ~${waitSec}s and try again.`
          : `Gemini API rate/quota limit reached. Please wait ~${waitSec}s and try again (or check billing/quota in Settings > Secrets).`,
    };
  }
  if (lower.includes('request_timeout') || lower.includes('deadline_exceeded') || lower.includes('timed out')) {
    return {
      status: 504,
      message: 'AI সার্ভার থেকে উত্তর আসতে দেরি হচ্ছে (Timeout)। অনুগ্রহ করে আবার চেষ্টা করুন।',
    };
  }
  if (lower.includes('unexpected token') || lower.includes('unexpected end of json') || lower.includes('json')) {
    return {
      status: 502,
      message: 'AI থেকে অসম্পূর্ণ ডেটা এসেছে। অনুগ্রহ করে আরেকবার চেষ্টা করুন।',
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand') || lower.includes('overloaded')) {
    return {
      status: 503,
      message: 'AI সার্ভার এখন সাময়িকভাবে ব্যস্ত আছে (High demand)। অনুগ্রহ করে ৫–১০ সেকেন্ড পর আবার চেষ্টা করুন।',
    };
  }
  if (lower.includes('not_found') || /\b404\b/.test(lower)) {
    return {
      status: 404,
      message: 'AI model configuration not found. Please refresh the preview and try again.',
    };
  }
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 500,
      message: raw,
    };
  }
  return {
    status: 500,
    message: `AI Agent সাময়িকভাবে উত্তর দিতে পারেনি: ${raw.slice(0, 140)}`,
  };
}

const stepGuidanceSchema = {
  type: Type.OBJECT,
  properties: {
    headline: { type: Type.STRING, description: 'Short friendly step title in the requested guide language.' },
    whatToDo: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 4 numbered/actionable beginner instructions telling the user exactly what to click, select, or paste.',
    },
    whereInMeta: {
      type: Type.STRING,
      description: 'Exact location/button path in real Meta Ads Manager (always keep Meta UI button names in English so beginners can spot them).',
    },
    beginnerMistakeToAvoid: {
      type: Type.STRING,
      description: 'One crucial beginner mistake to avoid on this exact Meta Ads Manager screen.',
    },
  },
  required: ['headline', 'whatToDo', 'whereInMeta', 'beginnerMistakeToAvoid'],
};

const copyVariationSchema = {
  type: Type.OBJECT,
  properties: {
    label: { type: Type.STRING, description: 'Short angle label, e.g. Problem-Solution Hook, Direct Offer, Social Proof.' },
    text: { type: Type.STRING, description: 'Ready-to-paste ad copy in the requested ad copy language.' },
  },
  required: ['label', 'text'],
};

const campaignPlanSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: '2-sentence encouraging overview of the complete strategy in the requested guide language.',
    },
    objectiveStep: {
      type: Type.OBJECT,
      properties: {
        buyingType: { type: Type.STRING, description: 'Auction or Reservation (almost always Auction for beginners).' },
        recommendedObjective: {
          type: Type.STRING,
          description: 'Must be exactly one of: Awareness, Traffic, Engagement, Leads, App promotion, Sales',
        },
        whyThisObjective: { type: Type.STRING, description: 'Plain-language reason why this objective fits this exact company.' },
        goodForList: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3 short Meta sub-use cases like Instant forms, Messenger, Conversions.',
        },
        guidance: stepGuidanceSchema,
      },
      required: ['buyingType', 'recommendedObjective', 'whyThisObjective', 'goodForList', 'guidance'],
    },
    campaignStep: {
      type: Type.OBJECT,
      properties: {
        campaignName: { type: Type.STRING, description: 'Clean professional Meta Ads naming convention including company, objective, and location.' },
        specialAdCategory: { type: Type.STRING, description: 'Either None (most businesses) or Employment / Housing / Financial products if applicable, with short reason.' },
        advantagePlusBudgetOn: { type: Type.BOOLEAN, description: 'Whether to turn on Advantage+ campaign budget (CBO).' },
        budgetStrategy: { type: Type.STRING, description: 'Daily budget or Lifetime budget with short explanation.' },
        recommendedDailyBudget: { type: Type.STRING, description: 'Formatted daily budget with currency symbol, e.g. ₹500/day or ৳1,000/day.' },
        bidStrategy: { type: Type.STRING, description: 'Highest volume (recommended for beginners).' },
        guidance: stepGuidanceSchema,
      },
      required: ['campaignName', 'specialAdCategory', 'advantagePlusBudgetOn', 'budgetStrategy', 'recommendedDailyBudget', 'bidStrategy', 'guidance'],
    },
    adSetStep: {
      type: Type.OBJECT,
      properties: {
        adSetName: { type: Type.STRING, description: 'Structured Ad Set name with target location, age range, and audience angle.' },
        conversionLocation: { type: Type.STRING, description: 'Exact Meta conversion location option, e.g. Instant forms, Website, Messaging apps (WhatsApp & Messenger), Calls.' },
        performanceGoal: { type: Type.STRING, description: 'Exact Meta performance goal, e.g. Maximize number of leads.' },
        scheduleTip: { type: Type.STRING, description: 'When to start the ad and how many days to let it run.' },
        locations: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exact city/state/country names to type into Meta Locations box.',
        },
        locationRadiusTip: { type: Type.STRING, description: 'Advice on choosing People living in or recently in this location and km radius.' },
        ageMin: { type: Type.INTEGER, description: 'Minimum target age (18-65).' },
        ageMax: { type: Type.INTEGER, description: 'Maximum target age (18-65).' },
        gender: { type: Type.STRING, description: 'Must be exactly one of: All, Men, Women' },
        detailedTargetingInterests: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '6 to 10 exact English interest, behavior, or job title keywords that exist in Meta Ads Manager Detailed Targeting search box.',
        },
        languages: { type: Type.STRING, description: 'Recommended audience languages to type in Meta, e.g. Bengali, English (All).' },
        placements: { type: Type.STRING, description: 'Advantage+ placements (Recommended) or specific feeds/reels advice.' },
        estimatedAudienceNote: { type: Type.STRING, description: 'Realistic guidance on healthy audience size (e.g. 500K - 3M local reach).' },
        guidance: stepGuidanceSchema,
      },
      required: [
        'adSetName',
        'conversionLocation',
        'performanceGoal',
        'scheduleTip',
        'locations',
        'locationRadiusTip',
        'ageMin',
        'ageMax',
        'gender',
        'detailedTargetingInterests',
        'languages',
        'placements',
        'estimatedAudienceNote',
        'guidance',
      ],
    },
    adStep: {
      type: Type.OBJECT,
      properties: {
        adName: { type: Type.STRING, description: 'Clean Ad name, e.g. Ad01_StaticBanner_MainOffer.' },
        adFormat: { type: Type.STRING, description: 'Must be one of: Single image or video, Carousel, Collection' },
        primaryTextVariations: {
          type: Type.ARRAY,
          items: copyVariationSchema,
          description: '3 distinct, high-converting Primary Text variations (with line breaks, clear hook, bullet benefits, and CTA).',
        },
        headlineVariations: {
          type: Type.ARRAY,
          items: copyVariationSchema,
          description: '3 punchy Headlines (under 40 characters ideal for mobile Feed).',
        },
        descriptionVariations: {
          type: Type.ARRAY,
          items: copyVariationSchema,
          description: '2 crisp Descriptions (trust signal, urgency, or offer subline).',
        },
        callToAction: {
          type: Type.STRING,
          description: 'Exact Meta CTA button label, e.g. Apply Now, Learn More, Send WhatsApp Message, Sign Up, Shop Now, Get Quote, Book Now.',
        },
        destinationSetup: {
          type: Type.OBJECT,
          properties: {
            destinationType: { type: Type.STRING, description: 'e.g. Instant Form, WhatsApp Chat, Website Landing Page.' },
            setupInstructions: { type: Type.STRING, description: 'Step-by-step instructions to set up the destination inside Meta Ad level.' },
            formOrGreetingTitle: { type: Type.STRING, description: 'Ready-to-paste Instant Form headline or WhatsApp Welcome Message.' },
            questionsOrQuickReplies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 to 4 ready-to-paste form questions or WhatsApp quick-reply buttons.',
            },
            thankYouOrUrlNote: { type: Type.STRING, description: 'Ready-to-paste Thank You message or URL + UTM tracking tip.' },
          },
          required: ['destinationType', 'setupInstructions', 'formOrGreetingTitle', 'questionsOrQuickReplies', 'thankYouOrUrlNote'],
        },
        creativeBlueprint: {
          type: Type.OBJECT,
          properties: {
            recommendedFormat: { type: Type.STRING, description: 'e.g. 1:1 Square Graphic Banner or 9:16 Vertical Reel.' },
            aspectRatios: { type: Type.STRING, description: 'e.g. 1080x1080px (Feed) and 1080x1920px (Stories/Reels).' },
            visualConcept: { type: Type.STRING, description: 'Detailed description of what image/photo/scene to design or shoot.' },
            bannerTopText: { type: Type.STRING, description: 'Short top kicker text for the ad banner image (in the ad copy language).' },
            bannerMainHeadline: { type: Type.STRING, description: 'Bold center headline text to place on the ad image (in the ad copy language).' },
            bannerSubtext: { type: Type.STRING, description: '1-line value proposition or offer price to place on the ad image.' },
            bannerCtaButton: { type: Type.STRING, description: 'Short CTA text inside the visual banner.' },
            colorPalette: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 hex color codes suited for the brand visual, e.g. ["#0F172A", "#1877F2", "#F8FAFC"].',
            },
            videoScriptHook: { type: Type.STRING, description: '15-second Reels/Video spoken script hook + CTA in the ad copy language.' },
            designChecklist: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 short practical creative tips (text coverage under 20%, clear focal point, mobile legibility, brand logo).',
            },
          },
          required: [
            'recommendedFormat',
            'aspectRatios',
            'visualConcept',
            'bannerTopText',
            'bannerMainHeadline',
            'bannerSubtext',
            'bannerCtaButton',
            'colorPalette',
            'videoScriptHook',
            'designChecklist',
          ],
        },
        guidance: stepGuidanceSchema,
      },
      required: [
        'adName',
        'adFormat',
        'primaryTextVariations',
        'headlineVariations',
        'descriptionVariations',
        'callToAction',
        'destinationSetup',
        'creativeBlueprint',
        'guidance',
      ],
    },
    publishStep: {
      type: Type.OBJECT,
      properties: {
        prePublishChecklist: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '6 essential verification checks before hitting green Publish in real Meta Ads Manager.',
        },
        first72HoursTips: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4 practical beginner tips for the first 3 days after publishing (do not touch learning phase, check CPL, reply fast).',
        },
        guidance: stepGuidanceSchema,
      },
      required: ['prePublishChecklist', 'first72HoursTips', 'guidance'],
    },
  },
  required: ['summary', 'objectiveStep', 'campaignStep', 'adSetStep', 'adStep', 'publishStep'],
};

function normalizeObjective(val: string): CampaignPlan['objectiveStep']['recommendedObjective'] {
  const valid = ['Awareness', 'Traffic', 'Engagement', 'Leads', 'App promotion', 'Sales'] as const;
  const match = valid.find((v) => v.toLowerCase() === String(val).trim().toLowerCase());
  return match ?? 'Leads';
}

function normalizeGender(val: string): 'All' | 'Men' | 'Women' {
  const lower = String(val).trim().toLowerCase();
  if (lower === 'men' || lower === 'male') return 'Men';
  if (lower === 'women' || lower === 'female') return 'Women';
  return 'All';
}

function normalizeAdFormat(val: string): 'Single image or video' | 'Carousel' | 'Collection' {
  const lower = String(val).trim().toLowerCase();
  if (lower.includes('carousel')) return 'Carousel';
  if (lower.includes('collection')) return 'Collection';
  return 'Single image or video';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Independent Modular Route: Meta Ads Lead Quality & Sales Intelligence Engine
  app.use(
    '/api/lead-intelligence',
    createLeadIntelligenceRouter({
      createAiClient,
      generateWithRetry,
      formatGeminiError,
    })
  );

  // Meta Suite Route: Ads Reporting AI Performance Analyzer
  app.use(
    '/api/meta-suite',
    createMetaSuiteRouter({
      createAiClient,
      generateWithRetry,
      formatGeminiError,
    })
  );

  // Post-Publish Daily Tracker & Optimized v2 Setup Generator
  app.use(
    '/api/post-publish',
    createPostPublishRouter({
      createAiClient,
      generateWithRetry,
      formatGeminiError,
      campaignPlanSchema,
      normalizeObjective,
      normalizeGender,
      normalizeAdFormat,
    })
  );

  // Meta Ad Library Winner Extractor & Reverse-Engineer Analyzer
  app.use(
    '/api/ad-library',
    createAdLibraryRouter({
      runWithKeyFailover,
      runStructuredJsonWithHeliumFallback,
      formatGeminiError,
    })
  );

  // Real-Time Viral Video Content Finder (Google Search Grounded) + Brand Remix Script Generator
  app.use(
    '/api/viral-videos',
    createViralVideoRouter({
      runWithKeyFailover,
      runStructuredJsonWithHeliumFallback,
      formatGeminiError,
    })
  );

  // Creative AI: Viral Video + Ad Creative Discovery -> Unified Brand Style across Script, Edit, Music, Motion Graphics, SFX & Caption
  app.use(
    '/api/creative-ai',
    createCreativeAiRouter({
      runWithKeyFailover,
      runStructuredJsonWithHeliumFallback,
      formatGeminiError,
    })
  );

  // WhatsApp Automation & Business Suite (AI Writer, Auto-Reply, Agreement, Catalog, Cloud API Proxy)
  app.use(
    '/api/whatsapp-suite',
    createWhatsAppSuiteRouter({
      runStructuredJsonWithHeliumFallback,
      formatGeminiError,
    })
  );

  // Self-Learning Strategy Brain: Analyze any user-supplied raw strategy (BN/HI/EN/mixed) and extract structured rules for reuse
  app.post('/api/agent/learn-strategy', async (req, res) => {
    try {
      const { rawText, guideLanguage, currentBusiness } = (req.body ?? {}) as {
        rawText?: string;
        guideLanguage?: GuideLanguage;
        currentBusiness?: Partial<BusinessProfile>;
      };

      const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
      if (trimmed.length < 20) {
        res.status(400).json({
          error: 'Please paste a meaningful strategy, playbook, or case study (at least 20 characters).',
        });
        return;
      }

      const lang = normalizeGuideLanguage(guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);

      const validContentIds = CONTENT_STRATEGIES.map((c) => c.id);
      const validBudgetIds = BUDGET_STRATEGIES.map((b) => b.id);
      const validGoals: BusinessGoal[] = [
        'leads',
        'sales',
        'messages',
        'traffic',
        'awareness',
        'app_installs',
      ];

      const learnSchema = {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short, punchy strategy title (max 7 words).',
          },
          coreThesis: {
            type: 'string',
            description: '1-2 sentence sharp summary of why this strategy works.',
          },
          bestForIndustries: {
            type: 'array',
            items: { type: 'string' },
            description:
              '3-8 lowercase English keywords for matching businesses (e.g. "real estate", "marble", "salon", "b2b", "clinic", "fashion", or "all" if truly universal).',
          },
          bestForGoals: {
            type: 'array',
            items: { type: 'string', enum: validGoals },
            description: 'Best matching campaign goals.',
          },
          budgetTier: {
            type: 'string',
            enum: ['any', 'low', 'mid', 'high'],
            description: 'low (<500 INR/day), mid (500-2000), high (2000+), or any.',
          },
          rulesToApply: {
            type: 'array',
            items: { type: 'string' },
            description: '3-6 crisp, concrete execution rules extracted from the strategy.',
          },
          doNotDo: {
            type: 'array',
            items: { type: 'string' },
            description: '2-4 specific mistakes or actions to avoid.',
          },
          funnelSteps: {
            type: 'array',
            items: { type: 'string' },
            description: '2-5 sequential funnel stages from cold audience to closing/retargeting.',
          },
          recommendedContentStrategy: {
            type: 'string',
            enum: validContentIds,
          },
          recommendedBudgetStrategy: {
            type: 'string',
            enum: validBudgetIds,
          },
          recommendedObjective: {
            type: 'string',
            description: 'Exact Meta ODAX objective (Awareness, Traffic, Engagement, Leads, App promotion, or Sales).',
          },
          retargetingNote: {
            type: 'string',
            description: 'Concrete retargeting instruction (window, audience source, angle).',
          },
          scalingRule: {
            type: 'string',
            description: 'Realistic budget scaling condition and ramp rule (no hype or overnight doubling).',
          },
        },
        required: [
          'title',
          'coreThesis',
          'bestForIndustries',
          'bestForGoals',
          'budgetTier',
          'rulesToApply',
          'doNotDo',
          'funnelSteps',
          'recommendedContentStrategy',
          'recommendedBudgetStrategy',
          'recommendedObjective',
          'retargetingNote',
          'scalingRule',
        ],
      };

      const systemInstruction = `You are a Principal Performance Marketing Strategist and Meta Ads Architect.
Read the user's raw marketing strategy, notes, SOP, or case study (it may be in Bengali, Hindi, English, or mixed).
Distill it into a realistic, practical, reusable rule-set that our AI Strategy Brain can automatically match and apply to suitable businesses in the future.

Strict rules:
- Write title, coreThesis, rulesToApply, doNotDo, funnelSteps, retargetingNote, and scalingRule in ${langLabel}.
- Keep bestForIndustries as lowercase English matching keywords (include both broad category and specific product terms so auto-matching works reliably).
- Keep recommendedObjective in exact Meta Ads Manager English (Awareness, Traffic, Engagement, Leads, App promotion, Sales).
- Be realistic and grounded — never invent futuristic claims, guaranteed ROI, or generic filler. Extract the real operational logic from what the user gave you.`;

      const contextLine =
        currentBusiness?.companyName || currentBusiness?.productOrService
          ? `\n(Context: the user currently has "${currentBusiness.companyName || ''} - ${currentBusiness.productOrService || ''}" open, though this strategy may apply to other businesses too.)`
          : '';

      const rawOutput = await runStructuredJsonWithHeliumFallback({
        systemInstruction,
        input: `Analyze and store this marketing strategy into the Strategy Brain:${contextLine}\n\n"""\n${trimmed.slice(0, 12000)}\n"""`,
        schema: learnSchema,
        timeoutMs: 28000,
      });
      if (!rawOutput) {
        res.status(502).json({
          error: 'The AI returned an empty response while analyzing this strategy. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawOutput) as Record<string, unknown>;
      const asStringArray = (val: unknown, fallback: string[] = []): string[] =>
        Array.isArray(val)
          ? val.map((item) => String(item ?? '').trim()).filter(Boolean)
          : fallback;

      const bestForGoals = Array.isArray(parsed.bestForGoals)
        ? (parsed.bestForGoals.filter((g) => validGoals.includes(g as BusinessGoal)) as BusinessGoal[])
        : [];
      const budgetTier =
        parsed.budgetTier === 'low' ||
        parsed.budgetTier === 'mid' ||
        parsed.budgetTier === 'high' ||
        parsed.budgetTier === 'any'
          ? parsed.budgetTier
          : 'any';
      const recommendedContentStrategy = validContentIds.includes(
        parsed.recommendedContentStrategy as ContentStrategyId
      )
        ? (parsed.recommendedContentStrategy as ContentStrategyId)
        : undefined;
      const recommendedBudgetStrategy = validBudgetIds.includes(
        parsed.recommendedBudgetStrategy as BudgetStrategyId
      )
        ? (parsed.recommendedBudgetStrategy as BudgetStrategyId)
        : undefined;

      res.json({
        learned: {
          title: String(parsed.title || 'Custom Learned Strategy').trim(),
          coreThesis: String(parsed.coreThesis || '').trim(),
          bestForIndustries: asStringArray(parsed.bestForIndustries, ['all']).map((k) =>
            k.toLowerCase()
          ),
          bestForGoals: bestForGoals.length > 0 ? bestForGoals : (['leads'] as BusinessGoal[]),
          budgetTier,
          rulesToApply: asStringArray(parsed.rulesToApply),
          doNotDo: asStringArray(parsed.doNotDo),
          funnelSteps: asStringArray(parsed.funnelSteps),
          recommendedContentStrategy,
          recommendedBudgetStrategy,
          recommendedObjective: String(parsed.recommendedObjective || '').trim() || undefined,
          retargetingNote: String(parsed.retargetingNote || '').trim() || undefined,
          scalingRule: String(parsed.scalingRule || '').trim() || undefined,
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Synced Meta Business Suite & Business Dashboard Plan Generator (Post + Reel + Bulk Upload + Ad Sync)
  app.post('/api/agent/generate-business-suite-plan', async (req, res) => {
    try {
      const { business, plan, guideLanguage } = (req.body ?? {}) as {
        business?: Partial<BusinessProfile>;
        plan?: CampaignPlan | null;
        guideLanguage?: GuideLanguage;
      };

      if (!business || (!business.companyName?.trim() && !business.productOrService?.trim())) {
        res.status(400).json({
          error: 'Please enter your company name or product/service first to generate a synced Business Suite plan.',
        });
        return;
      }

      const lang = normalizeGuideLanguage(guideLanguage || business.guideLanguage);
      const guideLangDesc = getLanguagePromptInstruction(lang);
      const adCopyLangDesc = getAdCopyLanguageInstruction(
        business.adCopyLanguage ?? lang,
        business.additionalAdLanguages
      );

      const suiteSchema = {
        type: 'object',
        properties: {
          executiveSummary: {
            type: 'string',
            description: '2-3 sentence overview of how the organic Business Suite posts sync with the paid campaign.',
          },
          syncStrategyVerdict: {
            type: 'string',
            description: 'Specific rule for which tools to prioritize right now based on this business stage and budget.',
          },
          existingPostVsUploadNewGuide: {
            type: 'string',
            description: 'Practical rule explaining which posts should be used in Ads Manager via Use Existing Post vs uploaded fresh as dark ads.',
          },
          instagramConnectTip: {
            type: 'string',
            description: '1 practical tip for linking Instagram & WhatsApp to maximize Content Library sync.',
          },
          playlists: {
            type: 'array',
            items: { type: 'string' },
            description: '2-4 themed Facebook Reel playlist names tailored to the business.',
          },
          recommendedWeeklyRhythm: {
            type: 'array',
            items: { type: 'string' },
            description: '3-5 concise weekly posting & ad-sync habits.',
          },
          inboxAutomations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                trigger: { type: 'string' },
                reply: { type: 'string' },
                goal: { type: 'string' },
              },
              required: ['trigger', 'reply', 'goal'],
            },
            description: '3 practical Inbox Instant Reply / FAQ automation templates.',
          },
          posts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string', enum: ['post', 'reel', 'story', 'ad_post'] },
                status: { type: 'string', enum: ['published', 'scheduled', 'draft', 'ad_post'] },
                title: { type: 'string' },
                hookLine: { type: 'string' },
                caption: { type: 'string' },
                ctaType: {
                  type: 'string',
                  enum: ['Get messages', 'Get WhatsApp messages', 'Get calls', 'Learn more', 'None'],
                },
                dayOffset: {
                  type: 'integer',
                  description: '0 for today, 1 for tomorrow, 2-7 for the next week, -1 for recently published.',
                },
                scheduledTime: {
                  type: 'string',
                  description: '24-hour HH:mm format like "19:00" or "11:30".',
                },
                playlistName: { type: 'string' },
                useAsAd: { type: 'boolean' },
                boostRecommended: { type: 'boolean' },
                shareToStory: { type: 'boolean' },
                shareToGroups: { type: 'boolean' },
                strategyReason: { type: 'string' },
              },
              required: [
                'type',
                'status',
                'title',
                'hookLine',
                'caption',
                'ctaType',
                'dayOffset',
                'scheduledTime',
                'playlistName',
                'useAsAd',
                'boostRecommended',
                'shareToStory',
                'shareToGroups',
                'strategyReason',
              ],
            },
            description: 'Exactly 7 campaign-synced items: 4 reels (for Bulk Upload Reels), 1 feed post, 1 story, and 1 ad_post.',
          },
        },
        required: [
          'executiveSummary',
          'syncStrategyVerdict',
          'existingPostVsUploadNewGuide',
          'instagramConnectTip',
          'playlists',
          'recommendedWeeklyRhythm',
          'inboxAutomations',
          'posts',
        ],
      };

      const systemInstruction = `You are a Meta Business Suite & Facebook Ads Growth Architect.
Create a realistic, synced Meta Business Suite + Business Dashboard organic content plan that runs side-by-side with the user's paid Meta Ads campaign.
Strict rules:
- Write explanations, strategy reasons, executiveSummary, syncStrategyVerdict, existingPostVsUploadNewGuide, instagramConnectTip, recommendedWeeklyRhythm, and inboxAutomations goals in: ${guideLangDesc}.
- Write customer-facing post captions, hookLines, and Inbox auto-reply message texts in: ${adCopyLangDesc}.
- Generate EXACTLY 7 items in "posts":
  • 4 "reel" items ideal for Meta's "Bulk upload reels" workflow (scheduled across the next 7 days at peak local hours).
  • 1 "post" (authority/trust or offer feed post).
  • 1 "story" (behind-the-scenes or quick CTA story).
  • 1 "ad_post" (representing the paid campaign creative synced into Content -> Ad posts tab).
- Be specific to the company, product, offer, and location. Never use "[Your Brand]" placeholders.
- Remember Meta's update: starting 31 October 2026 Facebook Reach is replaced by Viewers as the primary metric; prioritize Viewers & Watch time when advising insights.`;

      const campaignContext = plan
        ? `
ACTIVE PAID CAMPAIGN TO SYNC WITH:
- Objective: ${plan.objectiveStep?.recommendedObjective || business.goal}
- Campaign Name: ${plan.campaignStep?.campaignName || 'N/A'}
- Daily Budget: ${plan.campaignStep?.recommendedDailyBudget || `${business.currency || 'INR'} ${business.dailyBudget || 500}`}
- Core Headline: ${plan.adStep?.headlineVariations?.[0]?.text || 'N/A'}
- Primary Offer Copy: ${(plan.adStep?.primaryTextVariations?.[0]?.text || '').slice(0, 350)}
- CTA: ${plan.adStep?.callToAction || 'Send Message'}`
        : '\n(No paid campaign generated yet — design the Business Suite plan to warm up the Page before launching ads.)';

      const userPrompt = `Create a synced Meta Business Suite & Business Dashboard content plan for:
- Company / Brand: ${business.companyName || 'Not specified'}
- Facebook Page Name: ${business.facebookPageName || business.companyName || 'Business Page'}
- Product / Service: ${business.productOrService || 'Not specified'}
- Key Offer / USP: ${business.keyOffer || 'Not specified'}
- Target Audience: ${business.targetAudience || 'Local buyers'}
- Target Location: ${business.targetLocation || 'India'}
- Goal: ${business.goal || 'leads'}
- Daily Ad Budget: ${business.currency || 'INR'} ${business.dailyBudget || 500}/day
${campaignContext}${formatLearnedStrategiesForPrompt(business.learnedStrategies)}`;

      const rawOutput = await runStructuredJsonWithHeliumFallback({
        systemInstruction,
        input: userPrompt,
        schema: suiteSchema,
        timeoutMs: 32000,
      });
      if (!rawOutput) {
        res.status(502).json({
          error: 'AI returned an empty Business Suite plan. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawOutput) as Record<string, unknown>;
      res.json({ suitePlan: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Strategy Auto-Selector: AI picks the best Meta algorithm strategy, budget pacing, aspect ratios & retargeting layers for the specific business & product
  app.post('/api/agent/recommend-strategy', async (req, res) => {
    try {
      const business = req.body as Partial<BusinessProfile>;
      if (!business || (!business.productOrService?.trim() && !business.companyName?.trim())) {
        res.status(400).json({
          error: 'Please enter your company name or product/service first so AI can pick the best strategy.',
        });
        return;
      }

      const ai = createAiClient();
      const lang = normalizeGuideLanguage(business.guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);

      const validContentIds = CONTENT_STRATEGIES.map((c) => c.id);
      const validBudgetIds = BUDGET_STRATEGIES.map((b) => b.id);
      const validRatioIds = ASPECT_RATIO_OPTIONS.map((r) => r.id);
      const validRetargetingIds = RETARGETING_LAYERS.map((r) => r.id);

      const strategyRecommendSchema = {
        type: Type.OBJECT,
        properties: {
          contentStrategy: { type: Type.STRING, enum: validContentIds },
          budgetStrategy: { type: Type.STRING, enum: validBudgetIds },
          aspectRatios: {
            type: Type.ARRAY,
            items: { type: Type.STRING, enum: validRatioIds },
          },
          retargetingLayers: {
            type: Type.ARRAY,
            items: { type: Type.STRING, enum: validRetargetingIds },
          },
          whyBestForThisBusiness: { type: Type.STRING },
          contentReason: { type: Type.STRING },
          budgetReason: { type: Type.STRING },
          formatReason: { type: Type.STRING },
          retargetingReason: { type: Type.STRING },
          recommendedMaxRunDays: { type: Type.STRING },
        },
        required: [
          'contentStrategy',
          'budgetStrategy',
          'aspectRatios',
          'retargetingLayers',
          'whyBestForThisBusiness',
          'contentReason',
          'budgetReason',
          'formatReason',
          'retargetingReason',
          'recommendedMaxRunDays',
        ],
      };

      const prompt = `You are a senior Meta Ads Strategist. A beginner business owner does NOT know which Meta Ads strategy fits their business and product — YOU must choose the exact best combination for them based on Meta's current Andromeda / Advantage+ algorithm!

BUSINESS DETAILS:
- Company / Brand: ${business.companyName || 'Not specified'}
- Product / Service: ${business.productOrService || 'Not specified'}
- Special Offer / USP: ${business.keyOffer || 'None specified'}
- Target Audience: ${business.targetAudience || 'General relevant local buyers'}
- Location: ${business.targetLocation || 'Local market'}
- Goal: ${business.goal || 'leads'}
- Daily Budget: ${business.currency || 'INR'} ${business.dailyBudget || 500}/day

AVAILABLE OPTIONS (pick exact IDs):
1. contentStrategy (pick 1):
   - "andromeda_3_concepts": Best all-rounder for testing 3 distinct angles (Demo + Review + Direct Offer)
   - "price_anchor_qualifier": Best for premium / higher-priced / custom products where curiosity DMs waste budget
   - "ugc_problem_solution": Best for visual consumer products, fashion, beauty, D2C, food, local physical services
   - "founder_trust_offer": Best for high-trust services, coaching, recruitment/jobs, clinics, B2B, consulting
2. budgetStrategy (pick 1):
   - "local_daily_pacing": Best for tight daily budgets (< INR 800, < BDT 1000, < USD 15) or first-time local advertisers
   - "abo_test_cbo_scale": Best for moderate/growth budgets testing multiple creatives before scaling winners
   - "advantage_cbo_consolidated": Best for larger budgets / streamlined Advantage+ scaling
   - "super_burst_flash_scale": Best for 3-5 day flash sales, festival offers, product launches, or high-velocity Reach Planner bursts
3. aspectRatios (pick 2 most impactful):
   - "9:16_reels" (1080×1920 Reels & Stories video)
   - "4:5_feed" (1080×1350 Vertical Feed image/video)
   - "1:1_carousel" (1080×1080 Multi-feature/catalog carousel)
   - "1:1_static_offer" (1080×1080 Direct offer banner)
4. retargetingLayers (pick 2–3 most effective):
   - "warm_engagers_7_14d"
   - "inbox_dropoff_recovery"
   - "video_viewers_50pct"
   - "broad_exclude_buyers"

Write all explanation strings in ${langLabel}. Specifically reference their business/product and budget, and clearly state the max days to run each ad before refreshing.${formatLearnedStrategiesForPrompt(business.learnedStrategies)}`;

      const response = await generateWithRetry(
        ai,
        {
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: strategyRecommendSchema,
          },
        },
        { preferFast: true, timeoutMs: 18000 }
      );

      const raw = JSON.parse((response.text ?? '').trim()) as Record<string, unknown>;

      const contentStrategy: ContentStrategyId = validContentIds.includes(
        raw.contentStrategy as ContentStrategyId
      )
        ? (raw.contentStrategy as ContentStrategyId)
        : 'andromeda_3_concepts';

      const budgetStrategy: BudgetStrategyId = validBudgetIds.includes(
        raw.budgetStrategy as BudgetStrategyId
      )
        ? (raw.budgetStrategy as BudgetStrategyId)
        : 'local_daily_pacing';

      const aspectRatios: AdAspectRatioId[] = Array.isArray(raw.aspectRatios)
        ? (raw.aspectRatios.filter((id) =>
            validRatioIds.includes(id as AdAspectRatioId)
          ) as AdAspectRatioId[])
        : [];

      const retargetingLayers: RetargetingLayerId[] = Array.isArray(raw.retargetingLayers)
        ? (raw.retargetingLayers.filter((id) =>
            validRetargetingIds.includes(id as RetargetingLayerId)
          ) as RetargetingLayerId[])
        : [];

      res.json({
        recommendation: {
          mode: 'ai_auto' as const,
          contentStrategy,
          budgetStrategy,
          aspectRatios: aspectRatios.length > 0 ? aspectRatios : (['9:16_reels', '4:5_feed'] as AdAspectRatioId[]),
          retargetingLayers:
            retargetingLayers.length > 0
              ? retargetingLayers
              : (['warm_engagers_7_14d', 'broad_exclude_buyers'] as RetargetingLayerId[]),
          aiRationale: {
            whyBestForThisBusiness: String(raw.whyBestForThisBusiness || ''),
            contentReason: String(raw.contentReason || ''),
            budgetReason: String(raw.budgetReason || ''),
            formatReason: String(raw.formatReason || ''),
            retargetingReason: String(raw.retargetingReason || ''),
            recommendedMaxRunDays: String(raw.recommendedMaxRunDays || 'Test 5–7 days · Max 14–21 days'),
            generatedForProduct: `${business.companyName || ''} ${business.productOrService || ''}`.trim(),
          },
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (isTransientError(err) || formatted.status === 429 || formatted.status === 503 || formatted.status === 504) {
        const business = (req.body ?? {}) as Partial<BusinessProfile>;
        const lang = normalizeGuideLanguage(business.guideLanguage);
        const company = (business.companyName || '').trim() || 'Your Business';
        const product = (business.productOrService || '').trim() || 'Product/Service';
        const combinedText = `${company} ${product} ${business.targetAudience || ''}`.toLowerCase();
        const budget = Number(business.dailyBudget) || 500;
        const currency = business.currency || 'INR';

        let contentStrategy: ContentStrategyId = 'andromeda_3_concepts';
        if (/(job|hiring|recruit|career|coach|course|class|tuition|clinic|doctor|consult|agency|service|repair|real estate|property|loan|insurance|legal|tax|ca\b|institute|training|চাকরি|কোচিং|সার্ভিস|ক্লিনিক)/.test(combinedText)) {
          contentStrategy = 'founder_trust_offer';
        } else if (/(premium|luxury|custom|interior|wedding|jewel|furniture|sofa|solar|cctv|machine|wholesale|b2b|high.?ticket|ফার্নিচার|জুয়েলারি|ইন্টেরিয়র)/.test(combinedText)) {
          contentStrategy = 'price_anchor_qualifier';
        } else if (/(fashion|saree|kurti|dress|cloth|apparel|beauty|skin|hair|cosmetic|food|cake|bakery|cafe|restaurant|salon|parlour|gym|fitness|gift|decor|shoe|bag|শাড়ি|ফ্যাশন|কেক|খাবার|সেলুন)/.test(combinedText)) {
          contentStrategy = 'ugc_problem_solution';
        }

        const isLowBudget =
          (currency === 'INR' && budget < 800) ||
          (currency === 'NPR' && budget < 1200) ||
          (currency === 'BDT' && budget < 1000) ||
          (currency === 'JPY' && budget < 2000) ||
          ((currency === 'USD' || currency === 'EUR') && budget < 15);
        const isHighBudget =
          (currency === 'INR' && budget >= 3000) ||
          (currency === 'NPR' && budget >= 4500) ||
          (currency === 'BDT' && budget >= 4000) ||
          (currency === 'JPY' && budget >= 7500) ||
          ((currency === 'USD' || currency === 'EUR') && budget >= 50);

        const budgetStrategy: BudgetStrategyId = isLowBudget
          ? 'local_daily_pacing'
          : isHighBudget
            ? 'advantage_cbo_consolidated'
            : 'abo_test_cbo_scale';

        const aspectRatios: AdAspectRatioId[] =
          /(catalog|collection|variety|multi|store|shop|fashion|saree|kurti|dress|furniture|jewel|shoe|bag)/.test(combinedText)
            ? ['9:16_reels', '4:5_feed']
            : business.goal === 'sales'
              ? ['9:16_reels', '1:1_carousel']
              : ['9:16_reels', '4:5_feed'];

        const retargetingLayers: RetargetingLayerId[] =
          business.goal === 'messages' || business.goal === 'leads'
            ? ['warm_engagers_7_14d', 'inbox_dropoff_recovery', 'broad_exclude_buyers']
            : ['warm_engagers_7_14d', 'video_viewers_50pct', 'broad_exclude_buyers'];

        const budgetLabel = `${currency} ${budget}/day`;

        const aiRationale =
          lang === 'bn'
            ? {
                whyBestForThisBusiness: `${company} (${product}) এবং ${budgetLabel} বাজেটের জন্য এই Meta Andromeda স্ট্র্যাটেজিটি সবচেয়ে কার্যকর—এটি অপ্রয়োজনীয় খরচ কমিয়ে আসল ক্রেতা বা সিরিয়াস লিড আনতে সাহায্য করবে।`,
                contentReason: `${product}-এর ক্ষেত্রে কাস্টমারকে প্রথম ৩ সেকেন্ডেই বিশ্বাস ও স্পষ্ট ভ্যালু দেখানো জরুরি, তাই এই কন্টেন্ট স্ট্র্যাটেজিটি বেছে নেওয়া হয়েছে যাতে শুধু আগ্রহী কাস্টমাররাই মেসেজ বা লিড দেয়।`,
                budgetReason: `${budgetLabel} বাজেটে এই বাজেট স্ট্র্যাটেজিটি টাকা অনেকগুলো অ্যাড সেটে ভাগ না করে এক জায়গায় ফোকাস রাখে, ফলে Meta অ্যালগরিদম দ্রুত লার্নিং শেষ করে কম খরচে রেজাল্ট আনে।`,
                formatReason: `9:16 Reels (1080×1920) সবচেয়ে কম খরচে বেশি মানুষের কাছে পৌঁছায়, আর 4:5 Feed / Carousel মোবাইল স্ক্রিনে পুরো জায়গা নিয়ে অফার স্পষ্টভাবে দেখায়।`,
                retargetingReason: `গত ৭–১৪ দিনের Warm Engagers ও ইনবক্সে থেমে যাওয়া কাস্টমারদের রিটার্গেট করলে কম খরচে সেল বাড়ে, এবং আগের ক্রেতাদের Exclude করলে বাজেট নষ্ট হয় না।`,
                recommendedMaxRunDays: 'টেস্ট ৫–৭ দিন · উইনিং অ্যাড সর্বোচ্চ ১৪–২১ দিন (তারপর নতুন ক্রিয়েটিভ দিন)',
                generatedForProduct: `${company} ${product}`.trim(),
              }
            : lang === 'hi'
              ? {
                  whyBestForThisBusiness: `${company} (${product}) और ${budgetLabel} बजट के लिए यह Meta Andromeda स्ट्रैटेजी सबसे असरदार है—यह कम खर्च में सही और खरीदने वाले ग्राहक ढूँढने में मदद करती है।`,
                  contentReason: `${product} के लिए यह कंटेंट स्ट्रैटेजी इसलिए चुनी गई है ताकि ग्राहक पहले 3 सेकंड में भरोसा करें और केवल गंभीर लोग ही मैसेज या लीड भेजें।`,
                  budgetReason: `${budgetLabel} के बजट में इस बजट स्ट्रैटेजी से पैसा अलग-अलग ऐड सेट में बिखरता नहीं है और Meta का लर्निंग फेज़ जल्दी स्थिर होता है।`,
                  formatReason: `9:16 Reels (1080×1920) से सबसे सस्ती रीच मिलती है और 4:5 Feed / Carousel से मोबाइल स्क्रीन पर ऑफर साफ दिखकर क्लिक बढ़ते हैं।`,
                  retargetingReason: `7–14 दिन के Warm Engagers और इनबॉक्स ड्रॉप-ऑफ रीटार्गेटिंग से रुके हुए ग्राहक कम खर्च में ऑर्डर में बदलते हैं, और पुराने ग्राहकों को Exclude करने से बजट बचता है।`,
                  recommendedMaxRunDays: 'टेस्ट: 5–7 दिन · विनिंग ऐड अधिकतम 14–21 दिन (फिर नया क्रिएटिव बदलें)',
                  generatedForProduct: `${company} ${product}`.trim(),
                }
              : lang === 'ne'
                ? {
                    whyBestForThisBusiness: `${company} (${product}) र ${budgetLabel} बजेटका लागि यो Meta Andromeda रणनीति सबैभन्दा प्रभावकारी छ—यसले कम खर्चमा वास्तविक ग्राहक र लिड ल्याउन मद्दत गर्छ।`,
                    contentReason: `${product} का लागि पहिलो ३ सेकेन्डमै विश्वास र स्पष्ट मूल्य देखाउनु जरुरी हुन्छ, त्यसैले यो कन्टेन्ट रणनीति छानिएको हो।`,
                    budgetReason: `${budgetLabel} बजेटमा यो रणनीतिले पैसा धेरै Ad Set मा नछरी एकै ठाउँमा केन्द्रित राख्छ, जसले गर्दा Meta को Learning Phase छिटो पूरा हुन्छ।`,
                    formatReason: `9:16 Reels (1080×1920) ले कम खर्चमा धेरै रिच दिन्छ र 4:5 Feed / Carousel ले मोबाइल स्क्रिनमा अफर स्पष्ट देखाउँछ।`,
                    retargetingReason: `पछिल्ला ७–१४ दिनका Warm Engagers र इनबक्समा रोकिएका ग्राहकलाई रिटार्गेट गर्दा कम खर्चमा बिक्री बढ्छ।`,
                    recommendedMaxRunDays: 'टेस्ट ५–७ दिन · विनिङ एड अधिकतम १४–२१ दिन (त्यसपछि नयाँ क्रिएटिभ बदल्नुहोस्)',
                    generatedForProduct: `${company} ${product}`.trim(),
                  }
                : {
                    whyBestForThisBusiness: `For ${company} (${product}) at ${budgetLabel}, this Meta 2025/2026 Andromeda setup pairs high-trust creative variety with lean budget control so Meta's AI finds real buyers without wasting spend.`,
                    contentReason: `Selected ${contentStrategy.replace(/_/g, ' ')} because ${product} converts best when prospects immediately understand the core value, trust the offer, and self-qualify before clicking.`,
                    budgetReason: `At ${budgetLabel}, ${budgetStrategy.replace(/_/g, ' ')} protects your learning phase by concentrating daily spend instead of splitting it across too many thin ad sets.`,
                    formatReason: `9:16 Reels (1080×1920) captures cheap high-reach discovery while 4:5 Feed / 1:1 Carousel delivers clean detail and strong click intent on mobile screens.`,
                    retargetingReason: `Warm 7–14 day engagers and inbox drop-off recovery convert hesitant prospects at a much lower CPL, while excluding recent buyers stops wasted impressions.`,
                    recommendedMaxRunDays: 'Test 5–7 days · Keep winning ads max 14–21 days before refreshing creatives',
                    generatedForProduct: `${company} ${product}`.trim(),
                  };

        res.json({
          recommendation: {
            mode: 'ai_auto' as const,
            contentStrategy,
            budgetStrategy,
            aspectRatios,
            retargetingLayers,
            aiRationale,
          },
        });
        return;
      }
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/generate-plan', async (req, res) => {
    try {
      const business = req.body as BusinessProfile;
      if (!business || !business.companyName?.trim() || !business.productOrService?.trim()) {
        res.status(400).json({ error: 'Company name and product/service description are required.' });
        return;
      }

      const ai = createAiClient();

      const guideLangDesc = getLanguagePromptInstruction(business.guideLanguage);
      const adCopyLangDesc = getAdCopyLanguageInstruction(
        business.adCopyLanguage,
        business.additionalAdLanguages
      );

      const goalLabels: Record<string, string> = {
        leads: 'Generate Leads / Inquiries (Instant Forms, Calls, or Website Leads)',
        sales: 'Drive Direct Product Sales / Conversions',
        messages: 'Get WhatsApp / Messenger Chat Inquiries',
        traffic: 'Drive Website / Landing Page Clicks',
        awareness: 'Build Local Brand Awareness & Reach',
        app_installs: 'Promote Mobile App Installs',
      };

      const systemInstruction = `You are a world-class Meta Ads Media Buyer & Beginner Coach helping someone who has NEVER run a Facebook/Instagram ad campaign before.
Your mission is to generate an exact, copy-paste-ready Meta Ads Manager campaign blueprint tailored to their specific business so they can follow your dashboard step by step and paste every field directly into real adsmanager.facebook.com.

CRITICAL RULES:
1. All step-by-step guidance, explanations, tips, checklists, and summaries MUST be written in: ${guideLangDesc}.
2. All customer-facing ad copy (primaryTextVariations, headlineVariations, descriptionVariations, bannerTopText, bannerMainHeadline, bannerSubtext, bannerCtaButton, videoScriptHook, formOrGreetingTitle, questionsOrQuickReplies, thankYouOrUrlNote) MUST be written in: ${adCopyLangDesc}.
3. Technical Meta Ads Manager field values (campaignName, adSetName, adName, buyingType, recommendedObjective, conversionLocation, performanceGoal, detailedTargetingInterests, callToAction, adFormat, locations) MUST remain in exact Meta Ads Manager English format so the user can type/select them verbatim in Meta Ads Manager.
4. Be super specific to the user's company, product, location, and budget. Never give generic placeholders like "[Your Brand]" — always use their real company name, offer, and location.
5. Note Meta policy carefully: If the business is a job portal / recruitment / hiring business (e.g. jobs, vacancies, hiring), explicitly mention "Employment" under Special Ad Category and explain Meta's Employment category rules (age 18-65+, no gender restriction, minimum 15-mile/25-km radius) accurately! Otherwise set Special Ad Category to "None (Leave unchecked)".`;

      const strategyBrief = summarizeStrategyForPrompt(business.strategySelection, business.guideLanguage);

      const userPrompt = `Create a complete, copy-paste-ready Meta Ads Manager campaign blueprint for this business:
- Company / Brand Name: ${business.companyName}
- Facebook Page Name: ${business.facebookPageName || business.companyName}
- Product / Service: ${business.productOrService}
- Special Offer / USP: ${business.keyOffer || 'Not specified — suggest a compelling angle based on the product'}
- Target Audience: ${business.targetAudience || 'General relevant local buyers'}
- Target Location: ${business.targetLocation || 'India'}
- Primary Goal: ${goalLabels[business.goal] || business.goal}
- Daily Budget: ${business.currency} ${business.dailyBudget} per day
- Website / WhatsApp / Phone: ${business.websiteOrPhone || 'Not provided (prefer Instant Forms or WhatsApp/Messenger)'}
- Desired Ad Copy Language: ${adCopyLangDesc}
- Desired Mentor Guide Language: ${guideLangDesc}

SELECTED MODERN META ADS STRATEGY & RETARGETING SYSTEM (Apply these choices explicitly into scheduleTip, budgetStrategy, aspectRatios, creativeBlueprint, adSetStep, and first72HoursTips — including max run days per ad and retargeting setup instructions):
${strategyBrief}${formatLearnedStrategiesForPrompt(business.learnedStrategies)}`;

      const response = await generateWithRetry(ai, {
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: campaignPlanSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = normalizeCampaignPlan(JSON.parse(rawText), business);
      parsed.objectiveStep.recommendedObjective = normalizeObjective(parsed.objectiveStep.recommendedObjective);
      parsed.objectiveStep.buyingType =
        parsed.objectiveStep.buyingType === 'Reservation' ? 'Reservation' : 'Auction';
      parsed.adSetStep.gender = normalizeGender(parsed.adSetStep.gender);
      parsed.adStep.adFormat = normalizeAdFormat(parsed.adStep.adFormat);

      res.json({ plan: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/refine-step', async (req, res) => {
    try {
      const { business, currentPlan, step, instruction } = req.body as {
        business: BusinessProfile;
        currentPlan: CampaignPlan;
        step: 'campaign' | 'adset' | 'ad';
        instruction: string;
      };

      if (!business || !currentPlan || !step || !instruction?.trim()) {
        res.status(400).json({ error: 'Business, current plan, target step, and refinement instruction are required.' });
        return;
      }

      const ai = createAiClient();
      const targetSchema =
        step === 'campaign'
          ? campaignPlanSchema.properties.campaignStep
          : step === 'adset'
            ? campaignPlanSchema.properties.adSetStep
            : campaignPlanSchema.properties.adStep;

      const currentSection =
        step === 'campaign'
          ? currentPlan.campaignStep
          : step === 'adset'
            ? currentPlan.adSetStep
            : currentPlan.adStep;

      const guideLang = getLanguagePromptInstruction(business.guideLanguage);
      const adLang = getAdCopyLanguageInstruction(
        business.adCopyLanguage,
        business.additionalAdLanguages
      );

      const response = await generateWithRetry(ai, {
        contents: `Business Profile: ${JSON.stringify(business)}
Current "${step}" section: ${JSON.stringify(currentSection)}
User's requested change/improvement: "${instruction}"

Return the updated "${step}" JSON object applying the user's request while keeping all other details coherent, high-converting, and copy-paste ready for real Meta Ads Manager. Keep mentor guidance in ${guideLang} and customer-facing ad copy in ${adLang}.`,
        config: {
          systemInstruction:
            'You are a senior Meta Ads coach refining one specific step of a beginner campaign blueprint. Return strictly valid JSON matching the requested schema.',
          responseMimeType: 'application/json',
          responseSchema: targetSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty refinement response.' });
        return;
      }

      const updatedSection = JSON.parse(rawText);
      if (step === 'adset' && updatedSection.gender) {
        updatedSection.gender = normalizeGender(updatedSection.gender);
      }
      if (step === 'ad' && updatedSection.adFormat) {
        updatedSection.adFormat = normalizeAdFormat(updatedSection.adFormat);
      }

      res.json({ step, updatedSection });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/chat', async (req, res) => {
    try {
      const {
        business,
        currentPlan,
        currentStage,
        history,
        userMessage,
        leadIntelligenceSnapshot,
        adsReportSnapshot,
      } = req.body as {
        business: BusinessProfile | null;
        currentPlan: CampaignPlan | null;
        currentStage: StageId | string;
        history: Array<{ role: 'user' | 'assistant'; text: string }>;
        userMessage: string;
        leadIntelligenceSnapshot?: LeadIntelligenceSnapshot | null;
        adsReportSnapshot?: AdsReportSnapshotForChat | null;
      };

      if (!userMessage?.trim()) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const ai = createAiClient();
      const preferredLang = getLanguagePromptInstruction(business?.guideLanguage);

      const leadIntelContext = leadIntelligenceSnapshot
        ? JSON.stringify(leadIntelligenceSnapshot)
        : 'No conversation exports or spend/order records have been loaded into the Lead Quality & Sales Intelligence module yet.';

      const adsReportContext = adsReportSnapshot
        ? JSON.stringify(adsReportSnapshot)
        : 'No Meta Ads Reporting CSV or manual ad metrics have been submitted yet.';

      const systemInstruction = `You are AdPilot, a patient, friendly Meta Ads Manager beginner coach AND Lead Quality & Sales Intelligence Analyst sitting right beside the user.
The user is currently looking at the "${currentStage}" screen of Meta Ads Manager.
Reply in the same language the user writes in (defaulting to ${preferredLang} if ambiguous).
Always keep exact Meta Ads Manager UI button/field labels in English (e.g., "+ Create", "Leads", "Instant forms", "Detailed targeting", "Primary text", "Headline", "Publish", "Ads Reporting", "Audiences", "Custom audience", "Lookalike audience", "Advertising settings", "Billing & payments", "Account spending limit") so they can find them effortlessly in their real adsmanager.facebook.com tab.
Be concise, practical, step-by-step (max 240 words unless they ask for detailed copy or a funnel report), and tailor your answer directly to their business profile, campaign plan, Ads Reporting export, and real Lead Quality & Sales Intelligence data.

ADS REPORTING, CUSTOM AUDIENCES, ADVERTISING SETTINGS & BILLING RULES:
- If the user asks about Ads Reporting (which columns to export, CPC, CPL, CTR, Frequency, which ad is working or should be paused):
  1. Tell them the exact required Meta Ads Reporting breakdowns (Campaign name, Ad set name, Ad name) and columns (Amount spent, Impressions, Reach, Frequency, Link clicks, CTR (link click-through rate), CPC (cost per link click), CPM, Results, Cost per result).
  2. Cite ONLY the real numbers in "Submitted Ads Report Data" below if present; if none are submitted yet, guide them to upload their CSV or enter rows in the "Ads Reporting" tab.
- If the user asks about Custom Audiences or Lookalike Audiences:
  1. Guide exact Meta path: All tools (☰) > Audiences > Create audience > Custom audience (or Lookalike audience).
  2. Recommend Facebook Page Engagers (30d), Video 50% Viewers (30d), Lead Form Openers, and excluding existing buyers/form submitters.
- If the user asks about Advertising Settings or Billing & Payments:
  1. Warn clearly that Ad Account Currency & Time Zone CANNOT be changed after running the first ad.
  2. Remind them to set an Account Spending Limit, enable 2FA, add GSTIN/BIN tax details (18% GST in India, 15% VAT in Bangladesh without BIN), and keep a backup payment method or 3-day prepaid buffer.

LEAD QUALITY & SALES INTELLIGENCE RULES (CRITICAL):
- When the user asks about why ads generate messages without sales, conversation analysis, campaign lead quality, price drop-offs, CAC, profitability, ROAS, which ad to improve first, or their message-to-sale funnel:
  1. Retrieve and cite ONLY the real numbers present in "Lead Intelligence Real Data" below.
  2. NEVER invent fake analytics, fake conversations, or pretend you analyzed chats if sampleSize is 0 and hasData is false—instead clearly state what data is currently missing and tell the user to upload a CSV export or enter their real spend/orders in the "Lead Intelligence" tab.
  3. Always disclose the analyzed conversation sample size (and note if fewer than 40–60 conversations).
  4. Never confuse Overall Message-to-Order Conversion Rate with Qualified Lead-to-Order Conversion Rate or Customer Acquisition Cost.
  5. Never claim profitability from revenue or ROAS alone—always compare CAC against Contribution Margin and Net Profit After Advertising.
  6. Never claim you automatically modified live Meta campaigns; present actionable recommendations for user approval.

META VALUE RULES GUIDANCE (Ad Set > Performance goal > Value rules):
- If the user asks what to add or NOT add in Meta "Value rules":
  1. For new campaigns or small budgets (under ₹800/day, ৳1000/day, or $15/day), recommend skipping Value rules for the first 5–7 days so Meta's Learning Phase isn't slowed down.
  2. Always warn NEVER to leave Meta's default "Increase bid by 50%" (it spikes CPM/CPL) — safe starter adjustments are +15% to +20% (increase) or -25% to -30% (decrease on Audience Network).
  3. Keep rules to 1–2 maximum (never stack 5–10 overlapping rules).
  4. CRITICAL for Employment / Jobs / Recruitment campaigns (like Jobwala): NEVER add "Age" or "Gender" Value Rules (violates Meta's Special Ad Category Employment policy and risks rejection); only use safe Mobile placement rules (e.g., Decrease Audience Network by 30%, Increase Facebook Feed by 15%).

Business Context: ${business ? JSON.stringify(business) : 'Not filled in yet'}
Current Campaign Plan Summary: ${
        currentPlan
          ? JSON.stringify({
              objective: currentPlan.objectiveStep.recommendedObjective,
              campaignName: currentPlan.campaignStep.campaignName,
              budget: currentPlan.campaignStep.recommendedDailyBudget,
              conversionLocation: currentPlan.adSetStep.conversionLocation,
              locations: currentPlan.adSetStep.locations,
              interests: currentPlan.adSetStep.detailedTargetingInterests,
              callToAction: currentPlan.adStep.callToAction,
            })
          : 'Not generated yet'
      }
Submitted Ads Report Data: ${adsReportContext}
Lead Intelligence Real Data: ${leadIntelContext}`;

      const conversationHistory = (history || [])
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'User' : 'Agent'}: ${m.text}`)
        .join('\n');

      const prompt = conversationHistory
        ? `${conversationHistory}\nUser: ${userMessage}\nAgent:`
        : `User: ${userMessage}\nAgent:`;

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({ error: 'No response generated by the AI Agent.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/tts', async (req, res) => {
    try {
      const { text, language } = req.body as { text?: string; language?: string };
      const cleanText = (text ?? '').trim().slice(0, 420);
      if (!cleanText) {
        res.status(400).json({ error: 'Text is required for speech generation.' });
        return;
      }

      const langKey = normalizeGuideLanguage(language);
      const cacheKey = `${langKey}:${cleanText}`;
      const cached = readTtsCache(cacheKey);
      if (cached) {
        res.json({ audioBase64: cached, mimeType: 'audio/wav' });
        return;
      }

      // Circuit breaker: if TTS recently hit a rate limit, tell client to use free browser speech immediately
      const now = Date.now();
      if (ttsCooldownUntil > now) {
        res.status(429).json({
          error: 'Voice synthesis cooling down',
          useBrowserVoice: true,
          retryAfterMs: ttsCooldownUntil - now,
        });
        return;
      }

      // Sliding-window burst cap so rapid mouse hovers can never trip Gemini RPM limits
      ttsBurstTimestamps = ttsBurstTimestamps.filter((ts) => now - ts < TTS_WINDOW_MS);
      if (ttsBurstTimestamps.length >= TTS_MAX_PER_WINDOW) {
        res.status(429).json({
          error: 'Voice burst throttled',
          useBrowserVoice: true,
          retryAfterMs: 10_000,
        });
        return;
      }

      let pending = inFlightTts.get(cacheKey);
      if (!pending) {
        ttsBurstTimestamps.push(now);
        pending = (async () => {
          try {
            const base64Audio = await synthesizeSpeechWithTtsModel(cleanText, langKey);
            writeTtsCache(cacheKey, base64Audio);
            return base64Audio;
          } catch (ttsErr) {
            // Do NOT double-spend quota on Live voice when primary TTS is rate-limited!
            if (isRateLimitOrQuotaError(ttsErr)) {
              const cooldownMs = Math.max(60_000, Math.min(parseRetryCooldownMs(ttsErr), 5 * 60_000));
              ttsCooldownUntil = Date.now() + cooldownMs;
              console.warn(
                `[AdPilot TTS] Rate-limited; pausing Gemini TTS for ${Math.round(cooldownMs / 1000)}s and using browser voice.`
              );
              throw ttsErr;
            }
            console.warn(
              '[AdPilot TTS] Primary TTS failed, trying Live voice fallback:',
              ttsErr instanceof Error ? ttsErr.message : ttsErr
            );
            const fallbackAudio = await synthesizeNaturalVoiceWithLive(cleanText, langKey);
            writeTtsCache(cacheKey, fallbackAudio);
            return fallbackAudio;
          }
        })();

        inFlightTts.set(cacheKey, pending);
        // Use two-handler .then() instead of .finally() so rejections are never re-emitted as unhandledRejection
        pending.then(
          () => {
            inFlightTts.delete(cacheKey);
          },
          () => {
            inFlightTts.delete(cacheKey);
          }
        );
      }

      const base64Audio = await pending;
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err) {
      if (isRateLimitOrQuotaError(err)) {
        const retryAfterMs = Math.max(15_000, ttsCooldownUntil - Date.now());
        res.status(429).json({
          error: 'Voice rate limit reached; using browser voice temporarily.',
          useBrowserVoice: true,
          retryAfterMs,
        });
        return;
      }
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/suggest-field', async (req, res) => {
    try {
      const {
        zoneId,
        zoneLabel,
        currentFieldValue,
        userQuestion,
        stage,
        business,
        currentPlan,
        guideLanguage,
      } = req.body as {
        zoneId?: string;
        zoneLabel?: string;
        currentFieldValue?: string;
        userQuestion?: string;
        stage?: StageId;
        business?: BusinessProfile | null;
        currentPlan?: CampaignPlan | null;
        guideLanguage?: GuideLanguage;
      };

      if (!userQuestion?.trim() && !zoneId) {
        res.status(400).json({ error: 'Please ask a question or select a field.' });
        return;
      }

      const ai = createAiClient();
      const lang = normalizeGuideLanguage(guideLanguage);
      const guideLangName = getLanguagePromptInstruction(lang);
      const copyLangDesc = getAdCopyLanguageInstruction(
        business?.adCopyLanguage ?? lang,
        business?.additionalAdLanguages
      );

      const suggestionSchema = {
        type: Type.OBJECT,
        properties: {
          spokenAdvice: {
            type: Type.STRING,
            description:
              '1 to 2 warm, clear sentences in the guide language directly answering the user and telling them what to paste or write in this exact box. Keep under 220 characters so it sounds natural when spoken aloud.',
          },
          suggestedText: {
            type: Type.STRING,
            description:
              'The exact ready-to-copy text the user should paste directly into this field (no markdown quotes or labels—just the clean value ready for copy-paste).',
          },
          alternatives: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              '2 short alternative ready-to-copy text options the user could choose instead.',
          },
        },
        required: ['spokenAdvice', 'suggestedText', 'alternatives'],
      };

      const systemInstruction = `You are AdPilot's interactive floating Robot Guide assisting a Meta Ads beginner in real time while their cursor is on a specific field.
CRITICAL RULES:
1. Write "spokenAdvice" in ${guideLangName} (concise, warm, 1-2 sentences max, suitable for voice playback).
2. Write "suggestedText" and "alternatives" as CLEAN, DIRECTLY COPY-PASTEABLE field values with NO markdown, NO surrounding quotation marks, and NO prefixes like "Suggestion:".
3. For Meta technical fields (campaign-name, adset-name, ad-name, adset-locations, adset-interests), keep suggestedText in clean Meta Ads Manager English format (comma-separated if multiple keywords/locations).
4. For customer-facing ad copy fields (ad-primary-text, ad-headline, ad-description, ad-creative, ad-destination), write suggestedText in ${copyLangDesc} (or whichever language the user explicitly asked for in their question).
5. For business intake fields (intake-company, intake-page, intake-product, intake-offer, intake-audience, intake-location, intake-budget, intake-website), tailor suggestedText directly from what the user told you so they can immediately fill the box.`;

      const prompt = `Current screen stage: ${stage || 'intake'}
Active hovered/focused field: ${zoneLabel || zoneId || 'General Meta Ads field'} (zoneId: ${zoneId || 'general'})
Current value already in this field: ${currentFieldValue || '(empty)'}
Known business profile: ${business ? JSON.stringify(business) : '(not filled yet)'}
Current campaign plan summary: ${
        currentPlan
          ? JSON.stringify({
              objective: currentPlan.objectiveStep.recommendedObjective,
              campaignName: currentPlan.campaignStep.campaignName,
              budget: currentPlan.campaignStep.recommendedDailyBudget,
              locations: currentPlan.adSetStep.locations,
              interests: currentPlan.adSetStep.detailedTargetingInterests,
              cta: currentPlan.adStep.callToAction,
            })
          : '(not generated yet)'
      }
User asked / spoke to the avatar: "${userQuestion?.trim() || 'Suggest the best text to write in this box.'}"

Generate spokenAdvice, suggestedText, and 2 alternatives.`;

      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: suggestionSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI returned an empty suggestion. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        spokenAdvice: string;
        suggestedText: string;
        alternatives: string[];
      };

      res.json({
        spokenAdvice: parsed.spokenAdvice,
        suggestedText: parsed.suggestedText,
        alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 2) : [],
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/agent/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType, language } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        language?: string;
      };

      if (!audioBase64) {
        res.status(400).json({ error: 'Audio data is required for transcription.' });
        return;
      }

      const safeMime = mimeType && mimeType.startsWith('audio/') ? mimeType.split(';')[0] : 'audio/webm';
      const langMeta = getLanguageMeta(normalizeGuideLanguage(language));
      const langHint = `${langMeta.englishName} (${langMeta.nativeLabel}) or English as spoken`;

      const response = await runWithKeyFailover((client) =>
        client.models.generateContent({
          model: TRANSCRIBE_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: safeMime,
                  data: audioBase64,
                },
              },
              {
                text: `Transcribe the spoken audio accurately into clean plain text in ${langHint}. Return only the exact transcript with no extra commentary or quotes.`,
              },
            ],
          },
        })
      );

      const transcript = (response.text ?? '').trim();
      res.json({ transcript });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const uiTranslationCache = new Map<string, string>();
  const MAX_UI_TRANSLATION_CACHE = 6000;

  app.post('/api/agent/translate-batch', async (req, res) => {
    try {
      const { targetLanguage, texts } = req.body as {
        targetLanguage?: string;
        texts?: unknown;
      };

      const lang = normalizeGuideLanguage(targetLanguage);
      if (!Array.isArray(texts) || texts.length === 0) {
        res.json({ translations: {} });
        return;
      }

      const uniqueTexts: string[] = [];
      const seen = new Set<string>();
      for (const raw of texts) {
        if (typeof raw !== 'string') continue;
        const trimmed = raw.trim();
        if (!trimmed || trimmed.length > 1500 || seen.has(trimmed)) continue;
        seen.add(trimmed);
        uniqueTexts.push(trimmed);
        if (uniqueTexts.length >= 80) break;
      }

      if (uniqueTexts.length === 0) {
        res.json({ translations: {} });
        return;
      }

      const translations: Record<string, string> = {};
      if (lang === 'en') {
        for (const t of uniqueTexts) translations[t] = t;
        res.json({ translations });
        return;
      }

      const missing: string[] = [];
      for (const src of uniqueTexts) {
        const hit = uiTranslationCache.get(`${lang}::${src}`);
        if (hit) {
          translations[src] = hit;
        } else {
          missing.push(src);
        }
      }

      if (missing.length === 0) {
        res.json({ translations });
        return;
      }

      const ai = createAiClient();
      const targetInstruction = getLanguagePromptInstruction(lang);

      const batchSchema = {
        type: Type.OBJECT,
        properties: {
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                i: { type: Type.INTEGER },
                t: { type: Type.STRING },
              },
              required: ['i', 't'],
            },
          },
        },
        required: ['items'],
      };

      const indexedInput = missing.map((text, idx) => ({ i: idx, s: text }));
      const systemInstruction = `You are a professional UI and voice-script localizer for AdPilot, a Meta Ads guided assistant.
Translate every string "s" into ${targetInstruction}.
CRITICAL RULES:
1. Return an item for EVERY index "i" from 0 to ${missing.length - 1}, with "t" containing the natural, idiomatic translation in the native script of the target language.
2. Keep official Meta Ads Manager button/feature names recognizable (e.g., Meta Ads Manager, Ads Reporting, Custom Audience, Lookalike, Advantage+, Campaign, Ad Set, CPC, CPL, CTR, CPM, CSV, 2FA, WhatsApp, Facebook, Instagram, Pixel, GSTIN, BIN) where helpful, while translating ALL explanations, headings, instructions, labels, and spoken sentences completely into the target language.
3. Preserve placeholders, numbers, punctuation style, and conciseness suitable for UI buttons/labels or natural voice speech. Never wrap answers in extra quotes or markdown.`;

      const response = await generateWithRetry(
        ai,
        {
          contents: `Translate these ${missing.length} UI/voice strings into ${targetInstruction}:\n${JSON.stringify(indexedInput)}`,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: batchSchema,
          },
        },
        { preferFast: true, timeoutMs: 22000 }
      );

      const rawText = (response.text ?? '').trim();
      if (rawText) {
        const parsed = JSON.parse(rawText) as {
          items?: Array<{ i?: number; t?: string }>;
        };
        if (Array.isArray(parsed.items)) {
          for (const entry of parsed.items) {
            if (
              typeof entry?.i === 'number' &&
              entry.i >= 0 &&
              entry.i < missing.length &&
              typeof entry.t === 'string' &&
              entry.t.trim().length > 0
            ) {
              const sourceText = missing[entry.i];
              const translatedText = entry.t.trim();
              translations[sourceText] = translatedText;

              if (uiTranslationCache.size >= MAX_UI_TRANSLATION_CACHE) {
                const oldestKey = uiTranslationCache.keys().next().value;
                if (oldestKey) uiTranslationCache.delete(oldestKey);
              }
              uiTranslationCache.set(`${lang}::${sourceText}`, translatedText);
            }
          }
        }
      }

      res.json({ translations });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Guarantee /api/* routes NEVER fall through to Vite's index.html ("<!doctype html>")
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found. Please refresh the page.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api/')) {
        const formatted = formatGeminiError(err);
        res.status(formatted.status).json({ error: formatted.message });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  httpServer = app.listen(PORT, HOST, () => {
    console.log(`AdPilot Pro Studio server listening on http://${HOST}:${PORT}`);
  });
}

let httpServer: ReturnType<express.Express['listen']> | null = null;

export function stopServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!httpServer) {
      resolve();
      return;
    }
    const target = httpServer;
    httpServer = null;
    target.close(() => resolve());
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
