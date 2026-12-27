import { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  CreditCard,
  FileText,
  FolderKanban,
  Globe,
  HelpCircle,
  Instagram,
  Menu,
  MousePointerClick,
  Plus,
  Search,
  Settings,
  Smartphone,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  AudiencePrepStep,
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
} from '../types/campaign';
import { tr } from '../data/presets';

export type SimulatorMode = 'audience' | 'campaign';

export interface SavedSimAudience {
  audienceName: string;
  audienceType: AudiencePrepStep['audienceType'];
  source: string;
  retentionOrPercent: string;
  attachedWhere: 'included' | 'excluded' | 'none';
}

interface InteractiveMetaAudienceSimulatorProps {
  mode: SimulatorMode;
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  audiences: AudiencePrepStep[];
  initialAudienceIndex?: number;
  onClose: () => void;
  onSwitchToAudience?: () => void;
  onAudienceCompleted?: (audienceName: string, attachedWhere: 'included' | 'excluded') => void;
  onCopied?: (fieldId: string) => void;
}

type SourceId =
  | 'website'
  | 'customer_list'
  | 'app'
  | 'offline'
  | 'video'
  | 'instagram'
  | 'lead_form'
  | 'events'
  | 'facebook_page';

function detectSourceId(aud: AudiencePrepStep): SourceId {
  const s = `${aud.source} ${aud.audienceName}`.toLowerCase();
  if (s.includes('video') || s.includes('reel')) return 'video';
  if (s.includes('customer') || s.includes('csv') || s.includes('buyer') || s.includes('excl') || s.includes('joined')) {
    return 'customer_list';
  }
  if (s.includes('lead form') || s.includes('instant form')) return 'lead_form';
  if (s.includes('instagram') && !s.includes('facebook') && !s.includes('page')) return 'instagram';
  if (s.includes('website') || s.includes('pixel')) return 'website';
  return 'facebook_page';
}

function parseRetentionDays(val: string): string {
  const m = (val || '').match(/(\d+)/);
  return m ? m[1] : '30';
}

function BlinkTip({ text, position = 'top' }: { text: string; position?: 'top' | 'right' | 'bottom' }) {
  const posClass =
    position === 'right'
      ? 'left-full top-1/2 -translate-y-1/2 ml-2.5'
      : position === 'bottom'
        ? 'top-full left-1/2 -translate-x-1/2 mt-2'
        : 'bottom-full left-1/2 -translate-x-1/2 mb-2';
  return (
    <span
      className={`meta-blink-pointer pointer-events-none absolute z-30 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 py-1 text-[11px] font-bold text-white shadow-[0_6px_18px_rgba(0,196,204,0.45)] ${posClass}`}
    >
      <MousePointerClick className="h-3 w-3 shrink-0" />
      <span>{text}</span>
    </span>
  );
}

export function InteractiveMetaAudienceSimulator({
  mode,
  business,
  plan,
  guideLanguage,
  audiences,
  initialAudienceIndex = 0,
  onClose,
  onSwitchToAudience,
  onAudienceCompleted,
  onCopied,
}: InteractiveMetaAudienceSimulatorProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const company = business.companyName || business.facebookPageName || 'Your Brand';

  // Audience walkthrough state
  const [selectedAudIdx, setSelectedAudIdx] = useState(
    Math.min(initialAudienceIndex, Math.max(0, audiences.length - 1))
  );
  const activeAud = audiences[selectedAudIdx] ?? audiences[0];
  const targetSource = useMemo(
    () => (activeAud ? detectSourceId(activeAud) : 'facebook_page'),
    [activeAud]
  );
  const isLookalike = activeAud?.audienceType === 'Lookalike Audience';
  const isExclusion = activeAud?.audienceType === 'Exclusion Audience';

  // 0=rail All tools, 1=All tools->Audiences, 2=Create audience btn, 3=Dropdown pick,
  // 4=Source picker, 5=Form modal (configure+Create), 6=Created confirmation, 7=Attach in Ad Set, 8=Done!
  const [audStep, setAudStep] = useState(0);
  const [pickedSource, setPickedSource] = useState<SourceId | null>(null);
  const [formEventConfirmed, setFormEventConfirmed] = useState(false);
  const [retentionDays, setRetentionDays] = useState(
    parseRetentionDays(activeAud?.retentionOrPercent || '30')
  );
  const [audienceNameDraft, setAudienceNameDraft] = useState(
    activeAud?.audienceName || 'CA_Engagers_30d'
  );
  const [lalPercent, setLalPercent] = useState('1');
  const [savedList, setSavedList] = useState<SavedSimAudience[]>([]);
  const [attachedInclude, setAttachedInclude] = useState<string[]>([]);
  const [attachedExclude, setAttachedExclude] = useState<string[]>([]);
  const [completedNames, setCompletedNames] = useState<string[]>([]);

  // Campaign walkthrough state
  // 0=+Create, 1=Objective modal, 2=Campaign name & Special Ad Category, 3=Budget & Bid, 4=Complete!
  const [cmpStep, setCmpStep] = useState(0);
  const [pickedObjective, setPickedObjective] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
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
    setCopiedId(id);
    onCopied?.(id);
    window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1600);
  };

  const resetForAudience = (idx: number) => {
    const aud = audiences[idx];
    setSelectedAudIdx(idx);
    setAudStep(2); // Already inside Audiences screen!
    setPickedSource(null);
    setFormEventConfirmed(false);
    setRetentionDays(parseRetentionDays(aud?.retentionOrPercent || '30'));
    setAudienceNameDraft(aud?.audienceName || 'CA_Engagers_30d');
    setLalPercent('1');
  };

  const handleSaveAudience = () => {
    if (!activeAud) return;
    setSavedList((prev) => {
      if (prev.some((x) => x.audienceName === audienceNameDraft)) return prev;
      return [
        {
          audienceName: audienceNameDraft,
          audienceType: activeAud.audienceType,
          source: activeAud.source,
          retentionOrPercent: isLookalike ? `${lalPercent}%` : `${retentionDays} days`,
          attachedWhere: 'none',
        },
        ...prev,
      ];
    });
    setAudStep(6);
  };

  const handleAttachInAdSet = () => {
    if (!activeAud) return;
    const where: 'included' | 'excluded' = isExclusion ? 'excluded' : 'included';
    if (isExclusion) {
      setAttachedExclude((prev) => (prev.includes(audienceNameDraft) ? prev : [...prev, audienceNameDraft]));
    } else {
      setAttachedInclude((prev) => (prev.includes(audienceNameDraft) ? prev : [...prev, audienceNameDraft]));
    }
    setSavedList((prev) =>
      prev.map((a) => (a.audienceName === audienceNameDraft ? { ...a, attachedWhere: where } : a))
    );
    setCompletedNames((prev) => (prev.includes(audienceNameDraft) ? prev : [...prev, audienceNameDraft]));
    onAudienceCompleted?.(audienceNameDraft, where);
    setAudStep(8);
  };

  const audienceHintText = (() => {
    switch (audStep) {
      case 0:
        return L(
          'বামদিকের লাল-ব্লিঙ্কিং "All tools (≡)" বাটনে ক্লিক করুন।',
          'बाईं ओर ब्लिंक हो रहे "All tools (≡)" बटन पर क्लिक करें।',
          'Click the blinking "All tools (≡)" icon on the left Meta Ads sidebar.'
        );
      case 1:
        return L(
          'মেনু থেকে ব্লিঙ্কিং "Audiences" অপশনে ক্লিক করুন।',
          'मेन्यू से ब्लिंक हो रहे "Audiences" पर क्लिक करें।',
          'Click the blinking "Audiences" item in the All tools menu.'
        );
      case 2:
        return L(
          'এবার নীল "Create audience" বাটনে ক্লিক করুন।',
          'अब नीले "Create audience" बटन पर क्लिक करें।',
          'Click the blinking blue "Create audience" button.'
        );
      case 3:
        return isLookalike
          ? L(
              'ড্রপডাউন থেকে "Lookalike audience" ক্লিক করুন।',
              'ड्रॉपडाउन से "Lookalike audience" चुनें।',
              'Click "Lookalike audience" in the dropdown.'
            )
          : L(
              'ড্রপডাউন থেকে "Custom audience" ক্লিক করুন।',
              'ड्रॉपडाउन से "Custom audience" चुनें।',
              'Click "Custom audience" in the dropdown.'
            );
      case 4:
        return pickedSource === targetSource
          ? L(
              'দারুণ! এবার নিচের ব্লিঙ্কিং "Next" বাটনে ক্লিক করুন।',
              'बहुत अच्छा! अब नीचे ब्लिंक हो रहे "Next" बटन पर क्लिक करें।',
              'Great! Now click the blinking blue "Next" button.'
            )
          : L(
              `ব্লিঙ্কিং সোর্সটি ("${targetSource.replace('_', ' ')}") সিলেক্ট করুন।`,
              `ब्लिंक हो रहा सोर्स चुनें।`,
              `Select the blinking source card (${activeAud?.source || targetSource}).`
            );
      case 5:
        return isLookalike
          ? L(
              'Source ও 1% চেক করে নিচের ব্লিঙ্কিং "Create audience" বাটনে ক্লিক করুন।',
              'Source व 1% जाँचकर "Create audience" दबाएँ।',
              'Verify Source & 1% slider, then click the blinking "Create audience" button.'
            )
          : !formEventConfirmed
            ? L(
                'ব্লিঙ্কিং ড্রপডাউন/বক্সে ক্লিক করে সঠিক Page/Event কনফার্ম করুন।',
                'ब्लिंक हो रहे बॉक्स पर क्लिक करके सही Page/Event चुनें।',
                'Click the blinking Event / Source box to confirm the recommended rule.'
              )
            : L(
                'অডিয়েন্স নাম কপি করে রাখুন, তারপর নীল ব্লিঙ্কিং "Create audience" বাটনে ক্লিক করুন।',
                'नाम कॉपी करें और नीले "Create audience" पर क्लिक करें।',
                'Copy the exact Audience Name if needed, then click the blinking "Create audience" button.'
              );
      case 6:
        return L(
          'কাস্টম অডিয়েন্স তৈরি ও সেভ হয়ে গেছে! এবার এটি কোথায় বসাতে হবে দেখতে "Attach to Ad Set →" ক্লিক করুন।',
          'ऑडियंस सेव हो गया! अब "Attach to Ad Set →" पर क्लिक करें।',
          'Saved! Now click "Attach to Ad Set →" to see exactly where to add this inside your Ad Set.'
        );
      case 7:
        return isExclusion
          ? L(
              'লাল ব্লিঙ্কিং "Exclude" বক্সে ক্লিক করে বাদ দেওয়ার অডিয়েন্সটি যোগ করুন।',
              'लाल ब्लिंक हो रहे "Exclude" बॉक्स पर क्लिक करें।',
              'Click the blinking "Exclude" box to exclude existing buyers/members.'
            )
          : L(
              'ব্লিঙ্কিং "Custom audiences" বক্সে ক্লিক করে নতুন তৈরি অডিয়েন্সটি অ্যাড সেটে যুক্ত করুন।',
              'ब्लिंक हो रहे "Custom audiences" बॉक्स पर क्लिक करके इसे जोड़ें।',
              'Click the blinking "Custom audiences" box to attach your newly created audience.'
            );
      default:
        return L(
          `সম্পন্ন! "${audienceNameDraft}" সফলভাবে তৈরি ও Ad Set-এ যুক্ত হয়েছে। এবার পরের অডিয়েন্সটি বানান অথবা Done ক্লিক করুন।`,
          `पूरा हुआ! "${audienceNameDraft}" তৈরি व Ad Set में जुड़ गया।`,
          `Done! "${audienceNameDraft}" is saved and attached inside your Ad Set. Pick the next audience above or close!`
        );
    }
  })();

  const campaignHintText = (() => {
    switch (cmpStep) {
      case 0:
        return L(
          'সবুজ ব্লিঙ্কিং "+ Create" বাটনে ক্লিক করে একদম নতুন ক্যাম্পেইন শুরু করুন।',
          'हरे "+ Create" बटन पर क्लिक करके नया कैंपेन शुरू करें।',
          'Click the blinking green "+ Create" button to start a brand-new campaign.'
        );
      case 1:
        return pickedObjective === plan.objectiveStep.recommendedObjective
          ? L(
              'সঠিক Objective সিলেক্ট হয়েছে! এবার ব্লিঙ্কিং "Continue" ক্লিক করুন।',
              'सही Objective चुना गया! अब "Continue" दबाएँ।',
              'Objective selected! Click the blinking blue "Continue" button.'
            )
          : L(
              `ব্লিঙ্কিং "${plan.objectiveStep.recommendedObjective}" Objective সিলেক্ট করুন।`,
              `ब्लिंक हो रहा "${plan.objectiveStep.recommendedObjective}" चुनें।`,
              `Click the blinking "${plan.objectiveStep.recommendedObjective}" objective.`
            );
      case 2:
        return L(
          'Campaign name কপি করে রাখুন এবং Special Ad Category চেক করে ব্লিঙ্কিং "Next" ক্লিক করুন।',
          'Campaign name कॉपी करें और "Next" पर क्लिक करें।',
          'Copy the Campaign name, verify Special Ad Category, then click blinking "Next".'
        );
      case 3:
        return L(
          'Budget ও Bid strategy চেক করে ব্লিঙ্কিং "Next: Prepare Custom Audience →" বাটনে ক্লিক করুন।',
          'बजट जाँचकर अगले स्टेप पर जाएँ।',
          'Check Daily Budget & Bid Strategy, then click the blinking button to move to Audience Setup.'
        );
      default:
        return L(
          `দুর্দান্ত! ${company}-এর ক্যাম্পেইন সেটআপ ধাপ সম্পূর্ণ হয়েছে। এবার সরাসরি Custom Audience বানানোর রিয়েল গাইড শুরু করুন।`,
          `कैंपेन सेटअप पूरा हुआ! अब कस्टम ऑडियंस बनाएँ।`,
          `Great! Campaign setup steps complete for ${company}. Now launch the blinking Custom Audience walkthrough!`
        );
    }
  })();

  const sourceCardsMeta: Array<{ id: SourceId; title: string; subtitle: string; icon: typeof Video; group: 'your' | 'meta' }> = [
    { id: 'website', title: 'Website', subtitle: 'Pixel visitors', icon: Globe, group: 'your' },
    { id: 'customer_list', title: 'Customer list', subtitle: 'Upload CSV / buyers', icon: Upload, group: 'your' },
    { id: 'app', title: 'App activity', subtitle: 'In-app events', icon: Smartphone, group: 'your' },
    { id: 'offline', title: 'Offline activity', subtitle: 'In-store sales', icon: Store, group: 'your' },
    { id: 'video', title: 'Video', subtitle: 'Watched 50% / 75%', icon: Video, group: 'meta' },
    { id: 'instagram', title: 'Instagram account', subtitle: 'IG engagers', icon: Instagram, group: 'meta' },
    { id: 'lead_form', title: 'Lead form', subtitle: 'Opened or submitted', icon: FileText, group: 'meta' },
    { id: 'events', title: 'Events', subtitle: 'Event responders', icon: Calendar, group: 'meta' },
    { id: 'facebook_page', title: 'Facebook Page', subtitle: 'Page engagers & msgs', icon: Users, group: 'meta' },
  ];

  const objectives = [
    { id: 'Awareness', desc: 'Reach & brand awareness' },
    { id: 'Traffic', desc: 'Send people to link' },
    { id: 'Engagement', desc: 'Messages, video views & post engagement' },
    { id: 'Leads', desc: 'Instant forms, Messenger & calls' },
    { id: 'App promotion', desc: 'App installs' },
    { id: 'Sales', desc: 'Conversions & catalog sales' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0B3C96]/85 p-2 backdrop-blur-xs sm:p-4"
    >
      {/* Outer Shell — authentic crisp Meta Ads Manager Light UI inside! */}
      <div className="flex h-[94vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] shadow-[0_30px_90px_rgba(0,0,0,0.75)]">
        {/* Top Instructional Live Guide Strip (dark blue banner above real Meta screen) */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 bg-[#0E3B82] px-4 py-2.5 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#10B981] px-2.5 text-[10.5px] font-bold uppercase tracking-wide text-white shadow-[0_4px_14px_rgba(0,196,204,0.4)]">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-white" />
              {mode === 'audience' ? `Step ${Math.min(audStep + 1, 8)}/8` : `Step ${Math.min(cmpStep + 1, 4)}/4`}
            </span>
            <p className="text-xs font-semibold leading-snug text-[#F8FAFC] sm:text-[13px]">
              {mode === 'audience' ? audienceHintText : campaignHintText}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'audience' && (
              <span className="hidden rounded bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[#6EE7B7] sm:inline">
                {company}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close interactive walkthrough"
              className="inline-flex items-center gap-1 rounded-md bg-white/12 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Audience Switcher Bar when in Audience mode */}
        {mode === 'audience' && audiences.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#DADDE1] bg-white px-4 py-2">
            <span className="text-[11px] font-bold uppercase text-[#65676B]">
              {L('তৈরি করার অডিয়েন্স:', 'ऑडियंस चुनें:', 'Select Audience to Build:')}
            </span>
            {audiences.map((aud, idx) => {
              const isSelected = idx === selectedAudIdx;
              const isDone = completedNames.includes(aud.audienceName);
              return (
                <button
                  key={`${aud.audienceName}-${idx}`}
                  type="button"
                  onClick={() => resetForAudience(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                      : 'border-[#DADDE1] bg-[#F5F6F7] text-[#4B4F56] hover:bg-[#EBEDF0]'
                  }`}
                >
                  {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />}
                  <span className="font-mono text-[11px]">{aud.audienceName}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Authentic Meta Ads Manager Workspace (Left Rail + Main Content) */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* Authentic Meta Left Navigation Rail */}
          <aside className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-[#DADDE1] bg-white py-3">
            <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#1877F2] text-sm font-black text-white">
              M
            </div>

            <button
              type="button"
              onClick={() => {
                if (mode === 'audience' && audStep === 0) setAudStep(1);
              }}
              className={`relative flex h-9 w-9 items-center justify-center rounded-md text-[#4B4F56] hover:bg-[#F0F2F5] ${
                mode === 'audience' && audStep === 0 ? 'meta-blink-target bg-[#E7F3FF] text-[#1877F2]' : ''
              }`}
              title="All tools"
            >
              <Menu className="h-5 w-5" />
              {mode === 'audience' && audStep === 0 && (
                <BlinkTip text={L('ক্লিক করুন!', 'क्लिक करें!', 'Click!')} position="right" />
              )}
            </button>

            <div className="flex h-9 w-9 items-center justify-center rounded-md text-[#65676B]">
              <Bell className="h-4 w-4" />
            </div>

            <button
              type="button"
              className={`flex h-9 w-9 items-center justify-center rounded-md ${
                mode === 'campaign' || (mode === 'audience' && audStep >= 7)
                  ? 'bg-[#E7F3FF] text-[#1877F2]'
                  : 'text-[#4B4F56]'
              }`}
              title="Campaigns"
            >
              <FolderKanban className="h-4 w-4" />
            </button>

            <div
              className={`flex h-9 w-9 items-center justify-center rounded-md ${
                mode === 'audience' && audStep >= 2 && audStep < 7
                  ? 'bg-[#E7F3FF] text-[#1877F2]'
                  : 'text-[#4B4F56]'
              }`}
              title="Audiences"
            >
              <Users className="h-4 w-4" />
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-md text-[#65676B]">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md text-[#65676B]">
              <CreditCard className="h-4 w-4" />
            </div>
            <div className="mt-auto flex h-9 w-9 items-center justify-center rounded-md text-[#65676B]">
              <Settings className="h-4 w-4" />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-md text-[#65676B]">
              <HelpCircle className="h-4 w-4" />
            </div>
          </aside>

          {/* Popup: Meta "All tools" Flyout Menu (Step 1) */}
          {mode === 'audience' && audStep === 1 && (
            <div className="absolute left-14 top-12 z-40 w-[300px] rounded-xl border border-[#DADDE1] bg-white p-4 shadow-2xl">
              <div className="text-sm font-bold text-[#1C1E21]">All tools</div>
              <div className="mt-3 space-y-1 text-xs">
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[#4B4F56]">
                  <BarChart3 className="h-4 w-4 text-[#65676B]" />
                  <span>Ads Reporting</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAudStep(2)}
                  className="meta-blink-target relative flex w-full items-center gap-2.5 rounded-md bg-[#E7F3FF] px-2.5 py-2.5 text-left font-bold text-[#1877F2]"
                >
                  <Users className="h-4 w-4" />
                  <span>Audiences</span>
                  <BlinkTip text={L('এখানে ক্লিক!', 'यहाँ क्लिक!', 'Click Audiences!')} position="right" />
                </button>
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[#4B4F56]">
                  <Briefcase className="h-4 w-4 text-[#65676B]" />
                  <span>Advertising settings</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[#4B4F56]">
                  <CreditCard className="h-4 w-4 text-[#65676B]" />
                  <span>Billing &amp; payments</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[#4B4F56]">
                  <Target className="h-4 w-4 text-[#65676B]" />
                  <span>Events Manager</span>
                </div>
              </div>
            </div>
          )}

          {/* Main Meta Content Area */}
          <div className="relative min-w-0 flex-1 overflow-y-auto bg-[#F0F2F5] p-4 sm:p-6">
            {/* ============================================================== */}
            {/* AUDIENCE MODE — META AUDIENCES SCREEN (Steps 0–6)              */}
            {/* ============================================================== */}
            {mode === 'audience' && audStep < 7 && (
              <div className="mx-auto max-w-[960px] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-[#1C1E21]">Audiences</h2>
                    <p className="text-xs text-[#65676B]">
                      {company} — Meta Business Ad Account
                    </p>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        if (audStep === 2) setAudStep(3);
                        else if (audStep === 0 || audStep === 1) setAudStep(3);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md bg-[#1877F2] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#166FE5] ${
                        audStep === 2 ? 'meta-blink-target' : ''
                      }`}
                    >
                      <span>Create audience</span>
                      <ChevronDown className="h-4 w-4" />
                    </button>
                    {audStep === 2 && (
                      <BlinkTip text={L('ক্লিক করুন!', 'क्लिक करें!', 'Click Create audience!')} position="bottom" />
                    )}

                    {/* Dropdown (Step 3) */}
                    {audStep === 3 && (
                      <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-lg border border-[#DADDE1] bg-white py-1.5 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLookalike) setAudStep(4);
                          }}
                          className={`relative flex w-full flex-col px-3.5 py-2.5 text-left hover:bg-[#F0F2F5] ${
                            !isLookalike ? 'meta-blink-target bg-[#E7F3FF]' : ''
                          }`}
                        >
                          <span className="text-xs font-bold text-[#1C1E21]">Custom audience</span>
                          <span className="text-[10.5px] text-[#65676B]">
                            Connect with people who engaged
                          </span>
                          {!isLookalike && (
                            <BlinkTip text={L('এটি ক্লিক করুন!', 'इसे क्लिक करें!', 'Click here!')} position="right" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isLookalike) setAudStep(5);
                          }}
                          className={`relative flex w-full flex-col px-3.5 py-2.5 text-left hover:bg-[#F0F2F5] ${
                            isLookalike ? 'meta-blink-target bg-[#E7F3FF]' : ''
                          }`}
                        >
                          <span className="text-xs font-bold text-[#1C1E21]">Lookalike audience</span>
                          <span className="text-[10.5px] text-[#65676B]">
                            Reach new people like best customers
                          </span>
                          {isLookalike && (
                            <BlinkTip text={L('এটি ক্লিক করুন!', 'इसे क्लिक करें!', 'Click here!')} position="right" />
                          )}
                        </button>
                        <div className="px-3.5 py-2 text-xs text-[#8D949E]">Saved audience</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Search + Saved Audiences Table */}
                <div className="overflow-hidden rounded-lg border border-[#DADDE1] bg-white">
                  <div className="flex items-center gap-2 border-b border-[#EBEDF0] px-4 py-2.5">
                    <Search className="h-4 w-4 text-[#65676B]" />
                    <input
                      type="text"
                      readOnly
                      placeholder="Search audiences"
                      className="w-full text-xs text-[#4B4F56] focus:outline-none"
                    />
                  </div>

                  {savedList.length === 0 ? (
                    <div className="px-6 py-10 text-center">
                      <Users className="mx-auto h-10 w-10 text-[#BCC0C4]" />
                      <div className="mt-2 text-sm font-bold text-[#1C1E21]">
                        {L('এখনও কোনো নতুন কাস্টম অডিয়েন্স তৈরি হয়নি', 'अभी कोई ऑडियंस नहीं बना है', 'No new audiences created yet')}
                      </div>
                      <p className="mt-1 text-xs text-[#65676B]">
                        {L(
                          'ব্লিঙ্কিং নির্দেশনা মেনে উপরে "Create audience" বাটনে ক্লিক করে শুরু করুন।',
                          'ऊपर "Create audience" बटन पर क्लिक करके शुरुआत करें।',
                          'Follow the blinking button trail to build your first audience right here.'
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F5F6F7] text-[11px] font-bold text-[#4B4F56]">
                          <tr>
                            <th className="px-4 py-2.5">Name</th>
                            <th className="px-4 py-2.5">Type</th>
                            <th className="px-4 py-2.5">Availability</th>
                            <th className="px-4 py-2.5">Ad Set Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEDF0]">
                          {savedList.map((item) => (
                            <tr key={item.audienceName}>
                              <td className="px-4 py-3 font-mono font-bold text-[#1877F2]">
                                {item.audienceName}
                              </td>
                              <td className="px-4 py-3 text-[#4B4F56]">
                                {item.audienceType} · {item.retentionOrPercent}
                              </td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-semibold text-[#15803D]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                                  Ready (Saved)
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {item.attachedWhere === 'included' ? (
                                  <span className="rounded bg-[#E7F3FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1877F2]">
                                    Included in Ad Set
                                  </span>
                                ) : item.attachedWhere === 'excluded' ? (
                                  <span className="rounded bg-[#FEE2E2] px-2 py-0.5 text-[10.5px] font-semibold text-[#B91C1C]">
                                    Excluded in Ad Set
                                  </span>
                                ) : (
                                  <span className="text-[#8D949E]">Ready to attach</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* MODAL: Choose a Custom Audience Source (Step 4) */}
                {audStep === 4 && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-[680px] overflow-hidden rounded-xl bg-white shadow-2xl">
                      <div className="flex items-center justify-between border-b border-[#DADDE1] px-5 py-3.5">
                        <h3 className="text-base font-bold text-[#1C1E21]">
                          Create a custom audience
                        </h3>
                        <button
                          type="button"
                          onClick={() => setAudStep(2)}
                          className="text-[#65676B] hover:text-[#1C1E21]"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <div className="space-y-4 p-5">
                        <div>
                          <div className="mb-2 text-xs font-bold text-[#4B4F56]">Your sources</div>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {sourceCardsMeta
                              .filter((s) => s.group === 'your')
                              .map((s) => {
                                const Icon = s.icon;
                                const isTarget = s.id === targetSource;
                                const isPicked = pickedSource === s.id;
                                return (
                                  <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setPickedSource(s.id)}
                                    className={`relative flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                                      isPicked
                                        ? 'border-[#1877F2] bg-[#E7F3FF]'
                                        : 'border-[#DADDE1] hover:bg-[#F5F6F7]'
                                    } ${isTarget && !isPicked ? 'meta-blink-target bg-[#FEF2F2]' : ''}`}
                                  >
                                    <Icon className={`h-4 w-4 ${isTarget ? 'text-[#1877F2]' : 'text-[#65676B]'}`} />
                                    <div className="mt-1.5 text-xs font-bold text-[#1C1E21]">{s.title}</div>
                                    <div className="text-[10.5px] text-[#65676B]">{s.subtitle}</div>
                                    {isTarget && !isPicked && (
                                      <BlinkTip text={L('ক্লিক!', 'क्लिक!', 'Select!')} position="top" />
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>

                        <div>
                          <div className="mb-2 text-xs font-bold text-[#4B4F56]">Meta sources</div>
                          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                            {sourceCardsMeta
                              .filter((s) => s.group === 'meta')
                              .map((s) => {
                                const Icon = s.icon;
                                const isTarget = s.id === targetSource;
                                const isPicked = pickedSource === s.id;
                                return (
                                  <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setPickedSource(s.id)}
                                    className={`relative flex flex-col items-start rounded-lg border p-3 text-left transition-all ${
                                      isPicked
                                        ? 'border-[#1877F2] bg-[#E7F3FF]'
                                        : 'border-[#DADDE1] hover:bg-[#F5F6F7]'
                                    } ${isTarget && !isPicked ? 'meta-blink-target bg-[#FEF2F2]' : ''}`}
                                  >
                                    <Icon className={`h-4 w-4 ${isTarget ? 'text-[#1877F2]' : 'text-[#65676B]'}`} />
                                    <div className="mt-1.5 text-xs font-bold text-[#1C1E21]">{s.title}</div>
                                    <div className="text-[10px] text-[#65676B]">{s.subtitle}</div>
                                    {isTarget && !isPicked && (
                                      <BlinkTip text={L('ক্লিক!', 'क्लिक!', 'Select!')} position="top" />
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 border-t border-[#DADDE1] bg-[#F5F6F7] px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setAudStep(2)}
                          className="rounded-md border border-[#CCD0D5] bg-white px-4 py-1.5 text-xs font-semibold text-[#1C1E21]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={pickedSource !== targetSource}
                          onClick={() => setAudStep(5)}
                          className={`relative rounded-md bg-[#1877F2] px-5 py-1.5 text-xs font-bold text-white disabled:opacity-40 ${
                            pickedSource === targetSource ? 'meta-blink-target' : ''
                          }`}
                        >
                          Next
                          {pickedSource === targetSource && (
                            <BlinkTip text={L('Next ক্লিক!', 'Next!', 'Click Next!')} position="top" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODAL: Real Meta Creation Form (Step 5) */}
                {audStep === 5 && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-[600px] overflow-hidden rounded-xl bg-white shadow-2xl">
                      <div className="flex items-center justify-between border-b border-[#DADDE1] px-5 py-3.5">
                        <h3 className="text-base font-bold text-[#1C1E21]">
                          {isLookalike
                            ? 'Create a Lookalike audience'
                            : targetSource === 'video'
                              ? 'Create a Video custom audience'
                              : targetSource === 'customer_list'
                                ? 'Create a Customer list custom audience'
                                : targetSource === 'lead_form'
                                  ? 'Create a Lead form custom audience'
                                  : `Create a Facebook Page custom audience`}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setAudStep(2)}
                          className="text-[#65676B]"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>

                      <div className="space-y-4 p-5 text-xs">
                        {isLookalike ? (
                          <>
                            <div>
                              <label className="font-bold text-[#1C1E21]">
                                Select your lookalike source
                              </label>
                              <div className="mt-1.5 rounded-lg border border-[#1877F2] bg-[#E7F3FF] px-3 py-2 font-semibold text-[#1877F2]">
                                {activeAud?.source || `CA_${company.replace(/\s+/g, '')}_Engagers_30d`}
                              </div>
                            </div>
                            <div>
                              <label className="font-bold text-[#1C1E21]">
                                Select audience location
                              </label>
                              <div className="mt-1.5 rounded-lg border border-[#CCD0D5] bg-[#F5F6F7] px-3 py-2 text-[#1C1E21]">
                                {business.targetLocation || 'India'}
                              </div>
                            </div>
                            <div>
                              <label className="font-bold text-[#1C1E21]">
                                Select audience size ({lalPercent}%)
                              </label>
                              <input
                                type="range"
                                min={1}
                                max={5}
                                value={lalPercent}
                                onChange={(e) => setLalPercent(e.target.value)}
                                className="mt-2 w-full accent-[#1877F2]"
                              />
                              <div className="flex justify-between text-[10.5px] text-[#65676B]">
                                <span>1% (Closest match — Recommended)</span>
                                <span>5% (Broader)</span>
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <label className="font-bold text-[#1C1E21]">
                                {targetSource === 'video'
                                  ? 'Engagement'
                                  : targetSource === 'customer_list'
                                    ? 'Upload buyers / joined members CSV'
                                    : 'Page & Events'}
                              </label>
                              <button
                                type="button"
                                onClick={() => setFormEventConfirmed(true)}
                                className={`relative mt-1.5 flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left font-semibold ${
                                  formEventConfirmed
                                    ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                                    : 'meta-blink-target border-[#1877F2] bg-[#E7F3FF] text-[#1877F2]'
                                }`}
                              >
                                <span>
                                  {targetSource === 'video'
                                    ? 'People who have watched at least 50% of your video'
                                    : targetSource === 'customer_list'
                                      ? 'Customer list CSV (Phone / Email of converted buyers)'
                                      : `${company} — Everyone who engaged / Sent a message`}
                                </span>
                                {formEventConfirmed ? (
                                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                                {!formEventConfirmed && (
                                  <BlinkTip text={L('এখানে ক্লিক করে নিশ্চিত করুন!', 'कन्फ़र्म करें!', 'Click to confirm!')} position="top" />
                                )}
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div>
                                <label className="font-bold text-[#1C1E21]">Retention (days)</label>
                                <div className="mt-1 flex items-center gap-2">
                                  <input
                                    type="number"
                                    min={1}
                                    max={365}
                                    value={retentionDays}
                                    onChange={(e) => setRetentionDays(e.target.value)}
                                    className="w-24 rounded-md border border-[#CCD0D5] px-2.5 py-1.5 text-xs font-bold text-[#1C1E21]"
                                  />
                                  <span className="text-[#65676B]">days (Recommended)</span>
                                </div>
                              </div>
                              <div>
                                <label className="font-bold text-[#1C1E21]">Audience type</label>
                                <div className="mt-1.5 rounded-md bg-[#F5F6F7] px-2.5 py-1.5 font-semibold text-[#4B4F56]">
                                  {activeAud?.audienceType}
                                </div>
                              </div>
                            </div>
                          </>
                        )}

                        <div>
                          <div className="flex items-center justify-between">
                            <label className="font-bold text-[#1C1E21]">Audience name</label>
                            <button
                              type="button"
                              onClick={() => copyText('sim-aud-name', audienceNameDraft)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1877F2] hover:underline"
                            >
                              {copiedId === 'sim-aud-name' ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedId === 'sim-aud-name' ? 'Copied!' : 'Copy exact name'}</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            value={audienceNameDraft}
                            onChange={(e) => setAudienceNameDraft(e.target.value)}
                            className="mt-1 w-full rounded-md border border-[#CCD0D5] px-3 py-2 font-mono text-xs font-bold text-[#1C1E21]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 border-t border-[#DADDE1] bg-[#F5F6F7] px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setAudStep(4)}
                          className="rounded-md border border-[#CCD0D5] bg-white px-4 py-1.5 text-xs font-semibold text-[#1C1E21]"
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          disabled={!isLookalike && !formEventConfirmed}
                          onClick={handleSaveAudience}
                          className={`relative rounded-md bg-[#1877F2] px-5 py-1.5 text-xs font-bold text-white disabled:opacity-40 ${
                            isLookalike || formEventConfirmed ? 'meta-blink-target' : ''
                          }`}
                        >
                          Create audience
                          {(isLookalike || formEventConfirmed) && (
                            <BlinkTip text={L('Save করতে ক্লিক!', 'सेव करें!', 'Click Create!')} position="top" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* MODAL: Audience Created Confirmation (Step 6) */}
                {audStep === 6 && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                    <div className="w-full max-w-[500px] overflow-hidden rounded-xl bg-white p-6 text-center shadow-2xl">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-[#16A34A]" />
                      <h3 className="mt-3 text-lg font-bold text-[#1C1E21]">
                        {L('আপনার কাস্টম অডিয়েন্স সেভ হয়েছে!', 'आपका ऑडियंस बन गया!', 'Your audience was created!')}
                      </h3>
                      <p className="mt-1 font-mono text-xs font-bold text-[#1877F2]">
                        {audienceNameDraft}
                      </p>
                      <p className="mt-2 text-xs text-[#65676B]">
                        {L(
                          'এবার দেখুন এই তৈরি হওয়া অডিয়েন্সটি Ad Set-এর ঠিক কোথায় যুক্ত করবেন:',
                          'अब देखें कि इसे Ad Set में ठीक कहाँ जोड़ना है:',
                          'Now let’s see exactly WHERE to attach this saved audience inside your Ad Set!'
                        )}
                      </p>
                      <div className="mt-5 flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAudStep(7)}
                          className="meta-blink-target relative inline-flex items-center gap-1.5 rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white"
                        >
                          <span>
                            {L('Ad Set-এ কোথায় বসাবেন দেখুন →', 'Ad Set में कहाँ लगाएँ →', 'Where to Add in Ad Set →')}
                          </span>
                          <BlinkTip text={L('ক্লিক করুন!', 'क्लिक करें!', 'Next!')} position="bottom" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* AUDIENCE MODE — WHERE TO ATTACH IN AD SET (Steps 7–8)          */}
            {/* ============================================================== */}
            {mode === 'audience' && audStep >= 7 && (
              <div className="mx-auto max-w-[760px] space-y-4">
                <div className="rounded-lg border border-[#DADDE1] bg-white p-4">
                  <div className="flex items-center justify-between border-b border-[#EBEDF0] pb-2.5">
                    <div>
                      <div className="text-[11px] font-semibold text-[#65676B]">
                        {plan.campaignStep.campaignName} › Ad Set
                      </div>
                      <h3 className="text-base font-bold text-[#1C1E21]">
                        {plan.adSetStep.adSetName}
                      </h3>
                    </div>
                    <span className="rounded bg-[#E7F3FF] px-2 py-0.5 text-[11px] font-bold text-[#1877F2]">
                      Audience Controls
                    </span>
                  </div>

                  <div className="mt-4 space-y-4 text-xs">
                    {/* Include Custom Audiences box */}
                    <div>
                      <div className="font-bold text-[#1C1E21]">
                        Custom audiences (Include)
                      </div>
                      <p className="text-[11px] text-[#65676B]">
                        {L(
                          'Retargeting বা Lookalike অডিয়েন্স এখানে যোগ করুন।',
                          'Retargeting या Lookalike ऑडियंस यहाँ जोड़ें।',
                          'Add your saved Retargeting or Lookalike audiences here.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isExclusion && audStep === 7) handleAttachInAdSet();
                        }}
                        className={`relative mt-1.5 flex min-h-[46px] w-full flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-left ${
                          !isExclusion && audStep === 7
                            ? 'meta-blink-target border-[#1877F2] bg-[#E7F3FF]'
                            : 'border-[#CCD0D5] bg-[#F5F6F7]'
                        }`}
                      >
                        {attachedInclude.length === 0 ? (
                          <span className="text-[#65676B]">
                            Search existing audiences…
                          </span>
                        ) : (
                          attachedInclude.map((name) => (
                            <span
                              key={name}
                              className="inline-flex items-center gap-1 rounded-full bg-[#1877F2] px-2.5 py-1 font-mono text-[11px] font-bold text-white"
                            >
                              <Check className="h-3 w-3" />
                              {name}
                            </span>
                          ))
                        )}
                        {!isExclusion && audStep === 7 && (
                          <BlinkTip
                            text={L('এখানে ক্লিক করে যুক্ত করুন!', 'यहाँ क्लिक करके जोड़ें!', 'Click to Attach!')}
                            position="top"
                          />
                        )}
                      </button>
                    </div>

                    {/* Exclude Custom Audiences box */}
                    <div>
                      <div className="font-bold text-[#B91C1C]">
                        Exclude these custom audiences
                      </div>
                      <p className="text-[11px] text-[#65676B]">
                        {L(
                          'যারা ইতিমধ্যে কিনেছে বা জয়েন করেছে তাদের এখানে বাদ দিন।',
                          'पुराने ग्राहकों को यहाँ Exclude करें।',
                          'Exclude existing buyers/members here so you do not waste ad spend.'
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (isExclusion && audStep === 7) handleAttachInAdSet();
                        }}
                        className={`relative mt-1.5 flex min-h-[46px] w-full flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-left ${
                          isExclusion && audStep === 7
                            ? 'meta-blink-target border-[#0EA5E9] bg-[#E6FAFC]'
                            : 'border-[#CCD0D5] bg-[#F5F6F7]'
                        }`}
                      >
                        {attachedExclude.length === 0 ? (
                          <span className="text-[#65676B]">
                            Add exclusion audience…
                          </span>
                        ) : (
                          attachedExclude.map((name) => (
                            <span
                              key={name}
                              className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-1 font-mono text-[11px] font-bold text-white"
                            >
                              <Check className="h-3 w-3" />
                              {name}
                            </span>
                          ))
                        )}
                        {isExclusion && audStep === 7 && (
                          <BlinkTip
                            text={L('এখানে ক্লিক করে Exclude করুন!', 'यहाँ Exclude करें!', 'Click to Exclude!')}
                            position="top"
                          />
                        )}
                      </button>
                    </div>

                    {/* Location & Age Preview */}
                    <div className="grid grid-cols-2 gap-3 rounded-lg bg-[#F5F6F7] p-3">
                      <div>
                        <span className="text-[11px] text-[#65676B]">Location:</span>
                        <div className="font-bold text-[#1C1E21]">
                          {plan.adSetStep.locations.join(', ')}
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#65676B]">Age / Gender:</span>
                        <div className="font-bold text-[#1C1E21]">
                          {plan.adSetStep.ageMin}–{plan.adSetStep.ageMax} · {plan.adSetStep.gender}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {audStep === 8 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#16A34A]/40 bg-[#DCFCE7] p-4 text-[#14532D]">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-6 w-6 text-[#16A34A]" />
                      <div>
                        <div className="text-sm font-bold">
                          {L('সফলভাবে তৈরি ও Ad Set-এ যুক্ত হয়েছে!', 'सफलतापूर्वक बन गया और जुड़ गया!', 'Audience Created & Attached!')}
                        </div>
                        <div className="text-xs">
                          {completedNames.length}/{audiences.length}{' '}
                          {L('টি অডিয়েন্স সম্পন্ন।', 'ऑडियंस पूरे हुए।', 'audiences completed.')}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedAudIdx < audiences.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => resetForAudience(selectedAudIdx + 1)}
                          className="rounded-md bg-[#1877F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                        >
                          {L('পরের অডিয়েন্স বানান →', 'अगला ऑडियंस बनाएँ →', 'Build Next Audience →')}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803D]"
                      >
                        {L('সম্পন্ন (Done)', 'हो गया (Done)', 'Done')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* CAMPAIGN MODE — REAL META CAMPAIGN CREATION WALKTHROUGH        */}
            {/* ============================================================== */}
            {mode === 'campaign' && (
              <div className="mx-auto max-w-[920px] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DADDE1] bg-white px-4 py-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#1C1E21]">Campaigns</h2>
                    <div className="text-xs text-[#65676B]">{company}</div>
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        if (cmpStep === 0) setCmpStep(1);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md bg-[#0A7E07] px-4 py-2 text-xs font-bold text-white hover:bg-[#086906] ${
                        cmpStep === 0 ? 'meta-blink-target' : ''
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                      <span>Create</span>
                    </button>
                    {cmpStep === 0 && (
                      <BlinkTip text={L('ক্লিক করুন!', 'क्लिक करें!', 'Click + Create!')} position="bottom" />
                    )}
                  </div>
                </div>

                {/* Objective Picker Modal (Step 1) */}
                {cmpStep === 1 && (
                  <div className="rounded-xl border border-[#DADDE1] bg-white p-5 shadow-lg">
                    <h3 className="text-base font-bold text-[#1C1E21]">
                      Choose a campaign objective
                    </h3>
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {objectives.map((obj) => {
                        const isRec = obj.id === plan.objectiveStep.recommendedObjective;
                        const isPicked = pickedObjective === obj.id;
                        return (
                          <button
                            key={obj.id}
                            type="button"
                            onClick={() => setPickedObjective(obj.id)}
                            className={`relative flex flex-col items-start rounded-lg border p-3 text-left ${
                              isPicked
                                ? 'border-[#1877F2] bg-[#E7F3FF]'
                                : 'border-[#DADDE1] hover:bg-[#F5F6F7]'
                            } ${isRec && !isPicked ? 'meta-blink-target bg-[#FEF2F2]' : ''}`}
                          >
                            <div className="flex items-center gap-2 text-xs font-bold text-[#1C1E21]">
                              <span>{obj.id}</span>
                              {isRec && (
                                <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                                  Recommended
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#65676B]">{obj.desc}</div>
                            {isRec && !isPicked && (
                              <BlinkTip text={L('এটি সিলেক্ট করুন!', 'इसे चुनें!', 'Select this!')} position="top" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={pickedObjective !== plan.objectiveStep.recommendedObjective}
                        onClick={() => setCmpStep(2)}
                        className={`relative rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white disabled:opacity-40 ${
                          pickedObjective === plan.objectiveStep.recommendedObjective
                            ? 'meta-blink-target'
                            : ''
                        }`}
                      >
                        Continue
                        {pickedObjective === plan.objectiveStep.recommendedObjective && (
                          <BlinkTip text={L('Continue ক্লিক!', 'Continue!', 'Click Continue!')} position="top" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Campaign Name & Special Ad Category (Step 2) */}
                {cmpStep === 2 && (
                  <div className="space-y-4 rounded-xl border border-[#DADDE1] bg-white p-5 shadow-lg">
                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-[#1C1E21]">Campaign name</label>
                        <button
                          type="button"
                          onClick={() => copyText('sim-cmp-name', plan.campaignStep.campaignName)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1877F2]"
                        >
                          {copiedId === 'sim-cmp-name' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>{copiedId === 'sim-cmp-name' ? 'Copied!' : 'Copy name'}</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        readOnly
                        value={plan.campaignStep.campaignName}
                        className="mt-1 w-full rounded-md border border-[#1877F2] bg-[#E7F3FF] px-3 py-2 font-mono text-xs font-bold text-[#1C1E21]"
                      />
                    </div>
                    <div className="rounded-lg bg-[#F5F6F7] p-3 text-xs">
                      <span className="font-bold text-[#1C1E21]">Special Ad Categories:</span>{' '}
                      <span className="text-[#4B4F56]">{plan.campaignStep.specialAdCategory}</span>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setCmpStep(3)}
                        className="meta-blink-target relative rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white"
                      >
                        Next
                        <BlinkTip text={L('Next ক্লিক!', 'Next!', 'Click Next!')} position="top" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Budget & Bid Strategy (Step 3) */}
                {cmpStep === 3 && (
                  <div className="space-y-4 rounded-xl border border-[#DADDE1] bg-white p-5 shadow-lg">
                    <h3 className="text-sm font-bold text-[#1C1E21]">Budget &amp; Bidding</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-lg border border-[#1877F2] bg-[#E7F3FF] p-3">
                        <div className="text-[#65676B]">Recommended Daily Budget</div>
                        <div className="mt-1 text-base font-bold text-[#1877F2]">
                          {plan.campaignStep.recommendedDailyBudget}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#F5F6F7] p-3">
                        <div className="text-[#65676B]">Advantage+ campaign budget (CBO)</div>
                        <div className="mt-1 font-bold text-[#1C1E21]">
                          {plan.campaignStep.advantagePlusBudgetOn ? 'ON' : 'OFF (Set at Ad Set level)'}
                        </div>
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F5F6F7] p-3 text-xs">
                      <strong className="text-[#1C1E21]">Bid strategy:</strong>{' '}
                      {plan.campaignStep.bidStrategy}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setCmpStep(4)}
                        className="meta-blink-target relative rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white"
                      >
                        Next: Prepare Custom Audience →
                        <BlinkTip text={L('ক্লিক করুন!', 'क्लिक करें!', 'Next!')} position="top" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Campaign Walkthrough Complete (Step 4) */}
                {cmpStep === 4 && (
                  <div className="rounded-xl border border-[#16A34A]/40 bg-[#DCFCE7] p-6 text-center text-[#14532D]">
                    <TrendingUp className="mx-auto h-10 w-10 text-[#16A34A]" />
                    <h3 className="mt-2 text-lg font-bold">
                      {L('ক্যাম্পেইন সেটআপ সম্পন্ন!', 'कैंपेन सेटअप पूरा हुआ!', 'Campaign Setup Walkthrough Complete!')}
                    </h3>
                    <p className="mt-1 text-xs">
                      {L(
                        'এবার চলুন রিয়েল Meta Ads-এর মতো ব্লিঙ্কিং গাইড দেখে Custom ও Exclusion Audience বানাই এবং Ad Set-এ যুক্ত করি!',
                        'अब कस्टम ऑडियंस बनाकर Ad Set में जोड़ने का लाइव गाइड शुरू करें।',
                        'Now launch the blinking step-by-step Custom Audience walkthrough to create and attach your audiences!'
                      )}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {onSwitchToAudience && (
                        <button
                          type="button"
                          onClick={onSwitchToAudience}
                          className="meta-blink-target relative inline-flex items-center gap-1.5 rounded-md bg-[#1877F2] px-5 py-2 text-xs font-bold text-white"
                        >
                          <Sparkles className="h-4 w-4" />
                          <span>
                            {L('Custom Audience ব্লিঙ্কিং গাইড শুরু করুন →', 'कस्टम ऑडियंस गाइड शुरू करें →', 'Start Blinking Custom Audience Guide →')}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md bg-[#16A34A] px-4 py-2 text-xs font-bold text-white"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
