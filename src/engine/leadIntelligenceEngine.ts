import type {
  CacTrendPoint,
  CampaignQualityRow,
  ConversationRecord,
  CreativeAuditInput,
  CreativeCriterionEvaluation,
  CreativeQualityReport,
  DiagnosticFinding,
  DropOffReport,
  DropOffStage,
  DropOffStageRow,
  LeadCategoryCounts,
  LeadIntelligenceFilters,
  LeadIntelligenceMetrics,
  LeadIntelligenceSnapshot,
  LeadIntentCategory,
  SmartRecommendation,
  UnitEconomicsInput,
} from '../types/leadIntelligence';

export const LEAD_CATEGORY_LABELS: Record<LeadIntentCategory, { en: string; bn: string; hi: string }> = {
  HIGH_INTENT: {
    en: 'High-Intent Lead',
    bn: 'হাই-ইনটেন্ট লিড (কেনার আগ্রহী)',
    hi: 'हाई-इंटेंट लीड (खरीदने को तैयार)',
  },
  MEDIUM_INTENT: {
    en: 'Medium-Intent Lead',
    bn: 'মিডিয়াম-ইনটেন্ট লিড',
    hi: 'मीडियम-इंटेंट लीड',
  },
  LOW_INTENT: {
    en: 'Low-Intent Lead',
    bn: 'লো-ইনটেন্ট লিড',
    hi: 'लो-इंटेंट लीड',
  },
  PRICE_MISMATCH: {
    en: 'Price-Mismatch Lead',
    bn: 'দামের অমিল (বাজেট কম)',
    hi: 'प्राइस-मिसमैच लीड',
  },
  DELIVERY_DROPOFF: {
    en: 'Delivery Drop-off',
    bn: 'ডেলিভারি চার্জ / সময় ড্রপ-অফ',
    hi: 'डिलीवरी ड्रॉप-ऑफ',
  },
  UNKNOWN: {
    en: 'Unknown / Unclassified',
    bn: 'তথ্য অসম্পূর্ণ (Unclassified)',
    hi: 'अज्ञात / अधूरी चैट',
  },
};

export const DROP_OFF_STAGE_META: Record<
  DropOffStage,
  { label: string; reason: string; action: string }
> = {
  AFTER_ASKING_PRICE: {
    label: 'After asking product price',
    reason: 'Price was not visible in the ad or greeting, causing high curiosity-only inquiries or slow manual pricing replies.',
    action: 'Display clear price range or value positioning in the ad creative and automate instant price + value reply.',
  },
  AFTER_RECEIVING_PRICE: {
    label: 'After receiving product price',
    reason: 'Sticker shock / budget mismatch because the ad attracted buyers outside the actual price tier.',
    action: 'Add price anchor or premium value cues in the ad creative and tighten audience targeting to matching income/interest segments.',
  },
  AFTER_PRODUCT_DETAILS: {
    label: 'After receiving product details',
    reason: 'Missing specifications, unclear differentiation, or unmet product expectations compared to the ad.',
    action: 'Highlight exact material, sizing, warranty, or key product specs directly in the ad creative and carousel.',
  },
  AFTER_DELIVERY_CHARGES: {
    label: 'After learning delivery charges',
    reason: 'Unexpected shipping/COD fee triggered checkout friction after initial interest.',
    action: 'Disclose shipping terms upfront in the ad or bundle delivery into the selling price (e.g. Free Shipping over threshold).',
  },
  AFTER_DELIVERY_TIME: {
    label: 'After learning delivery time',
    reason: 'Delivery timeline was slower than expected for urgent or occasion-based buyers.',
    action: 'Set realistic delivery window expectations inside the ad copy and offer express dispatch if viable.',
  },
  AFTER_PAYMENT_INSTRUCTIONS: {
    label: 'After receiving payment instructions',
    reason: 'Payment friction, lack of Cash-on-Delivery option, or trust hesitation before prepaid transfer.',
    action: 'Add trust signals (reviews, return policy, verified checkout link) and simplify payment steps or partial COD.',
  },
  AFTER_DELAYED_RESPONSE: {
    label: 'After delayed business response',
    reason: 'Slow reply time caused warm buyers to lose momentum or purchase elsewhere.',
    action: 'Configure Meta instant greeting + quick-reply FAQs and enforce a <10 minute human follow-up SLA.',
  },
  AFTER_PURCHASE_INTENT: {
    label: 'After showing purchase intent',
    reason: 'High-intent buyer was not guided to a fast closing step or lacked a timely 24-hour follow-up.',
    action: 'Send a direct order summary + payment/COD confirmation prompt immediately and schedule a polite follow-up.',
  },
  CONVERTED: {
    label: 'Converted (Order Confirmed)',
    reason: 'Customer completed order confirmation.',
    action: 'Track repeat purchases and use winning conversation cues to refine future ad hooks.',
  },
  NONE: {
    label: 'Insufficient conversation evidence',
    reason: 'Conversation was too short or lacked clear stage indicators.',
    action: 'Review conversation manually or include fuller message threads during CSV/API export.',
  },
};

export function getEffectiveCategory(rec: ConversationRecord): LeadIntentCategory {
  return rec.manualCategory ?? rec.aiCategory;
}

export function getEffectiveDropOff(rec: ConversationRecord): DropOffStage {
  if (rec.manualDropOffStage) return rec.manualDropOffStage;
  if (rec.orderConfirmed) return 'CONVERTED';
  return rec.aiDropOffStage;
}

/**
 * Scrubs personally identifiable information (emails, phone numbers, card-like digits)
 * so customer privacy is protected before storage or AI processing (Module 07).
 */
export function redactPII(text: string): string {
  if (!text) return '';
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}/g, (match) => {
      const digitsOnly = match.replace(/\D/g, '');
      // Preserve prices like 4,200 or 1800 (< 8 digits); redact phone/account numbers (>= 8 digits)
      return digitsOnly.length >= 8 ? '[redacted-phone]' : match;
    });
}

function extractEvidenceLine(transcript: string, pattern: RegExp): string {
  const lines = transcript
    .split(/\r?\n|(?<=[.!?।])\s+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const matched = lines.find((line) => pattern.test(line));
  return (matched ?? lines[lines.length - 1] ?? transcript).slice(0, 180);
}

/**
 * Deterministic evidence-based lead classifier & drop-off stage detector (Modules 02 & 03).
 * Uses ONLY actual transcript evidence and response delay—never guesses when text is insufficient.
 */
export function classifyConversationEvidence(input: {
  transcript: string;
  orderConfirmed: boolean;
  responseDelayMinutes: number | null;
}): {
  category: LeadIntentCategory;
  dropOffStage: DropOffStage;
  evidenceQuote: string;
  reasoning: string;
} {
  const clean = redactPII(input.transcript || '').trim();
  const lower = clean.toLowerCase();

  if (clean.length < 8 && !input.orderConfirmed) {
    return {
      category: 'UNKNOWN',
      dropOffStage: 'NONE',
      evidenceQuote: clean || '(empty transcript)',
      reasoning: 'Insufficient conversation data to determine buyer intent without assumptions.',
    };
  }

  const priceShockRe =
    /(too expensive|too costly|out of (my )?budget|high price|very costly|budget is|my budget|can't afford|cant afford|overpriced|much cheaper|dam beshi|দাম বেশি|বাজেট কম|বাজেটের বাইরে|महंगा|बजट कम|बजट से बाहर)/i;
  const deliveryChargeRe =
    /(delivery charge|shipping charge|shipping fee|delivery fee|cod charge|courier charge|extra charge for delivery|ডেলিভারি চার্জ|শিপিং চার্জ|डिलीवरी चार्ज|शिपिंग चार्ज)/i;
  const deliveryTimeRe =
    /(delivery time|how many days|too late|takes \d+ days|slow delivery|need it tomorrow|urgent delivery|কত দিন লাগবে|দেরি হবে|कितने दिन|देर लगेगी)/i;
  const highIntentRe =
    /(want to order|place (an |my )?order|how to order|ready to buy|book now|confirm order|send (me )?(upi|payment|gpay|phonepe|paytm|link|qr|account)|payment details|payment link|is it available|in stock|cod available|cash on delivery|deliver to|my address|অর্ডার করতে|কিনতে চাই|পেমেন্ট লিংক|ক্যাশ অন ডেলিভারি|ऑर्डर करना|खरीदना है|पेमेंट लिंक)/i;
  const paymentDropRe =
    /(upi|payment link|paytm|gpay|phonepe|qr code|bank transfer|advance payment|prepaid|পেমেন্ট|भुगतान|पेमेंट)/i;
  const mediumIntentRe =
    /(size|color|colour|material|fabric|leather|quality|warranty|guarantee|spec|specification|feature|compare|difference|benefit|dimension|weight|photo|video|review|সাইজ|কোয়ালিটি|ফিচার|साइज|क्वालिटी|फीचर)/i;
  const priceAskRe = /(price|cost|rate|how much|mrp|pp|দাম কত|কত টাকা|দাম|कीमत|प्राइस|कितने का)/i;
  const businessPriceReplyRe = /(₹|rs\.?|inr|৳|bdt|\$|price is|costs?\s*\d|দাম\s*[:\-]?\s*\d|कीमत\s*[:\-]?\s*\d)/i;

  // 1. Confirmed Order => High Intent + Converted
  if (input.orderConfirmed) {
    return {
      category: 'HIGH_INTENT',
      dropOffStage: 'CONVERTED',
      evidenceQuote: extractEvidenceLine(clean, highIntentRe),
      reasoning: 'Order confirmed in conversation record.',
    };
  }

  // 2. Explicit Delivery Charge / Timeline Drop-off
  if (deliveryChargeRe.test(lower)) {
    return {
      category: 'DELIVERY_DROPOFF',
      dropOffStage: 'AFTER_DELIVERY_CHARGES',
      evidenceQuote: extractEvidenceLine(clean, deliveryChargeRe),
      reasoning: 'Customer stopped after discussing delivery/shipping charges.',
    };
  }
  if (deliveryTimeRe.test(lower) && !highIntentRe.test(lower)) {
    return {
      category: 'DELIVERY_DROPOFF',
      dropOffStage: 'AFTER_DELIVERY_TIME',
      evidenceQuote: extractEvidenceLine(clean, deliveryTimeRe),
      reasoning: 'Customer stopped after inquiring about delivery timeline.',
    };
  }

  // 3. Explicit Price Mismatch
  if (priceShockRe.test(lower)) {
    return {
      category: 'PRICE_MISMATCH',
      dropOffStage: 'AFTER_RECEIVING_PRICE',
      evidenceQuote: extractEvidenceLine(clean, priceShockRe),
      reasoning: 'Customer explicitly expressed affordability or budget mismatch after seeing price.',
    };
  }

  // 4. High Purchase Intent (Order / Payment / Availability cues)
  if (highIntentRe.test(lower)) {
    let dropOff: DropOffStage = 'AFTER_PURCHASE_INTENT';
    if (paymentDropRe.test(lower)) {
      dropOff = 'AFTER_PAYMENT_INSTRUCTIONS';
    } else if (input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30) {
      dropOff = 'AFTER_DELAYED_RESPONSE';
    }
    return {
      category: 'HIGH_INTENT',
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, highIntentRe),
      reasoning: 'Explicit purchase, ordering, payment, or availability inquiry found in transcript.',
    };
  }

  // 5. Medium Intent (Product specs / comparison / quality / features)
  if (mediumIntentRe.test(lower)) {
    const dropOff: DropOffStage =
      input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30
        ? 'AFTER_DELAYED_RESPONSE'
        : 'AFTER_PRODUCT_DETAILS';
    return {
      category: 'MEDIUM_INTENT',
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, mediumIntentRe),
      reasoning: 'Customer asked about product quality, specifications, features, or comparisons.',
    };
  }

  // 6. Price asked + price received with no further response -> Price Mismatch or Low Intent
  if (priceAskRe.test(lower)) {
    const businessRepliedPrice = businessPriceReplyRe.test(lower);
    const dropOff: DropOffStage =
      input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30
        ? 'AFTER_DELAYED_RESPONSE'
        : businessRepliedPrice
          ? 'AFTER_RECEIVING_PRICE'
          : 'AFTER_ASKING_PRICE';
    return {
      category: businessRepliedPrice ? 'PRICE_MISMATCH' : 'LOW_INTENT',
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, priceAskRe),
      reasoning: businessRepliedPrice
        ? 'Customer stopped responding immediately after receiving product price.'
        : 'Customer only asked basic price/info without follow-up purchase signals.',
    };
  }

  // 7. Delayed response drop-off with generic inquiry
  if (input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30) {
    return {
      category: 'LOW_INTENT',
      dropOffStage: 'AFTER_DELAYED_RESPONSE',
      evidenceQuote: clean.slice(0, 180),
      reasoning: `Customer received a delayed response (${input.responseDelayMinutes} mins) and did not continue.`,
    };
  }

  // 8. Generic short info inquiry
  if (clean.split(/\s+/).length >= 3) {
    return {
      category: 'LOW_INTENT',
      dropOffStage: 'AFTER_PRODUCT_DETAILS',
      evidenceQuote: clean.slice(0, 180),
      reasoning: 'Basic informational message with no explicit purchase or specification intent.',
    };
  }

  return {
    category: 'UNKNOWN',
    dropOffStage: 'NONE',
    evidenceQuote: clean.slice(0, 180),
    reasoning: 'Insufficient conversation detail to classify reliably.',
  };
}

/**
 * Full RFC-4180 compliant CSV parser supporting quoted multiline fields.
 */
function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export function generateCsvTemplate(): string {
  return [
    'conversation_id,date,campaign,ad_set,ad_name,product,transcript,response_delay_minutes,order_confirmed,order_value',
    'conv_001,2026-12-10,Campaign Name,Ad Set Name,Ad Name,Product Name,"Customer: ... | Business: ...",5,false,0',
  ].join('\n');
}

export function parseConversationsCSV(csvText: string): {
  records: ConversationRecord[];
  warnings: string[];
} {
  const matrix = parseCsvMatrix(csvText.trim());
  if (matrix.length < 2) {
    return {
      records: [],
      warnings: ['CSV must contain a header row and at least one conversation row.'],
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const findCol = (aliases: string[]): number => {
    const exact = headers.findIndex((h) => aliases.some((a) => h === a));
    if (exact !== -1) return exact;
    return headers.findIndex((h) => aliases.some((a) => h.includes(a)));
  };

  const idIdx = findCol(['conversation_id', 'chat_id', 'thread_id', 'id']);
  const dateIdx = findCol(['date', 'timestamp', 'created_at', 'time']);
  const campaignIdx = findCol(['campaign', 'campaign_name']);
  const adSetIdx = findCol(['ad_set', 'adset', 'ad_set_name']);
  const adIdx = findCol(['ad_name', 'ad', 'creative']);
  const productIdx = findCol(['product', 'product_name', 'item']);
  const transcriptIdx = findCol(['transcript', 'messages', 'message', 'conversation', 'chat_text', 'text']);
  const delayIdx = findCol(['response_delay', 'delay_minutes', 'reply_time', 'response_time']);
  const orderIdx = findCol(['order_confirmed', 'converted', 'purchased', 'ordered', 'is_order', 'sale']);
  const valueIdx = findCol(['order_value', 'revenue', 'amount', 'sale_value', 'price']);

  const warnings: string[] = [];
  if (transcriptIdx === -1) {
    warnings.push('No "transcript" or "messages" column detected. Add a transcript column for accurate evidence-based classification.');
  }

  const records: ConversationRecord[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cols = matrix[r];
    const rawTranscript = transcriptIdx >= 0 ? cols[transcriptIdx] ?? '' : '';
    const sanitizedTranscript = redactPII(rawTranscript).trim();
    const rawOrder = (orderIdx >= 0 ? cols[orderIdx] ?? '' : '').trim().toLowerCase();
    const orderConfirmed = ['true', 'yes', '1', 'confirmed', 'paid', 'ordered'].includes(rawOrder);
    const rawValue = valueIdx >= 0 ? Number((cols[valueIdx] ?? '').replace(/[^\d.]/g, '')) : 0;
    const orderValue = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : 0;
    const rawDelay = delayIdx >= 0 ? Number((cols[delayIdx] ?? '').replace(/[^\d.]/g, '')) : NaN;
    const responseDelayMinutes = Number.isFinite(rawDelay) ? rawDelay : null;

    const rawDate = (dateIdx >= 0 ? cols[dateIdx] ?? '' : '').trim();
    const dateMatch = rawDate.match(/\d{4}-\d{2}-\d{2}/);
    const normalizedDate = dateMatch ? dateMatch[0] : new Date().toISOString().slice(0, 10);

    const classified = classifyConversationEvidence({
      transcript: sanitizedTranscript,
      orderConfirmed,
      responseDelayMinutes,
    });

    records.push({
      id: (idIdx >= 0 && cols[idIdx]?.trim()) || `csv_${Date.now()}_${r}`,
      customerAlias: `Customer #${r}`,
      date: normalizedDate,
      campaignName: (campaignIdx >= 0 && cols[campaignIdx]?.trim()) || 'Unassigned Campaign',
      adSetName: (adSetIdx >= 0 && cols[adSetIdx]?.trim()) || 'Unassigned Ad Set',
      adName: (adIdx >= 0 && cols[adIdx]?.trim()) || 'Unassigned Ad',
      productName: (productIdx >= 0 && cols[productIdx]?.trim()) || 'Unspecified Product',
      transcript: sanitizedTranscript,
      responseDelayMinutes,
      orderConfirmed,
      orderValue,
      source: 'csv',
      aiCategory: classified.category,
      aiDropOffStage: classified.dropOffStage,
      evidenceQuote: classified.evidenceQuote,
      reasoning: classified.reasoning,
      classifiedBy: 'rules',
    });
  }

  return { records, warnings };
}

export function filterConversations(
  records: ConversationRecord[],
  filters: LeadIntelligenceFilters
): ConversationRecord[] {
  return records.filter((rec) => {
    if (filters.dateFrom && rec.date < filters.dateFrom) return false;
    if (filters.dateTo && rec.date > filters.dateTo) return false;
    if (filters.campaign && filters.campaign !== 'ALL' && rec.campaignName !== filters.campaign) return false;
    if (filters.adSet && filters.adSet !== 'ALL' && rec.adSetName !== filters.adSet) return false;
    if (filters.ad && filters.ad !== 'ALL' && rec.adName !== filters.ad) return false;
    if (filters.product && filters.product !== 'ALL' && rec.productName !== filters.product) return false;
    return true;
  });
}

/**
 * Core Funnel, Conversion Separation & Unit Economics Engine (Modules 01, 04, 06).
 */
export function computeFunnelAndProfitability(
  conversations: ConversationRecord[],
  economics: UnitEconomicsInput
): LeadIntelligenceMetrics {
  const categoryCounts: LeadCategoryCounts = {
    HIGH_INTENT: 0,
    MEDIUM_INTENT: 0,
    LOW_INTENT: 0,
    PRICE_MISMATCH: 0,
    DELIVERY_DROPOFF: 0,
    UNKNOWN: 0,
  };

  let convConfirmedOrders = 0;
  let convRevenue = 0;
  let convDropOffCount = 0;
  let convPriceInquiries = 0;
  let convDetailInquiries = 0;

  for (const rec of conversations) {
    const cat = getEffectiveCategory(rec);
    categoryCounts[cat] += 1;

    if (rec.orderConfirmed) {
      convConfirmedOrders += 1;
      convRevenue += rec.orderValue > 0 ? rec.orderValue : economics.productSellingPrice;
    } else {
      convDropOffCount += 1;
    }

    if (cat === 'PRICE_MISMATCH' || getEffectiveDropOff(rec) === 'AFTER_ASKING_PRICE' || getEffectiveDropOff(rec) === 'AFTER_RECEIVING_PRICE') {
      convPriceInquiries += 1;
    }
    if (cat === 'MEDIUM_INTENT' || getEffectiveDropOff(rec) === 'AFTER_PRODUCT_DETAILS') {
      convDetailInquiries += 1;
    }
  }

  const hasConversations = conversations.length > 0;
  const usingManualTotals =
    !hasConversations &&
    ((economics.totalMessagesManual ?? 0) > 0 ||
      (economics.confirmedOrdersManual ?? 0) > 0 ||
      (economics.attributedRevenueManual ?? 0) > 0);

  const totalMessages = hasConversations
    ? conversations.length
    : Math.max(0, economics.totalMessagesManual ?? 0);

  const qualifiedLeads = hasConversations
    ? categoryCounts.HIGH_INTENT
    : Math.max(0, economics.qualifiedLeadsManual ?? 0);

  const productDetailInquiries = hasConversations
    ? convDetailInquiries
    : Math.max(0, economics.productDetailInquiriesManual ?? 0);

  const priceInquiries = hasConversations
    ? convPriceInquiries
    : Math.max(0, economics.priceInquiriesManual ?? 0);

  const salesConversations = hasConversations
    ? categoryCounts.HIGH_INTENT + categoryCounts.MEDIUM_INTENT
    : Math.min(totalMessages, qualifiedLeads + productDetailInquiries);

  const lowIntentLeads = hasConversations
    ? categoryCounts.LOW_INTENT
    : Math.max(0, totalMessages - salesConversations - priceInquiries);

  const unqualifiedLeads = hasConversations
    ? categoryCounts.LOW_INTENT +
      categoryCounts.PRICE_MISMATCH +
      categoryCounts.DELIVERY_DROPOFF +
      categoryCounts.UNKNOWN
    : Math.max(0, totalMessages - qualifiedLeads);

  const confirmedOrders = hasConversations
    ? convConfirmedOrders
    : Math.max(0, economics.confirmedOrdersManual ?? 0);

  const advertisingSpend = Math.max(0, economics.advertisingSpend || 0);

  const attributedRevenue = hasConversations
    ? economics.attributedRevenueManual !== null && economics.attributedRevenueManual > 0
      ? economics.attributedRevenueManual
      : convRevenue
    : economics.attributedRevenueManual !== null && economics.attributedRevenueManual > 0
      ? economics.attributedRevenueManual
      : confirmedOrders * Math.max(0, economics.productSellingPrice || 0);

  // Separate conversion calculations (Module 04)
  const overallMessageToOrderRate =
    totalMessages > 0 ? (confirmedOrders / totalMessages) * 100 : null;
  const qualifiedLeadToOrderRate =
    qualifiedLeads > 0 ? (confirmedOrders / qualifiedLeads) * 100 : null;
  const leadToSaleConversionRate =
    salesConversations > 0 ? (confirmedOrders / salesConversations) * 100 : null;

  // Acquisition costs & ROAS (Module 06)
  const costPerMessage =
    totalMessages > 0 && advertisingSpend > 0 ? advertisingSpend / totalMessages : null;
  const costPerQualifiedLead =
    qualifiedLeads > 0 && advertisingSpend > 0 ? advertisingSpend / qualifiedLeads : null;
  const customerAcquisitionCost =
    confirmedOrders > 0 && advertisingSpend > 0 ? advertisingSpend / confirmedOrders : null;
  const roas = advertisingSpend > 0 && attributedRevenue > 0 ? attributedRevenue / advertisingSpend : null;

  // Unit Economics & Contribution Margin (Module 06)
  const sellingPrice = Math.max(0, economics.productSellingPrice || 0);
  const productCost = Math.max(0, economics.productCost || 0);
  const otherVariablePerOrder =
    Math.max(0, economics.shippingCost || 0) +
    Math.max(0, economics.packagingCost || 0) +
    Math.max(0, economics.paymentGatewayFee || 0) +
    Math.max(0, economics.otherVariableCosts || 0);

  const grossMarginPerOrder = sellingPrice - productCost;
  const variableCostPerOrder = productCost + otherVariablePerOrder;
  const contributionMarginPerOrder = sellingPrice - variableCostPerOrder;

  const totalProductCosts = confirmedOrders * productCost;
  const totalOtherVariableCosts = confirmedOrders * otherVariablePerOrder;
  const contributionProfit = attributedRevenue - totalProductCosts - totalOtherVariableCosts;
  const netProfitAfterAds = contributionProfit - advertisingSpend;
  const breakEvenCac = Math.max(0, contributionMarginPerOrder);

  const isAdSpendSustainable =
    confirmedOrders > 0 && advertisingSpend > 0 && sellingPrice > 0
      ? (customerAcquisitionCost ?? Infinity) <= contributionMarginPerOrder && netProfitAfterAds >= 0
      : null;

  const dropOffCount = hasConversations
    ? convDropOffCount
    : Math.max(0, totalMessages - confirmedOrders);
  const dropOffRate = totalMessages > 0 ? (dropOffCount / totalMessages) * 100 : null;

  return {
    sampleSize: conversations.length,
    usingManualTotals,
    hasData: totalMessages > 0 || confirmedOrders > 0 || advertisingSpend > 0,
    totalMessages,
    priceInquiries,
    productDetailInquiries,
    qualifiedLeads,
    salesConversations,
    lowIntentLeads,
    unqualifiedLeads,
    confirmedOrders,
    advertisingSpend,
    attributedRevenue,
    overallMessageToOrderRate,
    qualifiedLeadToOrderRate,
    leadToSaleConversionRate,
    costPerMessage,
    costPerQualifiedLead,
    customerAcquisitionCost,
    roas,
    grossMarginPerOrder,
    variableCostPerOrder,
    contributionMarginPerOrder,
    totalProductCosts,
    totalOtherVariableCosts,
    contributionProfit,
    netProfitAfterAds,
    breakEvenCac,
    isAdSpendSustainable,
    dropOffCount,
    dropOffRate,
    categoryCounts,
  };
}

/**
 * Module 03: Conversation Drop-off Analysis Report
 */
export function buildDropOffReport(conversations: ConversationRecord[]): DropOffReport {
  const stages: DropOffStage[] = [
    'AFTER_ASKING_PRICE',
    'AFTER_RECEIVING_PRICE',
    'AFTER_PRODUCT_DETAILS',
    'AFTER_DELIVERY_CHARGES',
    'AFTER_DELIVERY_TIME',
    'AFTER_PAYMENT_INSTRUCTIONS',
    'AFTER_DELAYED_RESPONSE',
    'AFTER_PURCHASE_INTENT',
  ];

  const counts = new Map<DropOffStage, number>();
  let totalDropped = 0;

  for (const rec of conversations) {
    if (rec.orderConfirmed) continue;
    totalDropped += 1;
    const stage = getEffectiveDropOff(rec);
    if (stage !== 'CONVERTED' && stage !== 'NONE') {
      counts.set(stage, (counts.get(stage) ?? 0) + 1);
    }
  }

  const totalEvaluated = conversations.length;
  const rows: DropOffStageRow[] = stages
    .map((stage) => {
      const count = counts.get(stage) ?? 0;
      const meta = DROP_OFF_STAGE_META[stage];
      return {
        stage,
        label: meta.label,
        count,
        percentage: totalEvaluated > 0 ? Number(((count / totalEvaluated) * 100).toFixed(1)) : 0,
        possibleReason: meta.reason,
        recommendedAction: meta.action,
      };
    })
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    totalEvaluated,
    totalDropped,
    rows,
    biggestBottleneck: rows[0] ?? null,
  };
}

/**
 * Module 05: Ad Creative Quality Intelligence (10-Point Evaluation + Price Mismatch Detection)
 */
export function evaluateAdCreativeQuality(
  input: CreativeAuditInput,
  metrics: LeadIntelligenceMetrics,
  conversations: ConversationRecord[]
): CreativeQualityReport {
  const combinedCopy = `${input.primaryText}\n${input.headline}\n${input.description}`.trim();
  if (!combinedCopy) {
    return {
      evaluatedAt: new Date().toISOString(),
      attractsBuyersOrCuriosity: 'not_evaluated',
      priceMismatchDetected: false,
      priceMismatchExplanation: 'Enter your active ad copy (Primary Text, Headline, Price, CTA) to run the 10-point creative audit.',
      criteria: [],
      recommendations: [],
    };
  }

  const lower = combinedCopy.toLowerCase();
  const hasPriceNumber = /(₹|rs\.?|inr|৳|bdt|\$|usd)\s*\d[\d,]*/i.test(combinedCopy) || (input.actualPrice > 0 && combinedCopy.includes(String(input.actualPrice)));
  const hasPriceRange = /(starting (at|from)|from\s*(₹|rs|৳|\$)|range|under\s*(₹|rs|৳|\$)|\d[\d,]*\s*[-–to]+\s*(₹|rs|৳|\$)?\d[\d,]*)/i.test(combinedCopy);
  const hasPremiumOrValueCue = /(premium|handcrafted|genuine|authentic|warranty|guarantee|certified|durable|save|years|quality|original|handmade|অরিজিনাল|গ্যারান্টি|প্রিমিয়াম|प्रीमियम|गारंटी|असली)/i.test(lower);
  const hasBenefits = /(benefit|helps you|designed for|perfect for|comfort|lightweight|waterproof|fast|easy|solve|result|সুবিধা|ফ্রি|বেস্ট|फायदे|बेस्ट)/i.test(lower);
  const hasSpecs = /(cm|inch|mm|kg|gram|litre|liter|gb|leather|cotton|silk|steel|battery|waterproof|size|weight|compartment|laptop|সাইজ|মাপ|साइज|लेदर|कॉटन)/i.test(lower);
  const hasDeliveryInfo = Boolean(input.deliveryInfo.trim()) || /(delivery|shipping|cod|cash on delivery|dispatch|days|pan india|home delivery|ডেলিভারি|হোম ডেলিভারি|डिलीवरी|कैश ऑन डिलीवरी)/i.test(lower);
  const hasOfferClarity = /(off|discount|free|bonus|limited|combo|flat|deal|offer|ছাড়|ফ্রি|অফার|छूट|फ्री|ऑफर)/i.test(lower);
  const hasBuyerQualifier = /(order now|shop now|buy now|book now|apply now|get quote|serious|professionals|for [a-z\s]{3,20}|যারা|অর্ডার করুন|কিনুন|ऑर्डर करें|खरीदें)/i.test(lower);
  const hasTargetRelevance = Boolean(input.targetAudience.trim()) && input.targetAudience.trim().length >= 6;
  const strongCta = ['Shop Now', 'Order Now', 'Book Now', 'Apply Now', 'Get Quote', 'Sign Up'].includes(input.callToAction);
  const genericMessageCta = /message|dm for|know more|learn more|send message/i.test(`${input.callToAction} ${input.description}`);

  const priceMismatchShare =
    conversations.length > 0 ? metrics.categoryCounts.PRICE_MISMATCH / conversations.length : 0;
  const highPriceNoAnchor = input.actualPrice >= 1500 && !hasPriceNumber && !hasPriceRange;
  const priceMismatchDetected =
    (highPriceNoAnchor && (priceMismatchShare >= 0.2 || conversations.length === 0)) ||
    (priceMismatchShare >= 0.25 && !hasPriceNumber);

  const currencySym = input.currency === 'INR' ? '₹' : input.currency === 'BDT' ? '৳' : '$';
  const priceMismatchExplanation = priceMismatchDetected
    ? `Your product "${input.productName || 'Product'}" is priced at ${currencySym}${input.actualPrice.toLocaleString()}, yet the ad copy hides the price/range${priceMismatchShare > 0 ? ` and ${(priceMismatchShare * 100).toFixed(0)}% of audited conversations dropped off due to price mismatch` : ''}. Without price or clear premium positioning in the ad, Meta optimizes for cheap curiosity clicks from lower-budget shoppers.`
    : hasPriceNumber || hasPriceRange
      ? 'Price visibility is present in the ad creative, helping pre-qualify buyers before they start a chat.'
      : 'No confirmed price mismatch from conversation data yet, though adding an indicative price or value anchor can further filter low-budget clicks.';

  const criteria: CreativeCriterionEvaluation[] = [
    {
      id: 'value_comm',
      criterion: '1. Product Value Communication',
      status: hasPremiumOrValueCue ? 'strong' : 'weak',
      finding: hasPremiumOrValueCue
        ? 'Ad communicates craftsmanship, trust, or distinct product value.'
        : 'Copy lacks clear justification for why the product is worth its asking price.',
      recommendation: 'Lead with tangible proof of quality (materials, warranty, longevity, or customer reviews).',
    },
    {
      id: 'price_visibility',
      criterion: '2. Product Price Visibility',
      status: hasPriceNumber ? 'strong' : hasPriceRange ? 'weak' : 'missing',
      finding: hasPriceNumber
        ? 'Explicit product price is visible in the ad.'
        : 'Exact product price is not stated in the ad copy.',
      recommendation: `State "${currencySym}${input.actualPrice > 0 ? input.actualPrice.toLocaleString() : 'Price'}" directly in the first 3 lines or on the image banner to filter out low-budget curiosity messages.`,
    },
    {
      id: 'price_range',
      criterion: '3. Price Range Communication',
      status: hasPriceRange || hasPriceNumber ? 'strong' : 'missing',
      finding: hasPriceRange || hasPriceNumber
        ? 'Shoppers receive pricing context before messaging.'
        : 'Neither exact price nor starting price range is communicated.',
      recommendation: 'If running multiple SKUs, add a clear starting price (e.g. "Starting at ...") so buyers self-qualify.',
    },
    {
      id: 'benefits',
      criterion: '4. Product Benefits',
      status: hasBenefits ? 'strong' : 'weak',
      finding: hasBenefits
        ? 'Clear customer benefits or outcomes appear in the copy.'
        : 'Copy focuses on generic announcement instead of concrete buyer benefits.',
      recommendation: 'List 3 crisp bullet benefits showing how the product solves an everyday problem.',
    },
    {
      id: 'specs',
      criterion: '5. Product Specifications',
      status: hasSpecs ? 'strong' : 'missing',
      finding: hasSpecs
        ? 'Specific material, size, or technical details are included.'
        : 'Missing core specs (size, material, capacity, warranty) which forces repetitive DM questions.',
      recommendation: 'Put the top 2–3 most frequently asked specs right in the ad body or carousel cards.',
    },
    {
      id: 'audience_relevance',
      criterion: '6. Target Customer Relevance',
      status: hasTargetRelevance && hasBuyerQualifier ? 'strong' : hasTargetRelevance ? 'weak' : 'missing',
      finding: hasTargetRelevance
        ? `Targeting defined (${input.targetAudience}), ${hasBuyerQualifier ? 'and copy calls out the ideal buyer.' : 'but ad copy does not explicitly call out who it is built for.'}`
        : 'Target customer profile is not clearly called out in the hook.',
      recommendation: 'Call out your exact buyer persona in line 1 so Meta’s creative-led retrieval targets buyers, not browsers.',
    },
    {
      id: 'intent_signals',
      criterion: '7. Purchase Intent Signals',
      status: hasBuyerQualifier && !genericMessageCta ? 'strong' : hasBuyerQualifier ? 'weak' : 'missing',
      finding: genericMessageCta
        ? 'Generic "DM for details / Know more" wording invites curiosity chats instead of purchase-ready buyers.'
        : hasBuyerQualifier
          ? 'Copy uses action-oriented purchase phrasing.'
          : 'Lacks a clear buyer-intent qualifier (ordering, stock, or checkout readiness).',
      recommendation: 'Replace "DM for price/details" with "Message to order your size/color" or direct checkout wording.',
    },
    {
      id: 'delivery_info',
      criterion: '8. Delivery Information',
      status: hasDeliveryInfo ? 'strong' : 'missing',
      finding: hasDeliveryInfo
        ? 'Delivery terms, shipping, or COD clarity is communicated.'
        : 'Shipping fees, COD rules, and delivery timeframe are missing from the ad.',
      recommendation: 'Mention delivery timeline and shipping/COD terms upfront to prevent post-chat delivery drop-offs.',
    },
    {
      id: 'offer_clarity',
      criterion: '9. Offer Clarity',
      status: hasOfferClarity ? 'strong' : 'weak',
      finding: hasOfferClarity
        ? 'Specific offer or value incentive is clearly highlighted.'
        : 'No clear purchase incentive, bundle, or risk-reversal guarantee is visible.',
      recommendation: 'Clarify the exact offer (warranty, easy exchange, free shipping threshold, or introductory offer).',
    },
    {
      id: 'cta_effectiveness',
      criterion: '10. CTA Effectiveness',
      status: strongCta ? 'strong' : 'weak',
      finding: strongCta
        ? `CTA "${input.callToAction}" signals commercial buying intent.`
        : `CTA "${input.callToAction || 'Send Message'}" encourages casual inquiries unless paired with price & specs.`,
      recommendation: 'Pair high-intent CTAs ("Order Now", "Shop Now", "Get Quote") with price-qualified messaging.',
    },
  ];

  const missingCount = criteria.filter((c) => c.status === 'missing').length;
  const weakCount = criteria.filter((c) => c.status === 'weak').length;

  let attractsBuyersOrCuriosity: CreativeQualityReport['attractsBuyersOrCuriosity'] = 'purchase_ready';
  if (priceMismatchDetected || missingCount >= 4) {
    attractsBuyersOrCuriosity = 'curiosity_heavy';
  } else if (missingCount >= 2 || weakCount >= 4) {
    attractsBuyersOrCuriosity = 'mixed';
  }

  const recommendations = criteria
    .filter((c) => c.status !== 'strong')
    .slice(0, 6)
    .map((c) => c.recommendation);

  return {
    evaluatedAt: new Date().toISOString(),
    attractsBuyersOrCuriosity,
    priceMismatchDetected,
    priceMismatchExplanation,
    criteria,
    recommendations,
  };
}

/**
 * Module 08: Intelligent Campaign Diagnosis Engine (runs BEFORE recommending campaign changes)
 */
export function runCampaignDiagnosis(
  metrics: LeadIntelligenceMetrics,
  dropOff: DropOffReport,
  creative: CreativeQualityReport
): DiagnosticFinding[] {
  const findings: DiagnosticFinding[] = [];
  if (!metrics.hasData) return findings;

  const qualifiedShare =
    metrics.totalMessages > 0 ? (metrics.qualifiedLeads / metrics.totalMessages) * 100 : 0;

  // Rule 1: High messages, low qualified leads
  if (metrics.totalMessages >= 5 && qualifiedShare < 25) {
    const overallStr = metrics.overallMessageToOrderRate !== null ? `${metrics.overallMessageToOrderRate.toFixed(2)}%` : 'N/A';
    const qualStr = metrics.qualifiedLeadToOrderRate !== null ? `${metrics.qualifiedLeadToOrderRate.toFixed(1)}%` : 'N/A';
    findings.push({
      id: 'diag_lead_quality_gap',
      severity: 'critical',
      title: 'High Message Volume, Low Lead Quality (Top-of-Funnel Mismatch)',
      evidence: `Only ${metrics.qualifiedLeads} of ${metrics.totalMessages} messages (${qualifiedShare.toFixed(1)}%) are High-Intent leads. Overall conversion is ${overallStr}, while Qualified Lead conversion is ${qualStr}.`,
      diagnosis:
        metrics.qualifiedLeadToOrderRate !== null && metrics.qualifiedLeadToOrderRate >= 25
          ? 'Your sales team is closing qualified leads well. The real bottleneck is ad creative messaging, missing price qualification, or overly broad audience targeting.'
          : 'Advertising is attracting curiosity clicks rather than buyers ready for your price point.',
      investigateFirst: 'Audit ad creative pricing clarity, product positioning, and audience quality before increasing budget.',
    });
  }

  // Rule 2: Qualified leads are strong, but confirmed orders are low
  if (
    metrics.qualifiedLeads >= 5 &&
    metrics.qualifiedLeadToOrderRate !== null &&
    metrics.qualifiedLeadToOrderRate < 20
  ) {
    findings.push({
      id: 'diag_sales_closing_gap',
      severity: 'critical',
      title: 'Qualified Leads Not Converting Into Confirmed Orders',
      evidence: `${metrics.qualifiedLeads} High-Intent leads generated only ${metrics.confirmedOrders} confirmed orders (${metrics.qualifiedLeadToOrderRate.toFixed(1)}% qualified conversion).`,
      diagnosis:
        'Ads are bringing purchase-ready buyers, but revenue is leaking inside chat handling, payment friction, or slow follow-up.',
      investigateFirst: 'Review sales chat scripts, response speed, payment instructions, and 24-hour follow-up workflow.',
    });
  }

  // Rule 3: Delivery charges / timeline drop-off
  const deliveryDrops =
    metrics.categoryCounts.DELIVERY_DROPOFF +
    (dropOff.rows.find((r) => r.stage === 'AFTER_DELIVERY_CHARGES')?.count ?? 0);
  if (
    metrics.sampleSize > 0 &&
    (metrics.categoryCounts.DELIVERY_DROPOFF / metrics.sampleSize >= 0.12 ||
      dropOff.biggestBottleneck?.stage === 'AFTER_DELIVERY_CHARGES' ||
      dropOff.biggestBottleneck?.stage === 'AFTER_DELIVERY_TIME')
  ) {
    findings.push({
      id: 'diag_delivery_dropoff',
      severity: 'warning',
      title: 'Delivery Charges or Timelines Causing Checkout Drop-off',
      evidence: `${metrics.categoryCounts.DELIVERY_DROPOFF} audited conversations (${((metrics.categoryCounts.DELIVERY_DROPOFF / metrics.sampleSize) * 100).toFixed(1)}%) stopped after delivery terms were shared.`,
      diagnosis:
        'Unexpected shipping fees or slow delivery windows are breaking buyer trust late in the conversation.',
      investigateFirst: 'Communicate shipping/COD policy upfront in ad creatives and consider bundling shipping into selling price.',
    });
  }

  // Rule 4: Repeated product detail questions / price mismatch
  const detailDrop = dropOff.rows.find((r) => r.stage === 'AFTER_PRODUCT_DETAILS');
  if (
    metrics.sampleSize > 0 &&
    detailDrop &&
    detailDrop.percentage >= 20
  ) {
    findings.push({
      id: 'diag_missing_product_details',
      severity: 'warning',
      title: 'Customers Repeatedly Asking Missing Product Details',
      evidence: `${detailDrop.count} conversations (${detailDrop.percentage}%) stalled after asking for basic product specifications.`,
      diagnosis:
        'Key product details (material, dimensions, usage, warranty) are absent from the advertisement, inflating manual chat workload.',
      investigateFirst: 'Add the top 3 recurring FAQ details directly onto the ad creative and instant greeting.',
    });
  }

  // Rule 5: CAC vs Contribution Margin sustainability
  if (metrics.isAdSpendSustainable === false && metrics.customerAcquisitionCost !== null) {
    findings.push({
      id: 'diag_unprofitable_cac',
      severity: 'critical',
      title: 'Unprofitable Acquisition Cost Relative to Contribution Margin',
      evidence: `Customer Acquisition Cost (${metrics.customerAcquisitionCost.toFixed(0)}) exceeds Contribution Margin per order (${metrics.contributionMarginPerOrder.toFixed(0)}). Net profit after ads is ${metrics.netProfitAfterAds.toFixed(0)} despite ROAS of ${metrics.roas ? `${metrics.roas.toFixed(2)}x` : 'N/A'}.`,
      diagnosis:
        'Revenue alone makes the campaign look active, but every acquired order is losing money once product, shipping, packaging, and gateway costs are deducted.',
      investigateFirst: 'Pause scaling immediately. Fix conversion drop-offs and creative price-qualification to bring CAC below Break-even CAC.',
    });
  } else if (metrics.isAdSpendSustainable === true) {
    findings.push({
      id: 'diag_sustainable_unit_econ',
      severity: 'healthy',
      title: 'Unit Economics Are Currently Sustainable',
      evidence: `CAC (${metrics.customerAcquisitionCost?.toFixed(0)}) is within Break-even CAC (${metrics.breakEvenCac.toFixed(0)}) with Net Profit After Ads of ${metrics.netProfitAfterAds.toFixed(0)}.`,
      diagnosis: 'Current contribution margin covers advertising acquisition costs with positive net profit.',
      investigateFirst: 'Maintain lead quality monitoring as you scale budget gradually (max 20% increments).',
    });
  }

  if (creative.priceMismatchDetected) {
    findings.push({
      id: 'diag_creative_price_mismatch',
      severity: 'warning',
      title: 'Creative Price & Positioning Mismatch Detected',
      evidence: creative.priceMismatchExplanation,
      diagnosis: 'Ad creative attracts price-sensitive curiosity traffic instead of buyers matching your actual price point.',
      investigateFirst: 'Add price anchor and stronger value proof in your primary ad creative.',
    });
  }

  return findings;
}

/**
 * Module 09: Prioritized Smart Recommendation Engine (requires explicit user approval)
 */
export function generateSmartRecommendations(
  metrics: LeadIntelligenceMetrics,
  diagnostics: DiagnosticFinding[],
  dropOff: DropOffReport,
  creative: CreativeQualityReport
): SmartRecommendation[] {
  const recs: SmartRecommendation[] = [];
  if (!metrics.hasData && creative.criteria.length === 0) return recs;

  const hasPriceMismatch =
    creative.priceMismatchDetected ||
    dropOff.biggestBottleneck?.stage === 'AFTER_RECEIVING_PRICE' ||
    (metrics.sampleSize > 0 && metrics.categoryCounts.PRICE_MISMATCH / metrics.sampleSize >= 0.2);

  if (hasPriceMismatch) {
    recs.push({
      id: 'rec_price_anchor',
      category: 'pricing_clarity',
      identifiedProblem: 'High volume of price-mismatch inquiries dropping off after learning product price',
      supportingData:
        metrics.sampleSize > 0
          ? `${metrics.categoryCounts.PRICE_MISMATCH} of ${metrics.sampleSize} audited chats (${((metrics.categoryCounts.PRICE_MISMATCH / metrics.sampleSize) * 100).toFixed(1)}%) ended due to price/budget mismatch.`
          : creative.priceMismatchExplanation,
      rootCauseHypothesis:
        'Ad creatives omit price range and premium value proof, causing Meta’s delivery algorithm to optimize for low-cost curiosity clickers outside your buyer budget.',
      recommendedSolution:
        'Add transparent price or starting price range directly inside the first 2 lines of Primary Text and on the visual banner, paired with clear value justification.',
      expectedImpact:
        'Lower total raw messages, but 30%–60% higher Qualified Lead ratio and lower Cost Per Acquired Customer.',
      priorityLevel: 'P1 - Critical',
      implementationSteps: [
        'Keep current campaign paused/unchanged until approved.',
        'Create a new ad variation displaying the exact price or starting range on the creative overlay.',
        'List 2 concrete value proofs (material, warranty, or authentic quality) right beside the price.',
        'Test the price-qualified ad against the existing ad for 5–7 days and compare Cost Per Qualified Lead.',
      ],
      requiresUserApproval: true,
    });
  }

  if (metrics.isAdSpendSustainable === false) {
    recs.push({
      id: 'rec_protect_margin',
      category: 'campaign_objective',
      identifiedProblem: 'Customer Acquisition Cost exceeds sustainable contribution margin',
      supportingData: `CAC is ${metrics.customerAcquisitionCost?.toFixed(0) ?? 'N/A'} vs Break-even CAC of ${metrics.breakEvenCac.toFixed(0)}; Net Profit After Ads is ${metrics.netProfitAfterAds.toFixed(0)}.`,
      rootCauseHypothesis:
        'Campaign is spending budget on low-intent conversations or optimizing for raw Messages instead of qualified purchase outcomes.',
      recommendedSolution:
        'Hold budget increases, reallocate spend strictly to the highest-converting ad creative, and test Sales / Purchase-optimized or Lead-qualified conversion objectives.',
      expectedImpact: 'Stops negative-margin ad spend and restores positive contribution profit per order.',
      priorityLevel: 'P1 - Critical',
      implementationSteps: [
        'Do not increase daily budget on unprofitable ad sets.',
        'Pause ads with the highest Price-Mismatch or Low-Intent share only after reviewing the Campaign Breakdown tab.',
        'Shift winning price-qualified creatives into a Sales or higher-intent qualification campaign.',
      ],
      requiresUserApproval: true,
    });
  }

  const deliveryRow =
    dropOff.rows.find((r) => r.stage === 'AFTER_DELIVERY_CHARGES') ??
    dropOff.rows.find((r) => r.stage === 'AFTER_DELIVERY_TIME');
  if (deliveryRow && deliveryRow.percentage >= 10) {
    recs.push({
      id: 'rec_delivery_clarity',
      category: 'delivery_communication',
      identifiedProblem: 'Buyers abandoning conversations after learning delivery charges or shipping timelines',
      supportingData: `${deliveryRow.count} conversations (${deliveryRow.percentage}%) dropped at stage: ${deliveryRow.label}.`,
      rootCauseHypothesis: 'Surprise shipping fees or unclear dispatch timelines create friction right before checkout.',
      recommendedSolution:
        'Communicate exact delivery timeframe and shipping/COD terms in the ad description and first automated chat message, or roll standard shipping into the product price.',
      expectedImpact: 'Reduces late-stage cart/chat abandonment and lifts Qualified Lead-to-Order conversion.',
      priorityLevel: 'P2 - High',
      implementationSteps: [
        'Add a single clear line in ad copy (e.g. "Pan-India Delivery in 3–5 Days | COD Available").',
        'Update WhatsApp/Messenger instant reply with transparent shipping & exchange policy.',
        'Evaluate free-shipping bundle threshold if contribution margin supports it.',
      ],
      requiresUserApproval: true,
    });
  }

  const slowReplyRow = dropOff.rows.find((r) => r.stage === 'AFTER_DELAYED_RESPONSE');
  if (slowReplyRow && slowReplyRow.count >= 2) {
    recs.push({
      id: 'rec_followup_speed',
      category: 'follow_up_timing',
      identifiedProblem: 'Warm buyers dropping off due to delayed business responses',
      supportingData: `${slowReplyRow.count} conversations (${slowReplyRow.percentage}%) went cold following slow reply times.`,
      rootCauseHypothesis: 'Meta ad buyers message multiple sellers; waiting >30 minutes sharply reduces closing probability.',
      recommendedSolution:
        'Set up instant automated qualification replies (Price + Top 3 Specs + Delivery + "Reply 1 to Order") and enforce a <10 minute human follow-up SLA.',
      expectedImpact: 'Immediate recovery of high-intent leads without spending an extra rupee on ads.',
      priorityLevel: 'P1 - Critical',
      implementationSteps: [
        'Configure Meta Ads Messaging Template with 3 quick-reply buttons (Price & Specs, Delivery Time, Place Order).',
        'Add a polite 4-hour and 24-hour follow-up message script for unanswered high-intent leads.',
      ],
      requiresUserApproval: true,
    });
  }

  if (
    metrics.qualifiedLeads >= 5 &&
    metrics.qualifiedLeadToOrderRate !== null &&
    metrics.qualifiedLeadToOrderRate < 25
  ) {
    recs.push({
      id: 'rec_sales_script',
      category: 'sales_script',
      identifiedProblem: 'Low closing rate among already-qualified High-Intent leads',
      supportingData: `${metrics.confirmedOrders} orders from ${metrics.qualifiedLeads} High-Intent leads (${metrics.qualifiedLeadToOrderRate.toFixed(1)}% conversion).`,
      rootCauseHypothesis: 'Sales conversations lack structured trust proof, payment reassurance, or direct order confirmation prompts.',
      recommendedSolution:
        'Standardize a 3-step closing script: confirm availability → share customer review photo + return policy → send 1-tap payment/COD confirmation prompt.',
      expectedImpact: 'Lifting qualified lead conversion from <20% toward 35%–40% cuts CAC nearly in half.',
      priorityLevel: 'P1 - Critical',
      implementationSteps: [
        'Audit 5 lost High-Intent conversations in the Conversation Audit tab.',
        'Send a single structured order summary message instead of fragmented multi-message replies.',
        'Include trust proof (verified customer photo + return/exchange assurance) before requesting prepaid payment.',
      ],
      requiresUserApproval: true,
    });
  }

  if (creative.attractsBuyersOrCuriosity === 'curiosity_heavy' && !hasPriceMismatch) {
    recs.push({
      id: 'rec_creative_upgrade',
      category: 'ad_creative',
      identifiedProblem: 'Ad creative currently attracts curiosity inquiries instead of purchase-ready buyers',
      supportingData: `${creative.criteria.filter((c) => c.status !== 'strong').length} of 10 creative quality signals are weak or missing.`,
      rootCauseHypothesis: 'Generic ad copy lacks buyer qualification, core specifications, and commercial CTA framing.',
      recommendedSolution:
        'Rewrite Primary Text and Headline with clear buyer callout, top 3 specs, transparent delivery terms, and an order-oriented CTA.',
      expectedImpact: 'Improves lead quality score and reduces wasted sales team time on non-buyers.',
      priorityLevel: 'P2 - High',
      implementationSteps: [
        'Review the 10-point Creative Quality Audit checklist.',
        'Add missing specs, value proof, and clear buyer CTA into a new ad variation.',
        'Run an A/B creative comparison before replacing the original ad.',
      ],
      requiresUserApproval: true,
    });
  }

  if (diagnostics.some((d) => d.id === 'diag_lead_quality_gap') && recs.length < 4) {
    recs.push({
      id: 'rec_lead_qualification',
      category: 'lead_qualification',
      identifiedProblem: 'Sales team spending time manually sorting unqualified messages',
      supportingData: `${metrics.unqualifiedLeads} of ${metrics.totalMessages} messages are unqualified or low-intent.`,
      rootCauseHypothesis: 'No upfront pre-qualification question in the Click-to-Message or Instant Form flow.',
      recommendedSolution:
        'Add 2 lightweight pre-qualification prompts (Preferred Variant/Need + Budget/Delivery City confirmation) in your messaging greeting or Instant Form.',
      expectedImpact: 'Filters low-intent clicks automatically and feeds stronger conversion signals back to Meta.',
      priorityLevel: 'P3 - Medium',
      implementationSteps: [
        'Open your Meta Ad level > Message Template > Edit.',
        'Replace generic "Is this available?" with buyer-intent prompts including product price/tier.',
      ],
      requiresUserApproval: true,
    });
  }

  const priorityRank: Record<SmartRecommendation['priorityLevel'], number> = {
    'P1 - Critical': 1,
    'P2 - High': 2,
    'P3 - Medium': 3,
  };
  return recs.sort((a, b) => priorityRank[a.priorityLevel] - priorityRank[b.priorityLevel]);
}

/**
 * Campaign-wise Lead Quality Breakdown strictly from real imported records
 */
export function buildCampaignBreakdown(conversations: ConversationRecord[]): CampaignQualityRow[] {
  const map = new Map<string, CampaignQualityRow>();

  for (const rec of conversations) {
    const key = rec.campaignName || 'Unassigned Campaign';
    const existing = map.get(key) ?? {
      campaignName: key,
      totalMessages: 0,
      highIntent: 0,
      mediumIntent: 0,
      lowIntentAndMismatch: 0,
      confirmedOrders: 0,
      qualifiedRate: 0,
      orderConversionRate: 0,
      revenue: 0,
    };

    const cat = getEffectiveCategory(rec);
    existing.totalMessages += 1;
    if (cat === 'HIGH_INTENT') existing.highIntent += 1;
    else if (cat === 'MEDIUM_INTENT') existing.mediumIntent += 1;
    else existing.lowIntentAndMismatch += 1;

    if (rec.orderConfirmed) {
      existing.confirmedOrders += 1;
      existing.revenue += rec.orderValue;
    }

    map.set(key, existing);
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      qualifiedRate: row.totalMessages > 0 ? Number(((row.highIntent / row.totalMessages) * 100).toFixed(1)) : 0,
      orderConversionRate:
        row.totalMessages > 0 ? Number(((row.confirmedOrders / row.totalMessages) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.qualifiedRate - a.qualifiedRate || b.confirmedOrders - a.confirmedOrders);
}

/**
 * Date-wise CAC Trend strictly proportional to actual imported conversation volume & user's entered Ad Spend
 */
export function buildCacTrend(
  conversations: ConversationRecord[],
  economics: UnitEconomicsInput
): CacTrendPoint[] {
  if (conversations.length === 0) return [];
  const totalConv = conversations.length;
  const totalSpend = Math.max(0, economics.advertisingSpend || 0);
  const byDate = new Map<string, { messages: number; qualified: number; orders: number; revenue: number }>();

  for (const rec of conversations) {
    const d = rec.date || 'Unknown';
    const curr = byDate.get(d) ?? { messages: 0, qualified: 0, orders: 0, revenue: 0 };
    curr.messages += 1;
    if (getEffectiveCategory(rec) === 'HIGH_INTENT') curr.qualified += 1;
    if (rec.orderConfirmed) {
      curr.orders += 1;
      curr.revenue += rec.orderValue > 0 ? rec.orderValue : economics.productSellingPrice;
    }
    byDate.set(d, curr);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, agg]) => {
      const estimatedSpend = totalConv > 0 ? (agg.messages / totalConv) * totalSpend : 0;
      return {
        date,
        messages: agg.messages,
        qualifiedLeads: agg.qualified,
        confirmedOrders: agg.orders,
        estimatedSpend: Number(estimatedSpend.toFixed(0)),
        cac: agg.orders > 0 && estimatedSpend > 0 ? Number((estimatedSpend / agg.orders).toFixed(0)) : null,
        revenue: Number(agg.revenue.toFixed(0)),
      };
    });
}

export function buildLeadIntelligenceSnapshot(
  conversations: ConversationRecord[],
  economics: UnitEconomicsInput,
  filters: LeadIntelligenceFilters,
  creativeReport: CreativeQualityReport | null
): LeadIntelligenceSnapshot {
  const filtered = filterConversations(conversations, filters);
  const metrics = computeFunnelAndProfitability(filtered, economics);
  const dropOff = buildDropOffReport(filtered);
  const fallbackCreative: CreativeQualityReport = creativeReport ?? {
    evaluatedAt: new Date().toISOString(),
    attractsBuyersOrCuriosity: 'not_evaluated',
    priceMismatchDetected: false,
    priceMismatchExplanation: '',
    criteria: [],
    recommendations: [],
  };
  const diagnostics = runCampaignDiagnosis(metrics, dropOff, fallbackCreative);
  const recommendations = generateSmartRecommendations(metrics, diagnostics, dropOff, fallbackCreative);
  const campaignBreakdown = buildCampaignBreakdown(filtered);

  const recommendedSampleNote =
    filtered.length === 0
      ? metrics.usingManualTotals
        ? 'Calculated from user-entered funnel & spend totals (0 individual chat transcripts imported yet).'
        : 'No conversation exports or campaign spend data imported yet.'
      : filtered.length < 40
        ? `Analyzed ${filtered.length} available conversations (recommended audit sample size is 40–60 conversations for higher statistical confidence).`
        : `Analyzed ${filtered.length} real conversations (meets the 40–60 conversation audit benchmark).`;

  return {
    sampleSize: filtered.length,
    recommendedSampleNote,
    filtersApplied: filters,
    metrics,
    biggestBottleneck: dropOff.biggestBottleneck,
    topDropOffs: dropOff.rows.slice(0, 5),
    campaignBreakdown,
    diagnostics,
    recommendations,
    creativeAuditSummary:
      creativeReport && creativeReport.criteria.length > 0
        ? {
            attractsBuyersOrCuriosity: creativeReport.attractsBuyersOrCuriosity,
            priceMismatchDetected: creativeReport.priceMismatchDetected,
            priceMismatchExplanation: creativeReport.priceMismatchExplanation,
            weakOrMissingCriteria: creativeReport.criteria
              .filter((c) => c.status !== 'strong')
              .map((c) => c.criterion),
          }
        : null,
  };
}
