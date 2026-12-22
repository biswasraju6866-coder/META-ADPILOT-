import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import {
  getAdsReportingExportSteps,
  getAdvertisingSettingsGuide,
  getBillingPaymentsGuide,
  getCustomAudienceRecipes,
  getReportingColumnsGuide,
} from '../data/metaSetupGuides';

export type SetupGuideTab = 'reporting' | 'audiences' | 'settings' | 'billing';

interface MetaSetupGuidesModalProps {
  guideLanguage: GuideLanguage;
  initialTab?: SetupGuideTab;
  onClose: () => void;
  onOpenReportToNext?: () => void;
}

export function MetaSetupGuidesModal({
  guideLanguage,
  initialTab = 'reporting',
  onClose,
  onOpenReportToNext,
}: MetaSetupGuidesModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [activeTab, setActiveTab] = useState<SetupGuideTab>(initialTab);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const columns = getReportingColumnsGuide(guideLanguage);
  const exportSteps = getAdsReportingExportSteps(guideLanguage);
  const recipes = getCustomAudienceRecipes(guideLanguage);
  const advSettings = getAdvertisingSettingsGuide(guideLanguage);
  const billingItems = getBillingPaymentsGuide(guideLanguage);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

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

  const allColumnsText = columns.map((c) => c.columnName).join(', ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="meta-setup-guides-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040214]/80 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="flex max-h-[92vh] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border border-[#818CF8]/30 bg-[#110E35] text-[#F8FAFC] shadow-[0_28px_72px_rgba(0,0,0,0.72)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#818CF8]/22 bg-[#0D0A2E] px-5 py-4">
          <div>
            <h2 id="meta-setup-guides-title" className="text-base font-bold text-white sm:text-lg">
              {L(
                'Meta Ads সম্পূর্ণ সেটআপ গাইড (রিপোর্টিং, কাস্টম অডিয়েন্স, সেটিংস ও বিলিং)',
                'Meta Ads पूरा सेटअप गाइड (रिपोर्टिंग, कस्टम ऑडियंस, सेटिंग्स व बिलिंग)',
                'Meta Ads Complete Setup Guide (Reporting, Audiences, Settings & Billing)'
              )}
            </h2>
            <p className="mt-1 text-xs text-[#CBD5E1]">
              {L(
                'এজেন্টকে সঠিক রিপোর্ট জমা দেওয়া থেকে শুরু করে কাস্টম অডিয়েন্স, অ্যাডভার্টাইজিং সেটিংস ও পেমেন্ট—সব ধাপ দেখে দেখে করুন।',
                'सही रिपोर्ट निकालने से लेकर कस्टम ऑडियंस, सेटिंग्स और बिलिंग तक—हर चरण यहाँ से देखकर सेट करें।',
                'Follow exact Meta Ads Manager steps to pull reports, build Custom/Lookalike Audiences, configure Settings, and verify Billing.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guides"
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#1E1957] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#818CF8]/20 bg-[#0B092A]/90 px-4 py-2.5">
          {(
            [
              {
                id: 'reporting' as const,
                icon: BarChart3,
                label: L('১. Ads Reporting', '1. Ads Reporting', '1. Ads Reporting'),
              },
              {
                id: 'audiences' as const,
                icon: Users,
                label: L('২. Custom Audiences', '2. Custom Audiences', '2. Custom Audiences'),
              },
              {
                id: 'settings' as const,
                icon: Settings,
                label: L('৩. Advertising Settings', '3. Advertising Settings', '3. Advertising Settings'),
              },
              {
                id: 'billing' as const,
                icon: CreditCard,
                label: L('৪. Billing & Payments', '4. Billing & Payments', '4. Billing & Payments'),
              },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#6366F1] text-white'
                    : 'border border-[#818CF8]/20 bg-[#161242]/70 text-[#CBD5E1] hover:border-[#818CF8]/50 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {activeTab === 'reporting' && (
            <>
              <div className="rounded-xl border border-[#818CF8]/28 bg-[#0B092A]/90 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#F8FAFC]">
                      {L(
                        'কোন কোন রিপোর্ট ও কলাম এই এজেন্টের দরকার?',
                        'इस एजेंट को कौन से रिपोर्ट कॉलम चाहिए?',
                        'Exact Meta Ads Columns the Agent Needs'
                      )}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      {L(
                        'এই কলামগুলো থাকলে এজেন্ট নিখুঁতভাবে CPC, CPL, CTR, Frequency, Hook Rate ও লাভ-ক্ষতি বুঝতে পারবে।',
                        'इन कॉलम्स से एजेंट CPC, CPL, CTR, Frequency और ROAS सही से समझ सकता है।',
                        'With these columns, the agent accurately diagnoses CPC, CPL, CTR, Frequency, Hook Rate, and profitability.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('all-cols', allColumnsText)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/35 bg-[#161242] px-3 py-1.5 text-xs font-semibold text-[#E0E7FF] hover:bg-[#6366F1] hover:text-white"
                  >
                    {copiedId === 'all-cols' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>
                      {copiedId === 'all-cols'
                        ? L('কপি হয়েছে', 'कॉपी हुआ', 'Copied!')
                        : L('সব কলাম কপি করুন', 'सभी कॉलम कॉपी करें', 'Copy column list')}
                    </span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {columns.map((col) => (
                    <div
                      key={col.columnName}
                      className="rounded-lg border border-[#818CF8]/20 bg-[#161242]/65 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F8FAFC]">{col.columnName}</span>
                        <span className="rounded bg-[#0B092A] px-1.5 py-0.5 text-[10px] font-semibold text-[#A5B4FC]">
                          {col.category}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                        {col.whyAgentNeedsIt}
                      </p>
                      <div className="mt-1.5 text-[10.5px] font-medium text-[#6EE7B7]">
                        Target: {col.healthyBenchmark}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#34D399]/30 bg-[#10B981]/10 p-4">
                <h4 className="text-xs font-bold text-[#6EE7B7]">
                  {L(
                    'Meta Ads Reporting-এ গিয়ে ঠিক কীভাবে রিপোর্ট বানাবেন:',
                    'Meta Ads Reporting में रिपोर्ट बनाने के सटीक चरण:',
                    'How to Build & Export This Report in Meta Ads Manager:'
                  )}
                </h4>
                <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#E2E8F0]">
                  {exportSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            </>
          )}

          {activeTab === 'audiences' && (
            <div className="space-y-3">
              {recipes.map((recipe) => (
                <div
                  key={recipe.id}
                  className="rounded-xl border border-[#818CF8]/25 bg-[#0B092A]/90 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#F8FAFC]">{recipe.title}</h3>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            recipe.badge === 'Retargeting'
                              ? 'bg-[#6366F1]/25 text-[#C7D2FE]'
                              : recipe.badge === 'Lookalike'
                                ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                                : 'bg-[#F59E0B]/20 text-[#FCD34D]'
                          }`}
                        >
                          {recipe.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                        {recipe.sourcePath} · Retention: {recipe.retention}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(recipe.id, recipe.suggestedName)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/30 bg-[#161242] px-2.5 py-1 text-[11px] font-semibold text-[#C7D2FE] hover:bg-[#6366F1] hover:text-white"
                    >
                      {copiedId === recipe.id ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span className="font-mono-num">{recipe.suggestedName}</span>
                    </button>
                  </div>

                  <ol className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#E2E8F0]">
                    {recipe.clickSteps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono-num flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-[10px] font-bold text-[#C7D2FE] mt-0.5">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-2.5 rounded-md bg-[#161242]/80 px-3 py-1.5 text-[11px] text-[#A5B4FC]">
                    {recipe.whenToUse}
                  </p>
                </div>
              ))}
            </div>
          )}

          {(activeTab === 'settings' || activeTab === 'billing') && (
            <div className="space-y-2.5">
              {(activeTab === 'settings' ? advSettings : billingItems).map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleCheck(item.id)}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                      checked
                        ? 'border-[#34D399]/45 bg-[#10B981]/12'
                        : 'border-[#818CF8]/22 bg-[#0B092A]/90 hover:border-[#818CF8]/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          checked ? 'text-[#34D399]' : 'text-[#64748B]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-[#F8FAFC] sm:text-sm">
                            {item.title}
                          </h3>
                          <span className="rounded bg-[#161242] px-2 py-0.5 text-[10px] font-medium text-[#A5B4FC]">
                            {item.whereInMeta}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{item.detail}</p>
                        {item.warning && (
                          <div className="mt-2 flex items-start gap-1.5 rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-2.5 py-1.5 text-[11px] text-[#FDE68A]">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
                            <span>{item.warning}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#818CF8]/22 bg-[#0D0A2E] px-5 py-3">
          <span className="text-[11px] text-[#94A3B8]">
            {checkedIds.length}{' '}
            {L('টি চেকলিস্ট পয়েন্ট সম্পন্ন', 'चेकलिस्ट पॉइंट पूर्ण', 'checklist items verified')}
          </span>
          <div className="flex items-center gap-2">
            {onOpenReportToNext && (
              <button
                type="button"
                onClick={onOpenReportToNext}
                className="rounded-md bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#042F2E] hover:bg-[#34D399]"
              >
                {L(
                  'রিপোর্ট পেস্ট করে পরের ক্যাম্পেইন বানান →',
                  'रिपोर्ट पेस्ट करके अगला कैंपेन बनाएँ →',
                  'Paste Report → Build Next Campaign →'
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#818CF8]/30 bg-[#161242] px-4 py-1.5 text-xs font-semibold text-[#E2E8F0] hover:bg-[#1E1957]"
            >
              {L('বন্ধ করুন', 'बंद करें', 'Close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
