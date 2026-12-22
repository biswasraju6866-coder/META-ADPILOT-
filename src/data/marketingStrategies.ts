import type { GuideLanguage } from '../types/campaign';

export type ContentStrategyId =
  | 'andromeda_3_concepts'
  | 'price_anchor_qualifier'
  | 'ugc_problem_solution'
  | 'founder_trust_offer';

export type BudgetStrategyId =
  | 'abo_test_cbo_scale'
  | 'advantage_cbo_consolidated'
  | 'local_daily_pacing';

export type RetargetingLayerId =
  | 'warm_engagers_7_14d'
  | 'video_viewers_50pct'
  | 'inbox_dropoff_recovery'
  | 'broad_exclude_buyers';

export type AdAspectRatioId = '9:16_reels' | '4:5_feed' | '1:1_carousel' | '1:1_static_offer';

export interface StrategyAiRationale {
  whyBestForThisBusiness: string;
  contentReason: string;
  budgetReason: string;
  formatReason: string;
  retargetingReason: string;
  recommendedMaxRunDays: string;
  generatedForProduct: string;
}

export interface StrategySelection {
  mode?: 'ai_auto' | 'manual';
  contentStrategy: ContentStrategyId;
  budgetStrategy: BudgetStrategyId;
  retargetingLayers: RetargetingLayerId[];
  aspectRatios: AdAspectRatioId[];
  aiRationale?: StrategyAiRationale;
}

export const DEFAULT_STRATEGY_SELECTION: StrategySelection = {
  mode: 'ai_auto',
  contentStrategy: 'andromeda_3_concepts',
  budgetStrategy: 'abo_test_cbo_scale',
  retargetingLayers: ['warm_engagers_7_14d', 'inbox_dropoff_recovery'],
  aspectRatios: ['9:16_reels', '4:5_feed'],
};

export interface StrategyCardOption<T extends string> {
  id: T;
  titleBn: string;
  titleHi: string;
  titleEn: string;
  whyItWorksBn: string;
  whyItWorksHi: string;
  whyItWorksEn: string;
  maxRunDays: string;
  bestForBn: string;
  bestForHi: string;
  bestForEn: string;
}

export const CONTENT_STRATEGIES: StrategyCardOption<ContentStrategyId>[] = [
  {
    id: 'andromeda_3_concepts',
    titleBn: 'Andromeda ক্রিয়েটিভ ডাইভার্সিফিকেশন (৩ আলাদা কনসেপ্ট)',
    titleHi: 'Andromeda क्रिएटिव डाइवर्सिफिकेशन (3 अलग कॉन्सेप्ट)',
    titleEn: 'Andromeda Creative Diversification (3 Distinct Concepts)',
    whyItWorksBn:
      'মেটার নতুন Andromeda অ্যালগরিদম এখন অডিয়েন্সের চেয়ে ক্রিয়েটিভকে বেশি গুরুত্ব দেয়। একই অ্যাডে শুধু রঙ বা হেডলাইন বদলালে মেটা ওটাকে ডুপ্লিকেট ধরে—কিন্তু ৩টি সম্পূর্ণ ভিন্ন অ্যাঙ্গেল (ডেমো + কাস্টমার রিভিউ + ডাইরেক্ট অফার) দিলে অ্যালগরিদম নিজেই সেরা ক্রেতা খুঁজে বের করে।',
    whyItWorksHi:
      'Meta के नए Andromeda एल्गोरिदम में क्रिएटिव ही असली टारगेटिंग है। एक ही ऐड में हल्के बदलाव करने के बजाय 3 बिल्कुल अलग कॉन्सेप्ट (डेमो + रिव्यू + ऑफर) देने से एल्गोरिदम सही खरीदार ढूँढता है।',
    whyItWorksEn:
      'Meta’s Andromeda retrieval engine treats creative as primary targeting. Running 3 genuinely distinct angles (Demo + Social Proof + Direct Offer) prevents ad-similarity grouping and unlocks cheaper qualified reach.',
    maxRunDays: 'Test 5–7 days · Refresh winning concept every 14–21 days',
    bestForBn: 'নতুন ও স্কেলিং—সব ব্যবসার জন্য সেরা',
    bestForHi: 'नए और स्केलिंग—दोनों बिज़नेस के लिए बेस्ट',
    bestForEn: 'Best default for both testing & scaling',
  },
  {
    id: 'price_anchor_qualifier',
    titleBn: 'প্রাইস-অ্যাঙ্কর ও ভ্যালু প্রুফ (কোয়ালিফাইড বায়ার ফিল্টার)',
    titleHi: 'प्राइस-एंकर और वैल्यू प्रूफ (क्वालिफाइड बायर फिल्टर)',
    titleEn: 'Price-Anchor & Value Proof (Buyer Pre-Qualification)',
    whyItWorksBn:
      'যদি মেসেজ অনেক আসে কিন্তু দাম শুনে কাস্টমার চলে যায়, তাহলে অ্যাডের প্রথম ২ লাইনে ও ব্যানারে আসল দাম বা প্রাইস-রেঞ্জ + কোয়ালিটি প্রুফ রাখুন। এতে অ্যালগরিদম শুধু বাজেট-ম্যাচ ক্রেতাদের কাছেই অ্যাড দেখাবে।',
    whyItWorksHi:
      'अगर मैसेज ज़्यादा आते हैं लेकिन कीमत सुनकर लोग चले जाते हैं, तो ऐड की शुरुआत में ही प्राइस रेंज और क्वालिटी प्रूफ दिखाएं ताकि सिर्फ सीरियस खरीदार ही क्लिक करें।',
    whyItWorksEn:
      'Prevents curiosity-only DMs by placing price/starting range + craftsmanship proof upfront, training Meta’s delivery engine toward purchase-ready buyers.',
    maxRunDays: 'Test 5–7 days · Max 14 days per static offer card',
    bestForBn: 'প্রিমিয়াম প্রোডাক্ট বা হাই-টিকিট সার্ভিস',
    bestForHi: 'प्रीमियम प्रोडक्ट या हाई-टिकट सर्विस',
    bestForEn: 'Premium products & high-ticket services',
  },
  {
    id: 'ugc_problem_solution',
    titleBn: 'UGC শর্ট রিলস (৩-সেকেন্ড হুক + প্রবলেম-সলিউশন)',
    titleHi: 'UGC शॉर्ट रील्स (3-सेकंड हुक + प्रॉब्लम-सॉल्यूशन)',
    titleEn: 'UGC Short Reels (3-Sec Hook + Problem-Solution)',
    whyItWorksBn:
      'মোবাইল ফিড ও রিলসে পালিশড ব্যানারের চেয়ে সাধারণ মানুষের মতো শ্যুট করা ১৫–৩০ সেকেন্ডের ভিডিওতে CTR বেশি হয় এবং CPM কম থাকে। প্রথম ৩ সেকেন্ডে ক্রেতার সমস্যা বললে অ্যালগরিদম দ্রুত সঠিক ক্রেতা সিগন্যাল পায়।',
    whyItWorksHi:
      'रील्स और फीड में साधारण फोन से बने 15–30 सेकंड के प्रॉब्लम-सॉल्यूशन वीडियो पर ज़्यादा क्लिक और कम CPM मिलता है। पहले 3 सेकंड का हुक एल्गोरिदम को सही सिग्नल देता है।',
    whyItWorksEn:
      'Native vertical 15–30s creator-style videos win Reels/Stories micro-auctions with lower CPM and stronger hook retention than glossy banners.',
    maxRunDays: 'Test 4–6 days · Max 10–14 days before hook fatigue',
    bestForBn: 'ই-কমার্স, বিউটি, ফ্যাশন, লোকাল সার্ভিস',
    bestForHi: 'ई-कॉमर्स, फैशन, ब्यूटी और लोकल सर्विस',
    bestForEn: 'D2C, fashion, beauty & local services',
  },
  {
    id: 'founder_trust_offer',
    titleBn: 'ফাউন্ডার ট্রাস্ট + সোশ্যাল প্রুফ (হাই-ট্রাস্ট লিডস)',
    titleHi: 'फाउंडर ट्रस्ट + सोशल प्रूफ (हाई-ट्रस्ट लीड्स)',
    titleEn: 'Founder Trust + Social Proof (High-Trust Leads)',
    whyItWorksBn:
      'কোচিং, রিক্রুটমেন্ট, হেলথ বা কনসাল্টিং-এ মানুষ অচেনা ব্র্যান্ডে বিশ্বাস করে না। ফাউন্ডার বা আসল কাস্টমারের রেজাল্ট ও রিভিউ দেখালে লিড কোয়ালিটি ও কনভার্সন অনেক বেড়ে যায়।',
    whyItWorksHi:
      'कोचिंग, रिक्रूटमेंट या सर्विस बिज़नेस में असली रिज़ल्ट और फाउंडर वीडियो दिखाने से भरोसा बढ़ता है और क्वालिफाइड लीड्स की कॉस्ट घटती है।',
    whyItWorksEn:
      'Builds instant credibility for services, education, and recruitment where trust friction causes chat drop-offs.',
    maxRunDays: 'Run 7–10 days · Max 21–28 days evergreen trust asset',
    bestForBn: 'কোচিং, জব পোর্টাল, ক্লিনিক, B2B সার্ভিস',
    bestForHi: 'कोचिंग, जॉब पोर्टल, क्लिनिक, B2B सर्विस',
    bestForEn: 'Coaching, recruitment, clinics & B2B',
  },
];

export const BUDGET_STRATEGIES: StrategyCardOption<BudgetStrategyId>[] = [
  {
    id: 'abo_test_cbo_scale',
    titleBn: 'ABO টেস্টিং → CBO উইনার স্কেলিং (হাইব্রিড প্রো সিস্টেম)',
    titleHi: 'ABO टेस्टिंग → CBO विनर स्केलिंग (हाइब्रिड प्रो सिस्टम)',
    titleEn: 'ABO Testing → CBO Winner Scaling (Hybrid Pro System)',
    whyItWorksBn:
      'নতুন ক্রিয়েটিভ সরাসরি CBO-তে দিলে মেটা সব টাকা ১টি অ্যাডে ঢেলে দেয়। তাই প্রথমে ABO-তে প্রতিটি অ্যাড সেটে সমান বাজেট দিয়ে ৫–৭ দিন টেস্ট করুন, তারপর শুধু উইনার অ্যাড (Post ID সহ) একটি CBO স্কেলিং ক্যাম্পেইনে নিয়ে যান।',
    whyItWorksHi:
      'नए क्रिएटिव सीधे CBO में डालने पर Meta सारा बजट एक ही ऐड पर खर्च कर देता है। पहले ABO में 5–7 दिन बराबर बजट से टेस्ट करें, फिर सिर्फ विनर ऐड को CBO में स्केल करें।',
    whyItWorksEn:
      'ABO guarantees fair testing spend per concept for 5–7 days; once a winner proves profitable CAC, graduate its Post ID into a consolidated Advantage+ CBO campaign.',
    maxRunDays: 'ABO Test: 5–7 days max · CBO Winner: 14–30 days (scale +15–20% every 3 days)',
    bestForBn: 'মার্কেটে সবচেয়ে বেশি সফল প্রফেশনাল সিস্টেম',
    bestForHi: 'मार्केट में सबसे ज़्यादा काम करने वाला प्रो सिस्टम',
    bestForEn: 'Industry-standard testing & scaling system',
  },
  {
    id: 'advantage_cbo_consolidated',
    titleBn: 'Advantage+ CBO কনসোলিডেটেড (১ ক্যাম্পেইন + ব্রড অডিয়েন্স)',
    titleHi: 'Advantage+ CBO कंसोलिडेटेड (1 कैंपेन + ब्रॉड ऑडियंस)',
    titleEn: 'Advantage+ Consolidated CBO (Single Campaign + Broad)',
    whyItWorksBn:
      'অ্যাকাউন্টে অনেকগুলো ছোট অ্যাড সেট বানালে লার্নিং ফেজ শেষ হয় না। ১টি CBO ক্যাম্পেইনে ৩–৫টি ভিন্ন ক্রিয়েটিভ একসাথে রাখলে মেটার AI রিয়েল-টাইমে সেরা পারফর্মিং অ্যাডে বাজেট পাঠায়।',
    whyItWorksHi:
      'बहुत ज़्यादा छोटे ऐड सेट बनाने से लर्निंग फेज़ अटक जाता है। 1 CBO कैंपेन में 3–5 अलग क्रिएटिव रखने से Meta AI अपने-आप बेस्ट ऐड पर बजट लगाता है।',
    whyItWorksEn:
      'Consolidates conversion signals to exit Learning Phase faster under Meta’s GEM/Andromeda ranking models.',
    maxRunDays: 'Do not touch first 72 hrs · Refresh bottom 20% ads every 14 days',
    bestForBn: 'সহজ সেটআপ ও মাঝারি/বড় বাজেট',
    bestForHi: 'आसान सेटअप और मीडियम/बड़ा बजट',
    bestForEn: 'Clean low-maintenance Advantage+ scaling',
  },
  {
    id: 'local_daily_pacing',
    titleBn: 'লো-বাজেট লোকাল পেসিং (কম খরচে নিরাপদ শুরু)',
    titleHi: 'लो-बजट लोकल पेसिंग (कम खर्च में सुरक्षित शुरुआत)',
    titleEn: 'Low-Budget Local Daily Pacing (Beginner Safe)',
    whyItWorksBn:
      'দৈনিক ₹৩০০–₹৭০০ বা ছোট বাজেটে বেশি অ্যাড সেট বানালে টাকা ভাগ হয়ে নষ্ট হয়। ১টি অ্যাড সেট + ২টি ভিন্ন অ্যাড (১টি ৪:৫ ইমেজ ও ১টি ৯:১৬ রিল) দিয়ে ৭ দিন চালান, ফ্রিকোয়েন্সি ২.৫ পেরোলে নতুন ক্রিয়েটিভ দিন।',
    whyItWorksHi:
      '₹300–₹700 जैसे छोटे बजट में 1 ही ऐड सेट और 2 अलग ऐड (1 इमेज 4:5 + 1 रील 9:16) चलाना सबसे सुरक्षित है। फ्रीक्वेंसी 2.5 पार होते ही नया क्रिएटिव लगाएं।',
    whyItWorksEn:
      'Concentrates tight daily budgets into 1 Ad Set + 2 complementary formats so Meta accumulates enough signal without budget fragmentation.',
    maxRunDays: 'Run 7 days steady · Max 12–15 days per local creative (watch Frequency > 2.5)',
    bestForBn: 'দৈনিক ₹৩০০–₹৮০০ বাজেট বা নতুন শুরু',
    bestForHi: '₹300–₹800 रोज़ाना बजट या पहली बार ऐड',
    bestForEn: 'Tight local budgets & first-time advertisers',
  },
];

export const ASPECT_RATIO_OPTIONS: Array<{
  id: AdAspectRatioId;
  ratio: string;
  pixels: string;
  placementBn: string;
  placementHi: string;
  placementEn: string;
  adTypeBn: string;
  adTypeHi: string;
  adTypeEn: string;
  maxRunDays: string;
}> = [
  {
    id: '9:16_reels',
    ratio: '9:16',
    pixels: '1080 × 1920 px',
    placementBn: 'Reels & Stories (ফুল-স্ক্রিন মোবাইল)',
    placementHi: 'Reels और Stories (फुल-स्क्रीन मोबाइल)',
    placementEn: 'Reels & Stories (Full-Screen Mobile)',
    adTypeBn: '১৫–৩০ সেকেন্ডের শর্ট হুক ভিডিও / মোশন অফার (উপরে-নিচে ১৫% সেফ জোন)',
    adTypeHi: '15–30 सेकंड का शॉर्ट हुक वीडियो / मोशन ऑफर (ऊपर-नीचे 15% सेफ ज़ोन)',
    adTypeEn: '15–30s vertical hook video / UGC reel (keep top/bottom 15% safe zone)',
    maxRunDays: 'Max 10–14 days before hook fatigue',
  },
  {
    id: '4:5_feed',
    ratio: '4:5',
    pixels: '1080 × 1350 px',
    placementBn: 'Facebook & Instagram Feed (সবচেয়ে বেশি স্ক্রিন দখল)',
    placementHi: 'Facebook और Instagram Feed (सबसे ज़्यादा स्क्रीन कवर)',
    placementEn: 'Facebook & Instagram Feed (Maximum Feed Space)',
    adTypeBn: 'প্রাইস + বেনিফিট স্ট্যাটিক পোস্টার বা ডেমো ভিডিও (১:১-এর চেয়ে ২০% বেশি জায়গা নেয়)',
    adTypeHi: 'प्राइस + बेनिफिट स्टैटिक पोस्टर या डेमो वीडियो (1:1 से 20% ज़्यादा जगह)',
    adTypeEn: 'High-contrast benefit poster or product demo video (20% taller than 1:1)',
    maxRunDays: 'Max 14–21 days',
  },
  {
    id: '1:1_carousel',
    ratio: '1:1',
    pixels: '1080 × 1080 px',
    placementBn: 'Carousel & Marketplace (একাধিক ফিচার / ক্যাটালগ)',
    placementHi: 'Carousel और Marketplace (मल्टी-प्रोडक्ट / फीचर्स)',
    placementEn: 'Carousel & Catalog Cards (Multi-Feature / SKU)',
    adTypeBn: '৪–৬ স্লাইড ক্যারোসেল: কার্ড ১ হুক, কার্ড ২–৪ স্পেক ও প্রাইস, শেষ কার্ড অফার ও CTA',
    adTypeHi: '4–6 स्लाइड कैरोसेल: स्लाइड 1 हुक, 2–4 फीचर व कीमत, आखिरी स्लाइड ऑफर',
    adTypeEn: '4–6 card carousel: Hook → Specs & Pricing → Reviews → Offer CTA',
    maxRunDays: 'Max 14–21 days',
  },
  {
    id: '1:1_static_offer',
    ratio: '1:1',
    pixels: '1080 × 1080 px',
    placementBn: 'Universal Feed & Instant Form Banner',
    placementHi: 'Universal Feed और Instant Form बैनर',
    placementEn: 'Universal Feed & Direct Offer Graphic',
    adTypeBn: '১-নজরে স্পষ্ট অফার, দাম ও বোল্ড কল-আউট কার্ড (টেক্সট ২০%-এর নিচে)',
    adTypeHi: 'साफ़ ऑफर, कीमत और बोल्ड कॉल-आउट कार्ड (टेक्स्ट 20% से कम)',
    adTypeEn: 'Clean direct-response offer card with bold headline & price anchor',
    maxRunDays: 'Max 10–14 days',
  },
];

export const RETARGETING_LAYERS: Array<{
  id: RetargetingLayerId;
  window: string;
  titleBn: string;
  titleHi: string;
  titleEn: string;
  setupBn: string;
  setupHi: string;
  setupEn: string;
  maxRunDays: string;
}> = [
  {
    id: 'warm_engagers_7_14d',
    window: '7–14 Days',
    titleBn: 'ওয়ার্ম এনগেজার রিটার্গেটিং (পেজ/রিলস/ইনস্টাগ্রাম ভিজিটর)',
    titleHi: 'वार्म एंगेजर रीटारगेटिंग (पेज/रील्स/इंस्टाग्राम विज़िटर)',
    titleEn: 'Warm Engagers Retargeting (FB/IG Page & Ad Interactors)',
    setupBn:
      'Custom Audience > Facebook Page + Instagram Account (Last 14 Days) সিলেক্ট করে শুধু কাস্টমার রিভিউ, প্রুফ ও লিমিটেড অফার অ্যাড দেখান।',
    setupHi:
      'Custom Audience > Facebook Page + Instagram Account (Last 14 Days) चुनें और सिर्फ रिव्यू, ट्रस्ट प्रूफ व लिमिटेड ऑफर दिखाएं।',
    setupEn:
      'Create Custom Audience of FB/IG engagers (14d) and serve testimonial, FAQ objection-busting, and urgency offer ads.',
    maxRunDays: 'Max 14 days per creative (keep Frequency < 4)',
  },
  {
    id: 'inbox_dropoff_recovery',
    window: '3–7 Days',
    titleBn: 'মেসেজ/ইনবক্স ড্রপ-অফ রিকভারি (যারা দাম জেনে চুপ হয়ে গেছে)',
    titleHi: 'इनबॉक्स ड्रॉप-ऑफ रिकवरी (जिन्होंने मैसेज किया पर ऑर्डर नहीं किया)',
    titleEn: 'Inbox Drop-Off Recovery (Messaged Page, Did Not Buy)',
    setupBn:
      'Custom Audience > People who sent a message to your Page (Last 7–14 Days) নিয়ে ডেলিভারি গ্যারান্টি, কোয়ালিটি প্রুফ বা ইজি-এক্সচেঞ্জ অ্যাড চালান—এবং ইতিমধ্যে অর্ডার করা ক্রেতাদের Exclude করুন।',
    setupHi:
      'Custom Audience > People who messaged your Page (7–14 Days) पर ट्रस्ट, COD/रिटर्न पॉलिसी और ऑफर ऐड चलाएं—पुराने खरीदारों को Exclude करें।',
    setupEn:
      'Target people who messaged your Page in last 7–14 days (excluding confirmed buyers) with trust proof, delivery clarity, and closing incentives.',
    maxRunDays: 'Max 7–10 days (small warm pool fatigues fast)',
  },
  {
    id: 'video_viewers_50pct',
    window: '14–30 Days',
    titleBn: '৫০%+ ভিডিও/রিলস দর্শক রিটার্গেটিং (মিড-ফানেল)',
    titleHi: '50%+ वीडियो/रील्स व्यूअर रीटारगेटिंग (मिड-फनल)',
    titleEn: '50%+ Video / Reels Viewers (Mid-Funnel Consideration)',
    setupBn:
      'Custom Audience > Video > 50% ThruPlay viewers (Last 30 Days) সিলেক্ট করে বিস্তারিত ডেমো, স্পেসিফিকেশন ও দাম স্পষ্ট করে ডাইরেক্ট অর্ডার CTA দিন।',
    setupHi:
      'Custom Audience > Video > 50% viewers (30 Days) को प्रोडक्ट डेमो, स्पेसिफिकेशन और स्पष्ट कीमत के साथ डायरेक्ट ऑर्डर CTA दिखाएं।',
    setupEn:
      'Retarget 50%+ video viewers from the last 30 days with product specs, transparent pricing, and direct conversion CTA.',
    maxRunDays: 'Max 14–21 days',
  },
  {
    id: 'broad_exclude_buyers',
    window: '30–90 Days',
    titleBn: 'প্রফেশনাল এক্সক্লুশন রুল (পুরনো ক্রেতা বাদ দিন)',
    titleHi: 'प्रोफेशनल एक्सक्लूज़न रूल (मौजूदा खरीदारों को Exclude करें)',
    titleEn: 'Buyer Exclusion Hygiene (Stop Wasting Spend on Past Buyers)',
    setupBn:
      'কোল্ড ক্যাম্পেইনে Past Purchasers / Confirmed Leads (30–90 Days) Exclude করুন যাতে নতুন বাজেট শুধু নতুন ক্রেতা আনতেই খরচ হয়।',
    setupHi:
      'कोल्ड कैंपेन में पिछले 30–90 दिन के खरीदारों को Exclude करें ताकि बजट सिर्फ नए ग्राहकों पर खर्च हो।',
    setupEn:
      'Exclude 30–90 day confirmed buyers from prospecting ad sets so fresh budget acquires net-new customers.',
    maxRunDays: 'Always-on account hygiene rule',
  },
];

export function summarizeStrategyForPrompt(
  selection: StrategySelection | undefined,
  _lang: GuideLanguage
): string {
  const s = selection ?? DEFAULT_STRATEGY_SELECTION;

  if (s.mode !== 'manual' && !s.aiRationale) {
    return [
      'STRATEGY MODE: AI AUTO-SELECT FOR THIS BUSINESS & PRODUCT.',
      'The client is a beginner and relies on YOU (the Meta Ads Strategist AI) to choose the SINGLE BEST modern Meta algorithm strategy for their exact business, product, offer, goal, and daily budget:',
      '1. Pick the best Content Strategy (Andromeda 3 Distinct Concepts vs Price-Anchor Qualifier vs UGC Short Reels vs Founder Trust + Social Proof) and explain WHY it fits this specific product.',
      '2. Pick the best Budget Strategy (Low-Budget Local Daily Pacing for small budgets <₹800/day, ABO Testing → CBO Winner Scaling for testing/growth, or Advantage+ Consolidated CBO) and state exact MAX RUN DAYS per ad before refresh.',
      '3. Recommend the exact Aspect Ratios & Ad Formats (9:16 Reels 1080×1920, 4:5 Vertical Feed 1080×1350, 1:1 Carousel/Static 1080×1080) best suited to showcase THIS product.',
      '4. Include concrete Retargeting & Buyer Exclusion setup steps (Warm Engagers 7–14d, Inbox Drop-off Recovery 3–7d, 50% Video Viewers 14–30d, Past Buyer Exclusion 30–90d) tailored to this business.',
    ].join('\n');
  }

  const content = CONTENT_STRATEGIES.find((c) => c.id === s.contentStrategy) ?? CONTENT_STRATEGIES[0];
  const budget = BUDGET_STRATEGIES.find((b) => b.id === s.budgetStrategy) ?? BUDGET_STRATEGIES[0];
  const safeRatios = Array.isArray(s.aspectRatios) ? s.aspectRatios : [];
  const safeRetargeting = Array.isArray(s.retargetingLayers) ? s.retargetingLayers : [];
  const ratios = ASPECT_RATIO_OPTIONS.filter((r) => safeRatios.includes(r.id));
  const retargeting = RETARGETING_LAYERS.filter((r) => safeRetargeting.includes(r.id));

  return [
    `Strategy Mode: ${s.mode === 'manual' ? 'Manually Selected by User' : 'AI Auto-Recommended for this Business'}`,
    `Selected Content Strategy: ${content.titleEn} (Why: ${content.whyItWorksEn} | Max Run Window: ${content.maxRunDays})`,
    `Selected Budget Strategy: ${budget.titleEn} (Why: ${budget.whyItWorksEn} | Pacing & Max Duration: ${budget.maxRunDays})`,
    `Selected Aspect Ratios & Ad Formats: ${
      ratios.length > 0
        ? ratios.map((r) => `${r.ratio} (${r.pixels}) for ${r.placementEn} — ${r.adTypeEn} [${r.maxRunDays}]`).join('; ')
        : '9:16 Reels/Stories + 4:5 Vertical Feed'
    }`,
    `Selected Retargeting & Marketing System Layers: ${
      retargeting.length > 0
        ? retargeting.map((r) => `${r.titleEn} (${r.window}, ${r.maxRunDays}): ${r.setupEn}`).join('; ')
        : 'Warm Engagers 7–14d + Buyer Exclusion Hygiene'
    }`,
    s.aiRationale?.whyBestForThisBusiness
      ? `AI Business-Specific Rationale: ${s.aiRationale.whyBestForThisBusiness}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}
