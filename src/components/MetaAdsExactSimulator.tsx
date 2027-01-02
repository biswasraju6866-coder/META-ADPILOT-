import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  BarChart3,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Compass,
  Copy,
  CreditCard,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Film,
  Filter,
  Folder,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquare,
  Monitor,
  MoreHorizontal,
  MousePointerClick,
  Phone,
  Play,
  Plus,
  Printer,
  RectangleHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  SquarePlay,
  Star,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  MetaCreativeSetupModal,
  type CreativeSetupResult,
} from './MetaCreativeSetupModal';
import { EngagementConversionPanel } from './EngagementConversionPanel';
import { AwarenessAdSetPanel } from './AwarenessAdSetPanel';
import { EngagementAutomatedRulesModal } from './EngagementAutomatedRulesModal';
import { EventsManagerCapiModal } from './EventsManagerCapiModal';
import { BillingPaymentsSimulatorModal } from './BillingPaymentsSimulatorModal';
import { ValueRulesModal } from './ValueRulesModal';
import { speakGuideNow } from '../utils/voiceBus';
import type {
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
  MetaObjectiveId,
  MetaValueRuleSet,
} from '../types/campaign';
import { META_OBJECTIVES, tr } from '../data/presets';
import {
  buildProCampaignStructure,
  buildProSetupExportText,
  type ProAdNode,
  type ProAdSetNode,
  type ProCampaignNode,
} from '../utils/proCampaignStructure';

export type ExactSimStep = 'browser' | 'dashboard' | 'objective' | 'setup_mode' | 'editor' | 'review';

interface MetaAdsExactSimulatorProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  copiedFieldIds: string[];
  checkedPublishItems: number[];
  customCreativeImage?: string;
  initialStep?: ExactSimStep;
  onCopied: (fieldId: string) => void;
  onTogglePublishCheck: (idx: number) => void;
  onChooseObjective: (chosen: MetaObjectiveId) => void;
  onOpenAudienceSim: () => void;
  onOpenSetupGuides: (tab?: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
  onOpenReportToNext: () => void;
  onOpenLeadIntelligence: () => void;
  onSwitchToClassicPlaybook: () => void;
  onCampaignPublished?: () => void;
  activeTrackedDay?: number | null;
  onOpenTracker?: () => void;
}

const META_URL = 'https://adsmanager.facebook.com/';

const OBJ_ICON: Record<MetaObjectiveId, typeof Megaphone> = {
  Awareness: Megaphone,
  Traffic: MousePointerClick,
  Engagement: MessageSquare,
  Leads: Filter,
  'App promotion': Smartphone,
  Sales: ShoppingBag,
};

function BlinkBadge({ label, position = 'top' }: { label: string; position?: 'top' | 'bottom' | 'left' | 'right' }) {
  const pos =
    position === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2'
      : position === 'left'
        ? 'right-full top-1/2 -translate-y-1/2 mr-2'
        : position === 'bottom'
          ? 'top-full left-1/2 -translate-x-1/2 mt-1.5'
          : 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';
  return (
    <span
      className={`meta-blink-pointer pointer-events-none absolute z-30 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-[0_6px_18px_rgba(0,196,204,0.45)] ${pos}`}
    >
      <MousePointerClick className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function MetaAdsExactSimulator({
  business,
  plan,
  guideLanguage,
  copiedFieldIds,
  checkedPublishItems,
  customCreativeImage,
  initialStep = 'browser',
  onCopied,
  onTogglePublishCheck,
  onChooseObjective,
  onOpenAudienceSim,
  onOpenSetupGuides,
  onOpenReportToNext,
  onOpenLeadIntelligence,
  onSwitchToClassicPlaybook,
  onCampaignPublished,
  activeTrackedDay,
  onOpenTracker,
}: MetaAdsExactSimulatorProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const structure = useMemo(
    () => buildProCampaignStructure(business, plan, guideLanguage),
    [business, plan, guideLanguage]
  );

  const [step, setStep] = useState<ExactSimStep>(initialStep);
  useEffect(() => {
    setStep(initialStep);
    if (initialStep === 'editor') setEditorMode('edit');
    if (initialStep === 'review') setEditorMode('review');
  }, [initialStep]);
  const [tableTab, setTableTab] = useState<'campaigns' | 'adsets' | 'ads'>('campaigns');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedObjective, setSelectedObjective] = useState<MetaObjectiveId>(
    plan.objectiveStep.recommendedObjective
  );
  const [setupChoice, setSetupChoice] = useState<'tailored' | 'manual'>('manual');
  const [editorMode, setEditorMode] = useState<'edit' | 'review'>('edit');
  const [selectedNode, setSelectedNode] = useState<{
    level: 'campaign' | 'adset' | 'ad';
    campaignIdx: number;
    adSetIdx: number;
    adIdx: number;
  }>({ level: 'campaign', campaignIdx: 0, adSetIdx: 0, adIdx: 0 });
  const [urlCopied, setUrlCopied] = useState(false);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);
  const [publishedToast, setPublishedToast] = useState(false);
  const [toggleStates, setToggleStates] = useState<Record<string, boolean>>({});
  // Tracks which field is blinking next inside the active node
  const [doneNodeFields, setDoneNodeFields] = useState<string[]>([]);
  // Beginner-friendly interactive micro-step index inside Step 4 Pro Editor
  const [editorGuideStep, setEditorGuideStep] = useState(0);
  // Strategy-only real Meta Action menu state (NEVER shown unless strategy requires duplicating!)
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [completedDupKeys, setCompletedDupKeys] = useState<string[]>([]);

  // Complete real Meta Ad-level replica state (Screenshots 1–11)
  const [treeSearch, setTreeSearch] = useState('');
  const [adSetupMode, setAdSetupMode] = useState<'create' | 'existing'>('create');
  const [creativeSource, setCreativeSource] = useState<'manual' | 'product'>('manual');
  const [adFormat, setAdFormat] = useState<'single' | 'carousel'>('single');
  const [multiAdvertiserAds, setMultiAdvertiserAds] = useState(true);
  const [showOfferingBanner, setShowOfferingBanner] = useState(true);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [showPostPicker, setShowPostPicker] = useState(false);
  const [showCallSettings, setShowCallSettings] = useState(false);
  const [callCountryCode, setCallCountryCode] = useState('+91');
  const [callPhoneNumber, setCallPhoneNumber] = useState(
    business.websiteOrPhone && !/^https?:|^www\./i.test(business.websiteOrPhone.trim())
      ? business.websiteOrPhone.trim()
      : ''
  );
  const [enableCallbackRequests, setEnableCallbackRequests] = useState(false);
  const [callbackDest, setCallbackDest] = useState<'spreadsheet' | 'messenger'>('spreadsheet');
  const [autoRulesOpen, setAutoRulesOpen] = useState(false);
  const [eventsManagerOpen, setEventsManagerOpen] = useState(false);
  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [metaSidebarExpanded, setMetaSidebarExpanded] = useState(true);
  const [billingInitialStep, setBillingInitialStep] = useState<'none' | 'method'>('none');
  const [billingPracticed, setBillingPracticed] = useState(false);
  const [flashCopiedIds, setFlashCopiedIds] = useState<Record<string, boolean>>({});
  const [valueRulesOpen, setValueRulesOpen] = useState(false);
  const [valueRuleSet, setValueRuleSet] = useState<MetaValueRuleSet | undefined>(undefined);
  const [setupCreativeMenuOpen, setSetupCreativeMenuOpen] = useState(false);
  const [creativeModalOpen, setCreativeModalOpen] = useState(false);
  const [creativeModalMode, setCreativeModalMode] = useState<'image' | 'video'>('video');
  const [creativeByAdId, setCreativeByAdId] = useState<Record<string, CreativeSetupResult>>({});
  const [adPreviewOn, setAdPreviewOn] = useState(true);
  const [adPreviewTab, setAdPreviewTab] = useState<'ad' | 'destination'>('ad');
  const [adPreviewPlacement, setAdPreviewPlacement] = useState<'all' | 'square' | 'vertical' | 'landscape'>('all');
  const [activePreviewThumb, setActivePreviewThumb] = useState<number>(-1);
  const [showPlacementNotice, setShowPlacementNotice] = useState(true);
  const [showRecommendationsPanel, setShowRecommendationsPanel] = useState(false);
  const [showAccountControlsPanel, setShowAccountControlsPanel] = useState(false);
  const [hasUnpublishedEdits, setHasUnpublishedEdits] = useState(true);
  const [isVerifyingEdits, setIsVerifyingEdits] = useState(false);
  const [dismissedRecToast, setDismissedRecToast] = useState(false);
  const [selectedNodeOn, setSelectedNodeOn] = useState(true);
  const [selectedFbPage, setSelectedFbPage] = useState(
    business.facebookPageName || business.companyName || 'Your Brand'
  );
  const [selectedIgHandle, setSelectedIgHandle] = useState(
    (business.facebookPageName || business.companyName || 'yourbrand')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 24)
  );

  const triggerVerifyEdits = () => {
    setHasUnpublishedEdits(true);
    setIsVerifyingEdits(true);
    window.setTimeout(() => setIsVerifyingEdits(false), 650);
  };

  // Speak automatically on every Meta Ads Manager simulator step & node transition!
  useEffect(() => {
    const speakText = (() => {
      if (step === 'browser') {
        return L(
          'প্রথমে উপরের Meta Ads Manager লিংকটি খুলুন, তারপর নিচের জ্বলজ্বলে বাটনে ক্লিক করে Campaigns পেজে ঢুকুন।',
          'पहले ऊपर का Meta Ads Manager लिंक खोलें, फिर नीचे चमकते बटन से Campaigns पेज खोलें।',
          'First open Meta Ads Manager above, then click the glowing button to enter the Campaigns dashboard.'
        );
      }
      if (step === 'dashboard') {
        return L(
          'এখন Campaigns পেজ। শুরু করতে সবুজ-নীল জ্বলজ্বলে প্লাস Create বাটনে ক্লিক করুন।',
          'अब Campaigns पेज पर हैं। शुरू करने के लिए चमकते + Create बटन पर क्लिक करें।',
          'You are on the Campaigns page. Click the glowing + Create button to start.'
        );
      }
      if (step === 'objective') {
        return L(
          `আপনার ব্যবসার জন্য ${plan.objectiveStep.recommendedObjective} অবজেক্টিভ সিলেক্ট করুন, তারপর Continue বাটনে ক্লিক করুন।`,
          `अपने बिज़नेस के लिए ${plan.objectiveStep.recommendedObjective} ऑब्जेक्टिव चुनें, फिर Continue दबाएं।`,
          `Select ${plan.objectiveStep.recommendedObjective} as your objective, then click Continue.`
        );
      }
      if (step === 'setup_mode') {
        return L(
          'এখানে Manual setup বেছে নিন যাতে সব প্রফেশনাল সেটিংস নিজে নিয়ন্ত্রণ করতে পারেন, তারপর Continue ক্লিক করুন।',
          'यहाँ Manual setup चुनें ताकि सभी प्रो सेटिंग्स कंट्रोल कर सकें, फिर Continue दबाएं।',
          'Choose Manual setup for full pro control, then click Continue.'
        );
      }
      if (step === 'review') {
        return L(
          'সবকিছু যাচাই করুন এবং চেকলিস্ট মিলিয়ে নিয়ে আসল মেটা অ্যাডসে Publish বাটনে ক্লিক করুন।',
          'सबकुछ जांच लें और असली मेटा ऐड्स में Publish बटन दबा दें।',
          'Review your complete campaign setup and checklist, then click Publish.'
        );
      }
      // Editor level
      if (selectedNode.level === 'campaign') {
        return selectedNode.campaignIdx > 0 && structure.totalCampaigns > 1
          ? L(
              'এই ক্যাম্পেইনটি বানাতে বাম পাশের Campaign 1-এর থ্রি-ডট Action menu ক্লিক করে Quick duplicate সিলেক্ট করুন।',
              'यह नया कैंपेन बनाने के लिए बाईं ओर Campaign 1 के ⋯ Action menu से Quick duplicate चुनें।',
              'To create this campaign, click the ⋯ Action menu on Campaign 1 in the left tree and pick Quick duplicate.'
            )
          : L(
              'এখন Campaign লেভেল। এখান থেকে নাম কপি করে নিন এবং বাজেট দেখে নিয়ে নিচের Next বাটনে ক্লিক করুন।',
              'अब Campaign लेवल पर हैं। नाम कॉपी करें, बजट जांचें और नीचे Next बटन दबाएं।',
              'Campaign level: copy your Campaign name, check the budget, then click Next.'
            );
      }
      if (selectedNode.level === 'adset') {
        return selectedNode.adSetIdx > 0
          ? L(
              'এই নতুন Ad Set বানাতে বাম পাশের প্রথম Ad Set-এর থ্রি-ডট Action menu থেকে Quick duplicate সিলেক্ট করুন এবং অডিয়েন্স বদলে দিন।',
              'यह नया Ad Set बनाने के लिए बाईं ओर पहले Ad Set के ⋯ Action menu से Quick duplicate चुनें और ऑडियंस बदलें।',
              'To create this Ad Set, click ⋯ Action menu on Ad Set 1, choose Quick duplicate, and swap the audience.'
            )
          : L(
              'এখন Ad Set লেভেল। লোকেশন, বয়স, ইন্টারেস্ট ও বাজেট কপি করে নিয়ে নিচের Next বাটনে ক্লিক করুন।',
              'अब Ad Set लेवल पर हैं। लोकेशन, उम्र, इंटरेस्ट और बजट कॉपी करके नीचे Next दबाएं।',
              'Ad Set level: copy your location, age, interests, and daily budget, then click Next.'
            );
      }
      return selectedNode.adIdx > 0
        ? L(
            'এই নতুন অ্যাডটি বানাতে বাম পাশের Ad 01-এর থ্রি-ডট Action menu থেকে Quick duplicate করুন, তারপর Set up creative ক্লিক করে নতুন ভিডিও বা ছবি দিন।',
            'यह नया Ad बनाने के लिए बाईं ओर Ad 01 के ⋯ Action menu से Quick duplicate करें, फिर Set up creative से नया मीडिया जोड़ें।',
            'To create this Ad, duplicate Ad 01 via the ⋯ Action menu, then click Set up creative to add your new hook.'
          )
        : L(
            'এখন Ad লেভেল! ভিডিও বা ছবি দিতে জ্বলজ্বলে Set up creative বাটনে ক্লিক করুন এবং Primary text ও Headline কপি করুন।',
            'अब Ad लेवल पर हैं! वीडियो या फोटो जोड़ने के लिए चमकते Set up creative बटन पर क्लिक करें।',
            'Ad level: click the glowing Set up creative button to add media and copy your ad text.'
          );
    })();

    const t = window.setTimeout(() => {
      speakGuideNow(speakText, {
        key: `sim:${step}:${selectedNode.level}:${selectedNode.campaignIdx}:${selectedNode.adSetIdx}:${selectedNode.adIdx}`,
      });
    }, 260);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, selectedNode.level, selectedNode.campaignIdx, selectedNode.adSetIdx, selectedNode.adIdx, guideLanguage]);

  useEffect(() => {
    if (!showActionMenu) return;
    speakGuideNow(
      L(
        'Action menu খুলে গেছে! এবার জ্বলজ্বলে Quick duplicate (Ctrl+D) অপশনে ক্লিক করুন।',
        'Action menu खुल गया! अब चमकते Quick duplicate (Ctrl+D) पर क्लिक करें।',
        'Action menu is open. Click the glowing Quick duplicate (Ctrl+D) option.'
      ),
      { key: `sim_action_menu:${selectedNode.level}:${selectedNode.campaignIdx}:${selectedNode.adSetIdx}:${selectedNode.adIdx}` }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showActionMenu]);

  useEffect(() => {
    if (!setupCreativeMenuOpen) return;
    speakGuideNow(
      L(
        'এবার Image ad অথবা জ্বলজ্বলে Video ad ক্লিক করে ৫-ধাপের আপলোড গাইড শুরু করুন।',
        'अब Image ad या चमकते Video ad पर क्लिक करके 5-स्टेप अपलोड गाइड शुरू करें।',
        'Pick Image ad or the glowing Video ad button to open the guided 5-step creative setup.'
      ),
      { key: 'sim_creative_dropdown' }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupCreativeMenuOpen]);

  useEffect(() => {
    if (!publishedToast) return;
    speakGuideNow(
      L(
        'দারুণ! এবার Start Day 1 AI Tracker বাটনে ক্লিক করে প্রতিদিনের রেজাল্ট ট্র্যাক করা শুরু করুন।',
        'बहुत बढ़िया! अब Start Day 1 AI Tracker बटन दबाकर रोज़ाना का रिज़ल्ट ट्रैक करें।',
        'Awesome! Click Start Day 1 AI Tracker to begin tracking daily campaign results.'
      ),
      { key: 'sim_published_toast', force: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publishedToast]);

  const activeCampaign: ProCampaignNode =
    structure.campaigns[selectedNode.campaignIdx] ?? structure.campaigns[0];
  const activeAdSet: ProAdSetNode =
    activeCampaign?.adSets[selectedNode.adSetIdx] ?? activeCampaign?.adSets[0];
  const activeAd: ProAdNode =
    activeAdSet?.ads[selectedNode.adIdx] ?? activeAdSet?.ads[0];

  // Reset micro-step guide whenever user switches node or screen
  useEffect(() => {
    setEditorGuideStep(0);
  }, [step, selectedNode.level, selectedNode.campaignIdx, selectedNode.adSetIdx, selectedNode.adIdx]);

  // Dynamic beginner-friendly step-by-step checklist for Campaign, Ad Set & Ad levels
  const editorMicroSteps = useMemo(() => {
    if (step !== 'editor') return [];
    if (selectedNode.level === 'campaign') {
      return [
        {
          targetId: 'pro-guide-cmp-name',
          short: L('নাম কপি', 'नाम कॉपी', 'Copy name'),
          title: L('Campaign name কপি করে পেস্ট করুন', 'Campaign name कॉपी करके पेस्ट करें', 'Copy Campaign name'),
          detail: L(
            'নিচে জ্বলজ্বলে "Copy" বাটনে ক্লিক করুন → তারপর ডানপাশের আসল Meta Ads-এর Campaign name বক্সে Ctrl+V পেস্ট করুন।',
            'नीचे चमकते "Copy" बटन पर क्लिक करें → फिर असली Meta Ads के Campaign name बॉक्स में Ctrl+V पेस्ट करें।',
            'Click the glowing "Copy" button below, then paste (Ctrl+V) into Campaign name on real Meta Ads Manager.'
          ),
        },
        {
          targetId: 'pro-guide-cmp-details',
          short: L('Details মিলান', 'Details जांचें', 'Details'),
          title: L('Campaign details মিলিয়ে নিন', 'Campaign details मिलाएं', 'Check Campaign details'),
          detail: L(
            `আসল Meta-তে Buying type: "${activeCampaign.buyingType}", Objective: "${activeCampaign.objective}" এবং Special Ad Categories: "${activeCampaign.specialAdCategory}" ঠিক আছে কিনা দেখুন।`,
            `असली Meta में Buying type: "${activeCampaign.buyingType}", Objective: "${activeCampaign.objective}" और Special Ad Categories जांचें।`,
            `Verify Buying type (${activeCampaign.buyingType}), Objective (${activeCampaign.objective}), and Special Ad Categories (${activeCampaign.specialAdCategory}) on real Meta.`
          ),
        },
        {
          targetId: 'pro-guide-cmp-budget',
          short: L('Budget সেট', 'Budget चुनें', 'Budget'),
          title: L('Budget strategy (ABO) সিলেক্ট করুন', 'Budget strategy (ABO) चुनें', 'Set Budget strategy'),
          detail: L(
            `আসল Meta-তে নিচে স্ক্রল করে Budget অংশে "${activeCampaign.budgetStrategy}" বেছে নিন এবং "Share some of your budget" অফ রাখুন।`,
            `असली Meta में नीचे Budget सेक्शन में "${activeCampaign.budgetStrategy}" चुनें और Share ऑप्शन Off रखें।`,
            `Scroll to Budget on real Meta, select "${activeCampaign.budgetStrategy}", and leave budget sharing Off.`
          ),
        },
        {
          targetId: 'pro-guide-cmp-toggles',
          short: L('Off রাখুন', 'Off रखें', 'Keep Off'),
          title: L('Frequency ও A/B test দুটোই Off রাখুন', 'Frequency और A/B test दोनों Off रखें', 'Keep Frequency & A/B Off'),
          detail: L(
            'আসল Meta-তে Campaign frequency control এবং A/B test দুটোই Off রাখুন। কোনো পরিবর্তন দরকার নেই।',
            'असली Meta में Campaign frequency control और A/B test दोनों Off ही रहने दें।',
            'Leave both Campaign frequency control and A/B test toggled Off on real Meta.'
          ),
        },
        {
          targetId: 'pro-guide-footer-next',
          short: L('Next →', 'Next →', 'Click Next'),
          title: L('Campaign শেষ! এবার Next ক্লিক করুন', 'Campaign पूरा! अब Next दबाएं', 'Click Next to Ad Set'),
          detail: L(
            'দারুণ! Campaign লেভেল সম্পূর্ণ হয়েছে। এবার নিচের জ্বলজ্বলে "Next" বাটনে ক্লিক করে Ad Set সেটআপে যান।',
            'बढ़िया! Campaign लेवल पूरा हुआ। अब नीचे चमकते "Next" बटन पर क्लिक करके Ad Set पर जाएं।',
            'All set here! Click the glowing "Next" button at the bottom right to configure your Ad Set.'
          ),
        },
      ];
    }
    if (selectedNode.level === 'adset') {
      return [
        {
          targetId: 'pro-guide-as-name',
          short: L('নাম কপি', 'नाम कॉपी', 'Copy name'),
          title: L('Ad set name কপি করে পেস্ট করুন', 'Ad set name कॉपी करके पेस्ट करें', 'Copy Ad set name'),
          detail: L(
            'জ্বলজ্বলে "Copy" বাটনে ক্লিক করে Ad set name কপি করুন এবং আসল Meta Ads-এর Ad set name ঘরে পেস্ট করুন।',
            'चमकते "Copy" बटन पर क्लिक कर Ad set name कॉपी करें और असली Meta में पेस्ट करें।',
            'Click "Copy" on the Ad set name below and paste it into real Meta Ads Manager.'
          ),
        },
        {
          targetId: 'pro-guide-as-budget',
          short: L('Conversion ও WhatsApp', 'बजट व WhatsApp', 'Destination & Budget'),
          title: L(
            'Message destinations (WhatsApp) ও Daily budget সেট করুন',
            'Message destinations (WhatsApp) और Daily budget सेट करें',
            'Set Message destinations & Daily budget'
          ),
          detail: L(
            activeAdSet.conversionLocation.toLowerCase().includes('messag') || business.goal === 'messages'
              ? `আসল Meta-তে "Message destinations" রাখুন। শুধু WhatsApp-এ মেসেজ চাইলে "Manual destination" সিলেক্ট করে শুধু WhatsApp টিক দিন (Messenger ও Instagram আনচেক করুন)। Performance goal: "${activeAdSet.performanceGoal}", Cost per result goal ফাঁকা রাখুন, আর Daily budget দিন ${activeAdSet.dailyBudgetLabel}।`
              : `আসল Meta-তে "${activeAdSet.conversionLocation}", Performance goal: "${activeAdSet.performanceGoal}", Cost per result goal ফাঁকা রাখুন এবং Daily budget ${activeAdSet.dailyBudgetLabel} বসিয়ে দিন।`,
            activeAdSet.conversionLocation.toLowerCase().includes('messag') || business.goal === 'messages'
              ? `असली Meta में "Message destinations" चुनें। केवल WhatsApp के लिए "Manual destination" चुनकर सिर्फ WhatsApp टिक करें। Performance goal: "${activeAdSet.performanceGoal}", Cost cap खाली छोड़ें और Daily budget ${activeAdSet.dailyBudgetLabel} भरें।`
              : `असली Meta में "${activeAdSet.conversionLocation}", Performance goal: "${activeAdSet.performanceGoal}", Cost cap खाली छोड़ें और Daily budget ${activeAdSet.dailyBudgetLabel} भरें।`,
            activeAdSet.conversionLocation.toLowerCase().includes('messag') || business.goal === 'messages'
              ? `Choose "Message destinations". For WhatsApp-only leads, select "Manual destination", check only WhatsApp, uncheck Messenger & Instagram. Keep Cost per result goal blank, and enter ${activeAdSet.dailyBudgetLabel} daily budget.`
              : `Set "${activeAdSet.conversionLocation}", Performance goal "${activeAdSet.performanceGoal}", leave Cost per result goal blank, and enter ${activeAdSet.dailyBudgetLabel}.`
          ),
        },
        {
          targetId: 'pro-guide-as-demo',
          short: L('বয়স ও জেন্ডার', 'उम्र व जेंडर', 'Age & Gender'),
          title: L('বয়স, জেন্ডার ও Placements মিলান', 'उम्र, जेंडर और Placements मिलाएं', 'Check Age & Placements'),
          detail: L(
            `Age ${activeAdSet.ageMin}–${activeAdSet.ageMax}, Gender (${activeAdSet.gender}) এবং Placements ঠিক করে নিন।`,
            `Age ${activeAdSet.ageMin}–${activeAdSet.ageMax}, Gender (${activeAdSet.gender}) और Placements सेट करें।`,
            `Set Age ${activeAdSet.ageMin}–${activeAdSet.ageMax}, Gender (${activeAdSet.gender}), and Placements.`
          ),
        },
        {
          targetId: 'pro-guide-as-audience',
          short: L('Audience কপি', 'Audience कॉपी', 'Copy Audience'),
          title: L('প্রতিটি লোকেশন ও ইন্টারেস্ট আলাদা আলাদা কপি করুন', 'हर लोकेशन व इंटरेस्ट अलग-अलग कॉपी करें', 'Copy each Location & Interest'),
          detail: L(
            'নিচে প্রতিটি লোকেশন এবং প্রতিটি Detailed targeting interest-এর পাশে আলাদা "Copy" বাটন আছে। একে একে কপি করে আসল Meta-তে সার্চ দিয়ে সিলেক্ট করুন।',
            'नीचे हर लोकेशन और हर इंटरेस्ट के साथ अलग "Copy" बटन है। एक-एक करके कॉपी कर असली Meta में सर्च करके चुनें।',
            'Each Location and Interest has its own Copy button below. Copy and paste them one by one into real Meta Ads Manager.'
          ),
        },
        {
          targetId: 'pro-guide-footer-next',
          short: L('Next →', 'Next →', 'Click Next'),
          title: L('Ad Set শেষ! এবার Next ক্লিক করুন', 'Ad Set पूरा! अब Next दबाएं', 'Click Next to Ad'),
          detail: L(
            'চমৎকার! এবার নিচের জ্বলজ্বলে "Next" বাটনে ক্লিক করে Ad (ভিডিও/ছবি ও লেখা) সেটআপে যান।',
            'शानदार! अब नीचे चमकते "Next" बटन पर क्लिक करके Ad लेवल पर जाएं।',
            'Done with Ad Set! Click the glowing "Next" button at the bottom right to build your Ad.'
          ),
        },
      ];
    }
    return [
      {
        targetId: 'pro-guide-ad-name',
        short: L('নাম কপি', 'नाम कॉपी', 'Copy name'),
        title: L('Ad name কপি করে পেস্ট করুন', 'Ad name कॉपी करके पेस्ट करें', 'Copy Ad name'),
        detail: L(
          'প্রথমে জ্বলজ্বলে "Copy" বাটনে ক্লিক করে Ad name কপি করুন এবং আসল Meta-তে বসান।',
          'पहले चमकते "Copy" बटन पर क्लिक कर Ad name कॉपी करें और असली Meta में पेस्ट करें।',
          'Click "Copy" on the Ad name below and paste it into real Meta Ads Manager.'
        ),
      },
      {
        targetId: 'pro-guide-ad-setup',
        short: L('Ad setup', 'Ad setup', 'Ad setup'),
        title: L('Facebook Page ও Ad setup চেক করুন', 'Facebook Page और Ad setup जांचें', 'Check Page & Ad setup'),
        detail: L(
          'সঠিক Facebook Page সিলেক্ট করুন এবং "Create ad" (Manual upload) বেছে নিন।',
          'सही Facebook Page चुनें और "Create ad" (Manual upload) सेलेक्ट करें।',
          'Verify your Facebook Page and pick "Create ad" (Manual upload).'
        ),
      },
      {
        targetId: 'pro-guide-ad-creative',
        short: L('ক্রিয়েটিভ ও কপি', 'मीडिया व टेक्स्ट', 'Creative & Copy'),
        title: L('Set up creative ক্লিক করে ভিডিও/ছবি দিন', 'Set up creative से वीडियो/फोटो जोड़ें', 'Click Set up creative'),
        detail: L(
          'নিচের Ad creative অংশে "Set up creative" ক্লিক করে ভিডিও/ছবি, Primary text, Headline ও CTA কপি করে নিন।',
          'नीचे Ad creative में "Set up creative" दबाएं और मीडिया व Primary text/Headline कॉपी करें।',
          'Click "Set up creative" below to upload media and copy Primary text, Headline, and CTA.'
        ),
      },
      {
        targetId: 'pro-guide-footer-next',
        short: L('Publish →', 'Publish →', 'Preview & Publish'),
        title: L('সব শেষ! এবার Preview to publish ক্লিক করুন', 'सब तैयार! अब Preview to publish दबाएं', 'Click Preview to publish'),
        detail: L(
          'আপনার অ্যাড তৈরি! নিচে জ্বলজ্বলে "Preview to publish" বাটনে ক্লিক করে ফাইনাল চেকলিস্ট দেখুন।',
          'आपका ऐड तैयार है! नीचे "Preview to publish" बटन पर क्लिक कर फाइनल चेकलिस्ट देखें।',
          'Your ad is ready! Click "Preview to publish" at the bottom right to review & launch.'
        ),
      },
    ];
  }, [step, selectedNode.level, activeCampaign, activeAdSet, guideLanguage]);

  const safeGuideIdx = editorMicroSteps.length > 0
    ? Math.min(editorGuideStep, editorMicroSteps.length - 1)
    : 0;
  const activeMicroStep = editorMicroSteps[safeGuideIdx] ?? null;
  const isAtFinalMicroStep =
    editorMicroSteps.length > 0 && safeGuideIdx === editorMicroSteps.length - 1;

  // Speak each micro-step automatically when user clicks "Next Step" or copies a field
  useEffect(() => {
    if (step !== 'editor' || editorGuideStep === 0 || !activeMicroStep) return;
    speakGuideNow(`${activeMicroStep.title}. ${activeMicroStep.detail}`, {
      key: `micro:${selectedNode.level}:${selectedNode.campaignIdx}:${selectedNode.adSetIdx}:${selectedNode.adIdx}:${safeGuideIdx}`,
    });
    // Scroll target card gently into view
    const el = document.getElementById(activeMicroStep.targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorGuideStep]);

  const company = business.companyName || business.facebookPageName || 'Your Brand';
  const pageName = business.facebookPageName || company;
  const accountInitial = (company[0] || 'A').toUpperCase();
  const monthlyBudget = Math.round(structure.dailyBudget * 30);
  const currencySymbol =
    structure.currency === 'INR'
      ? '₹'
      : structure.currency === 'BDT'
        ? '৳'
        : structure.currency === 'USD'
          ? '$'
          : structure.currency === 'EUR'
            ? '€'
            : structure.currency === 'JPY'
              ? '¥'
              : `${structure.currency} `;

  const copyText = async (fieldId: string, text: string) => {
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
    onCopied(fieldId);
    setDoneNodeFields((prev) => (prev.includes(fieldId) ? prev : [...prev, fieldId]));
    setFlashCopiedIds((prev) => ({ ...prev, [fieldId]: true }));
    window.setTimeout(() => {
      setFlashCopiedIds((prev) => {
        if (!prev[fieldId]) return prev;
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }, 1500);
    setCopiedToast(text.slice(0, 46) + (text.length > 46 ? '…' : ''));
    window.setTimeout(() => setCopiedToast(null), 1700);
    // Auto-advance the blinking step guide when user copies the active level's name!
    if (
      step === 'editor' &&
      editorGuideStep === 0 &&
      fieldId.endsWith('_name')
    ) {
      window.setTimeout(() => setEditorGuideStep(1), 350);
    }
  };

  const handleDownloadBlueprint = () => {
    const content = buildProSetupExportText(business, structure);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${company.replace(/[^a-zA-Z0-9]+/g, '_')}_Pro_Meta_Ads_Plan.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareWhatsApp = () => {
    const text = buildProSetupExportText(business, structure).slice(0, 3500);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const advanceToNextNode = () => {
    const { level, campaignIdx, adSetIdx, adIdx } = selectedNode;
    if (level === 'campaign') {
      setSelectedNode({ level: 'adset', campaignIdx, adSetIdx: 0, adIdx: 0 });
      return;
    }
    if (level === 'adset') {
      setSelectedNode({ level: 'ad', campaignIdx, adSetIdx, adIdx: 0 });
      return;
    }
    // At Ad level: move to next ad, then next adset, then next campaign, then review
    if (adIdx + 1 < activeAdSet.ads.length) {
      setSelectedNode({ level: 'ad', campaignIdx, adSetIdx, adIdx: adIdx + 1 });
    } else if (adSetIdx + 1 < activeCampaign.adSets.length) {
      setSelectedNode({ level: 'adset', campaignIdx, adSetIdx: adSetIdx + 1, adIdx: 0 });
    } else if (campaignIdx + 1 < structure.campaigns.length) {
      setSelectedNode({ level: 'campaign', campaignIdx: campaignIdx + 1, adSetIdx: 0, adIdx: 0 });
    } else {
      setEditorMode('review');
      setStep('review');
    }
  };

  const goBackNode = () => {
    if (step === 'review') {
      setEditorMode('edit');
      setStep('editor');
      return;
    }
    const { level, campaignIdx, adSetIdx, adIdx } = selectedNode;
    if (level === 'ad' && adIdx > 0) {
      setSelectedNode({ level: 'ad', campaignIdx, adSetIdx, adIdx: adIdx - 1 });
    } else if (level === 'ad') {
      setSelectedNode({ level: 'adset', campaignIdx, adSetIdx, adIdx: 0 });
    } else if (level === 'adset' && adSetIdx > 0) {
      const prevAs = activeCampaign.adSets[adSetIdx - 1];
      setSelectedNode({
        level: 'ad',
        campaignIdx,
        adSetIdx: adSetIdx - 1,
        adIdx: Math.max(0, prevAs.ads.length - 1),
      });
    } else if (level === 'adset') {
      setSelectedNode({ level: 'campaign', campaignIdx, adSetIdx: 0, adIdx: 0 });
    } else if (campaignIdx > 0) {
      setSelectedNode({ level: 'campaign', campaignIdx: campaignIdx - 1, adSetIdx: 0, adIdx: 0 });
    } else {
      setStep('setup_mode');
    }
  };

  // Authentic Meta Ads Manager Sidebar (expandable white labeled menu matching real Ads Manager + Billing & payments!)
  const renderMetaIconRail = (mode: 'dashboard' | 'editor') => {
    const navItems: Array<{
      id: string;
      label: string;
      icon: typeof Bell;
      active?: boolean;
      highlight?: boolean;
      badge?: number;
      onClick: () => void;
    }> = [
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        badge: structure.totalAds,
        onClick: () => {},
      },
      {
        id: 'overview',
        label: 'Account overview',
        icon: BarChart3,
        active: step === 'dashboard',
        onClick: () => setStep('dashboard'),
      },
      {
        id: 'campaigns',
        label: 'Campaigns',
        icon: Layers,
        active: step !== 'browser' && step !== 'dashboard',
        onClick: () => setStep('dashboard'),
      },
      {
        id: 'reporting',
        label: 'Ads Reporting',
        icon: FileText,
        onClick: () => onOpenSetupGuides('reporting'),
      },
      {
        id: 'audiences',
        label: 'Audiences',
        icon: Users,
        onClick: onOpenAudienceSim,
      },
      {
        id: 'settings',
        label: 'Advertising settings',
        icon: Settings,
        onClick: () => onOpenSetupGuides('settings'),
      },
      {
        id: 'billing',
        label: 'Billing and payments',
        icon: CreditCard,
        highlight: true,
        onClick: () => setBillingModalOpen(true),
      },
      {
        id: 'events',
        label: 'Events Manager',
        icon: Database,
        onClick: () => setEventsManagerOpen(true),
      },
      {
        id: 'rules',
        label: 'Automated rules',
        icon: SlidersHorizontal,
        onClick: () => setAutoRulesOpen(true),
      },
      {
        id: 'all_tools',
        label: 'All tools',
        icon: Menu,
        onClick: onSwitchToClassicPlaybook,
      },
    ];

    if (metaSidebarExpanded) {
      return (
        <aside className="hidden w-[212px] shrink-0 flex-col justify-between border-r border-[#DDDFE2] bg-white px-2.5 py-3 text-[#1C1E21] shadow-2xs md:flex">
          <div>
            <div className="mb-3 flex items-center justify-between px-1.5">
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  {mode === 'editor' ? (
                    <button
                      type="button"
                      title="Back to Campaigns"
                      onClick={() => setStep('dashboard')}
                      className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F0F2F5] text-[#1C1E21] hover:bg-[#E4E6EB]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <svg viewBox="0 0 36 24" className="h-3.5 w-5 fill-[#1877F2]" aria-hidden="true">
                      <path d="M9.6 3C5.3 3 2 6.8 2 12.2 2 17.6 5 21 8.9 21c3.1 0 5.4-2.3 8.1-6.9l1.3-2.2 1.3 2.2c2.7 4.6 5 6.9 8.1 6.9 3.9 0 6.9-3.4 6.9-8.8C34.6 6.8 31.3 3 27 3c-2.8 0-5.1 1.7-7.4 5.2l-1.3 2.1-1.3-2.1C14.7 4.7 12.4 3 9.6 3zm0 3.5c1.6 0 3 1.2 4.8 4l1.1 1.8-1.1 1.9c-2 3.3-3.5 4.4-5.2 4.4-2 0-3.5-1.9-3.5-5.6 0-3.9 1.6-6.5 3.9-6.5zm17.4 0c2.3 0 3.9 2.6 3.9 6.5 0 3.7-1.5 5.6-3.5 5.6-1.7 0-3.2-1.1-5.2-4.4l-1.1-1.9 1.1-1.8c1.8-2.8 3.2-4 4.8-4z" />
                    </svg>
                  )}
                  <span className="text-[11px] font-semibold text-[#1C1E21]">Meta</span>
                </div>
                <span className="mt-0.5 text-[17px] font-extrabold leading-tight tracking-tight text-[#1C1E21]">
                  Ads Manager
                </span>
              </div>
              <button
                type="button"
                title="Collapse sidebar"
                onClick={() => setMetaSidebarExpanded(false)}
                className="rounded p-1 text-[#606770] hover:bg-[#F0F2F5]"
              >
                <Menu className="h-3.5 w-3.5" />
              </button>
            </div>

            <nav className="space-y-0.5">
              {navItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={item.onClick}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                        item.active
                          ? 'bg-[#E7F3FF] font-semibold text-[#1877F2]'
                          : item.highlight
                            ? 'bg-[#F0F2F5] font-semibold text-[#1C1E21] ring-1 ring-[#CBD5E1] hover:bg-[#E7F3FF] hover:text-[#1877F2]'
                            : 'font-normal text-[#1C1E21] hover:bg-[#F2F4F7]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-[17px] w-[17px] shrink-0 ${
                            item.active ? 'text-[#1877F2]' : 'text-[#1C1E21]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E41E3F] px-1 text-[9.5px] font-bold text-white">
                          {item.badge}
                        </span>
                      )}
                    </button>
                    {idx === 0 && <div className="my-2 border-b border-[#E4E6EB]" />}
                  </div>
                );
              })}
            </nav>
          </div>

          <div className="space-y-1.5 border-t border-[#E4E6EB] pt-2.5">
            <button
              type="button"
              onClick={onOpenLeadIntelligence}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-[#1C1E21] hover:bg-[#F5F3FF]"
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[#7C3AED]" />
              <span className="truncate">Meta AI business assistant</span>
            </button>
            <div className="flex items-center gap-1 px-1.5 text-[#4B4F56]">
              <button
                type="button"
                title="Help"
                onClick={() => onOpenSetupGuides('reporting')}
                className="rounded p-1.5 hover:bg-[#F2F4F7]"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Advertising settings"
                onClick={() => onOpenSetupGuides('settings')}
                className="rounded p-1.5 hover:bg-[#F2F4F7]"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Search tools"
                onClick={onSwitchToClassicPlaybook}
                className="rounded p-1.5 hover:bg-[#F2F4F7]"
              >
                <Search className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Report an issue / Troubleshoot"
                onClick={() => onOpenSetupGuides('reporting')}
                className="rounded p-1.5 hover:bg-[#F2F4F7]"
              >
                <AlertTriangle className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      );
    }

    return (
      <aside className="hidden w-[50px] shrink-0 flex-col items-center justify-between bg-[#124899] py-2.5 text-[#D2D7DC] sm:flex">
        <div className="flex flex-col items-center gap-1.5">
          {mode === 'editor' ? (
            <button
              type="button"
              title="Back to Campaigns"
              onClick={() => setStep('dashboard')}
              className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              title="Expand Meta Ads Manager sidebar"
              onClick={() => setMetaSidebarExpanded(true)}
              className="flex h-9 w-9 items-center justify-center rounded-md text-[#7DD3FC] hover:bg-white/10"
            >
              <svg viewBox="0 0 36 24" className="h-5 w-7 fill-current" aria-hidden="true">
                <path d="M9.6 3C5.3 3 2 6.8 2 12.2 2 17.6 5 21 8.9 21c3.1 0 5.4-2.3 8.1-6.9l1.3-2.2 1.3 2.2c2.7 4.6 5 6.9 8.1 6.9 3.9 0 6.9-3.4 6.9-8.8C34.6 6.8 31.3 3 27 3c-2.8 0-5.1 1.7-7.4 5.2l-1.3 2.1-1.3-2.1C14.7 4.7 12.4 3 9.6 3zm0 3.5c1.6 0 3 1.2 4.8 4l1.1 1.8-1.1 1.9c-2 3.3-3.5 4.4-5.2 4.4-2 0-3.5-1.9-3.5-5.6 0-3.9 1.6-6.5 3.9-6.5zm17.4 0c2.3 0 3.9 2.6 3.9 6.5 0 3.7-1.5 5.6-3.5 5.6-1.7 0-3.2-1.1-5.2-4.4l-1.1-1.9 1.1-1.8c1.8-2.8 3.2-4 4.8-4z" />
              </svg>
            </button>
          )}

          <button
            type="button"
            title="Expand sidebar menu"
            onClick={() => setMetaSidebarExpanded(true)}
            className="hidden h-8 w-8 items-center justify-center rounded-md text-[#7DD3FC] hover:bg-white/10 xl:flex"
          >
            <Menu className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Notifications"
            className="relative flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute top-0.5 right-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-[#E41E3F] px-0.5 text-[9px] font-bold text-white">
              {structure.totalAds}
            </span>
          </button>

          <button
            type="button"
            title="Campaigns"
            onClick={() => setStep('dashboard')}
            className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              step !== 'browser' ? 'bg-[#1877F2] text-white' : 'hover:bg-white/10'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Custom & Lookalike Audiences Simulator"
            onClick={onOpenAudienceSim}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <Users className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Ads Reporting Guide"
            onClick={() => onOpenSetupGuides('reporting')}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <Layers className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Billing & payments (Interactive Simulator)"
            onClick={() => setBillingModalOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-400/20 text-[#FCD34D] ring-1 ring-amber-300/40 hover:bg-amber-400/30"
          >
            <CreditCard className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Advertising Settings Guide"
            onClick={() => onOpenSetupGuides('settings')}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="All tools → Automated rules"
            onClick={() => setAutoRulesOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#38BDF8] hover:bg-white/10"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="Events Manager · CAPI + Google Sheets"
            onClick={() => setEventsManagerOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#34D399] hover:bg-white/10"
          >
            <Database className="h-4 w-4" />
          </button>

          <button
            type="button"
            title="All Tools / Playbook"
            onClick={onSwitchToClassicPlaybook}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            title="Lead Intelligence"
            onClick={onOpenLeadIntelligence}
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#34D399] hover:bg-white/10"
          >
            <Sparkles className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Help & Guides"
            onClick={() => onOpenSetupGuides('reporting')}
            className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-white/10"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </aside>
    );
  };

  // Authentic Chrome-style Top Browser Strip (Always visible so beginners ALWAYS see the exact URL!)
  const renderBrowserAddressBar = () => (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#D0D5DD] bg-[#E8EAED] px-3 py-1.5 text-[#202124]">
      <div className="hidden items-center gap-1 text-[#5F6368] sm:flex">
        <button
          type="button"
          onClick={() => setStep('browser')}
          title="Start screen"
          className="rounded-full p-1 hover:bg-black/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setStep('dashboard')}
          title="Campaigns"
          className="rounded-full p-1 hover:bg-black/10"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setStep(step)}
          title="Refresh"
          className="rounded-full p-1 hover:bg-black/10"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className={`relative flex min-w-0 flex-1 items-center gap-2 rounded-full border bg-white px-3 py-1 text-xs shadow-2xs ${
          step === 'browser' ? 'border-[#1877F2] ring-2 ring-[#1877F2]/30' : 'border-[#CBD5E1]'
        }`}
      >
        <Lock className="h-3 w-3 shrink-0 text-[#0A7A3A]" />
        <span className="truncate font-mono text-[11.5px] font-medium text-[#0E3B82]">
          {step === 'editor' || step === 'review'
            ? `${META_URL}adsmanager/manage/campaigns/edit/standalone`
            : `${META_URL}adsmanager/manage/campaigns`}
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          void copyText('meta_url', META_URL);
          setUrlCopied(true);
          window.setTimeout(() => setUrlCopied(false), 1800);
        }}
        className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
      >
        {urlCopied ? <Check className="h-3 w-3 text-[#0A7A3A]" /> : <Copy className="h-3 w-3" />}
        <span>{urlCopied ? L('কপি হয়েছে', 'कॉपी हो गया', 'Copied') : L('লিংক কপি', 'लिंक कॉपी', 'Copy URL')}</span>
      </button>

      <a
        href={META_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 rounded-md bg-[#1877F2] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#166FE5]"
      >
        <span>{L('আসল Meta খুলুন', 'असली Meta खोलें', 'Open Real Meta')}</span>
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );

  // Quick Workflow Step Pills inside light chrome
  const renderLightStepNav = () => {
    const pills: Array<{ id: ExactSimStep; label: string }> = [
      { id: 'browser', label: L('০. লিংক খুলুন', '0. लिंक खोलें', '0. Go to URL') },
      { id: 'dashboard', label: L('১. + Create', '1. + Create', '1. Campaigns (+ Create)') },
      { id: 'objective', label: L('২. Objective', '2. Objective', '2. Objective') },
      { id: 'setup_mode', label: L('৩. Manual Setup', '3. Manual Setup', '3. Manual Setup') },
      { id: 'editor', label: L('৪. Pro Editor', '4. Pro Editor', '4. Pro Editor') },
      { id: 'review', label: L('৫. Review & Publish', '5. Review & Publish', '5. Review & Publish') },
    ];
    return (
      <div className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-[#DDDFE2] bg-[#FFFFFF] px-3 py-1.5">
        <div className="flex items-center gap-1">
          {pills.map((p) => {
            const active = step === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  if (p.id === 'review') setEditorMode('review');
                  if (p.id === 'editor') setEditorMode('edit');
                  setStep(p.id);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#606770] hover:bg-[#F2F4F7] hover:text-[#1C1E21]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="hidden items-center gap-2 text-[11px] font-semibold text-[#1C1E21] xl:flex shrink-0">
          <span className="rounded bg-[#E7F3FF] px-2 py-0.5 text-[#1877F2]">
            {structure.totalCampaigns}C · {structure.totalAdSets}AS · {structure.totalAds} Ads
          </span>
          <button
            type="button"
            onClick={handleDownloadBlueprint}
            className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[#1C1E21] hover:bg-[#F2F4F7]"
          >
            <Download className="h-3 w-3" />
            <span>.txt</span>
          </button>
        </div>
      </div>
    );
  };

  // STEP 0: Browser Start Page showing beginners WHERE to go first!
  const renderBrowserStartScreen = () => (
    <div className="flex flex-1 flex-col items-center justify-start overflow-y-auto bg-[#F2F4F7] p-4 pb-28 text-[#1C1E21] sm:justify-center sm:p-6 sm:pb-12">
      <div className="w-full max-w-3xl rounded-2xl border border-[#DDDFE2] bg-white p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded bg-[#E7F3FF] px-2.5 py-1 text-[11px] font-bold text-[#1877F2]">
              <Globe className="h-3.5 w-3.5" />
              <span>
                {L(
                  'ধাপ ০: প্রথমবার মেটা অ্যাড কোথায় গিয়ে চালাবেন?',
                  'स्टेप 0: पहली बार Meta Ads कहाँ जाकर चलाएं?',
                  'Step 0: Where to go FIRST to run Meta Ads'
                )}
              </span>
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1C1E21]">
              {L(
                'ব্রাউজারে এই লিংকটি খুলুন:',
                'ब्राउज़र में यह लिंक खोलें:',
                'Open this exact website in your browser:'
              )}
            </h1>
          </div>
          <div className="rounded-xl border border-[#0A7A3A]/30 bg-[#E6F4EA] px-3.5 py-2 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#0A7A3A]">
              {structure.tierLabel}
            </div>
            <div className="font-mono-num text-sm font-extrabold text-[#1C1E21]">
              {structure.totalCampaigns}C · {structure.totalAdSets}AS · {structure.totalAds} Ads
            </div>
          </div>
        </div>

        {/* Highlighted Exact URL Box */}
        <div className="relative mt-5 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#1877F2] bg-[#F0F7FF] p-4">
          <Lock className="h-5 w-5 shrink-0 text-[#0A7A3A]" />
          <div className="min-w-0 flex-1 font-mono text-base font-bold text-[#1877F2] break-all sm:text-lg">
            {META_URL}
          </div>
          <button
            type="button"
            onClick={() => {
              void copyText('meta_url_main', META_URL);
              setUrlCopied(true);
              window.setTimeout(() => setUrlCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1877F2] bg-white px-3.5 py-2 text-xs font-bold text-[#1877F2] hover:bg-[#E7F3FF]"
          >
            {urlCopied ? <Check className="h-4 w-4 text-[#0A7A3A]" /> : <Copy className="h-4 w-4" />}
            <span>{urlCopied ? L('কপি হয়েছে!', 'कॉपी हो गया!', 'Copied!') : L('লিংক কপি করুন', 'लिंक कॉपी करें', 'Copy URL')}</span>
          </button>
          <a
            href={META_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="canva-wave-btn meta-blink-target relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white"
          >
            <span>{L('Meta Ads Manager খুলুন', 'Meta Ads Manager खोलें', 'Open Meta Ads Manager')}</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>

        {/* Pro Structure Preview Cards (matching the optimization video!) */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[#DDDFE2] bg-[#F7F8FA] p-3">
            <div className="text-[10px] font-bold uppercase text-[#606770]">
              {L('মোট ক্যাম্পেইন', 'कुल कैंपेन', 'Campaigns')}
            </div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-[#1877F2]">
              {structure.totalCampaigns}
            </div>
            <div className="text-[10px] text-[#606770]">
              {structure.totalCampaigns > 1 ? 'Cold + Retarget' : 'Testing ABO'}
            </div>
          </div>
          <div className="rounded-xl border border-[#DDDFE2] bg-[#F7F8FA] p-3">
            <div className="text-[10px] font-bold uppercase text-[#606770]">
              {L('মোট অ্যাড সেট', 'कुल एड सेट', 'Ad Sets')}
            </div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-[#1C1E21]">
              {structure.totalAdSets}
            </div>
            <div className="text-[10px] text-[#606770]">Broad · Interest · Warm</div>
          </div>
          <div className="rounded-xl border border-[#DDDFE2] bg-[#F7F8FA] p-3">
            <div className="text-[10px] font-bold uppercase text-[#606770]">
              {L('মোট অ্যাড (Pro)', 'कुल एड्स (Pro)', 'Total Ads')}
            </div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-[#0A7A3A]">
              {structure.totalAds}
            </div>
            <div className="text-[10px] text-[#606770]">3 creatives / Ad Set</div>
          </div>
          <div className="rounded-xl border border-[#DDDFE2] bg-[#F7F8FA] p-3">
            <div className="text-[10px] font-bold uppercase text-[#606770]">
              {L('মাসিক বাজেট (≈)', 'मासिक बजट (≈)', 'Monthly Budget')}
            </div>
            <div className="font-mono-num mt-1 text-xl font-extrabold text-[#1C1E21]">
              {currencySymbol}
              {monthlyBudget.toLocaleString('en-US')}
            </div>
            <div className="text-[10px] text-[#606770]">
              {currencySymbol}
              {Math.round(structure.dailyBudget)}/day
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-[#4B5563]">
          {structure.recommendationReason}
        </p>

        {/* Step-by-step Quick Action */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5">
          <div className="text-xs text-[#606770]">
            {L(
              'লগইন করার পর নিচের সবুজ বাটনে ক্লিক করে ১:১ প্রফেশনাল সিমুলেশন শুরু করুন।',
              'लॉगिन के बाद नीचे हरे बटन पर क्लिक करके 1:1 प्रो सिमुलेशन शुरू करें।',
              'After opening Meta Ads Manager, click the glowing button below to enter the exact 1:1 walkthrough.'
            )}
          </div>
          <button
            type="button"
            onClick={() => setStep('dashboard')}
            className="canva-wave-btn meta-blink-target relative inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white"
          >
            <span>
              {L(
                'Campaigns পেজে ঢুকুন (+ Create)',
                'Campaigns पेज खोलें (+ Create)',
                'Enter Campaigns Dashboard →'
              )}
            </span>
            <BlinkBadge label={L('এখানে ক্লিক করুন', 'यहाँ क्लिक करें', 'Click here')} position="top" />
          </button>
        </div>
      </div>
    </div>
  );

  // Shared Light-Mode Campaigns Table (exact match to Screenshot 1 image_245b2819.png!)
  const renderDashboardTable = (dimmed = false) => {
    const filteredCampaigns = structure.campaigns.filter((c) =>
      !searchQuery.trim() ? true : c.campaignName.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const allAdSets = structure.campaigns.flatMap((c, ci) =>
      c.adSets.map((as, ai) => ({ ...as, ci, ai, campaignPhase: c.phase }))
    );
    const allAds = structure.campaigns.flatMap((c, ci) =>
      c.adSets.flatMap((as, ai) => as.ads.map((ad, adi) => ({ ...ad, ci, ai, adi })))
    );

    return (
      <div className={`relative flex min-h-0 flex-1 overflow-hidden bg-[#F2F4F7] ${dimmed ? 'pointer-events-none select-none opacity-45' : ''}`}>
        {renderMetaIconRail('dashboard')}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Verify Banner (matches Screenshot 1) */}
          <div className="flex items-center justify-between border-b border-[#DDDFE2] bg-[#E8EEF5] px-4 py-1.5 text-[11.5px] text-[#1C1E21]">
            <div className="flex items-center gap-2 truncate">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#4B5563]" />
              <span className="truncate">
                <strong>{L('প্রফেশনাল স্ট্রাকচার প্রস্তুত:', 'प्रो स्ट्रक्चर तैयार:', 'Pro Setup Ready:')}</strong>{' '}
                {structure.totalCampaigns} {structure.totalCampaigns === 1 ? 'Campaign' : 'Campaigns'} · {structure.totalAdSets} {structure.totalAdSets === 1 ? 'Ad Set' : 'Ad Sets'} · {structure.totalAds} {structure.totalAds === 1 ? 'Ad' : 'Ads'} ({currencySymbol}
                {Math.round(structure.dailyBudget)}/day)
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenReportToNext}
              className="shrink-0 rounded border border-[#CBD5E1] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
            >
              {L('রিপোর্ট → পরের ক্যাম্পেইন', 'रिपोर्ट → अगला कैंपेन', 'Report → Next Campaign')}
            </button>
          </div>

          {/* Account Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[18px] font-bold text-[#1C1E21]">Campaigns</h2>
              <div className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1E21]">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#1877F2]/15 text-[10px] font-bold text-[#1877F2]">
                  {accountInitial}
                </span>
                <span className="max-w-[170px] truncate">{pageName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#606770]" />
              </div>
              <div
                title="Opportunity Score"
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-bold text-[#1877F2]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1877F2] text-[10px]">
                  88
                </span>
                <ChevronDown className="h-3 w-3 text-[#606770]" />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden text-[11px] text-[#606770] md:inline">Draft synced</span>
              <button
                type="button"
                onClick={() => setStep('review')}
                className="rounded-md bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166FE5]"
              >
                Review and publish ({structure.totalAds})
              </button>
            </div>
          </div>

          {/* Filter Pills + Search */}
          <div className="space-y-2 px-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'All ads', active: true },
                { label: 'Active ads', active: false },
                { label: 'Had delivery', active: false },
                { label: 'Actions', active: false },
              ].map((pill) => (
                <span
                  key={pill.label}
                  className={`rounded-md border px-2.5 py-1 text-[11.5px] font-semibold ${
                    pill.active
                      ? 'border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                      : 'border-[#CBD5E1] bg-white text-[#4B5563]'
                  }`}
                >
                  {pill.label}
                </span>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#606770]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search to filter by: name, ID or metrics"
                className="w-full rounded-md border border-[#CBD5E1] bg-white py-1.5 pr-3 pl-8 text-xs text-[#1C1E21] placeholder:text-[#606770] focus:border-[#1877F2] focus:outline-none"
              />
            </div>
          </div>

          {/* Campaigns | Ad sets | Ads Tabs (Screenshot 1) */}
          <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2 px-4">
            <div className="flex items-end gap-1">
              <button
                type="button"
                onClick={() => setTableTab('campaigns')}
                className={`inline-flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-xs font-bold ${
                  tableTab === 'campaigns'
                    ? 'border-[#DDDFE2] bg-white text-[#1877F2]'
                    : 'border-transparent bg-[#E4E6EB] text-[#4B5563]'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span>Campaigns</span>
                <span className="rounded bg-[#1877F2] px-1.5 py-0.5 text-[10px] text-white">
                  {structure.totalCampaigns}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTableTab('adsets')}
                className={`inline-flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-xs font-bold ${
                  tableTab === 'adsets'
                    ? 'border-[#DDDFE2] bg-white text-[#1877F2]'
                    : 'border-transparent bg-[#E4E6EB] text-[#4B5563]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Ad sets</span>
                <span className="rounded bg-[#1877F2] px-1.5 py-0.5 text-[10px] text-white">
                  {structure.totalAdSets}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTableTab('ads')}
                className={`inline-flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-xs font-bold ${
                  tableTab === 'ads'
                    ? 'border-[#DDDFE2] bg-white text-[#1877F2]'
                    : 'border-transparent bg-[#E4E6EB] text-[#4B5563]'
                }`}
              >
                <SquarePlay className="h-3.5 w-3.5" />
                <span>Ads</span>
                <span className="rounded bg-[#1877F2] px-1.5 py-0.5 text-[10px] text-white">
                  {structure.totalAds}
                </span>
              </button>
            </div>
            <div className="mb-1 inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1E21]">
              <Calendar className="h-3.5 w-3.5 text-[#606770]" />
              <span>Last 30 days</span>
            </div>
          </div>

          {/* White Main Panel with Green + Create Toolbar & Authentic Table */}
          <div className="mx-4 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-lg rounded-tr-lg border border-[#DDDFE2] bg-white">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDFE2] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStep('objective')}
                  className={`${
                    step === 'dashboard' ? 'meta-blink-target' : ''
                  } canva-wave-btn relative inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-white`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create</span>
                  {step === 'dashboard' && (
                    <BlinkBadge
                      label={L('এখানে + Create ক্লিক করুন', 'यहाँ + Create दबाएं', 'Click + Create')}
                      position="right"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setStep('review')}
                  className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  Publish
                </button>
                <button
                  type="button"
                  onClick={() => setStep('editor')}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>Edit</span>
                </button>
                <span className="hidden rounded-md border border-[#CBD5E1] bg-white p-1.5 text-[#606770] sm:inline-flex">
                  <Trash2 className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="hidden items-center gap-1.5 text-[11px] font-semibold text-[#1C1E21] lg:flex">
                <span className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1">
                  <Columns3 className="h-3 w-3" />
                  <span>Columns: Performance</span>
                </span>
                <span className="rounded border border-[#CBD5E1] px-2 py-1">Breakdown</span>
              </div>
            </div>

            {/* Data Table */}
            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse text-left text-xs text-[#1C1E21]">
                <thead className="sticky top-0 z-10 bg-[#F7F8FA] text-[11px] text-[#4B5563]">
                  <tr className="border-b border-[#DDDFE2]">
                    <th className="w-16 px-3 py-2 font-bold">Off / On</th>
                    <th className="min-w-[240px] px-3 py-2 font-bold">
                      {tableTab === 'campaigns' ? 'Campaign' : tableTab === 'adsets' ? 'Ad Set' : 'Ad'}
                    </th>
                    <th className="px-3 py-2 font-bold">Delivery</th>
                    <th className="px-3 py-2 font-bold">
                      {tableTab === 'campaigns' ? 'Strategy / Phase' : tableTab === 'adsets' ? 'Audience' : 'Creative Concept'}
                    </th>
                    <th className="px-3 py-2 text-right font-bold">Budget</th>
                    <th className="px-3 py-2 text-right font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EB]">
                  {tableTab === 'campaigns' &&
                    filteredCampaigns.map((cmp, ci) => {
                      const on = toggleStates[cmp.id] ?? true;
                      return (
                        <tr key={cmp.id} className="hover:bg-[#F0F7FF]">
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => setToggleStates((p) => ({ ...p, [cmp.id]: !on }))}
                              className={`relative inline-flex h-5 w-9 items-center rounded-full ${
                                on ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                                  on ? 'translate-x-4.5' : 'translate-x-1'
                                }`}
                              />
                            </button>
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedNode({ level: 'campaign', campaignIdx: ci, adSetIdx: 0, adIdx: 0 });
                                setEditorMode('edit');
                                setStep('editor');
                              }}
                              className="text-left font-semibold text-[#1877F2] hover:underline"
                            >
                              {cmp.campaignName}
                            </button>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10.5px] text-[#606770]">
                              <span>
                                {cmp.adSets.length} {cmp.adSets.length === 1 ? 'Ad Set' : 'Ad Sets'} · {cmp.adSets.reduce((a, b) => a + b.ads.length, 0)} Ads
                              </span>
                              {onOpenTracker && (
                                <button
                                  type="button"
                                  onClick={onOpenTracker}
                                  className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2 py-0.5 text-[10px] font-bold text-white hover:brightness-110"
                                >
                                  <span>
                                    {activeTrackedDay
                                      ? L(`ট্র্যাকার · দিন ${activeTrackedDay}`, `ट्रैकर · दिन ${activeTrackedDay}`, `Tracker · Day ${activeTrackedDay}`)
                                      : L('পাবলিশের পর ট্র্যাকার →', 'पब्लिश के बाद ट्रैकर →', 'Tracker →')}
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#4B5563]">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full border-2 border-[#0A7A3A]" />
                              <span>{activeTrackedDay ? 'Active' : 'In draft'}</span>
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[#1C1E21]">{cmp.phase}</td>
                          <td className="font-mono-num px-3 py-2.5 text-right font-semibold">
                            {cmp.totalDailyBudgetLabel}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedNode({ level: 'campaign', campaignIdx: ci, adSetIdx: 0, adIdx: 0 });
                                setStep('editor');
                              }}
                              className="rounded border border-[#1877F2]/40 bg-[#E7F3FF] px-2 py-1 text-[11px] font-bold text-[#1877F2] hover:bg-[#1877F2] hover:text-white"
                            >
                              Open
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                  {tableTab === 'adsets' &&
                    allAdSets.map((as) => (
                      <tr key={as.id} className="hover:bg-[#F0F7FF]">
                        <td className="px-3 py-2.5">
                          <span className="inline-flex h-5 w-9 items-center rounded-full bg-[#1877F2]">
                            <span className="inline-block h-3.5 w-3.5 translate-x-4.5 rounded-full bg-white" />
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNode({ level: 'adset', campaignIdx: as.ci, adSetIdx: as.ai, adIdx: 0 });
                              setStep('editor');
                            }}
                            className="text-left font-semibold text-[#1877F2] hover:underline"
                          >
                            {as.adSetName}
                          </button>
                          <div className="text-[10.5px] text-[#606770]">{as.ads.length} Distinct Ads</div>
                        </td>
                        <td className="px-3 py-2.5 text-[#4B5563]">In draft</td>
                        <td className="px-3 py-2.5">{as.audienceType}</td>
                        <td className="font-mono-num px-3 py-2.5 text-right font-semibold">
                          {as.dailyBudgetLabel}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNode({ level: 'adset', campaignIdx: as.ci, adSetIdx: as.ai, adIdx: 0 });
                              setStep('editor');
                            }}
                            className="rounded border border-[#1877F2]/40 bg-[#E7F3FF] px-2 py-1 text-[11px] font-bold text-[#1877F2]"
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    ))}

                  {tableTab === 'ads' &&
                    allAds.map((ad) => (
                      <tr key={ad.id} className="hover:bg-[#F0F7FF]">
                        <td className="px-3 py-2.5">
                          <span className="inline-flex h-5 w-9 items-center rounded-full bg-[#1877F2]">
                            <span className="inline-block h-3.5 w-3.5 translate-x-4.5 rounded-full bg-white" />
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNode({ level: 'ad', campaignIdx: ad.ci, adSetIdx: ad.ai, adIdx: ad.adi });
                              setStep('editor');
                            }}
                            className="text-left font-semibold text-[#1877F2] hover:underline"
                          >
                            {ad.adName}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-[#4B5563]">In draft</td>
                        <td className="px-3 py-2.5">
                          {ad.conceptRole} · {ad.formatBadge}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#606770]">—</td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNode({ level: 'ad', campaignIdx: ad.ci, adSetIdx: ad.ai, adIdx: ad.adi });
                              setStep('editor');
                            }}
                            className="rounded border border-[#1877F2]/40 bg-[#E7F3FF] px-2 py-1 text-[11px] font-bold text-[#1877F2]"
                          >
                            Copy Ad
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // STEP 2: Exact Light-Mode Objective Modal (Screenshot 2 image_e48c4709.png!)
  const renderObjectiveModal = () => {
    const rec = plan.objectiveStep.recommendedObjective;
    return (
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {renderDashboardTable(true)}
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-[660px] overflow-hidden rounded-xl border border-[#DDDFE2] bg-white text-[#1C1E21] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E4E6EB] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="rounded bg-[#E7F3FF] px-2.5 py-1 text-[#1877F2]">
                  Create new campaign
                </span>
                <span className="px-2 py-1 text-[#606770]">New ad set or ad</span>
              </div>
              <button
                type="button"
                onClick={() => setStep('dashboard')}
                className="rounded p-1 text-[#606770] hover:bg-[#F2F4F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto p-5">
              <label className="block text-xs font-bold text-[#1C1E21]">
                Choose a buying type
              </label>
              <div className="mt-1.5 w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium">
                {plan.objectiveStep.buyingType || 'Auction'}
              </div>

              <div className="mt-4 text-xs font-bold text-[#1C1E21]">
                Choose a campaign objective
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-6">
                  {META_OBJECTIVES.map((obj) => {
                    const Icon = OBJ_ICON[obj.id] ?? Megaphone;
                    const isSelected = selectedObjective === obj.id;
                    const isRec = rec === obj.id;
                    return (
                      <button
                        key={obj.id}
                        type="button"
                        onClick={() => setSelectedObjective(obj.id)}
                        className={`relative flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                          isSelected
                            ? 'border-[#1877F2] bg-[#E7F3FF] font-bold text-[#1877F2]'
                            : 'border-transparent hover:bg-[#F2F4F7]'
                        } ${isRec && !isSelected ? 'meta-blink-target border-[#0A7A3A]' : ''}`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                            isSelected ? 'border-[#1877F2]' : 'border-[#8D949E]'
                          }`}
                        >
                          {isSelected && <span className="h-2 w-2 rounded-full bg-[#1877F2]" />}
                        </span>
                        <Icon className="h-4 w-4 shrink-0 text-[#1C1E21]" />
                        <span className="flex-1">{obj.title}</span>
                        {isRec && (
                          <span className="rounded bg-[#0A7A3A] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                            AI Pick
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col items-center justify-center rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-4 text-center sm:col-span-6">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F3FF] text-[#1877F2]">
                    <Compass className="h-8 w-8" />
                  </div>
                  <div className="mt-3 text-xs font-bold text-[#1C1E21]">
                    {selectedObjective} — {L('সুপারিশকৃত', 'अनुशंसित', 'Recommended')}
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#4B5563]">
                    {plan.objectiveStep.whyThisObjective}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#E4E6EB] px-4 py-3">
              <span className="text-[11px] font-medium text-[#1877F2]">About campaign objectives</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('dashboard')}
                  className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChooseObjective(selectedObjective);
                    setStep('setup_mode');
                  }}
                  className="meta-blink-target relative rounded-md bg-[#1877F2] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  Continue
                  <BlinkBadge label={L('Continue চাপুন', 'Continue दबाएं', 'Click Continue')} position="top" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // STEP 3: Exact Light-Mode "Choose a campaign setup" Modal (Screenshot 3 image_22c330f1.png!)
  const renderSetupModeModal = () => (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      {renderDashboardTable(true)}
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/35 p-4">
        <div className="w-full max-w-[540px] overflow-hidden rounded-xl border border-[#DDDFE2] bg-white text-[#1C1E21] shadow-2xl">
          <div className="flex items-start justify-between px-5 pt-5 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#1C1E21]">Choose a campaign setup</h3>
              <p className="mt-1 text-xs text-[#606770]">
                Create your {selectedObjective.toLowerCase()} campaign using a tailored setup, or
                manually build your campaign for full pro control.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('dashboard')}
              className="rounded p-1 text-[#606770] hover:bg-[#F2F4F7]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 px-5 pb-5">
            <button
              type="button"
              onClick={() => setSetupChoice('tailored')}
              className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                setupChoice === 'tailored'
                  ? 'border-[#1877F2] bg-[#E7F3FF]'
                  : 'border-[#DDDFE2] bg-white hover:bg-[#F7F8FA]'
              }`}
            >
              <span
                className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                  setupChoice === 'tailored' ? 'border-[#1877F2]' : 'border-[#8D949E]'
                }`}
              >
                {setupChoice === 'tailored' && <span className="h-2 w-2 rounded-full bg-[#1877F2]" />}
              </span>
              <div>
                <div className="text-xs font-bold text-[#1C1E21]">
                  Tailored {selectedObjective.toLowerCase()} campaign
                </div>
                <p className="mt-0.5 text-[11px] text-[#606770]">
                  Preset settings with less control. Not recommended for pro multi-ad-set testing.
                </p>
                <div className="mt-1.5 flex gap-1.5 text-[10px] font-semibold">
                  <span className="rounded bg-[#E4E6EB] px-1.5 py-0.5">Streamlined</span>
                  <span className="rounded bg-[#E4E6EB] px-1.5 py-0.5">Tailored</span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSetupChoice('manual')}
              className={`${
                setupChoice === 'manual' ? 'border-[#1877F2] bg-[#E7F3FF]' : 'border-[#DDDFE2] bg-white'
              } meta-blink-target relative flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors`}
            >
              <span
                className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                  setupChoice === 'manual' ? 'border-[#1877F2]' : 'border-[#8D949E]'
                }`}
              >
                {setupChoice === 'manual' && <span className="h-2 w-2 rounded-full bg-[#1877F2]" />}
              </span>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#1C1E21]">
                  <span>Manual {selectedObjective.toLowerCase()} campaign</span>
                  <span className="rounded bg-[#0A7A3A] px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                    PRO RECOMMENDED
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#4B5563]">
                  Create a campaign from scratch for full control over ABO budget, Custom Audiences,
                  Placements & 3 Ads per Ad Set.
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] px-5 py-3">
            <button
              type="button"
              onClick={() => setStep('objective')}
              className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedNode({ level: 'campaign', campaignIdx: 0, adSetIdx: 0, adIdx: 0 });
                setEditorMode('edit');
                setStep('editor');
              }}
              className="meta-blink-target relative rounded-md bg-[#1877F2] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#166FE5]"
            >
              Continue
              <BlinkBadge label={L('Manual → Continue', 'Manual → Continue', 'Click Continue')} position="top" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Copyable White Meta Card Field Row
  const CopyRow = ({
    id,
    label,
    value,
    multiline = false,
    highlight = false,
    blinkLabel,
  }: {
    id: string;
    label: string;
    value: string;
    multiline?: boolean;
    highlight?: boolean;
    blinkLabel?: string;
  }) => {
    const isDone = copiedFieldIds.includes(id) || doneNodeFields.includes(id);
    const isFlashing = Boolean(flashCopiedIds[id]);
    const shouldBlink = highlight && !isDone;
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-bold text-[#1C1E21]">{label}</span>
          <div className="relative">
            {shouldBlink && blinkLabel && (
              <BlinkBadge label={blinkLabel} position="left" />
            )}
            <button
              type="button"
              onClick={() => void copyText(id, value)}
              title={isDone ? 'Copied earlier — click to copy again' : 'Copy text'}
              className={`${
                shouldBlink ? 'meta-blink-target' : ''
              } relative inline-flex items-center gap-1 rounded border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                isFlashing
                  ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                  : isDone
                    ? 'border-[#0A7A3A]/50 bg-[#E6F4EA] text-[#0A7A3A] hover:bg-[#1877F2] hover:text-white'
                    : 'border-[#1877F2] bg-[#1877F2] text-white hover:bg-[#166FE5]'
              }`}
            >
              {isFlashing ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{isFlashing ? L('হয়েছে!', 'कॉपी हुआ!', 'Copied!') : L('কপি', 'कॉपी', 'Copy')}</span>
            </button>
          </div>
        </div>
        {multiline ? (
          <div className="whitespace-pre-line rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs leading-relaxed text-[#1C1E21]">
            {value}
          </div>
        ) : (
          <div className="truncate rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#1C1E21]">
            {value}
          </div>
        )}
      </div>
    );
  };

  // Split comma/semicolon/newline-separated items cleanly so EACH item gets its own Copy button!
  const splitCopyItems = (items: string[]): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const raw of items) {
      const parts = raw
        .split(/[,;\n|•]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      for (const p of parts) {
        const key = p.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(p);
        }
      }
    }
    return out;
  };

  const CopyChipsList = ({
    baseId,
    label,
    hint,
    items,
    allValue,
    blinkFirstUncopied = false,
  }: {
    baseId: string;
    label: string;
    hint?: string;
    items: string[];
    allValue?: string;
    blinkFirstUncopied?: boolean;
  }) => {
    const cleanItems = splitCopyItems(items);
    if (cleanItems.length === 0) return null;
    const isAllFlashing = Boolean(flashCopiedIds[`${baseId}_all`]);
    const isAllDone =
      copiedFieldIds.includes(`${baseId}_all`) || doneNodeFields.includes(`${baseId}_all`);
    const firstUncopiedIdx = blinkFirstUncopied
      ? cleanItems.findIndex((_, idx) => {
          const cid = `${baseId}_${idx}`;
          return !copiedFieldIds.includes(cid) && !doneNodeFields.includes(cid);
        })
      : -1;
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11.5px] font-bold text-[#1C1E21]">{label}</span>
            <span className="ml-1.5 rounded-full bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-bold text-[#0369A1]">
              {cleanItems.length}
            </span>
          </div>
          {cleanItems.length > 1 && (
            <button
              type="button"
              onClick={() => void copyText(`${baseId}_all`, allValue ?? cleanItems.join(', '))}
              title={isAllDone ? 'Copied earlier — click to copy all again' : 'Copy all items'}
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                isAllFlashing
                  ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                  : isAllDone
                    ? 'border-[#0A7A3A]/45 bg-[#E6F4EA] text-[#0A7A3A] hover:bg-[#1877F2] hover:text-white'
                    : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {isAllFlashing ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
              <span>{isAllFlashing ? L('সব কপি হয়েছে!', 'सब कॉपी हुआ!', 'Copied!') : L('সব একসাথে কপি', 'सभी कॉपी', 'Copy all')}</span>
            </button>
          )}
        </div>
        {hint && <p className="text-[10.5px] text-[#64748B]">{hint}</p>}
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {cleanItems.map((item, idx) => {
            const chipId = `${baseId}_${idx}`;
            const isFlashing = Boolean(flashCopiedIds[chipId]);
            const isDone = copiedFieldIds.includes(chipId) || doneNodeFields.includes(chipId);
            const shouldBlinkChip = idx === firstUncopiedIdx;
            return (
              <div
                key={`${chipId}_${item}`}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                  isDone
                    ? 'border-[#0A7A3A]/40 bg-[#E6F4EA]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#1877F2]/50 hover:bg-white'
                }`}
              >
                <span className="min-w-0 flex-1 break-words text-xs font-medium text-[#1C1E21]">
                  {item}
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(chipId, item)}
                  title={isDone ? 'Copied earlier — click to copy again' : 'Copy'}
                  className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition-colors ${
                    shouldBlinkChip ? 'meta-blink-target ring-2 ring-[#38BDF8]/65' : ''
                  } ${
                    isFlashing
                      ? 'bg-[#0A7A3A] text-white'
                      : isDone
                        ? 'border border-[#0A7A3A]/50 bg-white text-[#0A7A3A] hover:bg-[#1877F2] hover:text-white'
                        : 'bg-[#1877F2] text-white hover:bg-[#166FE5]'
                  }`}
                >
                  {isFlashing ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{isFlashing ? L('হয়েছে!', 'कॉपी!', 'Copied!') : L('কপি', 'कॉपी', 'Copy')}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // STEP 4: Exact Light-Mode Standalone Pro Campaign Editor (Screenshot 4 image_caaa262a.png!)
  const renderEditor = () => {
    const isReview = step === 'review' || editorMode === 'review';

    // Determine if the CURRENT strategy step requires duplicating on real Meta Ads Manager
    const dupRequirement: {
      key: string;
      level: 'campaign' | 'adset' | 'ad';
      sourceLabel: string;
      sourceName: string;
      targetLabel: string;
      sourceId: string;
      createBelowLabel: string;
      menuCampaignIdx: number;
      menuAdSetIdx: number;
      menuAdIdx: number;
    } | null = !isReview
      ? selectedNode.level === 'campaign' && selectedNode.campaignIdx > 0 && structure.totalCampaigns > 1
        ? {
            key: `cmp_${selectedNode.campaignIdx}`,
            level: 'campaign',
            sourceLabel: 'Campaign 1',
            sourceName: structure.campaigns[0]?.campaignName || 'Campaign 1',
            targetLabel: `Campaign ${selectedNode.campaignIdx + 1}`,
            sourceId: '120253043248900112',
            createBelowLabel: 'Create ad set',
            menuCampaignIdx: 0,
            menuAdSetIdx: -1,
            menuAdIdx: -1,
          }
        : selectedNode.level === 'adset' && selectedNode.adSetIdx > 0 && activeCampaign.adSets.length > 1
          ? {
              key: `as_${selectedNode.campaignIdx}_${selectedNode.adSetIdx}`,
              level: 'adset',
              sourceLabel: 'Ad Set 1',
              sourceName: activeCampaign.adSets[0]?.adSetName || 'Ad Set 1',
              targetLabel: `Ad Set ${selectedNode.adSetIdx + 1}`,
              sourceId: '120253043248900639',
              createBelowLabel: 'Create ad',
              menuCampaignIdx: selectedNode.campaignIdx,
              menuAdSetIdx: 0,
              menuAdIdx: -1,
            }
          : selectedNode.level === 'ad' && selectedNode.adIdx > 0 && activeAdSet.ads.length > 1
            ? {
                key: `ad_${selectedNode.campaignIdx}_${selectedNode.adSetIdx}_${selectedNode.adIdx}`,
                level: 'ad',
                sourceLabel: 'Ad 01',
                sourceName: activeAdSet.ads[0]?.adName || 'Ad 01',
                targetLabel: `Ad 0${selectedNode.adIdx + 1}`,
                sourceId: '120253043248900984',
                createBelowLabel: 'Create ad',
                menuCampaignIdx: selectedNode.campaignIdx,
                menuAdSetIdx: selectedNode.adSetIdx,
                menuAdIdx: 0,
              }
            : null
      : null;

    const isActionMenuVisible = Boolean(
      dupRequirement && (showActionMenu || !completedDupKeys.includes(dupRequirement.key))
    );

    const renderMetaActionMenuPopup = (compact = false) => {
      if (!dupRequirement) return null;
      const handleDupClick = (label: string) => {
        setCompletedDupKeys((prev) =>
          prev.includes(dupRequirement.key) ? prev : [...prev, dupRequirement.key]
        );
        setShowActionMenu(false);
        setCopiedToast(
          L(
            `${label} সম্পন্ন! নিচে নতুন নাম ও সেটিংস পেস্ট করুন`,
            `${label} हो गया! नीचे नया नाम पेस्ट करें`,
            `${label} selected! Now paste the new name & settings below.`
          )
        );
        window.setTimeout(() => setCopiedToast(null), 2600);
      };

      return (
        <div
          role="menu"
          aria-label="Meta Ads Manager Action menu"
          className={`w-[228px] rounded-lg border border-[#DDDFE2] bg-white py-1.5 text-[12px] text-[#1C1E21] shadow-[0_12px_32px_rgba(0,0,0,0.2)] ${
            compact ? '' : 'relative'
          }`}
        >
          <div className="mb-1 flex items-center justify-between px-3 pt-0.5">
            <span className="rounded bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[#1C1E21] shadow-xs ring-1 ring-[#E4E6EB]">
              Action menu
            </span>
            <button
              type="button"
              onClick={() => {
                setCompletedDupKeys((prev) =>
                  prev.includes(dupRequirement.key) ? prev : [...prev, dupRequirement.key]
                );
                setShowActionMenu(false);
              }}
              aria-label="Close action menu"
              className="rounded p-0.5 text-[#65676B] hover:bg-[#F2F4F7]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleDupClick('Duplicate (Ctrl+Shift+D)')}
            className="flex w-full items-center justify-between px-3 py-1.5 text-left text-[12px] font-medium text-[#1C1E21] hover:bg-[#E7F3FF]"
          >
            <span>Duplicate</span>
            <span className="text-[10.5px] text-[#65676B]">Ctrl+Shift+D</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleDupClick('Quick duplicate (Ctrl+D)')}
            className="meta-blink-target relative mx-1 my-0.5 flex w-[calc(100%-8px)] items-center justify-between rounded-md bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-1.5 text-left text-[12px] font-bold text-white"
          >
            <span>Quick duplicate</span>
            <span className="text-[10.5px] text-white/90">Ctrl+D</span>
            <BlinkBadge
              label={L('এখানে ক্লিক', 'यहाँ क्लिक', 'Click here')}
              position="right"
            />
          </button>

          <div className="flex w-full items-center justify-between px-3 py-1.5 text-[12px] text-[#1C1E21]/80">
            <span>Copy</span>
            <span className="text-[10.5px] text-[#65676B]">Ctrl+C</span>
          </div>
          <div className="flex w-full items-center justify-between px-3 py-1.5 text-[12px] text-[#BCC0C4]">
            <span>Paste</span>
            <span className="text-[10.5px]">Ctrl+V</span>
          </div>
          <div className="flex w-full items-center justify-between px-3 py-1.5 text-[12px] text-[#1C1E21]/80">
            <span>Delete</span>
            <span className="text-[10.5px] text-[#65676B]">Ctrl+BACKSPACE</span>
          </div>

          <div className="my-1 border-t border-[#E4E6EB]" />

          <div className="px-3 py-1.5 text-[12px] text-[#1C1E21]/85">{dupRequirement.createBelowLabel}</div>
          <div className="px-3 py-1.5 text-[12px] text-[#BCC0C4]">Create multiple ads</div>

          <div className="my-1 border-t border-[#E4E6EB]" />

          <div className="px-3 py-1.5 text-[12px] text-[#1C1E21]/85">Create rule</div>

          <div className="my-1 border-t border-[#E4E6EB]" />

          <div className="flex items-center justify-between gap-2 px-3 py-1 text-[10.5px] text-[#65676B]">
            <span className="truncate font-mono-num">ID: {dupRequirement.sourceId}</span>
            <button
              type="button"
              onClick={() => copyText(`dup_id_${dupRequirement.key}`, dupRequirement.sourceId)}
              className="font-semibold text-[#1C1E21] hover:text-[#1877F2]"
            >
              Copy
            </button>
          </div>
        </div>
      );
    };

    return (
      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-[#F0F2F5] text-[#1C1E21]">
        {renderMetaIconRail('editor')}

        {/* White Left Campaign Tree (All Pro Campaigns → All Ad Sets → ALL 3 Ads each!) */}
        <div className="relative hidden w-[260px] shrink-0 flex-col border-r border-[#DDDFE2] bg-white md:flex">
          <div className="border-b border-[#E4E6EB] px-2.5 py-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B]" />
              <input
                type="text"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder="Search"
                className="w-full rounded-md border border-[#CBD5E1] bg-white py-1.5 pr-2.5 pl-8 text-[12px] text-[#1C1E21] placeholder:text-[#65676B] focus:border-[#1877F2] focus:outline-none"
              />
            </div>
            <div className="mt-2 flex items-center justify-between px-0.5 text-[10.5px]">
              <span className="font-bold text-[#0A7A3A]">{structure.tierLabel}</span>
              <span className="font-semibold text-[#65676B]">
                {structure.totalCampaigns}C · {structure.totalAdSets}AS · {structure.totalAds}A
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            {structure.campaigns
              .map((cmp, ci) => ({ cmp, ci }))
              .filter(({ cmp }) => {
                if (!treeSearch.trim()) return true;
                const q = treeSearch.toLowerCase();
                return (
                  cmp.campaignName.toLowerCase().includes(q) ||
                  cmp.adSets.some(
                    (as) =>
                      as.adSetName.toLowerCase().includes(q) ||
                      as.ads.some((ad) => ad.adName.toLowerCase().includes(q))
                  )
                );
              })
              .map(({ cmp, ci }) => {
                const isDupSourceCampaign =
                  dupRequirement?.level === 'campaign' && dupRequirement.menuCampaignIdx === ci;
                return (
                <div key={cmp.id} className="mb-2">
                  <div
                    className={`flex w-full items-center gap-1 pr-2 ${
                      !isReview && selectedNode.level === 'campaign' && selectedNode.campaignIdx === ci
                        ? 'bg-[#E7F3FF] text-[#1877F2]'
                        : isDupSourceCampaign
                          ? 'bg-[#E7F3FF]/70 text-[#1877F2]'
                          : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setEditorMode('edit');
                        setStep('editor');
                        setSelectedNode({ level: 'campaign', campaignIdx: ci, adSetIdx: 0, adIdx: 0 });
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-1.5 text-left text-[11.5px] font-semibold"
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0 text-[#1877F2]" />
                      <span className="truncate">{cmp.campaignName}</span>
                    </button>
                    {isDupSourceCampaign && (
                      <button
                        type="button"
                        aria-label="Open Campaign Action menu"
                        onClick={() => setShowActionMenu((v) => !v)}
                        className="meta-blink-target flex h-6 w-6 shrink-0 items-center justify-center rounded bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] text-white"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {cmp.adSets.map((as, ai) => {
                    const isDupSourceAdSet =
                      dupRequirement?.level === 'adset' &&
                      dupRequirement.menuCampaignIdx === ci &&
                      dupRequirement.menuAdSetIdx === ai;
                    return (
                      <div key={as.id}>
                        <div
                          className={`flex w-full items-center gap-1 pr-2 ${
                            !isReview &&
                            selectedNode.level === 'adset' &&
                            selectedNode.campaignIdx === ci &&
                            selectedNode.adSetIdx === ai
                              ? 'bg-[#E6F4EA] font-bold text-[#0A7A3A]'
                              : isDupSourceAdSet
                                ? 'bg-[#E7F3FF]/80 font-bold text-[#1877F2]'
                                : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditorMode('edit');
                              setStep('editor');
                              setSelectedNode({ level: 'adset', campaignIdx: ci, adSetIdx: ai, adIdx: 0 });
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-6 text-left text-[11px] font-medium"
                          >
                            <LayoutGrid className="h-3 w-3 shrink-0 text-[#4B5563]" />
                            <span className="truncate">{as.adSetName}</span>
                          </button>
                          {isDupSourceAdSet && (
                            <button
                              type="button"
                              aria-label="Open Ad Set Action menu"
                              onClick={() => setShowActionMenu((v) => !v)}
                              className="meta-blink-target flex h-6 w-6 shrink-0 items-center justify-center rounded bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] text-white"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {as.ads.map((ad, adi) => {
                          const active =
                            !isReview &&
                            selectedNode.level === 'ad' &&
                            selectedNode.campaignIdx === ci &&
                            selectedNode.adSetIdx === ai &&
                            selectedNode.adIdx === adi;
                          const isDupSourceAd =
                            dupRequirement?.level === 'ad' &&
                            dupRequirement.menuCampaignIdx === ci &&
                            dupRequirement.menuAdSetIdx === ai &&
                            dupRequirement.menuAdIdx === adi;
                          return (
                            <div
                              key={ad.id}
                              className={`flex w-full items-center gap-1 pr-2 ${
                                active
                                  ? 'bg-[#E7F3FF] font-bold text-[#1877F2]'
                                  : isDupSourceAd
                                    ? 'bg-[#E7F3FF]/75 font-bold text-[#1877F2]'
                                    : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setEditorMode('edit');
                                  setStep('editor');
                                  setSelectedNode({
                                    level: 'ad',
                                    campaignIdx: ci,
                                    adSetIdx: ai,
                                    adIdx: adi,
                                  });
                                }}
                                className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pl-10 text-left text-[10.5px]"
                              >
                                <SquarePlay className="h-3 w-3 shrink-0" />
                                <span className="truncate">
                                  Ad 0{adi + 1}: {ad.conceptRole.split(' ')[0]} ({ad.formatBadge.split(' ')[0]})
                                </span>
                              </button>
                              {adSetupMode === 'create' &&
                                !(creativeByAdId[ad.id]?.selectedMedia?.length) &&
                                !customCreativeImage && (
                                  <span
                                    title="Missing media (#1487212)"
                                    className="mr-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-[#DC2626]"
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                  </span>
                                )}
                              {isDupSourceAd && (
                                <button
                                  type="button"
                                  aria-label="Open Ad Action menu"
                                  onClick={() => setShowActionMenu((v) => !v)}
                                  className="meta-blink-target flex h-5 w-5 shrink-0 items-center justify-center rounded bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] text-white"
                                >
                                  <MoreHorizontal className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Authentic Floating Meta Action Menu Popup (Strictly shown ONLY when strategy needs duplicate!) */}
          {isActionMenuVisible && (
            <div className="pointer-events-auto absolute top-24 left-[236px] z-40">
              {renderMetaActionMenuPopup(false)}
            </div>
          )}
        </div>

        {/* Right Main Editor Viewport */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Breadcrumb Bar (Screenshot 4) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDFE2] bg-white px-4 py-2">
            <div className="flex min-w-0 items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setEditorMode('edit');
                  setStep('editor');
                  setSelectedNode({ ...selectedNode, level: 'campaign' });
                }}
                className={`inline-flex items-center gap-1 truncate rounded px-1.5 py-0.5 font-semibold ${
                  !isReview && selectedNode.level === 'campaign'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                }`}
              >
                <Folder className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[180px] truncate">{activeCampaign.campaignName}</span>
              </button>
              <span className="text-[#8D949E]">&gt;</span>
              <button
                type="button"
                onClick={() => {
                  setEditorMode('edit');
                  setStep('editor');
                  setSelectedNode({ ...selectedNode, level: 'adset' });
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${
                  !isReview && selectedNode.level === 'adset'
                    ? 'bg-[#E6F4EA] text-[#0A7A3A]'
                    : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{activeCampaign.adSets.length} {activeCampaign.adSets.length === 1 ? 'Ad set' : 'Ad sets'}</span>
              </button>
              <span className="text-[#8D949E]">&gt;</span>
              <button
                type="button"
                onClick={() => {
                  setEditorMode('edit');
                  setStep('editor');
                  setSelectedNode({ ...selectedNode, level: 'ad' });
                }}
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${
                  !isReview && selectedNode.level === 'ad'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                }`}
              >
                <SquarePlay className="h-3.5 w-3.5" />
                <span>{activeAdSet.ads.length} Ads</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {hasUnpublishedEdits && (
                <span className="hidden rounded-full border border-[#CBD5E1] bg-[#F0F2F5] px-2 py-0.5 text-[10.5px] font-semibold text-[#1C1E21] sm:inline-flex">
                  Unpublished edits
                </span>
              )}
              <span className="hidden items-center gap-1 text-[11px] font-semibold text-[#0A7A3A] sm:inline-flex">
                <span className="h-2 w-2 rounded-full border-2 border-[#0A7A3A]" />
                <span>{isVerifyingEdits ? 'Processing' : activeTrackedDay ? 'Active' : 'In draft'}</span>
              </span>
              <button
                type="button"
                onClick={() => setSelectedNodeOn((v) => !v)}
                aria-label="Toggle item active"
                className={`relative hidden h-5 w-9 shrink-0 items-center rounded-full transition-colors sm:inline-flex ${
                  selectedNodeOn ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    selectedNodeOn ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
              <div className="inline-flex overflow-hidden rounded-md border border-[#CBD5E1] bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('edit');
                    setStep('editor');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-bold ${
                    !isReview ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#4B5563]'
                  }`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('review');
                    setStep('review');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-bold ${
                    isReview ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#4B5563]'
                  }`}
                >
                  Review
                </button>
              </div>
              {dupRequirement && (
                <button
                  type="button"
                  onClick={() => setShowActionMenu((v) => !v)}
                  title="Action menu"
                  className="hidden h-7 w-7 items-center justify-center rounded-md border border-[#CBD5E1] bg-white text-[#4B5563] hover:bg-[#F2F4F7] sm:inline-flex"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Main Soft Light Gradient Canvas (exact match to Screenshot 4!) */}
          <div className="flex-1 overflow-y-auto bg-gradient-to-br from-[#F3ECFB]/70 via-[#F0F2F5] to-[#E6F2FB]/70 p-4 sm:p-5">
            {/* STICKY STEP-BY-STEP INTERACTIVE GUIDE BANNER (So beginners never get stuck!) */}
            {!isReview && activeMicroStep && (
              <div className="sticky top-0 z-30 mx-auto mb-3.5 max-w-5xl overflow-hidden rounded-xl border border-[#0EA5E9]/50 bg-white/96 p-3 shadow-[0_8px_24px_-6px_rgba(0,168,198,0.28)] backdrop-blur-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10.5px] font-extrabold text-white">
                      {L(
                        `ধাপ ${safeGuideIdx + 1}/${editorMicroSteps.length}`,
                        `स्टेप ${safeGuideIdx + 1}/${editorMicroSteps.length}`,
                        `Step ${safeGuideIdx + 1}/${editorMicroSteps.length}`
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {editorMicroSteps.map((ms, idx) => {
                        const isDone = idx < safeGuideIdx;
                        const isCur = idx === safeGuideIdx;
                        return (
                          <button
                            key={ms.targetId}
                            type="button"
                            onClick={() => {
                              setEditorGuideStep(idx);
                              const el = document.getElementById(ms.targetId);
                              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }}
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold transition-all ${
                              isCur
                                ? 'bg-[#E0F2FE] text-[#0369A1] ring-1 ring-[#0EA5E9]'
                                : isDone
                                  ? 'bg-[#DCFCE7] text-[#047857]'
                                  : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
                            }`}
                          >
                            {isDone ? <Check className="h-2.5 w-2.5" /> : <span>{idx + 1}.</span>}
                            <span>{ms.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {safeGuideIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => setEditorGuideStep((s) => Math.max(0, s - 1))}
                        className="rounded-full border border-[#CBD5E1] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                      >
                        {L('← আগের', '← पिछला', '← Back')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isAtFinalMicroStep) {
                          advanceToNextNode();
                        } else {
                          const nextIdx = safeGuideIdx + 1;
                          setEditorGuideStep(nextIdx);
                          const target = editorMicroSteps[nextIdx]?.targetId;
                          if (target) {
                            const el = document.getElementById(target);
                            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }
                        }
                      }}
                      className="canva-wave-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-white whitespace-nowrap"
                    >
                      <span>
                        {isAtFinalMicroStep
                          ? selectedNode.level === 'ad'
                            ? L('Preview to publish →', 'Preview to publish →', 'Preview to publish →')
                            : L('এবার Next যান →', 'अब Next पर जाएं →', 'Go Next →')
                          : L('✓ হয়েছে, পরের ধাপ →', '✓ हो गया, अगला स्टेप →', '✓ Done, Next Step →')}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="text-[12px] font-extrabold text-[#0F172A]">
                    {activeMicroStep.title}:
                  </span>
                  <span className="text-[11.5px] leading-snug text-[#334155]">
                    {activeMicroStep.detail}
                  </span>
                </div>
              </div>
            )}

            {isReview ? (
              /* REVIEW & PUBLISH PRO SUMMARY (Includes video's Break-Even, Split, Print/PDF, WhatsApp Share!) */
              <div className="mx-auto max-w-4xl space-y-4">
                <div className="rounded-xl border border-[#DDDFE2] bg-white p-5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1 rounded bg-[#E6F4EA] px-2 py-0.5 text-[10.5px] font-bold text-[#0A7A3A]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{structure.tierLabel}</span>
                      </span>
                      <h2 className="mt-1.5 text-lg font-bold text-[#1C1E21]">
                        {L('সম্পূর্ণ প্রো ক্যাম্পেইন ও অপ্টিমাইজেশন সামারি', 'पूरा प्रो कैंपेन व ऑप्टिमाइज़ेशन सारांश', 'Complete Pro Campaign & Optimization Summary')}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadBlueprint}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Copy / .txt</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Print / PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#15803D]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>

                  {/* Budget Split Summary Strip (matches the video!) */}
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-[#DDDFE2] bg-[#F7F8FA] p-3">
                      <div className="text-[10.5px] font-bold text-[#606770]">Daily Budget</div>
                      <div className="font-mono-num mt-0.5 text-lg font-extrabold text-[#1877F2]">
                        {currencySymbol}
                        {Math.round(structure.dailyBudget)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#DDDFE2] bg-[#F7F8FA] p-3">
                      <div className="text-[10.5px] font-bold text-[#606770]">Monthly (approx)</div>
                      <div className="font-mono-num mt-0.5 text-lg font-extrabold text-[#1C1E21]">
                        {currencySymbol}
                        {monthlyBudget.toLocaleString('en-US')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#DDDFE2] bg-[#F7F8FA] p-3">
                      <div className="text-[10.5px] font-bold text-[#606770]">Structure</div>
                      <div className="font-mono-num mt-0.5 text-lg font-extrabold text-[#0A7A3A]">
                        {structure.totalCampaigns}C · {structure.totalAdSets}AS · {structure.totalAds} Ads
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#DDDFE2] bg-[#F7F8FA] p-3">
                      <div className="text-[10.5px] font-bold text-[#606770]">Cold / Retarget Split</div>
                      <div className="font-mono-num mt-0.5 text-lg font-extrabold text-[#1C1E21]">
                        {structure.totalCampaigns > 1
                          ? `${Math.round((structure.campaigns[0].totalDailyBudget / structure.dailyBudget) * 100)}% / ${Math.round((structure.campaigns[1].totalDailyBudget / structure.dailyBudget) * 100)}%`
                          : '100% / 0%'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pre-Publish Optimization Checklist */}
                <div className="rounded-xl border border-[#DDDFE2] bg-white p-5 shadow-2xs">
                  <h3 className="text-sm font-bold text-[#1C1E21]">
                    Pre-Publish & Optimization Checklist
                  </h3>
                  <div className="mt-3 space-y-2">
                    {(plan.publishStep.prePublishChecklist || []).map((item, idx) => {
                      const done = checkedPublishItems.includes(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onTogglePublishCheck(idx)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-xs ${
                            done
                              ? 'border-[#0A7A3A]/35 bg-[#E6F4EA] text-[#0A7A3A]'
                              : 'border-[#DDDFE2] bg-white text-[#1C1E21] hover:bg-[#F7F8FA]'
                          }`}
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${done ? 'text-[#0A7A3A]' : 'text-[#BCC0C4]'}`}
                          />
                          <span className={done ? 'line-through' : ''}>{item}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 72-Hour Optimization Rules */}
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5">
                  <h3 className="text-sm font-bold text-[#92400E]">
                    First 72 Hours & Pro Optimization Rules
                  </h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs text-[#78350F]">
                    {(plan.publishStep.first72HoursTips || []).map((tip, idx) => (
                      <li key={idx}>{tip}</li>
                    ))}
                  </ul>
                </div>

                {/* Real Meta Billing & Add Funds Simulation Card */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0EA5E9]/45 bg-gradient-to-r from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 shadow-2xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E7490]">
                      <CreditCard className="h-4 w-4" />
                      <span>
                        {billingPracticed
                          ? L('✅ Billing & Add funds প্র্যাকটিস সম্পন্ন!', '✅ Billing अभ्यास पूरा!', '✅ Billing & Add funds practice complete!')
                          : L('পাবলিশের আগে Billing, Payment Method ও Add funds প্র্যাকটিস করুন', 'पब्लिश से पहले Billing व Add funds अभ्यास करें', 'Practice Billing, Payment Method & Add funds (just like real Meta!)')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#334155]">
                      {L(
                        'আসল Meta-তে "Publish" চাপলেই Billing ও Add funds পপআপ চলে আসে—নিচের বাটনে চাপ দিয়ে নিরাপদে পুরো ধাপটা সিমুলেট করুন।',
                        'असली Meta में Publish दबाते ही Billing स्क्रीन आती है—नीचे से अभ्यास करें।',
                        'Real Meta opens Billing & Add funds immediately when you hit Publish. Try the exact screen here with zero real charges.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBillingModalOpen(true)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white ${
                      billingPracticed
                        ? 'bg-[#0A7A3A] hover:bg-[#086530]'
                        : 'canva-wave-btn meta-blink-target'
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>
                      {billingPracticed
                        ? L('আবার Billing সিমুলেশন দেখুন', 'फिर से देखें', 'Re-open Billing Simulator')
                        : L('Simulate Billing & Add Funds →', 'Simulate Billing & Add Funds →', 'Simulate Billing & Add Funds →')}
                    </span>
                  </button>
                </div>

                {publishedToast && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#0EA5E9]/45 bg-gradient-to-r from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 sm:flex-row sm:items-center">
                    <div className="text-xs font-bold text-[#0E7490]">
                      Walkthrough complete! Paste each field into your real Meta Ads Manager tab ({META_URL}) and click Publish there.
                    </div>
                    {onCampaignPublished && (
                      <button
                        type="button"
                        onClick={onCampaignPublished}
                        className="canva-wave-btn inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{L('পাবলিশ হয়েছে → দিন ১ ট্র্যাকার চালু', 'पब्लिश हो गया → दिन 1 ट्रैकर', 'Start Day 1 AI Tracker →')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : selectedNode.level === 'campaign' ? (
              /* CAMPAIGN LEVEL (Exact match to Screenshot 4: Campaign Name + Score 100 + Details + Budget + Frequency + A/B!) */
              <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-8">
                  {/* Strategy-only step: Show HOW to duplicate on real Meta page ONLY for Campaign 2+ */}
                  {selectedNode.campaignIdx > 0 && structure.totalCampaigns > 1 && (
                    <div className="rounded-xl border border-[#0EA5E9]/45 bg-gradient-to-br from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                          {L('কৌশল অনুযায়ী ডুপ্লিকেট ধাপ', 'स्ट्रैटेजी के अनुसार डुप्लिकेट स्टेप', 'Strategy Step · Duplicate on Real Meta')}
                        </span>
                        <span className="text-[11px] font-semibold text-[#0E7490]">
                          Campaign {selectedNode.campaignIdx} → Campaign {selectedNode.campaignIdx + 1}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[#1C1E21]">
                        {L(
                          `আসল Meta Ads Manager-এ নতুন করে না বানিয়ে "${structure.campaigns[0]?.campaignName}" ডুপ্লিকেট করে এই ক্যাম্পেইনটি তৈরি করুন:`,
                          `असली Meta Ads Manager में "${structure.campaigns[0]?.campaignName}" को डुप्लिकेट करके यह नया कैंपेन बनाएं:`,
                          `On real adsmanager.facebook.com, duplicate "${structure.campaigns[0]?.campaignName}" instead of starting from scratch:`
                        )}
                      </p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-white px-3 py-2 text-[11px] font-medium text-[#1C1E21]">
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-semibold">Campaigns tab</span>
                        <span className="text-[#0E7490]">→</span>
                        <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 font-semibold text-[#0369A1]">☑ Select Campaign 1</span>
                        <span className="text-[#0E7490]">→</span>
                        <span className="rounded bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] px-2 py-0.5 font-bold text-white">Duplicate</span>
                        <span className="text-[#0E7490]">→</span>
                        <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-semibold text-[#047857]">1 copy</span>
                      </div>
                      <ol className="mt-2.5 list-decimal space-y-1 pl-5 text-[11.5px] leading-relaxed text-[#334155]">
                        <li>{L('বাম পাশের Tree-তে Campaign 1-এর ওপর মাউস নিয়ে ⋯ (Action menu) ক্লিক করুন।', 'बाईं ट्री में Campaign 1 पर माउस ले जाकर ⋯ (Action menu) दबाएं।', 'In the left tree, hover Campaign 1 and click the ⋯ (Action menu) icon.')}</li>
                        <li>{L('"Quick duplicate (Ctrl+D)" অথবা "Duplicate (Ctrl+Shift+D)" সিলেক্ট করুন।', '"Quick duplicate (Ctrl+D)" या "Duplicate (Ctrl+Shift+D)" चुनें।', 'Click "Quick duplicate (Ctrl+D)" or "Duplicate (Ctrl+Shift+D)".')}</li>
                        <li>{L('নিচের নতুন Campaign name কপি করে পেস্ট করুন, তারপর বাজেট ও রিটার্গেটিং অডিয়েন্স আপডেট করে Publish দিন।', 'नीचे दिया नया नाम पेस्ट करें, फिर बजट व रीटारगेटिंग ऑडियंस बदलकर Publish करें।', 'Paste the new Campaign name below, update budget and retargeting audience, then Publish.')}</li>
                      </ol>
                      <div className="mt-3 md:hidden">{renderMetaActionMenuPopup(true)}</div>
                      <button
                        type="button"
                        onClick={() => setShowActionMenu((v) => !v)}
                        className="mt-2.5 hidden items-center gap-1.5 rounded-full border border-[#0EA5E9]/45 bg-white px-3 py-1 text-[11px] font-bold text-[#0E7490] hover:bg-[#ECFEFF] md:inline-flex"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                        <span>{isActionMenuVisible ? L('Action menu লুকান', 'Action menu छुपाएं', 'Hide Action menu') : L('বাম পাশে Action menu দেখান', 'बाईं ओर Action menu दिखाएं', 'Show Action menu on left tree')}</span>
                      </button>
                    </div>
                  )}

                  <div
                    id="pro-guide-cmp-name"
                    className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                      selectedNode.level === 'campaign' && safeGuideIdx === 0
                        ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                        : 'border-[#DDDFE2]'
                    }`}
                  >
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        Campaign {selectedNode.campaignIdx + 1} of {structure.totalCampaigns} — {activeCampaign.phase}
                      </span>
                    </div>
                    <CopyRow
                      id={`pro_${activeCampaign.id}_name`}
                      label="Campaign name"
                      value={activeCampaign.campaignName}
                      highlight={selectedNode.level === 'campaign' && safeGuideIdx === 0}
                      blinkLabel={L('১. এখানে কপি করুন', '1. यहाँ कॉपी करें', '1. Copy here')}
                    />
                    <p className="mt-2 text-[11px] leading-relaxed text-[#4B5563]">
                      {activeCampaign.whyThisCampaign}
                    </p>
                  </div>

                  <div
                    id="pro-guide-cmp-details"
                    className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                      selectedNode.level === 'campaign' && safeGuideIdx === 1
                        ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                        : 'border-[#DDDFE2]'
                    }`}
                  >
                    {selectedNode.level === 'campaign' && safeGuideIdx === 1 && (
                      <BlinkBadge
                        label={L('২. এগুলো Meta-তে মিলান', '2. इन्हें Meta में मिलाएं', '2. Verify on Meta')}
                        position="top"
                      />
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Campaign details</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                      <span className="text-[#606770]">Buying type</span>
                      <span className="font-semibold">{activeCampaign.buyingType}</span>
                      <span className="text-[#606770]">Campaign objective</span>
                      <span className="font-semibold">{activeCampaign.objective}</span>
                      <span className="text-[#606770]">Special Ad Categories</span>
                      <span className="font-semibold">{activeCampaign.specialAdCategory}</span>
                    </div>
                  </div>

                  <div
                    id="pro-guide-cmp-budget"
                    className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                      selectedNode.level === 'campaign' && safeGuideIdx === 2
                        ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                        : 'border-[#DDDFE2]'
                    }`}
                  >
                    {selectedNode.level === 'campaign' && safeGuideIdx === 2 && (
                      <BlinkBadge
                        label={L('৩. Meta-তে Ad set budget বেছে নিন', '3. Meta में Ad set budget चुनें', '3. Select Ad set budget')}
                        position="top"
                      />
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Budget</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-y-2 text-xs">
                      <span className="text-[#606770]">Budget strategy</span>
                      <span className="font-semibold">{activeCampaign.budgetStrategy}</span>
                      <span className="text-[#606770]">Total daily (across Ad Sets)</span>
                      <span className="font-mono-num font-bold text-[#1877F2]">
                        {activeCampaign.totalDailyBudgetLabel}
                      </span>
                      <span className="text-[#606770]">Bid strategy</span>
                      <span className="font-semibold">{activeCampaign.bidStrategy}</span>
                      <span className="text-[#606770]">Ad set budget sharing</span>
                      <span className="font-semibold">Off (for clean ABO testing)</span>
                    </div>
                  </div>

                  <div
                    id="pro-guide-cmp-toggles"
                    className={`relative space-y-3 rounded-xl transition-all ${
                      selectedNode.level === 'campaign' && safeGuideIdx === 3
                        ? 'meta-blink-target p-1 ring-2 ring-[#38BDF8]/55'
                        : ''
                    }`}
                  >
                    {selectedNode.level === 'campaign' && safeGuideIdx === 3 && (
                      <BlinkBadge
                        label={L('৪. দুটোই Off রাখুন', '4. दोनों Off रखें', '4. Leave both Off')}
                        position="top"
                      />
                    )}
                    <div className="flex items-center justify-between rounded-xl border border-[#DDDFE2] bg-white px-4 py-3 text-xs shadow-2xs">
                      <div>
                        <div className="font-bold text-[#1C1E21]">Campaign frequency control</div>
                        <div className="text-[11px] text-[#606770]">Leave Off for prospecting & retargeting test.</div>
                      </div>
                      <span className="font-semibold text-[#606770]">Off</span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-[#DDDFE2] bg-white px-4 py-3 text-xs shadow-2xs">
                      <div>
                        <div className="font-bold text-[#1C1E21]">A/B test</div>
                        <div className="text-[11px] text-[#606770]">Use our {activeCampaign.adSets.length} {activeCampaign.adSets.length === 1 ? 'Ad Set' : 'Ad Sets'} × 3 Ads structure instead.</div>
                      </div>
                      <span className="font-semibold text-[#606770]">Off</span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Campaign Score 100 Ring (Exact Screenshot 4!) + Budget Split Card */}
                <div className="space-y-3 lg:col-span-4">
                  <div className="flex items-center gap-3 rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-[#0A7A3A] text-sm font-extrabold text-[#1C1E21]">
                      100
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">Campaign score</div>
                      <div className="text-[11px] text-[#606770]">You're using our pro recommended setup.</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#1877F2]/30 bg-white p-4 shadow-2xs">
                    <div className="text-xs font-bold text-[#1877F2]">
                      {L('কতগুলো বসাতে হবে (Pro Count)', 'कितने बनाने हैं (Pro Count)', 'Exact Pro Count')}
                    </div>
                    <div className="mt-2.5 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#606770]">Campaigns</span>
                        <span className="font-mono-num font-bold">{structure.totalCampaigns}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#606770]">Ad Sets</span>
                        <span className="font-mono-num font-bold">{structure.totalAdSets}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#606770]">Ads per Ad Set</span>
                        <span className="font-mono-num font-bold text-[#0A7A3A]">3 Distinct Concepts</span>
                      </div>
                      <div className="flex justify-between border-t border-[#E4E6EB] pt-1.5">
                        <span className="font-bold">Total Ads</span>
                        <span className="font-mono-num font-extrabold text-[#1877F2]">
                          {structure.totalAds} Ads
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : selectedNode.level === 'adset' ? (
              /* AD SET LEVEL (Exact Light Meta Cards with Split Budget & Custom Audience Launcher!) */
              <div className="mx-auto max-w-4xl space-y-3">
                {/* Strategy-only step: Show HOW to duplicate on real Meta page ONLY for Ad Set 2+ */}
                {selectedNode.adSetIdx > 0 && activeCampaign.adSets.length > 1 && (
                  <div className="rounded-xl border border-[#0EA5E9]/45 bg-gradient-to-br from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                        {L('কৌশল অনুযায়ী ডুপ্লিকেট ধাপ', 'स्ट्रैटेजी के अनुसार डुप्लिकेट स्टेप', 'Strategy Step · Duplicate on Real Meta')}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0E7490]">
                        Ad Set {selectedNode.adSetIdx} → Ad Set {selectedNode.adSetIdx + 1}
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#1C1E21]">
                      {L(
                        `আসল Meta Ads Manager-এ "${activeCampaign.adSets[0]?.adSetName}" ডুপ্লিকেট করে এই নতুন অ্যাডসেটটি তৈরি করুন:`,
                        `असली Meta Ads Manager में "${activeCampaign.adSets[0]?.adSetName}" को डुप्लिकेट करके यह नया एडसेट बनाएं:`,
                        `On real adsmanager.facebook.com, duplicate "${activeCampaign.adSets[0]?.adSetName}" to create this Ad Set:`
                      )}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-white px-3 py-2 text-[11px] font-medium text-[#1C1E21]">
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-semibold">Left tree: hover Ad Set 1</span>
                      <span className="text-[#0E7490]">→</span>
                      <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 font-semibold text-[#0369A1]">Click ⋯</span>
                      <span className="text-[#0E7490]">→</span>
                      <span className="rounded bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] px-2 py-0.5 font-bold text-white">Quick duplicate</span>
                      <span className="text-[#0E7490]">→</span>
                      <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-semibold text-[#047857]">Original campaign</span>
                    </div>
                    <ol className="mt-2.5 list-decimal space-y-1 pl-5 text-[11.5px] leading-relaxed text-[#334155]">
                      <li>{L('বাম পাশের Campaign Tree-তে প্রথম Ad Set-এর ওপর মাউস নিয়ে ⋯ (Action menu) ক্লিক করুন।', 'बाईं ट्री में पहले Ad Set पर माउस ले जाकर ⋯ (Action menu) क्लिक करें।', 'In the left tree, hover your first Ad Set and click the ⋯ (Action menu) icon.')}</li>
                      <li>{L('"Quick duplicate (Ctrl+D)" অথবা "Duplicate (Ctrl+Shift+D)" সিলেক্ট করুন।', '"Quick duplicate (Ctrl+D)" या "Duplicate (Ctrl+Shift+D)" चुनें।', 'Select "Quick duplicate (Ctrl+D)" or "Duplicate (Ctrl+Shift+D)".')}</li>
                      <li>{L('নিচের নতুন নাম পেস্ট করে Audience / Interests / Custom Audience বদলে দিন (না হলে Overlap হবে)।', 'नीचे दिया नाम पेस्ट करें और Audience / Interests बदलें ताकि Overlap न हो।', 'Paste the new Ad Set name below and swap the Audience / Interests so ads never overlap.')}</li>
                    </ol>
                    <div className="mt-3 md:hidden">{renderMetaActionMenuPopup(true)}</div>
                    <button
                      type="button"
                      onClick={() => setShowActionMenu((v) => !v)}
                      className="mt-2.5 hidden items-center gap-1.5 rounded-full border border-[#0EA5E9]/45 bg-white px-3 py-1 text-[11px] font-bold text-[#0E7490] hover:bg-[#ECFEFF] md:inline-flex"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                      <span>{isActionMenuVisible ? L('Action menu লুকান', 'Action menu छुपाएं', 'Hide Action menu') : L('বাম পাশে Action menu দেখান', 'बाईं ओर Action menu दिखाएं', 'Show Action menu on left tree')}</span>
                    </button>
                  </div>
                )}

                <div
                  id="pro-guide-as-name"
                  className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                    selectedNode.level === 'adset' && safeGuideIdx === 0
                      ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                      : 'border-[#DDDFE2]'
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>
                        Ad Set {selectedNode.adSetIdx + 1} of {activeCampaign.adSets.length} — {activeAdSet.audienceType}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenAudienceSim}
                      className="inline-flex items-center gap-1 rounded bg-[#E7F3FF] px-2.5 py-1 text-[11px] font-bold text-[#1877F2] hover:bg-[#1877F2] hover:text-white"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Custom Audience Blinking Guide</span>
                    </button>
                  </div>
                  <CopyRow
                    id={`pro_${activeAdSet.id}_name`}
                    label="Ad set name"
                    value={activeAdSet.adSetName}
                    highlight={selectedNode.level === 'adset' && safeGuideIdx === 0}
                    blinkLabel={L('১. এখানে কপি করুন', '1. यहाँ कॉपी करें', '1. Copy here')}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                  {/* EXACT REAL META "CONVERSION + MESSAGE DESTINATIONS" CARD (matches screenshot image_c6d937e3.png!) */}
                  <div
                    id="pro-guide-as-budget"
                    className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all lg:col-span-8 ${
                      selectedNode.level === 'adset' && safeGuideIdx === 1
                        ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                        : 'border-[#DDDFE2]'
                    }`}
                  >
                    {selectedNode.level === 'adset' && safeGuideIdx === 1 && (
                      <BlinkBadge
                        label={L(
                          '২. Conversion লোকেশন, Rules ও বাজেট সেট করুন',
                          '2. Conversion लोकेशन, Rules व बजट सेट करें',
                          '2. Set Conversion, Rules & Budget'
                        )}
                        position="top"
                      />
                    )}
                    {activeCampaign.objective.toLowerCase().includes('awareness') ? (
                      <AwarenessAdSetPanel
                        key={`awareness_${activeAdSet.id}`}
                        guideLanguage={guideLanguage}
                        pageName={pageName}
                        currency={business.currency}
                        dailyBudgetLabel={activeAdSet.dailyBudgetLabel}
                        dailyBudgetNumber={
                          Number(
                            String(activeAdSet.dailyBudgetLabel).replace(/[^0-9.]/g, '')
                          ) || Number(business.dailyBudget) || 200
                        }
                        hasValueRules={Boolean(valueRuleSet && valueRuleSet.rules.length > 0)}
                        valueRulesCount={valueRuleSet?.rules.length ?? 0}
                        valueRuleSetName={valueRuleSet?.ruleSetName}
                        onOpenValueRules={() => setValueRulesOpen(true)}
                        onOpenAutoRules={() => setAutoRulesOpen(true)}
                        onOpenEventsManager={() => setEventsManagerOpen(true)}
                        onGoToAdSetup={() =>
                          setSelectedNode({
                            level: 'ad',
                            campaignIdx: selectedNode.campaignIdx,
                            adSetIdx: selectedNode.adSetIdx,
                            adIdx: 0,
                          })
                        }
                      />
                    ) : (
                      <EngagementConversionPanel
                        key={`${activeCampaign.objective}_${activeAdSet.id}`}
                        guideLanguage={guideLanguage}
                        goal={business.goal}
                        objective={activeCampaign.objective}
                        conversionLocationFallback={activeAdSet.conversionLocation}
                        websiteOrPhone={business.websiteOrPhone}
                        pageName={pageName}
                        igHandle={selectedIgHandle}
                        phoneNumber={callPhoneNumber}
                        dailyBudgetLabel={activeAdSet.dailyBudgetLabel}
                        performanceGoalFallback={activeAdSet.performanceGoal}
                        hasValueRules={Boolean(valueRuleSet && valueRuleSet.rules.length > 0)}
                        valueRulesCount={valueRuleSet?.rules.length ?? 0}
                        onOpenValueRules={() => setValueRulesOpen(true)}
                        onOpenAutoRules={() => setAutoRulesOpen(true)}
                        onOpenEventsManager={() => setEventsManagerOpen(true)}
                      />
                    )}
                  </div>

                  <div
                    id="pro-guide-as-demo"
                    className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all lg:col-span-4 ${
                      selectedNode.level === 'adset' && safeGuideIdx === 2
                        ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                        : 'border-[#DDDFE2]'
                    }`}
                  >
                    {selectedNode.level === 'adset' && safeGuideIdx === 2 && (
                      <BlinkBadge
                        label={L('৩. বয়স ও Placements মিলান', '3. उम्र व Placements मिलाएं', '3. Check Age & Placements')}
                        position="top"
                      />
                    )}
                    <div className="text-xs font-bold text-[#0A7A3A]">Demographics & Placements</div>
                    <div className="mt-3 space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#606770]">Age & Gender</span>
                        <span className="font-semibold">
                          {activeAdSet.ageMin}–{activeAdSet.ageMax} · {activeAdSet.gender}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#606770]">Placements</span>
                        <span className="text-right font-semibold">{activeAdSet.placements}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* EXACT 1:1 META "AUDIENCE" CARD (Advantage+ on · Controls · Suggest an audience · Per-Field Blinking Copy!) */}
                <div
                  id="pro-guide-as-audience"
                  className="relative space-y-4 rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs transition-all"
                >
                  {/* Exact Meta Header: Audience + Advantage+ on */}
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E6EB] pb-3">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#1C1E21]">
                        <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                        <span>Audience</span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[#606770]">
                        Set up your audience using controls and suggestions.{' '}
                        <span className="font-medium text-[#0866FF]">About audiences</span>
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAudienceSim}
                        className="mt-1.5 inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#E7F3FF] hover:text-[#0866FF]"
                      >
                        <span>Use a saved audience ▾</span>
                      </button>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#14532D]">
                      <Sparkles className="h-3 w-3 text-[#0A7A3A]" />
                      <span>Advantage+ on</span>
                    </span>
                  </div>

                  {/* Clear Per-Field Copy Tip */}
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#0EA5E9]/35 bg-[#EFF6FF] px-3 py-1.5 text-[10.5px] font-bold text-[#0C4A6E]">
                    <span className="meta-blink-pointer rounded bg-[#F59E0B] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#0F172A]">
                      {L('কপি গাইড', 'कॉपी गाइड', 'Copy Guide')}
                    </span>
                    <span>
                      {L(
                        'পুরো বক্স নয় — প্রতিটি ব্লিংকিং "কপি" বাটনে ক্লিক করে ঠিক সেই টেক্সটটাই আসল Meta-তে পেস্ট করুন! কপি করার পর বাটন আবার কপি করার জন্য প্রস্তুত হয়ে যাবে।',
                        'हर चमकते "Copy" बटन पर क्लिक करके ठीक वही टेक्स्ट Meta में पेस्ट करें!',
                        'Click each blinking Copy button to paste that exact field into real Meta — every Copy button resets cleanly so you can copy again anytime!'
                      )}
                    </span>
                  </div>

                  {/* ====== SECTION 1: CONTROLS (Hard Boundaries) ====== */}
                  <div className="space-y-3">
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">Controls</div>
                      <p className="text-[11px] text-[#606770]">
                        We won&apos;t reach people beyond these settings, even with Advantage+ on.
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                        No advertising settings set
                      </span>
                    </div>

                    {/* Locations (EVERY location has its own Copy + blink!) */}
                    <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] p-3">
                      <CopyChipsList
                        baseId={`pro_${activeAdSet.id}_loc`}
                        label={L(
                          'Locations · Inclusion (প্রতিটি লোকেশন আলাদা কপি)',
                          'Locations · Inclusion (एक-एक कॉपी)',
                          'Locations · Inclusion (Copy one by one)'
                        )}
                        hint={L(
                          '১. প্রতিটি শহরের "কপি" বাটনে ক্লিক করুন → Meta-র Locations বক্সে Ctrl+V পেস্ট করে ড্রপডাউন থেকে সিলেক্ট করুন।',
                          'हर शहर के पास दिए Copy बटन से एक-एक करके असली Meta में पेस्ट करें।',
                          'Paste each location separately into Meta Locations search so every pin matches.'
                        )}
                        items={activeAdSet.locations}
                        allValue={activeAdSet.locations.join(', ')}
                        blinkFirstUncopied={selectedNode.level === 'adset' && safeGuideIdx === 3}
                      />

                      {/* Exact India Securities Warning Banner from User Screenshot */}
                      {business.currency === 'INR' && (
                        <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#F59E0B]/45 border-l-4 border-l-[#F59E0B] bg-white p-2.5 text-[11px] text-[#1C1E21]">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                          <div>
                            <div className="font-medium">
                              To run ads in India, you need to declare if your ads are related to
                              securities and investments.
                            </div>
                            <div className="mt-1 text-[10.5px] text-[#475569]">
                              {L(
                                'সাধারণ ব্যবসার জন্য "Review requirements"-এ ক্লিক করে "No" দিয়ে Save করুন।',
                                'सामान्य बिज़नेस के लिए "No" चुनें।',
                                'For non-investment businesses, click Review requirements → select No.'
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Minimum age + Languages + Exclude custom audiences (EVERY field copyable!) */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <CopyRow
                        id={`pro_${activeAdSet.id}_min_age`}
                        label="Minimum age"
                        value={String(activeAdSet.ageMin)}
                        highlight={selectedNode.level === 'adset' && safeGuideIdx === 3}
                        blinkLabel={L('বয়স কপি', 'उम्र कॉपी', 'Copy age')}
                      />
                      <CopyRow
                        id={`pro_${activeAdSet.id}_languages`}
                        label="Languages"
                        value={plan.adSetStep.languages || 'All languages'}
                      />
                    </div>

                    <div className="border-t border-[#E4E6EB] pt-3">
                      <CopyChipsList
                        baseId={`pro_${activeAdSet.id}_exc`}
                        label={L(
                          'Exclude these custom audiences (যাদের অ্যাড দেখাবেন না)',
                          'Exclude these custom audiences',
                          'Exclude these custom audiences'
                        )}
                        items={[activeAdSet.excludeCustomAudience]}
                        blinkFirstUncopied={selectedNode.level === 'adset' && safeGuideIdx === 3}
                      />
                    </div>
                  </div>

                  {/* ====== SECTION 2: SUGGEST AN AUDIENCE (Exact Screenshot 1 & 2!) ====== */}
                  <div className="space-y-3 border-t border-[#E4E6EB] pt-4">
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">
                        Suggest an audience
                      </div>
                      <p className="text-[11px] text-[#606770]">
                        We&apos;ll reach people beyond these settings when it&apos;s likely to
                        improve performance.
                      </p>
                    </div>

                    {/* Include these custom audiences (Exact Meta Blue Highlight Box!) */}
                    <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-[#1C1E21]">
                          Include these custom audiences
                        </span>
                        <button
                          type="button"
                          onClick={onOpenAudienceSim}
                          className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#1C1E21] hover:bg-[#F1F5F9]"
                        >
                          Create new ▾
                        </button>
                      </div>
                      <p className="mb-2 text-[10.5px] text-[#475569]">
                        <strong>Include</strong> people who are in at least <strong>one</strong> of
                        the following
                      </p>
                      <CopyChipsList
                        baseId={`pro_${activeAdSet.id}_inc`}
                        label={L(
                          'Search existing audiences (কপি করে পেস্ট করুন)',
                          'Search existing audiences (कॉपी करें)',
                          'Search existing audiences (Copy to paste)'
                        )}
                        items={[
                          activeAdSet.includeCustomAudience ||
                            `${business.companyName}_Engagers_30D`,
                        ]}
                      />
                    </div>

                    {/* Age & Gender exact rows with individual Copy buttons */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <CopyRow
                        id={`pro_${activeAdSet.id}_age_range`}
                        label="Age (Suggestion)"
                        value={`${activeAdSet.ageMin} - ${activeAdSet.ageMax}`}
                      />
                      <CopyRow
                        id={`pro_${activeAdSet.id}_gender`}
                        label="Gender"
                        value={activeAdSet.gender}
                      />
                    </div>

                    {/* Detailed targeting interests (EVERY interest has its own Copy + blink!) */}
                    {activeAdSet.interests.length > 0 && (
                      <div className="border-t border-[#E4E6EB] pt-3">
                        <CopyChipsList
                          baseId={`pro_${activeAdSet.id}_int`}
                          label={L(
                            'Detailed targeting (Demographics, interests & behaviours)',
                            'Detailed targeting (एक-एक कॉपी करें)',
                            'Detailed targeting (Copy interests one by one)'
                          )}
                          hint={L(
                            'প্রতিটি Interest আলাদা কপি করে Meta-এর Detailed targeting বক্সে পেস্ট করে সিলেক্ট করুন।',
                            'हर Interest अलग कॉपी करके Meta के Detailed targeting में पेस्ट करें।',
                            'Paste each interest one by one into Meta Detailed Targeting search.'
                          )}
                          items={activeAdSet.interests}
                          allValue={activeAdSet.interests.join(', ')}
                          blinkFirstUncopied={selectedNode.level === 'adset' && safeGuideIdx === 3}
                        />
                      </div>
                    )}

                    {/* Exact India Household Income % Picker & Recommendation matching Meta Screenshot */}
                    {business.currency === 'INR' &&
                      (() => {
                        const hay =
                          `${business.companyName} ${business.productOrService} ${business.targetAudience}`.toLowerCase();
                        const isMassOrJob =
                          /(job|jobs|hiring|vacancy|recruit|driver|delivery|helper|wholesale|b2b bulk|low price|budget)/i.test(
                            hay
                          );
                        const isHighTicket =
                          !isMassOrJob &&
                          /(marble|granite|tile|sanitary|interior|architect|furniture|modular|kitchen|jewel|gold|diamond|clinic|hospital|dental|skin|hair|gym|fitness|real estate|property|flat|apartment|villa|car|auto|solar|wedding|bridal|resort|hotel|premium|luxury|academy|course|coaching|institute)/i.test(
                            hay
                          );

                        const recommendedIds = isMassOrJob
                          ? ['top_21_30', 'top_31_40', 'top_41_50']
                          : isHighTicket
                            ? ['top_10', 'top_11_20']
                            : ['top_10', 'top_11_20', 'top_21_30'];

                        const hhiTiers = [
                          {
                            id: 'top_10',
                            label: 'Household income (India): Top 10%',
                            short: 'Top 10%',
                            size: '229,652,254 - 270,071,051',
                            note: L(
                              'সবচেয়ে বেশি আয়ের ও প্রিমিয়াম ক্রেতা',
                              'सबसे उच्च आय वाले प्रीमियम ग्राहक',
                              'Highest purchasing power & premium buyers'
                            ),
                          },
                          {
                            id: 'top_11_20',
                            label: 'Household income (India): Top 11% - 20%',
                            short: 'Top 11% - 20%',
                            size: '118,084,783 - 138,867,705',
                            note: L(
                              'শক্তিশালী মধ্যবিত্ত ও সিরিয়াস ক্রেতা',
                              'मजबूत मिडिल-क्लास और गंभीर ग्राहक',
                              'Strong upper-middle income & serious buyers'
                            ),
                          },
                          {
                            id: 'top_21_30',
                            label: 'Household income (India): Top 21% - 30%',
                            short: 'Top 21% - 30%',
                            size: '112,041,081 - 131,760,312',
                            note: L(
                              'মাঝারি বাজেট ও ভালো ভলিউম',
                              'मध्यम बजट और अच्छा वॉल्यूम',
                              'Mid-range buyers with steady volume'
                            ),
                          },
                          {
                            id: 'top_31_40',
                            label: 'Household income (India): Top 31% - 40%',
                            short: 'Top 31% - 40%',
                            size: '87,925,753 - 103,400,686',
                            note: L(
                              'সাধারণ ও ডেইলি-ইউজ প্রোডাক্টের জন্য',
                              'सामान्य व रोज़मर्रा के ऑफ़र के लिए',
                              'Good for everyday/affordable offers'
                            ),
                          },
                          {
                            id: 'top_41_50',
                            label: 'Household income (India): Top 41% - 50%',
                            short: 'Top 41% - 50%',
                            size: 'Demographics tier',
                            note: L(
                              'বেশি রিচ / মাস-মার্কেট ক্যাম্পেইনের জন্য',
                              'अधिक रीच / मास मार्केट के लिए',
                              'Broad mass-market reach tier'
                            ),
                          },
                          {
                            id: 'lower_50',
                            label: 'Household income (India): Lower than 50%',
                            short: 'Lower than 50%',
                            size: '583,093,997 - 685,718,541',
                            note: L(
                              'কম আয়ের গ্রুপ — প্রিমিয়াম অ্যাডে এড়িয়ে চলুন',
                              'कम आय वर्ग — प्रीमियम ऐड में इससे बचें',
                              'Avoid for high-ticket/premium offers'
                            ),
                            avoid: !isMassOrJob,
                          },
                        ];

                        const recLabels = hhiTiers
                          .filter((t) => recommendedIds.includes(t.id))
                          .map((t) => t.label);
                        const recAllId = `pro_${activeAdSet.id}_hhi_rec_all`;
                        const kwId = `pro_${activeAdSet.id}_hhi_kw`;

                        return (
                          <div className="space-y-2.5 rounded-lg border border-[#0866FF]/35 bg-[#F8FAFC] p-3 text-[11px] text-[#334155]">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0866FF]" />
                                <div>
                                  <div className="font-bold text-[#1C1E21]">
                                    Reach people by household income in India
                                  </div>
                                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#475569]">
                                    {L(
                                      `আপনার ব্যবসার জন্য প্রস্তাবিত: ${
                                        isMassOrJob
                                          ? 'Top 21% - 30%, Top 31% - 40% বা Top 41% - 50%'
                                          : isHighTicket
                                            ? 'Top 10% ও Top 11% - 20% (এতে কেনার ক্ষমতা বেশি এমন ক্রেতা পাবেন; Lower than 50% এড়িয়ে চলুন)'
                                            : 'Top 10%, Top 11% - 20% ও Top 21% - 30%'
                                      }। Meta-র Detailed targeting সার্চে "household income" লিখে নিচের প্রস্তাবিত % বেছে নিন।`,
                                      `आपके बिजनेस के लिए सुझाया गया: ${
                                        isMassOrJob
                                          ? 'Top 21% - 30% से Top 41% - 50%'
                                          : isHighTicket
                                            ? 'Top 10% और Top 11% - 20% (Lower than 50% से बचें)'
                                            : 'Top 10%, Top 11% - 20% और Top 21% - 30%'
                                      }।`,
                                      `Recommended for your business: ${
                                        isMassOrJob
                                          ? 'Top 21% - 30% through Top 41% - 50%'
                                          : isHighTicket
                                            ? 'Top 10% & Top 11% - 20% (skip Lower than 50%)'
                                            : 'Top 10%, Top 11% - 20% & Top 21% - 30%'
                                      }.`
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void copyText(kwId, 'household income')}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-bold transition-colors ${
                                    flashCopiedIds[kwId]
                                      ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                      : 'border-[#CBD5E1] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                  }`}
                                >
                                  {flashCopiedIds[kwId] ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>
                                    {flashCopiedIds[kwId]
                                      ? L('কপি হয়েছে', 'कॉपी हुआ', 'Copied')
                                      : L('"household income" কপি', 'कीवर्ड कॉपी', 'Copy keyword')}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void copyText(recAllId, recLabels.join(', '))}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-bold transition-colors ${
                                    flashCopiedIds[recAllId]
                                      ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                      : 'border-[#0866FF] bg-[#0866FF] text-white hover:bg-[#0055D4]'
                                  }`}
                                >
                                  {flashCopiedIds[recAllId] ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>
                                    {flashCopiedIds[recAllId]
                                      ? L('কপি হয়েছে', 'कॉपी हुआ', 'Copied')
                                      : L('প্রস্তাবিত সব কপি', 'सुझाए गए कॉपी', 'Copy recommended')}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {/* Exact 6 Meta Household income (India) options */}
                            <div className="divide-y divide-[#E4E6EB] overflow-hidden rounded-md border border-[#CCD0D5] bg-white">
                              {hhiTiers.map((tier) => {
                                const isRec = recommendedIds.includes(tier.id);
                                const rowCopyId = `pro_${activeAdSet.id}_hhi_${tier.id}`;
                                const isFlashing = Boolean(flashCopiedIds[rowCopyId]);
                                const isCopiedBefore = copiedFieldIds.includes(rowCopyId);
                                return (
                                  <div
                                    key={tier.id}
                                    className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 transition-colors ${
                                      isRec
                                        ? 'meta-blink-target bg-[#F0FDF4]'
                                        : tier.avoid
                                          ? 'bg-[#FFF5F5]/70'
                                          : 'bg-white hover:bg-[#F5F6F7]'
                                    }`}
                                  >
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[11.5px] font-bold text-[#1C1E21]">
                                          {tier.label}
                                        </span>
                                        {isRec && (
                                          <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[9.5px] font-extrabold text-[#047857]">
                                            {L('বেছে নিন ✓', 'यह चुनें ✓', 'Recommended ✓')}
                                          </span>
                                        )}
                                        {tier.avoid && (
                                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[9.5px] font-bold text-red-700">
                                            {L('এড়িয়ে চলুন', 'बचें', 'Skip')}
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-[#606770]">
                                        <span>Size: {tier.size}</span>
                                        <span>· Demographics</span>
                                        <span className="text-[#334155]">— {tier.note}</span>
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => void copyText(rowCopyId, tier.label)}
                                      className={`inline-flex shrink-0 items-center gap-1 rounded border px-2.5 py-1 text-[10.5px] font-bold transition-colors ${
                                        isFlashing
                                          ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                          : isCopiedBefore
                                            ? 'border-[#0A7A3A]/50 bg-[#E6F4EA] text-[#0A7A3A] hover:bg-[#0866FF] hover:text-white'
                                            : isRec
                                              ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white hover:bg-[#0866FF]'
                                              : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                      }`}
                                    >
                                      {isFlashing ? (
                                        <Check className="h-3 w-3" />
                                      ) : (
                                        <Copy className="h-3 w-3" />
                                      )}
                                      <span>
                                        {isFlashing
                                          ? L('হয়েছে!', 'कॉपी हुआ!', 'Copied!')
                                          : L('কপি', 'कॉपी', 'Copy')}
                                      </span>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                    {/* Bottom Meta Footer Row: Further limit | Save audience */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EB] pt-3">
                      <span className="text-[11px] font-medium text-[#475569]">
                        ⚙ Further limit the reach of your ads
                      </span>
                      <button
                        type="button"
                        onClick={onOpenAudienceSim}
                        className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#1C1E21] hover:bg-[#F5F6F7]"
                      >
                        Save audience
                      </button>
                    </div>
                  </div>
                </div>

                {/* Exact Awareness Screenshot 4 Cards: Policy & regulatory requirements (India) + Placements */}
                {activeCampaign.objective.toLowerCase().includes('awareness') && (
                  <div className="space-y-3">
                    {business.currency === 'INR' && (
                      <div className="rounded-xl border border-[#DDDFE2] bg-white p-4 text-[#1C1E21] shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[13.5px] font-bold">
                          <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                          <span>Policy and regulatory requirements (India)</span>
                        </div>
                        <p className="mt-1 text-[11.5px] text-[#606770]">
                          Provide required information about your ads, yourself or your organisation.
                        </p>
                        <label className="mt-2.5 flex items-start gap-2 text-[12px] text-[#1C1E21]">
                          <input type="checkbox" className="mt-0.5 accent-[#0866FF]" />
                          <div>
                            <div>
                              This ad set includes ads related to securities and investments
                            </div>
                            <span className="text-[11px] font-medium text-[#0866FF]">
                              About verification requirements
                            </span>
                          </div>
                        </label>
                      </div>
                    )}

                    <div className="rounded-xl border border-[#DDDFE2] bg-white p-4 text-[#1C1E21] shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[13.5px] font-bold">
                          <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                          <span>Placements</span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10.5px] font-bold text-[#14532D]">
                          <Sparkles className="h-3 w-3 text-[#0A7A3A]" />
                          <span>Advantage+ on</span>
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] text-[#606770]">
                        We&apos;ll automatically show ads in the places where people are likely to respond.{' '}
                        <span className="text-[#0866FF]">About placements</span>
                      </p>
                      <div className="mt-3 space-y-2 border-t border-[#EBEDF0] pt-3 text-[12px]">
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                          <span className="font-semibold text-[#1C1E21]">Placement value rules</span>
                          <span className="text-[#606770] sm:col-span-2">None set</span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                          <span className="font-semibold text-[#1C1E21]">Account controls</span>
                          <span className="text-[#606770] sm:col-span-2">None set</span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                          <span className="font-semibold text-[#1C1E21]">Platforms</span>
                          <span className="text-[#1C1E21] sm:col-span-2">
                            Facebook, Instagram, Audience Network, WhatsApp, Threads
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 sm:grid-cols-3">
                          <span className="font-semibold text-[#1C1E21]">Placements</span>
                          <span className="inline-flex items-center gap-1 text-[#1C1E21] sm:col-span-2">
                            Advantage+ placements <Sparkles className="h-3 w-3 text-[#606770]" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* AD LEVEL (1:1 Real Meta Ads Manager Replica matching ALL 11 user screenshots!) */
              (() => {
                const adCreativeState = creativeByAdId[activeAd.id];
                const selectedMedia = adCreativeState?.selectedMedia ?? [];
                const effectivePrimaryText =
                  adCreativeState?.primaryTexts?.[0] || activeAd.primaryText;
                const effectiveHeadline =
                  adCreativeState?.headlines?.[0] || activeAd.headline;
                const effectiveCta =
                  adCreativeState?.callToAction || activeAd.callToAction;
                const cleanedPhone = callPhoneNumber.replace(/[^0-9]/g, '');
                const hasPhoneError =
                  showCallSettings && cleanedPhone.length < 7;
                const hasMediaError =
                  adSetupMode === 'create' &&
                  selectedMedia.length === 0 &&
                  !customCreativeImage;
                const suggestedPosts = [
                  {
                    id: 'post_1',
                    label: `${pageName} — Pinned Offer Reel`,
                    caption: activeAd.primaryText.slice(0, 90),
                    date: '2 days ago',
                    likes: '1.4K likes · 86 comments',
                  },
                  {
                    id: 'post_2',
                    label: `${pageName} — Client Proof Post`,
                    caption: `${activeAd.headline} — Direct inquiry details inside!`,
                    date: '5 days ago',
                    likes: '940 likes · 51 comments',
                  },
                  {
                    id: 'post_3',
                    label: `${pageName} — Quick FAQ Video`,
                    caption: activeAd.description,
                    date: '1 week ago',
                    likes: '620 likes · 34 comments',
                  },
                ];
                const previewSlides =
                  selectedMedia.length > 0
                    ? selectedMedia.map((m) => ({
                        id: m.id,
                        label: m.title,
                        isVideo: m.type === 'video',
                        gradient: m.gradient,
                        imageUrl: m.imageUrl,
                        overlay: m.overlayCaption,
                      }))
                    : [
                        {
                          id: 'default_1',
                          label: activeAd.headline,
                          isVideo: activeAd.formatBadge.toLowerCase().includes('video') || activeAd.formatBadge.toLowerCase().includes('reel'),
                          gradient: 'from-[#124899] via-[#185AC0] to-[#0F172A]',
                          imageUrl: customCreativeImage,
                          overlay: activeAd.headline,
                        },
                        {
                          id: 'default_2',
                          label: 'Placement Variant',
                          isVideo: true,
                          gradient: 'from-[#1E293B] via-[#124899] to-[#0F172A]',
                          imageUrl: customCreativeImage,
                          overlay: activeAd.description,
                        },
                      ];

                const openCreativeSetup = (mode: 'image' | 'video') => {
                  setSetupCreativeMenuOpen(false);
                  setCreativeModalMode(mode);
                  setCreativeModalOpen(true);
                };

                return (
                  <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* LEFT COLUMN: Complete Real Meta Ad Configuration */}
                    <div className="space-y-3 lg:col-span-6">
                      {/* Strategy-only step: Show HOW to duplicate on real Meta page ONLY for Ad 02+ */}
                      {selectedNode.adIdx > 0 && activeAdSet.ads.length > 1 && (
                        <div className="rounded-xl border border-[#0EA5E9]/45 bg-gradient-to-br from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] p-4 shadow-2xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                              {L('কৌশল অনুযায়ী ডুপ্লিকেট ধাপ', 'स्ट्रैटेजी के अनुसार डुप्लिकेट स्टेप', 'Strategy Step · Duplicate on Real Meta')}
                            </span>
                            <span className="text-[11px] font-semibold text-[#0E7490]">
                              Ad 0{selectedNode.adIdx} → Ad 0{selectedNode.adIdx + 1}
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-semibold text-[#1C1E21]">
                            {L(
                              `আসল Meta Ads Manager-এ "${activeAdSet.ads[0]?.adName}" ডুপ্লিকেট করে Ad 0${selectedNode.adIdx + 1} বানান:`,
                              `असली Meta Ads Manager में "${activeAdSet.ads[0]?.adName}" को डुप्लिकेट करके Ad 0${selectedNode.adIdx + 1} बनाएं:`,
                              `On real adsmanager.facebook.com, duplicate "${activeAdSet.ads[0]?.adName}" to build Ad 0${selectedNode.adIdx + 1}:`
                            )}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#BAE6FD] bg-white px-3 py-2 text-[11px] font-medium text-[#1C1E21]">
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-semibold">Hover Ad 01</span>
                            <span className="text-[#0E7490]">→</span>
                            <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 font-semibold text-[#0369A1]">Click ⋯</span>
                            <span className="text-[#0E7490]">→</span>
                            <span className="rounded bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] px-2 py-0.5 font-bold text-white">Quick duplicate</span>
                            <span className="text-[#0E7490]">→</span>
                            <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 font-semibold text-[#047857]">Swap Hook & Image</span>
                          </div>
                          <div className="mt-3 md:hidden">{renderMetaActionMenuPopup(true)}</div>
                          <button
                            type="button"
                            onClick={() => setShowActionMenu((v) => !v)}
                            className="mt-2.5 hidden items-center gap-1.5 rounded-full border border-[#0EA5E9]/45 bg-white px-3 py-1 text-[11px] font-bold text-[#0E7490] hover:bg-[#ECFEFF] md:inline-flex"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                            <span>{isActionMenuVisible ? L('Action menu লুকান', 'Action menu छुपाएं', 'Hide Action menu') : L('বাম পাশে Action menu দেখান', 'बाईं ओर Action menu दिखाएं', 'Show Action menu on left tree')}</span>
                          </button>
                        </div>
                      )}

                      {/* Ad Name */}
                      <div
                        id="pro-guide-ad-name"
                        className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                          selectedNode.level === 'ad' && safeGuideIdx === 0
                            ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                            : 'border-[#DDDFE2]'
                        }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A7A3A]">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>
                              Ad 0{selectedNode.adIdx + 1} of 3 — {activeAd.conceptRole}
                            </span>
                          </span>
                          <span
                            className="rounded px-2 py-0.5 text-[10.5px] font-bold text-white"
                            style={{ backgroundColor: activeAd.colorTone }}
                          >
                            {activeAd.formatBadge} ({activeAd.aspectRatio})
                          </span>
                        </div>
                        <CopyRow
                          id={`pro_${activeAd.id}_name`}
                          label="Ad name"
                          value={activeAd.adName}
                          highlight={selectedNode.level === 'ad' && safeGuideIdx === 0}
                          blinkLabel={L('১. এখানে কপি করুন', '1. यहाँ कॉपी करें', '1. Copy here')}
                        />
                      </div>

                      {/* 1. IDENTITY CARD (Exact match to Screenshots 1 & 2!) */}
                      <div className="rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                        <div className="space-y-3">
                          <div>
                            <div className="mb-1 flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                              <span>Facebook Page</span>
                              <span className="text-[#65676B]">· Required</span>
                              <Info className="h-3.5 w-3.5 text-[#65676B]" />
                            </div>
                            <div className="relative flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-[10px] font-bold text-white">
                                {accountInitial}
                              </span>
                              <select
                                value={selectedFbPage}
                                onChange={(e) => {
                                  setSelectedFbPage(e.target.value);
                                  triggerVerifyEdits();
                                }}
                                className="min-w-0 flex-1 appearance-none bg-transparent pr-6 text-[12.5px] font-medium text-[#1C1E21] focus:outline-none"
                              >
                                <option value={pageName}>{pageName}</option>
                                <option value={`${company} Official`}>{company} Official</option>
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-[#65676B]" />
                            </div>
                          </div>

                          <div>
                            <div className="mb-1 flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                              <span>Instagram profile</span>
                              <Info className="h-3.5 w-3.5 text-[#65676B]" />
                            </div>
                            <div className="relative flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-[9px] font-bold text-white">
                                IG
                              </span>
                              <select
                                value={selectedIgHandle}
                                onChange={(e) => {
                                  setSelectedIgHandle(e.target.value);
                                  triggerVerifyEdits();
                                }}
                                className="min-w-0 flex-1 appearance-none bg-transparent pr-6 text-[12.5px] font-medium text-[#1C1E21] focus:outline-none"
                              >
                                <option value={selectedIgHandle}>{selectedIgHandle}</option>
                                <option value="use_facebook_page">Use selected Facebook Page</option>
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-[#65676B]" />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 2. AD SETUP CARD (Exact match to Screenshots 1 & 2: Create ad vs Use existing post!) */}
                      <div
                        id="pro-guide-ad-setup"
                        className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                          selectedNode.level === 'ad' && safeGuideIdx === 1
                            ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                            : 'border-[#DDDFE2]'
                        }`}
                      >
                        {selectedNode.level === 'ad' && safeGuideIdx === 1 && (
                          <BlinkBadge
                            label={L('২. Create ad মিলান', '2. Create ad जांचें', '2. Check Create ad')}
                            position="top"
                          />
                        )}
                        <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1C1E21]">
                          <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                          <span>Ad setup</span>
                        </div>

                        <div className="relative mt-2.5">
                          <select
                            value={adSetupMode}
                            onChange={(e) => {
                              setAdSetupMode(e.target.value as 'create' | 'existing');
                              triggerVerifyEdits();
                            }}
                            className="w-full appearance-none rounded-md border border-[#CBD5E1] bg-white py-2 pr-9 pl-3 text-[12.5px] font-medium text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                          >
                            <option value="create">Create ad</option>
                            <option value="existing">Use existing post</option>
                          </select>
                          <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-[#4B5563]" />
                        </div>

                        {adSetupMode === 'create' ? (
                          <div className="mt-3 space-y-3.5">
                            {/* Purple Star Offering Banner (Screenshot 1!) */}
                            {showOfferingBanner && (
                              <div className="rounded-lg border border-[#D8B4FE] bg-[#FAF5FF] p-3.5">
                                <div className="flex items-start gap-2">
                                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-[#7C3AED]" />
                                  <div>
                                    <div className="text-[12.5px] font-bold text-[#1C1E21]">
                                      Show your offerings in more engaging ads
                                    </div>
                                    <p className="mt-1 text-[11.5px] leading-relaxed text-[#4B5563]">
                                      Unlock more ad formats and creative tools to show each person the products, services, or content most relevant to them.
                                    </p>
                                    <div className="mt-2.5 flex items-center gap-3">
                                      <button
                                        type="button"
                                        onClick={() => openCreativeSetup(creativeModalMode)}
                                        className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                                      >
                                        Get started
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setShowOfferingBanner(false)}
                                        className="text-[11.5px] font-semibold text-[#1877F2] hover:underline"
                                      >
                                        Remind me later
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Creative source radio (Screenshot 1!) */}
                            <div>
                              <div className="mb-1.5 text-[12px] font-bold text-[#1C1E21]">
                                Creative source
                              </div>
                              <div className="space-y-2 text-[12.5px]">
                                <label className="flex cursor-pointer items-center gap-2">
                                  <input
                                    type="radio"
                                    checked={creativeSource === 'manual'}
                                    onChange={() => {
                                      setCreativeSource('manual');
                                      triggerVerifyEdits();
                                    }}
                                    className="h-4 w-4 text-[#1877F2]"
                                  />
                                  <span className="font-medium text-[#1C1E21]">Manual upload</span>
                                </label>
                                <label className="flex cursor-pointer items-start gap-2">
                                  <input
                                    type="radio"
                                    checked={creativeSource === 'product'}
                                    onChange={() => {
                                      setCreativeSource('product');
                                      triggerVerifyEdits();
                                    }}
                                    className="mt-0.5 h-4 w-4 text-[#1877F2]"
                                  />
                                  <span>
                                    <span className="block font-medium text-[#1C1E21]">
                                      Product media
                                    </span>
                                    <span className="text-[11px] text-[#65676B]">
                                      Show relevant images and videos from your catalog.
                                    </span>
                                  </span>
                                </label>
                              </div>
                            </div>

                            {/* Format radio (Screenshots 1 & 3!) */}
                            <div>
                              <div className="mb-0.5 flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                                <span>Format</span>
                                <Info className="h-3.5 w-3.5 text-[#65676B]" />
                              </div>
                              <p className="mb-2 text-[11px] text-[#65676B]">
                                Choose an ad creative layout.
                              </p>
                              <div className="space-y-2 text-[12.5px]">
                                <label className="flex cursor-pointer items-center gap-2">
                                  <input
                                    type="radio"
                                    checked={adFormat === 'single'}
                                    onChange={() => {
                                      setAdFormat('single');
                                      triggerVerifyEdits();
                                    }}
                                    className="h-4 w-4 text-[#1877F2]"
                                  />
                                  <span>Single image or video</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2">
                                  <input
                                    type="radio"
                                    checked={adFormat === 'carousel'}
                                    onChange={() => {
                                      setAdFormat('carousel');
                                      triggerVerifyEdits();
                                    }}
                                    className="h-4 w-4 text-[#1877F2]"
                                  />
                                  <span>Carousel</span>
                                </label>
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {/* Multi-advertiser ads checkbox (Screenshots 2, 3, 4!) */}
                        <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 border-t border-[#F0F2F5] pt-3">
                          <input
                            type="checkbox"
                            checked={multiAdvertiserAds}
                            onChange={(e) => {
                              setMultiAdvertiserAds(e.target.checked);
                              triggerVerifyEdits();
                            }}
                            className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#1877F2]"
                          />
                          <div className="text-[11.5px] leading-relaxed">
                            <div className="font-bold text-[#1C1E21]">Multi-advertiser ads</div>
                            <div className="text-[#4B5563]">
                              Your ad can appear with others in the same ad unit to help promote discoverability. Your ad creative may be resized or cropped.{' '}
                              <span className="text-[#1877F2]">About multi-advertiser ads</span>
                            </div>
                          </div>
                        </label>
                      </div>

                      {/* 3. DESTINATION CARD with Call settings & live #2061044 Validation (Screenshots 3 & 4!) */}
                      <div className="rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1C1E21]">
                            {hasPhoneError ? (
                              <Ban className="h-4 w-4 text-[#DC2626]" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                            )}
                            <span>Destination</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCallSettings((v) => !v);
                              triggerVerifyEdits();
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1877F2] hover:bg-[#E7F3FF]"
                          >
                            <Phone className="h-3 w-3" />
                            <span>{showCallSettings ? 'Hide Call settings' : 'Add Call settings'}</span>
                          </button>
                        </div>

                        <p className="mt-1 text-[11.5px] text-[#4B5563]">
                          Tell us where to send people immediately after they tap or click your ad.{' '}
                          <span className="text-[#1877F2]">Learn more</span>
                        </p>

                        {showCallSettings && (
                          <div className="mt-3 space-y-3 border-t border-[#F0F2F5] pt-3">
                            <div>
                              <div className="text-[12px] font-bold text-[#1C1E21]">
                                Call settings
                              </div>
                              <p className="text-[11px] text-[#65676B]">
                                When people click on a call ad, they can call now or request a callback.
                              </p>
                            </div>

                            <div>
                              <div className="mb-1 flex items-center gap-1 text-[11.5px] font-bold text-[#1C1E21]">
                                <span>Call now</span>
                                <span className="text-[#65676B]">· Required</span>
                                <Info className="h-3 w-3 text-[#65676B]" />
                              </div>
                              <div className="flex items-center gap-2">
                                <select
                                  value={callCountryCode}
                                  onChange={(e) => setCallCountryCode(e.target.value)}
                                  className="w-28 rounded-md border border-[#CBD5E1] bg-white px-2 py-1.5 text-[12px] text-[#1C1E21]"
                                >
                                  <option value="+91">IN +91</option>
                                  <option value="+880">BD +880</option>
                                  <option value="+1">US +1</option>
                                  <option value="+44">UK +44</option>
                                  <option value="+971">AE +971</option>
                                </select>
                                <div className="relative flex-1">
                                  <input
                                    id="meta-call-phone-input"
                                    type="tel"
                                    value={callPhoneNumber}
                                    onChange={(e) => {
                                      setCallPhoneNumber(e.target.value);
                                      triggerVerifyEdits();
                                    }}
                                    placeholder="Enter a phone number"
                                    className={`w-full rounded-md border px-3 py-1.5 pr-8 text-[12.5px] text-[#1C1E21] focus:outline-none ${
                                      hasPhoneError
                                        ? 'border-[#DC2626] ring-1 ring-[#DC2626]/30'
                                        : 'border-[#CBD5E1] focus:border-[#1877F2]'
                                    }`}
                                  />
                                  {hasPhoneError && (
                                    <Ban className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#DC2626]" />
                                  )}
                                </div>
                              </div>
                              {hasPhoneError && (
                                <p className="mt-1 text-[11px] font-medium text-[#DC2626]">
                                  Provide a valid phone number.
                                </p>
                              )}
                            </div>

                            <div className="space-y-2 border-t border-[#F0F2F5] pt-2.5">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                                  <span>Enable callback requests</span>
                                  <Info className="h-3.5 w-3.5 text-[#65676B]" />
                                </span>
                                <div className="flex items-center gap-2 text-[11.5px] text-[#4B5563]">
                                  <span>{enableCallbackRequests ? 'On' : 'Off'}</span>
                                  <button
                                    type="button"
                                    onClick={() => setEnableCallbackRequests((v) => !v)}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                                      enableCallbackRequests ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                                        enableCallbackRequests ? 'translate-x-4.5' : 'translate-x-1'
                                      }`}
                                    />
                                  </button>
                                </div>
                              </div>

                              <div
                                className={`space-y-1.5 pl-1 text-[12px] ${
                                  enableCallbackRequests ? 'text-[#1C1E21]' : 'text-[#8D949E]'
                                }`}
                              >
                                <label className="flex cursor-pointer items-center gap-2">
                                  <input
                                    type="radio"
                                    disabled={!enableCallbackRequests}
                                    checked={callbackDest === 'spreadsheet'}
                                    onChange={() => setCallbackDest('spreadsheet')}
                                  />
                                  <span>Receive callback requests in a spreadsheet</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2">
                                  <input
                                    type="radio"
                                    disabled={!enableCallbackRequests}
                                    checked={callbackDest === 'messenger'}
                                    onChange={() => setCallbackDest('messenger')}
                                  />
                                  <span>Receive callback requests on Messenger</span>
                                </label>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 4. AD CREATIVE CARD (Screenshots 2 & 4: Select post OR Set up creative ▾ Dropdown!) */}
                      <div
                        id="pro-guide-ad-creative"
                        className={`relative rounded-xl border bg-white p-4 shadow-2xs transition-all ${
                          selectedNode.level === 'ad' && safeGuideIdx === 2
                            ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#38BDF8]/35'
                            : 'border-[#DDDFE2]'
                        }`}
                      >
                        {selectedNode.level === 'ad' && safeGuideIdx === 2 && (
                          <BlinkBadge
                            label={L('৩. এখানে Set up creative ক্লিক করুন', '3. Set up creative पर क्लिक करें', '3. Click Set up creative')}
                            position="top"
                          />
                        )}
                        <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1C1E21]">
                          {hasMediaError ? (
                            <Ban className="h-4 w-4 text-[#DC2626]" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                          )}
                          <span>Ad creative</span>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[#4B5563]">
                          Select and optimize your ad text, media and enhancements.
                        </p>

                        {adSetupMode === 'existing' ? (
                          <div className="mt-3 space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setShowPostPicker((v) => !v)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1877F2] px-3 py-2 text-[12px] font-bold text-white hover:bg-[#166FE5]"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                <span>Select post</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdSetupMode('create');
                                  openCreativeSetup('video');
                                }}
                                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-[12px] font-bold text-[#1C1E21] hover:bg-[#F2F4F7]"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Create post</span>
                              </button>
                            </div>

                            <div>
                              <div className="mb-1.5 text-[11.5px] font-bold text-[#1C1E21]">
                                Suggested posts
                              </div>
                              <div className="space-y-1.5">
                                {suggestedPosts
                                  .slice(0, showPostPicker ? 3 : 2)
                                  .map((post) => {
                                    const picked = selectedPostId === post.id;
                                    return (
                                      <button
                                        key={post.id}
                                        type="button"
                                        onClick={() => {
                                          setSelectedPostId(post.id);
                                          triggerVerifyEdits();
                                        }}
                                        className={`flex w-full items-center justify-between gap-2 rounded-lg border p-2.5 text-left text-xs transition-colors ${
                                          picked
                                            ? 'border-[#1877F2] bg-[#E7F3FF]'
                                            : 'border-[#E4E6EB] bg-white hover:bg-[#F7F8FA]'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="truncate font-bold text-[#1C1E21]">
                                            {post.label}
                                          </div>
                                          <div className="truncate text-[10.5px] text-[#65676B]">
                                            {post.date} · {post.likes}
                                          </div>
                                        </div>
                                        {picked && (
                                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1877F2]" />
                                        )}
                                      </button>
                                    );
                                  })}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 space-y-3">
                            <div>
                              <div className="mb-1.5 flex items-center gap-1 text-[12px] font-bold text-[#1C1E21]">
                                <span>Media</span>
                                <span className="text-[#65676B]">· Required</span>
                              </div>

                              {/* Set up creative ▾ Dropdown (Exact match to Screenshot 4!) */}
                              <div className="relative inline-block">
                                <button
                                  type="button"
                                  onClick={() => setSetupCreativeMenuOpen((v) => !v)}
                                  className="canva-wave-btn meta-blink-target relative inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-[12px] font-bold text-white"
                                >
                                  <span>
                                    {selectedMedia.length > 0
                                      ? `Edit media (${selectedMedia.length})`
                                      : 'Set up creative'}
                                  </span>
                                  <ChevronDown className="h-3.5 w-3.5" />
                                  {!setupCreativeMenuOpen && hasMediaError && (
                                    <BlinkBadge
                                      label={L('এখানে ক্লিক করুন', 'यहाँ क्लिक करें', 'Click here')}
                                      position="right"
                                    />
                                  )}
                                </button>

                                {setupCreativeMenuOpen && (
                                  <div className="absolute top-full left-0 z-30 mt-1 w-44 rounded-lg border border-[#DDDFE2] bg-white py-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.2)]">
                                    <button
                                      type="button"
                                      onClick={() => openCreativeSetup('image')}
                                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] font-medium text-[#1C1E21] hover:bg-[#F2F4F7]"
                                    >
                                      <ImageIcon className="h-4 w-4 text-[#4B5563]" />
                                      <span>Image ad</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openCreativeSetup('video')}
                                      className="canva-wave-btn meta-blink-target relative mx-1 my-0.5 flex w-[calc(100%-8px)] items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[12.5px] font-bold text-white"
                                    >
                                      <Film className="h-4 w-4 text-white" />
                                      <span>Video ad</span>
                                      <BlinkBadge
                                        label={L('এটি ক্লিক করুন', 'इसे दबाएं', 'Start guide')}
                                        position="right"
                                      />
                                    </button>
                                  </div>
                                )}
                              </div>

                              {hasMediaError ? (
                                <div className="mt-2.5 flex items-center gap-2 rounded-md border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[11.5px] font-medium text-[#B91C1C]">
                                  <Ban className="h-3.5 w-3.5 shrink-0" />
                                  <span>Select or upload an image or video for your ad.</span>
                                </div>
                              ) : selectedMedia.length > 0 ? (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] p-2.5 text-[11.5px] text-[#166534]">
                                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                                  <span className="font-semibold">
                                    {selectedMedia.length} media selected
                                    {adCreativeState?.selectedAiImageIds?.length
                                      ? ` + ${adCreativeState.selectedAiImageIds.length} AI companion`
                                      : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openCreativeSetup(creativeModalMode)}
                                    className="ml-auto font-bold text-[#1877F2] hover:underline"
                                  >
                                    Edit
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Copyable Strategy Fields (Synced with Creative Setup Modal!) */}
                      <div className="space-y-3 rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                        <div className="text-xs font-bold text-[#0A7A3A]">Strategy Copy & Text</div>
                        <CopyRow
                          id={`pro_${activeAd.id}_primary`}
                          label="Primary text"
                          value={effectivePrimaryText}
                          multiline
                        />
                        <CopyRow
                          id={`pro_${activeAd.id}_headline`}
                          label="Headline"
                          value={effectiveHeadline}
                        />
                        <CopyRow
                          id={`pro_${activeAd.id}_desc`}
                          label="Description"
                          value={activeAd.description}
                        />
                        <div className="flex items-center justify-between rounded-md border border-[#E4E6EB] bg-[#F7F8FA] px-3 py-2 text-xs">
                          <span className="text-[#606770]">Call to action button</span>
                          <span className="font-bold text-[#1877F2]">{effectiveCta}</span>
                        </div>
                      </div>

                      {/* Creative testing card (Screenshot 4!) */}
                      <div className="rounded-xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                        <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                          <span>Creative testing</span>
                          <Info className="h-3.5 w-3.5 text-[#65676B]" />
                        </div>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-[#4B5563]">
                          Compare up to 7 different versions of your creative in a test that helps ensure delivery to new test ads.{' '}
                          <span className="text-[#1877F2]">About creative testing</span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#1877F2]/30 bg-[#F0F7FF] p-3.5 text-xs">
                        <div className="font-bold text-[#1877F2]">Creative / Visual Hook Direction</div>
                        <p className="mt-1 leading-relaxed text-[#1C1E21]">{activeAd.visualHook}</p>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: Score + Recommendations + Account Controls + Red Errors + Ad Preview (Screenshots 1–4!) */}
                    <div className="space-y-3 lg:col-span-6">
                      {/* Campaign score 100 (Screenshot 4!) */}
                      <div className="flex items-center gap-3 rounded-xl border border-[#DDDFE2] bg-white px-4 py-3 shadow-2xs">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-4 border-[#0A7A3A] text-sm font-extrabold text-[#1C1E21]">
                          100
                        </div>
                        <div>
                          <div className="text-[12.5px] font-bold text-[#1C1E21]">Campaign score</div>
                          <div className="text-[11px] text-[#65676B]">
                            You&apos;re using our recommended setup.
                          </div>
                        </div>
                      </div>

                      {/* Campaign recommendations accordion (Screenshots 1–3!) */}
                      <div className="rounded-xl border border-[#DDDFE2] bg-white shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setShowRecommendationsPanel((v) => !v)}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[12.5px] font-bold text-[#1C1E21]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-[#0A7A3A]" />
                            <span>Campaign recommendations</span>
                          </span>
                          {showRecommendationsPanel ? (
                            <ChevronUp className="h-4 w-4 text-[#65676B]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[#65676B]" />
                          )}
                        </button>
                        {showRecommendationsPanel && (
                          <div className="border-t border-[#F0F2F5] px-4 py-2.5 text-[11.5px] text-[#4B5563]">
                            Add at least 2 Primary text variations in <strong className="text-[#1C1E21]">Set up creative → Text</strong> to improve Advantage+ delivery efficiency.
                          </div>
                        )}
                      </div>

                      {/* Account controls accordion (Screenshots 1–4!) */}
                      <div className="rounded-xl border border-[#DDDFE2] bg-white shadow-2xs">
                        <button
                          type="button"
                          onClick={() => setShowAccountControlsPanel((v) => !v)}
                          className="flex w-full items-center justify-between px-4 py-2.5 text-left"
                        >
                          <div>
                            <div className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#1C1E21]">
                              <Megaphone className="h-4 w-4 text-[#4B5563]" />
                              <span>Account controls</span>
                            </div>
                            <div className="pl-6 text-[11px] text-[#65676B]">None set</div>
                          </div>
                          {showAccountControlsPanel ? (
                            <ChevronUp className="h-4 w-4 text-[#65676B]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[#65676B]" />
                          )}
                        </button>
                        {showAccountControlsPanel && (
                          <div className="border-t border-[#F0F2F5] px-4 py-2.5 text-[11.5px] text-[#4B5563]">
                            No account-level placement or brand safety exclusions applied.
                          </div>
                        )}
                      </div>

                      {/* DYNAMIC RED ERROR CARDS (Exact match to Screenshots 3 & 4!) */}
                      {hasPhoneError && (
                        <div className="overflow-hidden rounded-xl border border-[#DC2626]/45 bg-white shadow-2xs">
                          <div className="flex items-center justify-between bg-[#FEE2E2]/55 px-4 py-2.5">
                            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                              <Ban className="h-4 w-4 text-[#DC2626]" />
                              <span>Verifying your changes</span>
                            </span>
                            <ChevronUp className="h-4 w-4 text-[#65676B]" />
                          </div>
                          <div className="p-4 text-[12px] text-[#1C1E21]">
                            <p className="leading-relaxed">
                              Invalid Phone Number: The phone number provided is not valid. Please check the number and try again. (#2061044)
                            </p>
                            <button
                              type="button"
                              onClick={() => document.getElementById('meta-call-phone-input')?.focus()}
                              className="mt-2.5 rounded-md bg-[#1877F2] px-3.5 py-1.5 text-[11.5px] font-bold text-white hover:bg-[#166FE5]"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      )}

                      {hasMediaError && (
                        <div className="overflow-hidden rounded-xl border border-[#DC2626]/45 bg-white shadow-2xs">
                          <div className="flex items-center justify-between bg-[#FEE2E2]/55 px-4 py-2.5">
                            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                              <Ban className="h-4 w-4 text-[#DC2626]" />
                              <span>Review 1 error</span>
                            </span>
                            <ChevronUp className="h-4 w-4 text-[#65676B]" />
                          </div>
                          <div className="p-4 text-[12px] text-[#1C1E21]">
                            <p>Select or upload an image or video for your ad. (#1487212)</p>
                            <button
                              type="button"
                              onClick={() => openCreativeSetup('video')}
                              className="mt-2.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-[#1C1E21] hover:bg-[#F2F4F7]"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      )}

                      {/* AD PREVIEW CARD (Screenshots 1, 2, 4!) */}
                      <div className="overflow-hidden rounded-xl border border-[#DDDFE2] bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EB] bg-white px-3.5 py-2.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAdPreviewOn((v) => !v)}
                              aria-label="Toggle Ad preview"
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                adPreviewOn ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                                  adPreviewOn ? 'translate-x-4.5' : 'translate-x-1'
                                }`}
                              />
                            </button>
                            <span className="text-[12px] font-bold text-[#1C1E21]">Ad preview</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <div className="inline-flex overflow-hidden rounded-md border border-[#E4E6EB] bg-[#F0F2F5] text-[11px] font-bold">
                              <button
                                type="button"
                                onClick={() => setAdPreviewTab('ad')}
                                className={`px-2 py-1 ${
                                  adPreviewTab === 'ad' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#4B5563]'
                                }`}
                              >
                                Ad
                              </button>
                              <button
                                type="button"
                                onClick={() => setAdPreviewTab('destination')}
                                className={`px-2 py-1 ${
                                  adPreviewTab === 'destination' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#4B5563]'
                                }`}
                              >
                                Destination
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => openCreativeSetup(creativeModalMode)}
                              className="hidden rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7] sm:inline-flex"
                            >
                              Review defaults
                            </button>
                            <button
                              type="button"
                              onClick={() => openCreativeSetup(creativeModalMode)}
                              title="Expand preview"
                              className="rounded border border-[#CBD5E1] bg-white p-1 text-[#4B5563] hover:bg-[#F2F4F7]"
                            >
                              <Maximize2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {adPreviewOn ? (
                          <div className="p-3">
                            {adPreviewTab === 'ad' ? (
                              <>
                                {/* Placement Ratio Icons (Screenshot 1!) */}
                                <div className="mb-2.5 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1">
                                    {(
                                      [
                                        { id: 'all', icon: Layers, title: 'All placements' },
                                        { id: 'square', icon: Square, title: 'Square' },
                                        { id: 'vertical', icon: Smartphone, title: 'Vertical' },
                                        { id: 'landscape', icon: RectangleHorizontal, title: 'Landscape' },
                                      ] as const
                                    ).map((pl) => {
                                      const Icon = pl.icon;
                                      const active = adPreviewPlacement === pl.id;
                                      return (
                                        <button
                                          key={pl.id}
                                          type="button"
                                          title={pl.title}
                                          onClick={() => setAdPreviewPlacement(pl.id)}
                                          className={`rounded-md p-1.5 ${
                                            active ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                                          }`}
                                        >
                                          <Icon className="h-3.5 w-3.5" />
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <CheckCircle2 className="h-4 w-4 text-[#0A7A3A]" />
                                </div>

                                {/* Thumbnail Strip ('All' + video thumbs matching Screenshot 1!) */}
                                <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
                                  <button
                                    type="button"
                                    onClick={() => setActivePreviewThumb(-1)}
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                                      activePreviewThumb === -1
                                        ? 'border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                                        : 'border-[#CBD5E1] bg-white text-[#4B5563]'
                                    }`}
                                  >
                                    All
                                  </button>
                                  {previewSlides.slice(0, 4).map((slide, idx) => (
                                    <button
                                      key={slide.id}
                                      type="button"
                                      onClick={() => setActivePreviewThumb(idx)}
                                      className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-gradient-to-br ${slide.gradient} ${
                                        activePreviewThumb === idx
                                          ? 'border-[#1877F2] ring-2 ring-[#1877F2]/30'
                                          : 'border-[#CBD5E1]'
                                      }`}
                                    >
                                      {slide.imageUrl && (
                                        <img
                                          src={slide.imageUrl}
                                          alt={slide.label}
                                          referrerPolicy="no-referrer"
                                          className="h-full w-full object-cover"
                                        />
                                      )}
                                      {slide.isVideo && (
                                        <span className="absolute right-0.5 bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-black/70 text-white">
                                          <Play className="h-2 w-2 fill-current" />
                                        </span>
                                      )}
                                    </button>
                                  ))}
                                </div>

                                {showPlacementNotice && (
                                  <div className="mb-2.5 flex items-start justify-between gap-2 rounded-lg border border-[#E4E6EB] bg-white px-3 py-2 text-[11px] text-[#4B5563]">
                                    <span className="inline-flex items-start gap-1.5">
                                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4B5563]" />
                                      <span>
                                        We may also deliver your media on other supported placements when it&apos;s likely to improve performance.
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setShowPlacementNotice(false)}
                                      className="rounded p-0.5 text-[#65676B] hover:bg-[#F2F4F7]"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </div>
                                )}

                                {/* Vary aspect ratio badge + side-by-side Feed previews (Screenshot 1!) */}
                                <div className="mb-1.5 flex justify-end">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F2F5] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1C1E21]">
                                    <Sparkles className="h-3 w-3 text-[#4B5563]" />
                                    <span>Vary aspect ratio</span>
                                  </span>
                                </div>

                                <div
                                  className={`grid gap-2.5 ${
                                    activePreviewThumb === -1 && adPreviewPlacement === 'all'
                                      ? 'grid-cols-1 sm:grid-cols-2'
                                      : 'grid-cols-1'
                                  }`}
                                >
                                  {(activePreviewThumb === -1 && adPreviewPlacement === 'all'
                                    ? previewSlides.slice(0, 2)
                                    : [previewSlides[Math.max(0, activePreviewThumb)] ?? previewSlides[0]]
                                  ).map((slide, sIdx) => (
                                    <div
                                      key={`${slide.id}_${sIdx}`}
                                      className="overflow-hidden rounded-lg border border-[#DDDFE2] bg-white"
                                    >
                                      <div className="p-2.5">
                                        <div className="flex items-center gap-2">
                                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-[10px] font-bold text-white">
                                            {accountInitial}
                                          </div>
                                          <div className="min-w-0 leading-tight">
                                            <div className="truncate text-[11px] font-bold text-[#1C1E21]">
                                              {selectedFbPage}
                                            </div>
                                            <div className="text-[10px] text-[#65676B]">
                                              Sponsored · Globe
                                            </div>
                                          </div>
                                        </div>
                                        <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-[#1C1E21]">
                                          {effectivePrimaryText}
                                        </p>
                                      </div>

                                      <div
                                        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br text-white ${slide.gradient} ${
                                          adPreviewPlacement === 'vertical'
                                            ? 'aspect-[9/14]'
                                            : adPreviewPlacement === 'landscape'
                                              ? 'aspect-[16/9]'
                                              : 'aspect-[4/4]'
                                        }`}
                                      >
                                        {slide.imageUrl ? (
                                          <img
                                            src={slide.imageUrl}
                                            alt={slide.label}
                                            referrerPolicy="no-referrer"
                                            className="h-full w-full object-cover"
                                          />
                                        ) : (
                                          <div className="p-3 text-center">
                                            <div className="text-xs font-extrabold">{slide.overlay}</div>
                                            <div className="mt-1 text-[10px] text-white/80">
                                              {activeAd.description}
                                            </div>
                                          </div>
                                        )}
                                        {slide.isVideo && (
                                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white">
                                            <Play className="h-4 w-4 fill-current" />
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex items-center justify-between gap-2 bg-[#F0F2F5] px-2.5 py-2">
                                        <div className="min-w-0">
                                          <div className="truncate text-[11px] font-bold text-[#1C1E21]">
                                            {effectiveHeadline}
                                          </div>
                                          <div className="truncate text-[10px] text-[#65676B]">
                                            {activeAd.description}
                                          </div>
                                        </div>
                                        <span className="shrink-0 rounded bg-[#E4E6EB] px-2 py-1 text-[10px] font-bold text-[#1C1E21]">
                                          {effectiveCta}
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-around border-t border-[#E4E6EB] py-1.5 text-[10.5px] font-semibold text-[#65676B]">
                                        <span className="inline-flex items-center gap-1">
                                          <ThumbsUp className="h-3 w-3" /> Like
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                          <MessageCircle className="h-3 w-3" /> Comment
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                          <Share2 className="h-3 w-3" /> Share
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </>
                            ) : (
                              /* Destination Preview Tab (Screenshot 4!) */
                              <div className="rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-4 text-center">
                                <Monitor className="mx-auto h-7 w-7 text-[#1877F2]" />
                                <div className="mt-2 text-[12.5px] font-bold text-[#1C1E21]">
                                  {showCallSettings
                                    ? `Call now: ${callCountryCode} ${callPhoneNumber || '(Enter phone)'}`
                                    : activeAdSet.conversionLocation}
                                </div>
                                <p className="mt-1 text-[11px] text-[#65676B]">
                                  People who tap &ldquo;{effectiveCta}&rdquo; will be routed directly here.
                                </p>
                              </div>
                            )}
                          </div>
                        ) : (
                          !dismissedRecToast && (
                            <div className="m-3 flex items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-[#E8EEF5] px-3 py-2 text-[11.5px] font-semibold text-[#1C1E21]">
                              <span className="inline-flex items-center gap-1.5">
                                <Info className="h-3.5 w-3.5 text-[#4B5563]" />
                                <span>You have recommendations to apply.</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setDismissedRecToast(true)}
                                className="rounded p-0.5 text-[#4B5563] hover:bg-black/10"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </div>

          {/* Sticky Bottom Meta Footer (Exact match to Screenshots 2, 3, 4!) */}
          <div className="shrink-0 border-t border-[#DDDFE2] bg-white px-4 py-2">
            <p className="mb-1.5 hidden text-[10.5px] text-[#65676B] sm:block">
              By clicking <strong>Publish</strong>, you acknowledge that your use of Meta&apos;s ad tools is subject to our{' '}
              <span className="text-[#1877F2]">Terms and Conditions</span>.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('dashboard')}
                  className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  Close
                </button>
                <span className="hidden items-center gap-1.5 text-[11.5px] font-medium text-[#4B5563] sm:inline-flex">
                  {isVerifyingEdits ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1877F2]" />
                      <span>Verifying your edits...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#0A7A3A]" />
                      <span className="text-[#0A7A3A]">All edits saved</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHasUnpublishedEdits(false);
                    setCreativeByAdId({});
                    setShowCallSettings(false);
                    setAdSetupMode('create');
                  }}
                  className="hidden rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7] sm:inline-flex"
                >
                  Discard draft
                </button>
                <button
                  type="button"
                  onClick={goBackNode}
                  className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  Back
                </button>
                {isReview ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!billingPracticed) {
                        setBillingInitialStep('method');
                        setBillingModalOpen(true);
                        return;
                      }
                      setHasUnpublishedEdits(false);
                      setPublishedToast(true);
                    }}
                    className="canva-wave-btn meta-blink-target relative rounded-md px-5 py-1.5 text-xs font-bold text-white"
                  >
                    Publish
                  </button>
                ) : selectedNode.level === 'ad' ? (
                  <div id="pro-guide-footer-next" className="relative">
                    {isAtFinalMicroStep && (
                      <BlinkBadge
                        label={L('এবার এখানে ক্লিক করুন →', 'अब यहाँ क्लिक करें →', 'Click here next →')}
                        position="top"
                      />
                    )}
                    <button
                      type="button"
                      onClick={advanceToNextNode}
                      className={`canva-wave-btn relative rounded-md px-4 py-1.5 text-xs font-bold text-white ${
                        isAtFinalMicroStep ? 'meta-blink-target' : ''
                      }`}
                    >
                      Preview to publish
                    </button>
                  </div>
                ) : (
                  <div id="pro-guide-footer-next" className="relative">
                    {isAtFinalMicroStep && (
                      <BlinkBadge
                        label={L('এবার Next ক্লিক করুন →', 'अब Next क्लिक करें →', 'Click Next →')}
                        position="top"
                      />
                    )}
                    <button
                      type="button"
                      onClick={advanceToNextNode}
                      className={`canva-wave-btn relative rounded-md px-5 py-1.5 text-xs font-bold text-white ${
                        isAtFinalMicroStep ? 'meta-blink-target' : ''
                      }`}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#F2F4F7] text-[#1C1E21]">
      {renderBrowserAddressBar()}
      {renderLightStepNav()}

      {step === 'browser' && renderBrowserStartScreen()}
      {step === 'dashboard' && renderDashboardTable(false)}
      {step === 'objective' && renderObjectiveModal()}
      {step === 'setup_mode' && renderSetupModeModal()}
      {(step === 'editor' || step === 'review') && renderEditor()}

      {copiedToast && (
        <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-lg bg-[#0A7A3A] px-3.5 py-2 text-xs font-bold text-white shadow-xl">
          <Check className="h-4 w-4" />
          <span>Copied: {copiedToast}</span>
        </div>
      )}

      {/* Full 5-Step Real Meta Creative Setup Modal (Screenshots 5–11!) */}
      <MetaCreativeSetupModal
        key={`${activeAd.id}_${creativeModalMode}_${creativeModalOpen}`}
        open={creativeModalOpen}
        initialMode={creativeModalMode}
        company={company}
        activeAd={activeAd}
        guideLanguage={guideLanguage}
        customCreativeImage={customCreativeImage}
        initialResult={
          creativeByAdId[activeAd.id] ?? {
            selectedMedia: [],
            primaryTexts: [''],
            headlines: [''],
            callToAction: activeAd.callToAction || 'Send message',
            selectedAiImageIds: [],
            enhancements: {
              addDetailsToLayout: true,
              standardVisuals: true,
              textImprovements: true,
            },
            translationsEnabled: false,
            translatedLanguages: ['English', 'Bengali'],
          }
        }
        onClose={() => setCreativeModalOpen(false)}
        onComplete={(result) => {
          setCreativeByAdId((prev) => ({
            ...prev,
            [activeAd.id]: result,
          }));
          setCreativeModalOpen(false);
          triggerVerifyEdits();
          setCopiedToast(
            `Creative saved (${result.selectedMedia.length} media${
              result.selectedAiImageIds.length ? ` + ${result.selectedAiImageIds.length} AI` : ''
            })`
          );
          window.setTimeout(() => setCopiedToast(null), 2000);
        }}
      />

      {/* All tools → Automated rules → Create a custom rule Modal */}
      <EngagementAutomatedRulesModal
        open={autoRulesOpen}
        guideLanguage={guideLanguage}
        currency={business.currency}
        dailyBudget={structure.dailyBudget}
        onClose={() => setAutoRulesOpen(false)}
      />

      {/* Events Manager + Meta Pixel + CAPI + Free Google Sheets Sync Modal */}
      <EventsManagerCapiModal
        open={eventsManagerOpen}
        guideLanguage={guideLanguage}
        currency={business.currency}
        businessName={company}
        onClose={() => setEventsManagerOpen(false)}
      />

      {/* Real Meta Billing & payments + Add funds Practice Simulator */}
      <BillingPaymentsSimulatorModal
        open={billingModalOpen}
        guideLanguage={guideLanguage}
        businessName={company}
        currency={business.currency}
        dailyBudget={structure.dailyBudget}
        initialPopupStep={billingInitialStep}
        onClose={() => {
          setBillingModalOpen(false);
          setBillingInitialStep('none');
        }}
        onConfirmReadyToPublish={() => {
          setBillingPracticed(true);
          setHasUnpublishedEdits(false);
          setPublishedToast(true);
        }}
      />

      {/* Value Rules ("+ Create a rule set") Modal */}
      {valueRulesOpen && (
        <ValueRulesModal
          business={business}
          plan={plan}
          guideLanguage={guideLanguage}
          initialRuleSet={valueRuleSet}
          onClose={() => setValueRulesOpen(false)}
          onSave={(ruleSet) => {
            setValueRuleSet(ruleSet);
            setValueRulesOpen(false);
            setCopiedToast(
              `Value rules saved (${ruleSet.rules.length})`
            );
            window.setTimeout(() => setCopiedToast(null), 2000);
          }}
        />
      )}
    </div>
  );
}
