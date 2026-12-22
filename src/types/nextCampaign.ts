import type { BusinessProfile, CampaignPlan, GuideLanguage } from './campaign';

export type NextCampaignType = 'ai_recommended' | 'retargeting' | 'scaling' | 'lookalike';

export interface NextCampaignAudienceStep {
  audienceName: string;
  audienceType: 'Custom Audience' | 'Lookalike Audience' | 'Exclusion Audience';
  source: string;
  retentionOrPercent: string;
  steps: string[];
  whyNeeded: string;
}

export interface NextCampaignRule {
  ruleName: string;
  level: 'Campaign' | 'Ad Set' | 'Ad';
  condition: string;
  action: string;
  schedule: string;
  explanation: string;
}

export interface WinningScriptAnalysis {
  verdict: string;
  winningElements: string[];
  weakElements: string[];
  missingScriptNote: string;
  whatToWriteNext: string;
}

export interface NextCampaignScriptIdea {
  label: string;
  hook: string;
  primaryText: string;
  headline: string;
  videoDirection: string;
}

export interface ExtractedReportBusiness {
  companyName: string;
  facebookPageName: string;
  productOrService: string;
  keyOffer: string;
  targetAudience: string;
  targetLocation: string;
  dailyBudget: number;
  currency: BusinessProfile['currency'];
  goal: BusinessProfile['goal'];
}

export interface NextCampaignBlueprint {
  chosenType: Exclude<NextCampaignType, 'ai_recommended'>;
  chosenTypeLabel: string;
  isDifferentCompany?: boolean;
  extractedBusiness?: ExtractedReportBusiness;
  executiveSummary: string;
  whyThisCampaignNext: string[];
  reportMetricsFound: string[];
  winningScriptAnalysis: WinningScriptAnalysis;
  customAudienceSteps: NextCampaignAudienceStep[];
  automatedRules: NextCampaignRule[];
  advertisingSettingsChecklist: string[];
  billingPreLaunchChecks: string[];
  newAdScripts: NextCampaignScriptIdea[];
  nextCampaignPlan: CampaignPlan;
}

export interface NextCampaignRequestPayload {
  pastedReportText: string;
  previousAdScripts: string;
  targetCampaignType: NextCampaignType;
  business: BusinessProfile;
  currentPlan?: CampaignPlan | null;
  guideLanguage: GuideLanguage;
}
