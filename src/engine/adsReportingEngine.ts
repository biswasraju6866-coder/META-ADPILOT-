import type { CurrencyCode } from '../types/campaign';
import type {
  AdPerformanceVerdict,
  AdsReportRowInput,
  AdsReportSnapshotForChat,
  AdsReportSummary,
  AudienceUseCase,
  BillingEstimateResult,
  CustomAudienceBlueprint,
  CustomAudienceSourceId,
  EvaluatedAdRow,
} from '../types/metaSuite';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function parseNumericCell(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw
    .replace(/[₹৳$€¥,\s%]/g, '')
    .replace(/रू/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '—') return 0;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

/**
 * RFC-4180 aware CSV line splitter supporting quoted fields with commas.
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/\s+/g, ' ').trim());
  for (const cand of candidates) {
    const idx = normalized.findIndex((h) => h === cand || h.startsWith(`${cand} (`) || h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Parses real Meta Ads Reporting / Ads Manager CSV exports into normalized rows.
 * Handles currency-suffixed headers like "Amount spent (INR)" and missing optional columns.
 */
export function parseMetaAdsReportCsv(csvText: string): {
  rows: AdsReportRowInput[];
  warnings: string[];
  detectedCurrency: CurrencyCode | null;
} {
  const warnings: string[] = [];
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) {
    return {
      rows: [],
      warnings: ['CSV must include a header row and at least one ad data row.'],
      detectedCurrency: null,
    };
  }

  const headers = rawRows[0];
  let detectedCurrency: CurrencyCode | null = null;
  for (const h of headers) {
    const m = h.match(/\((INR|BDT|NPR|USD|EUR|JPY)\)/i);
    if (m) {
      detectedCurrency = m[1].toUpperCase() as CurrencyCode;
      break;
    }
  }

  const campaignIdx = findColumnIndex(headers, ['campaign name', 'campaign']);
  const adSetIdx = findColumnIndex(headers, ['ad set name', 'adset name', 'ad set']);
  const adIdx = findColumnIndex(headers, ['ad name', 'ad']);
  const spendIdx = findColumnIndex(headers, ['amount spent', 'spend', 'cost']);
  const impressionsIdx = findColumnIndex(headers, ['impressions']);
  const reachIdx = findColumnIndex(headers, ['reach']);
  const frequencyIdx = findColumnIndex(headers, ['frequency']);
  const linkClicksIdx = findColumnIndex(headers, ['link clicks', 'clicks (all)', 'clicks']);
  const resultsIdx = findColumnIndex(headers, [
    'results',
    'leads',
    'messaging conversations started',
    'purchases',
    'conversions',
  ]);
  const resultTypeIdx = findColumnIndex(headers, ['result indicator', 'result type']);
  const revenueIdx = findColumnIndex(headers, [
    'purchases conversion value',
    'conversion value',
    'revenue',
    'sales value',
  ]);

  if (spendIdx === -1 && impressionsIdx === -1 && resultsIdx === -1) {
    return {
      rows: [],
      warnings: [
        'Could not find standard Meta Ads columns (Amount spent, Impressions, Link clicks, Results). Download our template or export from Meta Ads Reporting with these columns enabled.',
      ],
      detectedCurrency,
    };
  }

  const parsedRows: AdsReportRowInput[] = [];

  for (let r = 1; r < rawRows.length; r++) {
    const cols = rawRows[r];
    const adNameRaw = adIdx !== -1 ? cols[adIdx] : '';
    const adSetRaw = adSetIdx !== -1 ? cols[adSetIdx] : '';
    const campaignRaw = campaignIdx !== -1 ? cols[campaignIdx] : '';

    // Skip Meta's bottom "All" / summary total row
    const combinedLabel = `${campaignRaw} ${adSetRaw} ${adNameRaw}`.trim().toLowerCase();
    if (
      combinedLabel === '' ||
      combinedLabel === 'all' ||
      combinedLabel === 'total' ||
      combinedLabel.startsWith('total ')
    ) {
      continue;
    }

    const amountSpent = spendIdx !== -1 ? parseNumericCell(cols[spendIdx]) : 0;
    const impressions = impressionsIdx !== -1 ? Math.round(parseNumericCell(cols[impressionsIdx])) : 0;
    const reach = reachIdx !== -1 ? Math.round(parseNumericCell(cols[reachIdx])) : 0;
    const linkClicks = linkClicksIdx !== -1 ? Math.round(parseNumericCell(cols[linkClicksIdx])) : 0;
    const results = resultsIdx !== -1 ? Math.round(parseNumericCell(cols[resultsIdx])) : 0;
    const revenue = revenueIdx !== -1 ? parseNumericCell(cols[revenueIdx]) : 0;
    const freqVal = frequencyIdx !== -1 ? parseNumericCell(cols[frequencyIdx]) : 0;
    const resultType = resultTypeIdx !== -1 && cols[resultTypeIdx] ? cols[resultTypeIdx] : 'Leads / Results';

    if (amountSpent === 0 && impressions === 0 && linkClicks === 0 && results === 0) {
      continue;
    }

    parsedRows.push({
      id: `rep_${Date.now()}_${r}`,
      campaignName: campaignRaw || 'Imported Campaign',
      adSetName: adSetRaw || 'Default Ad Set',
      adName: adNameRaw || adSetRaw || campaignRaw || `Ad Row #${r}`,
      amountSpent: round2(amountSpent),
      impressions,
      reach: reach > 0 ? reach : impressions,
      linkClicks,
      results,
      resultType,
      revenue: round2(revenue),
      frequency: freqVal > 0 ? round2(freqVal) : null,
    });
  }

  if (parsedRows.length === 0) {
    warnings.push('No active ad rows with spend or impressions were found in this CSV.');
  }

  return { rows: parsedRows, warnings, detectedCurrency };
}

/**
 * Generates a realistic Meta Ads Reporting CSV template matching exact Meta column names.
 */
export function generateMetaAdsReportTemplateCsv(currency: CurrencyCode = 'INR'): string {
  const header = [
    'Campaign name',
    'Ad set name',
    'Ad name',
    `Amount spent (${currency})`,
    'Impressions',
    'Reach',
    'Frequency',
    'Link clicks',
    'CTR (link click-through rate)',
    `CPC (cost per link click) (${currency})`,
    `CPM (cost per 1,000 impressions) (${currency})`,
    'Results',
    `Cost per result (${currency})`,
    'Result indicator',
    `Purchases conversion value (${currency})`,
  ].join(',');

  const sample1 = [
    'Leads_Kolkata_Main',
    'Kolkata_18_35_Broad',
    'Ad01_VideoHook_Offer',
    '1200',
    '14500',
    '10200',
    '1.42',
    '310',
    '2.14%',
    '3.87',
    '82.76',
    '42',
    '28.57',
    'Leads',
    '0',
  ].join(',');

  const sample2 = [
    'Leads_Kolkata_Main',
    'Kolkata_18_35_Broad',
    'Ad02_StaticBanner_Generic',
    '950',
    '11200',
    '3000',
    '3.73',
    '72',
    '0.64%',
    '13.19',
    '84.82',
    '5',
    '190.00',
    'Leads',
    '0',
  ].join(',');

  return `${header}\n${sample1}\n${sample2}\n`;
}

/**
 * Provides deterministic sample rows when a user explicitly clicks "Load Example Report" to test the analyzer.
 */
export function buildSampleMetaAdsReportRows(
  companyName: string,
  currency: CurrencyCode = 'INR'
): AdsReportRowInput[] {
  const brand = (companyName || 'MyBrand').trim().replace(/\s+/g, '');
  const mult =
    currency === 'USD' || currency === 'EUR'
      ? 0.02
      : currency === 'BDT'
        ? 1.4
        : currency === 'NPR'
          ? 1.6
          : currency === 'JPY'
            ? 2
            : 1;

  const s = (val: number) => round2(val * mult);

  return [
    {
      id: 'sample_ad_1',
      campaignName: `${brand}_Leads_Primary`,
      adSetName: 'Local_Broad_18_40',
      adName: 'Ad01_Reels_DirectOffer',
      amountSpent: s(1400),
      impressions: 18500,
      reach: 12400,
      linkClicks: 425,
      results: 48,
      resultType: 'Leads',
      revenue: s(12000),
      frequency: 1.49,
    },
    {
      id: 'sample_ad_2',
      campaignName: `${brand}_Leads_Primary`,
      adSetName: 'Local_Broad_18_40',
      adName: 'Ad02_Carousel_Proof',
      amountSpent: s(1100),
      impressions: 14800,
      reach: 9600,
      linkClicks: 290,
      results: 26,
      resultType: 'Leads',
      revenue: s(5200),
      frequency: 1.54,
    },
    {
      id: 'sample_ad_3',
      campaignName: `${brand}_Leads_Primary`,
      adSetName: 'Interest_Stack_Test',
      adName: 'Ad03_Static_OldDesign',
      amountSpent: s(1250),
      impressions: 13200,
      reach: 3400,
      linkClicks: 84,
      results: 6,
      resultType: 'Leads',
      revenue: 0,
      frequency: 3.88,
    },
    {
      id: 'sample_ad_4',
      campaignName: `${brand}_Leads_Primary`,
      adSetName: 'Interest_Stack_Test',
      adName: 'Ad04_HighClick_NoPrice',
      amountSpent: s(820),
      impressions: 11000,
      reach: 7800,
      linkClicks: 260,
      results: 4,
      resultType: 'Leads',
      revenue: 0,
      frequency: 1.41,
    },
  ];
}

function currencySymbol(code: CurrencyCode): string {
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return '₹';
}

/**
 * Pure deterministic performance analyzer for Meta Ads Reporting rows.
 * Classifies every ad into SCALE, MONITOR, REFRESH_CREATIVE, FIX_CONVERSION, or PAUSE
 * with concrete next actions in Bengali, Hindi, and English.
 */
export function analyzeAdsReportRows(
  rows: AdsReportRowInput[],
  currency: CurrencyCode,
  targetCpl?: number | null
): AdsReportSummary {
  const verdictCounts: Record<AdPerformanceVerdict, number> = {
    SCALE: 0,
    MONITOR: 0,
    REFRESH_CREATIVE: 0,
    FIX_CONVERSION: 0,
    PAUSE: 0,
  };

  if (rows.length === 0) {
    return {
      rowCount: 0,
      currency,
      targetCpl: targetCpl && targetCpl > 0 ? targetCpl : null,
      totalSpend: 0,
      totalImpressions: 0,
      totalReach: 0,
      totalLinkClicks: 0,
      totalResults: 0,
      totalRevenue: 0,
      avgCtr: null,
      avgCpc: null,
      avgCpm: null,
      avgCpl: null,
      avgFrequency: null,
      overallRoas: null,
      verdictCounts,
      bestAdName: null,
      bestAdCpl: null,
      worstAdName: null,
      worstAdSpend: null,
      evaluatedRows: [],
    };
  }

  let totalSpend = 0;
  let totalImpressions = 0;
  let totalReach = 0;
  let totalLinkClicks = 0;
  let totalResults = 0;
  let totalRevenue = 0;

  for (const r of rows) {
    totalSpend += Math.max(0, r.amountSpent);
    totalImpressions += Math.max(0, r.impressions);
    totalReach += Math.max(0, r.reach);
    totalLinkClicks += Math.max(0, r.linkClicks);
    totalResults += Math.max(0, r.results);
    totalRevenue += Math.max(0, r.revenue ?? 0);
  }

  const avgCtr = totalImpressions > 0 ? round2((totalLinkClicks / totalImpressions) * 100) : null;
  const avgCpc = totalLinkClicks > 0 ? round2(totalSpend / totalLinkClicks) : null;
  const avgCpm = totalImpressions > 0 ? round2((totalSpend / totalImpressions) * 1000) : null;
  const avgCpl = totalResults > 0 ? round2(totalSpend / totalResults) : null;
  const avgFrequency = totalReach > 0 ? round2(totalImpressions / totalReach) : null;
  const overallRoas = totalSpend > 0 && totalRevenue > 0 ? round2(totalRevenue / totalSpend) : null;

  const benchmarkCpl =
    targetCpl && targetCpl > 0 ? targetCpl : avgCpl && avgCpl > 0 ? avgCpl : null;
  const sym = currencySymbol(currency);

  const evaluatedRows: EvaluatedAdRow[] = rows.map((row) => {
    const ctr = row.impressions > 0 ? round2((row.linkClicks / row.impressions) * 100) : null;
    const cpc = row.linkClicks > 0 ? round2(row.amountSpent / row.linkClicks) : null;
    const cpm = row.impressions > 0 ? round2((row.amountSpent / row.impressions) * 1000) : null;
    const cpl = row.results > 0 ? round2(row.amountSpent / row.results) : null;
    const clickToResultRate =
      row.linkClicks > 0 ? round2((row.results / row.linkClicks) * 100) : null;
    const computedFrequency =
      row.frequency && row.frequency > 0
        ? round2(row.frequency)
        : row.reach > 0 && row.impressions > 0
          ? round2(row.impressions / row.reach)
          : null;
    const roas =
      row.amountSpent > 0 && (row.revenue ?? 0) > 0
        ? round2((row.revenue ?? 0) / row.amountSpent)
        : null;

    let verdict: AdPerformanceVerdict = 'MONITOR';
    let verdictReasonEn = 'Collecting enough spend & conversion signal — keep running cleanly.';
    let verdictReasonBn = 'অ্যাডটি এখনো ডেটা সংগ্রহ করছে — আরও ২–৩ দিন না ছুঁয়ে পর্যবেক্ষণ করুন।';
    let verdictReasonHi = 'ऐड अभी डेटा इकट्ठा कर रहा है — 2–3 दिन बिना छेड़े मॉनिटर करें।';
    let nextActionEn = 'Keep active without editing for 48–72 hours so Meta finishes learning.';
    let nextActionBn = 'আগামী ৪৮–৭২ ঘণ্টা এডিট না করে চালু রাখুন যাতে Meta লার্নিং শেষ করতে পারে।';
    let nextActionHi = '48–72 घंटे तक बिना एडिट किए चालू रखें ताकि Meta लर्निंग पूरी करे।';
    let whereInMeta = 'Ads Manager > Ads tab > Monitor Delivery & Cost per result';

    const highWasteZeroResults =
      row.results === 0 &&
      ((benchmarkCpl !== null && row.amountSpent >= benchmarkCpl * 1.8) ||
        (benchmarkCpl === null && row.amountSpent > 0 && row.impressions >= 3500));

    const severeHighCpl =
      cpl !== null && benchmarkCpl !== null && cpl >= benchmarkCpl * 1.75;

    const creativeFatigue =
      (computedFrequency !== null && computedFrequency >= 3.2) ||
      (ctr !== null && ctr < 0.9 && row.impressions >= 2000);

    const conversionLeak =
      ctr !== null &&
      ctr >= 1.5 &&
      row.linkClicks >= 40 &&
      (clickToResultRate === null || clickToResultRate < 3.5);

    const strongWinner =
      row.results >= 3 &&
      (benchmarkCpl === null || (cpl !== null && cpl <= benchmarkCpl * 1.05)) &&
      (ctr === null || ctr >= 1.2) &&
      (computedFrequency === null || computedFrequency < 3.2);

    if (highWasteZeroResults || (severeHighCpl && !creativeFatigue && !conversionLeak)) {
      verdict = 'PAUSE';
      verdictReasonEn =
        row.results === 0
          ? `Spent ${sym}${row.amountSpent} with 0 results — draining budget without conversions.`
          : `CPL (${sym}${cpl}) is far above benchmark (${sym}${benchmarkCpl}) — inefficient spend.`;
      verdictReasonBn =
        row.results === 0
          ? `${sym}${row.amountSpent} খরচ হয়েও ০টি রেজাল্ট — এই অ্যাডটি বাজেট নষ্ট করছে।`
          : `CPL (${sym}${cpl}) আপনার গড়/টার্গেট (${sym}${benchmarkCpl}) থেকে অনেক বেশি — খরচ বেশি পড়ছে।`;
      verdictReasonHi =
        row.results === 0
          ? `${sym}${row.amountSpent} खर्च होने पर भी 0 रिज़ल्ट — यह ऐड बजट बर्बाद कर रहा है।`
          : `CPL (${sym}${cpl}) आपके औसत/टारगेट (${sym}${benchmarkCpl}) से बहुत अधिक है।`;
      nextActionEn = `Turn OFF "${row.adName}" and shift its budget to your lowest-CPL winning ad.`;
      nextActionBn = `Ads Manager-এর Ads ট্যাবে গিয়ে "${row.adName}" বন্ধ (OFF) করুন এবং বাজেট উইনিং অ্যাডে দিন।`;
      nextActionHi = `Ads Manager के Ads टैब में जाकर "${row.adName}" को OFF करें और बजट विनिंग ऐड में लगाएं।`;
      whereInMeta = 'Ads Manager > Ads tab > Toggle Blue Switch OFF on this ad';
    } else if (creativeFatigue) {
      verdict = 'REFRESH_CREATIVE';
      verdictReasonEn =
        computedFrequency !== null && computedFrequency >= 3.2
          ? `Ad fatigue detected: Frequency is ${computedFrequency}x (same people seeing it repeatedly) and CTR is ${ctr ?? '—'}%.`
          : `Low Link CTR (${ctr}%) — your visual/video first 3-second hook is not stopping the scroll.`;
      verdictReasonBn =
        computedFrequency !== null && computedFrequency >= 3.2
          ? `অ্যাড ফ্যাটিগ (Ad Fatigue): Frequency ${computedFrequency}x হয়ে গেছে (একই মানুষ বারবার দেখছে) এবং CTR মাত্র ${ctr ?? '—'}%।`
          : `লিংক CTR খুব কম (${ctr}%) — ছবি বা ভিডিওর প্রথম ৩ সেকেন্ড মানুষের মনোযোগ আটকাতে পারছে না।`;
      verdictReasonHi =
        computedFrequency !== null && computedFrequency >= 3.2
          ? `ऐड फटीग (Ad Fatigue): Frequency ${computedFrequency}x हो गई है और CTR सिर्फ ${ctr ?? '—'}% है।`
          : `लिंक CTR कम (${ctr}%) है — इमेज/वीडियो का शुरुआती हुक ध्यान नहीं खींच पा रहा।`;
      nextActionEn =
        'Upload 2 fresh 9:16 Reels or new high-contrast offer banners inside this Ad Set; pause this fatigued creative once replacements run.';
      nextActionBn =
        'এই Ad Set-এ ২টি নতুন 9:16 Reels বা নতুন অফার ব্যানার যোগ করুন এবং পুরোনো ক্লান্ত অ্যাডটি বন্ধ করুন।';
      nextActionHi =
        'इस Ad Set में 2 नए 9:16 Reels या नए ऑफर बैनर जोड़ें और पुराने थके हुए ऐड को बंद करें।';
      whereInMeta = 'Ads Manager > Ad Set > + Create Ad (New Creative Variation)';
    } else if (conversionLeak) {
      verdict = 'FIX_CONVERSION';
      verdictReasonEn = `People click eagerly (CTR ${ctr}%, CPC ${sym}${cpc}), but only ${clickToResultRate}% convert — leak is on your Instant Form, WhatsApp greeting, or landing page.`;
      verdictReasonBn = `মানুষ আগ্রহ নিয়ে ক্লিক করছে (CTR ${ctr}%, CPC ${sym}${cpc}), কিন্তু মাত্র ${clickToResultRate}% লিড দিচ্ছে — সমস্যা ফর্ম, হোয়াটসঅ্যাপ বা অফার/দামের স্বচ্ছতায়।`;
      verdictReasonHi = `लोग क्लिक कर रहे हैं (CTR ${ctr}%, CPC ${sym}${cpc}), लेकिन केवल ${clickToResultRate}% ही लीड बन रहे हैं — समस्या फॉर्म, व्हाट्सऐप या प्राइस क्लैरिटी में है।`;
      nextActionEn =
        'Shorten Instant Form to 2–3 fields, state clear starting price/offer in the ad, and verify page/WhatsApp opens fast.';
      nextActionBn =
        'Instant Form-এ মাত্র ২–৩টি সহজ প্রশ্ন রাখুন, অ্যাড কপিতে পরিষ্কার দাম/অফার লিখুন এবং লিংক/হোয়াটসঅ্যাপ দ্রুত খুলছে কিনা যাচাই করুন।';
      nextActionHi =
        'Instant Form में सिर्फ 2–3 सवाल रखें, ऐड में साफ प्राइस/ऑफर लिखें और लैंडिंग पेज/व्हाट्सऐप स्पीड जांचें।';
      whereInMeta = 'Ads Manager > Ad level > Destination / Instant Form / Primary Text';
    } else if (strongWinner) {
      verdict = 'SCALE';
      verdictReasonEn = `Strong winner! Healthy CPL (${sym}${cpl}), solid CTR (${ctr ?? '—'}%), and fresh Frequency (${computedFrequency ?? '—'}x).`;
      verdictReasonBn = `দারুণ পারফরম্যান্স! কম CPL (${sym}${cpl}), ভালো CTR (${ctr ?? '—'}%) এবং ফ্রেশ Frequency (${computedFrequency ?? '—'}x)।`;
      verdictReasonHi = `बेहतरीन प्रदर्शन! कम CPL (${sym}${cpl}), अच्छा CTR (${ctr ?? '—'}%) और फ्रेश Frequency (${computedFrequency ?? '—'}x)।`;
      nextActionEn =
        'Scale budget gradually by +15% to +20% every 48–72 hours (never double overnight) and build a 1% Lookalike from its engagers.';
      nextActionBn =
        'প্রতি ৪৮–৭২ ঘণ্টা পর পর বাজেট ১৫–২০% করে ধীরে ধীরে বাড়ান (একদিনে দ্বিগুণ করবেন না) এবং এর অডিয়েন্স থেকে 1% Lookalike বানান।';
      nextActionHi =
        'हर 48–72 घंटे में बजट धीरे-धीरे 15–20% बढ़ाएं (एकदम दोगुना न करें) और इससे 1% Lookalike बनाएं।';
      whereInMeta = 'Ads Manager > Ad Set / Campaign Budget > Increase by 15–20%';
    }

    verdictCounts[verdict]++;

    return {
      ...row,
      ctr,
      cpc,
      cpm,
      cpl,
      clickToResultRate,
      computedFrequency,
      roas,
      verdict,
      verdictReasonEn,
      verdictReasonBn,
      verdictReasonHi,
      nextActionEn,
      nextActionBn,
      nextActionHi,
      whereInMeta,
    };
  });

  // Identify best (lowest CPL with >= 1 result) and worst (highest spend with PAUSE/high CPL)
  const withResults = evaluatedRows.filter((r) => r.cpl !== null && r.results > 0);
  withResults.sort((a, b) => (a.cpl ?? Infinity) - (b.cpl ?? Infinity));
  const bestRow = withResults[0] ?? null;

  const worstCandidates = [...evaluatedRows].sort((a, b) => {
    const scoreA = a.results === 0 ? a.amountSpent * 100 : (a.cpl ?? 0);
    const scoreB = b.results === 0 ? b.amountSpent * 100 : (b.cpl ?? 0);
    return scoreB - scoreA;
  });
  const worstRow =
    worstCandidates.length > 0 && worstCandidates[0].id !== bestRow?.id
      ? worstCandidates[0]
      : null;

  return {
    rowCount: evaluatedRows.length,
    currency,
    targetCpl: targetCpl && targetCpl > 0 ? targetCpl : null,
    totalSpend: round2(totalSpend),
    totalImpressions,
    totalReach,
    totalLinkClicks,
    totalResults,
    totalRevenue: round2(totalRevenue),
    avgCtr,
    avgCpc,
    avgCpm,
    avgCpl,
    avgFrequency,
    overallRoas,
    verdictCounts,
    bestAdName: bestRow?.adName ?? null,
    bestAdCpl: bestRow?.cpl ?? null,
    worstAdName: worstRow?.adName ?? null,
    worstAdSpend: worstRow?.amountSpent ?? null,
    evaluatedRows,
  };
}

export function buildAdsReportSnapshotForChat(summary: AdsReportSummary): AdsReportSnapshotForChat | null {
  if (summary.rowCount === 0) return null;
  return {
    rowCount: summary.rowCount,
    currency: summary.currency,
    totalSpend: summary.totalSpend,
    totalResults: summary.totalResults,
    avgCpc: summary.avgCpc,
    avgCpl: summary.avgCpl,
    avgCtr: summary.avgCtr,
    avgCpm: summary.avgCpm,
    bestAdName: summary.bestAdName,
    worstAdName: summary.worstAdName,
    verdictCounts: summary.verdictCounts,
    topRows: summary.evaluatedRows.slice(0, 8).map((r) => ({
      adName: r.adName,
      campaignName: r.campaignName,
      spend: r.amountSpent,
      results: r.results,
      cpc: r.cpc,
      cpl: r.cpl,
      ctr: r.ctr,
      frequency: r.computedFrequency,
      verdict: r.verdict,
    })),
  };
}

/**
 * Pure builder for copy-paste-ready Meta Custom Audience & Lookalike Audience blueprints.
 */
export function buildCustomAudienceBlueprint(params: {
  sourceId: CustomAudienceSourceId;
  companyName: string;
  retentionDays: number;
  useCase: AudienceUseCase;
  countryCode?: string;
}): CustomAudienceBlueprint {
  const brandSlug =
    (params.companyName || 'MyBrand')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 18) || 'MyBrand';
  const days = Math.max(1, Math.min(365, Math.round(params.retentionDays || 30)));
  const country = (params.countryCode || 'IN').toUpperCase();

  const useCaseSuffix =
    params.useCase === 'exclude_buyers'
      ? 'Exclude'
      : params.useCase === 'lookalike_seed'
        ? 'LALSeed'
        : 'Retarget';

  const configs: Record<
    CustomAudienceSourceId,
    {
      metaSourceLabel: string;
      shortCode: string;
      recommendedEvent: string;
      stepsEn: string[];
      stepsBn: string[];
      stepsHi: string[];
      mistakeEn: string;
      mistakeBn: string;
      mistakeHi: string;
    }
  > = {
    facebook_page: {
      metaSourceLabel: 'Meta Sources → Facebook Page',
      shortCode: 'FB_PageEngagers',
      recommendedEvent:
        params.useCase === 'retarget_warm'
          ? 'People who sent a message to your Page (or Everyone who engaged with your Page)'
          : 'Everyone who engaged with your Page',
      stepsEn: [
        'In Meta Ads Manager, click the 9-dot / 3-line "All tools" menu on the left and open "Audiences".',
        'Click the blue "Create audience" button → choose "Custom audience".',
        'Under "Meta sources", select "Facebook Page" and click "Next".',
        'Select your business Facebook Page in the "Source" dropdown.',
        `In "Events", pick "Everyone who engaged with your Page" (or "People who sent a message to your Page"). Set Retention to ${days} days.`,
        'Paste the Audience Name shown above, then click "Create audience".',
      ],
      stepsBn: [
        'Meta Ads Manager-এর বাম দিকে "All tools" (☰) মেনুতে ক্লিক করে "Audiences" খুলুন।',
        'নীল "Create audience" বাটনে ক্লিক করে "Custom audience" বেছে নিন।',
        '"Meta sources" সেকশন থেকে "Facebook Page" সিলেক্ট করে "Next" ক্লিক করুন।',
        '"Source" বক্সে আপনার ব্যবসার Facebook Page বেছে নিন।',
        `"Events"-এ "Everyone who engaged with your Page" (বা "People who sent a message to your Page") সিলেক্ট করুন এবং Retention বক্সে ${days} দিন দিন।`,
        'উপরের কপি-রেডি Audience Name পেস্ট করে "Create audience" বাটনে ক্লিক করুন।',
      ],
      stepsHi: [
        'Meta Ads Manager के बाएँ "All tools" (☰) मेनू में जाकर "Audiences" खोलें।',
        'नीले "Create audience" बटन पर क्लिक करके "Custom audience" चुनें।',
        '"Meta sources" में से "Facebook Page" चुनकर "Next" पर क्लिक करें।',
        '"Source" ड्रॉपडाउन में अपना बिज़नेस Facebook Page चुनें।',
        `"Events" में "Everyone who engaged with your Page" चुनें और Retention में ${days} दिन सेट करें।`,
        'ऊपर दिया गया Audience Name पेस्ट करें और "Create audience" पर क्लिक करें।',
      ],
      mistakeEn: 'Do not set 365 days for hot retargeting — people forget your ad after 14–30 days. Use 14–30 days for warm offers and 90–180 days for Lookalike seeds.',
      mistakeBn: 'রিটার্গেটিং-এর জন্য ৩৬৫ দিন দেবেন না—১৪–৩০ দিন পর মানুষ ভুলে যায়। ওয়ার্ম অফারের জন্য ১৪–৩০ দিন এবং Lookalike বানানোর জন্য ৯০–১৮০ দিন দিন।',
      mistakeHi: 'रीटार्गेटिंग के लिए 365 दिन न रखें—14–30 दिन सबसे अच्छे रहते हैं। Lookalike सीड के लिए 90–180 दिन चुनें।',
    },
    instagram_account: {
      metaSourceLabel: 'Meta Sources → Instagram account',
      shortCode: 'IG_Engagers',
      recommendedEvent: 'Everyone who engaged with this professional account',
      stepsEn: [
        'Open "All tools" (☰) → "Audiences" → blue "Create audience" → "Custom audience".',
        'Under "Meta sources", select "Instagram account" and click "Next".',
        'Pick your connected Instagram Professional/Business account.',
        `Set Events to "Everyone who engaged with this professional account" and Retention to ${days} days.`,
        'Paste the generated Audience Name and click "Create audience".',
      ],
      stepsBn: [
        '"All tools" (☰) → "Audiences" → নীল "Create audience" → "Custom audience"-এ যান।',
        '"Meta sources" থেকে "Instagram account" সিলেক্ট করে "Next" চাপুন।',
        'আপনার কানেক্ট করা Instagram Business অ্যাকাউন্টটি বেছে নিন।',
        `Events-এ "Everyone who engaged with this professional account" এবং Retention-এ ${days} দিন দিন।`,
        'উপরের Audience Name কপি করে বসিয়ে "Create audience" ক্লিক করুন।',
      ],
      stepsHi: [
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience" खोलें।',
        '"Meta sources" से "Instagram account" चुनें और "Next" करें।',
        'अपना कनेक्टेड Instagram Business अकाउंट चुनें।',
        `Events में "Everyone who engaged with this professional account" और Retention में ${days} दिन डालें।`,
        'Audience Name पेस्ट करके "Create audience" पर क्लिक करें।',
      ],
      mistakeEn: 'Ensure your Instagram account is switched to a Professional/Business account and linked to your Facebook Page first.',
      mistakeBn: 'Instagram অ্যাকাউন্টটি অবশ্যই Professional/Business মোডে এবং Facebook Page-এর সাথে লিংক করা থাকতে হবে।',
      mistakeHi: 'ध्यान रखें कि आपका Instagram अकाउंट Business मोड में हो और Facebook Page से जुड़ा हो।',
    },
    video_viewers: {
      metaSourceLabel: 'Meta Sources → Video',
      shortCode: 'Video_50pctViewers',
      recommendedEvent: 'People who have watched at least 50% of your video',
      stepsEn: [
        'Open "All tools" (☰) → "Audiences" → "Create audience" → "Custom audience".',
        'Under "Meta sources", choose "Video" and click "Next".',
        'In "Engagement", select "People who have watched at least 50% of your video" (high intent viewers).',
        'Click "Choose videos" → select your top Reels / Product Demo videos from your Facebook Page & Instagram.',
        `Set Retention to ${days} days, paste the Audience Name, and click "Create audience".`,
      ],
      stepsBn: [
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience"-এ ক্লিক করুন।',
        '"Meta sources" থেকে "Video" বেছে নিয়ে "Next" ক্লিক করুন।',
        '"Engagement" ড্রপডাউন থেকে "People who have watched at least 50% of your video" সিলেক্ট করুন।',
        '"Choose videos"-এ ক্লিক করে আপনার Facebook Page ও Instagram-এর সেরা প্রোডাক্ট/অফার ভিডিওগুলো টিক দিন।',
        `Retention ${days} দিন দিয়ে Audience Name পেস্ট করুন এবং "Create audience" চাপুন।`,
      ],
      stepsHi: [
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience" पर जाएं।',
        '"Meta sources" से "Video" चुनें और "Next" क्लिक करें।',
        '"Engagement" में "People who have watched at least 50% of your video" चुनें।',
        '"Choose videos" पर क्लिक करके अपने टॉप रील्स/वीडियो चुनें।',
        `Retention ${days} दिन सेट करें, Audience Name पेस्ट करें और "Create audience" पर क्लिक करें।`,
      ],
      mistakeEn: 'Avoid choosing "3-second video views" for retargeting — accidental scrollers count as 3-second views. Always use 50% or 75%!',
      mistakeBn: 'রিটার্গেটিং-এর জন্য কখনোই "3-second video views" নেবেন না—স্ক্রল করতে গিয়েও ৩ সেকেন্ড হয়ে যায়। সবসময় 50% বা 75% নিন!',
      mistakeHi: 'रीटार्गेटिंग के लिए "3-second video views" न चुनें—हमेशा 50% या 75% व्यूअर्स चुनें।',
    },
    lead_form: {
      metaSourceLabel: 'Meta Sources → Lead form',
      shortCode: 'LeadForm_Openers',
      recommendedEvent:
        params.useCase === 'exclude_buyers'
          ? 'People who opened and submitted form'
          : 'People who opened but didn\'t submit form',
      stepsEn: [
        'Open "All tools" (☰) → "Audiences" → "Create audience" → "Custom audience".',
        'Under "Meta sources", select "Lead form" and click "Next".',
        params.useCase === 'exclude_buyers'
          ? 'In Events, select "People who opened and submitted form" so you can EXCLUDE people who already applied/submitted.'
          : 'In Events, select "People who opened but didn\'t submit form" to win back almost-ready leads cheaply.',
        `Select your Facebook Page and active Instant Form(s). Set Retention to ${days} days.`,
        'Paste the Audience Name and click "Create audience".',
      ],
      stepsBn: [
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience"-এ যান।',
        '"Meta sources" থেকে "Lead form" সিলেক্ট করে "Next" ক্লিক করুন।',
        params.useCase === 'exclude_buyers'
          ? 'Events-এ "People who opened and submitted form" বেছে নিন যাতে যারা আগেই ফর্ম ভরেছে তাদের বাদ (Exclude) দেওয়া যায়।'
          : 'Events-এ "People who opened but didn\'t submit form" বেছে নিন—যারা ফর্ম খুলেও সাবমিট করেনি তাদের আবার অ্যাড দেখানোর জন্য।',
        `আপনার Facebook Page এবং চালু থাকা Instant Form সিলেক্ট করুন। Retention ${days} দিন দিন।`,
        'Audience Name পেস্ট করে "Create audience" বাটনে ক্লিক করুন।',
      ],
      stepsHi: [
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience" खोलें।',
        '"Meta sources" से "Lead form" चुनें और "Next" करें।',
        params.useCase === 'exclude_buyers'
          ? 'Events में "People who opened and submitted form" चुनें ताकि पहले से फॉर्म भर चुके लोगों को Exclude कर सकें।'
          : 'Events में "People who opened but didn\'t submit form" चुनें ताकि रुके हुए लीड्स को वापस ला सकें।',
        `अपना Page और Instant Form चुनें, Retention ${days} दिन रखें।`,
        'Audience Name पेस्ट करके "Create audience" पर क्लिक करें।',
      ],
      mistakeEn: 'Always exclude "People who opened and submitted form" in your main cold campaign so you never pay twice for the same lead.',
      mistakeBn: 'মূল ক্যাম্পেইনে "People who opened and submitted form" অডিয়েন্সকে Exclude না করলে একই মানুষ বারবার লিড দিয়ে আপনার টাকা নষ্ট করবে।',
      mistakeHi: 'मेन कैंपेन में फॉर्म भर चुके लोगों को Exclude ज़रूर करें वरना एक ही लीड पर बार-बार पैसा कटेगा।',
    },
    customer_list: {
      metaSourceLabel: 'Your Sources → Customer list',
      shortCode: 'CustomerList_Buyers',
      recommendedEvent: 'Upload CSV of real past buyers / WhatsApp orders (Phone with country code + Email)',
      stepsEn: [
        'Prepare a clean CSV spreadsheet with columns: phone (with country code like +9198... or +88017...), email, fn (First Name), ct (City).',
        'Open "All tools" (☰) → "Audiences" → "Create audience" → "Custom audience".',
        'Under "Your sources", select "Customer list" and click "Next".',
        'Choose "No" for customer value column (unless you have exact order totals), upload your CSV file, and map the columns.',
        'Paste the Audience Name, click "Import & Create" — Meta automatically hashes customer data for privacy.',
      ],
      stepsBn: [
        'একটি পরিষ্কার CSV ফাইল বানান যেখানে কলাম থাকবে: phone (কান্ট্রি কোডসহ যেমন +91... বা +880...), email, fn (নাম), ct (শহর)।',
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience"-এ যান।',
        '"Your sources" থেকে "Customer list" বেছে নিয়ে "Next" ক্লিক করুন।',
        'আপনার CSV ফাইল আপলোড করে কলামগুলো (Phone, Email, Name) ম্যাচ করান।',
        'Audience Name বসিয়ে "Import & Create" ক্লিক করুন—Meta স্বয়ংক্রিয়ভাবে ডেটা এনক্রিপ্ট করে নেবে।',
      ],
      stepsHi: [
        'एक साफ CSV फाइल बनाएं जिसमें कॉलम हों: phone (कंट्री कोड के साथ जैसे +91...), email, fn (नाम), ct (शहर)।',
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience" पर जाएं।',
        '"Your sources" में "Customer list" चुनकर "Next" करें।',
        'अपनी CSV फाइल अपलोड करें और Phone/Email कॉलम मैप करें।',
        'Audience Name पेस्ट करके "Import & Create" पर क्लिक करें।',
      ],
      mistakeEn: 'Always include the country code (+91, +880, +977, +1) on phone numbers — without it Meta match rate drops below 20%.',
      mistakeBn: 'ফোন নম্বরের আগে কান্ট্রি কোড (+91, +880, +977) না দিলে Meta ঠিকমতো ম্যাচ করতে পারে না।',
      mistakeHi: 'फ़ोन नंबर के आगे कंट्री कोड (+91, +880, +977) लगाना न भूलें वरना मैच रेट बहुत कम रहता है।',
    },
    website_pixel: {
      metaSourceLabel: 'Your Sources → Website (Meta Pixel / Dataset)',
      shortCode: 'Web_Visitors',
      recommendedEvent:
        params.useCase === 'exclude_buyers' ? 'Purchase (Completed Buyers)' : 'All website visitors (or AddToCart)',
      stepsEn: [
        'Verify your Meta Pixel / Dataset is active in Events Manager first.',
        'Open "All tools" (☰) → "Audiences" → "Create audience" → "Custom audience".',
        'Under "Your sources", select "Website" and click "Next".',
        `Choose your Pixel/Dataset, select Events ("${params.useCase === 'exclude_buyers' ? 'Purchase' : 'All website visitors'}"), and set Retention to ${days} days.`,
        'Paste the Audience Name and click "Create audience".',
      ],
      stepsBn: [
        'প্রথমে Events Manager-এ আপনার ওয়েবসাইটের Meta Pixel / Dataset চালু আছে কিনা নিশ্চিত করুন।',
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience"-এ যান।',
        '"Your sources" থেকে "Website" সিলেক্ট করে "Next" ক্লিক করুন।',
        `আপনার Pixel বেছে নিন, Event-এ "${params.useCase === 'exclude_buyers' ? 'Purchase' : 'All website visitors'}" দিন এবং Retention ${days} দিন সেট করুন।`,
        'Audience Name পেস্ট করে "Create audience" ক্লিক করুন।',
      ],
      stepsHi: [
        'पहले Events Manager में सुनिश्चित करें कि आपका Meta Pixel / Dataset एक्टिव है।',
        '"All tools" (☰) → "Audiences" → "Create audience" → "Custom audience" खोलें।',
        '"Your sources" में "Website" चुनें और "Next" करें।',
        `अपना Pixel चुनें, Event में "${params.useCase === 'exclude_buyers' ? 'Purchase' : 'All website visitors'}" और Retention ${days} दिन सेट करें।`,
        'Audience Name पेस्ट करके "Create audience" पर क्लिक करें।',
      ],
      mistakeEn: 'Do not create a Website Custom Audience if you have no website or Pixel — use Facebook Page Engagers + Video Viewers instead.',
      mistakeBn: 'আপনার ওয়েবসাইট বা Pixel না থাকলে এটি বানানোর দরকার নেই—তার বদলে Facebook Page Engagers ও Video Viewers ব্যবহার করুন।',
      mistakeHi: 'अगर आपकी वेबसाइट या Pixel नहीं है तो इसे छोड़ दें—Facebook Page Engagers और Video Viewers का उपयोग करें।',
    },
  };

  const cfg = configs[params.sourceId];
  const audienceName = `CA_${cfg.shortCode}_${days}D_${useCaseSuffix}_${brandSlug}`;
  const lookalikeName = `LAL_1pct_${country}_${cfg.shortCode}_${brandSlug}`;

  const howToUseInAdSetEn =
    params.useCase === 'exclude_buyers'
      ? 'Inside your main Cold Ad Set → Audience → Custom audiences → click "Exclude" and select this audience so you stop paying to show ads to existing customers.'
      : params.useCase === 'lookalike_seed'
        ? 'Once this audience has 100+ matched people, click "Create audience" → "Lookalike audience" → pick this Custom Audience as Source → Target Country → 1% size.'
        : 'Create a dedicated Retargeting Ad Set (15–20% of budget) → Audience → "Custom audiences" box → Include this audience and show them testimonials or a reminder offer.';

  const howToUseInAdSetBn =
    params.useCase === 'exclude_buyers'
      ? 'আপনার মূল Ad Set-এ গিয়ে Audience → Custom audiences → "Exclude" বাটনে ক্লিক করে এই অডিয়েন্সটি দিন, তাহলে আগের ক্রেতাদের কাছে অযথা অ্যাড যাবে না।'
      : params.useCase === 'lookalike_seed'
        ? 'এই অডিয়েন্সে অন্তত ১০০+ মানুষ জমলে "Create audience" → "Lookalike audience"-এ গিয়ে এটিকে Source হিসেবে দিন, দেশ বেছে নিন এবং Size 1% রাখুন।'
        : 'বাজেটের ১৫–২০% দিয়ে একটি আলাদা Retargeting Ad Set বানান → Audience → "Custom audiences" বক্সে এটি যোগ করে রিভিউ বা বিশেষ অফার দেখান।';

  const howToUseInAdSetHi =
    params.useCase === 'exclude_buyers'
      ? 'अपने मेन Ad Set में Audience → Custom audiences → "Exclude" में इस ऑडियंस को डालें ताकि पुराने ग्राहकों पर बजट बर्बाद न हो।'
      : params.useCase === 'lookalike_seed'
        ? '100+ लोग जुड़ने के बाद "Create audience" → "Lookalike audience" में इसे Source चुनें और साइज़ 1% रखें।'
        : 'बजट का 15–20% लगाकर अलग Retargeting Ad Set बनाएं और "Custom audiences" में इसे Include करके रिव्यू/ऑफर दिखाएं।';

  return {
    sourceId: params.sourceId,
    metaSourceLabel: cfg.metaSourceLabel,
    recommendedEvent: cfg.recommendedEvent,
    retentionDays: days,
    audienceName,
    lookalikeName,
    description: `${cfg.metaSourceLabel} · ${days}-day window · ${useCaseSuffix}`,
    whereInMeta: 'Meta Ads Manager > All tools (☰) > Audiences > Create audience > Custom audience',
    stepsEn: cfg.stepsEn,
    stepsBn: cfg.stepsBn,
    stepsHi: cfg.stepsHi,
    howToUseInAdSetEn,
    howToUseInAdSetBn,
    howToUseInAdSetHi,
    mistakeToAvoidEn: cfg.mistakeEn,
    mistakeToAvoidBn: cfg.mistakeBn,
    mistakeToAvoidHi: cfg.mistakeHi,
  };
}

/**
 * Pure calculator for Meta Billing & Payments funding, GST/VAT tax, and safe Account Spending Limit.
 */
export function computeBillingEstimate(params: {
  currency: CurrencyCode;
  dailyBudget: number;
  days: number;
  taxPercentOverride?: number | null;
}): BillingEstimateResult {
  const safeDaily = Math.max(0, Number.isFinite(params.dailyBudget) ? params.dailyBudget : 0);
  const safeDays = Math.max(1, Math.min(365, Math.round(params.days || 15)));

  const defaultTax =
    params.currency === 'INR' ? 18 : params.currency === 'BDT' ? 15 : 0;
  const taxPercent =
    params.taxPercentOverride !== undefined && params.taxPercentOverride !== null && Number.isFinite(params.taxPercentOverride)
      ? Math.max(0, Math.min(40, params.taxPercentOverride))
      : defaultTax;

  const adSpendSubtotal = round2(safeDaily * safeDays);
  const estimatedTax = round2((adSpendSubtotal * taxPercent) / 100);
  const totalFundingNeeded = round2(adSpendSubtotal + estimatedTax);
  // Safe account spending limit = exact planned spend + 10% headroom so Meta doesn't pause mid-day on the final day
  const recommendedSpendingLimit = round2(adSpendSubtotal * 1.1);
  // 3-day prepaid buffer so wallet never hits zero during Learning Phase
  const recommendedBufferAmount = round2(safeDaily * 3 * (1 + taxPercent / 100));

  return {
    currency: params.currency,
    dailyBudget: safeDaily,
    days: safeDays,
    adSpendSubtotal,
    taxPercent,
    estimatedTax,
    totalFundingNeeded,
    recommendedSpendingLimit,
    recommendedBufferAmount,
  };
}
