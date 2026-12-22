import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Repeat,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AdCopyLanguage,
  BusinessGoal,
  BusinessProfile,
  CurrencyCode,
  GuideLanguage,
  SavedCampaignRecord,
} from '../types/campaign';
import { BUSINESS_PRESETS, tr } from '../data/presets';
import {
  ASPECT_RATIO_OPTIONS,
  BUDGET_STRATEGIES,
  CONTENT_STRATEGIES,
  DEFAULT_STRATEGY_SELECTION,
  RETARGETING_LAYERS,
  type AdAspectRatioId,
  type RetargetingLayerId,
  type StrategySelection,
} from '../data/marketingStrategies';
import { RobotAvatarFace } from './RobotAvatarFace';
import { LanguageSelector } from './LanguageSelector';
import { FOREIGN_LANGUAGES, INDIAN_LANGUAGES, SUPPORTED_LANGUAGES } from '../data/languages';
import { appendVoiceText, useVoiceTyping } from '../hooks/useVoiceTyping';
import { safeParseJsonResponse } from '../utils/safeFetchJson';
import { normalizeStrategySelection } from '../utils/normalizePlan';

interface BusinessIntakeFormProps {
  initialProfile: BusinessProfile;
  onChangeProfile?: (profile: BusinessProfile) => void;
  guideLanguage: GuideLanguage;
  onGuideLanguageChange: (lang: GuideLanguage) => void;
  onGenerate: (profile: BusinessProfile) => Promise<void>;
  isGenerating: boolean;
  errorMessage: string | null;
  savedCampaigns: SavedCampaignRecord[];
  onLoadSaved: (record: SavedCampaignRecord) => void;
  onOpenSavedPublish?: (record: SavedCampaignRecord) => void;
  onDeleteSaved: (id: string) => void;
}

const GOAL_OPTIONS: Array<{
  id: BusinessGoal;
  labelBn: string;
  labelHi: string;
  labelEn: string;
  metaTarget: string;
  icon: typeof Target;
}> = [
  { id: 'leads', labelBn: 'লিড / ফর্ম / কল পাওয়া', labelHi: 'लीड / फॉर्म / कॉल पाना', labelEn: 'Get Leads & Calls', metaTarget: 'Leads', icon: Target },
  { id: 'sales', labelBn: 'প্রোডাক্ট বিক্রি করা', labelHi: 'प्रोडक्ट बेचना (Sales)', labelEn: 'Product Sales', metaTarget: 'Sales', icon: ShoppingBag },
  { id: 'messages', labelBn: 'WhatsApp / মেসেজ পাওয়া', labelHi: 'WhatsApp / मैसेज पाना', labelEn: 'WhatsApp / Messages', metaTarget: 'Engagement', icon: MessageSquare },
  { id: 'traffic', labelBn: 'ওয়েবসাইট ভিজিটর আনা', labelHi: 'वेबसाइट विज़िटर लाना', labelEn: 'Website Traffic', metaTarget: 'Traffic', icon: Globe },
  { id: 'awareness', labelBn: 'ব্র্যান্ড প্রচার ও রিচ', labelHi: 'ब्रांड प्रचार और रीच', labelEn: 'Brand Awareness', metaTarget: 'Awareness', icon: Megaphone },
  { id: 'app_installs', labelBn: 'অ্যাপ ইনস্টল বাড়ানো', labelHi: 'ऐप इंस्टॉल बढ़ाना', labelEn: 'App Installs', metaTarget: 'App promotion', icon: Smartphone },
];

export function BusinessIntakeForm({
  initialProfile,
  onChangeProfile,
  guideLanguage,
  onGuideLanguageChange,
  onGenerate,
  isGenerating,
  errorMessage,
  savedCampaigns,
  onLoadSaved,
  onOpenSavedPublish,
  onDeleteSaved,
}: BusinessIntakeFormProps) {
  const [form, setForm] = useState<BusinessProfile>(initialProfile);
  const formRef = useRef<BusinessProfile>(initialProfile);
  const [voiceField, setVoiceField] = useState<keyof BusinessProfile | null>(null);
  const [strategyOpen, setStrategyOpen] = useState(false);
  const [isRecommendingStrategy, setIsRecommendingStrategy] = useState(false);
  const [strategyRecError, setStrategyRecError] = useState<string | null>(null);
  const voiceTyping = useVoiceTyping();
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  useEffect(() => {
    formRef.current = initialProfile;
    setForm(initialProfile);
  }, [initialProfile]);

  const strategy: StrategySelection = normalizeStrategySelection(form.strategySelection);
  const isAiAutoMode = strategy.mode !== 'manual';

  const updateField = <K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) => {
    const next = { ...formRef.current, [key]: value };
    formRef.current = next;
    setForm(next);
    onChangeProfile?.(next);
  };

  const updateStrategy = (patch: Partial<StrategySelection>, markManual = true) => {
    const current = normalizeStrategySelection(formRef.current.strategySelection);
    updateField(
      'strategySelection',
      normalizeStrategySelection({
        ...current,
        ...patch,
        mode: markManual ? 'manual' : (patch.mode ?? current.mode ?? 'ai_auto'),
      })
    );
  };

  const handleAiRecommendStrategy = async () => {
    const current = formRef.current;
    if (!current.productOrService.trim() && !current.companyName.trim()) {
      setStrategyRecError(
        L(
          'আগে উপরে আপনার কোম্পানি বা প্রোডাক্ট/সার্ভিসের নাম লিখুন, তাহলে AI আপনার ব্যবসার জন্য সেরা স্ট্র্যাটেজি বেছে দেবে।',
          'पहले ऊपर कंपनी या प्रोडक्ट/सर्विस लिखें, ताकि AI आपके बिज़नेस के लिए बेस्ट स्ट्रैटेजी चुन सके।',
          'Enter your company or product/service above first so AI can pick the best strategy.'
        )
      );
      return;
    }
    setIsRecommendingStrategy(true);
    setStrategyRecError(null);
    try {
      const response = await fetch('/api/agent/recommend-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...current, guideLanguage }),
      });
      const parsed = await safeParseJsonResponse<{ recommendation?: StrategySelection }>(
        response,
        'Could not recommend strategy right now.'
      );
      if (!parsed.ok || !parsed.data?.recommendation) {
        throw new Error(parsed.error || 'Could not recommend strategy right now.');
      }
      updateField('strategySelection', normalizeStrategySelection(parsed.data.recommendation));
    } catch (err) {
      setStrategyRecError(
        err instanceof Error ? err.message : 'Could not recommend strategy right now.'
      );
    } finally {
      setIsRecommendingStrategy(false);
    }
  };

  const toggleAspectRatio = (id: AdAspectRatioId) => {
    const exists = strategy.aspectRatios.includes(id);
    const next = exists
      ? strategy.aspectRatios.length > 1
        ? strategy.aspectRatios.filter((r) => r !== id)
        : strategy.aspectRatios
      : [...strategy.aspectRatios, id];
    updateStrategy({ aspectRatios: next }, true);
  };

  const toggleRetargetingLayer = (id: RetargetingLayerId) => {
    const exists = strategy.retargetingLayers.includes(id);
    const next = exists
      ? strategy.retargetingLayers.filter((r) => r !== id)
      : [...strategy.retargetingLayers, id];
    updateStrategy({ retargetingLayers: next }, true);
  };

  const applyPreset = (presetProfile: BusinessProfile) => {
    const next = {
      ...presetProfile,
      guideLanguage,
      strategySelection: {
        ...DEFAULT_STRATEGY_SELECTION,
        mode: 'ai_auto' as const,
      },
    };
    formRef.current = next;
    setForm(next);
    onChangeProfile?.(next);
  };

  const micPressStartRef = useRef<number | null>(null);

  const startVoiceForField = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation',
    holdMode: boolean
  ) => {
    const baseText = String(formRef.current[field] || '').trim();
    setVoiceField(field);
    voiceTyping.startListening({
      language: guideLanguage,
      holdMode,
      onInterim: (interim) => {
        const nextVal = appendVoiceText(baseText, interim);
        const next = { ...formRef.current, [field]: nextVal };
        formRef.current = next;
        setForm(next);
        onChangeProfile?.(next);
      },
      onFinal: (transcript) => {
        setVoiceField(null);
        const nextVal = appendVoiceText(baseText, transcript);
        const next = { ...formRef.current, [field]: nextVal };
        formRef.current = next;
        setForm(next);
        onChangeProfile?.(next);
      },
      onCancel: () => {
        setVoiceField(null);
      },
    });
  };

  const handleFieldMicPointerDown = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation'
  ) => {
    if (voiceTyping.isListening && voiceField === field) {
      micPressStartRef.current = null;
      voiceTyping.stopListening();
      setVoiceField(null);
      return;
    }
    micPressStartRef.current = Date.now();
    startVoiceForField(field, true);
  };

  const handleFieldMicPointerUp = () => {
    const startedAt = micPressStartRef.current;
    if (startedAt === null) return;
    micPressStartRef.current = null;
    const heldMs = Date.now() - startedAt;
    if (heldMs >= 420) {
      voiceTyping.stopListening();
    } else {
      voiceTyping.setHoldMode(false);
    }
  };

  const renderFieldMicButton = (
    field: 'companyName' | 'productOrService' | 'keyOffer' | 'targetAudience' | 'targetLocation'
  ) => {
    const active = voiceTyping.isListening && voiceField === field;
    const busy = voiceTyping.isTranscribing && voiceField === field;
    return (
      <button
        type="button"
        onPointerDown={() => handleFieldMicPointerDown(field)}
        onPointerUp={handleFieldMicPointerUp}
        onPointerCancel={handleFieldMicPointerUp}
        title={L('ক্লিক করে বা চেপে ধরে মুখে বলুন', 'क्लिक करके या दबाए रखकर बोलें', 'Click or press-and-hold to voice type')}
        className={`ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
          active
            ? 'border-[#34D399] bg-[#10B981]/25 text-[#6EE7B7]'
            : 'border-[#818CF8]/28 bg-[#181447] text-[#C7D2FE] hover:border-[#818CF8] hover:bg-[#6366F1] hover:text-white'
        }`}
      >
        {busy ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : active ? (
          <MicOff className="h-3 w-3" />
        ) : (
          <Mic className="h-3 w-3" />
        )}
        <span>{active ? L('শুনছি...', 'सुन रहा...', 'Listening') : L('বলুন', 'बोलें', 'Voice')}</span>
      </button>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyName.trim() || !form.productOrService.trim()) return;
    await onGenerate({ ...form, guideLanguage });
  };

  const howItWorksSteps =
    guideLanguage === 'bn'
      ? [
          'আসল Meta Ads Manager-এর মতো হুবহু ড্যাশবোর্ডে "+ Create" থেকে শুরু করে "Publish" পর্যন্ত প্রতিটি স্ক্রিন দেখানো হবে।',
          'কোন Objective সিলেক্ট করবেন, কী নাম দেবেন, কোন Location ও Interest বসাবেন—সব এজেন্ট আগে থেকেই তৈরি করে দেবে।',
          'প্রতিটি ঘরের পাশে "কপি করুন" বাটন থাকবে—ক্লিক করে সরাসরি আপনার আসল Meta Ads-এ পেস্ট করে দিন।',
          'শেষে আপনার অ্যাড Facebook ও Instagram ফিডে কেমন দেখাবে তার লাইভ প্রিভিউ এবং ফাইনাল চেকলিস্ট পাবেন।',
        ]
      : guideLanguage === 'hi'
        ? [
            'असली Meta Ads Manager की तरह डैशबोर्ड में "+ Create" से लेकर "Publish" तक हर स्क्रीन स्टेप-बाय-स्टेप दिखाई जाएगी।',
            'कौन सा Objective चुनना है, क्या नाम लिखना है, कौन सा Location और Interest डालना है—सब एजेंट पहले से तैयार देगा।',
            'हर बॉक्स के पास "कॉपी करें" बटन होगा—यहाँ से कॉपी करके सीधे असली Meta Ads Manager में पेस्ट कर दें।',
            'अंत में Facebook और Instagram फीड पर आपका ऐड कैसा दिखेगा उसका लाइव प्रीव्यू और फाइनल चेकलिस्ट मिलेगी।',
          ]
        : [
            'Walk through an interactive mirror of Meta Ads Manager from "+ Create" all the way to "Publish".',
            'Every screen pre-fills your recommended Objective, Campaign Name, Budget, Audience Interests, and Ad Copy.',
            'Click "Copy" beside any field and paste directly into your real adsmanager.facebook.com tab.',
            'Preview how your ad looks on Facebook & Instagram Feeds, then follow the final launch checklist.',
          ];

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Intro Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#818CF8]/20 pb-5 md:flex-row md:items-end">
        <div className="flex items-start gap-4 max-w-2xl">
          <div className="hidden shrink-0 sm:block">
            <RobotAvatarFace size={58} isThinking={isGenerating} />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#A5B4FC]">
              {L(
                'নতুনদের জন্য ধাপে ধাপে Meta Ads গাইড',
                'नए यूज़र्स के लिए स्टेप-बाय-स्टेप Meta Ads गाइड',
                'Step-by-step Meta Ads Coach for Beginners'
              )}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl [text-wrap:balance]">
              {L(
                'প্রথমে আপনার ব্যবসা সম্পর্কে এজেন্টকে বলুন',
                'पहले अपने बिज़नेस के बारे में एजेंट को बताएं',
                'Tell the Agent about your business first'
              )}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
              {L(
                'আপনার কোম্পানি, প্রোডাক্ট, অডিয়েন্স ও লোকেশন জানালে এজেন্ট আসল Meta Ads Manager-এর মতো হুবহু প্রতিটি ধাপ সাজিয়ে দেবে—কোথায় কী ক্লিক করবেন, কী লিখবেন, সবকিছু এখান থেকে কপি করে আসল Meta Ads-এ পেস্ট করতে পারবেন।',
                'अपनी कंपनी, प्रोडक्ट, ऑडियंस और लोकेशन बताएं—एजेंट असली Meta Ads Manager की तरह हर स्टेप तैयार कर देगा, जहाँ से आप हर चीज़ कॉपी करके सीधे असली Meta Ads में पेस्ट कर सकते हैं।',
                'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.'
              )}
            </p>
          </div>
        </div>

        {/* 13-Language Categorized Switcher (English Default First) */}
        <div className="self-start md:self-auto">
          <LanguageSelector
            value={guideLanguage}
            onChange={(lang) => {
              onGuideLanguageChange(lang);
              updateField('guideLanguage', lang);
            }}
            ariaLabel="Guide language"
          />
        </div>
      </div>

      {/* Quick Presets Row */}
      <div className="mb-6" data-voice-zone="intake-presets">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-semibold text-[#94A3B8]">
            {L(
              'ডেমো উদাহরণ দিয়ে দ্রুত শুরু করুন (১ ক্লিকে ফর্ম পূরণ হবে):',
              'डेमो उदाहरण से जल्दी शुरू करें (1 क्लिक में फॉर्म भर जाएगा):',
              'Quick-fill with a realistic business example:'
            )}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {BUSINESS_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.profile)}
              className="group flex flex-col items-start rounded-xl border border-[#818CF8]/22 bg-[#110E35]/85 px-4 py-3 text-left backdrop-blur-md transition-all hover:border-[#818CF8]/60 hover:bg-[#1A164B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8]"
            >
              <span className="text-sm font-semibold text-[#F8FAFC] group-hover:text-[#C7D2FE]">
                {L(preset.labelBn, preset.labelHi, preset.labelEn)}
              </span>
              <span className="mt-1 text-xs text-[#94A3B8]">
                {L(preset.subtitleBn, preset.subtitleHi, preset.subtitleEn)}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Main Intake Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 shadow-[0_16px_48px_rgba(4,2,20,0.55)] backdrop-blur-md sm:p-6 lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Company Name */}
            <div data-voice-zone="intake-company">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <Building2 className="h-3.5 w-3.5 text-[#A5B4FC]" />
                <span>{L('কোম্পানি বা ব্যবসার নাম *', 'कंपनी या बिज़नेस का नाम *', 'Company / Brand Name *')}</span>
                {renderFieldMicButton('companyName')}
              </label>
              <input
                type="text"
                required
                value={form.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder={L(
                  'যেমন: জবওয়ালা, আরণ্যক বুটিক...',
                  'जैसे: Jobwala, Aranyak Boutique...',
                  'e.g. Jobwala, Aranyak Boutique...'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Facebook Page Name */}
            <div data-voice-zone="intake-page">
              <label className="mb-1.5 block text-xs font-semibold text-[#E2E8F0]">
                {L('আপনার Facebook পেজের নাম', 'आपके Facebook पेज का नाम', 'Your Facebook Page Name')}
              </label>
              <input
                type="text"
                value={form.facebookPageName}
                onChange={(e) => updateField('facebookPageName', e.target.value)}
                placeholder={L(
                  'যেমন: জবওয়ালা (অ্যাড প্রিভিউতে দেখাবে)',
                  'जैसे: आपका ऑफिशियल Facebook पेज',
                  'e.g. Your Official Facebook Page'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Product / Service */}
            <div className="sm:col-span-2" data-voice-zone="intake-product">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <span>
                  {L(
                    'আপনার প্রোডাক্ট বা সার্ভিস কী? *',
                    'आपका प्रोडक्ट या सर्विस क्या है? *',
                    'What product or service are you promoting? *'
                  )}
                </span>
                {renderFieldMicButton('productOrService')}
              </label>
              <textarea
                required
                rows={3}
                value={form.productOrService}
                onChange={(e) => updateField('productOrService', e.target.value)}
                placeholder={L(
                  'সংক্ষেপে লিখুন বা "বলুন" ক্লিক করে মুখে বলুন আপনি কী বিক্রি করছেন বা কী সার্ভিস দিচ্ছেন...',
                  'संक्षेप में लिखें या "बोलें" पर क्लिक करके बोलें कि आप क्या बेच रहे हैं...',
                  'Briefly describe or voice-type what you sell or offer...'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Key Offer / USP */}
            <div className="sm:col-span-2" data-voice-zone="intake-offer">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <span>
                  {L(
                    'বিশেষ অফার / আকর্ষণ (যদি থাকে)',
                    'खास ऑफर / USP (अगर हो)',
                    'Special Offer / Unique Selling Point (Optional)'
                  )}
                </span>
                {renderFieldMicButton('keyOffer')}
              </label>
              <input
                type="text"
                value={form.keyOffer}
                onChange={(e) => updateField('keyOffer', e.target.value)}
                placeholder={L(
                  'যেমন: ফ্রি রেজিস্ট্রেশন, ২০% ছাড়, ফ্রি হোম ডেলিভারি...',
                  'जैसे: फ्री रजिस्ट्रेशन, 20% छूट, फ्री होम डिलीवरी, फ्री डेमो क्लास...',
                  'e.g. Free consultation, 20% off first order, Free shipping...'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Target Audience */}
            <div data-voice-zone="intake-audience">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <Users className="h-3.5 w-3.5 text-[#A5B4FC]" />
                <span>{L('আপনার টার্গেট অডিয়েন্স কারা?', 'आपकी टारगेट ऑडियंस कौन है?', 'Who is your target audience?')}</span>
                {renderFieldMicButton('targetAudience')}
              </label>
              <input
                type="text"
                value={form.targetAudience}
                onChange={(e) => updateField('targetAudience', e.target.value)}
                placeholder={L(
                  'যেমন: ১৮-৩৫ বছর বয়সী চাকরিপ্রার্থী / কর্মজীবী নারী',
                  'जैसे: 18-35 साल के छात्र, नौकरी खोजने वाले या ग्राहक',
                  'e.g. Graduates aged 20-35, small business owners'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Target Location */}
            <div data-voice-zone="intake-location">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <MapPin className="h-3.5 w-3.5 text-[#A5B4FC]" />
                <span>{L('কোন লোকেশনে অ্যাড চালাবেন?', 'किस लोकेशन में ऐड चलाना है?', 'Target Location (City / Region)')}</span>
                {renderFieldMicButton('targetLocation')}
              </label>
              <input
                type="text"
                value={form.targetLocation}
                onChange={(e) => updateField('targetLocation', e.target.value)}
                placeholder={L(
                  'যেমন: Kolkata, Howrah, West Bengal বা Dhaka',
                  'जैसे: Delhi NCR, Mumbai, Jaipur, Kolkata, India',
                  'e.g. Kolkata, West Bengal or Delhi, India'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Campaign Goal */}
            <div className="sm:col-span-2" data-voice-zone="intake-goal">
              <label className="mb-2 block text-xs font-semibold text-[#E2E8F0]">
                {L(
                  'এই অ্যাড থেকে আপনার মূল লক্ষ্য কী?',
                  'इस ऐड से आपका मुख्य लक्ष्य क्या है?',
                  'What is your main goal for this ad?'
                )}
              </label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {GOAL_OPTIONS.map((goal) => {
                  const Icon = goal.icon;
                  const active = form.goal === goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => updateField('goal', goal.id)}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#818CF8] ${
                        active
                          ? 'border-[#818CF8] bg-[#6366F1]/25 text-white shadow-[0_0_18px_rgba(99,102,241,0.3)]'
                          : 'border-[#818CF8]/22 bg-[#161242]/70 text-[#E2E8F0] hover:border-[#818CF8]/45 hover:bg-[#1E1957]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#C7D2FE]' : 'text-[#818CF8]'}`} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">
                          {L(goal.labelBn, goal.labelHi, goal.labelEn)}
                        </div>
                        <div className={`text-[11px] ${active ? 'text-[#C7D2FE]' : 'text-[#94A3B8]'}`}>
                          {goal.metaTarget}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daily Budget & Currency */}
            <div data-voice-zone="intake-budget">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
                <Wallet className="h-3.5 w-3.5 text-[#A5B4FC]" />
                {L('দৈনিক বাজেট (Daily Budget)', 'रोज़ाना बजट (Daily Budget)', 'Daily Budget')}
              </label>
              <div className="flex gap-2">
                <select
                  value={form.currency}
                  onChange={(e) => updateField('currency', e.target.value as CurrencyCode)}
                  aria-label="Currency"
                  className="rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-2.5 py-2.5 text-sm font-medium text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="NPR">NPR (रू)</option>
                  <option value="BDT">BDT (৳)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="JPY">JPY (¥)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={form.dailyBudget}
                  onChange={(e) => updateField('dailyBudget', Math.max(1, Number(e.target.value) || 0))}
                  className="font-mono-num w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
                />
              </div>
            </div>

            {/* Website or WhatsApp */}
            <div data-voice-zone="intake-website">
              <label className="mb-1.5 block text-xs font-semibold text-[#E2E8F0]">
                {L(
                  'ওয়েবসাইট লিংক বা WhatsApp / ফোন (যদি থাকে)',
                  'वेबसाइट लिंक या WhatsApp / फ़ोन (अगर हो)',
                  'Website URL or WhatsApp / Phone (Optional)'
                )}
              </label>
              <input
                type="text"
                value={form.websiteOrPhone}
                onChange={(e) => updateField('websiteOrPhone', e.target.value)}
                placeholder={L(
                  'না থাকলে ফাঁকা রাখুন (Instant Form সাজেস্ট করবে)',
                  'नहीं है तो खाली छोड़ें (एजेंट Instant Form सुझाएगा)',
                  'Leave blank if no website (Agent will use Instant Form)'
                )}
                className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/30"
              />
            </div>

            {/* Ad Copy Language (All 13 Languages + Multi-Language Ad Support) */}
            <div className="sm:col-span-2 space-y-2.5" data-voice-zone="intake-ad-lang">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="primary-ad-copy-lang"
                  className="block text-xs font-semibold text-[#E2E8F0]"
                >
                  {L(
                    'আপনার অ্যাডের লেখা (Primary Text ও Headline) কোন ভাষায় চান?',
                    'आपके ऐड का टेक्स्ट (Primary Text और Headline) किस भाषा में चाहिए?',
                    'Language for generated Ad Copy (Primary Text & Headline)'
                  )}
                </label>
                <span className="text-[11px] text-[#94A3B8]">
                  {L(
                    '১৩+ ভাষা ও মাল্টিপল ল্যাঙ্গুয়েজ সাপোর্ট',
                    '13+ भाषाएँ और मल्टी-लैंग्वेज सपोर्ट',
                    '13 languages · Multi-language ads supported'
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <select
                    id="primary-ad-copy-lang"
                    value={form.adCopyLanguage}
                    onChange={(e) => updateField('adCopyLanguage', e.target.value as AdCopyLanguage)}
                    className="w-full rounded-lg border border-[#818CF8]/30 bg-[#0B092A] px-3 py-2.5 text-xs font-semibold text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
                  >
                    <optgroup label="International / Foreign Languages" className="bg-[#0B092A]">
                      {FOREIGN_LANGUAGES.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.id === 'en'
                            ? 'English (Default)'
                            : `${lang.nativeLabel} (${lang.englishName})`}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Indian & South Asian Languages" className="bg-[#0B092A]">
                      {INDIAN_LANGUAGES.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.nativeLabel} ({lang.englishName})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Mixed / Bilingual" className="bg-[#0B092A]">
                      <option value="bilingual">Bilingual (Local + English Mix)</option>
                    </optgroup>
                  </select>
                </div>

                {/* Optional extra languages for multi-language campaigns */}
                <div className="sm:col-span-7 rounded-lg border border-[#818CF8]/22 bg-[#0B092A]/85 px-3 py-2">
                  <div className="mb-1.5 text-[11px] font-medium text-[#94A3B8]">
                    {L(
                      'অতিরিক্ত ভাষা যোগ করুন (ঐচ্ছিক — একসাথে একাধিক ভাষায় অ্যাড কপি পেতে):',
                      'अतिरिक्त भाषाएँ जोड़ें (वैकल्पिक — एक साथ कई भाषाओं में ऐड कॉपी के लिए):',
                      'Add extra ad copy languages (Optional — for multi-language campaigns):'
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORTED_LANGUAGES.filter((l) => l.id !== form.adCopyLanguage).map((lang) => {
                      const extras = form.additionalAdLanguages ?? [];
                      const selected = extras.includes(lang.id);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          onClick={() => {
                            const nextExtras = selected
                              ? extras.filter((x) => x !== lang.id)
                              : [...extras, lang.id];
                            updateField('additionalAdLanguages', nextExtras);
                          }}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            selected
                              ? 'border-[#818CF8] bg-[#6366F1]/25 text-white'
                              : 'border-[#818CF8]/20 bg-[#161242]/60 text-[#CBD5E1] hover:border-[#818CF8]/45 hover:text-white'
                          }`}
                        >
                          {selected ? '✓ ' : '+ '}
                          {lang.nativeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* AI-Driven Meta Algorithm Strategy, Aspect Ratios & Retargeting System */}
            <div className="sm:col-span-2 rounded-xl border border-[#818CF8]/32 bg-[#0B092A]/95 overflow-hidden">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-2.5">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#A5B4FC]" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#F8FAFC]">
                      <span>
                        {L(
                          'AI-বাছাই করা Meta অ্যালগরিদম স্ট্র্যাটেজি ও রিটার্গেটিং সিস্টেম',
                          'AI-चुनी गई Meta एल्गोरिदम स्ट्रैटेजी और रीटारगेटिंग सिस्टम',
                          'AI-Selected Meta Algorithm Strategy & Retargeting System'
                        )}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          isAiAutoMode
                            ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                            : 'bg-[#6366F1]/25 text-[#C7D2FE]'
                        }`}
                      >
                        {isAiAutoMode
                          ? L('AI Auto চালু', 'AI Auto चालू', 'AI Auto Active')
                          : L('ম্যানুয়াল কাস্টম', 'मैनुअल कस्टम', 'Manual Custom')}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                      {L(
                        'আপনাকে আলাদা করে স্ট্র্যাটেজি বেছে নিতে হবে না—AI নিজেই আপনার ব্যবসা, প্রোডাক্ট ও বাজেট বিশ্লেষণ করে সেরা কন্টেন্ট, বাজেট, সর্বোচ্চ কতদিন চালাবেন, অ্যাসপেক্ট রেশিও ও রিটার্গেটিং ঠিক করে দেবে।',
                        'आपको खुद स्ट्रैटेजी चुनने की ज़रूरत नहीं—AI आपके बिज़नेस, प्रोडक्ट और बजट के हिसाब से बेस्ट कंटेंट, बजट, मैक्स डेज़, एस्पेक्ट रेशियो और रीटारगेटिंग खुद चुन देगा।',
                        'No guesswork needed—AI analyzes your business, product, and daily budget to choose the optimal content strategy, budget pacing, max run days, aspect ratios, and retargeting layers.'
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRecommendingStrategy}
                    onClick={handleAiRecommendStrategy}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#042F2E] transition-colors hover:bg-[#34D399] disabled:opacity-60 whitespace-nowrap"
                  >
                    {isRecommendingStrategy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{L('AI বিশ্লেষণ করছে...', 'AI चुन रहा है...', 'AI analyzing...')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {strategy.aiRationale
                            ? L('AI দিয়ে আবার বাছুন', 'AI से फिर चुनें', 'Re-run AI Pick')
                            : L('AI দিয়ে সেরা স্ট্র্যাটেজি দেখুন', 'AI से बेस्ट स्ट्रैटेजी चुनें', 'Let AI Pick Now')}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setStrategyOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#818CF8]/30 bg-[#161242] px-2.5 py-1.5 text-[11px] font-semibold text-[#C7D2FE] hover:border-[#818CF8] hover:text-white whitespace-nowrap"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    <span>
                      {strategyOpen
                        ? L('অপশন লুকান', 'छुपाएं', 'Hide Options')
                        : L('সব অপশন দেখুন', 'मैनुअल देखें', 'Customize')}
                    </span>
                    {strategyOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {strategyRecError && (
                <div className="mx-4 mb-3 rounded-md border border-[#F87171]/35 bg-[#EF4444]/15 px-3 py-2 text-[11px] text-[#FCA5A5]">
                  {strategyRecError}
                </div>
              )}

              {/* AI-Picked Recommendation Summary Card (Visible immediately after AI chooses) */}
              {strategy.aiRationale && (
                <div className="mx-4 mb-4 space-y-2.5 rounded-lg border border-[#34D399]/35 bg-[#10B981]/10 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#6EE7B7]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>
                        {L(
                          'আপনার ব্যবসা ও প্রোডাক্টের জন্য AI-র বাছাই করা সেরা স্ট্র্যাটেজি',
                          'आपके बिज़नेस और प्रोडक्ट के लिए AI की चुनी हुई बेस्ट स्ट्रैटेजी',
                          'AI-Recommended Best Strategy for Your Business & Product'
                        )}
                      </span>
                    </div>
                    <span className="font-mono-num rounded bg-[#064E3B] px-2 py-0.5 text-[10px] font-semibold text-[#A7F3D0]">
                      {strategy.aiRationale.recommendedMaxRunDays}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#E2E8F0]">
                    {strategy.aiRationale.whyBestForThisBusiness}
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-md border border-[#818CF8]/22 bg-[#110E35]/85 p-2.5">
                      <div className="text-[10px] font-semibold text-[#A5B4FC]">
                        {L('কন্টেন্ট স্ট্র্যাটেজি', 'कंटेंट स्ट्रैटेजी', 'Content Strategy')}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-white">
                        {(() => {
                          const c = CONTENT_STRATEGIES.find((x) => x.id === strategy.contentStrategy);
                          return c ? L(c.titleBn, c.titleHi, c.titleEn) : strategy.contentStrategy;
                        })()}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                        {strategy.aiRationale.contentReason}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#818CF8]/22 bg-[#110E35]/85 p-2.5">
                      <div className="text-[10px] font-semibold text-[#6EE7B7]">
                        {L('বাজেট ও সময়কাল স্ট্র্যাটেজি', 'बजट व ड्यूरेशन स्ट्रैटेजी', 'Budget & Run Duration')}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-white">
                        {(() => {
                          const b = BUDGET_STRATEGIES.find((x) => x.id === strategy.budgetStrategy);
                          return b ? L(b.titleBn, b.titleHi, b.titleEn) : strategy.budgetStrategy;
                        })()}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                        {strategy.aiRationale.budgetReason}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#818CF8]/22 bg-[#110E35]/85 p-2.5">
                      <div className="text-[10px] font-semibold text-[#C7D2FE]">
                        {L('সেরা অ্যাসপেক্ট রেশিও ও অ্যাড ফরম্যাট', 'बेस्ट एस्पेक्ट रेशियो व फॉर्मेट', 'Best Aspect Ratios & Formats')}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {ASPECT_RATIO_OPTIONS.filter((r) => strategy.aspectRatios.includes(r.id)).map((r) => (
                          <span
                            key={r.id}
                            className="font-mono-num rounded bg-[#1E1B4B] px-1.5 py-0.5 text-[10px] font-semibold text-[#E0E7FF]"
                          >
                            {r.ratio} ({r.pixels})
                          </span>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                        {strategy.aiRationale.formatReason}
                      </p>
                    </div>

                    <div className="rounded-md border border-[#818CF8]/22 bg-[#110E35]/85 p-2.5">
                      <div className="text-[10px] font-semibold text-[#FCD34D]">
                        {L('রিটার্গেটিং ও এক্সক্লুশন সেটআপ', 'रीटारगेटिंग और एक्सक्लूज़न सेटअप', 'Retargeting & Exclusion Setup')}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {RETARGETING_LAYERS.filter((l) => strategy.retargetingLayers.includes(l.id)).map((l) => (
                          <span
                            key={l.id}
                            className="rounded bg-[#451A03]/60 px-1.5 py-0.5 text-[10px] font-semibold text-[#FDE68A]"
                          >
                            {L(l.titleBn, l.titleHi, l.titleEn).split('(')[0].trim()} ({l.window})
                          </span>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                        {strategy.aiRationale.retargetingReason}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {strategyOpen && (
                <div className="space-y-5 border-t border-[#818CF8]/20 p-4">
                  {!isAiAutoMode && (
                    <div className="flex items-center justify-between rounded-md border border-[#818CF8]/25 bg-[#161242] px-3 py-2 text-[11px] text-[#CBD5E1]">
                      <span>
                        {L(
                          'আপনি ম্যানুয়ালি অপশন পরিবর্তন করেছেন। চাইলে আবার AI Auto চালু করতে পারেন।',
                          'आपने मैनुअल विकल्प बदले हैं। चाहें तो फिर से AI Auto चालू कर सकते हैं।',
                          'You are using manual overrides. Switch back to AI Auto anytime.'
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateStrategy({ mode: 'ai_auto' }, false)}
                        className="rounded bg-[#10B981]/20 px-2 py-1 text-[10px] font-semibold text-[#6EE7B7] hover:bg-[#10B981] hover:text-[#042F2E]"
                      >
                        {L('AI Auto চালু করুন', 'AI Auto चालू करें', 'Reset to AI Auto')}
                      </button>
                    </div>
                  )}
                  {/* 1. Content Strategy */}
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#C7D2FE]">
                      <Layers className="h-3.5 w-3.5" />
                      <span>
                        {L(
                          '১. কন্টেন্ট স্ট্র্যাটেজি (মেটার নতুন অ্যালগরিদমে কেন কাজ করে + সর্বোচ্চ কতদিন চালাবেন)',
                          '1. कंटेंट स्ट्रैटेजी (Meta के नए एल्गोरिदम में क्यों काम करती है + मैक्स कितने दिन चलाएं)',
                          '1. Content Strategy (Why it works post-Andromeda + Max Run Duration)'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {CONTENT_STRATEGIES.map((item) => {
                        const active = strategy.contentStrategy === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => updateStrategy({ contentStrategy: item.id })}
                            className={`flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                              active
                                ? 'border-[#818CF8] bg-[#6366F1]/22 text-white'
                                : 'border-[#818CF8]/20 bg-[#110E35]/80 text-[#CBD5E1] hover:border-[#818CF8]/50'
                            }`}
                          >
                            <div className="text-xs font-bold text-[#F8FAFC]">
                              {L(item.titleBn, item.titleHi, item.titleEn)}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                              {L(item.whyItWorksBn, item.whyItWorksHi, item.whyItWorksEn)}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                              <span className="rounded bg-[#1E1B4B] px-2 py-0.5 text-[#A5B4FC]">
                                {item.maxRunDays}
                              </span>
                              <span className="text-[#94A3B8]">
                                {L(item.bestForBn, item.bestForHi, item.bestForEn)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 2. Budget Strategy */}
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#C7D2FE]">
                      <Wallet className="h-3.5 w-3.5" />
                      <span>
                        {L(
                          '২. বাজেট স্ট্র্যাটেজি (ABO / CBO ও সর্বোচ্চ কতদিন চালানো নিরাপদ)',
                          '2. बजट स्ट्रैटेजी (ABO / CBO और कितने दिन चलाना सुरक्षित है)',
                          '2. Budget Strategy (ABO / CBO & Max Run Window)'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                      {BUDGET_STRATEGIES.map((item) => {
                        const active = strategy.budgetStrategy === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => updateStrategy({ budgetStrategy: item.id })}
                            className={`flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                              active
                                ? 'border-[#34D399] bg-[#10B981]/18 text-white'
                                : 'border-[#818CF8]/20 bg-[#110E35]/80 text-[#CBD5E1] hover:border-[#818CF8]/50'
                            }`}
                          >
                            <div className="text-xs font-bold text-[#F8FAFC]">
                              {L(item.titleBn, item.titleHi, item.titleEn)}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                              {L(item.whyItWorksBn, item.whyItWorksHi, item.whyItWorksEn)}
                            </p>
                            <div className="mt-2 rounded bg-[#064E3B]/60 px-2 py-0.5 text-[10px] font-semibold text-[#6EE7B7]">
                              {item.maxRunDays}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Aspect Ratios & Ad Formats */}
                  <div>
                    <div className="mb-2 text-xs font-bold text-[#C7D2FE]">
                      {L(
                        '৩. অ্যাসপেক্ট রেশিও ও কোন ফরম্যাটে কী অ্যাড লাগাবেন (একাধিক বাছুন)',
                        '3. एस्पेक्ट रेशियो और किस फॉर्मेट में कौन सा ऐड लगाएं (एक से ज़्यादा चुनें)',
                        '3. Aspect Ratios & Ad Formats (Multi-Select)'
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {ASPECT_RATIO_OPTIONS.map((opt) => {
                        const checked = strategy.aspectRatios.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => toggleAspectRatio(opt.id)}
                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-left transition-all ${
                              checked
                                ? 'border-[#818CF8] bg-[#6366F1]/20 text-white'
                                : 'border-[#818CF8]/18 bg-[#110E35]/70 text-[#CBD5E1] hover:border-[#818CF8]/45'
                            }`}
                          >
                            <span className="font-mono-num mt-0.5 rounded bg-[#1E1B4B] px-1.5 py-0.5 text-[11px] font-bold text-[#C7D2FE] shrink-0">
                              {opt.ratio}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#F8FAFC]">
                                {L(opt.placementBn, opt.placementHi, opt.placementEn)}
                                <span className="ml-1.5 font-mono-num text-[10px] font-normal text-[#94A3B8]">
                                  ({opt.pixels})
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#CBD5E1]">
                                {L(opt.adTypeBn, opt.adTypeHi, opt.adTypeEn)}
                              </div>
                              <div className="mt-1 text-[10px] font-semibold text-[#A5B4FC]">
                                {opt.maxRunDays}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Professional Retargeting System Layers */}
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#C7D2FE]">
                      <Repeat className="h-3.5 w-3.5" />
                      <span>
                        {L(
                          '৪. প্রফেশনাল রিটার্গেটিং ও এক্সক্লুশন সিস্টেম (রিটার্গেট করার সময় কোনগুলো সেট করবেন)',
                          '4. प्रोफेशनल रीटारगेटिंग और एक्सक्लूज़न सिस्टम (रीटारगेटिंग के लिए क्या सेट करें)',
                          '4. Professional Retargeting & Exclusion System Layers'
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {RETARGETING_LAYERS.map((layer) => {
                        const checked = strategy.retargetingLayers.includes(layer.id);
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => toggleRetargetingLayer(layer.id)}
                            className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-all ${
                              checked
                                ? 'border-[#F59E0B]/70 bg-[#F59E0B]/14 text-white'
                                : 'border-[#818CF8]/18 bg-[#110E35]/70 text-[#CBD5E1] hover:border-[#818CF8]/45'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[#F8FAFC]">
                                {L(layer.titleBn, layer.titleHi, layer.titleEn)}
                              </span>
                              <span className="font-mono-num rounded bg-[#1E1B4B] px-1.5 py-0.5 text-[10px] font-semibold text-[#FCD34D] shrink-0">
                                {layer.window}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                              {L(layer.setupBn, layer.setupHi, layer.setupEn)}
                            </p>
                            <span className="mt-1 text-[10px] font-medium text-[#FDE68A]">
                              {layer.maxRunDays}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {errorMessage && (
            <div className="mt-5 rounded-lg border border-[#F87171]/35 bg-[#EF4444]/15 px-4 py-3 text-xs font-medium text-[#FCA5A5]">
              {errorMessage}
            </div>
          )}

          <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-[#818CF8]/20 pt-5 sm:flex-row sm:items-center">
            <p className="text-xs text-[#94A3B8]">
              {L(
                'এজেন্ট আপনার কোম্পানির জন্য পুরো ৬টি ধাপ এবং কপি-পেস্ট রেডি অ্যাড তৈরি করবে।',
                'एजेंट आपकी कंपनी के लिए पूरे 6 स्टेप्स और कॉपी-पेस्ट रेडी ऐड तैयार करेगा।',
                'Generates all 6 Meta Ads Manager steps with ready-to-copy fields.'
              )}
            </p>
            <button
              type="submit"
              data-voice-zone="intake-submit"
              disabled={isGenerating || !form.companyName.trim() || !form.productOrService.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(99,102,241,0.45)] transition-all hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {L(
                      'এজেন্ট ক্যাম্পেইন তৈরি করছে...',
                      'एजेंट कैंपेन तैयार कर रहा है...',
                      'Agent is building your campaign...'
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {L(
                      'সম্পূর্ণ Meta Ads গাইড তৈরি করুন',
                      'पूरा Meta Ads गाइड बनाएं',
                      'Generate Complete Ad Guide'
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Right Side: How It Works + Saved Drafts */}
        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 backdrop-blur-md">
            <h2 className="text-sm font-bold text-[#F8FAFC]">
              {L(
                'এই এজেন্ট কীভাবে আপনাকে গাইড করবে?',
                'यह एजेंट आपको कैसे गाइड करेगा?',
                'How the Guided Simulator Works'
              )}
            </h2>
            <ol className="mt-3.5 space-y-3 text-xs leading-relaxed text-[#CBD5E1]">
              {howItWorksSteps.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-[11px] font-bold text-[#C7D2FE]">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F8FAFC]">
                {L('আগের তৈরি ক্যাম্পেইন', 'सेव किए गए कैंपेन', 'Saved Campaigns')}
              </h2>
              <span className="font-mono-num text-xs text-[#A5B4FC]">{savedCampaigns.length}</span>
            </div>
            {savedCampaigns.length === 0 ? (
              <p className="mt-3 text-xs text-[#94A3B8]">
                {L(
                  'এখনও কোনো ক্যাম্পেইন সেভ নেই। বাম পাশের ফর্ম পূরণ করে প্রথম ক্যাম্পেইন তৈরি করুন।',
                  'अभी कोई कैंपेन सेव नहीं है। बाईं ओर फॉर्म भरकर अपना पहला कैंपेन बनाएं।',
                  'No saved campaigns yet. Complete the brief on the left to build your first campaign.'
                )}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[#818CF8]/15">
                {savedCampaigns.map((rec) => (
                  <div key={rec.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onLoadSaved(rec)}
                        className="min-w-0 flex-1 text-left transition-colors hover:text-[#A5B4FC]"
                      >
                        <div className="truncate text-xs font-semibold text-[#F8FAFC]">
                          {rec.business.companyName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
                          <span>{rec.plan.objectiveStep.recommendedObjective}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{rec.plan.campaignStep.recommendedDailyBudget}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="h-3 w-3" />
                            {new Date(rec.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(rec.id)}
                        aria-label="Delete saved campaign"
                        className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#EF4444]/15 hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onLoadSaved(rec)}
                        className="flex-1 rounded-md border border-[#818CF8]/30 bg-[#181447] px-2.5 py-1.5 text-[11px] font-semibold text-[#E0E7FF] transition-colors hover:border-[#818CF8] hover:bg-[#6366F1] hover:text-white"
                      >
                        {L('ক্যাম্পেইন খুলুন', 'कैंपेन खोलें', 'Open Campaign')}
                      </button>
                      {onOpenSavedPublish && (
                        <button
                          type="button"
                          onClick={() => onOpenSavedPublish(rec)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-[#34D399]/40 bg-[#10B981]/18 px-2.5 py-1.5 text-[11px] font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981] hover:text-[#042F2E]"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>{L('পাবলিশ শিট', 'पब्लिश शीट', 'Publish Sheet')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isGenerating && (
            <div className="rounded-xl border border-[#818CF8]/40 bg-[#6366F1]/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E0E7FF]">
                <CheckCircle2 className="h-4 w-4 animate-pulse text-[#A5B4FC]" />
                <span>
                  {L(
                    'আপনার ব্যবসার জন্য টার্গেটিং, কপি এবং ক্রিয়েটিভ সাজানো হচ্ছে...',
                    'आपके बिज़नेस के लिए टारगेटिंग, कॉपी और क्रिएटिव तैयार हो रहे हैं...',
                    'Crafting targeting, ad copy variations & creative blueprint...'
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
