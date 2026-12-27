export type GuideLanguage =
  | 'en'
  | 'ne'
  | 'bn'
  | 'hi'
  | 'ta'
  | 'te'
  | 'mr'
  | 'es'
  | 'fr'
  | 'ja'
  | 'zh'
  | 'de'
  | 'ar';
export type AdCopyLanguage = GuideLanguage | 'bilingual';
export type CurrencyCode = 'INR' | 'BDT' | 'NPR' | 'USD' | 'EUR' | 'JPY';

export type MetaObjectiveId =
  | 'Awareness'
  | 'Traffic'
  | 'Engagement'
  | 'Leads'
  | 'App promotion'
  | 'Sales';

export type BusinessGoal =
  | 'leads'
  | 'sales'
  | 'messages'
  | 'traffic'
  | 'awareness'
  | 'app_installs';

export type StageId =
  | 'intake'
  | 'dashboard'
  | 'objective'
  | 'campaign'
  | 'adset'
  | 'ad'
  | 'publish';

import type { StrategySelection } from '../data/marketingStrategies';
import type { LearnedStrategyRule } from './strategyBrain';

export interface BusinessProfile {
  companyName: string;
  facebookPageName: string;
  productOrService: string;
  keyOffer: string;
  targetAudience: string;
  targetLocation: string;
  goal: BusinessGoal;
  dailyBudget: number;
  currency: CurrencyCode;
  websiteOrPhone: string;
  adCopyLanguage: AdCopyLanguage;
  additionalAdLanguages?: GuideLanguage[];
  guideLanguage: GuideLanguage;
  strategySelection?: StrategySelection;
  learnedStrategies?: LearnedStrategyRule[];
}

export interface StepGuidance {
  headline: string;
  whatToDo: string[];
  whereInMeta: string;
  beginnerMistakeToAvoid: string;
}

export interface CopyVariation {
  label: string;
  text: string;
}

export interface CreativeBlueprint {
  recommendedFormat: string;
  aspectRatios: string;
  visualConcept: string;
  bannerTopText: string;
  bannerMainHeadline: string;
  bannerSubtext: string;
  bannerCtaButton: string;
  colorPalette: string[];
  videoScriptHook: string;
  designChecklist: string[];
}

export interface DestinationSetup {
  destinationType: string;
  setupInstructions: string;
  formOrGreetingTitle: string;
  questionsOrQuickReplies: string[];
  thankYouOrUrlNote: string;
}

export type ValueRuleCriteriaType =
  | ''
  | 'Age'
  | 'Gender'
  | 'Device platform'
  | 'Mobile operating system'
  | 'Location'
  | 'Audience labels'
  | 'Placement'
  | 'Device operating system'
  | 'Mobile placement';

export interface ValueRuleCriterion {
  type: ValueRuleCriteriaType;
  value: string;
}

export interface MetaValueRule {
  id: string;
  name: string;
  criteria: ValueRuleCriterion[];
  bidAdjustmentDirection: 'increase' | 'decrease';
  bidAdjustmentPercent: number;
}

export interface MetaValueRuleSet {
  ruleSetName: string;
  rules: MetaValueRule[];
}

export interface CampaignPlan {
  summary: string;
  objectiveStep: {
    buyingType: 'Auction' | 'Reservation';
    recommendedObjective: MetaObjectiveId;
    whyThisObjective: string;
    goodForList: string[];
    guidance: StepGuidance;
  };
  campaignStep: {
    campaignName: string;
    specialAdCategory: string;
    advantagePlusBudgetOn: boolean;
    budgetStrategy: string;
    recommendedDailyBudget: string;
    bidStrategy: string;
    guidance: StepGuidance;
  };
  adSetStep: {
    adSetName: string;
    conversionLocation: string;
    performanceGoal: string;
    scheduleTip: string;
    locations: string[];
    locationRadiusTip: string;
    ageMin: number;
    ageMax: number;
    gender: 'All' | 'Men' | 'Women';
    detailedTargetingInterests: string[];
    languages: string;
    placements: string;
    estimatedAudienceNote: string;
    valueRuleSet?: MetaValueRuleSet;
    guidance: StepGuidance;
  };
  adStep: {
    adName: string;
    adFormat: 'Single image or video' | 'Carousel' | 'Collection';
    primaryTextVariations: CopyVariation[];
    headlineVariations: CopyVariation[];
    descriptionVariations: CopyVariation[];
    callToAction: string;
    destinationSetup: DestinationSetup;
    creativeBlueprint: CreativeBlueprint;
    guidance: StepGuidance;
  };
  publishStep: {
    prePublishChecklist: string[];
    first72HoursTips: string[];
    guidance: StepGuidance;
  };
  preparationGuide?: CampaignPreparationGuide;
}

export interface AudiencePrepStep {
  audienceName: string;
  audienceType: 'Custom Audience' | 'Lookalike Audience' | 'Exclusion Audience';
  source: string;
  retentionOrPercent: string;
  steps: string[];
  whyNeeded: string;
}

export interface AutomatedRuleSummary {
  ruleName: string;
  level: 'Campaign' | 'Ad Set' | 'Ad';
  condition: string;
  action: string;
  schedule: string;
  explanation: string;
}

export interface CampaignPreparationGuide {
  campaignTypeLabel?: string;
  campaignSetupSteps?: string[];
  customAudienceSteps: AudiencePrepStep[];
  automatedRules?: AutomatedRuleSummary[];
  advertisingSettingsChecklist?: string[];
  billingPreLaunchChecks?: string[];
}

import type { PostPublishTrackerState } from './postPublish.ts';

export interface SavedCampaignRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  business: BusinessProfile;
  plan: CampaignPlan;
  copiedFieldIds: string[];
  checkedPublishItems: number[];
  customCreativeImage?: string;
  publishedAt?: string;
  parentCampaignId?: string;
  postPublishTracker?: PostPublishTrackerState;
}

export interface SavedBusinessRecord {
  id: string;
  label?: string;
  createdAt: string;
  updatedAt: string;
  profile: BusinessProfile;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
