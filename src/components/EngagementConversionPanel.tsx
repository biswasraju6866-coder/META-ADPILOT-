import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  FileText,
  Globe,
  Info,
  Instagram,
  Layers,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import type { BusinessGoal, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

export type EngagementConvLocation =
  | 'message_destinations'
  | 'instagram_live'
  | 'on_your_ad'
  | 'calls'
  | 'website'
  | 'instagram_or_facebook';

export type LeadsConvLocation =
  | 'instant_forms_and_messenger'
  | 'instagram_live'
  | 'website'
  | 'instant_forms'
  | 'messenger'
  | 'instagram'
  | 'whatsapp'
  | 'calls'
  | 'app';

interface EngagementConversionPanelProps {
  guideLanguage: GuideLanguage;
  goal: BusinessGoal;
  objective: string;
  conversionLocationFallback?: string;
  websiteOrPhone?: string;
  pageName: string;
  igHandle: string;
  phoneNumber: string;
  dailyBudgetLabel: string;
  performanceGoalFallback: string;
  hasValueRules: boolean;
  valueRulesCount?: number;
  onOpenValueRules: () => void;
  onOpenAutoRules: () => void;
  onOpenEventsManager?: () => void;
}

const ENGAGEMENT_LOCATION_META: Array<{
  id: EngagementConvLocation;
  label: string;
  icon: typeof MessageSquare;
  bestTagBn: string;
  bestTagHi: string;
  bestTagEn: string;
  recommended?: boolean;
  whenToUseBn: string;
  whenToUseHi: string;
  whenToUseEn: string;
}> = [
  {
    id: 'message_destinations',
    label: 'Message destinations',
    icon: MessageSquare,
    bestTagBn: '⭐ সেরা অপশন',
    bestTagHi: '⭐ बेस्ट विकल्प',
    bestTagEn: '⭐ Best Choice',
    recommended: true,
    whenToUseBn: 'সরাসরি WhatsApp / Messenger / Instagram-এ মেসেজ ও লিড পাওয়ার জন্য এটিই সবচেয়ে ভালো।',
    whenToUseHi: 'सीधे WhatsApp / Messenger / Instagram पर मैसेज और लीड पाने के लिए यह सबसे बेस्ट है।',
    whenToUseEn: 'Best for direct WhatsApp, Messenger & Instagram inquiries and sales.',
  },
  {
    id: 'calls',
    label: 'Calls',
    icon: Phone,
    bestTagBn: 'জরুরি কল লিড',
    bestTagHi: 'कॉल लीड',
    bestTagEn: 'Phone Calls',
    whenToUseBn: 'ক্লিনিক, সার্ভিস বা জরুরি কনসালটেশনে সরাসরি ফোন কল চাইলে এটি নিন।',
    whenToUseHi: 'जब ग्राहक से सीधे फ़ोन कॉल चाहिए तो इसे चुनें।',
    whenToUseEn: 'Great when customers prefer calling your business directly.',
  },
  {
    id: 'on_your_ad',
    label: 'On your ad',
    icon: Video,
    bestTagBn: 'ভিডিও ভিউ ও লাইক',
    bestTagHi: 'वीडियो व्यूज़',
    bestTagEn: 'Video Views',
    whenToUseBn: 'সস্তায় ভিডিও ভিউ (ThruPlay) ও পোস্ট রিচ বাড়িয়ে পরে রিটার্গেটিং করার জন্য দারুণ।',
    whenToUseHi: 'सस्ते में वीडियो व्यूज़ (ThruPlay) और पोस्ट रीच बढ़ाकर रीटारगेटिंग के लिए बढ़िया।',
    whenToUseEn: 'Best for building cheap ThruPlay video view audiences for retargeting.',
  },
  {
    id: 'website',
    label: 'Website',
    icon: Globe,
    bestTagBn: 'Pixel লাগবে',
    bestTagHi: 'Pixel ज़रूरी',
    bestTagEn: 'Needs Pixel',
    whenToUseBn: 'শুধু আপনার ওয়েবসাইট ও Meta Pixel/Dataset চালু থাকলে এটি ব্যবহার করুন।',
    whenToUseHi: 'तभी चुनें जब वेबसाइट पर Meta Pixel/Dataset सेटअप हो।',
    whenToUseEn: 'Only use if your website has an active Meta Pixel / Dataset.',
  },
  {
    id: 'instagram_or_facebook',
    label: 'Instagram or Facebook',
    icon: Users,
    bestTagBn: 'পেজ ভিজিট',
    bestTagHi: 'पेज विज़िट',
    bestTagEn: 'Page Visits',
    whenToUseBn: 'Page Likes এখন বন্ধ—এর বদলে Instagram Profile ও Facebook Page ভিজিট বাড়াতে নিন।',
    whenToUseHi: 'Page Likes बंद है—इसके बदले Instagram और Facebook पेज विज़िट बढ़ाने के लिए चुनें।',
    whenToUseEn: 'Use to grow Instagram profile and Facebook Page visits.',
  },
  {
    id: 'instagram_live',
    label: 'Instagram live video',
    icon: Radio,
    bestTagBn: 'শুধু Live-এর জন্য',
    bestTagHi: 'केवल Live के लिए',
    bestTagEn: 'Live Only',
    whenToUseBn: 'কেবল যখন Instagram-এ লাইভ ভিডিও চালাচ্ছেন তখনই ব্যবহার করুন।',
    whenToUseHi: 'सिर्फ़ Instagram पर लाइव वीडियो चलाते समय ही इसका उपयोग करें।',
    whenToUseEn: 'Only select while broadcasting an Instagram Live video.',
  },
];

const LEADS_LOCATION_META: Array<{
  id: LeadsConvLocation;
  group: 'combo' | 'single';
  label: string;
  icon: typeof MessageSquare;
  bestTagBn: string;
  bestTagHi: string;
  bestTagEn: string;
  recommended?: boolean;
  metaBadge?: string;
  whenToUseBn: string;
  whenToUseHi: string;
  whenToUseEn: string;
}> = [
  {
    id: 'instant_forms_and_messenger',
    group: 'combo',
    label: 'Instant forms and Messenger',
    icon: Layers,
    bestTagBn: 'কম্বো (ফর্ম + চ্যাট)',
    bestTagHi: 'कॉम्बो (फॉर्म + चैट)',
    bestTagEn: 'Form + Chat Combo',
    whenToUseBn: 'Meta নিজেই ঠিক করবে কাকে Instant Form দেখাবে আর কাকে Messenger-এ নিয়ে যাবে। বাজেট বড় হলে ভালো।',
    whenToUseHi: 'Meta खुद तय करेगा कि किसे Instant Form दिखे और किसे Messenger चैट। बड़े बजट के लिए बढ़िया।',
    whenToUseEn: 'Meta automatically sends each person to either an Instant Form or Messenger.',
  },
  {
    id: 'instant_forms',
    group: 'single',
    label: 'Instant forms',
    icon: FileText,
    bestTagBn: '⭐ সেরা ও সহজ',
    bestTagHi: '⭐ सबसे बेस्ट',
    bestTagEn: '⭐ Recommended',
    recommended: true,
    metaBadge: 'Recommended',
    whenToUseBn: 'ওয়েবসাইট ছাড়াই Facebook/Instagram-এর ভেতর নাম, নম্বর ও শহর নেওয়ার সবচেয়ে সেরা ও কম খরচের লিড অপশন!',
    whenToUseHi: 'बिना वेबसाइट के नाम, नंबर और शहर लेने का सबसे सस्ता और आसान विकल्प!',
    whenToUseEn: 'Best low-cost option to collect verified name, phone & city without needing a website.',
  },
  {
    id: 'whatsapp',
    group: 'single',
    label: 'WhatsApp',
    icon: MessageCircle,
    bestTagBn: 'লোকাল লিড (সেরা)',
    bestTagHi: 'लोकल लीड (बेस्ट)',
    bestTagEn: 'Best Local Leads',
    whenToUseBn: 'গ্রাহকের সাথে সরাসরি WhatsApp-এ চ্যাট করে বিক্রি করতে চাইলে এটি সেরা। WhatsApp Business পেজে লিংক থাকতে হবে।',
    whenToUseHi: 'सीधे WhatsApp पर चैट करके बिक्री करनी हो तो सबसे बढ़िया।',
    whenToUseEn: 'Ideal when you want instant WhatsApp chats with buyers (needs linked WhatsApp Business).',
  },
  {
    id: 'calls',
    group: 'single',
    label: 'Calls',
    icon: Phone,
    bestTagBn: 'সরাসরি কল',
    bestTagHi: 'सीधी कॉल',
    bestTagEn: 'Direct Calls',
    whenToUseBn: 'জরুরি সার্ভিস, ক্লিনিক বা হাই-টিকিট ব্যবসার জন্য যেখানে মানুষ সরাসরি ফোন করতে চায়।',
    whenToUseHi: 'क्लीनिक/सर्विस के लिए जहाँ ग्राहक सीधे कॉल करते हैं।',
    whenToUseEn: 'Great for clinics, local services, and high-ticket inquiries via phone.',
  },
  {
    id: 'messenger',
    group: 'single',
    label: 'Messenger',
    icon: MessageSquare,
    bestTagBn: 'Facebook চ্যাট',
    bestTagHi: 'Facebook चैट',
    bestTagEn: 'FB Chat Leads',
    whenToUseBn: 'যদি WhatsApp না থাকে বা Facebook Inbox-এ অটো-রিপ্লাই দিয়ে লিড নিতে চান।',
    whenToUseHi: 'Facebook Inbox से ऑटो-रिप्लाई के ज़रिए लीड लेने के लिए।',
    whenToUseEn: 'Use if you manage leads inside Facebook Page Inbox.',
  },
  {
    id: 'instagram',
    group: 'single',
    label: 'Instagram',
    icon: Instagram,
    bestTagBn: 'IG DM লিড',
    bestTagHi: 'IG DM लीड',
    bestTagEn: 'IG DM Leads',
    whenToUseBn: 'তরুণ অডিয়েন্স, ফ্যাশন, বিউটি বা রিলস-নির্ভর ব্যবসার জন্য Instagram DM লিড ভালো কাজ করে।',
    whenToUseHi: 'युवा ऑडियंस, फ़ैशन या ब्यूटी बिज़नेस के लिए IG DM बढ़िया है।',
    whenToUseEn: 'Strong for youth, fashion, beauty, and Reels-driven brands on Instagram.',
  },
  {
    id: 'website',
    group: 'single',
    label: 'Website',
    icon: Globe,
    bestTagBn: 'Pixel + CRM লাগবে',
    bestTagHi: 'Pixel + CRM ज़रूरी',
    bestTagEn: 'Needs Pixel/CRM',
    whenToUseBn: 'শুধু নিজস্ব ওয়েবসাইটে Meta Pixel ও Conversions API (Events Manager) সেটআপ থাকলে এটি ব্যবহার করুন।',
    whenToUseHi: 'केवल तभी चुनें जब वेबसाइट पर Meta Pixel व CAPI (Events Manager) सेट हो।',
    whenToUseEn: 'Use only if your website has Meta Pixel & Conversions API set up in Events Manager.',
  },
  {
    id: 'app',
    group: 'single',
    label: 'App',
    icon: Smartphone,
    bestTagBn: 'মোবাইল অ্যাপ',
    bestTagHi: 'मोबाइल ऐप',
    bestTagEn: 'Mobile App',
    whenToUseBn: 'আপনার নিজস্ব Android/iOS অ্যাপ ও Meta SDK যুক্ত থাকলে কেবল তখনই নির্বাচন করুন।',
    whenToUseHi: 'केवल तभी चुनें जब आपका अपना ऐप और Meta SDK सेट हो।',
    whenToUseEn: 'Only select if you have a published mobile app connected via Meta SDK.',
  },
  {
    id: 'instagram_live',
    group: 'single',
    label: 'Instagram live video',
    icon: Radio,
    bestTagBn: 'শুধু Live-এর জন্য',
    bestTagHi: 'सिर्फ Live हेतु',
    bestTagEn: 'Live Only',
    whenToUseBn: 'কেবল যখন Instagram-এ লাইভ করছেন তখনই ব্যবহার করুন—নাহলে Meta-তে এরর আসতে পারে।',
    whenToUseHi: 'केवल Instagram लाइव करते समय चुनें।',
    whenToUseEn: 'Only choose while broadcasting an Instagram Live video.',
  },
];

export function EngagementConversionPanel({
  guideLanguage,
  goal,
  objective,
  conversionLocationFallback = '',
  websiteOrPhone = '',
  pageName,
  igHandle,
  phoneNumber,
  dailyBudgetLabel,
  performanceGoalFallback,
  hasValueRules,
  valueRulesCount = 0,
  onOpenValueRules,
  onOpenAutoRules,
  onOpenEventsManager,
}: EngagementConversionPanelProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const hasWebsiteUrl = /^https?:|^www\./i.test(websiteOrPhone.trim());
  const defaultMode: 'engagement' | 'leads' =
    objective.toLowerCase().includes('lead') || goal === 'leads'
      ? 'leads'
      : 'engagement';

  const [panelMode, setPanelMode] = useState<'engagement' | 'leads'>(defaultMode);

  const isWebsiteLike =
    goal === 'traffic' ||
    conversionLocationFallback.toLowerCase().includes('website');

  const [engLocation, setEngLocation] = useState<EngagementConvLocation>(
    isWebsiteLike ? 'website' : 'message_destinations'
  );

  const [leadLocation, setLeadLocation] = useState<LeadsConvLocation>(
    hasWebsiteUrl && isWebsiteLike ? 'website' : 'instant_forms'
  );

  const [msgMode, setMsgMode] = useState<'automatic' | 'manual'>('manual');
  const [msgApps, setMsgApps] = useState({
    messenger: false,
    instagram: false,
    whatsapp: true,
  });
  const [adsDataSharing, setAdsDataSharing] = useState(false);
  const [engagementType, setEngagementType] = useState<
    'video_plays' | 'post_engagement' | 'event_responses' | 'reminders'
  >('video_plays');
  const [videoPerfGoal, setVideoPerfGoal] = useState<'thruplay' | '2s_views'>('thruplay');
  const [videoCostGoal, setVideoCostGoal] = useState('');
  const [videoFreqMode, setVideoFreqMode] = useState<'cap' | 'target'>('cap');
  const [showVideoVrBanner, setShowVideoVrBanner] = useState(true);
  const [localCopiedKey, setLocalCopiedKey] = useState<string | null>(null);
  const [freqCapEnabled, setFreqCapEnabled] = useState(false);
  const [freqCapMax, setFreqCapMax] = useState('2');
  const [freqCapDays, setFreqCapDays] = useState('7');
  const [dynamicCreative, setDynamicCreative] = useState(false);
  const [liveVideoAd, setLiveVideoAd] = useState(false);

  const copyLocal = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setLocalCopiedKey(key);
    window.setTimeout(() => {
      setLocalCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };
  const [visitIg, setVisitIg] = useState(true);
  const [visitFb, setVisitFb] = useState(true);
  const [bidStrategyVisit, setBidStrategyVisit] = useState<'highest' | 'cost_cap'>('highest');

  const activeEngMeta =
    ENGAGEMENT_LOCATION_META.find((m) => m.id === engLocation) ??
    ENGAGEMENT_LOCATION_META[0];
  const activeLeadMeta =
    LEADS_LOCATION_META.find((m) => m.id === leadLocation) ??
    LEADS_LOCATION_META[1];

  const renderValueRulesRow = () => (
    <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#1C1E21]">
            <span>Value rules</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                hasValueRules
                  ? 'bg-[#DCFCE7] text-[#047857]'
                  : 'bg-[#E2E8F0] text-[#475569]'
              }`}
            >
              Enabled: {hasValueRules ? `Yes (${valueRulesCount || 1})` : 'No'}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-[#606770]">
            {L(
              'নতুন/ছোট বাজেটে প্রথমে "No" রাখা নিরাপদ; পরে বয়স, শহর বা প্লেসমেন্ট অনুযায়ী বিড বাড়াতে/কমাতে Rule set তৈরি করুন।',
              'छोटे बजट में पहले "No" रखना सुरक्षित है; बाद में उम्र/लोकेशन अनुसार Rule set बनाएं।',
              'Safe to leave "No" on small starter budgets; click below to see if Value Rules fit your business.'
            )}
          </p>
        </div>
        <div className="relative inline-flex items-center">
          {!hasValueRules && (
            <span className="meta-blink-pointer pointer-events-none mr-1.5 inline-flex items-center rounded-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#10B981] px-2 py-0.5 text-[9.5px] font-extrabold text-white shadow-sm">
              {L('ক্লিক করুন →', 'क्लिक करें →', 'Click →')}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenValueRules}
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[10.5px] font-bold transition-all ${
              hasValueRules
                ? 'border-[#0A7A3A]/40 bg-[#E6F4EA] text-[#0A7A3A]'
                : 'meta-blink-target border-[#0EA5E9] bg-white text-[#0E7490] ring-2 ring-[#38BDF8]/40 hover:bg-[#ECFEFF]'
            }`}
          >
            <Plus className="h-3 w-3" />
            <span>
              {hasValueRules
                ? L('Rule set এডিট', 'Rule set एडिट', 'Edit rule set')
                : 'Create a rule set'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderMessageDestinationsBlock = () => (
    <div className="space-y-2.5 rounded-lg border border-[#0EA5E9]/35 bg-[#F0FDFA]/70 p-3">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="font-bold text-[#0F172A]">Facebook Page:</span>
        <span className="font-semibold text-[#1877F2]">{pageName}</span>
      </div>

      <div className="text-[11.5px] font-bold text-[#0F172A]">
        Message destinations
      </div>

      <label
        className={`flex cursor-pointer items-start gap-2 rounded-lg border bg-white p-2.5 ${
          msgMode === 'automatic'
            ? 'border-[#1877F2] ring-1 ring-[#1877F2]/25'
            : 'border-[#DDDFE2]'
        }`}
      >
        <input
          type="radio"
          checked={msgMode === 'automatic'}
          onChange={() => setMsgMode('automatic')}
          className="mt-0.5 h-3.5 w-3.5 accent-[#1877F2]"
        />
        <div className="min-w-0 flex-1">
          <div className="text-[11.5px] font-bold text-[#1C1E21]">
            Automatic destination{' '}
            <span className="font-normal text-[#606770]">(recommended)</span>
          </div>
          <p className="mt-0.5 text-[10px] text-[#4B5563]">
            {L(
              'Meta নিজে থেকেই Messenger, Instagram ও WhatsApp-এর মধ্যে সবচেয়ে কম খরচে মেসেজ পাঠাবে।',
              'Meta कम खर्च वाले ऐप (Messenger, IG, WhatsApp) में खुद मैसेज भेजेगा।',
              'Sends people to the messaging app where they engage most at lowest cost.'
            )}
          </p>
        </div>
      </label>

      <label
        className={`meta-blink-target flex cursor-pointer items-start gap-2 rounded-lg border bg-white p-2.5 ${
          msgMode === 'manual'
            ? 'border-[#0A7A3A] ring-2 ring-[#34D399]/60'
            : 'border-[#0EA5E9] ring-1 ring-[#38BDF8]/50'
        }`}
      >
        <input
          type="radio"
          checked={msgMode === 'manual'}
          onChange={() => setMsgMode('manual')}
          className="mt-0.5 h-3.5 w-3.5 accent-[#0A7A3A]"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-[#1C1E21]">
            <span>Manual destination</span>
            <span className="meta-blink-target rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
              {L(
                'শুধু WhatsApp চাইলে এটি ✓',
                'केवल WhatsApp के लिए ✓',
                'WhatsApp-only ✓'
              )}
            </span>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setMsgMode('manual');
                setMsgApps((p) => ({ ...p, messenger: !p.messenger }));
              }}
              className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold ${
                msgApps.messenger
                  ? 'meta-blink-target border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
              }`}
            >
              <span>
                {msgApps.messenger ? '☑' : '☐'} Messenger · {pageName}
              </span>
              <span className="text-[10px]">
                {msgApps.messenger ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setMsgMode('manual');
                setMsgApps((p) => ({ ...p, instagram: !p.instagram }));
              }}
              className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] font-semibold ${
                msgApps.instagram
                  ? 'meta-blink-target border-[#E1306C] bg-[#FDF2F8] text-[#BE185D]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
              }`}
            >
              <span>
                {msgApps.instagram ? '☑' : '☐'} Instagram · @{igHandle}
              </span>
              <span className="text-[10px]">
                {msgApps.instagram ? 'ON' : 'OFF'}
              </span>
            </button>

            <div
              className={`meta-blink-target rounded border p-2 ${
                msgApps.whatsapp
                  ? 'border-[#16A34A] bg-[#F0FDF4] ring-1 ring-[#34D399]/60'
                  : 'border-[#0EA5E9] bg-[#F8FAFC]'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  setMsgMode('manual');
                  setMsgApps((p) => ({ ...p, whatsapp: !p.whatsapp }));
                }}
                className="flex w-full items-center justify-between text-left text-[11px] font-bold text-[#15803D]"
              >
                <span>
                  {msgApps.whatsapp ? '☑' : '☐'} WhatsApp ·{' '}
                  {phoneNumber ||
                    L(
                      'আপনার WhatsApp নম্বর',
                      'आपका WhatsApp नंबर',
                      'Your WhatsApp number'
                    )}
                </span>
                <span className="text-[10px]">
                  {msgApps.whatsapp ? 'ON' : 'OFF'}
                </span>
              </button>
              {msgApps.whatsapp && (
                <div className="mt-2 space-y-1.5 border-t border-[#86EFAC]/60 pt-2 text-[10px] text-[#334155]">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      {L(
                        'নম্বর ড্রপডাউন (সর্বোচ্চ ৫০টি যুক্ত করা যায়)',
                        'नंबर ड्रॉपडाउन (अधिकतम 50 खाते)',
                        'Number selector (max 50 per Page)'
                      )}
                    </span>
                    <span className="font-mono-num font-bold">
                      {phoneNumber || '+91 ...'}
                    </span>
                  </div>
                  <label className="flex items-center justify-between gap-2">
                    <span>Ads data sharing</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setAdsDataSharing((v) => !v);
                      }}
                      className={`meta-blink-target rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                        adsDataSharing
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {adsDataSharing ? 'On' : 'Off'}
                    </button>
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      </label>

      <div className="flex items-start gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] text-red-800">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
        <span>
          {L(
            'Meta Error #2490408 এড়াতে: Performance goal হিসেবে অবশ্যই "Maximise number of conversations" রাখুন।',
            'Error #2490408 से बचने के लिए Performance goal "Maximise number of conversations" रखें।',
            'To avoid Meta error #2490408: keep Performance goal set to "Maximise number of conversations".'
          )}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-[#E4E6EB] bg-white px-2.5 py-2">
          <div className="text-[10px] text-[#606770]">Performance goal</div>
          <div className="font-bold text-[#1C1E21]">
            {performanceGoalFallback || 'Maximise number of conversations'}
          </div>
        </div>
        <div className="rounded-lg border border-[#E4E6EB] bg-white px-2.5 py-2">
          <div className="text-[10px] text-[#606770]">Cost per result goal</div>
          <div className="font-bold text-[#047857]">
            {L('ফাঁকা রাখুন (Leave blank)', 'खाली छोड़ें', 'Leave blank')}
          </div>
        </div>
      </div>

      {renderValueRulesRow()}
    </div>
  );

  return (
    <div className="space-y-3 text-xs">
      {/* Header row with Daily Budget + Mode Switcher + Automated Rules launcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {panelMode === 'leads'
              ? 'Conversion (All Leads Options)'
              : 'Conversion (All 6 Engagement Options)'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAutoRules}
            className="meta-blink-target inline-flex items-center gap-1 rounded-full border border-[#0EA5E9] bg-[#ECFEFF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0E7490] shadow-xs ring-1 ring-[#38BDF8]/50 hover:bg-[#0EA5E9] hover:text-white"
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>
              {L(
                '① Automated Rules (সেট করুন)',
                '① Automated Rules (सेट करें)',
                '① Automated Rules'
              )}
            </span>
          </button>
          {onOpenEventsManager && (
            <button
              type="button"
              onClick={onOpenEventsManager}
              className="meta-blink-target inline-flex items-center gap-1 rounded-full border border-[#16A34A] bg-[#F0FDF4] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857] shadow-xs ring-1 ring-[#34D399]/50 hover:bg-[#16A34A] hover:text-white"
            >
              <Database className="h-3 w-3" />
              <span>
                {L(
                  '② CAPI + Google Sheets (সেট করুন)',
                  '② CAPI + Google Sheets (सेट करें)',
                  '② CAPI + Google Sheets'
                )}
              </span>
            </button>
          )}
          <span className="font-mono-num rounded-full bg-[#E7F3FF] px-2.5 py-0.5 text-xs font-extrabold text-[#1877F2]">
            Daily: {dailyBudgetLabel}
          </span>
        </div>
      </div>

      {/* Clear Next-Steps Blinking Strip */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#0EA5E9]/40 bg-gradient-to-r from-[#EFF6FF] via-[#ECFEFF] to-[#ECFDF5] px-2.5 py-1.5 text-[10.5px] font-bold text-[#0C4A6E]">
        <span className="meta-blink-pointer inline-flex items-center rounded bg-[#F59E0B] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#0F172A]">
          {L('পরবর্তী ধাপ', 'अगले कदम', 'Next Steps')}
        </span>
        <span>
          {L(
            '১) নিচের সেরা অপশন বাছুন → ২) উপরের "Automated Rules" সেট করুন → ৩) "CAPI + Google Sheets" সেট করুন',
            '1) नीचे बेस्ट ऑप्शन चुनें → 2) "Automated Rules" सेट करें → 3) "CAPI + Google Sheets" सेट करें',
            '1) Pick best option below → 2) Set up "Automated Rules" → 3) Connect "CAPI + Google Sheets"'
          )}
        </span>
      </div>

      {/* Quick Objective Switcher (Engagement 6 Options vs Leads 9 Single/Combo Options) */}
      <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F1F5F9] p-0.5">
        <button
          type="button"
          onClick={() => setPanelMode('engagement')}
          className={`rounded-md px-3 py-1 text-[10.5px] font-bold transition-all ${
            panelMode === 'engagement'
              ? 'bg-white text-[#0E7490] shadow-2xs'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          Engagement (6 options)
        </button>
        <button
          type="button"
          onClick={() => setPanelMode('leads')}
          className={`rounded-md px-3 py-1 text-[10.5px] font-bold transition-all ${
            panelMode === 'leads'
              ? 'bg-white text-[#047857] shadow-2xs'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          Leads (Combo + 8 Single)
        </button>
      </div>

      {/* ==================== ENGAGEMENT MODE (6 OPTIONS) ==================== */}
      {panelMode === 'engagement' && (
        <>
          <div className="rounded-lg border border-[#0EA5E9]/35 bg-gradient-to-br from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-2.5">
            <div className="mb-1.5 flex items-center gap-1 text-[10.5px] font-extrabold text-[#0E7490]">
              <Sparkles className="h-3 w-3" />
              <span>
                {L(
                  'Engagement-এর ৬টি অপশন — কোনটি আপনার জন্য সেরা?',
                  'Engagement के 6 विकल्प — आपके लिए कौन सा सबसे बेहतर है?',
                  'All 6 Engagement Options — Which is best for you?'
                )}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ENGAGEMENT_LOCATION_META.map((opt) => {
                const Icon = opt.icon;
                const isSelected = engLocation === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setEngLocation(opt.id)}
                    className={`flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-all ${
                      isSelected
                        ? opt.recommended
                          ? 'meta-blink-target border-[#0A7A3A] bg-white shadow-2xs ring-2 ring-[#34D399]/55'
                          : 'border-[#0A7A3A] bg-white shadow-2xs ring-1 ring-[#0A7A3A]/30'
                        : opt.recommended
                          ? 'meta-blink-target border-[#16A34A]/65 bg-[#F0FDF4] hover:bg-white'
                          : 'border-[#CBD5E1] bg-white/80 hover:bg-white'
                    }`}
                  >
                    <Icon
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        isSelected
                          ? 'text-[#0A7A3A]'
                          : opt.recommended
                            ? 'text-[#15803D]'
                            : 'text-[#64748B]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[10.5px] font-bold text-[#0F172A]">
                        {opt.label}
                      </div>
                      <div
                        className={`text-[9.5px] font-semibold ${
                          opt.recommended ? 'text-[#047857]' : 'text-[#64748B]'
                        }`}
                      >
                        {L(opt.bestTagBn, opt.bestTagHi, opt.bestTagEn)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-bold text-[#1C1E21]">
              Conversion location
            </div>
            <div className="relative">
              <select
                value={engLocation}
                onChange={(e) =>
                  setEngLocation(e.target.value as EngagementConvLocation)
                }
                className="w-full appearance-none rounded-md border border-[#CBD5E1] bg-white py-2 pr-8 pl-3 text-xs font-semibold text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
              >
                {ENGAGEMENT_LOCATION_META.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} {opt.recommended ? ' (Recommended)' : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            </div>
            <p className="mt-1 flex items-start gap-1 text-[10.5px] text-[#047857]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {L(
                  activeEngMeta.whenToUseBn,
                  activeEngMeta.whenToUseHi,
                  activeEngMeta.whenToUseEn
                )}
              </span>
            </p>
          </div>

          {engLocation === 'message_destinations' && renderMessageDestinationsBlock()}

          {engLocation === 'instagram_live' && (
            <div className="space-y-2.5 rounded-lg border border-[#DDDFE2] bg-white p-3">
              <div className="text-[11px] font-bold text-[#1C1E21]">
                Live video location:{' '}
                <span className="text-[#BE185D]">@{igHandle}</span> · Page:{' '}
                {pageName}
              </div>
              <div className="flex items-start gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-2 text-[10px] text-red-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                <span>
                  {L(
                    'সতর্কতা (#2490408): Live video ছাড়া "Maximise ThruPlay views" দিলে এরর আসতে পারে—সাধারণ ব্যবসার জন্য "Message destinations" বাছুন।',
                    'चेतावनी (#2490408): सामान्य बिज़नेस के लिए "Message destinations" चुनें, लाइव न होने पर यहाँ एरर आता है।',
                    'Meta warning (#2490408): Performance goal may be unavailable unless actively streaming live. Use "Message destinations" for regular leads.'
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">
                    Performance goal
                  </div>
                  <div className="font-semibold">Maximise ThruPlay views</div>
                </div>
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">Delivery type</div>
                  <div className="font-semibold">Standard</div>
                </div>
              </div>
              {renderValueRulesRow()}
            </div>
          )}

          {engLocation === 'on_your_ad' && (
            <div className="space-y-3 rounded-lg border border-[#DDDFE2] bg-white p-3.5 text-[#1C1E21]">
              {/* Conversion location summary matching exact Meta screenshot */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEDF0] pb-2">
                <div>
                  <div className="text-[11px] font-bold text-[#1C1E21]">
                    Conversion location
                  </div>
                  <div className="text-[12.5px] font-semibold text-[#0866FF]">
                    On your ad
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyLocal(
                      'vid_setup',
                      `Conversion location: On your ad\nEngagement type: ${
                        engagementType === 'video_plays'
                          ? 'Video plays'
                          : engagementType === 'post_engagement'
                            ? 'Post engagement'
                            : engagementType === 'event_responses'
                              ? 'Event responses'
                              : 'Reminders set'
                      }\nPerformance goal: ${
                        engagementType === 'video_plays'
                          ? videoPerfGoal === 'thruplay'
                            ? 'Maximise ThruPlay views'
                            : 'Maximise 2-second continuous video views'
                          : 'Maximise post engagement'
                      }`
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-bold transition-colors ${
                    localCopiedKey === 'vid_setup'
                      ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                  }`}
                >
                  {localCopiedKey === 'vid_setup' ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {localCopiedKey === 'vid_setup'
                      ? L('কপি হয়েছে', 'कॉपी हुआ', 'Copied')
                      : L('সেটআপ কপি', 'सेटअप कॉपी', 'Copy setup')}
                  </span>
                </button>
              </div>

              {/* Engagement type */}
              <div className="space-y-1">
                <label className="text-[11.5px] font-bold text-[#1C1E21]">
                  Engagement type
                </label>
                <select
                  value={engagementType}
                  onChange={(e) =>
                    setEngagementType(e.target.value as typeof engagementType)
                  }
                  className="meta-blink-target w-full rounded-[6px] border border-[#0866FF]/60 bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#1C1E21] focus:border-[#0866FF] focus:outline-none"
                >
                  <option value="video_plays">Video plays (Recommended)</option>
                  <option value="post_engagement">Post engagement</option>
                  <option value="event_responses">Event responses</option>
                  <option value="reminders">Reminders set</option>
                </select>
              </div>

              {/* Performance goal matching exact Meta wording */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <label className="text-[11.5px] font-bold text-[#1C1E21]">
                    Performance goal
                  </label>
                  <span className="text-[10.5px] text-[#0866FF]">
                    About performance goals
                  </span>
                </div>
                {engagementType === 'video_plays' ? (
                  <>
                    <select
                      value={videoPerfGoal}
                      onChange={(e) =>
                        setVideoPerfGoal(e.target.value as 'thruplay' | '2s_views')
                      }
                      className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-2.5 py-2 text-[12.5px] font-medium text-[#1C1E21] focus:border-[#0866FF] focus:outline-none"
                    >
                      <option value="thruplay">Maximise ThruPlay views</option>
                      <option value="2s_views">Maximise 2-second continuous video views</option>
                    </select>
                    <p className="text-[11px] leading-snug text-[#4B4F56]">
                      {videoPerfGoal === 'thruplay'
                        ? "We'll try to show your video ads to people who will watch the entire video when it's shorter than 15 seconds. For longer videos, we'll try to show it to people who are likely to watch at least 15 seconds. "
                        : "We'll show your video ads to get the most 2-second continuous video plays at the lowest cost."}
                      {videoPerfGoal === 'thruplay' && (
                        <span className="font-medium text-[#0866FF]">
                          About ThruPlay views
                        </span>
                      )}
                    </p>
                  </>
                ) : (
                  <div className="rounded-[6px] border border-[#CCD0D5] bg-[#F8FAFC] px-2.5 py-2 text-[12.5px] font-semibold text-[#1C1E21]">
                    Maximise post engagement
                  </div>
                )}
              </div>

              {/* Cost per result goal matching Screenshot */}
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-[11.5px] font-bold text-[#1C1E21]">
                  <span>Cost per result goal</span>
                  <Info className="h-3.5 w-3.5 text-[#606770]" />
                </div>
                <input
                  type="text"
                  value={videoCostGoal}
                  onChange={(e) => setVideoCostGoal(e.target.value)}
                  placeholder="X.XXX"
                  className="w-full rounded-[6px] border border-[#CCD0D5] bg-white px-2.5 py-2 text-[12.5px] text-[#1C1E21] placeholder-[#8D949E] focus:border-[#0866FF] focus:outline-none"
                />
                <p className="text-[10.5px] text-[#606770]">
                  Meta will aim to spend your entire budget and get the most ThruPlays using the highest-volume bid strategy.{' '}
                  <strong className="text-[#047857]">
                    {L('(ফাঁকা রাখুন)', '(खाली छोड़ें)', '(Leave blank)')}
                  </strong>
                </p>
              </div>

              {/* Frequency control checkbox matching exact Screenshot */}
              <div className="space-y-2 rounded-lg border border-[#0EA5E9]/35 bg-[#F0F9FF] p-3">
                <div className="flex items-center gap-1 text-[11.5px] font-bold text-[#1C1E21]">
                  <span>Frequency control</span>
                  <Info className="h-3.5 w-3.5 text-[#606770]" />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-medium text-[#1C1E21]">
                  <input
                    type="checkbox"
                    checked={freqCapEnabled}
                    onChange={(e) => setFreqCapEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#0866FF]"
                  />
                  <span>Set a frequency for your ad delivery</span>
                </label>

                {freqCapEnabled && (
                  <div className="space-y-2 pl-6 text-[11px]">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="radio"
                          checked={videoFreqMode === 'cap'}
                          onChange={() => setVideoFreqMode('cap')}
                          className="accent-[#0866FF]"
                        />
                        <span>Cap (Daily বা Lifetime বাজেট)</span>
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="radio"
                          checked={videoFreqMode === 'target'}
                          onChange={() => setVideoFreqMode('target')}
                          className="accent-[#0866FF]"
                        />
                        <span>Target (শুধু Lifetime + ৭+ দিন)</span>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{videoFreqMode === 'cap' ? 'Max' : 'Avg'}</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={freqCapMax}
                        onChange={(e) => setFreqCapMax(e.target.value)}
                        className="font-mono-num w-14 rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 text-center font-bold"
                      />
                      <span>impressions every</span>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={freqCapDays}
                        onChange={(e) => setFreqCapDays(e.target.value)}
                        className="font-mono-num w-14 rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 text-center font-bold"
                      />
                      <span>days</span>
                    </div>
                    <p className="text-[10px] text-[#475569]">
                      {videoFreqMode === 'target'
                        ? L(
                            'Meta নিয়ম: Target frequency চালু রাখতে হলে Lifetime budget এবং কমপক্ষে ৭ দিনের (সর্বোচ্চ ৯০ দিন) Schedule লাগবে।',
                            'Target frequency के लिए Lifetime budget और कम से कम 7 दिन का Schedule ज़रूरी है।',
                            'Meta rule: Target frequency requires a Lifetime budget, 7–90 day schedule, and no bid control.'
                          )
                        : L(
                            'টিপস: নতুন ভিডিও অ্যাডে Cap "2 impressions every 7 days" রাখলে একই মানুষের কাছে বারবার অ্যাড গিয়ে খরচ নষ্ট হয় না।',
                            'टिप: "2 impressions every 7 days" रखने से ऐड फटीग रुकता है।',
                            'Tip: Cap at 2 impressions every 7 days to maximize unique ThruPlay viewers for retargeting.'
                          )}
                    </p>
                  </div>
                )}
              </div>

              {/* Apply an existing value rule set callout matching Screenshot */}
              {showVideoVrBanner && (
                <div className="rounded-lg border border-[#DADDE1] bg-[#F8FAFC] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1E21]" />
                      <div>
                        <div className="text-[12px] font-bold text-[#1C1E21]">
                          Apply an existing value rule set
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-[#606770]">
                          You could apply (Age and Location) to this ad set to get more outcomes from your preferred audiences, placements or conversion locations.
                        </p>
                        <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold text-[#0866FF]">
                          <button
                            type="button"
                            onClick={onOpenValueRules}
                            className="hover:underline"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={onOpenValueRules}
                            className="hover:underline"
                          >
                            Apply
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowVideoVrBanner(false)}
                      aria-label="Dismiss value rule suggestion"
                      className="text-xs text-[#606770] hover:text-[#1C1E21]"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}

              {/* Value rules row */}
              {renderValueRulesRow()}

              {/* 3-Step Video Views -> Custom Audience -> Retargeting Funnel Guide */}
              <div className="meta-blink-target space-y-2 rounded-lg border border-[#16A34A]/55 bg-gradient-to-br from-[#F0FDF4] via-[#ECFEFF] to-[#EFF6FF] p-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#047857]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {L(
                        'ভিডিও ভিউ → রিটার্গেটিং ফানেল স্ট্র্যাটেজি (হাই-কোয়ালিটি লিডের জন্য!)',
                        'वीडियो व्यू → रीटारगेटिंग फ़नल स्ट्रैटेजी',
                        'Video Views → Retargeting Funnel Strategy'
                      )}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyLocal(
                        'vid_funnel_steps',
                        'Step 1: Engagement > On your ad > Video plays > Maximise ThruPlay views\nStep 2: Audiences > Custom Audience > Video > People who watched ThruPlay / 50% / 75% (last 30-90 days)\nStep 3: Create Leads / WhatsApp / Sales campaign targeting that Video Viewers Custom Audience.'
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                      localCopiedKey === 'vid_funnel_steps'
                        ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                        : 'border-[#16A34A]/50 bg-white text-[#047857] hover:bg-[#16A34A] hover:text-white'
                    }`}
                  >
                    {localCopiedKey === 'vid_funnel_steps' ? (
                      <Check className="h-2.5 w-2.5" />
                    ) : (
                      <Copy className="h-2.5 w-2.5" />
                    )}
                    <span>
                      {localCopiedKey === 'vid_funnel_steps' ? 'Copied' : 'Copy plan'}
                    </span>
                  </button>
                </div>
                <ol className="space-y-1.5 pl-4 text-[10.5px] leading-relaxed text-[#1E293B] list-decimal">
                  <li>
                    <strong>
                      {L(
                        'ধাপ ১ (সস্তা ভিডিও ভিউ কালেক্ট):',
                        'स्टेप 1 (वीडियो व्यू इकट्ठा करें):',
                        'Step 1 (Collect cheap views):'
                      )}
                    </strong>{' '}
                    {L(
                      'এই সেটআপটি (On your ad → Video plays → ThruPlay) ৭–১০ দিন চালিয়ে এলাকার আগ্রহী দর্শকদের জমা করুন।',
                      'यह सेटअप 7–10 दिन चलाकर ThruPlay व्यूज़ जमा करें।',
                      'Run this On your ad → Video plays → ThruPlay ad for 7–10 days to build warm local viewers.'
                    )}
                  </li>
                  <li>
                    <strong>
                      {L(
                        'ধাপ ২ (Custom Audience বানান):',
                        'स्टेप 2 (Custom Audience बनाएं):',
                        'Step 2 (Build Custom Audience):'
                      )}
                    </strong>{' '}
                    {L(
                      'বাম দিকের মেনুতে Audiences → Create → Custom Audience → Video → যারা 50% বা 75% বা ThruPlay দেখেছে (গত ৩০–৯০ দিন) তাদের সিলেক্ট করুন।',
                      'Audiences → Custom Audience → Video → 50%/75%/ThruPlay (30–90 दिन) चुनें।',
                      'Go to Audiences → Custom Audience → Video → pick ThruPlay / 50% / 75% viewers (30–90 days).'
                    )}
                  </li>
                  <li>
                    <strong>
                      {L(
                        'ধাপ ৩ (রিটার্গেটিং লিড/WhatsApp):',
                        'स्टेप 3 (रीटारगेटिंग लीड/WhatsApp):',
                        'Step 3 (Retarget for quality leads):'
                      )}
                    </strong>{' '}
                    {L(
                      'এবার নতুন Engagement (WhatsApp) বা Leads (Instant Form) ক্যাম্পেইন চালিয়ে ওই Custom Audience-কে টার্গেট করুন — এতে অনেক কম খরচে সিরিয়াস লিড আসে!',
                      'अब WhatsApp या Leads कैंपेन में उसी Custom Audience को टारगेट करें — क्वालिटी लीड मिलेगी!',
                      'Launch a WhatsApp or Leads campaign targeting that Video Custom Audience for high-intent leads.'
                    )}
                  </li>
                </ol>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[10.5px] font-semibold">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={dynamicCreative}
                    onChange={(e) => setDynamicCreative(e.target.checked)}
                    className="accent-[#1877F2]"
                  />
                  <span>Dynamic creative ({dynamicCreative ? 'On' : 'Off'})</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={liveVideoAd}
                    onChange={(e) => setLiveVideoAd(e.target.checked)}
                    className="accent-[#1877F2]"
                  />
                  <span>Live video ad ({liveVideoAd ? 'On' : 'Off'})</span>
                </label>
              </div>

              <div className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-900">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {L(
                    'Schedule এরর #1487793 এড়াতে: Daily budget থাকলে অ্যাডটি অন্তত ২৪ ঘণ্টার জন্য Schedule করুন।',
                    'Error #1487793 से बचने को Daily budget एडसेट को कम से कम 24 घंटे चलाएं।',
                    'Avoid error #1487793: schedule daily-budget ad sets to run for at least 24 hours.'
                  )}
                </span>
              </div>
            </div>
          )}

          {engLocation === 'calls' && (
            <div className="space-y-2.5 rounded-lg border border-[#DDDFE2] bg-white p-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">
                    Performance goal
                  </div>
                  <div className="font-bold text-[#1C1E21]">
                    Maximise number of calls
                  </div>
                </div>
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">Facebook Page</div>
                  <div className="font-bold text-[#1877F2]">{pageName}</div>
                </div>
              </div>
              <p className="text-[10.5px] text-[#475569]">
                {L(
                  'Ad লেভেলে অবশ্যই আপনার সঠিক ফোন নম্বরটি বসান (+91 সহ), এবং অফিস আওয়ারে কল রিসিভ করার জন্য প্রস্তুত থাকুন।',
                  'Ad लेवल पर सही फोन नंबर डालें और कॉल उठाने के लिए तैयार रहें।',
                  'Add your active phone number at the Ad level and keep lines open during ad schedule hours.'
                )}
              </p>
              {renderValueRulesRow()}
            </div>
          )}

          {engLocation === 'website' && (
            <div className="space-y-2.5 rounded-lg border border-[#DDDFE2] bg-white p-3">
              <div className="space-y-2 rounded border border-[#1877F2]/30 bg-[#E7F3FF] px-2.5 py-2 text-[10.5px] text-[#1E3A8A]">
                <div className="flex items-start gap-1.5">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1877F2]" />
                  <span>
                    {L(
                      'Dataset (Pixel) প্রয়োজন! ওয়েবসাইটে Meta Pixel সেটআপ না থাকলে এটি ব্যবহার না করে "Message destinations" নিন।',
                      'Dataset (Pixel) ज़रूरी है! वेबसाइट न हो तो "Message destinations" चुनें।',
                      'Dataset (Pixel) is required to publish Website conversions. Switch to "Message destinations" if you don’t have a Pixel.'
                    )}
                  </span>
                </div>
                {onOpenEventsManager && (
                  <button
                    type="button"
                    onClick={onOpenEventsManager}
                    className="inline-flex items-center gap-1.5 rounded border border-[#1877F2]/40 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#1877F2] hover:bg-[#1877F2] hover:text-white"
                  >
                    <Database className="h-3 w-3" />
                    <span>
                      {L(
                        'Pixel, CAPI ও Google Sheets সেটআপ গাইড খুলুন',
                        'Pixel, CAPI और Google Sheets गाइड खोलें',
                        'Open Pixel, CAPI & Google Sheets Guide'
                      )}
                    </span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">
                    Performance goal
                  </div>
                  <div className="font-semibold">
                    Maximise number of conversions
                  </div>
                </div>
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">
                    Attribution model
                  </div>
                  <div className="font-semibold">Standard</div>
                </div>
              </div>
              {renderValueRulesRow()}
            </div>
          )}

          {engLocation === 'instagram_or_facebook' && (
            <div className="space-y-2.5 rounded-lg border border-[#DDDFE2] bg-white p-3">
              <div className="flex items-start gap-1.5 rounded border border-[#1877F2]/25 bg-[#F0F9FF] px-2.5 py-2 text-[10px] text-[#0C4A6E]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0284C7]" />
                <span>
                  {L(
                    'Meta-তে Page likes লক্ষ্য এখন আর নেই—এখানে স্বয়ংক্রিয়ভাবে Instagram profile ও Facebook Page visits বাড়ানো হয়।',
                    'Page likes अब उपलब्ध नहीं है—यह Instagram profile और Facebook Page visits बढ़ाता है।',
                    'Page likes goal is no longer available—Meta automatically optimizes for Instagram profile and Facebook Page visits.'
                  )}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setVisitIg((v) => !v)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                    visitIg
                      ? 'border-[#E1306C] bg-[#FDF2F8] text-[#BE185D]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                  }`}
                >
                  {visitIg ? '☑' : '☐'} Instagram profile (@{igHandle})
                </button>
                <button
                  type="button"
                  onClick={() => setVisitFb((v) => !v)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                    visitFb
                      ? 'border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                  }`}
                >
                  {visitFb ? '☑' : '☐'} Facebook Page ({pageName})
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="space-y-1 text-[10.5px] font-semibold text-[#475569]">
                  <span>Bid strategy</span>
                  <select
                    value={bidStrategyVisit}
                    onChange={(e) =>
                      setBidStrategyVisit(e.target.value as 'highest' | 'cost_cap')
                    }
                    className="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs font-semibold"
                  >
                    <option value="highest">Highest volume (No error!)</option>
                    <option value="cost_cap">
                      Cost per result goal (Must enter amount!)
                    </option>
                  </select>
                </label>
                <div className="rounded border border-[#E4E6EB] bg-[#F8FAFC] p-2">
                  <div className="text-[10px] text-[#606770]">Delivery type</div>
                  <div className="font-semibold">Standard (recommended)</div>
                </div>
              </div>

              {bidStrategyVisit === 'cost_cap' && (
                <div className="flex items-start gap-1.5 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-[10px] text-red-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>
                    {L(
                      'Meta Error #2490487 এড়াতে: Cost per result goal সিলেক্ট করলে অবশ্যই একটি নির্দিষ্ট অ্যামাউন্ট লিখতে হবে—না হলে "Highest volume" বেছে নিন।',
                      'Error #2490487 से बचने के लिए राशि भरें या "Highest volume" चुनें।',
                      'Avoid error #2490487: enter a numeric bid amount when using Cost per result goal, or switch to Highest volume.'
                    )}
                  </span>
                </div>
              )}

              {renderValueRulesRow()}
            </div>
          )}
        </>
      )}

      {/* ==================== LEADS MODE (COMBO + ALL 8 SINGLE OPTIONS) ==================== */}
      {panelMode === 'leads' && (
        <>
          <div className="rounded-lg border border-[#10B981]/40 bg-gradient-to-br from-[#ECFDF5] via-[#F0FDFA] to-[#F0F9FF] p-2.5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1 text-[10.5px] font-extrabold text-[#047857]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                {L(
                  'Leads-এর সব Single ও Combo অপশন — কোনটি আপনার জন্য সঠিক?',
                  'Leads के सभी Single और Combo विकल्प — आपके लिए कौन सा सही है?',
                  'All Leads Conversion Locations — Which is right for you?'
                )}
              </span>
              <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9.5px] font-bold text-[#047857]">
                {hasWebsiteUrl
                  ? L('Website আছে → Instant Form বা Website', 'वेबसाइट है → Instant Form/Website', 'Has URL → Instant Form or Website')
                  : L('Website নেই → Instant forms সেরা!', 'वेबसाइट नहीं → Instant forms बेस्ट!', 'No Website → Pick Instant forms!')}
              </span>
            </div>

            {/* Combo option */}
            <div className="mb-1.5">
              {LEADS_LOCATION_META.filter((m) => m.group === 'combo').map(
                (opt) => {
                  const Icon = opt.icon;
                  const isSelected = leadLocation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLeadLocation(opt.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#0A7A3A] bg-white ring-1 ring-[#0A7A3A]/30'
                          : 'border-[#CBD5E1] bg-white/85 hover:bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F172A]">
                        <Icon className="h-3.5 w-3.5 text-[#0E7490]" />
                        {opt.label}
                      </span>
                      <span className="text-[9.5px] font-semibold text-[#0E7490]">
                        {L(opt.bestTagBn, opt.bestTagHi, opt.bestTagEn)}
                      </span>
                    </button>
                  );
                }
              )}
            </div>

            <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#475569]">
              Single — Send people to one location
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {LEADS_LOCATION_META.filter((m) => m.group === 'single').map(
                (opt) => {
                  const Icon = opt.icon;
                  const isSelected = leadLocation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setLeadLocation(opt.id)}
                      className={`flex items-start gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-all ${
                        isSelected
                          ? opt.recommended
                            ? 'meta-blink-target border-[#0A7A3A] bg-white shadow-2xs ring-2 ring-[#34D399]/55'
                            : 'border-[#0A7A3A] bg-white shadow-2xs ring-1 ring-[#0A7A3A]/30'
                          : opt.recommended
                            ? 'meta-blink-target border-[#16A34A]/65 bg-[#F0FDF4] hover:bg-white'
                            : 'border-[#CBD5E1] bg-white/80 hover:bg-white'
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          isSelected
                            ? 'text-[#0A7A3A]'
                            : opt.recommended
                              ? 'text-[#15803D]'
                              : 'text-[#64748B]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[10.5px] font-bold text-[#0F172A]">
                          {opt.label}
                        </div>
                        <div
                          className={`text-[9px] font-semibold ${
                            opt.recommended ? 'text-[#047857]' : 'text-[#64748B]'
                          }`}
                        >
                          {L(opt.bestTagBn, opt.bestTagHi, opt.bestTagEn)}
                        </div>
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Exact Meta-style Grouped Dropdown */}
          <div>
            <div className="mb-1 text-[11px] font-bold text-[#1C1E21]">
              Conversion location (Choose where you want to generate leads)
            </div>
            <div className="relative">
              <select
                value={leadLocation}
                onChange={(e) =>
                  setLeadLocation(e.target.value as LeadsConvLocation)
                }
                className="w-full appearance-none rounded-md border border-[#CBD5E1] bg-white py-2 pr-8 pl-3 text-xs font-semibold text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
              >
                <option value="instant_forms_and_messenger">
                  Instant forms and Messenger
                </option>
                <optgroup label="Single — Send people to one location">
                  <option value="instagram_live">Instagram live video</option>
                  <option value="website">Website</option>
                  <option value="instant_forms">
                    Instant forms (Recommended)
                  </option>
                  <option value="messenger">Messenger</option>
                  <option value="instagram">Instagram</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="calls">Calls</option>
                  <option value="app">App</option>
                </optgroup>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            </div>
            <p className="mt-1 flex items-start gap-1 text-[10.5px] text-[#047857]">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {L(
                  activeLeadMeta.whenToUseBn,
                  activeLeadMeta.whenToUseHi,
                  activeLeadMeta.whenToUseEn
                )}
              </span>
            </p>
          </div>

          {/* Specific Guidance per Leads Location (exact match to screenshot 2!) */}
          <div className="space-y-2.5 rounded-lg border border-[#DDDFE2] bg-white p-3">
            {leadLocation === 'website' && (
              <div className="rounded-lg border border-[#1877F2]/30 bg-[#E7F3FF] p-2.5 text-[10.5px] text-[#1E3A8A]">
                <div className="font-bold">
                  {L(
                    'Conversions API CRM (Events Manager)',
                    'Conversions API CRM (Events Manager)',
                    'Conversions API CRM (Events Manager)'
                  )}
                </div>
                <p className="mt-0.5 text-[10px]">
                  {L(
                    'ওয়েবসাইট থেকে কোয়ালিটি লিড পেতে CRM / Meta Pixel যুক্ত করতে হবে। ওয়েবসাইট বা Pixel না থাকলে এখনই "Instant forms" বেছে নিন।',
                    'वेबसाइट लीड के लिए Meta Pixel/CRM ज़रूरी है। वरना "Instant forms" चुनें।',
                    'You can share lead quality data by integrating your CRM through Conversions API. No Pixel yet? Switch to "Instant forms".'
                  )}
                </p>
                <button
                  type="button"
                  onClick={onOpenEventsManager}
                  className="mt-2 inline-flex items-center gap-1.5 rounded border border-[#1877F2]/40 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#1877F2] hover:bg-[#1877F2] hover:text-white"
                >
                  <Database className="h-3 w-3" />
                  <span>
                    {L(
                      'Set up in Events Manager (CAPI + Google Sheets)',
                      'Set up in Events Manager (CAPI + Google Sheets)',
                      'Set up in Events Manager (CAPI + Google Sheets)'
                    )}
                  </span>
                </button>
              </div>
            )}

            {leadLocation === 'instant_forms' && (
              <div className="rounded-lg border border-[#16A34A]/40 bg-[#F0FDF4] p-2.5 text-[10.5px] text-[#14532D]">
                <div className="font-bold">
                  ✅ {L('নতুনদের জন্য সবচেয়ে সঠিক পছন্দ (Recommended)', 'शुरुआत के लिए सबसे सही (Recommended)', 'Best choice for beginners (Recommended)')}
                </div>
                <p className="mt-0.5 text-[10px]">
                  {L(
                    'Ad লেভেলে "Higher Intent" ফর্ম তৈরি করুন—Full name, Phone number, City এবং ১টি বাছাই প্রশ্ন (যেমন: বাজেট কত বা কখন কিনবেন?) রাখলে ফেক লিড কমে যায়!',
                    'Ad लेवल पर "Higher Intent" फॉर्म बनाएं और 1 ज़रूरी सवाल जोड़ें ताकि सिर्फ असली लीड आएं।',
                    'At the Ad level, pick "Higher Intent" form with Name, Phone, City + 1 qualifying question to filter out fake leads.'
                  )}
                </p>
              </div>
            )}

            {(leadLocation === 'whatsapp' ||
              leadLocation === 'messenger' ||
              leadLocation === 'instagram' ||
              leadLocation === 'instant_forms_and_messenger') && (
              <div className="rounded-lg border border-[#0EA5E9]/35 bg-[#F0FDFA] p-2.5 text-[10.5px] text-[#0F172A]">
                <div className="font-bold text-[#0E7490]">
                  Facebook Page: {pageName} · IG: @{igHandle}
                  {leadLocation === 'whatsapp' && phoneNumber
                    ? ` · WhatsApp: ${phoneNumber}`
                    : ''}
                </div>
                <p className="mt-0.5 text-[10px] text-[#334155]">
                  {leadLocation === 'whatsapp'
                    ? L(
                        'Ad লেভেলে সুন্দর Greeting message ও ৩টি Quick Reply প্রশ্ন দিন যাতে মানুষ ১ ক্লিকেই মেসেজ পাঠায়।',
                        'Ad लेवल पर Greeting message और 3 Quick Reply प्रश्न जोड़ें।',
                        'Add a clear greeting message and 3 quick-reply questions at Ad level for instant WhatsApp replies.'
                      )
                    : L(
                        'অটোমেটেড চ্যাট ফ্লোতে নাম ও ফোন নম্বর চেয়ে নিন, যাতে লিড হারায় না।',
                        'ऑटोमेटेड चैट में नाम व नंबर ज़रूर पूछें।',
                        'Ask for name & phone in your automated chat flow so every inquiry turns into a callable lead.'
                      )}
                </p>
              </div>
            )}

            {leadLocation === 'calls' && (
              <div className="rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-2.5 text-[10.5px] text-[#334155]">
                {L(
                  'Performance goal: Maximise number of calls। সঠিক ফোন নম্বর ও কল করার সময়সূচি (Ad schedule) অবশ্যই সেট করুন।',
                  'सही फोन नंबर और कॉलिंग समय (Ad schedule) सेट करना न भूलें।',
                  'Set Performance goal to Maximise number of calls and schedule ads only during business answering hours.'
                )}
              </div>
            )}

            {(leadLocation === 'app' || leadLocation === 'instagram_live') && (
              <div className="flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 px-2.5 py-2 text-[10px] text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {leadLocation === 'app'
                    ? L(
                        'App SDK ছাড়া এটি কাজ করবে না—সাধারণ ব্যবসার জন্য "Instant forms" বা "WhatsApp" বাছুন।',
                        'App SDK के बिना यह काम नहीं करेगा—Instant forms चुनें।',
                        'Requires a connected mobile app SDK. Pick "Instant forms" or "WhatsApp" for regular lead gen.'
                      )
                    : L(
                        'Instagram Live না চললে এখানে এরর (#2490408) আসবে—সাধারণ লিডের জন্য "Instant forms" নিন।',
                        'Live न होने पर एरर आएगा—Instant forms चुनें।',
                        'Triggers error #2490408 unless broadcasting live. Switch to "Instant forms".'
                      )}
                </span>
              </div>
            )}

            {/* Exact Screenshot 2 Bottom Rows: Attribution model, Cost per result goal, Value rules */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] px-2.5 py-2">
                <div className="text-[10px] text-[#606770]">
                  Attribution model
                </div>
                <div className="font-bold text-[#1C1E21]">Standard</div>
              </div>
              <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] px-2.5 py-2">
                <div className="text-[10px] text-[#606770]">
                  Cost per result goal
                </div>
                <div className="font-bold text-[#047857]">
                  None ({L('ফাঁকা রাখুন', 'खाली छोड़ें', 'Leave blank')})
                </div>
              </div>
            </div>

            {renderValueRulesRow()}
          </div>
        </>
      )}
    </div>
  );
}
