import type { CurrencyCode } from './campaign';

export type LeadIntentCategory =
  | 'HIGH_INTENT'
  | 'MEDIUM_INTENT'
  | 'LOW_INTENT'
  | 'PRICE_MISMATCH'
  | 'DELIVERY_DROPOFF'
  | 'UNKNOWN';

export type DropOffStage =
  | 'AFTER_ASKING_PRICE'
  | 'AFTER_RECEIVING_PRICE'
  | 'AFTER_PRODUCT_DETAILS'
  | 'AFTER_DELIVERY_CHARGES'
  | 'AFTER_DELIVERY_TIME'
  | 'AFTER_PAYMENT_INSTRUCTIONS'
  | 'AFTER_DELAYED_RESPONSE'
  | 'AFTER_PURCHASE_INTENT'
  | 'CONVERTED'
  | 'NONE';

export type DataSourceType = 'csv' | 'manual' | 'meta_api';

export interface ConversationRecord {
  id: string;
  customerAlias: string;
  date: string; // YYYY-MM-DD
  campaignName: string;
  adSetName: string;
  adName: string;
  productName: string;
  transcript: string;
  responseDelayMinutes: number | null;
  orderConfirmed: boolean;
  orderValue: number;
  source: DataSourceType;
  aiCategory: LeadIntentCategory;
  aiDropOffStage: DropOffStage;
  evidenceQuote: string;
  reasoning: string;
  classifiedBy: 'rules' | 'gemini';
  manualCategory?: LeadIntentCategory;
  manualDropOffStage?: DropOffStage;
}

export interface UnitEconomicsInput {
  currency: CurrencyCode;
  productName: string;
  productSellingPrice: number;
  productCost: number;
  shippingCost: number;
  packagingCost: number;
  paymentGatewayFee: number;
  otherVariableCosts: number;
  advertisingSpend: number;
  /** Optional manual totals when full conversation exports are not yet connected */
  totalMessagesManual: number | null;
  priceInquiriesManual: number | null;
  productDetailInquiriesManual: number | null;
  qualifiedLeadsManual: number | null;
  confirmedOrdersManual: number | null;
  attributedRevenueManual: number | null;
}

export interface CreativeAuditInput {
  productName: string;
  actualPrice: number;
  currency: CurrencyCode;
  adName: string;
  primaryText: string;
  headline: string;
  description: string;
  callToAction: string;
  deliveryInfo: string;
  targetAudience: string;
}

export interface LeadIntelligenceFilters {
  dateFrom: string;
  dateTo: string;
  campaign: string;
  adSet: string;
  ad: string;
  product: string;
}

export interface LeadCategoryCounts {
  HIGH_INTENT: number;
  MEDIUM_INTENT: number;
  LOW_INTENT: number;
  PRICE_MISMATCH: number;
  DELIVERY_DROPOFF: number;
  UNKNOWN: number;
}

export interface LeadIntelligenceMetrics {
  sampleSize: number;
  usingManualTotals: boolean;
  hasData: boolean;
  totalMessages: number;
  priceInquiries: number;
  productDetailInquiries: number;
  qualifiedLeads: number; // High-intent leads
  salesConversations: number; // High + Medium intent conversations
  lowIntentLeads: number;
  unqualifiedLeads: number; // Low-intent + Price-mismatch + Delivery-dropoff + Unknown
  confirmedOrders: number;
  advertisingSpend: number;
  attributedRevenue: number;
  // Separate conversion metrics (Module 04)
  overallMessageToOrderRate: number | null; // confirmedOrders / totalMessages * 100
  qualifiedLeadToOrderRate: number | null; // confirmedOrders / qualifiedLeads * 100
  leadToSaleConversionRate: number | null; // confirmedOrders / salesConversations * 100
  // Acquisition costs (Module 06)
  costPerMessage: number | null;
  costPerQualifiedLead: number | null;
  customerAcquisitionCost: number | null;
  roas: number | null;
  // Margin & Profitability (Module 06)
  grossMarginPerOrder: number;
  variableCostPerOrder: number;
  contributionMarginPerOrder: number;
  totalProductCosts: number;
  totalOtherVariableCosts: number;
  contributionProfit: number; // Revenue - Product Cost - Other Variable Costs (before Ad Spend)
  netProfitAfterAds: number; // Revenue - Product Cost - Other Variable Costs - Ad Spend
  breakEvenCac: number;
  isAdSpendSustainable: boolean | null;
  // Drop-off
  dropOffCount: number;
  dropOffRate: number | null;
  categoryCounts: LeadCategoryCounts;
}

export interface DropOffStageRow {
  stage: DropOffStage;
  label: string;
  count: number;
  percentage: number;
  possibleReason: string;
  recommendedAction: string;
}

export interface DropOffReport {
  totalEvaluated: number;
  totalDropped: number;
  rows: DropOffStageRow[];
  biggestBottleneck: DropOffStageRow | null;
}

export interface CreativeCriterionEvaluation {
  id: string;
  criterion: string;
  status: 'strong' | 'weak' | 'missing';
  finding: string;
  recommendation: string;
}

export interface CreativeQualityReport {
  evaluatedAt: string;
  attractsBuyersOrCuriosity: 'purchase_ready' | 'mixed' | 'curiosity_heavy' | 'not_evaluated';
  priceMismatchDetected: boolean;
  priceMismatchExplanation: string;
  criteria: CreativeCriterionEvaluation[];
  recommendations: string[];
  aiSummary?: string;
}

export interface DiagnosticFinding {
  id: string;
  severity: 'critical' | 'warning' | 'healthy';
  title: string;
  evidence: string;
  diagnosis: string;
  investigateFirst: string;
}

export type RecommendationPriority = 'P1 - Critical' | 'P2 - High' | 'P3 - Medium';

export interface SmartRecommendation {
  id: string;
  category:
    | 'ad_creative'
    | 'pricing_clarity'
    | 'positioning'
    | 'audience_quality'
    | 'lead_qualification'
    | 'automated_replies'
    | 'sales_script'
    | 'follow_up_timing'
    | 'delivery_communication'
    | 'campaign_objective';
  identifiedProblem: string;
  supportingData: string;
  rootCauseHypothesis: string;
  recommendedSolution: string;
  expectedImpact: string;
  priorityLevel: RecommendationPriority;
  implementationSteps: string[];
  requiresUserApproval: true;
}

export interface CampaignQualityRow {
  campaignName: string;
  totalMessages: number;
  highIntent: number;
  mediumIntent: number;
  lowIntentAndMismatch: number;
  confirmedOrders: number;
  qualifiedRate: number;
  orderConversionRate: number;
  revenue: number;
}

export interface CacTrendPoint {
  date: string;
  messages: number;
  qualifiedLeads: number;
  confirmedOrders: number;
  estimatedSpend: number;
  cac: number | null;
  revenue: number;
}

export interface LeadIntelligenceSnapshot {
  sampleSize: number;
  recommendedSampleNote: string;
  filtersApplied: LeadIntelligenceFilters;
  metrics: LeadIntelligenceMetrics;
  biggestBottleneck: DropOffStageRow | null;
  topDropOffs: DropOffStageRow[];
  campaignBreakdown: CampaignQualityRow[];
  diagnostics: DiagnosticFinding[];
  recommendations: SmartRecommendation[];
  creativeAuditSummary: {
    attractsBuyersOrCuriosity: CreativeQualityReport['attractsBuyersOrCuriosity'];
    priceMismatchDetected: boolean;
    priceMismatchExplanation: string;
    weakOrMissingCriteria: string[];
  } | null;
}
