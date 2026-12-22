import express from 'express';
import { Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, GoogleGenAI } from '@google/genai';
import { getLanguagePromptInstruction } from '../src/data/languages.ts';
import type { BusinessProfile } from '../src/types/campaign.ts';
import type { AdsReportSummary } from '../src/types/metaSuite.ts';

interface MetaSuiteRouterDeps {
  createAiClient: () => GoogleGenAI;
  generateWithRetry: (
    ai: GoogleGenAI,
    params: Omit<GenerateContentParameters, 'model'>,
    options?: { preferFast?: boolean; timeoutMs?: number }
  ) => Promise<GenerateContentResponse>;
  formatGeminiError: (err: unknown) => { status: number; message: string };
}

export function createMetaSuiteRouter(deps: MetaSuiteRouterDeps): express.Router {
  const router = express.Router();

  /**
   * POST /api/meta-suite/analyze-report
   * Analyzes real submitted Meta Ads Reporting metrics (CPC, CPL, CTR, CPM, Frequency, Results)
   * and returns plain-language scaling/pausing/creative guidance in the user's guide language.
   */
  router.post('/analyze-report', async (req, res) => {
    try {
      const { summary, business, guideLanguage } = req.body as {
        summary?: AdsReportSummary;
        business?: Partial<BusinessProfile> | null;
        guideLanguage?: string;
      };

      if (!summary || !Array.isArray(summary.evaluatedRows) || summary.evaluatedRows.length === 0) {
        res.status(400).json({
          error: 'Please upload a Meta Ads Reporting CSV or add at least one ad row before running AI analysis.',
        });
        return;
      }

      const ai = deps.createAiClient();
      const langDesc = getLanguagePromptInstruction(guideLanguage);

      const schema = {
        type: Type.OBJECT,
        properties: {
          executiveVerdict: {
            type: Type.STRING,
            description: '2-3 sentence clear overview telling the user what is working and what is wasting budget.',
          },
          cpcHealth: {
            type: Type.STRING,
            description: 'Plain-language assessment of their CPC & Link CTR (whether ad creatives/hooks are attracting clicks cheaply).',
          },
          cplHealth: {
            type: Type.STRING,
            description: 'Plain-language assessment of their CPL / Cost per result (whether leads are affordable or leaking).',
          },
          winnersToScale: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1 to 3 concrete bullets naming exact winning ads and how to safely scale them (+15-20% every 48-72h).',
          },
          losersToPauseOrFix: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '1 to 4 concrete bullets naming exact underperforming ads and whether to Pause, Refresh Creative, or Fix Form/Offer.',
          },
          next48HourSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3 to 4 exact click-by-click steps inside real Meta Ads Manager for the next 48 hours.',
          },
        },
        required: [
          'executiveVerdict',
          'cpcHealth',
          'cplHealth',
          'winnersToScale',
          'losersToPauseOrFix',
          'next48HourSteps',
        ],
      };

      const compactRows = summary.evaluatedRows.slice(0, 20).map((r) => ({
        campaign: r.campaignName,
        adSet: r.adSetName,
        ad: r.adName,
        spend: r.amountSpent,
        impressions: r.impressions,
        linkClicks: r.linkClicks,
        ctrPct: r.ctr,
        cpc: r.cpc,
        cpm: r.cpm,
        results: r.results,
        cpl: r.cpl,
        frequency: r.computedFrequency,
        verdict: r.verdict,
      }));

      const prompt = `Analyze this real Meta Ads Reporting export for a beginner advertiser.
Business: ${business?.companyName || 'Not specified'} (${business?.productOrService || 'Not specified'}) in ${business?.targetLocation || 'Local market'}.
Currency: ${summary.currency}. Target CPL (if set): ${summary.targetCpl ?? 'Not set'}.

Account Totals:
- Total Spend: ${summary.currency} ${summary.totalSpend}
- Total Results: ${summary.totalResults}
- Average CPC: ${summary.avgCpc ?? 'N/A'}
- Average CPL: ${summary.avgCpl ?? 'N/A'}
- Average Link CTR: ${summary.avgCtr ?? 'N/A'}%
- Average CPM: ${summary.avgCpm ?? 'N/A'}
- Average Frequency: ${summary.avgFrequency ?? 'N/A'}
- Best Ad: ${summary.bestAdName ?? 'N/A'} (CPL: ${summary.bestAdCpl ?? 'N/A'})
- Worst Ad: ${summary.worstAdName ?? 'N/A'} (Spend: ${summary.worstAdSpend ?? 'N/A'})

Per-Ad Rows:
${JSON.stringify(compactRows)}

RULES:
1. Cite ONLY the exact numbers and ad names provided above. Never invent numbers.
2. Write all explanations in ${langDesc}, keeping Meta Ads Manager UI button names (Ads Manager, Ads tab, Toggle OFF, Ad Set, Budget, Ads Reporting) in English so the user can find them easily.
3. Give crystal-clear guidance on which ad is working, which is NOT working, how CPC and CPL look, and exact click-by-click actions inside Meta Ads Manager.`;

      const response = await deps.generateWithRetry(
        ai,
        {
          contents: prompt,
          config: {
            systemInstruction:
              'You are a senior Meta Ads Media Buyer auditing a real Ads Reporting export for a beginner business owner. Be specific, evidence-driven, practical, and easy to follow.',
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        },
        { timeoutMs: 25000 }
      );

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as {
        executiveVerdict?: string;
        cpcHealth?: string;
        cplHealth?: string;
        winnersToScale?: string[];
        losersToPauseOrFix?: string[];
        next48HourSteps?: string[];
      };

      res.json({
        review: {
          executiveVerdict: parsed.executiveVerdict || '',
          cpcHealth: parsed.cpcHealth || '',
          cplHealth: parsed.cplHealth || '',
          winnersToScale: Array.isArray(parsed.winnersToScale) ? parsed.winnersToScale : [],
          losersToPauseOrFix: Array.isArray(parsed.losersToPauseOrFix) ? parsed.losersToPauseOrFix : [],
          next48HourSteps: Array.isArray(parsed.next48HourSteps) ? parsed.next48HourSteps : [],
        },
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  return router;
}
