import type { BusinessGoal, BusinessProfile, CampaignPlan, GuideLanguage } from './campaign';
import { tr } from '../data/presets';

export type BusinessSuiteShell = 'mbs' | 'dashboard';

export type BusinessSuiteViewId =
  | 'home'
  | 'notifications'
  | 'inbox'
  | 'content'
  | 'content_stories'
  | 'content_ab_tests'
  | 'content_feed'
  | 'content_mentions'
  | 'content_clips'
  | 'playlists'
  | 'crosspost'
  | 'creator_hub'
  | 'planner'
  | 'ads'
  | 'insights'
  | 'monetisation'
  | 'settings'
  | 'dashboard_library'
  | 'bulk_upload_items'
  | 'reel_editor';

export type SuitePostType = 'post' | 'reel' | 'story' | 'ad_post';
export type SuitePostStatus =
  | 'published'
  | 'scheduled'
  | 'draft'
  | 'expiring'
  | 'expired'
  | 'ad_post';

export type SuiteCtaType =
  | 'Get messages'
  | 'Get WhatsApp messages'
  | 'Get calls'
  | 'Learn more'
  | 'None';

export interface SyncedSuitePost {
  id: string;
  type: SuitePostType;
  status: SuitePostStatus;
  title: string;
  caption: string;
  hookLine: string;
  ctaType: SuiteCtaType;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  playlistName: string;
  location: string;
  collaborator: string;
  peopleTag: string;
  aiLabel: boolean;
  shareToStory: boolean;
  shareToGroups: boolean;
  remixEnabled: boolean;
  useAsAd: boolean;
  boostRecommended: boolean;
  highQualityCreative: boolean;
  strategyReason: string;
  thumbnailIndex: number;
  uploadProgress: number; // 0-100
  copyrightStatus: 'checking' | 'safe';
  viewsCount: number;
  viewersCount: number;
  engagementCount: number;
  followsCount: number;
  impressionsCount: number;
  commentsCount: number;
  watchTimeLabel: string;
}

export interface SuiteToolActivation {
  toolId:
    | 'home'
    | 'content'
    | 'bulk_upload'
    | 'dashboard_library'
    | 'planner'
    | 'playlists'
    | 'creator_hub'
    | 'inbox'
    | 'insights'
    | 'ads_sync'
    | 'monetisation'
    | 'settings';
  labelEn: string;
  labelBn: string;
  labelHi: string;
  targetView: BusinessSuiteViewId;
  activeForStrategy: boolean;
  priority: 'critical' | 'recommended' | 'optional';
  reason: string;
  howToUse: string;
}

export interface InboxAutomationRule {
  trigger: string;
  reply: string;
  goal: string;
}

export interface BusinessSuitePlan {
  id: string;
  businessKey: string;
  campaignId?: string;
  createdAt: string;
  pageName: string;
  executiveSummary: string;
  syncStrategyVerdict: string;
  existingPostVsUploadNewGuide: string;
  playlists: string[];
  posts: SyncedSuitePost[];
  inboxAutomations: InboxAutomationRule[];
  toolActivations: SuiteToolActivation[];
  recommendedWeeklyRhythm: string[];
  instagramConnectTip: string;
}

export const BUSINESS_SUITE_PLANS_KEY = 'adpilot_business_suite_plans_v1';

export function getSuiteBusinessKey(companyName?: string): string {
  const clean = (companyName || '').trim().toLowerCase().replace(/\s+/g, '_');
  return clean || 'default_business';
}

export function loadBusinessSuitePlans(): BusinessSuitePlan[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(BUSINESS_SUITE_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BusinessSuitePlan =>
        Boolean(item && typeof item === 'object' && typeof item.businessKey === 'string' && Array.isArray(item.posts))
    );
  } catch {
    return [];
  }
}

export function saveBusinessSuitePlans(plans: BusinessSuitePlan[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BUSINESS_SUITE_PLANS_KEY, JSON.stringify(plans));
  } catch {
    // ignore storage errors
  }
}

export function getTodayIsoOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function buildDefaultToolActivations(
  business: Partial<BusinessProfile>,
  plan: CampaignPlan | null,
  guideLanguage: GuideLanguage
): SuiteToolActivation[] {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const goal: BusinessGoal = business.goal || 'leads';
  const combined = `${business.companyName || ''} ${business.productOrService || ''} ${business.keyOffer || ''}`.toLowerCase();
  const isVisualOrBrand = /(fashion|saree|kurti|beauty|salon|food|cake|cafe|decor|marble|interior|jewel|furniture|fitness|gym|video|reel|শাড়ি|সেলুন|মার্বেল|ইন্টেরিয়র|ফার্নিচার)/.test(
    combined
  );
  const isHighTrust = /(clinic|doctor|coach|course|job|hiring|legal|property|real estate|b2b|marble|interior|solar|agency|কোচিং|চাকরি|ক্লিনিক)/.test(
    combined
  );
  const hasMessageGoal = goal === 'messages' || goal === 'leads';
  const isHighBudget = Number(business.dailyBudget || 0) >= 1500;
  const objectiveLabel = plan?.objectiveStep?.recommendedObjective || goal;

  return [
    {
      toolId: 'home',
      labelEn: 'Business Suite Home',
      labelBn: 'Business Suite Home',
      labelHi: 'Business Suite Home',
      targetView: 'home',
      activeForStrategy: true,
      priority: 'critical',
      reason: L(
        'এখান থেকেই পেজ কভার, Instagram কানেক্ট, Create Post ও কমেন্ট To-do list এক নজরে ম্যানেজ করবেন।',
        'यहीं से पेज कवर, Instagram कनेक्ट, Create Post और कमेंट To-do list एक जगह से मैनेज करें।',
        'Central hub for cover photo, IG connection, quick Create Post/Reel, and unread comment to-dos.'
      ),
      howToUse: L(
        'বাম দিক থেকে Home খুলে প্রতিদিন কমেন্ট ও মেসেজ To-do list চেক করুন।',
        'बाएं से Home खोलकर रोज़ कमेंट और मैसेज To-do list चेक करें।',
        'Open Home daily to clear pending comments/messages before spending ad budget.'
      ),
    },
    {
      toolId: 'content',
      labelEn: 'Content (Posts & Reels)',
      labelBn: 'Content (Posts ও Reels)',
      labelHi: 'Content (Posts व Reels)',
      targetView: 'content',
      activeForStrategy: true,
      priority: 'critical',
      reason: L(
        `${objectiveLabel} ক্যাম্পেইনের সাথে পেজ পোস্ট মিলিয়ে রাখলে ট্রাস্ট ও অর্গানিক রিচ দুটোই বাড়ে।`,
        `${objectiveLabel} कैंपेन के साथ पेज पोस्ट सिंक रखने से भरोसा और रीच दोनों बढ़ते हैं।`,
        `Syncing organic Posts & Reels alongside your ${objectiveLabel} campaign builds social proof and boosts ad conversion.`
      ),
      howToUse: L(
        'Published, Scheduled, Drafts ও Ad posts ট্যাব থেকে কোন পোস্টকে অ্যাড হিসেবে চালাবেন তা ঠিক করুন।',
        'Published, Scheduled, Drafts और Ad posts टैब से तय करें कौन सा पोस्ट ऐड में चलाना है।',
        'Use Published, Scheduled, Drafts, and Ad posts tabs to track and pick winning posts for ads.'
      ),
    },
    {
      toolId: 'bulk_upload',
      labelEn: 'Bulk Upload Reels',
      labelBn: 'Bulk Upload Reels (একসাথে ৫০টি)',
      labelHi: 'Bulk Upload Reels',
      targetView: 'bulk_upload_items',
      activeForStrategy: isVisualOrBrand || goal === 'awareness' || goal === 'messages' || goal === 'leads',
      priority: isVisualOrBrand ? 'critical' : 'recommended',
      reason: L(
        'সপ্তাহে একবারে ৫–১০টি ভিডিও আপলোড ও শিডিউল করলে প্রতিদিন ম্যানুয়াল পোস্ট করার ঝামেলা শেষ হয়।',
        'सप्ताह में एक साथ 5–10 वीडियो अपलोड व शेड्यूल करने से रोज़ पोस्ट करने का समय बचता है।',
        'Upload up to 50 reels (10 GB each) in one batch and schedule dates/times automatically.'
      ),
      howToUse: L(
        'Create post ▾ → Bulk upload reels → ভিডিও সিলেক্ট → Sequence/Schedule → Edit video → Save।',
        'Create post ▾ → Bulk upload reels → वीडियो चुनें → शेड्यूल → Edit video → Save।',
        'Create post ▾ → Bulk upload reels → pick videos → Schedule for later → Edit video → Save.'
      ),
    },
    {
      toolId: 'dashboard_library',
      labelEn: 'Business Dashboard Library',
      labelBn: 'Business Dashboard (Library)',
      labelHi: 'Business Dashboard Library',
      targetView: 'dashboard_library',
      activeForStrategy: true,
      priority: 'recommended',
      reason: L(
        'কানেক্টেড Facebook + Instagram কনটেন্টের Views, Viewers, Engagement, Follows ও Watch time এক টেবিলে দেখায়।',
        'Facebook + Instagram दोनों के Views, Viewers, Engagement, Follows और Watch time एक टेबल में दिखाता है।',
        'Tracks combined FB + IG performance with Viewers, Engagement, Follows, Impressions, and Watch time.'
      ),
      howToUse: L(
        'যেই রিলের Watch time ও Engagement বেশি, সেটিকেই Ads Manager-এ "Use Existing Post" করুন।',
        'जिस रील का Watch time और Engagement सबसे ज़्यादा हो, उसे Ads Manager में Use Existing Post करें।',
        'Pick top-retention reels from Content Library and turn them into paid ads.'
      ),
    },
    {
      toolId: 'planner',
      labelEn: 'Planner (Calendar)',
      labelBn: 'Planner (ক্যালেন্ডার)',
      labelHi: 'Planner (कैलेंडर)',
      targetView: 'planner',
      activeForStrategy: true,
      priority: 'critical',
      reason: L(
        'ক্যাম্পেইন লঞ্চের দিন এবং পেজ পোস্টের তারিখ একই ক্যালেন্ডারে সাজালে কনসিসটেন্সি বজায় থাকে।',
        'कैंपेन लॉन्च और पेज पोस्ट एक कैलेंडर में रहने से पोस्टिंग नियमित रहती है।',
        'Align organic post drops right alongside paid campaign launch and refresh windows.'
      ),
      howToUse: L(
        'সপ্তাহের সক্রিয় দিনগুলো দেখে ফাঁকা দিনে রিল বা স্টোরি শিডিউল করুন।',
        'कैलेंडर में खाली दिन देखकर उस दिन रील या स्टोरी शेड्यूल करें।',
        'Fill calendar gaps with scheduled Reels/Stories before your ad burst.'
      ),
    },
    {
      toolId: 'inbox',
      labelEn: 'Inbox & Automations',
      labelBn: 'Inbox ও অটো-রিপ্লাই',
      labelHi: 'Inbox और ऑटो-रिप्लाई',
      targetView: 'inbox',
      activeForStrategy: hasMessageGoal || isHighTrust,
      priority: hasMessageGoal ? 'critical' : 'recommended',
      reason: L(
        'বিজ্ঞাপন থেকে আসা মেসেজে ৫ মিনিটের মধ্যে উত্তর দিলে লিড ক্লোজিং রেট দ্বিগুণ হয়।',
        'विज्ञापन से आए मैसेज का 5 मिनट में जवाब देने से क्लोज़िंग रेट तेज़ी से बढ़ता है।',
        'Instant greeting & FAQ automations prevent paid message/WhatsApp leads from going cold.'
      ),
      howToUse: L(
        'তৈরি করা Instant Reply এবং FAQ টেমপ্লেট কপি করে Meta Inbox Automations-এ পেস্ট করুন।',
        'तैयार Instant Reply और FAQ टेम्पलेट कॉपी करके Inbox Automations में लगाएं।',
        'Copy the pre-built greeting and FAQ replies directly into Inbox Automations.'
      ),
    },
    {
      toolId: 'ads_sync',
      labelEn: 'Ads & Existing Post Sync',
      labelBn: 'Ads ও Existing Post সিঙ্ক',
      labelHi: 'Ads व Existing Post सिंक',
      targetView: 'ads',
      activeForStrategy: true,
      priority: 'critical',
      reason: L(
        'অর্গানিক পোস্টে লাইক/কমেন্ট জমে গেলে সেটিকেই অ্যাড হিসেবে চালালে ট্রাস্ট ও CTR বাড়ে।',
        'ऑर्गेनिक पोस्ट पर लाइक/कमेंट आने के बाद उसे ऐड बनाने से भरोसा और CTR बढ़ता है।',
        'Decide cleanly between creating a fresh Ad Manager upload vs reusing a proven organic Post ID.'
      ),
      howToUse: L(
        'যে পোস্টে ভালো অর্গানিক ভিউ আছে তা Ads tab থেকে "Use Existing Post" গাইড ফলো করে অ্যাডে যুক্ত করুন।',
        'जिस पोस्ट पर अच्छा ऑर्गेनिक व्यू हो, उसे "Use Existing Post" गाइड से ऐड में जोड़ें।',
        'Follow the Boost vs Use Existing Post checklist to preserve social proof.'
      ),
    },
    {
      toolId: 'insights',
      labelEn: 'Insights (Viewers Metric)',
      labelBn: 'Insights (Viewers মেট্রিক)',
      labelHi: 'Insights (Viewers मेट्रिक)',
      targetView: 'insights',
      activeForStrategy: true,
      priority: 'recommended',
      reason: L(
        '৩১ অক্টোবর ২০২৬ থেকে Facebook Reach বন্ধ হয়ে Viewers প্রধান মেট্রিক হচ্ছে—এখন থেকেই Viewers ট্র্যাক করুন।',
        '31 अक्टूबर 2026 से Facebook Reach की जगह Viewers मुख्य मेट्रिक होगा—अभी से ट्रैक करें।',
        'Meta is transitioning from Reach to Viewers (starting 31 Oct 2026)—track Viewers & Watch time.'
      ),
      howToUse: L(
        'প্রতি ৭ দিনে টপ ৩টি ভিডিও দেখে সেগুলোর ওপর রিটার্গেটিং অডিয়েন্স তৈরি করুন।',
        'हर 7 दिन में टॉप 3 वीडियो देखकर उनके लिए रिटारगेटिंग ऑडियंस बनाएं।',
        'Review top 3 videos weekly and feed them into Video Views custom audiences.'
      ),
    },
    {
      toolId: 'playlists',
      labelEn: 'Playlists (Series)',
      labelBn: 'Playlists (ভিডিও সিরিজ)',
      labelHi: 'Playlists (सीरीज़)',
      targetView: 'playlists',
      activeForStrategy: isVisualOrBrand || isHighTrust,
      priority: 'recommended',
      reason: L(
        'সার্ভিস/প্রোডাক্ট অনুযায়ী রিলগুলো প্লেলিস্টে সাজালে পেজে আসা কাস্টমার বেশি সময় ভিডিও দেখে।',
        'प्रोडक्ट के अनुसार रील्स को प्लेलिस्ट में रखने से विज़िटर ज़्यादा समय पेज पर रहते हैं।',
        'Group related Reels into themed playlists so profile visitors binge your proof videos.'
      ),
      howToUse: L(
        'Bulk upload করার সময় "Add to playlist" চিপ থেকে সঠিক প্লেলিস্ট সিলেক্ট করুন।',
        'Bulk upload करते समय "Add to playlist" बटन से सही प्लेलिस्ट चुनें।',
        'Tag each reel inside Bulk-upload items using the Add to playlist button.'
      ),
    },
    {
      toolId: 'creator_hub',
      labelEn: 'Creator Marketing Hub',
      labelBn: 'Creator Marketing Hub',
      labelHi: 'Creator Marketing Hub',
      targetView: 'creator_hub',
      activeForStrategy: isVisualOrBrand || isHighBudget,
      priority: isHighBudget || isVisualOrBrand ? 'recommended' : 'optional',
      reason: L(
        'নিজের প্রোডাক্ট রিভিউ বা Partnership Ads-এর জন্য লোকাল ইনফ্লুয়েন্সার খুঁজতে এটা কাজে লাগে (প্ল্যাটফর্ম ফি নেই)।',
        'लोकल क्रिएटर्स के साथ Partnership Ads चलाने के लिए उपयोगी (बिना किसी प्लेटफॉर्म फीस के)।',
        'Find local Instagram creators for authentic reviews & Partnership Ads with zero platform fees.'
      ),
      howToUse: L(
        'বাজেট ১,৫০০+/দিন বা ভিজুয়াল ব্র্যান্ড হলে Discover creators থেকে ২–৩ জন লোকাল ক্রিয়েটর শর্টলিস্ট করুন।',
        'विज़ुअल ब्रांड या बड़े बजट पर Discover creators से 2–3 लोकल क्रिएटर चुनें।',
        'Shortlist 2–3 trusted niche creators once your core ad offer is proven.'
      ),
    },
    {
      toolId: 'monetisation',
      labelEn: 'Monetisation',
      labelBn: 'Monetisation',
      labelHi: 'Monetisation',
      targetView: 'monetisation',
      activeForStrategy: false,
      priority: 'optional',
      reason: L(
        'লিড/সেলস ব্যবসার জন্য প্রথম প্রোয়োরিটি নয়; নিয়মিত অরিজিনাল রিলস দিয়ে ফলোয়ার বাড়লে পরে চেক করুন।',
        'लीड/सेल बिज़नेस के लिए पहली प्राथमिकता नहीं; फॉलोअर्स बढ़ने के बाद इसे देखें।',
        'Secondary priority for lead/sales businesses; review eligibility once organic volume grows.'
      ),
      howToUse: L(
        'কপিরাইট-মুক্ত অরিজিনাল ভিডিও আপলোড রাখুন যাতে Monetisation পলিসি সবসময় সুরক্ষিত থাকে।',
        'कॉपीराइट-फ्री ओरिजिनल वीडियो ही अपलोड करें ताकि पॉलिसी स्टेटस सुरक्षित रहे।',
        'Always verify "Your reel is safe to publish!" before saving.'
      ),
    },
    {
      toolId: 'settings',
      labelEn: 'Settings & IG Connect',
      labelBn: 'Settings ও IG Connect',
      labelHi: 'Settings और IG Connect',
      targetView: 'settings',
      activeForStrategy: true,
      priority: 'critical',
      reason: L(
        'Facebook Page-এর সাথে Instagram ও WhatsApp Business কানেক্ট না থাকলে রিয়াল অ্যাড প্লেসমেন্ট মিস হয়।',
        'Facebook पेज से Instagram और WhatsApp कनेक्ट न हो तो आधे प्लेसमेंट छूट जाते हैं।',
        'Link Instagram + WhatsApp Business so Reels/Stories & Content Library sync across both apps.'
      ),
      howToUse: L(
        'Home বা Settings থেকে "Connect Instagram" সম্পন্ন করে WhatsApp নম্বর ভেরিফাই করুন।',
        'Home या Settings से Instagram कनेक्ट और WhatsApp नंबर वेरिफाई करें।',
        'Complete "Connect Instagram" from Home and verify your WhatsApp number in Page Settings.'
      ),
    },
  ];
}
