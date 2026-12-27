import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import type {
  ExtractedReportBusiness,
  NextCampaignBlueprint,
  NextCampaignType,
} from '../types/nextCampaign';
import { tr } from '../data/presets';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface NextCampaignFromReportModalProps {
  business: BusinessProfile;
  currentPlan: CampaignPlan | null;
  guideLanguage: GuideLanguage;
  initialReportText?: string;
  initialPreviousScript?: string;
  intelligenceSummaryReport?: string;
  onClose: () => void;
  onLoadGeneratedCampaign: (
    plan: CampaignPlan,
    label: string,
    extractedBusiness?: ExtractedReportBusiness
  ) => void;
  onOpenSetupGuides?: (tab: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
}

type ResultTab = 'summary' | 'audiences' | 'rules' | 'scripts';

export function NextCampaignFromReportModal({
  business,
  currentPlan,
  guideLanguage,
  initialReportText = '',
  initialPreviousScript = '',
  intelligenceSummaryReport = '',
  onClose,
  onLoadGeneratedCampaign,
  onOpenSetupGuides,
}: NextCampaignFromReportModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [reportText, setReportText] = useState(initialReportText);
  const [previousScript, setPreviousScript] = useState(initialPreviousScript);
  const [targetType, setTargetType] = useState<NextCampaignType>('ai_recommended');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<NextCampaignBlueprint | null>(null);
  const [resultTab, setResultTab] = useState<ResultTab>('summary');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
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
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
  };

  const handleGenerate = async () => {
    if (!reportText.trim()) {
      setError(
        L(
          'অনুগ্রহ করে প্রথমে আপনার Meta Ads রিপোর্ট বা Lead Intelligence সারাংশ এখানে পেস্ট করুন।',
          'कृपया पहले अपनी Meta Ads रिपोर्ट या विश्लेषण सारांश यहाँ पेस्ट करें।',
          'Please paste your Meta Ads report or Lead Intelligence summary first.'
        )
      );
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/agent/build-next-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pastedReportText: reportText.trim(),
          previousAdScripts: previousScript.trim(),
          targetCampaignType: targetType,
          business: { ...business, guideLanguage },
          currentPlan,
          guideLanguage,
        }),
      });

      const parsed = await safeParseJsonResponse<{ blueprint?: NextCampaignBlueprint }>(
        res,
        L(
          'পরবর্তী ক্যাম্পেইন প্ল্যান তৈরি করা যায়নি। আবার চেষ্টা করুন।',
          'अगला कैंपेन प्लान नहीं बन पाया। दोबारा प्रयास करें।',
          'Could not build next campaign blueprint. Please try again.'
        )
      );

      if (!parsed.ok || !parsed.data?.blueprint) {
        throw new Error(parsed.error || 'Could not generate blueprint.');
      }

      setBlueprint(parsed.data.blueprint);
      setResultTab('summary');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  };

  const typeOptions: Array<{
    id: NextCampaignType;
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'ai_recommended',
      title: L('AI ঠিক করুক', 'AI तय करे', 'Let AI Decide'),
      subtitle: L('রিপোর্ট দেখে সেরাটা বাছবে', 'रिपोर्ट देखकर सबसे सही चुनेगा', 'Best option from report'),
    },
    {
      id: 'retargeting',
      title: 'Retargeting',
      subtitle: L('আগ্রহী/ভিডিও দর্শকদের জন্য', 'Warm दर्शकों के लिए', 'Warm engagers & drop-offs'),
    },
    {
      id: 'scaling',
      title: 'Scaling',
      subtitle: L('উইনিং অ্যাডের বাজেট বাড়াতে', 'विनिंग ऐड का बजट बढ़ाने हेतु', 'Scale profitable winners'),
    },
    {
      id: 'lookalike',
      title: 'Lookalike (1%)',
      subtitle: L('নতুন ক্রেতা খুঁজতে', 'नए ग्राहक खोजने हेतु', 'Clone best existing buyers'),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="next-campaign-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3C96]/82 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[93vh] w-full max-w-[1020px] flex-col overflow-hidden rounded-2xl border border-[#38BDF8]/32 bg-[#0E3B82] text-[#F8FAFC] shadow-[0_28px_76px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#38BDF8]/22 bg-[#0B3C96] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#34D399]" />
              <h2 id="next-campaign-modal-title" className="text-base font-bold text-white sm:text-lg">
                {L(
                  'রিপোর্ট পেস্ট করুন → উইনিং স্ক্রিপ্ট, কাস্টম অডিয়েন্স ও পরের ক্যাম্পেইন বানান',
                  'रिपोर्ट पेस्ट करें → विनिंग स्क्रिप्ट, ऑडियंस व अगला कैंपेन बनाएँ',
                  'Paste Report → Build Retargeting, Scaling or Lookalike Campaign'
                )}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {L(
                'আপনার ১ মাসের (বা যেকোনো) অ্যাড রিপোর্ট ও আগের অ্যাড স্ক্রিপ্ট দিলে এজেন্ট নিজেই উইনিং স্ক্রিপ্ট, কাস্টম অডিয়েন্স, রুলস এবং নতুন ক্যাম্পেইন সাজিয়ে দেবে।',
                'अपनी रिपोर्ट और पिछली ऐड स्क्रिप्ट यहाँ पेस्ट करें—एजेंट विनिंग स्क्रिप्ट, कस्टम ऑडियंस, रूल्स और नया कैंपेन बना देगा।',
                'Paste your campaign report and previous ad script. AI identifies the winning script and builds your exact next campaign with audiences, rules, and new scripts.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close next campaign builder"
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#185AC0] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {!blueprint ? (
            <div className="space-y-4">
              {/* Step 1: Paste Report */}
              <div className="rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96]/90 p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="pasted-meta-report" className="text-xs font-bold text-[#F8FAFC]">
                    {L(
                      '১. আপনার Meta Ads রিপোর্ট বা Lead Intelligence সারাংশ পেস্ট করুন *',
                      '1. अपनी Meta Ads रिपोर्ट या विश्लेषण सारांश पेस्ट करें *',
                      '1. Paste your Meta Ads Report or Intelligence Summary *'
                    )}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {intelligenceSummaryReport && (
                      <button
                        type="button"
                        onClick={() => setReportText(intelligenceSummaryReport)}
                        className="rounded-md border border-[#34D399]/40 bg-[#10B981]/15 px-2.5 py-1 text-[11px] font-semibold text-[#6EE7B7] hover:bg-[#10B981] hover:text-[#0B3C96]"
                      >
                        {L(
                          'ইন্টেলিজেন্স রিপোর্ট বসান',
                          'इंटेलिजेंस रिपोर्ट भरें',
                          'Use Intelligence Report'
                        )}
                      </button>
                    )}
                    {onOpenSetupGuides && (
                      <button
                        type="button"
                        onClick={() => onOpenSetupGuides('reporting')}
                        className="text-[11px] font-semibold text-[#7DD3FC] hover:underline"
                      >
                        {L('কোন রিপোর্ট আনবেন?', 'कौन सी रिपोर्ट लाएँ?', 'Which report to copy?')}
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  id="pasted-meta-report"
                  rows={6}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder={L(
                    'এখানে আপনার Meta Ads Reporting-এর কপি করা ডেটা / CSV বা Lead Intelligence থেকে পাওয়া রিপোর্ট পেস্ট করুন... (যেমন: Amount spent, Results, CPL, CPC, CTR, CPM, Frequency, Messages, Orders, Profit)',
                    'यहाँ Meta Ads Reporting से कॉपी किया डेटा या Lead Intelligence रिपोर्ट पेस्ट करें...',
                    'Paste your copied Meta Ads report rows, CSV metrics (Amount spent, Results, CPL, CPC, CTR, CPM, Frequency, ROAS), or Lead Intelligence Summary here...'
                  )}
                  className="w-full rounded-lg border border-[#38BDF8]/30 bg-[#0E3B82] p-3 text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              {/* Step 2: Previous Ad Script / Offer (explicitly asked, never auto-filled from unrelated campaign!) */}
              <div className="rounded-xl border border-[#F59E0B]/30 bg-[#0B3C96]/90 p-4">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="previous-ad-script" className="text-xs font-bold text-[#FDE68A]">
                    {L(
                      '২. আগে যে অফার বা অ্যাড স্ক্রিপ্টটি চালিয়েছিলেন তা এখানে পেস্ট করুন (উইনিং স্ক্রিপ্ট চেনার জন্য)',
                      '2. पहले चलाया गया ऑफर या ऐड स्क्रिप्ट यहाँ पेस्ट करें',
                      '2. Paste the Previous Offer / Ad Script you ran (for THIS report)'
                    )}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentPlan?.adStep.primaryTextVariations?.[0]?.text && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviousScript(currentPlan.adStep.primaryTextVariations[0].text)
                        }
                        className="rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/25"
                      >
                        {L(
                          'বর্তমান ক্যাম্পেইনের লেখা বসান',
                          'वर्तमान कैंपेन स्क्रिप्ट भरें',
                          'Use active campaign script'
                        )}
                      </button>
                    )}
                    <span className="text-[10.5px] font-medium text-[#CBD5E1]">
                      {L('একাধিক হলে Ad 1 / Ad 2 লিখুন', 'एक से ज़्यादा हो तो Ad 1 / Ad 2 लिखें', 'Label Ad 1 / Ad 2 if multiple')}
                    </span>
                  </div>
                </div>
                <textarea
                  id="previous-ad-script"
                  rows={5}
                  value={previousScript}
                  onChange={(e) => setPreviousScript(e.target.value)}
                  placeholder={L(
                    'যে কোম্পানির রিপোর্ট দিয়েছেন, তার আসল অফার ও অ্যাড স্ক্রিপ্ট এখানে পেস্ট করুন (নতুন কোম্পানি হলে এজেন্ট রিপোর্ট ও এই অফার দেখেই একদম নতুন ক্যাম্পেইন বানাবে)...',
                    'जिस कंपनी की रिपोर्ट है, उसका असली ऑफर और ऐड स्क्रिप्ट यहाँ पेस्ट करें...',
                    'Paste the exact offer / ad copy / video script belonging to this report. If it is a different brand from your open tab, AI creates a brand-new campaign strictly for this brand...'
                  )}
                  className="w-full rounded-lg border border-[#F59E0B]/30 bg-[#0E3B82] p-3 text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#F59E0B] focus:outline-none"
                />
              </div>

              {/* Step 3: Next Campaign Type */}
              <div>
                <div className="mb-2 text-xs font-bold text-[#F8FAFC]">
                  {L(
                    '৩. কোন ধরনের পরের ক্যাম্পেইন বানাতে চান?',
                    '3. अगला कैंपेन किस प्रकार का बनाना है?',
                    '3. Which Next Campaign do you want to build?'
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {typeOptions.map((opt) => {
                    const active = targetType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTargetType(opt.id)}
                        className={`rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[#34D399] bg-[#10B981]/18 text-white shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                            : 'border-[#38BDF8]/22 bg-[#0B3C96]/85 text-[#CBD5E1] hover:border-[#38BDF8]/55 hover:text-white'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.title}</div>
                        <div className="mt-0.5 text-[11px] opacity-80">{opt.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-[#F87171]/40 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
                  {error}
                </div>
              )}
            </div>
          ) : (
            /* Results Blueprint View */
            <div className="space-y-4">
              {/* Banner */}
              <div className="flex flex-col gap-3 rounded-xl border border-[#34D399]/35 bg-[#10B981]/12 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-[#10B981]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#6EE7B7]">
                      <TrendingUp className="h-3 w-3" />
                      {blueprint.chosenTypeLabel}
                    </span>
                    {blueprint.extractedBusiness?.companyName && (
                      <span className="inline-flex items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#0EA5E9]/25 px-2 py-0.5 text-[10px] font-bold text-[#E0F7FA]">
                        {blueprint.isDifferentCompany
                          ? L('নতুন কোম্পানি:', 'नई कंपनी:', 'New Brand:')
                          : L('কোম্পানি:', 'कंपनी:', 'Brand:')}{' '}
                        {blueprint.extractedBusiness.companyName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
                    {blueprint.executiveSummary}
                  </p>
                  {blueprint.extractedBusiness && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-[#CBD5E1]">
                      <span>
                        <strong className="text-white">Location:</strong>{' '}
                        {blueprint.extractedBusiness.targetLocation}
                      </span>
                      <span>
                        <strong className="text-white">Daily Budget:</strong>{' '}
                        {blueprint.extractedBusiness.currency}{' '}
                        {blueprint.extractedBusiness.dailyBudget}
                      </span>
                      <span>
                        <strong className="text-white">Goal:</strong>{' '}
                        {blueprint.extractedBusiness.goal}
                      </span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setBlueprint(null)}
                  className="shrink-0 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-3 py-1.5 text-[11px] font-semibold text-[#E2E8F0] hover:bg-[#185AC0]"
                >
                  {L('রিপোর্ট বদলান', 'रिपोर्ट बदलें', 'Edit Report')}
                </button>
              </div>

              {/* Result Tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-[#38BDF8]/20 pb-2">
                {(
                  [
                    { id: 'summary' as const, icon: Sparkles, label: L('উইনিং স্ক্রিপ্ট ও বিশ্লেষণ', 'विनिंग स्क्रिप्ट', 'Winning Script & Why') },
                    { id: 'audiences' as const, icon: Users, label: L('কাস্টম ও লুকঅ্যালাইক অডিয়েন্স', 'ऑडियंस सेटअप', 'Custom & Lookalike Audiences') },
                    { id: 'rules' as const, icon: ShieldCheck, label: L('রুলস, সেটিংস ও বিলিং', 'रूल्स व सेटिंग्स', 'Rules, Settings & Billing') },
                    { id: 'scripts' as const, icon: FileText, label: L('নতুন অ্যাড স্ক্রিপ্ট', 'नई ऐड स्क्रिप्ट', 'New Ad Scripts') },
                  ]
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setResultTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        resultTab === t.id
                          ? 'bg-[#0EA5E9] text-white'
                          : 'border border-[#38BDF8]/20 bg-[#0B3C96] text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {resultTab === 'summary' && (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96]/90 p-4">
                    <h3 className="text-xs font-bold text-[#7DD3FC]">
                      {L('কেন এই ক্যাম্পেইন এখন সেরা?', 'यह अगला कैंपेन क्यों?', 'Why Launch This Campaign Next')}
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#E2E8F0]">
                      {blueprint.whyThisCampaignNext.map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-[#F59E0B]/30 bg-[#0B3C96]/90 p-4 space-y-2.5">
                    <h3 className="text-xs font-bold text-[#FDE68A]">
                      {L('আগের স্ক্রিপ্ট বিশ্লেষণ (Winning Script)', 'पिछली स्क्रिप्ट विश्लेषण', 'Previous Script & Winner Analysis')}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#F8FAFC]">
                      {blueprint.winningScriptAnalysis.verdict}
                    </p>
                    {blueprint.winningScriptAnalysis.missingScriptNote && (
                      <div className="flex items-start gap-1.5 rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-2.5 py-2 text-[11px] text-[#FDE68A]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{blueprint.winningScriptAnalysis.missingScriptNote}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-[11px]">
                      <div className="rounded-lg bg-[#10B981]/10 p-2.5 border border-[#34D399]/25">
                        <div className="font-bold text-[#6EE7B7]">Winning Elements</div>
                        <ul className="mt-1 space-y-1 text-[#E2E8F0]">
                          {blueprint.winningScriptAnalysis.winningElements.map((w, i) => (
                            <li key={i}>• {w}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg bg-[#EF4444]/10 p-2.5 border border-[#F87171]/25">
                        <div className="font-bold text-[#FCA5A5]">Fix / Weak Spots</div>
                        <ul className="mt-1 space-y-1 text-[#FEE2E2]">
                          {blueprint.winningScriptAnalysis.weakElements.map((w, i) => (
                            <li key={i}>• {w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {resultTab === 'audiences' && (
                <div className="space-y-3">
                  {blueprint.customAudienceSteps.map((aud, idx) => (
                    <div
                      key={`${aud.audienceName}-${idx}`}
                      className="rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96]/90 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num text-sm font-bold text-[#F8FAFC]">
                              {aud.audienceName}
                            </span>
                            <span className="rounded bg-[#0EA5E9]/25 px-2 py-0.5 text-[10px] font-bold text-[#BAE6FD]">
                              {aud.audienceType}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                            {aud.source} · {aud.retentionOrPercent}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(`aud-${idx}`, aud.audienceName)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-2.5 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white"
                        >
                          {copiedId === `aud-${idx}` ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          <span>Copy name</span>
                        </button>
                      </div>
                      <ol className="mt-2.5 space-y-1 text-xs leading-relaxed text-[#E2E8F0]">
                        {aud.steps.map((s, si) => (
                          <li key={si}>
                            {si + 1}. {s}
                          </li>
                        ))}
                      </ol>
                      <p className="mt-2 text-[11px] text-[#6EE7B7]">{aud.whyNeeded}</p>
                    </div>
                  ))}
                </div>
              )}

              {resultTab === 'rules' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {blueprint.automatedRules.map((rule, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96]/90 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F8FAFC]">{rule.ruleName}</span>
                          <span className="rounded bg-[#0E3B82] px-1.5 py-0.5 text-[10px] font-semibold text-[#7DD3FC]">
                            {rule.level}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-[11px] text-[#CBD5E1]">
                          <div>
                            <strong className="text-[#E2E8F0]">If:</strong> {rule.condition}
                          </div>
                          <div>
                            <strong className="text-[#6EE7B7]">Then:</strong> {rule.action}
                          </div>
                          <div>
                            <strong className="text-[#7DD3FC]">Run:</strong> {rule.schedule}
                          </div>
                        </div>
                        <p className="mt-2 text-[11px] text-[#94A3B8]">{rule.explanation}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-[#38BDF8]/22 bg-[#0B3C96]/90 p-3.5">
                      <h4 className="text-xs font-bold text-[#BAE6FD]">Advertising Settings Check</h4>
                      <ul className="mt-2 space-y-1.5 text-[11px] text-[#E2E8F0]">
                        {blueprint.advertisingSettingsChecklist.map((item, i) => (
                          <li key={i}>✓ {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl border border-[#34D399]/25 bg-[#0B3C96]/90 p-3.5">
                      <h4 className="text-xs font-bold text-[#6EE7B7]">Billing & Payments Check</h4>
                      <ul className="mt-2 space-y-1.5 text-[11px] text-[#E2E8F0]">
                        {blueprint.billingPreLaunchChecks.map((item, i) => (
                          <li key={i}>✓ {item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {resultTab === 'scripts' && (
                <div className="space-y-3">
                  {blueprint.newAdScripts.map((script, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#38BDF8]/25 bg-[#0B3C96]/90 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-[#7DD3FC]">{script.label}</h3>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              `script-${idx}`,
                              `Hook: ${script.hook}\n\nPrimary Text:\n${script.primaryText}\n\nHeadline: ${script.headline}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-2.5 py-1 text-[11px] font-semibold text-[#E0F7FA] hover:bg-[#0EA5E9] hover:text-white"
                        >
                          {copiedId === `script-${idx}` ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === `script-${idx}` ? 'Copied!' : 'Copy script'}</span>
                        </button>
                      </div>
                      <div className="text-xs text-[#FDE68A]">
                        <strong>3-Sec Hook:</strong> {script.hook}
                      </div>
                      <div className="rounded-lg bg-[#0E3B82] p-3 text-xs leading-relaxed text-[#F8FAFC] whitespace-pre-line">
                        {script.primaryText}
                      </div>
                      <div className="text-xs text-[#6EE7B7]">
                        <strong>Headline:</strong> {script.headline}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        <strong>Video / Visual Direction:</strong> {script.videoDirection}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#38BDF8]/22 bg-[#0B3C96] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#38BDF8]/30 bg-[#0E3B82] px-4 py-2 text-xs font-semibold text-[#E2E8F0] hover:bg-[#185AC0]"
          >
            {L('বন্ধ করুন', 'बंद करें', 'Cancel')}
          </button>

          {!blueprint ? (
            <button
              type="button"
              disabled={isLoading || !reportText.trim()}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-md canva-wave-btn px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {L('রিপোর্ট ও স্ক্রিপ্ট বিশ্লেষণ হচ্ছে...', 'रिपोर्ट व स्क्रिप्ट विश्लेषण हो रहा है...', 'Analyzing Report & Scripts...')}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {L(
                      'পরবর্তী ক্যাম্পেইন তৈরি করুন',
                      'अगला कैंपेन तैयार करें',
                      'Build Next Campaign Blueprint'
                    )}
                  </span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onLoadGeneratedCampaign(
                  blueprint.nextCampaignPlan,
                  blueprint.chosenTypeLabel,
                  blueprint.extractedBusiness
                )
              }
              className="inline-flex items-center gap-2 rounded-md bg-[#10B981] px-5 py-2 text-xs font-bold text-[#042F2E] transition-colors hover:bg-[#34D399]"
            >
              <span>
                {L(
                  'সম্পূর্ণ ক্যাম্পেইন ও পাবলিশ শিটে খুলুন',
                  'पूरा कैंपेन व पब्लिश शीट में खोलें',
                  'Open as Full Campaign & Publish Sheet'
                )}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
