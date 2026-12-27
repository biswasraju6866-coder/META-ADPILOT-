import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign.ts';
import type { DailyMetricRequirement, DayStageDefinition } from '../types/postPublish.ts';

function pick(lang: GuideLanguage | undefined, bn: string, hi: string, en: string): string {
  if (lang === 'bn') return bn;
  if (lang === 'hi') return hi;
  return en;
}

function currencySymbol(currency?: string): string {
  if (currency === 'INR') return '₹';
  if (currency === 'BDT') return '৳';
  if (currency === 'USD') return '$';
  if (currency === 'EUR') return '€';
  if (currency === 'JPY') return '¥';
  return currency ? `${currency} ` : '';
}

export function getPrimaryResultLabel(
  goal: BusinessProfile['goal'],
  lang: GuideLanguage = 'en'
): {
  resultLabel: string;
  costLabel: string;
  qualityLabel: string;
  qualityPlaceholder: string;
} {
  switch (goal) {
    case 'messages':
      return {
        resultLabel: pick(
          lang,
          'মোট মেসেজ শুরু (Messaging Conversations)',
          'कुल मैसेज शुरू (Messaging Conversations)',
          'Messaging Conversations Started'
        ),
        costLabel: pick(
          lang,
          'প্রতি মেসেজের খরচ (Cost per Message)',
          'प्रति मैसेज खर्च (Cost per Message)',
          'Cost per Messaging Conversation'
        ),
        qualityLabel: pick(
          lang,
          'সত্যিকারের আগ্রহী / সিরিয়াস রিপ্লাই সংখ্যা',
          'असली / क्वालिफाइड रिप्लाई संख्या',
          'Serious / Qualified Replies'
        ),
        qualityPlaceholder: 'e.g. 6',
      };
    case 'leads':
      return {
        resultLabel: pick(lang, 'মোট লিড (Leads)', 'कुल लीड (Leads)', 'Total Leads'),
        costLabel: pick(lang, 'প্রতি লিডের খরচ (CPL)', 'प्रति लीड खर्च (CPL)', 'Cost per Lead (CPL)'),
        qualityLabel: pick(
          lang,
          'ফোন ধরা / কোয়ালিফায়েড লিড সংখ্যা',
          'क्वालिफाइड लीड সংখ্যা',
          'Qualified / Picked-up Leads'
        ),
        qualityPlaceholder: 'e.g. 5',
      };
    case 'sales':
      return {
        resultLabel: pick(lang, 'মোট অর্ডার / Purchases', 'कुल ऑर्डर / Purchases', 'Purchases / Orders'),
        costLabel: pick(
          lang,
          'প্রতি অর্ডারের খরচ (Cost per Purchase)',
          'प्रति ऑर्डर खर्च (CPP)',
          'Cost per Purchase'
        ),
        qualityLabel: pick(
          lang,
          'Add to Cart / Checkout সংখ্যা',
          'Add to Cart / Checkout संख्या',
          'Add to Cart / Initiate Checkout'
        ),
        qualityPlaceholder: 'e.g. 12',
      };
    case 'traffic':
      return {
        resultLabel: pick(lang, 'মোট Link Clicks', 'कुल Link Clicks', 'Link Clicks'),
        costLabel: pick(lang, 'প্রতি ক্লিকের খরচ (CPC)', 'प्रति क्लिक खर्च (CPC)', 'Cost per Link Click (CPC)'),
        qualityLabel: pick(
          lang,
          'Landing Page Views সংখ্যা',
          'Landing Page Views संख्या',
          'Landing Page Views'
        ),
        qualityPlaceholder: 'e.g. 85',
      };
    case 'app_installs':
      return {
        resultLabel: pick(lang, 'মোট App Installs', 'कुल App Installs', 'App Installs'),
        costLabel: pick(lang, 'প্রতি ইনস্টলের খরচ (CPI)', 'प्रति इंस्टॉल खर्च (CPI)', 'Cost per Install (CPI)'),
        qualityLabel: pick(lang, 'একটিভ সাইন-আপ সংখ্যা', 'सक्रिय साइन-अप संख्या', 'Active Sign-ups'),
        qualityPlaceholder: 'e.g. 18',
      };
    default:
      return {
        resultLabel: pick(lang, 'মোট Reach / ThruPlays', 'कुल Reach / ThruPlays', 'Reach / Video ThruPlays'),
        costLabel: pick(lang, 'Cost per 1,000 Reach / Result', 'Cost per 1,000 Reach', 'Cost per Result'),
        qualityLabel: pick(lang, '৫০%+ ভিডিও দেখা / পেজ এনগেজমেন্ট', '50%+ वीडियो व्यूज / एंगेजमेंट', '50% Video Views / Engagements'),
        qualityPlaceholder: 'e.g. 420',
      };
  }
}

export function buildDailyStageDefinitions(
  business: BusinessProfile,
  plan: CampaignPlan | null,
  lang: GuideLanguage = 'en'
): DayStageDefinition[] {
  const sym = currencySymbol(business.currency);
  const resMeta = getPrimaryResultLabel(business.goal, lang);
  const objName = plan?.objectiveStep?.recommendedObjective || business.goal.toUpperCase();
  const isSales = business.goal === 'sales';

  const deliveryReq: DailyMetricRequirement = {
    key: 'deliveryStatus',
    label: pick(lang, 'Delivery স্ট্যাটাস', 'Delivery स्टेटस', 'Delivery Status'),
    hint: pick(
      lang,
      'ক্যাম্পেইনটি কি চালু আছে নাকি Learning/Rejected দেখাচ্ছে?',
      'क्या कैंपेन Active है या Learning/Rejected?',
      'Check if Meta approved and is delivering the campaign.'
    ),
    whereInMeta: 'Campaigns tab → Delivery column',
    inputType: 'select',
    options: ['Active', 'Learning', 'Learning limited', 'In review', 'Rejected', 'No delivery / Error'],
    placeholder: 'Active',
    required: true,
  };

  const spendReq: DailyMetricRequirement = {
    key: 'amountSpent',
    label: pick(lang, `মোট খরচ (Amount Spent ${sym})`, `कुल खर्च (Amount Spent ${sym})`, `Amount Spent (${sym})`),
    hint: pick(lang, 'এই ক্যাম্পেইনে কত টাকা খরচ হয়েছে?', 'इस कैंपेन में कितना खर्च हुआ?', 'Exact spend shown for this campaign so far.'),
    whereInMeta: 'Campaigns tab → Amount spent',
    inputType: 'number',
    unit: sym.trim(),
    placeholder: String(Math.max(100, Math.round((business.dailyBudget || 500) * 0.8))),
    required: true,
  };

  const impressionsReq: DailyMetricRequirement = {
    key: 'impressions',
    label: pick(lang, 'Impressions (মোট ভিউ)', 'Impressions', 'Impressions'),
    hint: pick(lang, 'অ্যাড কতবার দেখানো হয়েছে', 'ऐड कितनी बार दिखाया गया', 'Total times your ad was shown.'),
    whereInMeta: 'Campaigns tab → Impressions',
    inputType: 'number',
    placeholder: 'e.g. 2400',
    required: true,
  };

  const reachReq: DailyMetricRequirement = {
    key: 'reach',
    label: pick(lang, 'Reach (মোট মানুষ)', 'Reach', 'Reach'),
    hint: pick(lang, 'কতজন আলাদা মানুষ অ্যাডটি দেখেছে', 'कितने अलग लोगों ने ऐड देखा', 'Unique people who saw your ad.'),
    whereInMeta: 'Campaigns tab → Reach',
    inputType: 'number',
    placeholder: 'e.g. 2100',
    required: false,
  };

  const cpmReq: DailyMetricRequirement = {
    key: 'cpm',
    label: `CPM (${sym}/1000)`,
    hint: pick(lang, '১,০০০ ইম্প্রেশনের খরচ', '1,000 इम्प्रेशन का खर्च', 'Cost per 1,000 impressions.'),
    whereInMeta: 'Columns: Performance → CPM',
    inputType: 'number',
    unit: sym.trim(),
    placeholder: 'e.g. 85',
    required: false,
  };

  const ctrReq: DailyMetricRequirement = {
    key: 'ctr',
    label: 'Link CTR (%)',
    hint: pick(lang, 'দেখার পর কত % মানুষ ক্লিক করেছে', 'कितने % लोगों ने क्लिक किया', 'Percentage of viewers who clicked your link/button.'),
    whereInMeta: 'Columns: Performance → CTR (link click-through rate)',
    inputType: 'number',
    unit: '%',
    placeholder: 'e.g. 1.65',
    required: false,
  };

  const clicksReq: DailyMetricRequirement = {
    key: 'linkClicks',
    label: 'Link Clicks',
    hint: pick(lang, 'মোট লিংক বা বাটন ক্লিক', 'कुल लिंक क्लिक', 'Clicks on your ad button or link.'),
    whereInMeta: 'Columns: Performance → Link clicks',
    inputType: 'number',
    placeholder: 'e.g. 42',
    required: false,
  };

  const cpcReq: DailyMetricRequirement = {
    key: 'cpc',
    label: `CPC (${sym})`,
    hint: pick(lang, 'প্রতিটি ক্লিকের গড় খরচ', 'प्रति क्लिक औसत खर्च', 'Average cost per link click.'),
    whereInMeta: 'Columns: Performance → CPC (cost per link click)',
    inputType: 'number',
    unit: sym.trim(),
    placeholder: 'e.g. 6.5',
    required: false,
  };

  const freqReq: DailyMetricRequirement = {
    key: 'frequency',
    label: 'Frequency',
    hint: pick(lang, 'একজন মানুষ গড়ে কতবার অ্যাডটি দেখেছে', 'एक व्यक्ति ने औसतन कितनी बार ऐड देखा', 'Avg times each person saw your ad (>2.8 warns fatigue).'),
    whereInMeta: 'Columns: Performance → Frequency',
    inputType: 'number',
    placeholder: 'e.g. 1.35',
    required: false,
  };

  const resultsReq: DailyMetricRequirement = {
    key: 'results',
    label: resMeta.resultLabel,
    hint: pick(
      lang,
      `এই ${objName} ক্যাম্পেইনের মূল রেজাল্ট সংখ্যা`,
      `इस ${objName} कैंपेन का मुख्य रिज़ल्ट`,
      `Primary result count for your ${objName} campaign.`
    ),
    whereInMeta: 'Campaigns tab → Results',
    inputType: 'number',
    placeholder: 'e.g. 9',
    required: true,
  };

  const costPerResultReq: DailyMetricRequirement = {
    key: 'costPerResult',
    label: `${resMeta.costLabel} (${sym})`,
    hint: pick(lang, 'প্রতি রেজাল্টে কত খরচ হচ্ছে', 'प्रति रिज़ल्ट कितना खर्च आ रहा है', 'Cost per primary result from Meta Ads Manager.'),
    whereInMeta: 'Campaigns tab → Cost per result',
    inputType: 'number',
    unit: sym.trim(),
    placeholder: 'e.g. 48',
    required: false,
  };

  const qualityReq: DailyMetricRequirement = {
    key: 'qualityCount',
    label: resMeta.qualityLabel,
    hint: pick(
      lang,
      'সস্তা লিড নয় — আসল কাজের কাস্টমার কতজন?',
      'सस्ती लीड नहीं — असल क्वालिटी ग्राहक कितने?',
      'Real intent / serious buyers (crucial to avoid junk leads).'
    ),
    whereInMeta: 'Your Inbox / CRM / Call sheet',
    inputType: 'number',
    placeholder: resMeta.qualityPlaceholder,
    required: false,
  };

  const revenueReq: DailyMetricRequirement = {
    key: 'revenue',
    label: pick(lang, `মোট বিক্রি / Revenue (${sym})`, `कुल बिक्री / Revenue (${sym})`, `Revenue / Sales (${sym})`),
    hint: pick(lang, 'এই ক্যাম্পেইন থেকে কত টাকার অর্ডার এসেছে', 'इस कैंपेन से कितनी बिक्री हुई', 'Total sales value generated from this campaign.'),
    whereInMeta: 'Ads Manager / Order register',
    inputType: 'number',
    unit: sym.trim(),
    placeholder: 'e.g. 4500',
    required: isSales,
  };

  const bestAdReq: DailyMetricRequirement = {
    key: 'bestAdName',
    label: pick(lang, 'সেরা অ্যাডের নাম (Winning Ad)', 'सबसे अच्छा ऐड (Winning Ad)', 'Best Performing Ad Name'),
    hint: pick(lang, 'Ads ট্যাবে সবচেয়ে কম খরচে কোন অ্যাডটি রেজাল্ট দিচ্ছে?', 'Ads टैब में सबसे अच्छा कौन सा ऐड चल रहा है?', 'Check Ads tab: which creative got cheapest results or best CTR?'),
    whereInMeta: 'Ads tab → Sort by Cost per result / Results',
    inputType: 'text',
    placeholder: 'e.g. Ad01_HookReel_9x16',
    required: false,
  };

  const worstAdReq: DailyMetricRequirement = {
    key: 'worstAdName',
    label: pick(lang, 'দুর্বল অ্যাডের নাম (Spending / No Result)', 'कमज़ोर ऐड (Worst Ad)', 'Weakest / Wasting Ad Name'),
    hint: pick(lang, 'যে অ্যাড টাকা কাটছে কিন্তু রেজাল্ট দিচ্ছে না', 'जो ऐड खर्च कर रहा है पर रिज़ल्ट नहीं दे रहा', 'Check Ads tab: which creative spent budget with poor/zero results?'),
    whereInMeta: 'Ads tab → Sort by Amount spent',
    inputType: 'text',
    placeholder: 'e.g. Ad03_ProofCard_1x1',
    required: false,
  };

  return [
    {
      dayNumber: 1,
      id: 'day_1',
      title: pick(
        lang,
        'দিন ১ — ডেলিভারি ও প্রাথমিক হুক চেক',
        'दिन 1 — डिलीवरी और शुरुआती हुक चेक',
        'Day 1 — Delivery & Hook Check'
      ),
      shortLabel: pick(lang, 'দিন ১', 'दिन 1', 'Day 1'),
      goalHeadline: pick(
        lang,
        'আজ শুধু দেখব আপনার ক্যাম্পেইন ঠিকমতো চালু হয়েছে কি না এবং মানুষ অ্যাড দেখছে কি না।',
        'आज सिर्फ जाँचेंगे कि कैंपेन ठीक से चल रहा है और लोग ऐड देख रहे हैं या नहीं।',
        'Today we verify delivery, approval, spend pacing, and early hook impressions.'
      ),
      waitingMessage: pick(
        lang,
        'Meta-র Learning Phase চলছে — আজকের এই ডেটা দিন, আমি বলব অপেক্ষা করবেন নাকি কোনো জরুরি সমস্যা আছে।',
        'Meta का Learning Phase चल रहा है — आज का डेटा दें, मैं बताऊँगा इंतज़ार करना है या कोई समस्या है।',
        'Meta is learning who responds. Give me Day 1 delivery numbers so I can confirm everything is healthy.'
      ),
      dontDoYet: pick(
        lang,
        'সতর্কতা: Rejected বা খরচ বন্ধ না হলে আজ বাজেট বা অডিয়েন্স এডিট করবেন না।',
        'चेतावनी: जब तक डिलीवरी बंद या Rejected न हो, आज बजट या ऑडियंस न बदलें।',
        'Do NOT edit budget or targeting on Day 1 unless delivery is broken or rejected.'
      ),
      requirements: [deliveryReq, spendReq, impressionsReq, reachReq, cpmReq, ctrReq, resultsReq],
    },
    {
      dayNumber: 2,
      id: 'day_2',
      title: pick(
        lang,
        'দিন ২ — ক্লিক, খরচ ও প্রাথমিক রেজাল্ট চেক',
        'दिन 2 — क्लिक, खर्च और शुरुआती रिज़ल्ट चेक',
        'Day 2 — Click Signal & Early Cost Check'
      ),
      shortLabel: pick(lang, 'দিন ২', 'दिन 2', 'Day 2'),
      goalHeadline: pick(
        lang,
        'আজ ৪৮ ঘণ্টার ডেটা চাই — কোন ক্যাম্পেইনে ক্লিক ভালো আসছে এবং লিড/মেসেজের মান কেমন।',
        'आज 48 घंटे का डेटा दें — किस कैंपेन में अच्छे क्लिक और रिज़ल्ट आ रहे हैं।',
        'Give me your 48-hour metrics per campaign so I can spot click quality and early cost trends.'
      ),
      waitingMessage: pick(
        lang,
        'দ্বিতীয় দিন হলো! নিচের ডেটাগুলো দিলেই আমি প্রতিটি ক্যাম্পেইন আলাদাভাবে বিশ্লেষণ করব।',
        'आज दूसरा दिन है! नीचे डेटा डालते ही मैं हर कैंपेन का अलग विश्लेषण करूँगा।',
        'Day 2 check-in is open! Enter each campaign’s numbers so I can diagnose early trends.'
      ),
      dontDoYet: pick(
        lang,
        'সতর্কতা: শুধু চরম ব্যয় অপচয় ছাড়া এখনো পুরো ক্যাম্পেইন বন্ধ করবেন না।',
        'चेतावनी: बहुत ज़्यादा खर्च बर्बादी के बिना अभी पूरा कैंपेन बंद न करें।',
        'Avoid killing healthy ad sets early — only intervene on extreme overspend or zero clicks.'
      ),
      requirements: [deliveryReq, spendReq, clicksReq, ctrReq, cpcReq, freqReq, resultsReq, costPerResultReq, qualityReq],
    },
    {
      dayNumber: 3,
      id: 'day_3',
      title: pick(
        lang,
        'দিন ৩ — ৭২ ঘণ্টার ডিসিশন ডে (কোন অ্যাড রাখবেন / বন্ধ করবেন)',
        'दिन 3 — 72 घंटे का डिसीजन डे (रखें / बंद करें / बदलें)',
        'Day 3 — 72-Hour Decision Day'
      ),
      shortLabel: pick(lang, 'দিন ৩', 'दिन 3', 'Day 3'),
      goalHeadline: pick(
        lang,
        'আজ আসল সিদ্ধান্তের দিন! প্রতিটি ক্যাম্পেইনের রেজাল্ট ও সেরা/দুর্বল অ্যাডের নাম দিন — আমি বলে দেব কোথায় কী বদলাবেন বা নতুন সেটআপ বানাবেন।',
        'आज असली फ़ैसले का दिन है! हर कैंपेन का रिज़ल्ट और बेस्ट/वर्स्ट ऐड बताएं — मैं एक्शन प्लान दूँगा।',
        'Major optimization checkpoint! Share campaign results and best/worst ads for exact keep, pause, scale, or relaunch advice.'
      ),
      waitingMessage: pick(
        lang,
        'তিন দিন সম্পূর্ণ! এখন যথেষ্ট ডেটা আছে — ডেটা দিলেই প্রতিটি ক্যাম্পেইনের জন্য পরিষ্কার সাজেশন ও দরকার হলে নতুন সেটআপ তৈরি করে দেব।',
        'तीन दिन पूरे! अब सही डेटा है — मैं हर कैंपेन के लिए साफ़ सुझाव और ज़रूरत होने पर नया सेटअप बना दूँगा।',
        '72 hours complete! Share your metrics so I can tell you exactly what to change per campaign—or build your new setup.'
      ),
      dontDoYet: pick(
        lang,
        'টিপস: একসাথে বাজেট ২০%-এর বেশি বাড়াবেন না যাতে Learning reset না হয়।',
        'टिप: एक बार में बजट 20% से ज़्यादा न बढ़ाएँ।',
        'Tip: Scale winning campaigns/ad sets by 15–20% max at a time so learning stays stable.'
      ),
      requirements: [
        deliveryReq,
        spendReq,
        impressionsReq,
        ctrReq,
        cpcReq,
        freqReq,
        resultsReq,
        costPerResultReq,
        qualityReq,
        ...(isSales ? [revenueReq] : []),
        bestAdReq,
        worstAdReq,
      ],
    },
    {
      dayNumber: 4,
      id: 'day_4',
      title: pick(
        lang,
        'দিন ৪ — কনসিসটেন্সি ও খরচ ট্রেন্ড চেক',
        'दिन 4 — कंसिस्टेंसी और खर्च ट्रेंड चेक',
        'Day 4 — Consistency & Trend Check'
      ),
      shortLabel: pick(lang, 'দিন ৪', 'दिन 4', 'Day 4'),
      goalHeadline: pick(
        lang,
        'দিন ৩-এর পরিবর্তনের পর খরচ কমছে কি না এবং রেজাল্ট স্থিতিশীল হচ্ছে কি না তা দেখব।',
        'जाँचेंगे कि दिन 3 के बदलाव के बाद खर्च कम हो रहा है और रिज़ल्ट स्थिर है या नहीं।',
        'Verify whether your Day 3 adjustments stabilized costs, CTR, and lead/order quality.'
      ),
      waitingMessage: pick(
        lang,
        'চতুর্থ দিন হলো! দিন ১, ২ ও ৩-এর সাথে মিলিয়ে আজকের ডেটা বিশ্লেষণ করব।',
        'चौथा दिन है! दिन 1, 2 और 3 के साथ मिलाकर आज का डेटा विश्लेषण करूँगा।',
        'Day 4 check-in! I will compare today’s report against saved Day 1, 2 & 3 data to spot real trends.'
      ),
      dontDoYet: pick(
        lang,
        'টিপস: দিন ৩-এ কোনো পরিবর্তন করলে নতুন Learning স্থির হতে অন্তত ২৪ ঘণ্টা সময় দিন।',
        'टिप: दिन 3 के बदलाव को स्थिर होने के लिए 24 घंटे दें।',
        'Give any Day 3 edits at least 24 hours to settle before making another change.'
      ),
      requirements: [spendReq, impressionsReq, ctrReq, cpcReq, freqReq, resultsReq, costPerResultReq, qualityReq, ...(isSales ? [revenueReq] : []), bestAdReq, worstAdReq],
    },
    {
      dayNumber: 5,
      id: 'day_5',
      title: pick(
        lang,
        'দিন ৫ — স্কেলিং ও ক্রিয়েটিভ ফ্যাটিগ চেক',
        'दिन 5 — स्केलिंग और क्रिएटिव फ़ैटीग चेक',
        'Day 5 — Scaling & Fatigue Check'
      ),
      shortLabel: pick(lang, 'দিন ৫', 'दिन 5', 'Day 5'),
      goalHeadline: pick(
        lang,
        'Frequency বেড়েছে কি না এবং উইনিং অ্যাডের খরচ স্থিতিশীল আছে কি না তা যাচাই করব।',
        'जाँचेंगे कि Frequency बढ़ी है या नहीं और विनिंग ऐड का खर्च स्थिर है या नहीं।',
        'Check for creative fatigue, frequency spikes, and whether winning campaigns are ready to scale.'
      ),
      waitingMessage: pick(
        lang,
        '৫ম দিনের আপডেট দিন — কোন ক্যাম্পেইন স্কেল করবেন আর কোনটির নতুন ক্রিয়েটিভ দরকার তা বলে দেব।',
        '5वें दिन का अपडेट दें — बताएँगे किसे स्केल करना है और किसे नया क्रिएटिव चाहिए।',
        'Day 5 check-in: Let’s verify stability, fatigue, and scale readiness.'
      ),
      dontDoYet: pick(
        lang,
        'টিপস: Frequency ২.৮-এর ওপরে উঠলে ও খরচ বাড়লে নতুন ক্রিয়েটিভ সেটআপ করুন।',
        'टिप: Frequency 2.8 से ज़्यादा हो तो नया क्रिएटिव डालें।',
        'If Frequency climbs past 2.8 and CPL rises, rotate fresh hooks instead of raising spend.'
      ),
      requirements: [spendReq, ctrReq, cpcReq, freqReq, resultsReq, costPerResultReq, qualityReq, ...(isSales ? [revenueReq] : []), bestAdReq, worstAdReq],
    },
    {
      dayNumber: 7,
      id: 'day_7',
      title: pick(
        lang,
        'দিন ৭ — সাপ্তাহিক প্রফিট রিভিউ ও নতুন ক্যাম্পেইন সেটআপ',
        'दिन 7 — साप्ताहिक प्रॉफ़िट रिव्यू और नया सेटअप',
        'Day 7 — Weekly Review & Full Relaunch'
      ),
      shortLabel: pick(lang, 'দিন ৭+', 'दिन 7+', 'Day 7+'),
      goalHeadline: pick(
        lang,
        'পুরো ৭ দিনের ফলাফল দেখে আমি আপনাকে নতুন ও আরও শক্তিশালী ক্যাম্পেইন সেটআপ তৈরি করে দেব।',
        'पूरे 7 दिन के रिज़ल्ट देखकर मैं नया और बेहतर कैंपेन सेटअप तैयार कर दूँगा।',
        'Review 7-day totals and real profit/leads so AI can generate your upgraded next-phase campaign setup.'
      ),
      waitingMessage: pick(
        lang,
        '১ সপ্তাহ হয়ে গেল! ৭ দিনের পুরো ডেটা দিন — আমি এনালাইসিস করে পরবর্তী সম্পূর্ণ সেটআপ তৈরি করে দেব।',
        '1 हफ़्ता पूरा! 7 दिन का डेटा दें — मैं नया पूरा कैंपेन सेटअप तैयार करूँगा।',
        'Week 1 complete! Submit totals to get your full optimization verdict and next-week campaign blueprint.'
      ),
      dontDoYet: pick(
        lang,
        'টিপস: যে অ্যাড থেকে সত্যিকারের বিক্রি/কোয়ালিফায়েড লিড এসেছে শুধু সেটিই পরের রাউন্ডে রাখুন।',
        'टिप: केवल असली बिक्री/लीड देने वाले ऐड्स को अगले राउंड में रखें।',
        'Carry forward only proven winning angles and exclude tired audiences in your relaunch.'
      ),
      requirements: [spendReq, impressionsReq, ctrReq, cpcReq, freqReq, resultsReq, costPerResultReq, qualityReq, revenueReq, bestAdReq, worstAdReq],
    },
  ];
}

export function computeElapsedDays(publishedAtIso: string, nowMs = Date.now()): {
  elapsedDays: number;
  currentDayNumber: number;
  msUntilNextDay: number;
  hoursUntilNextDay: number;
  minutesUntilNextDay: number;
} {
  const pubMs = new Date(publishedAtIso).getTime();
  const safePub = Number.isFinite(pubMs) ? pubMs : nowMs;
  const diffMs = Math.max(0, nowMs - safePub);
  const DAY_MS = 24 * 60 * 60 * 1000;
  const elapsedDays = Math.floor(diffMs / DAY_MS);
  const currentDayNumber = elapsedDays + 1;
  const msIntoDay = diffMs % DAY_MS;
  const msUntilNextDay = DAY_MS - msIntoDay;
  const hoursUntilNextDay = Math.floor(msUntilNextDay / (60 * 60 * 1000));
  const minutesUntilNextDay = Math.floor((msUntilNextDay % (60 * 60 * 1000)) / (60 * 1000));
  return {
    elapsedDays,
    currentDayNumber,
    msUntilNextDay,
    hoursUntilNextDay,
    minutesUntilNextDay,
  };
}

export function getSuggestedStageDay(currentDayNumber: number): number {
  if (currentDayNumber <= 1) return 1;
  if (currentDayNumber === 2) return 2;
  if (currentDayNumber === 3) return 3;
  if (currentDayNumber === 4) return 4;
  if (currentDayNumber <= 6) return 5;
  return 7;
}

export function buildMetaAiPromptForDay(params: {
  business: BusinessProfile;
  plan: CampaignPlan | null;
  stage: DayStageDefinition;
  campaignNames: string[];
  lang?: GuideLanguage;
}): string {
  const { business, plan, stage, campaignNames } = params;
  const objName = plan?.objectiveStep?.recommendedObjective || business.goal;
  const dateRangeLabel =
    stage.dayNumber <= 1
      ? 'Today (Last 24 hours / Since launch)'
      : stage.dayNumber === 2
        ? 'Last 48 hours (Day 1 to Day 2)'
        : stage.dayNumber === 3
          ? 'Last 3 days (72 hours)'
          : stage.dayNumber === 5
            ? 'Last 5 days'
            : 'Last 7 days';

  const metricBullets = stage.requirements.map((r) => `- ${r.label} (${r.whereInMeta})`).join('\n');
  const campaignList =
    campaignNames.length > 0
      ? campaignNames.map((n, i) => `${i + 1}. ${n}`).join('\n')
      : `1. ${plan?.campaignStep?.campaignName || business.companyName}`;

  return [
    `Pull a clean Day ${stage.dayNumber} Meta Ads performance report for my account.`,
    ``,
    `Business: ${business.companyName} | Objective: ${objName} | Currency: ${business.currency}`,
    `Time Range: ${dateRangeLabel}`,
    ``,
    `Campaigns to include (separate row/section for each):`,
    campaignList,
    ``,
    `Exact columns / metrics I need for EACH campaign:`,
    metricBullets,
    ``,
    `Also include:`,
    `- Breakdown of the top 3 ads by Amount spent (Ad name, Spend, Impressions, Link CTR, CPC, Results, Cost per result)`,
    `- Any delivery warnings, Learning Limited flags, or rejected ads`,
    ``,
    `Format cleanly in plain text or a simple table so I can copy and paste it directly for analysis.`,
  ].join('\n');
}
