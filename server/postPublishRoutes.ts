import express from 'express';
import { Type } from '@google/genai';
import type { GenerateContentParameters, GenerateContentResponse, GoogleGenAI } from '@google/genai';
import {
  getAdCopyLanguageInstruction,
  getLanguagePromptInstruction,
} from '../src/data/languages.ts';
import type { BusinessProfile, CampaignPlan } from '../src/types/campaign.ts';
import type {
  DailyAiAnalysis,
  DailyCampaignMetricEntry,
  DailyCheckInRecord,
  PostPublishAction,
  PostPublishOverallStatus,
  SimulationGuideStep,
} from '../src/types/postPublish.ts';
import { normalizeCampaignPlan } from '../src/utils/normalizePlan.ts';

interface PostPublishRouterDeps {
  createAiClient: () => GoogleGenAI;
  generateWithRetry: (
    ai: GoogleGenAI,
    params: Omit<GenerateContentParameters, 'model'>,
    options?: { preferFast?: boolean; timeoutMs?: number }
  ) => Promise<GenerateContentResponse>;
  formatGeminiError: (err: unknown) => { status: number; message: string };
  campaignPlanSchema: Record<string, unknown>;
  normalizeObjective: (val: string) => CampaignPlan['objectiveStep']['recommendedObjective'];
  normalizeGender: (val: string) => 'All' | 'Men' | 'Women';
  normalizeAdFormat: (val: string) => 'Single image or video' | 'Carousel' | 'Collection';
}

const VALID_ACTIONS: PostPublishAction[] = [
  'WAIT',
  'KEEP',
  'SCALE',
  'OPTIMIZE',
  'PAUSE',
  'DUPLICATE_RELAUNCH',
];

const VALID_STATUSES: PostPublishOverallStatus[] = [
  'WAIT_LEARNING',
  'OPTIMIZE_NOW',
  'SCALE_WINNER',
  'PAUSE_AND_FIX',
  'READY_TO_RELAUNCH',
];

const VALID_SIM_TABS: SimulationGuideStep['metaTab'][] = [
  'Campaigns',
  'Ad sets',
  'Ads',
  'Audiences',
  'Ads Reporting',
  'Billing',
];

const VALID_SIM_ACTIONS: SimulationGuideStep['actionType'][] = [
  'CHECK',
  'WAIT',
  'EDIT_BUDGET',
  'PAUSE_TOGGLE',
  'EDIT_AUDIENCE',
  'EDIT_CREATIVE',
  'DUPLICATE',
  'CREATE_NEW',
  'PUBLISH',
];

export function createPostPublishRouter(deps: PostPublishRouterDeps): express.Router {
  const router = express.Router();

  /**
   * POST /api/post-publish/analyze-day
   * Analyzes Day 1 / Day 2 / Day 3 / Day 5 / Day 7+ pasted Meta AI / Ads Manager report
   * and returns per-campaign recommendations + interactive step-by-step Meta simulation guide.
   */
  router.post('/analyze-day', async (req, res) => {
    try {
      const {
        business,
        plan,
        dayNumber,
        dayStageTitle,
        campaignEntries,
        campaignNames,
        pastedNotes,
        previousCheckIns,
        guideLanguage,
      } = req.body as {
        business?: BusinessProfile;
        plan?: CampaignPlan;
        dayNumber?: number;
        dayStageTitle?: string;
        campaignEntries?: DailyCampaignMetricEntry[];
        campaignNames?: string[];
        pastedNotes?: string;
        previousCheckIns?: DailyCheckInRecord[];
        guideLanguage?: string;
      };

      const hasEntries = Array.isArray(campaignEntries) && campaignEntries.length > 0;
      const hasNotes = Boolean(pastedNotes && pastedNotes.trim().length > 0);
      if (!business || !plan || (!hasEntries && !hasNotes)) {
        res.status(400).json({
          error: 'Please paste the report you copied from Meta AI or Meta Ads Manager first.',
        });
        return;
      }

      const ai = deps.createAiClient();
      const langDesc = getLanguagePromptInstruction(guideLanguage || business.guideLanguage);
      const day = Math.max(1, Number(dayNumber) || 1);

      const schema = {
        type: Type.OBJECT,
        properties: {
          overallStatus: {
            type: Type.STRING,
            enum: VALID_STATUSES,
          },
          overallVerdict: {
            type: Type.STRING,
            description: 'Clear 2-3 sentence verdict summarizing today’s performance and what matters most right now.',
          },
          shouldWait: {
            type: Type.BOOLEAN,
            description: 'True if the user should mainly wait for more learning data before making big changes.',
          },
          waitReason: {
            type: Type.STRING,
            description: 'Plain-language explanation of how long to wait (or why immediate action is required now).',
          },
          campaignActions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                campaignName: { type: Type.STRING },
                action: { type: Type.STRING, enum: VALID_ACTIONS },
                headline: { type: Type.STRING },
                whatToDo: { type: Type.ARRAY, items: { type: Type.STRING } },
                why: { type: Type.STRING },
              },
              required: ['campaignName', 'action', 'headline', 'whatToDo', 'why'],
            },
          },
          simulationSteps: {
            type: Type.ARRAY,
            description: '3 to 7 exact click-by-click steps on real adsmanager.facebook.com walking the user through implementing today’s recommendations in an interactive Meta Ads Manager simulation guide.',
            items: {
              type: Type.OBJECT,
              properties: {
                stepNumber: { type: Type.INTEGER },
                metaTab: { type: Type.STRING, enum: VALID_SIM_TABS },
                targetName: { type: Type.STRING, description: 'Exact campaign, ad set, or ad name from the pasted report/setup.' },
                actionType: { type: Type.STRING, enum: VALID_SIM_ACTIONS },
                title: { type: Type.STRING },
                instruction: { type: Type.STRING },
                exactValueToApply: { type: Type.STRING, description: 'Optional exact new budget, toggle state, or text to apply in Meta Ads Manager.' },
                tip: { type: Type.STRING },
              },
              required: ['stepNumber', 'metaTab', 'targetName', 'actionType', 'title', 'instruction'],
            },
          },
          whatToPrepareForTomorrow: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2 to 4 exact metrics or observations to pull on the next day check-in.',
          },
          needsNewSetup: {
            type: Type.BOOLEAN,
            description: 'True if performance, fatigue, Day 3/7+ insights, or failed creative justify creating a fresh upgraded campaign setup.',
          },
          relaunchReason: {
            type: Type.STRING,
            description: 'Why a brand-new setup is (or is not) recommended right now.',
          },
          nextSetupBrief: {
            type: Type.STRING,
            description: 'Concrete direction for the upgraded campaign setup (what to change in hook, audience, budget, or offer).',
          },
        },
        required: [
          'overallStatus',
          'overallVerdict',
          'shouldWait',
          'waitReason',
          'campaignActions',
          'simulationSteps',
          'whatToPrepareForTomorrow',
          'needsNewSetup',
          'relaunchReason',
          'nextSetupBrief',
        ],
      };

      const compactHistory = Array.isArray(previousCheckIns)
        ? [...previousCheckIns]
            .filter((c) => c.dayNumber !== day && ((c.pastedNotes || '').trim().length > 0 || c.analysis))
            .sort((a, b) => a.dayNumber - b.dayNumber)
            .map((c) => ({
              dayNumber: c.dayNumber,
              submittedAt: c.submittedAt,
              reportData: (c.pastedNotes || '').slice(0, 2500),
              previousVerdict: c.analysis?.overallVerdict || '',
              previousActions: c.analysis?.campaignActions?.map((a) => `${a.campaignName}: ${a.action} (${a.headline})`) || [],
            }))
        : [];

      const expectedNames = Array.isArray(campaignNames) && campaignNames.length > 0
        ? campaignNames
        : [plan.campaignStep.campaignName];

      const prompt = `You are a senior Meta Ads Media Buyer reviewing a pasted Day ${day} (${dayStageTitle || `Day ${day}`}) report from Meta AI / Meta Ads Manager.

Business Profile:
- Company: ${business.companyName}
- Product/Service: ${business.productOrService}
- Key Offer: ${business.keyOffer || 'Not specified'}
- Goal: ${business.goal}
- Target Location: ${business.targetLocation}
- Daily Budget: ${business.currency} ${business.dailyBudget}

Expected Campaigns in Setup:
${expectedNames.map((n, i) => `${i + 1}. ${n}`).join('\n')}

Active Setup Context:
- Objective: ${plan.objectiveStep.recommendedObjective}
- Conversion Location: ${plan.adSetStep.conversionLocation}
- Performance Goal: ${plan.adSetStep.performanceGoal}
- Age/Gender: ${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax} (${plan.adSetStep.gender})
- Interests: ${(plan.adSetStep.detailedTargetingInterests || []).join(', ')}

ALL Previously Saved Days History (Chronological — Day 1, Day 2, Day 3, Day 4... compare trends across ALL days!):
${compactHistory.length > 0 ? JSON.stringify(compactHistory) : 'None yet — this is the first saved check-in.'}

Pasted Meta AI / Meta Ads Manager Report (PRIMARY DATA SOURCE):
${pastedNotes?.trim() || 'None'}

Optional Structured Rows:
${hasEntries ? JSON.stringify(campaignEntries) : 'None'}

RULES:
1. Write ALL user-facing explanations, headlines, instructions, tips, and reasons strictly in: ${langDesc}. Keep official Meta UI names (Campaigns, Ad sets, Ads, Budget, Toggle OFF, Duplicate, Publish, CPM, CPC, CTR, CPL, ROAS, Frequency, Learning Phase) recognizable in English.
2. Parse EVERY campaign and ad mentioned in the pasted report accurately. NEVER invent numbers that were not in the pasted report — if a metric is missing, say so plainly.
3. Provide one entry in "campaignActions" for each campaign in the report (or setup if the report is summarized).
4. Provide 3 to 6 crystal-clear sequential steps in "simulationSteps" so the user can visually follow them inside an interactive Meta Ads Manager simulation guide right now!
   - Even if the verdict is WAIT_LEARNING, include helpful verification steps (e.g. CHECK delivery status, CHECK billing/learning phase, WAIT before editing budget, PREPARE tomorrow's report).
   - If the verdict requires changes (PAUSE_TOGGLE, EDIT_BUDGET, DUPLICATE, EDIT_CREATIVE, EDIT_AUDIENCE, PUBLISH), list the EXACT tab, exact campaign/ad name, exact change value (like "+15% budget" or "Toggle OFF"), and finish with a PUBLISH or CHECK step.
5. Be realistic about Day ${day}:
   - Day 1: Usually WAIT_LEARNING unless Rejected/No delivery or zero impressions after meaningful spend.
   - Day 2: Spot early hook/CTR/CPC/spam warnings.
   - Day 3+: Give decisive KEEP / SCALE / OPTIMIZE / PAUSE / DUPLICATE_RELAUNCH actions.
   - Day 5–7+: Evaluate fatigue, frequency > 2.8, real lead/order quality, and recommend whether to generate a brand-new v2 setup.`;

      const response = await deps.generateWithRetry(
        ai,
        {
          contents: prompt,
          config: {
            systemInstruction:
              'You are an honest, practical Meta Ads Media Buyer reading a raw pasted Meta AI / Ads Manager report and turning it into exact click-by-click guided actions inside Meta Ads Manager. Return strictly valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        },
        { timeoutMs: 32000 }
      );

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw) as Partial<DailyAiAnalysis>;

      const analysis: DailyAiAnalysis = {
        overallStatus: VALID_STATUSES.includes(parsed.overallStatus as PostPublishOverallStatus)
          ? (parsed.overallStatus as PostPublishOverallStatus)
          : day <= 1
            ? 'WAIT_LEARNING'
            : 'OPTIMIZE_NOW',
        overallVerdict: parsed.overallVerdict || '',
        shouldWait: Boolean(parsed.shouldWait),
        waitReason: parsed.waitReason || '',
        campaignActions: Array.isArray(parsed.campaignActions)
          ? parsed.campaignActions.map((ca) => ({
              campaignName: ca?.campaignName || plan.campaignStep.campaignName,
              action: VALID_ACTIONS.includes(ca?.action as PostPublishAction)
                ? (ca.action as PostPublishAction)
                : 'KEEP',
              headline: ca?.headline || '',
              whatToDo: Array.isArray(ca?.whatToDo) ? ca.whatToDo.filter(Boolean) : [],
              why: ca?.why || '',
            }))
          : [],
        simulationSteps: Array.isArray(parsed.simulationSteps)
          ? parsed.simulationSteps.map((st, idx) => ({
              stepNumber: typeof st?.stepNumber === 'number' ? st.stepNumber : idx + 1,
              metaTab: VALID_SIM_TABS.includes(st?.metaTab as SimulationGuideStep['metaTab'])
                ? (st.metaTab as SimulationGuideStep['metaTab'])
                : 'Campaigns',
              targetName: st?.targetName || plan.campaignStep.campaignName,
              actionType: VALID_SIM_ACTIONS.includes(st?.actionType as SimulationGuideStep['actionType'])
                ? (st.actionType as SimulationGuideStep['actionType'])
                : 'CHECK',
              title: st?.title || `Step ${idx + 1}`,
              instruction: st?.instruction || '',
              exactValueToApply: st?.exactValueToApply || undefined,
              tip: st?.tip || undefined,
            }))
          : [],
        whatToPrepareForTomorrow: Array.isArray(parsed.whatToPrepareForTomorrow)
          ? parsed.whatToPrepareForTomorrow.filter(Boolean)
          : [],
        needsNewSetup: Boolean(parsed.needsNewSetup),
        relaunchReason: parsed.relaunchReason || '',
        nextSetupBrief: parsed.nextSetupBrief || '',
        analyzedAt: new Date().toISOString(),
      };

      res.json({ analysis });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  /**
   * POST /api/post-publish/generate-optimized-setup
   * Builds a brand-new, complete, copy-paste-ready CampaignPlan based on
   * real tracked daily performance, AI suggestions, and user direction.
   */
  router.post('/generate-optimized-setup', async (req, res) => {
    try {
      const { business, currentPlan, checkIns, latestAnalysis, userExtraNotes, guideLanguage } =
        req.body as {
          business?: BusinessProfile;
          currentPlan?: CampaignPlan;
          checkIns?: DailyCheckInRecord[];
          latestAnalysis?: DailyAiAnalysis;
          userExtraNotes?: string;
          guideLanguage?: string;
        };

      if (!business || !currentPlan) {
        res.status(400).json({ error: 'Business profile and active campaign plan are required.' });
        return;
      }

      const ai = deps.createAiClient();
      const langDesc = getLanguagePromptInstruction(guideLanguage || business.guideLanguage);
      const adCopyLangDesc = getAdCopyLanguageInstruction(
        business.adCopyLanguage,
        business.additionalAdLanguages
      );

      const wrapperSchema = {
        type: Type.OBJECT,
        properties: {
          changeSummary: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '4 to 6 concise bullets explaining exactly what changed vs the previous campaign setup and why.',
          },
          plan: deps.campaignPlanSchema,
        },
        required: ['changeSummary', 'plan'],
      };

      const historyDigest = Array.isArray(checkIns)
        ? [...checkIns]
            .sort((a, b) => a.dayNumber - b.dayNumber)
            .map((c) => ({
              dayNumber: c.dayNumber,
              submittedAt: c.submittedAt,
              campaignEntries: c.campaignEntries,
              pastedNotes: (c.pastedNotes || '').slice(0, 2500),
              analysisVerdict: c.analysis?.overallVerdict || '',
              campaignActions: c.analysis?.campaignActions || [],
            }))
        : [];

      const prompt = `Create a BRAND-NEW, upgraded Meta Ads Manager CampaignPlan (v2 Optimized Setup) strictly informed by the real tracked daily results and AI optimization suggestions below.

Business Profile:
- Company: ${business.companyName}
- Facebook Page: ${business.facebookPageName || business.companyName}
- Product/Service: ${business.productOrService}
- Key Offer: ${business.keyOffer || 'Not specified'}
- Target Audience: ${business.targetAudience || 'Relevant buyers'}
- Target Location: ${business.targetLocation}
- Goal: ${business.goal}
- Daily Budget: ${business.currency} ${business.dailyBudget}

Previous Campaign Setup:
- Objective: ${currentPlan.objectiveStep.recommendedObjective}
- Campaign Name: ${currentPlan.campaignStep.campaignName}
- Budget Strategy: ${currentPlan.campaignStep.budgetStrategy} | ${currentPlan.campaignStep.recommendedDailyBudget}
- Ad Set: ${currentPlan.adSetStep.adSetName} | Age ${currentPlan.adSetStep.ageMin}-${currentPlan.adSetStep.ageMax} | ${currentPlan.adSetStep.gender}
- Interests: ${(currentPlan.adSetStep.detailedTargetingInterests || []).join(', ')}
- Previous Ad Headline: ${currentPlan.adStep.headlineVariations?.[0]?.text || ''}
- Previous Primary Text: ${(currentPlan.adStep.primaryTextVariations?.[0]?.text || '').slice(0, 350)}

Tracked Daily History:
${JSON.stringify(historyDigest)}

Latest AI Analysis & Next Setup Brief:
${JSON.stringify(latestAnalysis || {})}

Extra User Request / Adjustments:
${userExtraNotes?.trim() || 'Optimize based on the tracked results and recommendations above.'}

CRITICAL RULES:
1. Make this a genuinely upgraded, fresh v2 setup — append "V2_Opt" or similar to campaignName/adSetName/adName so it never collides with the old campaign.
2. Address EVERY weakness discovered in the daily check-ins (e.g., rewrite weak hooks with stronger 3-sec scroll-stoppers, add price/intent qualification if low-quality leads came in, tighten or broaden audience/budget split based on CPC/CPL/Frequency, double down on winning angle).
3. Write ALL guidance, explanations, checklists, and changeSummary strictly in: ${langDesc}.
4. Write ALL customer-facing ad copy (primaryTextVariations, headlineVariations, descriptionVariations, creativeBlueprint text, destinationSetup greeting/questions) in: ${adCopyLangDesc}.
5. Keep technical Meta Ads Manager field values (buyingType, recommendedObjective, conversionLocation, performanceGoal, detailedTargetingInterests, callToAction, adFormat, locations, campaignName, adSetName, adName) in exact English Meta format.`;

      const response = await deps.generateWithRetry(
        ai,
        {
          contents: prompt,
          config: {
            systemInstruction:
              'You are a world-class Meta Ads performance marketer building a data-driven v2 relaunch campaign setup from real daily results. Return strictly valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: wrapperSchema,
          },
        },
        { timeoutMs: 45000 }
      );

      const raw = (response.text ?? '').trim();
      if (!raw) {
        res.status(502).json({ error: 'AI returned an empty optimized setup. Please try again.' });
        return;
      }

      const parsed = JSON.parse(raw) as {
        changeSummary?: string[];
        plan?: Record<string, unknown>;
      };

      const safePlan = normalizeCampaignPlan(parsed.plan || {}, business);
      safePlan.objectiveStep.recommendedObjective = deps.normalizeObjective(
        safePlan.objectiveStep.recommendedObjective
      );
      safePlan.objectiveStep.buyingType =
        safePlan.objectiveStep.buyingType === 'Reservation' ? 'Reservation' : 'Auction';
      safePlan.adSetStep.gender = deps.normalizeGender(safePlan.adSetStep.gender);
      safePlan.adStep.adFormat = deps.normalizeAdFormat(safePlan.adStep.adFormat);

      res.json({
        plan: safePlan,
        changeSummary: Array.isArray(parsed.changeSummary)
          ? parsed.changeSummary.filter(Boolean)
          : [],
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  return router;
}
