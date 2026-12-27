export type PostPublishAction =
  | 'WAIT'
  | 'KEEP'
  | 'SCALE'
  | 'OPTIMIZE'
  | 'PAUSE'
  | 'DUPLICATE_RELAUNCH';

export type PostPublishOverallStatus =
  | 'WAIT_LEARNING'
  | 'OPTIMIZE_NOW'
  | 'SCALE_WINNER'
  | 'PAUSE_AND_FIX'
  | 'READY_TO_RELAUNCH';

export interface DailyMetricRequirement {
  key:
    | 'deliveryStatus'
    | 'amountSpent'
    | 'impressions'
    | 'reach'
    | 'cpm'
    | 'linkClicks'
    | 'ctr'
    | 'cpc'
    | 'frequency'
    | 'results'
    | 'costPerResult'
    | 'qualityCount'
    | 'revenue'
    | 'bestAdName'
    | 'worstAdName';
  label: string;
  hint: string;
  whereInMeta: string;
  inputType: 'number' | 'text' | 'select';
  unit?: string;
  placeholder: string;
  required: boolean;
  options?: string[];
}

export interface DayStageDefinition {
  dayNumber: number;
  id: string;
  title: string;
  shortLabel: string;
  goalHeadline: string;
  waitingMessage: string;
  dontDoYet: string;
  requirements: DailyMetricRequirement[];
}

export interface DailyCampaignMetricEntry {
  campaignId: string;
  campaignName: string;
  phase: string;
  deliveryStatus?: string;
  amountSpent?: string;
  impressions?: string;
  reach?: string;
  cpm?: string;
  linkClicks?: string;
  ctr?: string;
  cpc?: string;
  frequency?: string;
  results?: string;
  costPerResult?: string;
  qualityCount?: string;
  revenue?: string;
  bestAdName?: string;
  worstAdName?: string;
}

export interface CampaignActionSuggestion {
  campaignName: string;
  action: PostPublishAction;
  headline: string;
  whatToDo: string[];
  why: string;
}

export interface SimulationGuideStep {
  stepNumber: number;
  metaTab: 'Campaigns' | 'Ad sets' | 'Ads' | 'Audiences' | 'Ads Reporting' | 'Billing';
  targetName: string;
  actionType: 'CHECK' | 'WAIT' | 'EDIT_BUDGET' | 'PAUSE_TOGGLE' | 'EDIT_AUDIENCE' | 'EDIT_CREATIVE' | 'DUPLICATE' | 'CREATE_NEW' | 'PUBLISH';
  title: string;
  instruction: string;
  exactValueToApply?: string;
  tip?: string;
}

export interface DailyAiAnalysis {
  overallStatus: PostPublishOverallStatus;
  overallVerdict: string;
  shouldWait: boolean;
  waitReason: string;
  campaignActions: CampaignActionSuggestion[];
  simulationSteps?: SimulationGuideStep[];
  whatToPrepareForTomorrow: string[];
  needsNewSetup: boolean;
  relaunchReason: string;
  nextSetupBrief: string;
  analyzedAt: string;
}

export interface DailyCheckInRecord {
  dayNumber: number;
  submittedAt: string;
  campaignEntries: DailyCampaignMetricEntry[];
  pastedNotes: string;
  analysis?: DailyAiAnalysis;
}

export interface PostPublishTrackerState {
  publishedAt: string;
  lastActiveDay?: number;
  checkIns: DailyCheckInRecord[];
}
