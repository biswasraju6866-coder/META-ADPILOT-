import type {
  BusinessProfile,
  CampaignPlan,
  CopyVariation,
  MetaObjectiveId,
  SavedCampaignRecord,
  StepGuidance,
} from '../types/campaign.ts';
import {
  DEFAULT_STRATEGY_SELECTION,
  type AdAspectRatioId,
  type BudgetStrategyId,
  type ContentStrategyId,
  type RetargetingLayerId,
  type StrategySelection,
} from '../data/marketingStrategies.ts';

const VALID_OBJECTIVES: MetaObjectiveId[] = [
  'Awareness',
  'Traffic',
  'Engagement',
  'Leads',
  'App promotion',
  'Sales',
];

const VALID_CONTENT_IDS: ContentStrategyId[] = [
  'andromeda_3_concepts',
  'price_anchor_qualifier',
  'ugc_problem_solution',
  'founder_trust_offer',
];

const VALID_BUDGET_IDS: BudgetStrategyId[] = [
  'abo_test_cbo_scale',
  'advantage_cbo_consolidated',
  'local_daily_pacing',
];

const VALID_RATIO_IDS: AdAspectRatioId[] = [
  '9:16_reels',
  '4:5_feed',
  '1:1_carousel',
  '1:1_static_offer',
];

const VALID_RETARGETING_IDS: RetargetingLayerId[] = [
  'warm_engagers_7_14d',
  'video_viewers_50pct',
  'inbox_dropoff_recovery',
  'broad_exclude_buyers',
];

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? fallback : String(value);
}

function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : item == null ? '' : String(item).trim()))
    .filter(Boolean);
}

function asCopyVariations(value: unknown, fallbackLabel: string, fallbackText: string): CopyVariation[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [{ label: fallbackLabel, text: fallbackText }];
  }
  const normalized = value
    .map((item, idx) => {
      if (typeof item === 'string') {
        return { label: `Option ${idx + 1}`, text: item };
      }
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        return {
          label: asString(obj.label, `Option ${idx + 1}`),
          text: asString(obj.text, ''),
        };
      }
      return null;
    })
    .filter((v): v is CopyVariation => Boolean(v && v.text.trim()));

  return normalized.length > 0 ? normalized : [{ label: fallbackLabel, text: fallbackText }];
}

function asGuidance(value: unknown, fallbackHeadline: string): StepGuidance {
  const obj = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    headline: asString(obj.headline, fallbackHeadline),
    whatToDo: asStringArray(obj.whatToDo, ['Follow the highlighted fields on this screen and copy them into Meta Ads Manager.']),
    whereInMeta: asString(obj.whereInMeta, 'Meta Ads Manager'),
    beginnerMistakeToAvoid: asString(
      obj.beginnerMistakeToAvoid,
      'Double-check your budget, location, and offer before clicking Publish.'
    ),
  };
}

export function normalizeStrategySelection(raw: unknown): StrategySelection {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const contentStrategy = VALID_CONTENT_IDS.includes(obj.contentStrategy as ContentStrategyId)
    ? (obj.contentStrategy as ContentStrategyId)
    : DEFAULT_STRATEGY_SELECTION.contentStrategy;

  const budgetStrategy = VALID_BUDGET_IDS.includes(obj.budgetStrategy as BudgetStrategyId)
    ? (obj.budgetStrategy as BudgetStrategyId)
    : DEFAULT_STRATEGY_SELECTION.budgetStrategy;

  const aspectRatios = Array.isArray(obj.aspectRatios)
    ? (obj.aspectRatios.filter((id) => VALID_RATIO_IDS.includes(id as AdAspectRatioId)) as AdAspectRatioId[])
    : [];

  const retargetingLayers = Array.isArray(obj.retargetingLayers)
    ? (obj.retargetingLayers.filter((id) =>
        VALID_RETARGETING_IDS.includes(id as RetargetingLayerId)
      ) as RetargetingLayerId[])
    : [];

  const rationaleRaw =
    obj.aiRationale && typeof obj.aiRationale === 'object'
      ? (obj.aiRationale as Record<string, unknown>)
      : null;

  return {
    mode: obj.mode === 'manual' ? 'manual' : 'ai_auto',
    contentStrategy,
    budgetStrategy,
    aspectRatios: aspectRatios.length > 0 ? aspectRatios : [...DEFAULT_STRATEGY_SELECTION.aspectRatios],
    retargetingLayers:
      retargetingLayers.length > 0
        ? retargetingLayers
        : [...DEFAULT_STRATEGY_SELECTION.retargetingLayers],
    ...(rationaleRaw
      ? {
          aiRationale: {
            whyBestForThisBusiness: asString(rationaleRaw.whyBestForThisBusiness),
            contentReason: asString(rationaleRaw.contentReason),
            budgetReason: asString(rationaleRaw.budgetReason),
            formatReason: asString(rationaleRaw.formatReason),
            retargetingReason: asString(rationaleRaw.retargetingReason),
            recommendedMaxRunDays: asString(
              rationaleRaw.recommendedMaxRunDays,
              'Test 5–7 days · Max 14–21 days'
            ),
            generatedForProduct: asString(rationaleRaw.generatedForProduct),
          },
        }
      : {}),
  };
}

export function normalizeBusinessProfile(raw: unknown, fallback: BusinessProfile): BusinessProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    ...fallback,
    companyName: asString(obj.companyName, fallback.companyName),
    facebookPageName: asString(obj.facebookPageName, asString(obj.companyName, fallback.facebookPageName)),
    productOrService: asString(obj.productOrService, fallback.productOrService),
    keyOffer: asString(obj.keyOffer, fallback.keyOffer),
    targetAudience: asString(obj.targetAudience, fallback.targetAudience),
    targetLocation: asString(obj.targetLocation, fallback.targetLocation),
    websiteOrPhone: asString(obj.websiteOrPhone, fallback.websiteOrPhone),
    dailyBudget: Number(obj.dailyBudget) > 0 ? Number(obj.dailyBudget) : fallback.dailyBudget || 500,
    currency: (asString(obj.currency, fallback.currency) || 'INR') as BusinessProfile['currency'],
    goal: (asString(obj.goal, fallback.goal) || 'leads') as BusinessProfile['goal'],
    adCopyLanguage: (asString(obj.adCopyLanguage, fallback.adCopyLanguage) || 'en') as BusinessProfile['adCopyLanguage'],
    guideLanguage: (asString(obj.guideLanguage, fallback.guideLanguage) || 'en') as BusinessProfile['guideLanguage'],
    additionalAdLanguages: Array.isArray(obj.additionalAdLanguages)
      ? (obj.additionalAdLanguages as BusinessProfile['additionalAdLanguages'])
      : undefined,
    strategySelection: normalizeStrategySelection(obj.strategySelection ?? fallback.strategySelection),
  };
}

export function normalizeCampaignPlan(raw: unknown, business?: Partial<BusinessProfile>): CampaignPlan {
  const root = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const objStep =
    root.objectiveStep && typeof root.objectiveStep === 'object'
      ? (root.objectiveStep as Record<string, unknown>)
      : {};
  const campStep =
    root.campaignStep && typeof root.campaignStep === 'object'
      ? (root.campaignStep as Record<string, unknown>)
      : {};
  const adSetStep =
    root.adSetStep && typeof root.adSetStep === 'object'
      ? (root.adSetStep as Record<string, unknown>)
      : {};
  const adStep =
    root.adStep && typeof root.adStep === 'object' ? (root.adStep as Record<string, unknown>) : {};
  const pubStep =
    root.publishStep && typeof root.publishStep === 'object'
      ? (root.publishStep as Record<string, unknown>)
      : {};
  const destRaw =
    adStep.destinationSetup && typeof adStep.destinationSetup === 'object'
      ? (adStep.destinationSetup as Record<string, unknown>)
      : {};
  const creativeRaw =
    adStep.creativeBlueprint && typeof adStep.creativeBlueprint === 'object'
      ? (adStep.creativeBlueprint as Record<string, unknown>)
      : {};

  const company = asString(business?.companyName, 'AdPilot Campaign').trim() || 'AdPilot Campaign';
  const currency = asString(business?.currency, 'INR');
  const budget = Number(business?.dailyBudget) > 0 ? Number(business?.dailyBudget) : 500;
  const locationFallback = asString(business?.targetLocation, 'India');

  const recObjCandidate = asString(objStep.recommendedObjective, 'Leads') as MetaObjectiveId;
  const recommendedObjective: MetaObjectiveId = VALID_OBJECTIVES.includes(recObjCandidate)
    ? recObjCandidate
    : 'Leads';

  const genderRaw = asString(adSetStep.gender, 'All');
  const gender: 'All' | 'Men' | 'Women' =
    genderRaw === 'Men' || genderRaw === 'Women' ? genderRaw : 'All';

  const formatRaw = asString(adStep.adFormat, 'Single image or video');
  const adFormat: 'Single image or video' | 'Carousel' | 'Collection' =
    formatRaw === 'Carousel' || formatRaw === 'Collection' ? formatRaw : 'Single image or video';

  const ageMinNum = Number(adSetStep.ageMin);
  const ageMaxNum = Number(adSetStep.ageMax);

  const prepRaw =
    root.preparationGuide && typeof root.preparationGuide === 'object'
      ? (root.preparationGuide as Record<string, unknown>)
      : undefined;

  return {
    summary: asString(root.summary, `Meta Ads campaign plan prepared for ${company}.`),
    objectiveStep: {
      buyingType: objStep.buyingType === 'Reservation' ? 'Reservation' : 'Auction',
      recommendedObjective,
      whyThisObjective: asString(
        objStep.whyThisObjective,
        `Selected ${recommendedObjective} objective to match your campaign goal.`
      ),
      goodForList: asStringArray(objStep.goodForList, ['Direct inquiries', 'Local reach', 'Lead conversion']),
      guidance: asGuidance(objStep.guidance, 'Step 2: Choose Campaign Objective'),
    },
    campaignStep: {
      campaignName: asString(campStep.campaignName, `${company}_${recommendedObjective}_${currency}${budget}`),
      specialAdCategory: asString(campStep.specialAdCategory, 'None (Leave unchecked)'),
      advantagePlusBudgetOn: Boolean(campStep.advantagePlusBudgetOn),
      budgetStrategy: asString(campStep.budgetStrategy, 'Daily budget'),
      recommendedDailyBudget: asString(campStep.recommendedDailyBudget, `${currency} ${budget}/day`),
      bidStrategy: asString(campStep.bidStrategy, 'Highest volume'),
      guidance: asGuidance(campStep.guidance, 'Step 3: Configure Campaign Level'),
    },
    adSetStep: {
      adSetName: asString(adSetStep.adSetName, `${company}_AdSet_${locationFallback}`),
      conversionLocation: asString(adSetStep.conversionLocation, 'Messaging apps'),
      performanceGoal: asString(adSetStep.performanceGoal, 'Maximise number of conversations'),
      scheduleTip: asString(adSetStep.scheduleTip, 'Run continuously for 5–7 days before major edits.'),
      locations: asStringArray(adSetStep.locations, [locationFallback]),
      locationRadiusTip: asString(adSetStep.locationRadiusTip, 'Target your core service area.'),
      ageMin: Number.isFinite(ageMinNum) && ageMinNum >= 13 ? ageMinNum : 18,
      ageMax: Number.isFinite(ageMaxNum) && ageMaxNum >= 18 ? ageMaxNum : 55,
      gender,
      detailedTargetingInterests: asStringArray(adSetStep.detailedTargetingInterests, ['Local buyers']),
      languages: asString(adSetStep.languages, 'All languages'),
      placements: asString(adSetStep.placements, 'Advantage+ placements (recommended)'),
      estimatedAudienceNote: asString(
        adSetStep.estimatedAudienceNote,
        'Keep audience broad enough for stable delivery.'
      ),
      valueRuleSet:
        adSetStep.valueRuleSet && typeof adSetStep.valueRuleSet === 'object'
          ? (adSetStep.valueRuleSet as CampaignPlan['adSetStep']['valueRuleSet'])
          : undefined,
      guidance: asGuidance(adSetStep.guidance, 'Step 4: Set Audience & Budget'),
    },
    adStep: {
      adName: asString(adStep.adName, `${company}_Ad_01`),
      adFormat,
      primaryTextVariations: asCopyVariations(
        adStep.primaryTextVariations,
        'Primary Copy',
        `${company} — message us today to claim our latest offer.`
      ),
      headlineVariations: asCopyVariations(
        adStep.headlineVariations,
        'Headline',
        `${company} — Book / Inquire Now`
      ),
      descriptionVariations: asCopyVariations(
        adStep.descriptionVariations,
        'Description',
        'Limited slots available. Send a message.'
      ),
      callToAction: asString(adStep.callToAction, 'Send WhatsApp message'),
      destinationSetup: {
        destinationType: asString(destRaw.destinationType, 'WhatsApp'),
        setupInstructions: asString(
          destRaw.setupInstructions,
          'Select your connected WhatsApp Business number and customize the greeting message.'
        ),
        formOrGreetingTitle: asString(
          destRaw.formOrGreetingTitle,
          'Hi! Please let us know how we can help you.'
        ),
        questionsOrQuickReplies: asStringArray(destRaw.questionsOrQuickReplies, [
          'What services do you offer?',
          'How much do your services cost?',
          'Can I book an appointment?',
        ]),
        thankYouOrUrlNote: asString(destRaw.thankYouOrUrlNote, ''),
      },
      creativeBlueprint: {
        recommendedFormat: asString(creativeRaw.recommendedFormat, '4:5 Vertical Image / 9:16 Reel'),
        aspectRatios: asString(creativeRaw.aspectRatios, '4:5 Feed, 9:16 Reels/Stories'),
        visualConcept: asString(creativeRaw.visualConcept, 'Show the main offer clearly with bold readable text.'),
        bannerTopText: asString(creativeRaw.bannerTopText, company),
        bannerMainHeadline: asString(creativeRaw.bannerMainHeadline, asString(business?.keyOffer, 'Special Offer')),
        bannerSubtext: asString(creativeRaw.bannerSubtext, asString(business?.productOrService, '')),
        bannerCtaButton: asString(creativeRaw.bannerCtaButton, 'Message Now'),
        colorPalette: asStringArray(creativeRaw.colorPalette, ['#6366F1', '#10B981', '#0F172A']),
        videoScriptHook: asString(creativeRaw.videoScriptHook, ''),
        designChecklist: asStringArray(creativeRaw.designChecklist, [
          'Keep text minimal and readable on mobile.',
          'Show clear offer and brand name.',
        ]),
      },
      guidance: asGuidance(adStep.guidance, 'Step 5: Build Your Ad Creative & Copy'),
    },
    publishStep: {
      prePublishChecklist: asStringArray(pubStep.prePublishChecklist, [
        'Verify Special Ad Category setting.',
        'Confirm daily budget and currency.',
        'Test WhatsApp/Instant Form message template.',
        'Review audience location and age range.',
      ]),
      first72HoursTips: asStringArray(pubStep.first72HoursTips, [
        'Avoid making major edits during the first 72 hours.',
        'Monitor Cost Per Result and lead quality daily.',
      ]),
      guidance: asGuidance(pubStep.guidance, 'Step 6: Final Check & Publish'),
    },
    ...(prepRaw
      ? {
          preparationGuide: {
            campaignTypeLabel: asString(prepRaw.campaignTypeLabel) || undefined,
            campaignSetupSteps: asStringArray(prepRaw.campaignSetupSteps),
            customAudienceSteps: Array.isArray(prepRaw.customAudienceSteps)
              ? prepRaw.customAudienceSteps
                  .filter((a) => a && typeof a === 'object')
                  .map((a) => {
                    const aud = a as Record<string, unknown>;
                    const rawType = asString(aud.audienceType, 'Custom Audience');
                    const audienceType:
                      | 'Custom Audience'
                      | 'Lookalike Audience'
                      | 'Exclusion Audience' =
                      rawType === 'Lookalike Audience' || rawType === 'Exclusion Audience'
                        ? rawType
                        : 'Custom Audience';
                    return {
                      audienceName: asString(aud.audienceName, `${company}_Audience`),
                      audienceType,
                      source: asString(aud.source, 'Facebook Page'),
                      retentionOrPercent: asString(aud.retentionOrPercent, '30 days'),
                      steps: asStringArray(aud.steps),
                      whyNeeded: asString(aud.whyNeeded),
                    };
                  })
              : [],
            automatedRules: Array.isArray(prepRaw.automatedRules)
              ? (prepRaw.automatedRules as CampaignPlan['preparationGuide'] extends infer P
                  ? P extends { automatedRules?: infer R }
                    ? R
                    : never
                  : never)
              : undefined,
            advertisingSettingsChecklist: asStringArray(prepRaw.advertisingSettingsChecklist),
            billingPreLaunchChecks: asStringArray(prepRaw.billingPreLaunchChecks),
          },
        }
      : {}),
  };
}

export function normalizeSavedCampaignRecord(
  raw: unknown,
  fallbackProfile: BusinessProfile
): SavedCampaignRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const business = normalizeBusinessProfile(obj.business, fallbackProfile);
  const plan = normalizeCampaignPlan(obj.plan, business);
  return {
    id: asString(obj.id, `cmp_${Date.now()}`),
    createdAt: asString(obj.createdAt, new Date().toISOString()),
    updatedAt: asString(obj.updatedAt, new Date().toISOString()),
    business,
    plan,
    copiedFieldIds: asStringArray(obj.copiedFieldIds),
    checkedPublishItems: Array.isArray(obj.checkedPublishItems)
      ? obj.checkedPublishItems.filter((n): n is number => typeof n === 'number')
      : [],
    customCreativeImage: typeof obj.customCreativeImage === 'string' ? obj.customCreativeImage : undefined,
    publishedAt: typeof obj.publishedAt === 'string' ? obj.publishedAt : undefined,
    parentCampaignId: typeof obj.parentCampaignId === 'string' ? obj.parentCampaignId : undefined,
    postPublishTracker:
      obj.postPublishTracker &&
      typeof obj.postPublishTracker === 'object' &&
      typeof (obj.postPublishTracker as Record<string, unknown>).publishedAt === 'string'
        ? {
            publishedAt: String((obj.postPublishTracker as Record<string, unknown>).publishedAt),
            lastActiveDay:
              typeof (obj.postPublishTracker as Record<string, unknown>).lastActiveDay === 'number'
                ? Number((obj.postPublishTracker as Record<string, unknown>).lastActiveDay)
                : undefined,
            checkIns: Array.isArray((obj.postPublishTracker as Record<string, unknown>).checkIns)
              ? ((obj.postPublishTracker as Record<string, unknown>).checkIns as SavedCampaignRecord['postPublishTracker'] extends infer T
                  ? T extends { checkIns: infer C }
                    ? C
                    : never
                  : never)
              : [],
          }
        : undefined,
  };
}
