import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Compass,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PanelRightClose,
  RefreshCw,
  Send,
  X,
} from 'lucide-react';
import type {
  BusinessProfile,
  CampaignPlan,
  ChatMessage,
  GuideLanguage,
  StageId,
  StepGuidance,
} from '../types/campaign';
import { UI_COPY, tr } from '../data/presets';
import { RobotAvatarFace } from './RobotAvatarFace';
import { LanguageSelector } from './LanguageSelector';
import { appendVoiceText, useVoiceTyping } from '../hooks/useVoiceTyping';

interface AgentCopilotSidebarProps {
  business: BusinessProfile;
  plan: CampaignPlan | null;
  currentStage: StageId;
  guideLanguage: GuideLanguage;
  onGuideLanguageChange: (lang: GuideLanguage) => void;
  onRefineStep: (step: 'campaign' | 'adset' | 'ad', instruction: string) => Promise<void>;
  isRefining: boolean;
  refineError: string | null;
  chatMessages: ChatMessage[];
  onSendChat: (message: string) => Promise<void>;
  isChatLoading: boolean;
  chatError: string | null;
  onCloseMobile?: () => void;
  onCollapseDesktop?: () => void;
  isIntelligenceMode?: boolean;
  activeTabOverride?: 'guide' | 'chat';
  tabSignal?: number;
}

export function AgentCopilotSidebar({
  business,
  plan,
  currentStage,
  guideLanguage,
  onGuideLanguageChange,
  onRefineStep,
  isRefining,
  refineError,
  chatMessages,
  onSendChat,
  isChatLoading,
  chatError,
  onCloseMobile,
  onCollapseDesktop,
  isIntelligenceMode = false,
  activeTabOverride,
  tabSignal,
}: AgentCopilotSidebarProps) {
  const [activeTab, setActiveTab] = useState<'guide' | 'chat'>(
    activeTabOverride ?? (isIntelligenceMode ? 'chat' : 'guide')
  );
  const [refineInput, setRefineInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [voiceTarget, setVoiceTarget] = useState<'refine' | 'chat' | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const refineInputRef = useRef('');
  const chatInputRef = useRef('');
  const micPressStartRef = useRef<number | null>(null);
  const voiceTyping = useVoiceTyping();

  useEffect(() => {
    refineInputRef.current = refineInput;
  }, [refineInput]);

  useEffect(() => {
    chatInputRef.current = chatInput;
  }, [chatInput]);

  useEffect(() => {
    if (activeTabOverride) {
      setActiveTab(activeTabOverride);
    }
  }, [activeTabOverride, tabSignal]);

  const t = UI_COPY[guideLanguage] ?? UI_COPY.en;
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const startVoiceForTarget = (target: 'refine' | 'chat', holdMode: boolean) => {
    const baseText = (target === 'refine' ? refineInputRef.current : chatInputRef.current).trim();
    setVoiceTarget(target);
    voiceTyping.startListening({
      language: guideLanguage,
      holdMode,
      onInterim: (interim) => {
        const next = appendVoiceText(baseText, interim);
        if (target === 'refine') setRefineInput(next);
        else setChatInput(next);
      },
      onFinal: (transcript) => {
        setVoiceTarget(null);
        const next = appendVoiceText(baseText, transcript);
        if (target === 'refine') setRefineInput(next);
        else setChatInput(next);
      },
      onCancel: () => {
        setVoiceTarget(null);
      },
    });
  };

  const handleMicPointerDown = (target: 'refine' | 'chat') => {
    if (voiceTyping.isListening && voiceTarget === target) {
      micPressStartRef.current = null;
      voiceTyping.stopListening();
      setVoiceTarget(null);
      return;
    }
    micPressStartRef.current = Date.now();
    startVoiceForTarget(target, true);
  };

  const handleMicPointerUp = () => {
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isChatLoading]);

  const getCurrentGuidance = (): StepGuidance => {
    if (isIntelligenceMode || !plan) {
      return {
        headline: L(
          'লিড কোয়ালিটি ও সেলস ইন্টেলিজেন্স গাইড',
          'लीड क्वालिटी और सेल्स इंटेलिजेंस गाइड',
          'Lead Quality & Sales Intelligence Guide'
        ),
        whatToDo:
          guideLanguage === 'bn'
            ? [
                'বাম পাশের "Conversation Audit" ট্যাবে আসল কাস্টমার চ্যাট CSV আপলোড করুন অথবা Meta Page API কানেক্ট করুন।',
                '"Unit Economics & Creative Audit" ট্যাবে আপনার আসল অ্যাড স্পেন্ড, প্রোডাক্ট খরচ, ডেলিভারি খরচ ও অ্যাডের দাম বসান।',
                '"Ask AI Manager" ট্যাবে গিয়ে প্রশ্ন করুন—যেমন: কেন সেলস কম হচ্ছে বা ক্যাম্পেইন স্কেল করা নিরাপদ কিনা।',
              ]
            : guideLanguage === 'hi'
              ? [
                  '"Conversation Audit" टैब में असली कस्टमर चैट CSV अपलोड करें या Meta Page API कनेक्ट करें।',
                  '"Unit Economics & Creative Audit" टैब में असली ऐड स्पेंड, प्रोडक्ट कॉस्ट और डिलीवरी कॉस्ट दर्ज करें।',
                  '"Ask Agent" टैब में पूछें कि सेल्स क्यों नहीं बढ़ रही या स्केल करना सुरक्षित है या नहीं।',
                ]
              : [
                  'Upload real customer conversation CSV or connect authorized Meta Page API in the Conversation Audit tab.',
                  'Enter real Ad Spend, Selling Price, Product Cost, and Delivery Cost in Unit Economics.',
                  'Switch to Ask Agent to get evidence-based diagnosis and scale/fix recommendations.',
                ],
        whereInMeta: 'Lead Quality & Sales Intelligence > Conversation Audit + Unit Economics',
        beginnerMistakeToAvoid: L(
          'শুধু সস্তা মেসেজ (Low Cost Per Message) বা রেভিনিউ দেখে কখনোই বাজেট বাড়াবেন না—প্রথমে কোয়ালিফাইড লিড কনভার্সন ও Net Profit After Ads যাচাই করুন।',
          'सिर्फ सस्ते मैसेज या रेवेन्यू देखकर बजट न बढ़ाएं—पहले क्वालिफाइड लीड कन्वर्ज़न और Net Profit After Ads जांचें।',
          'Never scale spend based on cheap Cost Per Message or top-line revenue alone—verify Qualified Lead Conversion and Net Profit After Ads first.'
        ),
      };
    }

    switch (currentStage) {
      case 'dashboard':
        return {
          headline: L(
            'ধাপ ১: সবুজ "+ Create" বাটনে ক্লিক করুন',
            'स्टेप 1: हरे "+ Create" बटन पर क्लिक करें',
            'Step 1: Click the green "+ Create" button'
          ),
          whatToDo:
            guideLanguage === 'bn'
              ? [
                  'পাশের ট্যাবে আপনার আসল adsmanager.facebook.com খুলুন।',
                  'উপরের বাম দিকে থাকা সবুজ "+ Create" বাটনটি খুঁজে ক্লিক করুন।',
                  'এখন আমাদের এই ড্যাশবোর্ডেও সবুজ "+ Create" বাটনে ক্লিক করে পরের স্ক্রিন দেখুন।',
                ]
              : guideLanguage === 'hi'
                ? [
                    'दूसरे टैब में अपना असली adsmanager.facebook.com खोलें।',
                    'ऊपर बाईं तरफ दिखने वाले हरे "+ Create" बटन पर क्लिक करें।',
                    'अगली स्क्रीन देखने के लिए यहाँ भी हरे "+ Create" बटन पर क्लिक करें।',
                  ]
                : [
                    'Open your real adsmanager.facebook.com in another browser tab.',
                    'Locate and click the green "+ Create" button in the Campaigns toolbar.',
                    'Click "+ Create" on this simulator to advance to the Objective popup.',
                  ],
          whereInMeta: 'Meta Ads Manager > Campaigns tab > Green "+ Create" button',
          beginnerMistakeToAvoid: L(
            'Facebook Page-এর সাধারণ "Boost Post" বাটন ব্যবহার করবেন না—সবসময় Ads Manager-এর "+ Create" থেকেই ক্যাম্পেইন বানাবেন।',
            'Facebook पेज का सामान्य "Boost Post" बटन इस्तेमाल न करें—हमेशा Ads Manager के "+ Create" से ही कैंपेन बनाएं।',
            'Avoid using the basic "Boost Post" button on your Page—always create campaigns from Ads Manager for full targeting control.'
          ),
        };
      case 'objective':
        return plan.objectiveStep.guidance;
      case 'campaign':
        return plan.campaignStep.guidance;
      case 'adset':
        return plan.adSetStep.guidance;
      case 'ad':
        return plan.adStep.guidance;
      case 'publish':
        return plan.publishStep.guidance;
      default:
        return plan.objectiveStep.guidance;
    }
  };

  const guidance = getCurrentGuidance();
  const canRefine =
    !isIntelligenceMode &&
    Boolean(plan) &&
    (currentStage === 'campaign' || currentStage === 'adset' || currentStage === 'ad');

  const refinePresets =
    currentStage === 'ad'
      ? guideLanguage === 'bn'
        ? ['আরও আকর্ষণীয় ও ছোট বাংলা কপি দিন', 'জরুরি অফার ও ডিসকাউন্ট যোগ করুন', 'ইংরেজিতে আরও প্রফেশনাল হেডলাইন দিন']
        : guideLanguage === 'hi'
          ? ['और आकर्षक व छोटा हिन्दी कॉपी बनाएं', 'डिस्काउंट या अर्जेंसी ऑफर जोड़ें', 'अंग्रेज़ी में प्रोफेशनल हेडलाइन दें']
          : ['Make Primary Text shorter & punchier', 'Add stronger urgency and offer hook', 'Write a warm storytelling variation']
      : currentStage === 'adset'
        ? guideLanguage === 'bn'
          ? ['আরও লোকাল ও সুনির্দিষ্ট Interest দিন', 'বয়স ও অডিয়েন্স আরও ফোকাসড করুন']
          : guideLanguage === 'hi'
            ? ['और लोकल व सटीक Interest कीवर्ड दें', 'उम्र और ऑडियंस को और फोकस करें']
            : ['Add narrower high-intent buyer interests', 'Focus targeting on local mobile users']
        : guideLanguage === 'bn'
          ? ['কম বাজেটে নিরাপদ সেটআপ দিন', 'নামকরণ আরও সহজ বাংলা-ইংরেজিতে দিন']
          : guideLanguage === 'hi'
            ? ['कम बजट के लिए सुरक्षित सेटअप दें', 'कैंपेन का नाम और सरल रखें']
            : ['Optimize for a smaller beginner budget', 'Simplify campaign naming'];

  const quickQuestions = isIntelligenceMode
    ? guideLanguage === 'bn'
      ? [
          'মেসেজ বেশি এলেও কেন সেলস হচ্ছে না?',
          'আমার প্রকৃত কাস্টমার অ্যাকুইজিশন কস্ট (CAC) ও নিট প্রফিট কত?',
          'কোন অ্যাড বা ক্যাম্পেইন এখন স্কেল করা নিরাপদ?',
          'আমার অ্যাড ক্রিয়েটিভ কি ভুল দাম বা ভুল অডিয়েন্স আকর্ষণ করছে?',
        ]
      : guideLanguage === 'hi'
        ? [
            'मैसेज ज़्यादा आ रहे हैं लेकिन सेल्स क्यों नहीं हो रही?',
            'मेरा असली CAC और नेट प्रॉफिट क्या है?',
            'क्या अभी कैंपेन स्केल करना सुरक्षित है?',
            'क्या मेरा ऐड क्रिएटिव गलत ऑडियंस ला रहा है?',
          ]
        : [
            'Why am I getting messages without sales?',
            'What is my real customer acquisition cost and net profit?',
            'Should I scale this campaign now or fix lead quality first?',
            'Is my ad creative attracting the wrong price segment?',
          ]
    : guideLanguage === 'bn'
      ? [
          'আমার ওয়েবসাইট নেই, তাহলে কীভাবে অ্যাড চালাবো?',
          'এই স্ক্রিনে কোন সেটিংস একদম বদলাবো না?',
          'দৈনিক বাজেট কত টাকা দিয়ে শুরু করা নিরাপদ?',
        ]
      : guideLanguage === 'hi'
        ? [
            'मेरी वेबसाइट नहीं है, तो ऐड कैसे चलाऊं?',
            'इस स्क्रीन पर कौन सी सेटिंग्स नहीं बदलनी चाहिए?',
            'शुरुआत में रोज़ाना कितना बजट रखना सुरक्षित है?',
          ]
        : [
            'What if I do not have a website yet?',
            'Which default settings should I leave untouched here?',
            'How many days should I wait before judging results?',
          ];

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRefine || !refineInput.trim() || isRefining) return;
    await onRefineStep(currentStage, refineInput.trim());
    setRefineInput('');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;
    const msg = chatInput.trim();
    setChatInput('');
    await onSendChat(msg);
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-white/[0.16] bg-[#0E3B82]/88 backdrop-blur-md lg:w-[360px] xl:w-[390px]">
      {/* Copilot Header */}
      <div className="flex items-center justify-between border-b border-[#38BDF8]/20 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <RobotAvatarFace size={36} isThinking={isChatLoading || isRefining} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#F8FAFC]">
              {L('AI অ্যাডস কোচ', 'AI ऐड्स कोच', 'AI Ads Coach')}
            </div>
            <div className="truncate text-[11px] text-[#94A3B8]">
              {isIntelligenceMode
                ? L('সেলস ও লিড ইন্টেলিজেন্স ম্যানেজার', 'सेल्स और लीड इंटेलिजेंस मैनेजर', 'Lead & Sales Intelligence Manager')
                : `${business.companyName || 'AdPilot'} · ${plan?.objectiveStep.recommendedObjective ?? 'Setup'}`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <LanguageSelector
            value={guideLanguage}
            onChange={onGuideLanguageChange}
            compact
            ariaLabel="Coach language"
          />
          {onCollapseDesktop && (
            <button
              type="button"
              onClick={onCollapseDesktop}
              title={L('AI Ads Coach মিনিমাইজ করুন', 'AI Ads Coach छोटा करें', 'Minimize AI Ads Coach')}
              aria-label="Minimize AI Ads Coach"
              className="hidden items-center justify-center rounded-md border border-white/15 bg-white/5 p-1.5 text-[#7DD3FC] transition-colors hover:bg-white/15 hover:text-white lg:inline-flex"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close coach panel"
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#1D6CE0] hover:text-white lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs: Step Guide | Ask Agent */}
      <div className="grid grid-cols-2 border-b border-[#38BDF8]/20 bg-[#0B3C96] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('guide')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'guide'
              ? 'bg-[#124899] text-[#E0F7FA] shadow-[0_0_12px_rgba(0,196,204,0.25)]'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>{t.agentGuideTab}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'chat'
              ? 'bg-[#124899] text-[#E0F7FA] shadow-[0_0_12px_rgba(0,196,204,0.25)]'
              : 'text-[#94A3B8] hover:text-white'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>{t.agentChatTab}</span>
        </button>
      </div>

      {activeTab === 'guide' ? (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {/* Active Step Guidance Headline */}
          <div>
            <h3 className="text-sm font-bold leading-snug text-[#F8FAFC]">{guidance.headline}</h3>
          </div>

          {/* Where to find in Real Meta Ads */}
          <div className="rounded-lg border border-[#38BDF8]/30 bg-[#0EA5E9]/15 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#7DD3FC]">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>{t.whereInMetaLabel}</span>
            </div>
            <p className="mt-1 text-xs font-medium text-[#E0F7FA]">{guidance.whereInMeta}</p>
          </div>

          {/* What to do now */}
          <div>
            <h4 className="text-xs font-bold text-[#E2E8F0]">{t.whatToDoNow}</h4>
            <ol className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-[#CBD5E1]">
              {guidance.whatToDo.map((stepText, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono-num flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0EA5E9]/25 text-[11px] font-bold text-[#BAE6FD]">
                    {idx + 1}
                  </span>
                  <span>{stepText}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Beginner mistake to avoid */}
          <div className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/12 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#FCD34D]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{t.mistakeToAvoid}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#FDE68A]">
              {guidance.beginnerMistakeToAvoid}
            </p>
          </div>

          {/* Interactive Refine This Step Box */}
          {canRefine && (
            <div className="border-t border-[#38BDF8]/20 pt-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#E2E8F0]">
                <RefreshCw className="h-3.5 w-3.5 text-[#7DD3FC]" />
                <span>{t.refineThisStep}</span>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {refinePresets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isRefining}
                    onClick={() => onRefineStep(currentStage, preset)}
                    className="rounded-md border border-[#38BDF8]/25 bg-[#0E3B82] px-2.5 py-1 text-left text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#38BDF8] hover:bg-[#185AC0] hover:text-white disabled:opacity-50"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <form onSubmit={handleRefineSubmit} className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => handleMicPointerDown('refine')}
                  onPointerUp={handleMicPointerUp}
                  onPointerCancel={handleMicPointerUp}
                  title={L('ক্লিক করে বা চেপে ধরে মুখে বলুন', 'क्लिक करके या दबाए रखकर बोलें', 'Click or press-and-hold to voice type')}
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
                    voiceTyping.isListening && voiceTarget === 'refine'
                      ? 'bg-[#EF4444] text-white'
                      : 'border border-[#38BDF8]/30 bg-[#0E3B82] text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white'
                  }`}
                >
                  {voiceTyping.isListening && voiceTarget === 'refine' ? (
                    <MicOff className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  type="text"
                  value={refineInput}
                  onChange={(e) => setRefineInput(e.target.value)}
                  placeholder={L(
                    'যেমন: আরও কম বয়সী অডিয়েন্স দাও...',
                    'जैसे: और आसान हिन्दी में लिखें...',
                    'e.g. Make tone friendlier...'
                  )}
                  className="min-w-0 flex-1 rounded-md border border-[#38BDF8]/30 bg-[#0B3C96]/90 px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isRefining || !refineInput.trim()}
                  className="inline-flex items-center justify-center rounded-md canva-wave-btn px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] disabled:opacity-50"
                >
                  {isRefining ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    L('আপডেট', 'अपडेट', 'Update')
                  )}
                </button>
              </form>

              {refineError && (
                <p className="mt-2 text-[11px] font-medium text-[#FCA5A5]">{refineError}</p>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Tab 2: Live Ask Agent Conversational Chat */
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {chatMessages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  {L(
                    `আমি আপনার "${business.companyName}" ক্যাম্পেইনের প্রতিটি ধাপ জানি। যেকোনো দ্বিধা থাকলে বাংলা, নেপালি, হিন্দি, ইংরেজি বা যেকোনো ভাষায় জিজ্ঞাসা করুন:`,
                    `मैं आपके "${business.companyName}" कैंपेन के हर स्टेप को समझता हूँ। कोई भी सवाल हिन्दी, नेपाली, बांग्ला, अंग्रेज़ी या किसी भी भाषा में पूछें:`,
                    `I have full context on your "${business.companyName}" campaign. Ask anything in English, Nepali, Bengali, Hindi, Spanish, Japanese, French, Chinese, or any supported language:`
                  )}
                </p>
                <div className="space-y-1.5">
                  {quickQuestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onSendChat(q)}
                      className="block w-full rounded-lg border border-[#38BDF8]/25 bg-[#0E3B82] px-3 py-2 text-left text-xs font-medium text-[#E2E8F0] transition-colors hover:border-[#38BDF8] hover:bg-[#185AC0] hover:text-white"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-[#0EA5E9] text-white'
                        : 'border border-[#38BDF8]/25 bg-[#0E3B82] text-[#E2E8F0]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))
            )}

            {isChatLoading && (
              <div className="flex items-center gap-2 text-xs text-[#7DD3FC]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38BDF8]" />
                <span>{L('এজেন্ট উত্তর লিখছে...', 'एजेंट जवाब लिख रहा है...', 'Coach is typing...')}</span>
              </div>
            )}

            {chatError && (
              <div className="rounded-md border border-[#F87171]/35 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#FCA5A5]">
                {chatError}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="border-t border-[#38BDF8]/20 p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onPointerDown={() => handleMicPointerDown('chat')}
                onPointerUp={handleMicPointerUp}
                onPointerCancel={handleMicPointerUp}
                title={L('ক্লিক করে বা চেপে ধরে মুখে বলুন', 'क्लिक करके या दबाए रखकर बोलें', 'Click or press-and-hold to voice type')}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${
                  voiceTyping.isListening && voiceTarget === 'chat'
                    ? 'bg-[#EF4444] text-white'
                    : 'border border-[#38BDF8]/30 bg-[#0E3B82] text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white'
                }`}
              >
                {voiceTyping.isListening && voiceTarget === 'chat' ? (
                  <MicOff className="h-3.5 w-3.5" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
              </button>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.askPlaceholder}
                className="min-w-0 flex-1 rounded-md border border-[#38BDF8]/30 bg-[#0B3C96]/90 px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isChatLoading || !chatInput.trim()}
                aria-label="Send message"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#0EA5E9] text-white transition-colors hover:bg-[#2563EB] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
