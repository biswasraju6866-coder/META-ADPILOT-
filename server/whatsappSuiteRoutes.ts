import express from 'express';
import {
  getAdCopyLanguageInstruction,
  getLanguagePromptInstruction,
  normalizeGuideLanguage,
} from '../src/data/languages.ts';
import type { BusinessProfile, GuideLanguage } from '../src/types/campaign.ts';
import {
  approveWaDraft,
  connectWhatsAppQr,
  disconnectWhatsAppSession,
  dismissWaDraft,
  getWaSessionStatus,
  listAllWaSessionStatuses,
  registerAiAutoReplyHandler,
  requestWhatsAppPairingCode,
  sendViaConnectedWhatsApp,
  updateWaAutomationConfig,
} from './whatsappWebSession.ts';

interface WhatsAppSuiteDeps {
  runStructuredJsonWithHeliumFallback: (params: {
    systemInstruction: string;
    input: string;
    schema: Record<string, unknown>;
    timeoutMs?: number;
  }) => Promise<string>;
  formatGeminiError: (err: unknown) => { status: number; message: string };
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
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

export function createWhatsAppSuiteRouter(deps: WhatsAppSuiteDeps): express.Router {
  const router = express.Router();

  // Register live Gemini AI auto-reply generator for incoming WhatsApp messages (per company Brain!)
  registerAiAutoReplyHandler(async (incomingText, cfg) => {
    const lang = normalizeGuideLanguage(cfg.guideLanguage as GuideLanguage | undefined);
    const langLabel = getLanguagePromptInstruction(lang);
    const kbText =
      cfg.knowledgeBase.length > 0
        ? cfg.knowledgeBase.map((k, i) => `${i + 1}. ${k.title}: ${k.content}`).join('\n')
        : 'No custom FAQ items yet — reply politely and ask how you can help or offer a catalog/quotation/Google Meet demo.';
    const brainRules = cfg.aiBrainPrompt?.trim()
      ? cfg.aiBrainPrompt.trim()
      : `You are the live WhatsApp Business AI assistant for "${cfg.businessName}".
Reply in 1–3 short, warm, human-sounding WhatsApp lines strictly grounded in the Knowledge Base. Never invent prices not listed in the KB.`;
    const schema = {
      type: 'object',
      properties: { reply: { type: 'string' } },
      required: ['reply'],
    };
    const raw = await deps.runStructuredJsonWithHeliumFallback({
      systemInstruction: `${brainRules}\n\nDefault language preference if customer language is unclear: ${langLabel}. Always mirror the customer's language (if Bengali reply in Bengali, if English reply in English, if Hindi reply in Hindi). Keep reply short and WhatsApp-friendly.`,
      input: `BUSINESS: ${cfg.businessName}\n\nKNOWLEDGE BASE:\n${kbText}\n\nCUSTOMER MESSAGE: "${incomingText}"`,
      schema,
      timeoutMs: 22000,
    });
    const parsed = parseJsonObject(raw);
    return typeof parsed?.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : null;
  });

  // 0. Multi-Account Live WhatsApp QR / Pairing Code / Session Status / AI Automation Endpoints
  router.get('/sessions', (_req, res) => {
    res.json({ status: 'ok', sessions: listAllWaSessionStatuses() });
  });

  router.get('/session/status', (req, res) => {
    const accountId = typeof req.query.accountId === 'string' ? req.query.accountId : undefined;
    res.json({ status: 'ok', session: getWaSessionStatus(accountId) });
  });

  router.post('/session/connect', async (req, res) => {
    try {
      const { accountId, forceReset } = (req.body ?? {}) as { accountId?: string; forceReset?: boolean };
      const session = await connectWhatsAppQr({ accountId, forceReset: Boolean(forceReset) });
      res.json({ status: 'ok', session });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not start WhatsApp QR session.',
      });
    }
  });

  router.post('/session/pairing-code', async (req, res) => {
    try {
      const { accountId, phone } = (req.body ?? {}) as { accountId?: string; phone?: string };
      const out = await requestWhatsAppPairingCode(phone || '', accountId);
      res.json({ status: 'ok', pairingCode: out.pairingCode, session: out.status });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not generate pairing code.',
      });
    }
  });

  router.post('/session/disconnect', async (req, res) => {
    try {
      const { accountId, wipeAuth } = (req.body ?? {}) as { accountId?: string; wipeAuth?: boolean };
      const session = await disconnectWhatsAppSession({ accountId, wipeAuth: Boolean(wipeAuth) });
      res.json({ status: 'ok', session });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not disconnect WhatsApp session.',
      });
    }
  });

  router.post('/session/config', (req, res) => {
    const body = (req.body ?? {}) as {
      accountId?: string;
      rules?: Array<{ keyword: string; matchType: 'contains' | 'exact'; reply: string; enabled: boolean }>;
      knowledgeBase?: Array<{ title: string; content: string }>;
      businessName?: string;
      aiBrainPrompt?: string;
      guideLanguage?: string;
      autoReplyEnabled?: boolean;
      aiAutoReplyEnabled?: boolean;
      replyMode?: 'auto' | 'draft';
      smartFollowUpEnabled?: boolean;
      followUpDelayMin?: number;
      maxFollowUpNudges?: number;
      replyLanguage?: 'auto' | 'bn' | 'en' | 'hi';
    };
    const session = updateWaAutomationConfig(body);
    res.json({ status: 'ok', session });
  });

  router.post('/session/drafts/approve', async (req, res) => {
    try {
      const { accountId, draftId, text } = (req.body ?? {}) as {
        accountId?: string;
        draftId?: string;
        text?: string;
      };
      if (!draftId) {
        res.status(400).json({ error: 'draftId is required.' });
        return;
      }
      const session = await approveWaDraft(accountId, draftId, text);
      res.json({ status: 'ok', session });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not approve and send draft.',
      });
    }
  });

  router.post('/session/drafts/dismiss', (req, res) => {
    const { accountId, draftId } = (req.body ?? {}) as { accountId?: string; draftId?: string };
    if (!draftId) {
      res.status(400).json({ error: 'draftId is required.' });
      return;
    }
    const session = dismissWaDraft(accountId, draftId);
    res.json({ status: 'ok', session });
  });

  router.post('/session/send', async (req, res) => {
    try {
      const { accountId, phone, message } = (req.body ?? {}) as {
        accountId?: string;
        phone?: string;
        message?: string;
      };
      const out = await sendViaConnectedWhatsApp(phone || '', message || '', accountId);
      res.json({ status: 'ok', messageId: out.messageId, session: out.status });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not send via linked WhatsApp session.',
      });
    }
  });

  // 1. AI WhatsApp Campaign Message Writer
  router.post('/ai-write-message', async (req, res) => {
    try {
      const {
        goal,
        offer,
        audience,
        tone,
        business,
        guideLanguage,
      } = (req.body ?? {}) as {
        goal?: string;
        offer?: string;
        audience?: string;
        tone?: string;
        business?: Partial<BusinessProfile>;
        guideLanguage?: GuideLanguage;
      };

      const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
      const copyLang = getAdCopyLanguageInstruction(
        business?.adCopyLanguage ?? lang,
        business?.additionalAdLanguages
      );
      const companyName = business?.companyName || business?.facebookPageName || 'Our Business';

      const schema = {
        type: 'object',
        properties: {
          primaryMessage: { type: 'string' },
          followUp1: { type: 'string' },
          followUp2: { type: 'string' },
          ctaButtons: { type: 'array', items: { type: 'string' } },
          antiBanTip: { type: 'string' },
        },
        required: ['primaryMessage', 'followUp1', 'followUp2', 'ctaButtons', 'antiBanTip'],
      };

      const raw = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction: `You are a senior WhatsApp Business conversion copywriter.
Write high-converting, human-sounding WhatsApp messages (use {{name}} personalization placeholder, short scannable lines, WhatsApp bold *asterisks*, and natural emojis without spammy ALL CAPS).
Language for messages: ${copyLang}.
Output valid JSON matching the schema.`,
        input: `Business: ${companyName}
Product/Service: ${business?.productOrService || offer || 'Core Offer'}
Goal: ${goal || 'Generate bookings / inquiries'}
Offer: ${offer || business?.keyOffer || 'Special inquiry offer'}
Target Audience: ${audience || business?.targetAudience || 'Interested leads'}
Tone: ${tone || 'Friendly & trustworthy'}`,
        schema,
        timeoutMs: 35000,
      });

      const parsed = parseJsonObject(raw);
      if (!parsed || !parsed.primaryMessage) {
        res.status(502).json({ error: 'AI returned an incomplete WhatsApp message draft. Please retry.' });
        return;
      }
      res.json({ status: 'ok', result: parsed });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. AI Auto-Reply Simulator from Business Knowledge Base + Company Brain Prompt
  router.post('/ai-auto-reply', async (req, res) => {
    try {
      const { customerMessage, knowledgeBase, aiBrainPrompt, business, guideLanguage } = (req.body ?? {}) as {
        customerMessage?: string;
        knowledgeBase?: Array<{ title: string; content: string }>;
        aiBrainPrompt?: string;
        business?: Partial<BusinessProfile>;
        guideLanguage?: GuideLanguage;
      };
      if (!customerMessage?.trim()) {
        res.status(400).json({ error: 'Type a customer message to test the auto-reply.' });
        return;
      }
      const lang = normalizeGuideLanguage(guideLanguage || business?.guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);
      const kbText =
        Array.isArray(knowledgeBase) && knowledgeBase.length > 0
          ? knowledgeBase.map((k, i) => `${i + 1}. ${k.title}: ${k.content}`).join('\n')
          : 'No custom knowledge base items added yet — answer helpfully using the business profile.';

      const schema = {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          intent: { type: 'string' },
          suggestedNextAction: { type: 'string' },
        },
        required: ['reply', 'intent', 'suggestedNextAction'],
      };

      const systemBase = aiBrainPrompt?.trim()
        ? aiBrainPrompt.trim()
        : `You are a polite WhatsApp Business support & sales assistant for "${business?.companyName || 'Our Business'}".
Reply concisely (2-4 short WhatsApp-ready lines) strictly grounded in the Knowledge Base below. Never invent prices not present in the KB.`;

      const raw = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction: `${systemBase}\n\nDefault language preference if unclear: ${langLabel}. Mirror customer language (Bengali -> Bengali, English -> English, Hindi -> Hindi).`,
        input: `BUSINESS: ${business?.companyName || 'Our Business'}\n\nKNOWLEDGE BASE:\n${kbText}\n\nCUSTOMER MESSAGE: "${customerMessage.trim()}"`,
        schema,
        timeoutMs: 30000,
      });

      const parsed = parseJsonObject(raw);
      if (!parsed || !parsed.reply) {
        res.status(502).json({ error: 'Could not generate auto-reply right now.' });
        return;
      }
      res.json({ status: 'ok', result: parsed });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. AI Customer Agreement Generator tailored to company & product/service
  router.post('/ai-generate-agreement', async (req, res) => {
    try {
      const {
        companyName,
        productOrService,
        customerName,
        totalValue,
        durationTerm,
        paymentSchedule,
        governingLaw,
        extraTerms,
        guideLanguage,
      } = (req.body ?? {}) as {
        companyName?: string;
        productOrService?: string;
        customerName?: string;
        totalValue?: string;
        durationTerm?: string;
        paymentSchedule?: string;
        governingLaw?: string;
        extraTerms?: string;
        guideLanguage?: GuideLanguage;
      };

      if (!companyName?.trim() && !productOrService?.trim()) {
        res.status(400).json({ error: 'Enter your Company Name and Product/Service to generate an agreement.' });
        return;
      }
      const lang = normalizeGuideLanguage(guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);

      const schema = {
        type: 'object',
        properties: {
          title: { type: 'string' },
          summary: { type: 'string' },
          clauses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                body: { type: 'string' },
              },
              required: ['heading', 'body'],
            },
          },
        },
        required: ['title', 'summary', 'clauses'],
      };

      const raw = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction: `You are a senior commercial contract drafter.
Generate a clean, professional, ready-to-customize **Customer Service / Sales Agreement** tailored specifically to the company and product/service provided.
Include 8–10 crisp clauses covering:
1. Parties & Scope of Work / Deliverables
2. Pricing, Taxes & Payment Terms
3. Delivery / Project Timeline
4. Client Responsibilities
5. Revisions / Warranty / Support
6. Confidentiality & Intellectual Property
7. Cancellation & Refund Policy
8. Limitation of Liability
9. Termination & Dispute Resolution / Governing Law
10. Acceptance & Digital/WhatsApp Consent
Write clearly in professional business English (with a short note on language preference: ${langLabel}). Note at the end that parties may review with a local legal advisor before high-value execution. Never use "[Insert Company]" placeholders—use the exact names given.`,
        input: `Company (Provider): ${companyName || 'Provider Company'}
Product / Service: ${productOrService || 'Commercial Services'}
Customer / Client: ${customerName || 'Client'}
Total Value: ${totalValue || 'As per Quotation / Invoice'}
Duration / Term: ${durationTerm || '30 days / Project completion'}
Payment Schedule: ${paymentSchedule || '50% advance, 50% on delivery'}
Governing Law / Jurisdiction: ${governingLaw || 'Laws of India'}
Extra Custom Requirements: ${extraTerms || 'None'}`,
        schema,
        timeoutMs: 40000,
      });

      const parsed = parseJsonObject(raw);
      if (!parsed || !Array.isArray(parsed.clauses) || parsed.clauses.length === 0) {
        res.status(502).json({ error: 'AI returned an incomplete agreement. Please try again.' });
        return;
      }
      res.json({ status: 'ok', result: parsed });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. AI Product / Service Catalog Generator
  router.post('/ai-generate-catalog', async (req, res) => {
    try {
      const { businessName, nicheOrOffer, currencySymbol, itemCount, guideLanguage } = (req.body ?? {}) as {
        businessName?: string;
        nicheOrOffer?: string;
        currencySymbol?: string;
        itemCount?: number;
        guideLanguage?: GuideLanguage;
      };
      if (!nicheOrOffer?.trim() && !businessName?.trim()) {
        res.status(400).json({ error: 'Enter your business niche or main products/services first.' });
        return;
      }
      const count = Math.min(8, Math.max(3, Number(itemCount) || 5));
      const lang = normalizeGuideLanguage(guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);

      const schema = {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                type: { type: 'string', enum: ['product', 'service'] },
                category: { type: 'string' },
                sku: { type: 'string' },
                price: { type: 'number' },
                unit: { type: 'string' },
                gstPercent: { type: 'number' },
                description: { type: 'string' },
                features: { type: 'array', items: { type: 'string' } },
              },
              required: ['name', 'type', 'category', 'sku', 'price', 'unit', 'gstPercent', 'description', 'features'],
            },
          },
        },
        required: ['items'],
      };

      const raw = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction: `You are a commercial catalog strategist. Generate exactly ${count} realistic, clearly priced products/services tailored to the business (ready to edit, quote, invoice, and share on WhatsApp). Use realistic ${currencySymbol || '₹'} pricing and standard GST percentages (0, 5, 12, or 18). Keep names concise and features punchy (3 bullet points each). Description tone: ${langLabel} (keep clear business readability).`,
        input: `Business: ${businessName || 'Our Business'}\nProducts / Services / Niche: ${nicheOrOffer || 'Business offerings'}`,
        schema,
        timeoutMs: 35000,
      });

      const parsed = parseJsonObject(raw);
      if (!parsed || !Array.isArray(parsed.items)) {
        res.status(502).json({ error: 'AI could not generate catalog items. Please retry.' });
        return;
      }
      res.json({ status: 'ok', items: parsed.items });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4b. AI Quotation Generator (builds complete quotation items, discount, notes & terms from user details)
  router.post('/ai-generate-quotation', async (req, res) => {
    try {
      const {
        companyName,
        customerName,
        customerCompany,
        brief,
        targetBudget,
        validityDays,
        gstMode,
        currencySymbol,
        catalogItems,
        extraNotes,
        guideLanguage,
      } = (req.body ?? {}) as {
        companyName?: string;
        customerName?: string;
        customerCompany?: string;
        brief?: string;
        targetBudget?: string;
        validityDays?: number;
        gstMode?: 'cgst_sgst' | 'igst' | 'none';
        currencySymbol?: string;
        catalogItems?: Array<{
          name: string;
          type?: string;
          price: number;
          unit: string;
          gstPercent: number;
          description?: string;
        }>;
        extraNotes?: string;
        guideLanguage?: GuideLanguage;
      };

      if (!brief?.trim()) {
        res.status(400).json({
          error: 'Please enter the quotation details (what the customer wants, quantities, scope, or requirements).',
        });
        return;
      }

      const lang = normalizeGuideLanguage(guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);
      const sym = currencySymbol || '₹';
      const safeValidity = Math.min(90, Math.max(1, Number(validityDays) || 15));
      const safeGstMode = gstMode || 'cgst_sgst';
      const catalogText =
        Array.isArray(catalogItems) && catalogItems.length > 0
          ? catalogItems
              .slice(0, 20)
              .map(
                (c, i) =>
                  `${i + 1}. ${c.name} (${c.type || 'item'}) — ${sym}${c.price}/${c.unit}, GST ${c.gstPercent}%${c.description ? ` | ${c.description}` : ''}`
              )
              .join('\n')
          : 'No saved catalog provided — estimate realistic market line items and pricing.';

      const schema = {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                description: { type: 'string' },
                qty: { type: 'number' },
                unit: { type: 'string' },
                unitPrice: { type: 'number' },
                gstPercent: { type: 'number' },
              },
              required: ['name', 'description', 'qty', 'unit', 'unitPrice', 'gstPercent'],
            },
          },
          discountAmount: { type: 'number' },
          validDays: { type: 'number' },
          notes: { type: 'string' },
          terms: { type: 'string' },
        },
        required: ['items', 'discountAmount', 'validDays', 'notes', 'terms'],
      };

      const raw = await deps.runStructuredJsonWithHeliumFallback({
        systemInstruction: `You are an expert commercial estimator and quotation specialist.
Build a complete, accurate, ready-to-send business **Quotation** from the user's brief.
Rules:
- Create 2–8 crisp, realistic line items matching every requirement in the user's brief.
- If a saved Catalog is provided and items match the request, use those EXACT item names, units, GST%, and prices first!
- If a Target Budget is specified, price the line items realistically so the total stays close to the target budget.
- If GST mode is "none", set gstPercent to 0 on all items; otherwise use standard 0, 5, 12, or 18%.
- Suggest a fair discountAmount (0 if not requested).
- Keep line item names clear in English/business format; notes & terms concise, polite, and practical (validity: ${safeValidity} days, 50% advance typical unless user states otherwise). Preferred tone: ${langLabel}.`,
        input: `PROVIDER COMPANY: ${companyName || 'Our Company'}
CUSTOMER: ${customerName || 'Valued Customer'}${customerCompany ? ` (${customerCompany})` : ''}
CURRENCY: ${sym}
GST MODE: ${safeGstMode}
TARGET BUDGET: ${targetBudget || 'Not specified — estimate fair market pricing'}
VALIDITY: ${safeValidity} days

CUSTOMER REQUIREMENT / BRIEF:
${brief.trim()}

EXTRA NOTES / CONDITIONS:
${extraNotes?.trim() || 'None'}

SAVED CATALOG REFERENCE:
${catalogText}`,
        schema,
        timeoutMs: 40000,
      });

      const parsed = parseJsonObject(raw);
      if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
        res.status(502).json({ error: 'AI returned an incomplete quotation. Please try again.' });
        return;
      }
      res.json({ status: 'ok', result: parsed });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Real Meta WhatsApp Cloud API Send Proxy (uses caller-provided or env credentials; never hardcoded!)
  router.post('/send-cloud-api', async (req, res) => {
    try {
      const { phone, message, phoneNumberId, accessToken } = (req.body ?? {}) as {
        phone?: string;
        message?: string;
        phoneNumberId?: string;
        accessToken?: string;
      };
      const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
      const cleanMsg = String(message || '').trim();
      const resolvedPhoneId = String(phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
      const resolvedToken = String(accessToken || process.env.WHATSAPP_ACCESS_TOKEN || '').trim();

      if (!cleanPhone || !cleanMsg) {
        res.status(400).json({ error: 'Valid recipient phone number and message text are required.' });
        return;
      }
      if (!resolvedPhoneId || !resolvedToken) {
        res.status(400).json({
          error: 'Meta Cloud API Phone Number ID and Access Token are required (or use WhatsApp Web wa.me mode).',
        });
        return;
      }

      const apiRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(resolvedPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resolvedToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanPhone,
          type: 'text',
          text: { preview_url: true, body: cleanMsg },
        }),
      });
      const data = (await apiRes.json()) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };
      if (!apiRes.ok) {
        res.status(apiRes.status).json({
          error: data?.error?.message || `WhatsApp Cloud API rejected the request (HTTP ${apiRes.status}).`,
        });
        return;
      }
      res.json({ status: 'ok', messageId: data?.messages?.[0]?.id || null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send via WhatsApp Cloud API.';
      res.status(500).json({ error: msg });
    }
  });

  return router;
}
