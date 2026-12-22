import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCampaignBreakdown,
  buildDropOffReport,
  classifyConversationEvidence,
  computeFunnelAndProfitability,
  evaluateAdCreativeQuality,
  generateSmartRecommendations,
  parseConversationsCSV,
  redactPII,
  runCampaignDiagnosis,
} from '../src/engine/leadIntelligenceEngine.ts';
import type { ConversationRecord, UnitEconomicsInput } from '../src/types/leadIntelligence.ts';

function makeBaseEconomics(overrides: Partial<UnitEconomicsInput> = {}): UnitEconomicsInput {
  return {
    currency: 'INR',
    productName: 'Premium Leather Backpack',
    productSellingPrice: 4200,
    productCost: 1800,
    shippingCost: 150,
    packagingCost: 70,
    paymentGatewayFee: 80,
    otherVariableCosts: 100,
    advertisingSpend: 12000,
    totalMessagesManual: null,
    priceInquiriesManual: null,
    productDetailInquiriesManual: null,
    qualifiedLeadsManual: null,
    confirmedOrdersManual: null,
    attributedRevenueManual: null,
    ...overrides,
  };
}

test('Module 04: Separates Overall Message-to-Order (6.67%) vs Qualified Lead-to-Order (40%) accurately', () => {
  const economics = makeBaseEconomics({
    advertisingSpend: 12000,
    totalMessagesManual: 120,
    priceInquiriesManual: 75,
    productDetailInquiriesManual: 25,
    qualifiedLeadsManual: 20,
    confirmedOrdersManual: 8,
    attributedRevenueManual: 8 * 4200,
  });

  const metrics = computeFunnelAndProfitability([], economics);

  assert.equal(metrics.totalMessages, 120);
  assert.equal(metrics.qualifiedLeads, 20);
  assert.equal(metrics.confirmedOrders, 8);
  assert.equal(Number(metrics.overallMessageToOrderRate?.toFixed(2)), 6.67);
  assert.equal(Number(metrics.qualifiedLeadToOrderRate?.toFixed(2)), 40.0);
  assert.equal(metrics.costPerMessage, 100);
  assert.equal(metrics.costPerQualifiedLead, 600);
  assert.equal(metrics.customerAcquisitionCost, 1500);
});

test('Module 06: Distinguishes Gross Margin, Contribution Margin, ROAS, and Net Profit After Advertising', () => {
  // Selling price 4200, Product cost 1800 -> Gross Margin = 2400
  // Variable extras: 150 + 70 + 80 + 100 = 400 -> Contribution Margin = 2000/order
  // 8 orders -> Revenue = 33,600; Product Costs = 14,400; Other Variable = 3,200; Contribution Profit = 16,000
  // Ad Spend = 12,000 -> Net Profit After Ads = 4,000; ROAS = 2.8x; CAC = 1,500 <= Break-even CAC 2,000 (Sustainable)
  const sustainableEcon = makeBaseEconomics({
    advertisingSpend: 12000,
    totalMessagesManual: 120,
    qualifiedLeadsManual: 20,
    confirmedOrdersManual: 8,
    attributedRevenueManual: 33600,
  });
  const m1 = computeFunnelAndProfitability([], sustainableEcon);
  assert.equal(m1.grossMarginPerOrder, 2400);
  assert.equal(m1.contributionMarginPerOrder, 2000);
  assert.equal(m1.contributionProfit, 16000);
  assert.equal(m1.netProfitAfterAds, 4000);
  assert.equal(Number(m1.roas?.toFixed(2)), 2.8);
  assert.equal(m1.isAdSpendSustainable, true);

  // Now test high-revenue but UNPROFITABLE campaign (ROAS 1.87x > 1, yet CAC 2,250 > Contribution Margin 2,000!)
  const unprofitableEcon = makeBaseEconomics({
    advertisingSpend: 18000,
    totalMessagesManual: 120,
    qualifiedLeadsManual: 20,
    confirmedOrdersManual: 8,
    attributedRevenueManual: 33600,
  });
  const m2 = computeFunnelAndProfitability([], unprofitableEcon);
  assert.equal(Number(m2.roas?.toFixed(2)), 1.87);
  assert.equal(m2.customerAcquisitionCost, 2250);
  assert.equal(m2.netProfitAfterAds, -2000);
  assert.equal(m2.isAdSpendSustainable, false);
});

test('Module 02 & 03: Classifies conversations from actual evidence and respects manual override', () => {
  const highIntent = classifyConversationEvidence({
    transcript: 'Customer: I want to order 1 black backpack today. Please send UPI payment link and confirm availability.',
    orderConfirmed: false,
    responseDelayMinutes: 5,
  });
  assert.equal(highIntent.category, 'HIGH_INTENT');
  assert.ok(highIntent.evidenceQuote.length > 0);

  const priceMismatch = classifyConversationEvidence({
    transcript: 'Customer: Price?\nBusiness: It is ₹4,200.\nCustomer: Too expensive, my budget is ₹1,800 only.',
    orderConfirmed: false,
    responseDelayMinutes: 4,
  });
  assert.equal(priceMismatch.category, 'PRICE_MISMATCH');
  assert.equal(priceMismatch.dropOffStage, 'AFTER_RECEIVING_PRICE');

  const deliveryDrop = classifyConversationEvidence({
    transcript: 'Customer: Looks nice, how much is delivery?\nBusiness: Delivery charge is ₹250 and takes 9 days.\nCustomer: Oh delivery charge is too high, leave it.',
    orderConfirmed: false,
    responseDelayMinutes: 6,
  });
  assert.equal(deliveryDrop.category, 'DELIVERY_DROPOFF');
  assert.equal(deliveryDrop.dropOffStage, 'AFTER_DELIVERY_CHARGES');

  const unknownShort = classifyConversationEvidence({
    transcript: 'Hi',
    orderConfirmed: false,
    responseDelayMinutes: 3,
  });
  assert.equal(unknownShort.category, 'UNKNOWN');
});

test('Module 07: Redacts PII and parses RFC-4180 CSV with quoted multiline transcripts', () => {
  const scrubbed = redactPII('Call me at +91 98765-43210 or email test.user@example.com');
  assert.ok(!scrubbed.includes('98765'));
  assert.ok(!scrubbed.includes('test.user@example.com'));

  const csv = [
    'conversation_id,date,campaign,ad_set,ad_name,product,transcript,response_delay_minutes,order_confirmed,order_value',
    'c1,2026-12-10,Camp_A,AdSet_1,Ad_1,Backpack,"Customer: Price please?\nBusiness: ₹4,200.\nCustomer: Out of my budget",5,false,0',
    'c2,2026-12-11,Camp_A,AdSet_1,Ad_1,Backpack,"Customer: Want to order now, send payment link please",4,true,4200',
  ].join('\n');

  const parsed = parseConversationsCSV(csv);
  assert.equal(parsed.warnings.length, 0);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.records[0].aiCategory, 'PRICE_MISMATCH');
  assert.equal(parsed.records[1].orderConfirmed, true);
  assert.equal(parsed.records[1].orderValue, 4200);
});

test('Module 05, 08 & 09: Detects creative price mismatch, identifies drop-off bottleneck, and generates prioritized recommendations', () => {
  const records: ConversationRecord[] = [
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `pm_${idx}`,
      customerAlias: `Customer #${idx + 1}`,
      date: '2026-12-10',
      campaignName: 'Backpack_Messages_Camp',
      adSetName: 'Broad_18_45',
      adName: 'Ad_NoPrice_Video',
      productName: 'Premium Leather Backpack',
      transcript: 'Customer: Price?\nBusiness: ₹4,200.\nCustomer: Too expensive, my budget is ₹1,800.',
      responseDelayMinutes: 5,
      orderConfirmed: false,
      orderValue: 0,
      source: 'csv' as const,
      aiCategory: 'PRICE_MISMATCH' as const,
      aiDropOffStage: 'AFTER_RECEIVING_PRICE' as const,
      evidenceQuote: 'Too expensive, my budget is ₹1,800.',
      reasoning: 'Explicit budget mismatch after receiving price.',
      classifiedBy: 'rules' as const,
    })),
    ...Array.from({ length: 4 }, (_, idx) => ({
      id: `hi_${idx}`,
      customerAlias: `Customer #${idx + 20}`,
      date: '2026-12-11',
      campaignName: 'Backpack_Messages_Camp',
      adSetName: 'Broad_18_45',
      adName: 'Ad_NoPrice_Video',
      productName: 'Premium Leather Backpack',
      transcript: 'Customer: Ready to buy, please share payment details.',
      responseDelayMinutes: 3,
      orderConfirmed: idx < 2,
      orderValue: idx < 2 ? 4200 : 0,
      source: 'csv' as const,
      aiCategory: 'HIGH_INTENT' as const,
      aiDropOffStage: idx < 2 ? ('CONVERTED' as const) : ('AFTER_PAYMENT_INSTRUCTIONS' as const),
      evidenceQuote: 'Ready to buy, please share payment details.',
      reasoning: 'Explicit purchase and payment request.',
      classifiedBy: 'rules' as const,
    })),
  ];

  const economics = makeBaseEconomics({ advertisingSpend: 6000 });
  const metrics = computeFunnelAndProfitability(records, economics);
  const dropOff = buildDropOffReport(records);
  assert.equal(dropOff.biggestBottleneck?.stage, 'AFTER_RECEIVING_PRICE');

  const creative = evaluateAdCreativeQuality(
    {
      productName: 'Premium Leather Backpack',
      actualPrice: 4200,
      currency: 'INR',
      adName: 'Ad_NoPrice_Video',
      primaryText: 'Stylish new backpack available now! Message us to know more.',
      headline: 'New Backpack Arrival',
      description: 'DM for details',
      callToAction: 'Send Message',
      deliveryInfo: '',
      targetAudience: 'All India 18-45',
    },
    metrics,
    records
  );
  assert.equal(creative.priceMismatchDetected, true);
  assert.equal(creative.criteria.length, 10);

  const diagnosis = runCampaignDiagnosis(metrics, dropOff, creative);
  assert.ok(diagnosis.some((d) => d.severity === 'critical' || d.severity === 'warning'));

  const recs = generateSmartRecommendations(metrics, diagnosis, dropOff, creative);
  assert.ok(recs.length >= 2);
  assert.ok(recs.every((r) => r.requiresUserApproval === true && r.implementationSteps.length > 0));

  const campaigns = buildCampaignBreakdown(records);
  assert.equal(campaigns.length, 1);
  assert.equal(campaigns[0].confirmedOrders, 2);
});
