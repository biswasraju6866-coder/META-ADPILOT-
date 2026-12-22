import { useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Check,
  Compass,
  Link2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../../types/campaign';
import { tr } from '../../data/presets';

interface AdvertisingSettingsViewProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  completedIds: string[];
  onToggleComplete: (id: string) => void;
  onAskCoach: (prompt: string) => void;
}

interface SettingGuideItem {
  id: string;
  category: 'account' | 'audience' | 'creative' | 'security';
  icon: typeof SlidersHorizontal;
  metaPath: string;
  recommendedStateBn: string;
  recommendedStateHi: string;
  recommendedStateEn: string;
  stateTone: 'on' | 'careful' | 'required';
  titleBn: string;
  titleHi: string;
  titleEn: string;
  whyBn: string;
  whyHi: string;
  whyEn: string;
  stepsBn: string[];
  stepsHi: string[];
  stepsEn: string[];
  warningBn: string;
  warningHi: string;
  warningEn: string;
}

const ADVERTISING_SETTINGS_GUIDES: SettingGuideItem[] = [
  {
    id: 'ad_account_basics',
    category: 'account',
    icon: SlidersHorizontal,
    metaPath: 'All tools (☰) → Ad account settings → Ad account setup',
    recommendedStateBn: 'অ্যাড চালানোর আগেই যাচাই করুন',
    recommendedStateHi: 'ऐड चलाने से पहले जांचें',
    recommendedStateEn: 'Verify Before 1st Ad',
    stateTone: 'required',
    titleBn: '১. Ad Account নাম, Currency ও Time Zone সেটআপ',
    titleHi: '1. Ad Account नाम, Currency और Time Zone सेटअप',
    titleEn: '1. Ad Account Name, Currency & Time Zone',
    whyBn: 'সঠিক কারেন্সি (INR/BDT/NPR/USD) ও নিজের দেশের Time Zone না দিলে ডেইলি বাজেট ভুল সময়ে রিসেট হবে এবং রিপোর্টিং গণ্ডগোল হবে।',
    whyHi: 'सही करेंसी और अपने देश का Time Zone न रखने पर रोज़ का बजट गलत समय पर रीसेट होगा और रिपोर्टिंग गड़बड़ होगी।',
    whyEn: 'Controls when your daily budget resets and how Meta invoices and reports every single rupee/taka/dollar.',
    stepsBn: [
      'Meta Ads Manager → বাম মেনু "All tools (☰)" → "Ad account settings" খুলুন।',
      '"Ad account setup"-এ ক্লিক করে পরিষ্কার নাম দিন (যেমন: YourBrand Ad Account)।',
      'Currency (যেমন: Indian Rupee INR / Bangladeshi Taka BDT / USD) এবং নিজের লোকাল Time Zone (Asia/Kolkata বা Asia/Dhaka বা Asia/Kathmandu) নিশ্চিত করুন।',
    ],
    stepsHi: [
      'Meta Ads Manager → "All tools (☰)" → "Ad account settings" खोलें।',
      '"Ad account setup" में जाकर साफ बिज़नेस नाम रखें।',
      'अपनी Currency और स्थानीय Time Zone (जैसे Asia/Kolkata, Asia/Kathmandu) की जांच करें।',
    ],
    stepsEn: [
      'Open All tools (☰) → Ad account settings → Ad account setup.',
      'Set a clear Ad Account Name matching your business brand.',
      'Confirm your exact Currency and local Time Zone before spending a single unit.',
    ],
    warningBn: 'সতর্কতা: একবার প্রথম অ্যাড চালিয়ে ফেললে Currency ও Time Zone আর পরিবর্তন করা যায় না—বদলাতে গেলে নতুন Ad Account বানাতে হয়!',
    warningHi: 'चेतावनी: पहला ऐड चलने के बाद Currency और Time Zone नहीं बदले जा सकते—बदलने के लिए नया Ad Account बनाना पड़ता है!',
    warningEn: 'Warning: Currency and Time Zone are permanently locked once your first ad spends — double-check them before publishing.',
  },
  {
    id: 'audience_segments',
    category: 'audience',
    icon: Users,
    metaPath: 'All tools (☰) → Advertising settings → Audience segments',
    recommendedStateBn: 'ON / কনফিগার করুন',
    recommendedStateHi: 'ON / कॉन्फ़िगर करें',
    recommendedStateEn: 'Configure & Keep ON',
    stateTone: 'on',
    titleBn: '২. Audience Segments (নতুন বনাম পুরোনো কাস্টমার আলাদা করা)',
    titleHi: '2. Audience Segments (नए बनाम पुराने ग्राहक अलग करना)',
    titleEn: '2. Audience Segments (Engaged vs Existing Customers)',
    whyBn: 'এখানে আপনার Custom Audience যুক্ত করলে Meta বুঝতে পারে কারা নতুন কাস্টমার আর কারা আগের ক্রেতা—রিপোর্টিং অনেক পরিষ্কার হয়।',
    whyHi: 'यहाँ अपनी Custom Audience जोड़ने से Meta नए ग्राहकों और पुराने ग्राहकों के परिणाम अलग-अलग दिखाता है।',
    whyEn: 'Tells Meta Advantage+ campaigns which people are already Engaged or Existing Customers so budget stays focused on new buyers.',
    stepsBn: [
      'All tools (☰) → "Advertising settings" → "Audience segments" খুলুন।',
      '"Engaged audience"-এ আপনার Facebook Page Engagers (30–90 দিন) Custom Audience যুক্ত করুন।',
      '"Existing customers"-এ আপনার Customer List / Past Buyers বা Lead Form Submitters অডিয়েন্স যোগ করে Save করুন।',
    ],
    stepsHi: [
      'All tools (☰) → "Advertising settings" → "Audience segments" खोलें।',
      '"Engaged audience" में अपनी Facebook Page Engagers कस्टम ऑडियंस जोड़ें।',
      '"Existing customers" में Customer List / Past Buyers ऑडियंस जोड़कर Save करें।',
    ],
    stepsEn: [
      'Open All tools (☰) → Advertising settings → Audience segments.',
      'Under "Engaged audience", attach your Facebook/Instagram Page Engagers Custom Audience.',
      'Under "Existing customers", attach your Customer List or Past Purchasers Custom Audience and click Save.',
    ],
    warningBn: 'আগে "Custom Audiences" ট্যাব থেকে অন্তত ১–২টি অডিয়েন্স বানিয়ে নিন, তারপর এখানে সেগুলো সিলেক্ট করতে পারবেন।',
    warningHi: 'पहले "Custom Audiences" टैब से 1–2 ऑडियंस बना लें, फिर वे यहाँ लिस्ट में दिखाई देंगी।',
    warningEn: 'Create your Custom Audiences first (in the Custom Audiences tab) so they appear in these dropdowns.',
  },
  {
    id: 'audience_controls',
    category: 'audience',
    icon: ShieldCheck,
    metaPath: 'All tools (☰) → Advertising settings → Audience controls & Brand safety',
    recommendedStateBn: 'সতর্কতার সাথে সেট করুন',
    recommendedStateHi: 'सावधानी से सेट करें',
    recommendedStateEn: 'Set Account Guardrails',
    stateTone: 'careful',
    titleBn: '৩. Audience Controls ও Placement Brand Safety',
    titleHi: '3. Audience Controls और Placement Brand Safety',
    titleEn: '3. Account-Level Audience Controls & Placement Exclusions',
    whyBn: 'ভুল বয়স, ভুল দেশ বা নিম্নমানের মোবাইল গেম অ্যাপে (Audience Network) বাজেট নষ্ট হওয়া আটকায়।',
    whyHi: 'गलत देश, गलत उम्र या बेकार मोबाइल गेम ऐप्स (Audience Network) पर बजट बर्बाद होने से रोकता है।',
    whyEn: 'Protects every campaign from showing ads outside your service region or on low-quality accidental-click mobile apps.',
    stepsBn: [
      'All tools (☰) → "Advertising settings" → "Audience controls"-এ যান।',
      'যদি আপনি শুধু নির্দিষ্ট দেশে ব্যবসা করেন (যেমন শুধু India বা শুধু Bangladesh), তবে Location control-এ সেই দেশ রাখুন।',
      'Minimum Age: বাচ্চাদের কাছে অ্যাড না দেখাতে চাইলে ১৮ বা ২১ বছর সেট করুন (চাকরি/Employment অ্যাড হলে ১৮+ রাখুন)।',
      'Placement Controls: প্রয়োজনে "Brand Safety and Suitability" থেকে "Inventory filter" = "Standard" রাখুন।',
    ],
    stepsHi: [
      'All tools (☰) → "Advertising settings" → "Audience controls" खोलें।',
      'अगर आप केवल एक देश में काम करते हैं तो Location control सेट करें।',
      'Minimum Age को 18+ या 21+ सेट करें ताकि बच्चों पर बजट खर्च न हो।',
      'Brand Safety में Inventory filter को "Standard" पर रखें।',
    ],
    stepsEn: [
      'Open All tools (☰) → Advertising settings → Audience controls.',
      'Set your eligible service countries if you never ship or serve internationally.',
      'Set a sensible Minimum Age (18+ or 21+, noting Employment/Housing/Credit ads require 18+).',
      'Under Brand Safety & Suitability, keep Inventory Filter at "Standard".',
    ],
    warningBn: 'খুব বেশি কঠোর Block List দেবেন না—তাহলে অ্যাডের ডেলিভারি কমে গিয়ে CPM বেড়ে যেতে পারে।',
    warningHi: 'बहुत सख्त Block List न लगाएं वरना CPM बढ़ सकता है और डिलीवरी कम हो सकती है।',
    warningEn: 'Do not over-restrict placements globally; keep Feed, Reels, and Stories open so Meta has cheap inventory.',
  },
  {
    id: 'advantage_creative_defaults',
    category: 'creative',
    icon: Wand2,
    metaPath: 'All tools (☰) → Advertising settings → Advantage+ creative',
    recommendedStateBn: 'অটো-টেক্সট চেক করে রাখুন',
    recommendedStateHi: 'ऑटो-टेक्स्ट चेक करें',
    recommendedStateEn: 'Review Auto-Enhancements',
    stateTone: 'careful',
    titleBn: '৪. Advantage+ Creative অটো-এনহ্যান্সমেন্ট সেটিংস',
    titleHi: '4. Advantage+ Creative ऑटो-एन्हांसमेंट सेटिंग्स',
    titleEn: '4. Advantage+ Creative Default Enhancements',
    whyBn: 'Meta কখনো কখনো স্বয়ংক্রিয়ভাবে ব্যানারের লেখা, মিউজিক বা রঙ বদলে দেয়—বাংলা/হিন্দি ব্যানারে এটি ডিজাইন নষ্ট করতে পারে।',
    whyHi: 'Meta कभी-कभी अपने आप बैनर का टेक्स्ट, म्यूज़िक या रंग बदल देता है—हिन्दी/बांग्ला डिज़ाइन बिगड़ सकते हैं।',
    whyEn: 'Controls whether Meta auto-adds music, auto-crops images, or generates AI text variations across your ads.',
    stepsBn: [
      'All tools (☰) → "Advertising settings" → "Advantage+ creative"-এ যান।',
      '"Visual touch-ups" ও "Image brightness/contrast" ON রাখতে পারেন।',
      '"Text generation" ও "Music" নতুনদের জন্য OFF রাখাই নিরাপদ, যাতে Meta আপনার বাংলা/হিন্দি অফার বা দাম ভুলভাবে না বদলায়।',
    ],
    stepsHi: [
      'All tools (☰) → "Advertising settings" → "Advantage+ creative" पर जाएं।',
      '"Visual touch-ups" ON रख सकते हैं।',
      '"Text generation" और "Music" शुरुआत में OFF रखें ताकि आपका ऑफर या प्राइस गलत न दिखे।',
    ],
    stepsEn: [
      'Open All tools (☰) → Advertising settings → Advantage+ creative.',
      'Visual touch-ups and aspect-ratio fitting can stay ON.',
      'Keep "AI Text generation" and auto "Music" OFF initially if you run strict price/offer banners or regional-language creatives.',
    ],
    warningBn: 'প্রতিটি নতুন অ্যাড পাবলিশ করার আগে Ad level-এ Preview দেখে নিশ্চিত হবেন যে Meta আপনার ব্যানারের দাম বা ফোন নম্বর কেটে দেয়নি।',
    warningHi: 'पब्लिश करने से पहले हमेशा Ad Preview जांच लें कि बैनर का टेक्स्ट कटा तो नहीं है।',
    warningEn: 'Always check the Ad Preview before publishing to verify your offer text is never cropped or overwritten.',
  },
  {
    id: 'connected_assets',
    category: 'account',
    icon: Link2,
    metaPath: 'Business Settings → Accounts (Pages, Instagram, WhatsApp) & Data Sources (Datasets/Pixel)',
    recommendedStateBn: 'সব অ্যাসেট লিংক রাখুন',
    recommendedStateHi: 'सभी एसेट्स लिंक रखें',
    recommendedStateEn: 'Connect All Assets',
    stateTone: 'on',
    titleBn: '৫. Facebook Page, Instagram, WhatsApp ও Pixel/Dataset কানেকশন',
    titleHi: '5. Facebook Page, Instagram, WhatsApp व Pixel/Dataset कनेक्शन',
    titleEn: '5. Connected Assets (Page, Instagram, WhatsApp & Dataset/Pixel)',
    whyBn: 'WhatsApp Business ও Instagram সঠিকভাবে লিংক না থাকলে Click-to-WhatsApp ও Instagram Reels অ্যাড চালানো যাবে না।',
    whyHi: 'WhatsApp Business और Instagram ठीक से लिंक न होने पर WhatsApp और Reels ऐड नहीं चल पाएंगे।',
    whyEn: 'Links your Page, Instagram Professional Account, WhatsApp Business number, and Pixel inside one Business Portfolio.',
    stepsBn: [
      'Meta Business Settings (business.facebook.com/settings) খুলুন।',
      'Accounts → Pages: আপনার ব্যবসার Facebook Page যোগ করুন।',
      'Accounts → Instagram accounts & WhatsApp accounts: আপনার Instagram Business ও WhatsApp Business নম্বর ভেরিফাই করে লিংক করুন।',
      'Data sources → Datasets: ওয়েবসাইট থাকলে Meta Pixel তৈরি করে Ad Account-এ Assign করুন।',
    ],
    stepsHi: [
      'Meta Business Settings खोलें।',
      'Accounts → Pages में अपना बिज़नेस Facebook Page जोड़ें।',
      'Instagram accounts और WhatsApp accounts में अपना बिज़नेस नंबर OTP से वेरिफाई करके जोड़ें।',
      'अगर वेबसाइट है तो Data sources → Datasets में Meta Pixel लिंक करें।',
    ],
    stepsEn: [
      'Open Meta Business Settings (business.facebook.com/settings).',
      'Under Accounts, connect your Facebook Page, Instagram Professional Account, and WhatsApp Business number.',
      'Under Data sources → Datasets, link your Meta Pixel (if using a website) and assign it to your Ad Account.',
    ],
    warningBn: 'সাধারণ ব্যক্তিগত WhatsApp দিয়ে Click-to-WhatsApp অ্যাড চলে না—ফ্রি "WhatsApp Business" অ্যাপ ব্যবহার করুন।',
    warningHi: 'सामान्य WhatsApp से Click-to-WhatsApp ऐड नहीं चलते—मुफ़्त "WhatsApp Business" ऐप इस्तेमाल करें।',
    warningEn: 'Personal WhatsApp accounts cannot run Click-to-WhatsApp ads — switch the number to the free WhatsApp Business app.',
  },
  {
    id: 'security_roles_notifications',
    category: 'security',
    icon: Bell,
    metaPath: 'Ad account settings → Ad account roles + Notification settings + Two-Factor Auth',
    recommendedStateBn: 'অবশ্যই ON রাখুন',
    recommendedStateHi: 'अनिवार्य रूप से ON रखें',
    recommendedStateEn: 'Mandatory Security ON',
    stateTone: 'required',
    titleBn: '৬. ২-ফ্যাক্টর সিকিউরিটি (2FA), টিম অ্যাক্সেস ও নোটিফিকেশন অ্যালার্ট',
    titleHi: '6. टू-फ़ैक्टर सिक्योरिटी (2FA), टीम रोल और नोटिफिकेशन अलर्ट',
    titleEn: '6. Two-Factor Authentication (2FA), Roles & Billing/Rejection Alerts',
    whyBn: '2FA চালু না থাকলে Meta যেকোনো সময় সিকিউরিটির কারণে Ad Account বন্ধ (Restrict) করে দিতে পারে।',
    whyHi: '2FA चालू न होने पर Meta सुरक्षा कारणों से Ad Account को कभी भी Restrict कर सकता है।',
    whyEn: 'Prevents sudden ad account locks and alerts you instantly if a payment fails or an ad gets rejected.',
    stepsBn: [
      'Meta Accounts Center → Password and security → Two-factor authentication (2FA) অবশ্যই চালু করুন।',
      'Business Settings → Business info: আপনার ইমেইল ভেরিফাই করুন এবং সম্ভব হলে ২য় একজন বিশ্বস্ত Backup Admin যোগ করুন।',
      'Ad account settings → Notification settings: "Ad rejected", "Payment failed", এবং "Account spending limit reached" ইমেইল অ্যালার্ট ON করুন।',
    ],
    stepsHi: [
      'Meta Accounts Center → Password and security में Two-factor authentication (2FA) चालू करें।',
      'Business Settings → Business info में अपना ईमेल वेरिफाई करें और एक भरोसेमंद Backup Admin जोड़ें।',
      'Notification settings में "Ad rejected" और "Payment failed" अलर्ट ON रखें।',
    ],
    stepsEn: [
      'Enable Two-Factor Authentication (2FA) on your personal Facebook profile in Accounts Center.',
      'Verify your business email under Business Info and add a trusted Backup Admin so you never lose access.',
      'In Notification settings, turn ON alerts for Ad Rejections, Payment Failures, and Spending Limit Reached.',
    ],
    warningBn: 'কাউকে অ্যাড চালানোর জন্য কখনোই আপনার Facebook আইডি ও পাসওয়ার্ড দেবেন না—সর্বদা "Ad account roles → Add people" দিয়ে অ্যাক্সেস দিন।',
    warningHi: 'किसी को भी अपना Facebook पासवर्ड न दें—हमेशा "Ad account roles → Add people" से ही एक्सेस दें।',
    warningEn: 'Never share your personal Facebook login password with freelancers or staff — always assign roles via Business Settings.',
  },
];

export function AdvertisingSettingsView({
  guideLanguage,
  business,
  completedIds,
  onToggleComplete,
  onAskCoach,
}: AdvertisingSettingsViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [filterCat, setFilterCat] = useState<'all' | 'account' | 'audience' | 'creative' | 'security'>('all');

  const visibleItems = ADVERTISING_SETTINGS_GUIDES.filter(
    (item) => filterCat === 'all' || item.category === filterCat
  );

  const progressPct = Math.round((completedIds.length / ADVERTISING_SETTINGS_GUIDES.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header & Progress */}
      <section data-voice-zone="suite-settings-header" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#A5B4FC]">
              {L(
                'Meta Advertising Settings · সম্পূর্ণ অ্যাকাউন্ট কনফিগারেশন',
                'Meta Advertising Settings · संपूर्ण अकाउंट कॉन्फ़िगरेशन',
                'Meta Advertising Settings · Complete Account Setup Checklist'
              )}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC] [text-wrap:balance]">
              {L(
                'অ্যাডভার্টাইজিং সেটিংস ও অডিয়েন্স কন্ট্রোল কীভাবে ঠিক করবেন',
                'Advertising Settings और Audience Controls कैसे सेट करें',
                'How to Configure Meta Advertising Settings Properly'
              )}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              {L(
                'নিচের ৬টি গুরুত্বপূর্ণ সেটিংস ঠিক করে নিলে আপনার অ্যাড অ্যাকাউন্ট নিরাপদ থাকবে, ভুল জায়গায় টাকা কাটবে না এবং Meta অ্যালগরিদম সেরা ফলাফল দেবে।',
                'नीचे दी गई 6 ज़रूरी सेटिंग्स ठीक कर लेने पर आपका ऐड अकाउंट सुरक्षित रहेगा और बजट गलत जगह खर्च नहीं होगा।',
                'Complete these 6 core settings in real Meta Ads Manager to protect your account, prevent wasted impressions, and keep reporting accurate.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="font-mono text-sm font-bold tabular-nums text-[#6EE7B7]">
                {completedIds.length}/{ADVERTISING_SETTINGS_GUIDES.length} ({progressPct}%)
              </div>
              <div className="text-[11px] text-[#94A3B8]">
                {L('সেটিংস সম্পন্ন', 'सेटिंग्स पूरी', 'settings configured')}
              </div>
            </div>
            <a
              href="https://adsmanager.facebook.com/adsmanager/manage/advertising_settings"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/30 bg-[#181447] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] hover:border-[#818CF8] hover:bg-[#231D63] hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{L('Meta Settings খুলুন', 'Meta Settings खोलें', 'Open Meta Settings')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: L('সব সেটিংস (৬)', 'सभी सेटिंग्स (6)', 'All Settings (6)') },
                { id: 'account', label: L('অ্যাকাউন্ট ও অ্যাসেট', 'अकाउंट व एसेट्स', 'Account & Assets') },
                { id: 'audience', label: L('অডিয়েন্স সেটিংস', 'ऑडियंस सेटिंग्स', 'Audience Controls') },
                { id: 'creative', label: L('ক্রিয়েটিভ ও Advantage+', 'क्रिएटिव व Advantage+', 'Advantage+ Creative') },
                { id: 'security', label: L('সিকিউরিটি ও অ্যালার্ট', 'सिक्योरिटी व अलर्ट', 'Security & Alerts') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCat(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterCat === tab.id
                    ? 'bg-[#6366F1] text-white'
                    : 'border border-[#818CF8]/22 bg-[#0D0A2E] text-[#CBD5E1] hover:bg-[#1B174D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onAskCoach(
                L(
                  `আমার ব্যবসা "${business.companyName || 'My Business'}"-এর জন্য Meta Advertising Settings-এ কোনগুলো ON আর কোনগুলো OFF রাখা উচিত?`,
                  `मेरे बिज़नेस "${business.companyName || 'My Business'}" के लिए Meta Advertising Settings में क्या ON और क्या OFF रखना चाहिए?`,
                  `For my business "${business.companyName || 'My Business'}", which Meta Advertising Settings should I turn ON vs keep OFF?`
                )
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/35 bg-[#1B174D] px-3 py-1.5 text-xs font-semibold text-[#E0E7FF] hover:bg-[#262068] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{L('AI কোচকে জিজ্ঞাসা করুন', 'AI कोच से पूछें', 'Ask Coach About Settings')}</span>
          </button>
        </div>
      </section>

      {/* Settings Guide List */}
      <div data-voice-zone="suite-settings-list" className="space-y-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isDone = completedIds.includes(item.id);
          const steps = item.stepsEn.map((enStep, idx) =>
            tr(
              guideLanguage,
              item.stepsBn[idx] ?? enStep,
              item.stepsHi[idx] ?? enStep,
              enStep
            )
          );

          return (
            <section
              key={item.id}
              className={`rounded-xl border p-5 transition-colors ${
                isDone
                  ? 'border-[#34D399]/35 bg-[#0F1A2B]/90'
                  : 'border-[#818CF8]/22 bg-[#110E35]/90'
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#181447] text-[#A5B4FC]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#F8FAFC]">
                      {L(item.titleBn, item.titleHi, item.titleEn)}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1 text-[#A5B4FC]">
                        <Compass className="h-3 w-3 shrink-0" />
                        <span>{item.metaPath}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          item.stateTone === 'on'
                            ? 'text-[#6EE7B7]'
                            : item.stateTone === 'required'
                              ? 'text-[#FCA5A5]'
                              : 'text-[#FCD34D]'
                        }`}
                      >
                        {L(item.recommendedStateBn, item.recommendedStateHi, item.recommendedStateEn)}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleComplete(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 self-start ${
                    isDone
                      ? 'border-[#34D399]/50 bg-[#10B981]/20 text-[#6EE7B7]'
                      : 'border-[#818CF8]/30 bg-[#181447] text-[#E0E7FF] hover:bg-[#231D63]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {isDone
                      ? L('সম্পন্ন হয়েছে', 'पूरा हुआ', 'Completed')
                      : L('ঠিক করা হলে টিক দিন', 'होने पर टिक करें', 'Mark Done')}
                  </span>
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">
                {L(item.whyBn, item.whyHi, item.whyEn)}
              </p>

              <ol className="mt-3 space-y-2 border-t border-[#818CF8]/15 pt-3 text-xs leading-relaxed text-[#E2E8F0]">
                {steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="font-mono flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-[11px] font-bold text-[#C7D2FE]">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#FDE68A]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
                <span>{L(item.warningBn, item.warningHi, item.warningEn)}</span>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
