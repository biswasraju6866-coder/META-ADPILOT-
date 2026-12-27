import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  Film,
  Filter,
  Globe,
  Image as ImageIcon,
  Info,
  Languages,
  MousePointerClick,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { speakGuideNow } from '../utils/voiceBus';
import type { ProAdNode } from '../utils/proCampaignStructure';

export type CreativeModalStep = 'media' | 'text' | 'generation' | 'enhancements' | 'translation';

export interface MediaAssetItem {
  id: string;
  title: string;
  type: 'image' | 'video';
  source:
    | 'account'
    | 'business'
    | 'page'
    | 'instagram'
    | 'url'
    | 'stock'
    | 'uploaded';
  aspect: '9:16' | '4:5' | '1:1';
  duration?: string;
  gradient: string;
  overlayCaption: string;
  subLabel: string;
  imageUrl?: string;
}

export interface CreativeSetupResult {
  selectedMedia: MediaAssetItem[];
  primaryTexts: string[];
  headlines: string[];
  callToAction: string;
  selectedAiImageIds: string[];
  enhancements: {
    addDetailsToLayout: boolean;
    standardVisuals: boolean;
    textImprovements: boolean;
  };
  translationsEnabled: boolean;
  translatedLanguages: string[];
}

interface MetaCreativeSetupModalProps {
  open: boolean;
  initialMode: 'image' | 'video';
  company: string;
  activeAd: ProAdNode;
  guideLanguage?: GuideLanguage;
  customCreativeImage?: string;
  initialResult: CreativeSetupResult;
  onClose: () => void;
  onComplete: (result: CreativeSetupResult) => void;
}

function ModalBlinkBadge({
  label,
  position = 'top',
}: {
  label: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
}) {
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
      className={`meta-blink-pointer pointer-events-none absolute z-40 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-[0_6px_18px_rgba(0,196,204,0.45)] ${pos}`}
    >
      <MousePointerClick className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

const VIDEO_SOURCES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Videos' },
  { id: 'account', label: 'Account videos' },
  { id: 'business', label: 'Business videos' },
  { id: 'url', label: 'Video URL' },
  { id: 'instagram', label: 'Instagram Videos' },
  { id: 'page', label: 'Page videos' },
];

const IMAGE_SOURCES: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Images' },
  { id: 'account', label: 'Account images' },
  { id: 'business', label: 'Business images' },
  { id: 'page', label: 'Page images' },
  { id: 'instagram', label: 'Instagram images' },
  { id: 'stock', label: 'Stock images' },
];

const CTA_OPTIONS = [
  'Send message',
  'See details',
  'Learn more',
  'Apply now',
  'Call now',
  'Get quote',
  'Sign up',
  'WhatsApp message',
  'Shop now',
];

const MODAL_STEPS: Array<{ id: CreativeModalStep; label: string }> = [
  { id: 'media', label: 'Media' },
  { id: 'text', label: 'Text' },
  { id: 'generation', label: 'Creative generation' },
  { id: 'enhancements', label: 'Enhancements' },
  { id: 'translation', label: 'Translation' },
];

const THUMB_GRADIENTS = [
  'from-[#1E293B] via-[#334155] to-[#0F172A]',
  'from-[#185AC0] via-[#2C5282] to-[#0F172A]',
  'from-[#3B1F2B] via-[#5C2A3B] to-[#1C1917]',
  'from-[#124899] via-[#185AC0] to-[#0E3B82]',
  'from-[#2E261B] via-[#5B4631] to-[#1C1917]',
  'from-[#124899] via-[#124899] to-[#0F172A]',
  'from-[#312E81] via-[#3730A3] to-[#124899]',
  'from-[#14532D] via-[#166534] to-[#0E3B82]',
];

export function MetaCreativeSetupModal({
  open,
  initialMode,
  company,
  activeAd,
  guideLanguage = 'bn',
  customCreativeImage,
  initialResult,
  onClose,
  onComplete,
}: MetaCreativeSetupModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [modalStep, setModalStep] = useState<CreativeModalStep>('media');
  const [mediaTab, setMediaTab] = useState<'image' | 'video'>(initialMode);
  // Start videos on 'account' (empty state matching Screenshot 5) so user can switch to 'page' like Screenshots 6-7!
  const [sourceFilter, setSourceFilter] = useState<string>(initialMode === 'video' ? 'account' : 'page');
  const [sourceMenuOpen, setSourceMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [orientationFilter, setOrientationFilter] = useState<'all' | '9:16' | '4:5' | '1:1'>('all');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [uploadedAssets, setUploadedAssets] = useState<MediaAssetItem[]>([]);

  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>(
    initialResult.selectedMedia.map((m) => m.id)
  );
  const [primaryTexts, setPrimaryTexts] = useState<string[]>(
    initialResult.primaryTexts.length > 0 ? initialResult.primaryTexts : ['']
  );
  const [headlines, setHeadlines] = useState<string[]>(
    initialResult.headlines.length > 0 ? initialResult.headlines : ['']
  );
  const [callToAction, setCallToAction] = useState<string>(
    initialResult.callToAction || activeAd.callToAction || 'Send message'
  );

  // Step 3: Advantage+ creative image generation
  const [aiVariantSeed, setAiVariantSeed] = useState(0);
  const [selectedAiImageIds, setSelectedAiImageIds] = useState<string[]>(
    initialResult.selectedAiImageIds
  );
  const [showAiTerms, setShowAiTerms] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<'up' | 'down' | null>(null);

  // Step 4: Advantage+ creative enhancements
  const [enhancementTab, setEnhancementTab] = useState<'review' | 'media' | 'text'>('review');
  const [enhancements, setEnhancements] = useState(initialResult.enhancements);

  // Step 5: Translation
  const [translationsEnabled, setTranslationsEnabled] = useState(initialResult.translationsEnabled);
  const [translatedLanguages, setTranslatedLanguages] = useState<string[]>(
    initialResult.translatedLanguages.length > 0 ? initialResult.translatedLanguages : ['English', 'Bengali']
  );

  const builtInAssets = useMemo<MediaAssetItem[]>(() => {
    const shortCompany = company.slice(0, 18);
    const shortHook = (activeAd.headline || 'Direct Offer').slice(0, 26);

    const pageVideos: MediaAssetItem[] = Array.from({ length: 16 }, (_, idx) => {
      const captions = [
        `${shortCompany} Intro Reel`,
        `${shortHook}`,
        'Founder Talks — Offer Breakdown',
        'Client Proof & Results',
        'How To Apply In 60 Seconds',
        'Limited Batch Announcement',
        'FAQ — Quick Answers',
        'Office Walk-Through',
        'Step-by-Step Guide',
        'Special Bonus Highlight',
        'Before & After Story',
        'Real Feedback Testimonial',
        'Direct Inquiry CTA',
        'Common Mistake To Avoid',
        'Inside Our Process',
        'Urgency Reminder Cut',
      ];
      return {
        id: `page_vid_${idx + 1}`,
        title: captions[idx % captions.length],
        type: 'video',
        source: 'page',
        aspect: '9:16',
        duration: `0:${18 + ((idx * 7) % 38)}`,
        gradient: THUMB_GRADIENTS[idx % THUMB_GRADIENTS.length],
        overlayCaption: captions[idx % captions.length],
        subLabel: `${shortCompany} · Reel ${idx + 1}`,
        imageUrl: idx === 0 && customCreativeImage ? customCreativeImage : undefined,
      };
    });

    const igVideos: MediaAssetItem[] = [
      {
        id: 'ig_vid_1',
        title: `${shortCompany} IG Reel Hook`,
        type: 'video',
        source: 'instagram',
        aspect: '9:16',
        duration: '0:24',
        gradient: 'from-[#833AB4] via-[#FD1D1D] to-[#F77737]',
        overlayCaption: 'Stop scrolling — watch this',
        subLabel: 'Instagram Reel',
      },
      {
        id: 'ig_vid_2',
        title: 'Behind the Scenes Story',
        type: 'video',
        source: 'instagram',
        aspect: '9:16',
        duration: '0:19',
        gradient: 'from-[#1E293B] via-[#124899] to-[#124899]',
        overlayCaption: shortHook,
        subLabel: 'Instagram Reel',
      },
    ];

    const pageImages: MediaAssetItem[] = Array.from({ length: 8 }, (_, idx) => {
      const titles = [
        `${shortCompany} Hero Banner`,
        'Offer Comparison Graphic',
        'Testimonial Quote Card',
        'Step-by-Step Infographic',
        'Urgency Deadline Poster',
        'Key Benefits Carousel 1',
        'FAQ Quick Answer Card',
        'Direct Contact Banner',
      ];
      return {
        id: `page_img_${idx + 1}`,
        title: titles[idx],
        type: 'image',
        source: idx < 5 ? 'page' : 'stock',
        aspect: idx % 3 === 0 ? '1:1' : '4:5',
        gradient: THUMB_GRADIENTS[(idx + 2) % THUMB_GRADIENTS.length],
        overlayCaption: titles[idx],
        subLabel: idx < 5 ? 'Page image' : 'Stock image',
        imageUrl: idx === 0 && customCreativeImage ? customCreativeImage : undefined,
      };
    });

    return [...uploadedAssets, ...pageVideos, ...igVideos, ...pageImages];
  }, [company, activeAd.headline, customCreativeImage, uploadedAssets]);

  const aiCompanionCards = useMemo(
    () => [
      {
        id: `ai_comp_${aiVariantSeed}_1`,
        label: 'Close the deal at a glance',
        kicker: company.toUpperCase().slice(0, 14),
        headline: (activeAd.headline || 'LIMITED OFFER').toUpperCase().slice(0, 32),
        sub: 'Clear benefit breakdown + instant action CTA',
        gradient: 'from-[#0F172A] via-[#1E3A8A] to-[#0E7490]',
        accent: '#38BDF8',
        bullets: ['Fast verified process', 'Full guidance included', 'Direct message support'],
      },
      {
        id: `ai_comp_${aiVariantSeed}_2`,
        label: 'Stop the scroll with a strong hook',
        kicker: 'HIGH CONTRAST',
        headline: (headlines[0] || activeAd.headline || 'APPLY TODAY').toUpperCase().slice(0, 34),
        sub: 'Bold badge strip optimized for mobile feed',
        gradient: 'from-[#0E3B82] via-[#312E81] to-[#1E293B]',
        accent: '#FACC15',
        bullets: ['Zero confusion steps', 'Real proof & trust', 'Quick inquiry response'],
      },
      {
        id: `ai_comp_${aiVariantSeed}_3`,
        label: "Don't let later messages get mis...",
        kicker: 'DIRECT RESPONSE',
        headline: `${company.slice(0, 16)} · ${callToAction}`.toUpperCase(),
        sub: 'Clean split layout built to boost reply rate',
        gradient: 'from-[#0E3B82] via-[#124899] to-[#0E3B82]',
        accent: '#34D399',
        bullets: ['Instant slot check', 'Direct team callback', 'Verified business page'],
      },
    ],
    [aiVariantSeed, company, activeAd.headline, headlines, callToAction]
  );

  if (!open) return null;

  const currentStepIdx = MODAL_STEPS.findIndex((s) => s.id === modalStep);
  const sources = mediaTab === 'video' ? VIDEO_SOURCES : IMAGE_SOURCES;
  const activeSourceLabel =
    sources.find((s) => s.id === sourceFilter)?.label ??
    (mediaTab === 'video' ? 'Account videos' : 'Account images');

  const filteredAssets = builtInAssets.filter((item) => {
    if (item.type !== mediaTab) return false;
    if (sourceFilter !== 'all' && item.source !== sourceFilter && item.source !== 'uploaded') {
      return false;
    }
    if (orientationFilter !== 'all' && item.aspect !== orientationFilter) return false;
    if (
      searchTerm.trim() &&
      !item.title.toLowerCase().includes(searchTerm.toLowerCase()) &&
      !item.overlayCaption.toLowerCase().includes(searchTerm.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const selectedMediaItems = builtInAssets.filter((a) => selectedMediaIds.includes(a.id));

  const toggleMediaSelect = (id: string) => {
    setSelectedMediaIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  };

  const toggleAiCard = (id: string) => {
    setSelectedAiImageIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allAiSelected = aiCompanionCards.every((c) => selectedAiImageIds.includes(c.id));

  const handleToggleAllAi = () => {
    if (allAiSelected) {
      setSelectedAiImageIds([]);
    } else {
      setSelectedAiImageIds(aiCompanionCards.map((c) => c.id));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const newItems: MediaAssetItem[] = files.slice(0, 6).map((file, idx) => {
      const isVideo = file.type.startsWith('video/');
      return {
        id: `uploaded_${Date.now()}_${idx}`,
        title: file.name.replace(/\.[^/.]+$/, ''),
        type: isVideo ? 'video' : 'image',
        source: 'uploaded',
        aspect: isVideo ? '9:16' : '4:5',
        duration: isVideo ? '0:30' : undefined,
        gradient: THUMB_GRADIENTS[idx % THUMB_GRADIENTS.length],
        overlayCaption: file.name.slice(0, 26),
        subLabel: 'Uploaded',
        imageUrl: !isVideo ? URL.createObjectURL(file) : undefined,
      };
    });
    setUploadedAssets((prev) => [...newItems, ...prev]);
    setSelectedMediaIds((prev) => {
      const merged = [...prev, ...newItems.map((i) => i.id)];
      return merged.slice(0, 10);
    });
    e.target.value = '';
  };

  const handleAddVideoUrl = () => {
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    const item: MediaAssetItem = {
      id: `url_vid_${Date.now()}`,
      title: trimmed.replace(/^https?:\/\//, '').slice(0, 26),
      type: 'video',
      source: 'url',
      aspect: '9:16',
      duration: '0:25',
      gradient: 'from-[#0F172A] via-[#1D4ED8] to-[#0E7490]',
      overlayCaption: 'Imported Video URL',
      subLabel: 'Video URL',
    };
    setUploadedAssets((prev) => [item, ...prev]);
    setSelectedMediaIds((prev) => (prev.length < 10 ? [...prev, item.id] : prev));
    setVideoUrlInput('');
  };

  const handleSaveDone = () => {
    onComplete({
      selectedMedia: selectedMediaItems,
      primaryTexts: primaryTexts.map((t) => t.trim()).filter(Boolean),
      headlines: headlines.map((h) => h.trim()).filter(Boolean),
      callToAction,
      selectedAiImageIds,
      enhancements,
      translationsEnabled,
      translatedLanguages,
    });
  };

  const goNextStep = () => {
    if (modalStep === 'media') setModalStep('text');
    else if (modalStep === 'text') setModalStep('generation');
    else if (modalStep === 'generation') setModalStep('enhancements');
    else handleSaveDone();
  };

  const filledPrimaryCount = primaryTexts.filter((t) => t.trim().length > 0).length;
  const filledHeadlineCount = headlines.filter((h) => h.trim().length > 0).length;

  // Dynamic step-by-step blinking guide state for ALL 5 modal steps
  const needsSourceSwitch =
    modalStep === 'media' &&
    filteredAssets.length === 0 &&
    selectedMediaItems.length === 0;
  const needsMediaSelect =
    modalStep === 'media' &&
    !needsSourceSwitch &&
    selectedMediaItems.length === 0;
  const mediaReadyForNext =
    modalStep === 'media' && selectedMediaItems.length > 0;

  const needsFillCopy =
    modalStep === 'text' && filledPrimaryCount === 0;
  const needsSecondText =
    modalStep === 'text' && filledPrimaryCount === 1 && primaryTexts.length < 2;
  const needsHeadline =
    modalStep === 'text' && filledPrimaryCount >= 1 && !needsSecondText && filledHeadlineCount === 0;
  const textReadyForNext =
    modalStep === 'text' && !needsFillCopy && !needsSecondText && !needsHeadline;

  const genNeedsPick =
    modalStep === 'generation' && selectedAiImageIds.length === 0;
  const genReadyForNext = modalStep === 'generation';

  const enhanceReadyForDone = modalStep === 'enhancements' || modalStep === 'translation';

  const isBottomCtaHighlighted =
    mediaReadyForNext || textReadyForNext || genReadyForNext || enhanceReadyForDone;

  const guideBanner = (() => {
    if (modalStep === 'media') {
      if (needsSourceSwitch) {
        return {
          stepLabel: L('গাইড ১/৫ · Media', 'गाइड 1/5 · Media', 'Guide 1/5 · Media'),
          text: L(
            'আসল Meta-র মতোই এখানে "Account videos" খালি থাকতে পারে। সবুজ-নীল বাটনে ক্লিক করে "Page videos" বেছে নিন অথবা "+ Upload" দিয়ে ফাইল আপলোড করুন।',
            'असली Meta की तरह यहाँ "Account videos" खाली हो सकता है। हाइलाइट बटन दबाकर "Page videos" चुनें या "+ Upload" से फाइल डालें।',
            'Just like real Meta, "Account videos" can be empty. Click the glowing dropdown to pick "Page videos" or use "+ Upload".'
          ),
        };
      }
      if (needsMediaSelect) {
        return {
          stepLabel: L('গাইড ১/৫ · ভিডিও/ছবি বাছুন', 'गाइड 1/5 · मीडिया चुनें', 'Guide 1/5 · Select Media'),
          text: L(
            'হাইলাইট করা ১ম ভিডিও/ছবিতে ক্লিক করুন (সর্বোচ্চ ১০টি বাছা যাবে) অথবা "+ Upload" দিয়ে নিজের কন্টেন্ট আপলোড করুন।',
            'हाइलाइट किए गए पहले वीडियो/फोटो को चुनें (अधिकतम 10) या "+ Upload" से अपना कंटेंट अपलोड करें।',
            'Click the glowing first video/image (up to 10) or click "+ Upload" to upload your own content.'
          ),
        };
      }
      return {
        stepLabel: L('গাইড ১/৫ · সম্পন্ন ✓', 'गाइड 1/5 · पूरा ✓', 'Guide 1/5 · Ready ✓'),
        text: L(
          `${selectedMediaItems.length}টি মিডিয়া সিলেক্ট হয়েছে! এবার নিচের জ্বলজ্বলে "Next" বাটনে ক্লিক করে Text ধাপে যান।`,
          `${selectedMediaItems.length} मीडिया चुने गए! अब नीचे चमकते "Next" बटन को दबाकर Text स्टेप पर जाएं।`,
          `${selectedMediaItems.length} media selected! Click the glowing "Next" button below to go to Text.`
        ),
      };
    }
    if (modalStep === 'text') {
      if (needsFillCopy) {
        return {
          stepLabel: L('গাইড ২/৫ · Primary text', 'गाइड 2/5 · Primary text', 'Guide 2/5 · Primary text'),
          text: L(
            'নিজে টাইপ না করে জ্বলজ্বলে "Fill strategy copy" বাটনে ক্লিক করুন — আপনার স্ট্র্যাটেজির কপি অটো বসে যাবে!',
            'खुद टाइप किए बिना चमकते "Fill strategy copy" बटन को दबाएं — आपकी स्ट्रैटेजी का टेक्स्ट अपने आप भर जाएगा!',
            'Click the glowing "Fill strategy copy" button to auto-fill your AI strategy ad copy.'
          ),
        };
      }
      if (needsSecondText) {
        return {
          stepLabel: L('গাইড ২/৫ · ২য় টেক্সট অপশন', 'गाइड 2/5 · दूसरा टेक्स्ट', 'Guide 2/5 · Add 2nd Option'),
          text: L(
            'ভালো রেজাল্টের জন্য "+ Add text option" বাটনে ক্লিক করে আরেকটি Primary text যোগ করুন।',
            'बेहतर रिज़ल्ट के लिए "+ Add text option" बटन दबाकर दूसरा Primary text जोड़ें।',
            'Click "+ Add text option" to add a 2nd Primary text variation for better optimization.'
          ),
        };
      }
      if (needsHeadline) {
        return {
          stepLabel: L('গাইড ২/৫ · Headline', 'गाइड 2/5 · Headline', 'Guide 2/5 · Headline'),
          text: L(
            'এবার Headline বক্সে জ্বলজ্বলে "Fill headline" ক্লিক করুন বা ছোট হেডলাইন লিখুন।',
            'अब Headline के पास चमकते "Fill headline" पर क्लिक करें या छोटा हेडलाइन लिखें।',
            'Click the glowing "Fill headline" button or write a short headline.'
          ),
        };
      }
      return {
        stepLabel: L('গাইড ২/৫ · সম্পন্ন ✓', 'गाइड 2/5 · पूरा ✓', 'Guide 2/5 · Ready ✓'),
        text: L(
          'টেক্সট ও CTA সেট হয়ে গেছে! নিচের জ্বলজ্বলে "Next" বাটনে ক্লিক করুন।',
          'टेक्स्ट और CTA तैयार है! अब नीचे चमकते "Next" बटन पर क्लिक करें।',
          'Text and CTA are ready! Click the glowing "Next" button below.'
        ),
      };
    }
    if (modalStep === 'generation') {
      return {
        stepLabel: L('গাইড ৩/৫ · AI Companion Images', 'गाइड 3/5 · AI इमेज', 'Guide 3/5 · AI Companion Images'),
        text:
          selectedAiImageIds.length === 0
            ? L(
                'ভিডিওর সাথে অতিরিক্ত ছবি চাইলে "Select all" বা কার্ডে ক্লিক করুন, তারপর নিচের জ্বলজ্বলে "Next" ক্লিক করুন।',
                'वीडियो के साथ एक्स्ट्रा फोटो चाहें तो "Select all" या कार्ड चुनें, फिर नीचे चमकते "Next" दबाएं।',
                'Optionally pick companion images (or click "Select all"), then click the glowing "Next" button below.'
              )
            : L(
                `${selectedAiImageIds.length}টি AI ইমেজ সিলেক্ট হয়েছে! এবার নিচের জ্বলজ্বলে "Next" ক্লিক করুন।`,
                `${selectedAiImageIds.length} AI इमेज चुने गए! अब नीचे चमकते "Next" दबाएं।`,
                `${selectedAiImageIds.length} AI companion image(s) selected! Click the glowing "Next" button below.`
              ),
      };
    }
    if (modalStep === 'enhancements') {
      return {
        stepLabel: L('গাইড ৪/৫ · Enhancements', 'गाइड 4/5 · Enhancements', 'Guide 4/5 · Enhancements'),
        text: L(
          'For review / Media / Text টগলগুলো দেখে নিন, তারপর শেষ করতে নিচের জ্বলজ্বলে "Done" বাটনে ক্লিক করুন!',
          'For review / Media / Text टॉगल देख लें, फिर पूरा करने के लिए नीचे चमकते "Done" बटन को दबाएं!',
          'Review the enhancement toggles, then click the glowing "Done" button below to apply everything to your ad!'
        ),
      };
    }
    return {
      stepLabel: L('গাইড ৫/৫ · Translation', 'गाइड 5/5 · Translation', 'Guide 5/5 · Translation'),
      text: L(
        'ভাষা পছন্দ করে নিচের জ্বলজ্বলে "Done" বাটনে ক্লিক করুন।',
        'भाषा चुनकर नीचे चमकते "Done" बटन पर क्लिक करें।',
        'Select languages if needed, then click the glowing "Done" button below.'
      ),
    };
  })();

  const voicePromptKey = `${modalStep}:${guideBanner.stepLabel}:${needsSourceSwitch ? 'src' : needsMediaSelect ? 'sel' : mediaReadyForNext ? 'mnext' : needsFillCopy ? 'copy' : needsSecondText ? 'opt2' : needsHeadline ? 'hl' : textReadyForNext ? 'tnext' : selectedAiImageIds.length > 0 ? 'aiok' : 'ai0'}`;
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      speakGuideNow(guideBanner.text, { key: `creative_modal:${voicePromptKey}` });
    }, 180);
    return () => window.clearTimeout(t);
  }, [open, voicePromptKey, guideBanner.text]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Set up ad creative"
    >
      <div className="flex h-[92vh] w-full max-w-[1180px] flex-col overflow-hidden rounded-xl border border-[#CED0D4] bg-white text-[#1C1E21] shadow-2xl">
        {/* Hidden real file uploader */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={mediaTab === 'video' ? 'video/*' : 'image/*'}
          onChange={handleFileUpload}
          className="hidden"
        />

        {/* Top 5-step Meta Stepper (Exact match to Screenshots 5–11) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E4E6EB] bg-white px-4 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-2">
            {MODAL_STEPS.map((st, idx) => {
              const isActive = modalStep === st.id;
              const isCompleted = idx < currentStepIdx;
              const isDisabled = st.id === 'translation' && currentStepIdx < 3;
              return (
                <div key={st.id} className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => setModalStep(st.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#E7F3FF] font-bold text-[#1C1E21]'
                        : isCompleted
                          ? 'font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]'
                          : isDisabled
                            ? 'font-medium text-[#8D949E] hover:bg-[#F2F4F7]'
                            : 'font-medium text-[#4B5563] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    {isCompleted ? (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0A7A3A] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    ) : isActive ? (
                      <span className="relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#1877F2]">
                        <span className="absolute inset-y-0 left-0 w-1/2 rounded-l-full bg-[#1877F2]" />
                      </span>
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border-2 border-[#BCC0C4]" />
                    )}
                    <span>{st.label}</span>
                  </button>
                  {idx < MODAL_STEPS.length - 1 && (
                    <span className="hidden text-[#CBD5E1] sm:inline">···</span>
                  )}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close creative setup"
            className="rounded-full p-1.5 text-[#4B5563] hover:bg-[#F2F4F7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Canva-Gradient Live Step-by-Step Guide Banner */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#0EA5E9]/35 bg-gradient-to-r from-[#EFF6FF] via-[#ECFEFF] to-[#ECFDF5] px-4 py-2 text-[12px] sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="shrink-0 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-0.5 text-[10.5px] font-bold text-white shadow-xs">
              {guideBanner.stepLabel}
            </span>
            <span className="font-semibold text-[#0F172A]">{guideBanner.text}</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
          {/* STEP 1: MEDIA (Screenshots 5, 6, 7) */}
          {modalStep === 'media' && (
            <div className="flex min-h-0 flex-1 flex-col p-4 sm:px-6 sm:py-4">
              <div>
                <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#1C1E21]">
                  <span>Media</span>
                  <Info className="h-3.5 w-3.5 text-[#65676B]" />
                  <span className="text-[#65676B]">·</span>
                  <span>Choose up to 10 unique images and videos</span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#4B5563]">
                  For carousel ads, collection ads and some essential enhancements, only the first image or video you select will appear as the primary media.
                </p>
              </div>

              {/* Toolbar Row */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <div className="inline-flex overflow-hidden rounded-md border border-[#CBD5E1] bg-white">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTab('image');
                      setSourceFilter('page');
                      setSourceMenuOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap ${
                      mediaTab === 'image' ? 'bg-[#E4E6EB] text-[#1C1E21]' : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Images</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTab('video');
                      setSourceFilter((prev) => (prev === 'stock' ? 'account' : prev));
                      setSourceMenuOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 border-l border-[#CBD5E1] px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap ${
                      mediaTab === 'video' ? 'bg-[#E4E6EB] text-[#1C1E21]' : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Videos</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap ${
                    needsMediaSelect
                      ? 'border-[#0EA5E9] bg-[#ECFEFF] text-[#0E7490] ring-2 ring-[#0EA5E9]/30 hover:bg-[#CFFAFE]'
                      : 'border-[#CBD5E1] bg-white text-[#1C1E21] hover:bg-[#F2F4F7]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload</span>
                </button>

                {/* Source Dropdown (Screenshot 6!) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSourceMenuOpen((v) => !v)}
                    className={`relative inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[12px] font-bold whitespace-nowrap ${
                      needsSourceSwitch && !sourceMenuOpen
                        ? 'canva-wave-btn meta-blink-target text-white'
                        : 'border border-[#CBD5E1] bg-[#E4E6EB]/70 text-[#1C1E21] hover:bg-[#E4E6EB]'
                    }`}
                  >
                    <Film className={`h-3.5 w-3.5 ${needsSourceSwitch && !sourceMenuOpen ? 'text-white' : 'text-[#4B5563]'}`} />
                    <span>{activeSourceLabel}</span>
                    <ChevronDown className={`h-3.5 w-3.5 ${needsSourceSwitch && !sourceMenuOpen ? 'text-white' : 'text-[#4B5563]'}`} />
                    {needsSourceSwitch && !sourceMenuOpen && (
                      <ModalBlinkBadge
                        label={L('এখানে ক্লিক → Page videos', 'यहाँ क्लिक → Page videos', 'Click → Page videos')}
                        position="bottom"
                      />
                    )}
                  </button>

                  {sourceMenuOpen && (
                    <div className="absolute top-full left-0 z-30 mt-1 w-52 rounded-lg border border-[#DDDFE2] bg-white py-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.18)]">
                      {sources.map((src) => {
                        const active = sourceFilter === src.id;
                        const highlightPageOpt = needsSourceSwitch && src.id === 'page';
                        return (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => {
                              setSourceFilter(src.id);
                              setSourceMenuOpen(false);
                            }}
                            className={`relative flex w-full items-center gap-2.5 px-3 py-2 text-left text-[12.5px] ${
                              highlightPageOpt
                                ? 'canva-wave-btn meta-blink-target mx-1 w-[calc(100%-8px)] rounded-md font-bold text-white'
                                : active
                                  ? 'bg-[#E7F3FF] font-semibold text-[#1877F2]'
                                  : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                            }`}
                          >
                            <Film className={`h-3.5 w-3.5 shrink-0 ${highlightPageOpt ? 'text-white' : 'opacity-70'}`} />
                            <span className="truncate">{src.label}</span>
                            {highlightPageOpt && (
                              <ModalBlinkBadge
                                label={L('এটি বাছুন', 'इसे चुनें', 'Pick this')}
                                position="right"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Search Input */}
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B]" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search media"
                    className="w-full rounded-md border border-[#CBD5E1] bg-white py-1.5 pr-3 pl-8 text-[12px] text-[#1C1E21] placeholder:text-[#65676B] focus:border-[#1877F2] focus:outline-none"
                  />
                </div>

                {/* Filters 1 Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setFiltersOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1E21] whitespace-nowrap hover:bg-[#F2F4F7]"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    <span>Filters {orientationFilter === 'all' ? '1' : '2'}</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {filtersOpen && (
                    <div className="absolute top-full right-0 z-30 mt-1 w-44 rounded-lg border border-[#DDDFE2] bg-white p-2 shadow-lg">
                      <div className="mb-1 text-[11px] font-bold text-[#65676B]">Aspect ratio</div>
                      {(['all', '9:16', '4:5', '1:1'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setOrientationFilter(opt);
                            setFiltersOpen(false);
                          }}
                          className={`block w-full rounded px-2 py-1.5 text-left text-xs ${
                            orientationFilter === opt ? 'bg-[#E7F3FF] font-bold text-[#1877F2]' : 'hover:bg-[#F2F4F7]'
                          }`}
                        >
                          {opt === 'all' ? 'All ratios' : opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Video URL input row when 'Video URL' is chosen */}
              {sourceFilter === 'url' && mediaTab === 'video' && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] p-2.5">
                  <input
                    type="url"
                    value={videoUrlInput}
                    onChange={(e) => setVideoUrlInput(e.target.value)}
                    placeholder="Paste video URL (e.g. https://example.com/ad-reel.mp4)"
                    className="min-w-[220px] flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs focus:border-[#1877F2] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddVideoUrl}
                    className="rounded-md bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166FE5]"
                  >
                    Import Video
                  </button>
                </div>
              )}

              {/* Media Grid OR Empty State (Screenshots 5 & 7!) */}
              <div className="mt-3 flex-1 overflow-y-auto rounded-lg border border-[#E4E6EB] bg-white p-3">
                {filteredAssets.length === 0 ? (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
                    <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-xl bg-[#F0F2F5] text-[#CBD5E1]">
                      <ImageIcon className="h-9 w-9" />
                    </div>
                    <h4 className="text-[15px] font-bold text-[#1C1E21]">
                      No {mediaTab === 'video' ? 'videos' : 'images'} match your search
                    </h4>
                    <p className="mt-1 max-w-md text-[12px] text-[#65676B]">
                      We couldn't find any {mediaTab === 'video' ? 'videos' : 'images'} that match your search. Try adjusting your filters or switch source to Page {mediaTab === 'video' ? 'videos' : 'images'}.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceFilter('page');
                        setSearchTerm('');
                        setOrientationFilter('all');
                      }}
                      className="canva-wave-btn meta-blink-target relative mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white"
                    >
                      <span>View Page {mediaTab === 'video' ? 'videos' : 'images'}</span>
                      <ModalBlinkBadge
                        label={L('এখানে ক্লিক করুন', 'यहाँ क्लिक करें', 'Click here')}
                        position="bottom"
                      />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                    {filteredAssets.map((asset, idx) => {
                      const selectedIdx = selectedMediaIds.indexOf(asset.id);
                      const isSelected = selectedIdx !== -1;
                      const highlightFirstTile = needsMediaSelect && idx === 0;
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => toggleMediaSelect(asset.id)}
                          className={`group relative overflow-visible rounded-md border-2 text-left transition-all ${
                            asset.aspect === '1:1' ? 'aspect-square' : 'aspect-[9/14]'
                          } ${
                            isSelected
                              ? 'border-[#1877F2] ring-2 ring-[#1877F2]/30'
                              : highlightFirstTile
                                ? 'meta-blink-target border-[#0EA5E9] ring-2 ring-[#10B981]/50'
                                : 'border-[#E4E6EB] hover:border-[#1877F2]/60'
                          }`}
                        >
                          <div className="h-full w-full overflow-hidden rounded-[4px]">
                          {asset.imageUrl ? (
                            <img
                              src={asset.imageUrl}
                              alt={asset.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div
                              className={`flex h-full w-full flex-col justify-between bg-gradient-to-br p-2 text-white ${asset.gradient}`}
                            >
                              <div className="text-[8.5px] font-bold uppercase tracking-wide text-white/75">
                                {asset.subLabel}
                              </div>
                              <div className="rounded bg-black/45 px-1.5 py-1 text-[9.5px] font-bold leading-snug backdrop-blur-[1px]">
                                {asset.overlayCaption}
                              </div>
                            </div>
                          )}
                          </div>

                          {/* Bottom-left Play icon matching Screenshot 7 */}
                          {asset.type === 'video' && (
                            <span className="absolute bottom-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded bg-white text-[#1C1E21] shadow">
                              <Play className="h-2.5 w-2.5 fill-current" />
                            </span>
                          )}

                          {asset.duration && (
                            <span className="absolute right-1.5 bottom-1.5 rounded bg-black/65 px-1 py-0.5 text-[9px] font-bold text-white">
                              {asset.duration}
                            </span>
                          )}

                          {/* Selection badge */}
                          <span
                            className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-bold transition-colors ${
                              isSelected
                                ? 'border-[#1877F2] bg-[#1877F2] text-white'
                                : 'border-white/90 bg-black/30 text-transparent group-hover:bg-black/45'
                            }`}
                          >
                            {isSelected ? selectedIdx + 1 : ''}
                          </span>
                          {highlightFirstTile && (
                            <ModalBlinkBadge
                              label={L('১টি সিলেক্ট', '1 चुनें', 'Select this')}
                              position="bottom"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: TEXT (Screenshots 8 & 9!) */}
          {modalStep === 'text' && (
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7">
              <div className="max-w-4xl">
                <h3 className="text-[14px] font-bold text-[#1C1E21]">Text</h3>
                <p className="mt-0.5 text-[12px] text-[#4B5563]">
                  Add multiple text options and we'll personalize variations to different audiences.
                </p>

                {/* Primary text (X of 5) + Partially optimized badge (Screenshot 9!) */}
                <div className="mt-5">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                      <span>
                        Primary text{primaryTexts.length > 1 ? ` (${primaryTexts.length} of 5)` : ''}
                      </span>
                      <Info className="h-3.5 w-3.5 text-[#65676B]" />
                    </div>
                    <div className="flex items-center gap-2">
                      {filledPrimaryCount >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#F0F2F5] px-2 py-0.5 text-[11px] font-semibold text-[#1C1E21]">
                          <Info className="h-3 w-3 text-[#4B5563]" />
                          <span>{filledPrimaryCount >= 5 ? 'Optimized' : 'Partially optimized'}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setPrimaryTexts([
                            activeAd.primaryText,
                            `Quick update: ${activeAd.headline}. Send us a message now for full details.`,
                          ])
                        }
                        className={`relative inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold ${
                          needsFillCopy
                            ? 'canva-wave-btn meta-blink-target rounded-full text-white'
                            : 'border border-[#1877F2]/40 bg-[#E7F3FF] text-[#1877F2] hover:bg-[#1877F2] hover:text-white'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>Fill strategy copy</span>
                        {needsFillCopy && (
                          <ModalBlinkBadge
                            label={L('এখানে ক্লিক', 'यहाँ क्लिक', 'Click here')}
                            position="left"
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {primaryTexts.map((txt, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        {primaryTexts.length === 1 ? (
                          <textarea
                            rows={3}
                            value={txt}
                            onChange={(e) => {
                              const next = [...primaryTexts];
                              next[idx] = e.target.value;
                              setPrimaryTexts(next);
                            }}
                            placeholder="Tell people what your ad is about"
                            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#1C1E21] placeholder:text-[#8D949E] focus:border-[#1877F2] focus:outline-none"
                          />
                        ) : (
                          <input
                            type="text"
                            value={txt}
                            onChange={(e) => {
                              const next = [...primaryTexts];
                              next[idx] = e.target.value;
                              setPrimaryTexts(next);
                            }}
                            placeholder={`Primary text option ${idx + 1}`}
                            className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#1C1E21] placeholder:text-[#8D949E] focus:border-[#1877F2] focus:outline-none"
                          />
                        )}
                        {primaryTexts.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPrimaryTexts((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove text option"
                            className="mt-1.5 rounded p-1 text-[#4B5563] hover:bg-[#F2F4F7]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {primaryTexts.length < 5 && (
                    <button
                      type="button"
                      onClick={() => setPrimaryTexts((prev) => [...prev, ''])}
                      className={`relative mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold ${
                        needsSecondText
                          ? 'canva-wave-btn meta-blink-target rounded-full text-white'
                          : 'rounded-md border border-[#CBD5E1] bg-white font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add text option</span>
                      {needsSecondText && (
                        <ModalBlinkBadge
                          label={L('২য় অপশন যোগ করুন', 'दूसरा ऑप्शन जोड़ें', 'Add 2nd option')}
                          position="right"
                        />
                      )}
                    </button>
                  )}
                </div>

                {/* Headline */}
                <div className="mt-5">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                      <span>Headline</span>
                      <Info className="h-3.5 w-3.5 text-[#65676B]" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeadlines([activeAd.headline])}
                      className={`relative inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold ${
                        needsHeadline
                          ? 'canva-wave-btn meta-blink-target rounded-full text-white'
                          : 'rounded border border-[#1877F2]/40 bg-[#E7F3FF] text-[#1877F2] hover:bg-[#1877F2] hover:text-white'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Fill headline</span>
                      {needsHeadline && (
                        <ModalBlinkBadge
                          label={L('এখানে ক্লিক', 'यहाँ क्लिक', 'Click here')}
                          position="left"
                        />
                      )}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {headlines.map((hl, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={hl}
                          onChange={(e) => {
                            const next = [...headlines];
                            next[idx] = e.target.value;
                            setHeadlines(next);
                          }}
                          placeholder="Write a short headline"
                          className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#1C1E21] placeholder:text-[#8D949E] focus:border-[#1877F2] focus:outline-none"
                        />
                        {headlines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setHeadlines((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove headline"
                            className="rounded p-1 text-[#4B5563] hover:bg-[#F2F4F7]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {headlines.length < 5 && headlines.some((h) => h.trim()) && (
                    <button
                      type="button"
                      onClick={() => setHeadlines((prev) => [...prev, ''])}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add headline option</span>
                    </button>
                  )}
                </div>

                {/* Call to action dropdown */}
                <div className="mt-5 max-w-sm">
                  <div className="mb-1.5 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1C1E21]">
                    <span>Call to action</span>
                    <Info className="h-3.5 w-3.5 text-[#65676B]" />
                  </div>
                  <div className="relative">
                    <select
                      value={callToAction}
                      onChange={(e) => setCallToAction(e.target.value)}
                      className="w-full appearance-none rounded-md border border-[#CBD5E1] bg-white py-2 pr-9 pl-3 text-[13px] text-[#1C1E21] focus:border-[#1877F2] focus:outline-none"
                    >
                      {CTA_OPTIONS.map((cta) => (
                        <option key={cta} value={cta}>
                          {cta}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-[#4B5563]" />
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#65676B]">
                    People who see your ad will be able to interact directly with your Page.
                  </p>
                </div>

                {/* Exact Meta Callout Box (Screenshots 8 & 9!) */}
                <div className="mt-4 max-w-sm rounded-lg border border-[#E4E6EB] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#4B5563]" />
                    <div className="text-[12px] leading-relaxed text-[#4B5563]">
                      <div className="font-bold text-[#1C1E21]">
                        &ldquo;See details&rdquo; is the default call to action text
                      </div>
                      <p className="mt-1">
                        &ldquo;See details&rdquo; drives up to 2.3% in higher CVR compared to &ldquo;Learn more&rdquo;. You can still choose &ldquo;Learn more&rdquo; or another option.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: CREATIVE GENERATION (Screenshot 10!) */}
          {modalStep === 'generation' && (
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold text-[#1C1E21]">
                  Advantage+ creative image generation
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[#F0F2F5] px-2 py-0.5 text-[11px] font-semibold text-[#4B5563]">
                  <Sparkles className="h-3 w-3 text-[#7C3AED]" />
                  <span>Meta AI</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAiTerms((v) => !v)}
                  className="text-[12px] font-medium text-[#1877F2] hover:underline"
                >
                  View terms
                </button>
              </div>

              {showAiTerms && (
                <div className="mt-2 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-2 text-[11.5px] text-[#0C4A6E]">
                  Generated companion images are optional variants previewed inside Ads Manager before publishing. Always double-check text accuracy before launching.
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAiVariantSeed((s) => s + 1);
                    setSelectedAiImageIds([]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Generate new images</span>
                </button>

                <label
                  className={`relative inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold ${
                    genNeedsPick
                      ? 'meta-blink-target border border-[#0EA5E9] bg-[#ECFEFF] text-[#0E7490]'
                      : 'text-[#1C1E21]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={allAiSelected}
                    onChange={handleToggleAllAi}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#1877F2]"
                  />
                  <span>Select all</span>
                  {genNeedsPick && (
                    <ModalBlinkBadge
                      label={L('সবগুলো বাছতে পারেন', 'सभी चुन सकते हैं', 'Optional: Pick all')}
                      position="left"
                    />
                  )}
                </label>
              </div>

              <div className="mt-5 text-center">
                <h4 className="text-[15px] font-bold text-[#1C1E21]">
                  Adding companion images to your video could reach more of your audience and boost conversion rates
                </h4>
                <p className="mt-1 text-[12px] text-[#65676B]">
                  These variants will be served alongside your video to audiences who may engage more with images
                </p>
              </div>

              {/* 3 Selectable Companion Image Cards */}
              <div className="mx-auto mt-5 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-3">
                {aiCompanionCards.map((card) => {
                  const checked = selectedAiImageIds.includes(card.id);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => toggleAiCard(card.id)}
                      className="group text-left"
                    >
                      <div
                        className={`overflow-hidden rounded-lg border-2 transition-all ${
                          checked
                            ? 'border-[#1877F2] ring-2 ring-[#1877F2]/25'
                            : 'border-[#E4E6EB] hover:border-[#1877F2]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between bg-white px-2.5 py-2">
                          <span
                            className={`flex h-4.5 w-4.5 items-center justify-center rounded border ${
                              checked
                                ? 'border-[#1877F2] bg-[#1877F2] text-white'
                                : 'border-[#8D949E] bg-white'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <span className="text-[10px] font-bold text-[#65676B]">AI Variant</span>
                        </div>
                        <div
                          className={`flex aspect-[4/5] flex-col justify-between bg-gradient-to-br p-4 text-white ${card.gradient}`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className="rounded px-2 py-0.5 text-[9px] font-extrabold text-[#0F172A]"
                              style={{ backgroundColor: card.accent }}
                            >
                              {card.kicker}
                            </span>
                            <Sparkles className="h-4 w-4 text-white/80" />
                          </div>
                          <div>
                            <div className="text-[17px] leading-tight font-extrabold tracking-tight">
                              {card.headline}
                            </div>
                            <ul className="mt-2.5 space-y-1 text-[10.5px] font-medium text-white/90">
                              {card.bullets.map((b) => (
                                <li key={b} className="flex items-center gap-1.5">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: card.accent }}
                                  />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                            <div className="mt-3 rounded-md bg-white/15 px-2.5 py-1.5 text-center text-[10.5px] font-bold backdrop-blur-[2px]">
                              {callToAction} →
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 truncate text-[12.5px] font-medium text-[#1C1E21]">
                        {card.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: ENHANCEMENTS (Screenshot 11!) */}
          {modalStep === 'enhancements' && (
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7">
              <div>
                <h3 className="text-[14px] font-bold text-[#1C1E21]">
                  Advantage+ creative enhancements
                </h3>
                <p className="mt-0.5 text-[12px] text-[#4B5563]">
                  By using AI creative enhancements, you agree to the{' '}
                  <span className="font-medium text-[#1877F2]">Ad Creative Generative AI Terms</span>.
                </p>
              </div>

              {/* Filter Pills */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'review', label: 'For review (1)', icon: Eye },
                    { id: 'media', label: 'Media (1)', icon: ImageIcon },
                    { id: 'text', label: 'Text (1)', icon: Type },
                  ] as const
                ).map((pill) => {
                  const Icon = pill.icon;
                  const active = enhancementTab === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setEnhancementTab(pill.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#E7F3FF] text-[#1877F2]'
                          : 'bg-transparent text-[#4B5563] hover:bg-[#F2F4F7]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{pill.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <h4 className="mb-2.5 text-[13px] font-bold text-[#1C1E21]">
                  {enhancementTab === 'review'
                    ? 'For review'
                    : enhancementTab === 'media'
                      ? 'Media enhancements'
                      : 'Text enhancements'}
                </h4>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {enhancementTab === 'review' && (
                    <div className="rounded-xl border border-[#E4E6EB] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEnhancements((e) => ({
                              ...e,
                              addDetailsToLayout: !e.addDetailsToLayout,
                            }))
                          }
                          aria-label="Toggle Add details to ad layout"
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                            enhancements.addDetailsToLayout ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                              enhancements.addDetailsToLayout ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className="text-[12.5px] font-bold text-[#1C1E21]">
                          Add details to ad layout
                        </span>
                        <Info className="h-3.5 w-3.5 text-[#65676B]" />
                      </div>
                      <span className="mt-2 inline-block rounded bg-[#F0F2F5] px-2 py-0.5 text-[10.5px] font-semibold text-[#4B5563]">
                        On by default
                      </span>
                      {/* Authentic Meta wireframe illustration matching Screenshot 11 */}
                      <div className="mt-3 rounded-lg bg-[#EBF5FF] p-3">
                        <div className="mx-auto max-w-[170px] rounded-md border border-[#CFE2FF] bg-white p-2 shadow-2xs">
                          <div className="mb-2 flex items-center gap-1">
                            <span className="h-2.5 w-2.5 rounded-full bg-[#DCEAFF]" />
                            <span className="h-2 w-16 rounded bg-[#EBF5FF]" />
                          </div>
                          <div className="relative flex aspect-[4/4] items-end justify-center overflow-hidden rounded bg-[#CFE5FF]">
                            <div className="h-0 w-0 border-r-[48px] border-b-[64px] border-l-[48px] border-r-transparent border-b-[#9CC7FA] border-l-transparent" />
                            <div className="absolute right-2 bottom-2 h-8 w-8 rounded-full bg-[#B5D7FF]" />
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-1.5">
                            <span className="h-5 w-5 rounded bg-[#9CC7FA]" />
                            <span className="h-2 flex-1 rounded bg-[#DCEAFF]" />
                            <span className="h-4 w-9 rounded bg-[#1877F2]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {enhancementTab === 'media' && (
                    <div className="rounded-xl border border-[#E4E6EB] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEnhancements((e) => ({
                              ...e,
                              standardVisuals: !e.standardVisuals,
                            }))
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                            enhancements.standardVisuals ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                              enhancements.standardVisuals ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className="text-[12.5px] font-bold text-[#1C1E21]">
                          Visual touch-ups & brightness
                        </span>
                      </div>
                      <p className="mt-2 text-[11.5px] text-[#65676B]">
                        Automatically adjusts framing, brightness, and contrast per placement.
                      </p>
                    </div>
                  )}

                  {enhancementTab === 'text' && (
                    <div className="rounded-xl border border-[#E4E6EB] bg-white p-3.5 shadow-2xs">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEnhancements((e) => ({
                              ...e,
                              textImprovements: !e.textImprovements,
                            }))
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                            enhancements.textImprovements ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                              enhancements.textImprovements ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <span className="text-[12.5px] font-bold text-[#1C1E21]">
                          Text improvements
                        </span>
                      </div>
                      <p className="mt-2 text-[11.5px] text-[#65676B]">
                        Tests your headline and primary text combinations to lift click-through rate.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: TRANSLATION */}
          {modalStep === 'translation' && (
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-7">
              <div className="max-w-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-[14px] font-bold text-[#1C1E21]">
                    <Languages className="h-4 w-4 text-[#1877F2]" />
                    <span>Automatic Translation</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTranslationsEnabled((v) => !v)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      translationsEnabled ? 'bg-[#1877F2]' : 'bg-[#BCC0C4]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                        translationsEnabled ? 'translate-x-4.5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                <p className="mt-1 text-[12px] text-[#4B5563]">
                  Reach people in their preferred language without creating duplicate ads.
                </p>

                <div className="mt-4 space-y-2">
                  {['English', 'Bengali', 'Hindi', 'Spanish'].map((lang) => {
                    const checked = translatedLanguages.includes(lang);
                    return (
                      <label
                        key={lang}
                        className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E4E6EB] bg-white px-3.5 py-2.5 text-[12.5px] hover:bg-[#F7F8FA]"
                      >
                        <span className="inline-flex items-center gap-2 font-medium text-[#1C1E21]">
                          <Globe className="h-4 w-4 text-[#65676B]" />
                          <span>{lang}</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setTranslatedLanguages((prev) =>
                              prev.includes(lang)
                                ? prev.filter((x) => x !== lang)
                                : [...prev, lang]
                            )
                          }
                          className="h-4 w-4 rounded border-[#CBD5E1] text-[#1877F2]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Modal Footer (Exact match to Screenshots 5, 7, 8, 9, 10, 11!) */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EB] bg-white px-4 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
            {(modalStep === 'media' || modalStep === 'generation') && (
              <>
                <div className="flex items-center gap-2.5">
                  <div>
                    <div className="font-bold text-[#1C1E21]">
                      {selectedMediaItems.length} selected
                    </div>
                    <div className="text-[10.5px] text-[#65676B]">Media from you</div>
                  </div>
                  {selectedMediaItems.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className={`relative h-9 w-7 overflow-hidden rounded border border-[#CBD5E1] bg-gradient-to-br ${item.gradient}`}
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="h-7 w-px bg-[#E4E6EB]" />

                <div className="flex items-center gap-2">
                  <div>
                    <div className="font-bold text-[#1C1E21]">
                      {selectedAiImageIds.length} selected
                    </div>
                    <div className="text-[10.5px] text-[#65676B]">Image from AI</div>
                  </div>
                  {modalStep === 'generation' &&
                    [0, 1, 2].map((slot) => (
                      <div
                        key={slot}
                        className={`flex h-9 w-7 items-center justify-center rounded border ${
                          selectedAiImageIds[slot]
                            ? 'border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                            : 'border-[#E4E6EB] bg-[#F7F8FA] text-[#8D949E]'
                        }`}
                      >
                        {selectedAiImageIds[slot] ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {modalStep === 'generation' && (
              <div className="mr-1 hidden items-center gap-1 sm:flex">
                <button
                  type="button"
                  onClick={() => setAiFeedback('up')}
                  aria-label="Thumbs up"
                  className={`rounded p-1.5 ${
                    aiFeedback === 'up' ? 'bg-[#E6F4EA] text-[#0A7A3A]' : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAiFeedback('down')}
                  aria-label="Thumbs down"
                  className={`rounded p-1.5 ${
                    aiFeedback === 'down' ? 'bg-[#FEE2E2] text-[#B91C1C]' : 'text-[#4B5563] hover:bg-[#F2F4F7]'
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#CBD5E1] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#1C1E21] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={modalStep === 'media' && selectedMediaItems.length === 0}
              onClick={goNextStep}
              className={`relative rounded-full px-5 py-1.5 text-[12px] font-bold text-white transition-all ${
                modalStep === 'media' && selectedMediaItems.length === 0
                  ? 'cursor-not-allowed bg-[#B8D7FA]'
                  : isBottomCtaHighlighted
                    ? 'canva-wave-btn meta-blink-target'
                    : 'bg-[#1877F2] hover:bg-[#166FE5]'
              }`}
            >
              {modalStep === 'enhancements' || modalStep === 'translation' ? 'Done' : 'Next'}
              {isBottomCtaHighlighted && (
                <ModalBlinkBadge
                  label={
                    modalStep === 'enhancements' || modalStep === 'translation'
                      ? L('শেষ করুন: Done', 'पूरा करें: Done', 'Click Done')
                      : L('পরবর্তী: Next →', 'अगला: Next →', 'Click Next →')
                  }
                  position="top"
                />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
