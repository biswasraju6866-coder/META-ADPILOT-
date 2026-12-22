import type { GuideLanguage } from '../types/campaign';
import { tr } from './presets';

export interface ReportingColumnGuide {
  columnName: string;
  category: 'Core Cost' | 'Quality & Clicks' | 'Video & Hook' | 'Profit & Sales';
  whyAgentNeedsIt: string;
  healthyBenchmark: string;
}

export interface AudienceRecipe {
  id: string;
  title: string;
  badge: 'Retargeting' | 'Lookalike' | 'Exclusion';
  suggestedName: string;
  sourcePath: string;
  retention: string;
  clickSteps: string[];
  whenToUse: string;
}

export interface SetupChecklistItem {
  id: string;
  title: string;
  whereInMeta: string;
  detail: string;
  warning?: string;
}

export function getReportingColumnsGuide(lang: GuideLanguage): ReportingColumnGuide[] {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  return [
    {
      columnName: 'Amount spent',
      category: 'Core Cost',
      whyAgentNeedsIt: L(
        'মোট কত টাকা খরচ হয়েছে তা না জানলে লাভ-ক্ষতি বা বাজেট স্কেলিং বোঝা যায় না।',
        'कुल कितना खर्च हुआ, यह जाने बिना लाभ-हानि या स्केलिंग तय नहीं होती।',
        'Shows total spend per campaign/ad so the agent knows where your budget is going.'
      ),
      healthyBenchmark: 'Track vs daily budget & learning phase',
    },
    {
      columnName: 'Results & Cost per result (CPL / CPA)',
      category: 'Core Cost',
      whyAgentNeedsIt: L(
        'প্রতি লিড, মেসেজ বা অর্ডারে কত খরচ হচ্ছে—সবচেয়ে জরুরি মেট্রিক।',
        'हर लीड, मैसेज या ऑर्डर की असली लागत बताता है।',
        'Your true Cost Per Lead, Message, or Purchase — the #1 winner/loser signal.'
      ),
      healthyBenchmark: 'Lower than your Break-even CAC',
    },
    {
      columnName: 'CPC (cost per link click)',
      category: 'Quality & Clicks',
      whyAgentNeedsIt: L(
        'একটি ক্লিক আনতে কত টাকা লাগছে—ক্লিক দামি হলে ক্রিয়েটিভ বা অডিয়েন্স বদলাতে হবে।',
        'एक लिंक क्लिक की लागत — ज़्यादा CPC हो तो क्रिएटिव बदलें।',
        'Reveals whether people find your ad worth clicking; rising CPC signals ad fatigue.'
      ),
      healthyBenchmark: 'Stable or falling week-over-week',
    },
    {
      columnName: 'CTR (link click-through rate)',
      category: 'Quality & Clicks',
      whyAgentNeedsIt: L(
        'কত শতাংশ মানুষ অ্যাড দেখে ক্লিক করছে—অ্যাড কপি ও স্ক্রিপ্ট কতটা কাজ করছে তা বোঝায়।',
        'कितने % लोग ऐड देखकर क्लिक कर रहे हैं — कॉपी की ताक़त बताता है।',
        'Measures how compelling your hook, image, and offer are to your target audience.'
      ),
      healthyBenchmark: '≥ 1.0%–1.5% (Feed/Reels healthy)',
    },
    {
      columnName: 'CPM (cost per 1,000 impressions)',
      category: 'Quality & Clicks',
      whyAgentNeedsIt: L(
        '১০০০ জনকে অ্যাড দেখাতে কত খরচ—হঠাৎ বাড়লে প্রতিযোগিতা বা অডিয়েন্স ছোট হয়ে গেছে।',
        '1,000 लोगों को ऐड दिखाने की लागत — ज़्यादा हो तो ऑडियंस बड़ा करें।',
        'Shows auction competition and audience saturation before CPC/CPL spikes.'
      ),
      healthyBenchmark: 'Watch sudden +30% jumps',
    },
    {
      columnName: 'Frequency',
      category: 'Quality & Clicks',
      whyAgentNeedsIt: L(
        'একই মানুষ অ্যাডটি কতবার দেখেছে—বেশি হলে মানুষ বিরক্ত হয়ে যায় (Ad Fatigue)।',
        'एक ही व्यक्ति ने ऐड कितनी बार देखा — ज़्यादा होने पर Ad Fatigue होता है।',
        'Detects Ad Fatigue so you know when to refresh creatives or launch Retargeting.'
      ),
      healthyBenchmark: 'Cold: 1.5–2.8 · Retargeting: 3–5 max',
    },
    {
      columnName: '3-second video plays & ThruPlays',
      category: 'Video & Hook',
      whyAgentNeedsIt: L(
        'প্রথম ৩ সেকেন্ডে মানুষ থামছে কি না (Hook Rate) ও পুরো ভিডিও দেখছে কি না (Hold Rate)।',
        'पहले 3 सेकंड में लोग रुक रहे हैं या नहीं (Hook Rate) और कितना देख रहे हैं।',
        'Helps the agent judge whether your winning video script won on Hook or Body.'
      ),
      healthyBenchmark: 'Hook Rate ≥ 25%–30% of impressions',
    },
    {
      columnName: 'Messaging conversations started',
      category: 'Profit & Sales',
      whyAgentNeedsIt: L(
        'WhatsApp/Messenger অ্যাডে আসল মেসেজ সংখ্যা ও সস্তা মেসেজ বনাম আসল অর্ডার তুলনা করে।',
        'WhatsApp/Messenger में आए कुल मैसेज बनाम असली ऑर्डर की तुलना के लिए।',
        'Essential to compare cheap messages against real qualified leads and orders.'
      ),
      healthyBenchmark: 'Compare with Confirmed Orders',
    },
    {
      columnName: 'Purchases & Purchase ROAS',
      category: 'Profit & Sales',
      whyAgentNeedsIt: L(
        'সেলস ক্যাম্পেইনে মোট বিক্রি ও প্রতি ১ টাকা খরচে কত টাকা ফেরত আসছে তা যাচাই করতে।',
        'सेल्स कैंपेन में कुल बिक्री और ROAS मापने के लिए।',
        'Measures return on ad spend — always compare with net profit after product cost.'
      ),
      healthyBenchmark: 'Must exceed break-even ROAS',
    },
  ];
}

export function getAdsReportingExportSteps(lang: GuideLanguage): string[] {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  return [
    L(
      '১. Meta Ads Manager খুলে বাম মেনু থেকে "Ads Reporting" (বা "Campaigns" → "Reports") এ যান।',
      '1. Meta Ads Manager खोलें और बाएँ मेनू से "Ads Reporting" पर जाएँ।',
      '1. Open Meta Ads Manager and go to "Ads Reporting" (left menu).'
    ),
    L(
      '২. ডান দিকের ডেট পিকার থেকে সময় বেছে নিন: "Last 30 days" (বা আপনার ক্যাম্পেইন চালানোর পুরো তারিখ)।',
      '2. ऊपर दाएँ डेट रेंज में "Last 30 days" (या पूरा कैंपेन समय) चुनें।',
      '2. Select date range "Last 30 days" (or the full duration your campaign ran).'
    ),
    L(
      '৩. "Columns" → "Customize columns..." এ ক্লিক করে উপরের সব জরুরি কলামগুলো (Amount spent, Results, Cost per result, CPC, CTR, CPM, Frequency, 3-second video plays, Messaging conversations started, Purchases, ROAS) টিক দিন।',
      '3. "Columns" → "Customize columns..." से ऊपर दिए गए सभी मुख्य कॉलम टिक करें।',
      '3. Click "Columns" → "Customize columns..." and check all required columns listed above.'
    ),
    L(
      '৪. "Breakdown" এ গিয়ে আলাদা করে দেখে নিন: "By delivery → Age and gender", "Placement", এবং "Region" — এতে কোন বয়স ও জায়গা ভালো কাজ করেছে বোঝা যাবে।',
      '4. "Breakdown" में जाकर "Age and gender", "Placement", और "Region" अलग से जाँचें।',
      '4. Add "Breakdown" by Age & Gender, Placement, and Region to spot top-converting segments.'
    ),
    L(
      '৫. শেষে "Export" → "Export table data (.csv)" ডাউনলোড করুন (অথবা টেবিলটি কপি করুন) এবং এই অ্যাপের "Lead Intelligence" বা "Paste Report → Next Campaign" বক্সে পেস্ট করুন।',
      '5. ऊपर "Export" → "Export table data (.csv)" करें या टेबल कॉपी करके इस ऐप में पेस्ट करें।',
      '5. Click "Export" → "Export table data (.csv)" (or copy the table rows) and paste it into Lead Intelligence or "Paste Report → Next Campaign".'
    ),
  ];
}

export function getCustomAudienceRecipes(lang: GuideLanguage): AudienceRecipe[] {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  return [
    {
      id: 'video_50',
      title: L('ভিডিও দর্শক (50% / 75% Video Viewers)', 'वीडियो दर्शक (50% / 75% Video Viewers)', 'Video Viewers (50% / 75% Watched)'),
      badge: 'Retargeting',
      suggestedName: 'CA_Video50_30Days',
      sourcePath: 'Meta sources → Video',
      retention: '30 days (or 60 days for low budget)',
      clickSteps: [
        L('Ads Manager → All Tools (≡) → "Audiences" এ যান।', 'Ads Manager → All Tools → "Audiences" खोलें।', 'Open Ads Manager → All Tools (≡) → "Audiences".'),
        L('"Create audience" → "Custom audience" ক্লিক করুন।', '"Create audience" → "Custom audience" क्लिक करें।', 'Click "Create audience" → "Custom audience".'),
        L('"Meta sources" এর নিচে "Video" সিলেক্ট করে Next দিন।', '"Meta sources" में "Video" चुनें और Next करें।', 'Under Meta sources, pick "Video" and click Next.'),
        L('Engagement ড্রপডাউনে "People who have watched at least 50% of your video" বাছুন।', 'Engagement में "50% of your video" चुनें।', 'Choose "People who have watched at least 50% of your video".'),
        L('"Choose videos" থেকে আপনার চালু থাকা অ্যাডের ভিডিওগুলো টিক দিয়ে Retention "30 days" ও নাম দিন।', 'अपने वीडियो चुनें, Retention "30 days" रखें और Save करें।', 'Select your ad videos, set Retention to 30 days, name it, and click Create.'),
      ],
      whenToUse: L(
        'এরা আপনার অফার দেখে আগ্রহ দেখিয়েছে কিন্তু এখনো মেসেজ/অর্ডার করেনি—রিটার্গেটিংয়ে দারুণ কাজ করে।',
        'इन्होंने आपका वीडियो देखा है पर अभी ऑर्डर नहीं किया—रीटारगेटिंग के लिए बेहतरीन।',
        'Best warm pool for Retargeting campaigns with testimonials or limited-time offers.'
      ),
    },
    {
      id: 'page_ig_engagers',
      title: L('Facebook ও Instagram পেজ এনগেজার', 'Facebook और Instagram पेज एंगेजर', 'Facebook & Instagram Engagers'),
      badge: 'Retargeting',
      suggestedName: 'CA_FB_IG_Engagers_30d',
      sourcePath: 'Meta sources → Facebook Page / Instagram account',
      retention: '30 days (or 60 days)',
      clickSteps: [
        L('"Create audience" → "Custom audience" → "Facebook Page" (আরেকবার "Instagram account") বেছে নিন।', '"Custom audience" → "Facebook Page" (और एक बार "Instagram account") चुनें।', 'Create Custom Audience → pick "Facebook Page" (repeat for "Instagram account").'),
        L('আপনার ব্যবসার পেজ সিলেক্ট করুন।', 'अपना बिज़नेस पेज चुनें।', 'Select your business Facebook Page / Instagram Professional account.'),
        L('Events-এ "Everyone who engaged with your Page" বা "People who sent a message to your Page" বেছে নিন।', 'Events में "Everyone who engaged" या "Sent a message" चुनें।', 'Pick "Everyone who engaged with your Page" or "People who sent a message".'),
        L('Retention "30 days" দিয়ে Create audience করুন।', 'Retention "30 days" सेट करके Save करें।', 'Set Retention to 30 days and click Create Audience.'),
      ],
      whenToUse: L(
        'লাইক, কমেন্ট, শেয়ার বা মেসেজ দেওয়া মানুষদের কম খরচে আবার অফার মনে করিয়ে সেল বাড়াতে।',
        'लाइक, कमेंट या मैसेज करने वालों को कम खर्च में दोबारा ऑफर दिखाने के लिए।',
        'High-trust warm audience for Retargeting and Inbox drop-off recovery ads.'
      ),
    },
    {
      id: 'exclude_buyers',
      title: L('পুরনো ক্রেতা / লিড বাদ দেওয়া (Exclusion)', 'पुराने ग्राहक / लीड हटाएँ (Exclusion)', 'Exclude Existing Buyers / Leads'),
      badge: 'Exclusion',
      suggestedName: 'EXCL_Buyers_Leads_90d',
      sourcePath: 'Your sources → Customer list (or Instant Form submitted)',
      retention: '90–180 days',
      clickSteps: [
        L('"Custom audience" → "Customer list" (অথবা Instant Form হলে "Lead form" → "Opened and submitted form") বেছে নিন।', '"Custom audience" → "Customer list" या "Lead form → Submitted" चुनें।', 'Create Custom Audience → choose "Customer list" (or "Lead form" → "Submitted form").'),
        L('ক্রেতাদের ফোন/ইমেইল CSV আপলোড করুন (প্রাইভেসি নিরাপদ রাখতে Meta অটো-হ্যাশ করে নেয়)।', 'खरीदारों का CSV अपलोड करें या Lead form submitters चुनें।', 'Upload buyer CSV (Meta hashes it automatically) or pick form submitters.'),
        L('নতুন ক্যাম্পেইন বা রিটার্গেটিং Ad Set-এ "Audience" → "Exclude these custom audiences" ঘরে এটি বসিয়ে দিন।', 'Ad Set में "Exclude" बॉक्स में इस ऑडियंस को डाल दें।', 'Place this audience inside "Exclude these custom audiences" in your Ad Set.'),
      ],
      whenToUse: L(
        'যারা ইতিমধ্যেই কিনেছে বা ফর্ম ভরেছে তাদের বারবার অ্যাড দেখিয়ে টাকা নষ্ট করা বন্ধ করতে।',
        'जो पहले ही खरीद चुके हैं उन पर बजट बर्बाद होने से रोकने के लिए।',
        'Saves 15–25% wasted spend by never paying to re-show cold ads to existing buyers.'
      ),
    },
    {
      id: 'lookalike_1pct',
      title: L('Lookalike 1% / 2% অডিয়েন্স (নতুন ক্রেতা খুঁজতে)', 'Lookalike 1% / 2% ऑडियंस (नए ग्राहक खोजने हेतु)', 'Lookalike Audience (1%–2%)'),
      badge: 'Lookalike',
      suggestedName: 'LAL_1pct_HighIntentBuyers',
      sourcePath: 'Create audience → Lookalike audience',
      retention: '1% (most accurate) · Test 2%–3% for scale',
      clickSteps: [
        L('আগে উপরের মতো কমপক্ষে ১০০–৫০০ জনের একটি ভালো Custom Audience (ক্রেতা / হাই-ইন্টেন্ট লিড / 50% ভিডিও দর্শক) বানান।', 'पहले कम से कम 100–500 लोगों की अच्छी Custom Audience तैयार रखें।', 'First build a quality seed Custom Audience (at least 100–500 buyers, leads, or 50% video viewers).'),
        L('"Audiences" পেজে "Create audience" → "Lookalike audience" ক্লিক করুন।', '"Create audience" → "Lookalike audience" क्लिक करें।', 'In Audiences, click "Create audience" → "Lookalike audience".'),
        L('"Select your lookalike source" এ আপনার ভালো Custom Audience-টি বেছে নিন।', 'Source में अपनी सबसे अच्छी Custom Audience चुनें।', 'Pick your best seed Custom Audience as the Lookalike source.'),
        L('Audience location-এ আপনার দেশ (যেমন India / Nepal / Bangladesh) দিন।', 'Audience location में अपना देश चुनें।', 'Choose your target country (e.g., India, Nepal, Bangladesh).'),
        L('Audience size স্লাইডারে "1%" বেছে নিন (সবচেয়ে মিল থাকা নতুন মানুষ) ও Create করুন।', 'Audience size में "1%" चुनकर Create करें।', 'Start at "1%" size (highest similarity), then click Create Audience.'),
      ],
      whenToUse: L(
        'এক মাস ভালো ডেটা আসার পর আপনার সেরা ক্রেতাদের মতো দেখতে নতুন হাজার হাজার মানুষের কাছে অ্যাড ছড়াতে।',
        '1 महीने का डेटा आने के बाद अपने अच्छे ग्राहकों जैसे नए लोगों तक पहुँचने के लिए।',
        'Use after 30 days of proven data to scale cold prospecting to buyers who mirror your winners.'
      ),
    },
  ];
}

export function getAdvertisingSettingsGuide(lang: GuideLanguage): SetupChecklistItem[] {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  return [
    {
      id: 'account_controls',
      title: L('Account Controls (অ্যাকাউন্ট লিমিট ও প্লেসমেন্ট সেফটি)', 'Account Controls (प्लेसमेंट सेफ्टी)', 'Account Controls & Brand Safety'),
      whereInMeta: 'Ads Manager → Advertising settings → Account controls',
      detail: L(
        'এখানে Audience Network বা অপ্রয়োজনীয় প্লেসমেন্ট বাদ দেওয়ার অপশন থাকে। তবে নতুন অ্যাডে শুরুতে সব চালু রেখে ৭ দিন পর রিপোর্ট দেখে বাদ দিন।',
        'यहाँ से आप लो-क्वालिटी प्लेसमेंट नियंत्रित कर सकते हैं। शुरुआत के 7 दिन बाद डेटा देखकर बदलाव करें।',
        'Review Audience Controls & Placement Exclusions. Check minimum age rules only if legally required.'
      ),
    },
    {
      id: 'attribution',
      title: L('Attribution Setting ঠিক রাখা', 'Attribution Setting जाँचें', 'Attribution Setting'),
      whereInMeta: 'Ad Set → Performance goal → Attribution setting',
      detail: L(
        'সেলস ও লিডের জন্য ডিফল্ট "7-day click or 1-day view" রাখুন। এতে Meta পুরো এক সপ্তাহের আসল কনভার্শন ডেটা ধরতে পারে।',
        'सेल्स और लीड के लिए डिफ़ॉल्ट "7-day click or 1-day view" ही रखें।',
        'Keep default "7-day click or 1-day view" so Meta’s algorithm gets full conversion signals.'
      ),
    },
    {
      id: 'pixel_capi',
      title: L('Meta Pixel ও Conversions API / Lead Form চেক', 'Meta Pixel व Conversions API जाँच', 'Pixel, Events & Instant Form CRM'),
      whereInMeta: 'All Tools → Events Manager',
      detail: L(
        'ওয়েবসাইট থাকলে Pixel ঠিকমতো Lead/Purchase ফায়ার করছে কি না দেখুন। ওয়েবসাইট না থাকলে Instant Form বা WhatsApp মেসেজ কানেকশন যাচাই করুন।',
        'वेबसाइट हो तो Pixel इवेंट्स जाँचें; बिना वेबसाइट Instant Form/WhatsApp कनेक्शन चेक करें।',
        'Verify your Pixel/CAPI tracks Lead or Purchase events cleanly before launching Lookalike or Scaling.'
      ),
    },
    {
      id: 'special_category',
      title: L('Special Ad Category পলিসি', 'Special Ad Category पॉलिसी', 'Special Ad Category Compliance'),
      whereInMeta: 'Campaign → Special Ad Categories',
      detail: L(
        'চাকরি/রিক্রুটমেন্ট হলে "Employment", লোন হলে "Credit", বাড়ি/ফ্ল্যাট হলে "Housing" অন করুন। সাধারণ ব্যবসার জন্য ফাঁকা রাখুন।',
        'जॉब के लिए "Employment", लोन के लिए "Credit", प्रॉपर्टी के लिए "Housing" ऑन करें।',
        'Toggle Employment / Housing / Credit / Politics strictly when applicable to avoid account bans.'
      ),
      warning: L(
        'Employment চালু থাকলে বয়স (Age) বা Gender দিয়ে আলাদা Value Rule দেবেন না।',
        'Employment चालू होने पर Age या Gender पर Value Rule न लगाएँ।',
        'Do not restrict Age or Gender on Employment/Housing/Credit campaigns.'
      ),
    },
    {
      id: 'utm_tracking',
      title: L('UTM ও নামকরণ (Tracking Parameters)', 'UTM और साफ़ नामकरण', 'URL Parameters (UTM) & Naming'),
      whereInMeta: 'Ad level → Tracking → URL parameters',
      detail: L(
        'প্রতিটি ক্যাম্পেইন/অ্যাডে পরিষ্কার নাম দিন (যেমন: Retarget_Video50_OfferA) এবং ওয়েবসাইট হলে utm_source=meta যোগ করুন।',
        'हर कैंपेन व ऐड का साफ़ नाम रखें और वेबसाइट पर UTM पैरामीटर जोड़ें।',
        'Use structured names (e.g. Scale_LAL1_ScriptA) so future Ads Reports match your scripts cleanly.'
      ),
    },
    {
      id: 'value_rules_check',
      title: L('Value Rules ও Automated Rules সেটআপ', 'Value Rules व Automated Rules', 'Value Rules & Automated Safety Rules'),
      whereInMeta: 'Ad Set → Value rules · All Tools → Automated rules',
      detail: L(
        'Meta-র ডিফল্ট "+50% bid" কখনো রাখবেন না। Automated Rule দিয়ে CPL বেড়ে গেলে অটো-পজ বা Frequency > 3.5 হলে নোটিফিকেশন সেট করুন।',
        'डिफ़ॉल्ट "+50% bid" हटाएँ और Automated Rule से ज़्यादा CPL पर अलर्ट/पॉज़ सेट करें।',
        'Never leave default +50% bid. Set simple Automated Rules for stop-loss CPL and fatigue alerts.'
      ),
    },
  ];
}

export function getBillingPaymentsGuide(lang: GuideLanguage): SetupChecklistItem[] {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  return [
    {
      id: 'payment_method',
      title: L('পেমেন্ট মেথড (Card / UPI / Netbanking) যোগ করা', 'पेमेंट मेथड जोड़ना', 'Add Primary & Backup Payment Method'),
      whereInMeta: 'All Tools → Billing & payments → Payment methods',
      detail: L(
        'International/Domestic অনলাইন ট্রানজ্যাকশন অন থাকা ডেবিট/ক্রেডিট কার্ড বা UPI (AutoPay) যোগ করুন। সম্ভব হলে একটি ব্যাকআপ কার্ড রাখুন।',
        'ऑनलाइन पेमेंट चालू कार्ड या UPI AutoPay जोड़ें, और हो सके तो बैकअप कार्ड रखें।',
        'Add a verified card or UPI AutoPay with online transactions enabled; add a backup method to prevent sudden ad pauses.'
      ),
    },
    {
      id: 'tax_gst',
      title: L('ব্যবসার ঠিকানা ও GST / Tax তথ্য', 'बिज़नेस पता और GST / टैक्स जानकारी', 'Business Info & Tax / GST ID'),
      whereInMeta: 'Billing & payments → Payment settings → Business info',
      detail: L(
        'ভারতে ১৮% GST বিল ও ইনপুট ক্রেডিট পেতে সঠিক GSTIN ও ব্যবসার ঠিকানা দিন।',
        'सही GSTIN और पता भरने से आपको टैक्स इनवॉइस सही मिलता है।',
        'Enter accurate legal business name, address, and Tax/GST ID for clean invoices and tax compliance.'
      ),
    },
    {
      id: 'spending_limit',
      title: L('Account Spending Limit (নিরাপত্তা সীমা)', 'Account Spending Limit सेट करें', 'Set an Account Spending Limit'),
      whereInMeta: 'Billing & payments → Payment settings → Account spending limit',
      detail: L(
        'আপনার মাসিক বাজেট অনুযায়ী একটি সর্বোচ্চ সীমা (যেমন ₹10,000 বা $150) বসিয়ে রাখুন—ভুলেও এর বেশি টাকা কাটবে না।',
        'अपने मासिक बजट के बराबर सीमा लगाएँ ताकि उससे ज़्यादा खर्च कभी न हो।',
        'Cap total lifetime spend to protect against accidental over-spending while learning.'
      ),
    },
    {
      id: 'threshold_check',
      title: L('Payment Threshold ও Prepaid ব্যালেন্স', 'Payment Threshold व बैलेंस', 'Monitor Payment Threshold & Invoices'),
      whereInMeta: 'Billing & payments → Payment activity',
      detail: L(
        'প্রিপেইড (UPI/Wallet) হলে সবসময় কমপক্ষে ৩–৪ দিনের বাজেট জমা রাখুন। পোস্টপেইড কার্ডে পেমেন্ট থ্রেশহোল্ডের দিনে কার্ডে পর্যাপ্ত টাকা রাখুন।',
        'Prepaid में 3–4 दिन का बैलेंस रखें; कार्ड में Billing तारीख पर पर्याप्त राशि रखें।',
        'Keep 3–4 days of budget topped up (prepaid) or clear balance before your billing threshold date.'
      ),
      warning: L(
        'পেমেন্ট ফেল হলে অ্যাড বন্ধ হয়ে Learning Phase নষ্ট হয়—তাই কখনো ব্যালেন্স শূন্য হতে দেবেন না।',
        'पेमेंट फेल होने से ऐड रुक जाता है और Learning Phase खराब होता है।',
        'Failed payments halt delivery and reset Meta’s Learning Phase.'
      ),
    },
    {
      id: 'ad_account_currency',
      title: L('Time Zone ও Currency মিলিয়ে নেওয়া', 'Time Zone व Currency जाँचें', 'Verify Ad Account Currency & Time Zone'),
      whereInMeta: 'Billing & payments → Payment settings',
      detail: L(
        'ক্যাম্পেইন চালানোর আগেই নিশ্চিত করুন কারেন্সি (INR/BDT/NPR/USD) ও টাইম জোন সঠিক—একবার অ্যাড চললে এগুলো আর বদলানো যায় না।',
        'ऐड चलाने से पहले Currency और Time Zone जांच लें — बाद में इन्हें बदला नहीं जा सकता।',
        'Confirm Currency and Time Zone match your country before launching; Meta locks them permanently once active.'
      ),
    },
  ];
}
