import express from 'express';
import { Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  classifyConversationEvidence,
  redactPII,
} from '../src/engine/leadIntelligenceEngine.ts';
import { getLanguagePromptInstruction } from '../src/data/languages.ts';
import type {
  ConversationRecord,
  CreativeAuditInput,
  DropOffStage,
  LeadIntentCategory,
} from '../src/types/leadIntelligence.ts';

interface LeadIntelligenceRouterDeps {
  createAiClient: () => GoogleGenAI;
  generateWithRetry: (
    ai: GoogleGenAI,
    params: Omit<GenerateContentParameters, 'model'>
  ) => Promise<GenerateContentResponse>;
  formatGeminiError: (err: unknown) => { status: number; message: string };
}

const VALID_CATEGORIES = new Set<LeadIntentCategory>([
  'HIGH_INTENT',
  'MEDIUM_INTENT',
  'LOW_INTENT',
  'PRICE_MISMATCH',
  'DELIVERY_DROPOFF',
  'UNKNOWN',
]);

const VALID_DROPOFFS = new Set<DropOffStage>([
  'AFTER_ASKING_PRICE',
  'AFTER_RECEIVING_PRICE',
  'AFTER_PRODUCT_DETAILS',
  'AFTER_DELIVERY_CHARGES',
  'AFTER_DELIVERY_TIME',
  'AFTER_PAYMENT_INSTRUCTIONS',
  'AFTER_DELAYED_RESPONSE',
  'AFTER_PURCHASE_INTENT',
  'CONVERTED',
  'NONE',
]);

export function createLeadIntelligenceRouter(deps: LeadIntelligenceRouterDeps): express.Router {
  const router = express.Router();

  /**
   * POST /api/lead-intelligence/classify
   * Runs evidence-based Gemini classification on up to 60 real imported conversations.
   * All PII (phone numbers, emails) is scrubbed before leaving the server.
   */
  router.post('/classify', async (req, res) => {
    try {
      const { conversations, productContext, guideLanguage } = req.body as {
        conversations?: Array<{
          id: string;
          transcript: string;
          orderConfirmed?: boolean;
          responseDelayMinutes?: number | null;
        }>;
        productContext?: { productName?: string; actualPrice?: number; currency?: string };
        guideLanguage?: string;
      };

      if (!Array.isArray(conversations) || conversations.length === 0) {
        res.status(400).json({ error: 'At least one real conversation is required for classification.' });
        return;
      }

      // Analyze up to 60 conversations per batch as specified in Module 07
      const batch = conversations.slice(0, 60).map((c) => ({
        id: String(c.id),
        transcript: redactPII(String(c.transcript || '')).slice(0, 900),
        orderConfirmed: Boolean(c.orderConfirmed),
        responseDelayMinutes:
          typeof c.responseDelayMinutes === 'number' && Number.isFinite(c.responseDelayMinutes)
            ? c.responseDelayMinutes
            : null,
      }));

      const ai = deps.createAiClient();
      const langNote = `Write reasoning briefly in ${getLanguagePromptInstruction(guideLanguage)}.`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          results: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    'Exactly one of: HIGH_INTENT, MEDIUM_INTENT, LOW_INTENT, PRICE_MISMATCH, DELIVERY_DROPOFF, UNKNOWN',
                },
                dropOffStage: {
                  type: Type.STRING,
                  description:
                    'Exactly one of: AFTER_ASKING_PRICE, AFTER_RECEIVING_PRICE, AFTER_PRODUCT_DETAILS, AFTER_DELIVERY_CHARGES, AFTER_DELIVERY_TIME, AFTER_PAYMENT_INSTRUCTIONS, AFTER_DELAYED_RESPONSE, AFTER_PURCHASE_INTENT, CONVERTED, NONE',
                },
                evidenceQuote: {
                  type: Type.STRING,
                  description: 'Exact short quote from the transcript proving this classification (max 160 chars).',
                },
                reasoning: {
                  type: Type.STRING,
                  description: 'One concise sentence explaining the classification strictly from actual evidence.',
                },
              },
              required: ['id', 'category', 'dropOffStage', 'evidenceQuote', 'reasoning'],
            },
          },
        },
        required: ['results'],
      };

      const systemInstruction = `You are a strict Meta Ads Lead Quality & Conversation Audit Analyst.
RULES:
1. NEVER classify based on assumptions. Use ONLY actual text evidence from each transcript.
2. If transcript data is too short or ambiguous (e.g. just "Hi"), classify as UNKNOWN and dropOffStage as NONE.
3. If orderConfirmed is true, classify as HIGH_INTENT and dropOffStage as CONVERTED.
4. Category definitions:
   - HIGH_INTENT: Explicitly wants to buy/order, asks for payment info, asks availability to buy, shares address/order intent.
   - MEDIUM_INTENT: Asks product specs, quality, features, sizing, benefits, or compares products—genuine interest but undecided.
   - LOW_INTENT: Only asks basic info without purchase signals and goes silent.
   - PRICE_MISMATCH: Product price exceeds customer's budget or customer drops off after learning the price with affordability concern.
   - DELIVERY_DROPOFF: Shows interest then stops responding after delivery charges or delivery timeline are disclosed.
   - UNKNOWN: Insufficient evidence.
5. ${langNote}`;

      const prompt = `Product context: ${JSON.stringify(productContext || {})}
Classify each of these ${batch.length} anonymized customer conversations using ONLY actual transcript evidence:
${JSON.stringify(batch)}`;

      const response = await deps.generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = raw ? (JSON.parse(raw) as { results?: Array<Record<string, string>> }) : { results: [] };
      const byId = new Map<string, Record<string, string>>();
      for (const item of parsed.results ?? []) {
        if (item?.id) byId.set(String(item.id), item);
      }

      const normalized = batch.map((item) => {
        const aiRow = byId.get(item.id);
        const fallback = classifyConversationEvidence(item);
        const rawCat = String(aiRow?.category || '') as LeadIntentCategory;
        const rawDrop = String(aiRow?.dropOffStage || '') as DropOffStage;

        return {
          id: item.id,
          aiCategory: VALID_CATEGORIES.has(rawCat) ? rawCat : fallback.category,
          aiDropOffStage: item.orderConfirmed
            ? ('CONVERTED' as DropOffStage)
            : VALID_DROPOFFS.has(rawDrop)
              ? rawDrop
              : fallback.dropOffStage,
          evidenceQuote: redactPII(String(aiRow?.evidenceQuote || fallback.evidenceQuote)).slice(0, 180),
          reasoning: String(aiRow?.reasoning || fallback.reasoning).slice(0, 260),
          classifiedBy: aiRow ? ('gemini' as const) : ('rules' as const),
        };
      });

      res.json({
        analyzedCount: normalized.length,
        totalSubmitted: conversations.length,
        results: normalized,
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/lead-intelligence/creative-audit
   * Deep Gemini evaluation of the user's actual ad creative against Module 05's 10 criteria
   * and actual conversation drop-off evidence.
   */
  router.post('/creative-audit', async (req, res) => {
    try {
      const { creativeInput, funnelSummary, guideLanguage } = req.body as {
        creativeInput?: CreativeAuditInput;
        funnelSummary?: {
          totalMessages?: number;
          priceMismatchCount?: number;
          deliveryDropOffCount?: number;
          qualifiedLeads?: number;
          confirmedOrders?: number;
        };
        guideLanguage?: string;
      };

      if (!creativeInput || (!creativeInput.primaryText?.trim() && !creativeInput.headline?.trim())) {
        res.status(400).json({ error: 'Please provide your ad Primary Text or Headline to evaluate.' });
        return;
      }

      const ai = deps.createAiClient();
      const langDesc = getLanguagePromptInstruction(guideLanguage);

      const schema = {
        type: Type.OBJECT,
        properties: {
          aiSummary: {
            type: Type.STRING,
            description: '2-3 sentence executive diagnosis of whether this creative attracts purchase-ready buyers or curiosity clicks.',
          },
          priceMismatchExplanation: {
            type: Type.STRING,
            description: 'Concrete assessment of price vs value positioning mismatch.',
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4 to 6 actionable recommendations to increase QUALIFIED messages (not just raw message volume).',
          },
        },
        required: ['aiSummary', 'priceMismatchExplanation', 'recommendations'],
      };

      const response = await deps.generateWithRetry(ai, {
        contents: `Evaluate this real Meta Ad Creative:
${JSON.stringify(creativeInput)}

Observed funnel/conversation evidence (if available):
${JSON.stringify(funnelSummary || {})}

Assess value communication, price visibility, price range clarity, benefits, specs, audience relevance, intent signals, delivery info, offer clarity, and CTA effectiveness. Respond in ${langDesc}.`,
        config: {
          systemInstruction:
            'You are a senior Meta Ads Creative Strategist focused on qualified buyer intent rather than cheap curiosity messages. Be evidence-driven and specific to the user product and price.',
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        aiSummary?: string;
        priceMismatchExplanation?: string;
        recommendations?: string[];
      };

      res.json({
        aiSummary: parsed.aiSummary || '',
        priceMismatchExplanation: parsed.priceMismatchExplanation || '',
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/lead-intelligence/meta-conversations
   * Connects ONLY to the real Meta Graph API (https://graph.facebook.com) when authorized
   * credentials are provided by the user. Never simulates API responses or logs tokens.
   */
  router.post('/meta-conversations', async (req, res) => {
    try {
      const { pageId, pageAccessToken, limit, dateFrom, dateTo, campaignName, productName } = req.body as {
        pageId?: string;
        pageAccessToken?: string;
        limit?: number;
        dateFrom?: string;
        dateTo?: string;
        campaignName?: string;
        productName?: string;
      };

      const safePageId = (pageId ?? '').trim();
      const token = (pageAccessToken ?? process.env.META_PAGE_ACCESS_TOKEN ?? '').trim();

      if (!safePageId || !/^\d{5,30}$/.test(safePageId)) {
        res.status(400).json({
          error:
            'A valid numeric Facebook Page ID is required. If you do not have direct Meta API access, use CSV Import instead.',
          requiredPermissions: ['pages_messaging', 'pages_read_engagement', 'ads_read'],
        });
        return;
      }

      if (!token) {
        res.status(401).json({
          error:
            'No Meta Page Access Token provided. Direct Meta Messaging API access requires a Page Access Token with pages_messaging and pages_read_engagement permissions. Use CSV Import if API access is not yet configured.',
          requiredPermissions: ['pages_messaging', 'pages_read_engagement', 'ads_read'],
        });
        return;
      }

      const safeLimit = Math.min(60, Math.max(10, Number(limit) || 50));
      // Strict allowlisted Meta Graph API URL (blocks SSRF by hardcoding host & validating pageId regex)
      const url = new URL(`https://graph.facebook.com/v21.0/${safePageId}/conversations`);
      url.searchParams.set('fields', 'id,updated_time,messages.limit(15){message,from,created_time}');
      url.searchParams.set('limit', String(safeLimit));
      url.searchParams.set('access_token', token);

      const graphRes = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      const payload = (await graphRes.json()) as {
        data?: Array<{
          id: string;
          updated_time?: string;
          messages?: {
            data?: Array<{
              message?: string;
              from?: { id?: string };
              created_time?: string;
            }>;
          };
        }>;
        error?: { message?: string; code?: number; type?: string };
      };

      if (!graphRes.ok || payload.error) {
        res.status(graphRes.status >= 400 ? graphRes.status : 502).json({
          error:
            payload.error?.message ||
            'Meta Graph API rejected the request. Verify your Page Access Token and required permissions.',
          requiredPermissions: ['pages_messaging', 'pages_read_engagement', 'ads_read'],
        });
        return;
      }

      const rawThreads = Array.isArray(payload.data) ? payload.data : [];
      const records: ConversationRecord[] = [];

      rawThreads.forEach((thread, index) => {
        const msgs = [...(thread.messages?.data ?? [])].reverse();
        const threadDate = (thread.updated_time ?? msgs[0]?.created_time ?? new Date().toISOString()).slice(0, 10);
        if (dateFrom && threadDate < dateFrom) return;
        if (dateTo && threadDate > dateTo) return;

        // Compute response delay between first customer message and first page reply if available
        let responseDelayMinutes: number | null = null;
        const firstCustomerMsg = msgs.find((m) => m.from?.id && m.from.id !== safePageId);
        if (firstCustomerMsg?.created_time) {
          const customerTs = Date.parse(firstCustomerMsg.created_time);
          const firstReply = msgs.find(
            (m) => m.from?.id === safePageId && m.created_time && Date.parse(m.created_time) >= customerTs
          );
          if (firstReply?.created_time) {
            responseDelayMinutes = Math.max(0, Math.round((Date.parse(firstReply.created_time) - customerTs) / 60000));
          }
        }

        const transcript = redactPII(
          msgs
            .map((m) => {
              const role = m.from?.id === safePageId ? 'Business' : 'Customer';
              return `${role}: ${(m.message ?? '').trim()}`;
            })
            .filter((line) => !line.endsWith(': '))
            .join('\n')
        );

        const classified = classifyConversationEvidence({
          transcript,
          orderConfirmed: false,
          responseDelayMinutes,
        });

        records.push({
          id: thread.id || `meta_${Date.now()}_${index}`,
          customerAlias: `Meta Chat #${index + 1}`,
          date: threadDate,
          campaignName: (campaignName ?? '').trim() || 'Meta Page Inbox',
          adSetName: 'Meta Messaging',
          adName: 'Page Conversation',
          productName: (productName ?? '').trim() || 'Unspecified Product',
          transcript,
          responseDelayMinutes,
          orderConfirmed: false,
          orderValue: 0,
          source: 'meta_api',
          aiCategory: classified.category,
          aiDropOffStage: classified.dropOffStage,
          evidenceQuote: classified.evidenceQuote,
          reasoning: classified.reasoning,
          classifiedBy: 'rules',
        });
      });

      res.json({
        fetchedCount: records.length,
        records,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Meta Graph API connection failed: ${err.message}. You can use CSV Import instead.`
            : 'Could not reach Meta Graph API. Use CSV Import instead.',
        requiredPermissions: ['pages_messaging', 'pages_read_engagement', 'ads_read'],
      });
    }
  });

  return router;
}
