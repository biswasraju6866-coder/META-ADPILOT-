import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { AlertTriangle, BarChart3, BookOpen, CheckCircle2, CreditCard, Download, FileUp, LoaderCircle, Megaphone, UsersRound } from 'lucide-react';
import type { CurrencyCode, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import {
  getOutcomeCost,
  getOutcomeCount,
  parseAdsManagerCsv,
  summarizeAdsRows,
  summarizeByLevel,
  type AdsMetricSummary,
  type AdsReportRow,
  type ReportLevel,
  type ReportOutcome,
} from '../engine/adsReportEngine';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

type AdsAnalysis = {
  assessment: string;
  strengths: string[];
  concerns: string[];
  actions: Array<{ priority: 'high' | 'medium' | 'low'; title: string; evidence: string; nextStep: string }>;
};

const REPORT_KEY = 'adpilot_ads_reporting_rows_v1';
const numberFmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function money(value: number | null, currency: CurrencyCode): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const symbol: Record<CurrencyCode, string> = { INR: '₹', BDT: '৳', NPR: 'रू ', USD: '$', EUR: '€', JPY: '¥' };
  return `${symbol[currency]}${numberFmt.format(value)}`;
}

function percentage(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(2)}%`;
}

function resultValue(summary: AdsMetricSummary, outcome: ReportOutcome): number {
  return getOutcomeCount(summary, outcome);
}

const reportColumns = [
  'Reporting starts', 'Reporting ends', 'Campaign name', 'Ad set name', 'Ad name', 'Amount spent',
  'Results', 'Cost per result', 'Impressions', 'Reach', 'Frequency', 'CPM (cost per 1,000 impressions)',
  'Link clicks', 'CPC (cost per link click)', 'CTR (link click-through rate)', 'Landing page views',
  'Leads', 'Website purchases', 'Purchase conversion value', 'Attribution setting',
];

const guideTabs = ['audience', 'settings', 'billing'] as const;
type GuideTab = (typeof guideTabs)[number];
type AudienceSource = 'customer_list' | 'website' | 'engagement' | 'app' | 'lookalike';

export function AdsReportingWorkspace({ guideLanguage }: { guideLanguage: GuideLanguage }) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [rows, setRows] = useState<AdsReportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [pastedReportText, setPastedReportText] = useState('');
  const [importError, setImportError] = useState('');
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'report' | GuideTab>('report');
  const [outcome, setOutcome] = useState<ReportOutcome>('leads');
  const [level, setLevel] = useState<ReportLevel>('campaign');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [targetCost, setTargetCost] = useState('');
  const [businessContext, setBusinessContext] = useState('');
  const [analysis, setAnalysis] = useState<AdsAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [audienceSource, setAudienceSource] = useState<AudienceSource>('customer_list');
  const [audienceName, setAudienceName] = useState('');
  const [audienceGoal, setAudienceGoal] = useState('Retarget interested people');
  const [retentionDays, setRetentionDays] = useState('30');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REPORT_KEY) || 'null') as { rows?: AdsReportRow[]; name?: string } | null;
      if (saved?.rows?.length) {
        setRows(saved.rows);
        setFileName(saved.name || 'Saved report');
      }
    } catch { /* Ignore an invalid saved report. */ }
  }, []);

  useEffect(() => {
    try {
      if (rows.length) localStorage.setItem(REPORT_KEY, JSON.stringify({ rows, name: fileName }));
    } catch { /* A large report can exceed the browser's local storage limit. */ }
  }, [rows, fileName]);

  const summary = useMemo(() => summarizeAdsRows(rows), [rows]);
  const grouped = useMemo(() => summarizeByLevel(rows, level), [rows, level]);
  const chosenTarget = Number(targetCost);
  const medianCost = useMemo(() => {
    const values = grouped.map((item) => getOutcomeCost(item.metrics, outcome)).filter((value): value is number => value !== null).sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)] : null;
  }, [grouped, outcome]);

  const handlePastedReport = (text: string) => {
    setPastedReportText(text);
    setImportError('');
    setImportWarnings([]);
    setAnalysis(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setRows([]);
      setFileName('');
      return;
    }
    try {
      const parsed = parseAdsManagerCsv(trimmed);
      if (parsed.rows.length) {
        setRows(parsed.rows);
        setFileName('Pasted Report');
        setImportWarnings(parsed.warnings);
      } else {
        setRows([]);
        setFileName('');
      }
    } catch {
      setRows([]);
    }
  };

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportWarnings([]);
    setAnalysis(null);
    try {
      if (!file.name.toLowerCase().endsWith('.csv')) throw new Error('Please export an Ads Manager report as CSV.');
      if (file.size > 15 * 1024 * 1024) throw new Error('The report is over 15 MB. Filter the date range or export a smaller report.');
      const parsed = parseAdsManagerCsv(await file.text());
      if (!parsed.rows.length) throw new Error(parsed.warnings[0] || 'No usable rows found in this report.');
      setRows(parsed.rows);
      setFileName(file.name);
      setImportWarnings(parsed.warnings);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Could not read this CSV report.');
    } finally {
      event.target.value = '';
    }
  };

  const analyzeWithAgent = async () => {
    if (!rows.length) return;
    setIsAnalyzing(true);
    setAnalysisError('');
    setAnalysis(null);
    try {
      const reportRows = grouped.slice(0, 40).map(({ name, metrics }) => ({
        name,
        spend: metrics.spend,
        impressions: metrics.impressions,
        reach: metrics.reach,
        linkClicks: metrics.linkClicks,
        results: resultValue(metrics, outcome),
        costPerResult: getOutcomeCost(metrics, outcome),
        ctr: metrics.ctr,
        cpc: metrics.cpc,
        frequency: metrics.frequency,
        roas: metrics.roas,
      }));
      const response = await fetch('/api/agent/analyze-ads-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guideLanguage,
          outcome,
          targetCost: chosenTarget > 0 ? chosenTarget : null,
          businessContext,
          report: { summary, rows: reportRows },
        }),
      });
      const parsed = await safeParseJsonResponse<AdsAnalysis>(response, 'Report analysis failed. Please try again.');
      if (!parsed.ok || !parsed.data) throw new Error(parsed.error || 'Report analysis failed.');
      setAnalysis(parsed.data);
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : 'Could not analyze this report.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const downloadColumns = () => {
    const csv = `${reportColumns.map((name) => `"${name}"`).join(',')}\r\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'adpilot-meta-ads-report-columns.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const audienceInstructions = useMemo(() => {
    const name = audienceName.trim() || 'Brand | Source | Intent | Period';
    const days = Math.max(1, Math.min(365, Number(retentionDays) || 30));
    const sourceGuide: Record<AudienceSource, string[]> = {
      customer_list: [
        'Prepare a first-party customer file with only fields you have permission to use (email or phone is usually the most useful match key).',
        'In Ads Manager, open All tools → Audiences → Create audience → Custom audience → Customer list. Upload the file and map its columns.',
        'Confirm that you collected the data lawfully and have the required notice/consent for advertising. Do not upload sensitive personal data.',
        'Name the audience clearly, e.g. “Purchasers | 180d”; wait for the audience to populate before using it.',
      ],
      website: [
        'Confirm the Meta Pixel or dataset is installed and sending the event you need (for example ViewContent, AddToCart or Purchase).',
        'Open Ads Manager → All tools → Audiences → Create audience → Custom audience → Website.',
        `Choose the correct source and event/URL rule, set the retention window to ${days} days, and exclude recent purchasers when the message is for non-buyers.`,
        `Save as “${name}”. Verify the source event and audience size before building the ad set.`,
      ],
      engagement: [
        'Choose which eligible source you have: Facebook Page, Instagram account, video, lead form, event or other available engagement source.',
        'Open Ads Manager → All tools → Audiences → Create audience → Custom audience → choose the matching Meta source.',
        `Set the engagement rule and retention window (${days} days); keep the source asset and account permissions correct.`,
        `Name it “${name}” and use a relevant follow-up message. Exclude people who already completed the desired action where possible.`,
      ],
      app: [
        'Make sure the app is connected to the correct Meta app and that the required app events are being received.',
        'Open Ads Manager → All tools → Audiences → Create audience → Custom audience → App activity.',
        `Select the app and qualifying event, then set the retention window (${days} days).`,
        `Save as “${name}”; check event quality and audience status before using it.`,
      ],
      lookalike: [
        'First prepare a strong Custom Audience source (for example purchasers or qualified leads), not a broad mixed list.',
        'Open Audiences → Create audience → Lookalike audience; select the source audience and the correct target country/region.',
        'Start with a narrow similarity range when you want closer matching, then test broader reach as a separate ad set.',
        `Name it “${name}” and keep the original Custom Audience available for retargeting; a Lookalike is for prospecting.`,
      ],
    };
    return sourceGuide[audienceSource];
  }, [audienceName, audienceSource, retentionDays]);

  const tabButton = (id: 'report' | GuideTab, label: string, icon: typeof BarChart3) => {
    const Icon = icon;
    return <button key={id} type="button" onClick={() => setActiveTab(id)} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${activeTab === id ? 'bg-[#6366F1] text-white' : 'text-[#CBD5E1] hover:bg-[#1B174D]'}`}><Icon className="h-4 w-4" />{label}</button>;
  };

  const helpLink = (href: string, label: string) => <a href={href} target="_blank" rel="noreferrer" className="font-semibold text-[#A5B4FC] underline decoration-[#6366F1]/50 underline-offset-4 hover:text-white">{label}</a>;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 border-b border-[#818CFD]/20 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.16em] text-[#A5B4FC]"><BarChart3 className="h-4 w-4" /> Meta Ads workspace</div>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">{L('রিপোর্ট ও Meta গাইড', 'रिपोर्ट और Meta गाइड', 'Reports & Meta Setup')}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#AEB8D0]">{L('CSV রিপোর্ট দিন—CPC, CPL, ফলাফল ও কোন দিকটি আগে পরীক্ষা করবেন তা দেখুন। Custom Audience, settings ও billing-এর ধাপে ধাপে গাইডও এখানে।', 'CSV रिपोर्ट दें—CPC, CPL, परिणाम और अगला जाँच कदम देखें। Custom Audience, settings और billing की step-by-step guide भी यहाँ है।', 'Upload a CSV to review CPC, CPL, outcomes, and next checks. Find step-by-step Custom Audience, account settings, and billing guides here too.')}</p>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl border border-[#818CFD]/20 bg-[#0D0A2E] p-1">
          {tabButton('report', L('অ্যাড রিপোর্ট', 'Ads रिपोर्ट', 'Ads report'), BarChart3)}
          {tabButton('audience', L('অডিয়েন্স', 'ऑडियंस', 'Audiences'), UsersRound)}
          {tabButton('settings', L('সেটিংস', 'सेटिंग्स', 'Settings'), Megaphone)}
          {tabButton('billing', L('বিলিং', 'बिलिंग', 'Billing'), CreditCard)}
        </div>
      </header>

      {activeTab === 'report' && (
        <section className="mt-5 space-y-5">
          <div className="grid gap-4 xl:grid-cols-[1.15fr_.85fr]">
            <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {L('রিপোর্ট এখানে কপি-পেস্ট করুন', 'रिपोर्ट यहाँ कॉपी-पेस्ट करें', 'Paste Your Ads Report Here')}
                  </h2>
                  <p className="mt-1 text-xs text-[#9AA6C1]">
                    {L(
                      'পুরো রিপোর্ট (CSV / টেক্সট / টেবিল) কপি করে নিচের বক্সে পেস্ট করুন—কোনো ফর্ম ফিলাপ করতে হবে না।',
                      'पूरी रिपोर्ट (CSV / टेक्स्ट / टेबल) कॉपी करके नीचे पेस्ट करें—कोई फॉर्म भरने की ज़रूरत नहीं।',
                      'Paste your full report text or CSV below—no need to fill out boxes.'
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input ref={fileRef} type="file" accept=".csv,.txt,text/csv,text/plain" className="hidden" onChange={handleUpload} />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#818CFD]/25 px-3 py-2 text-xs font-semibold text-[#CBD5E1] hover:bg-[#1B174D]"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    {L('ফাইল আপলোড', 'फ़ाइल अपलोड', 'Upload file')}
                  </button>
                  <button type="button" onClick={downloadColumns} className="inline-flex items-center gap-1.5 rounded-lg border border-[#818CFD]/25 px-3 py-2 text-xs font-semibold text-[#CBD5E1] hover:bg-[#1B174D]"><Download className="h-3.5 w-3.5" />{L('কলাম তালিকা', 'कॉलम सूची', 'Columns')}</button>
                </div>
              </div>
              <textarea
                value={pastedReportText}
                onChange={(e) => handlePastedReport(e.target.value)}
                rows={7}
                placeholder={L(
                  'এখানে আপনার Ads Manager রিপোর্ট (টেক্সট বা CSV) কপি-পেস্ট করুন...',
                  'यहाँ अपनी Ads Manager रिपोर्ट (टेक्स्ट या CSV) कॉपी-पेस्ट करें...',
                  'Paste your Ads Manager report text or CSV here...'
                )}
                className="mt-4 w-full rounded-xl border border-[#818CFD]/35 bg-[#0B092A] p-3.5 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64708B] focus:border-[#818CFD] focus:outline-none"
              />
              {rows.length > 0 && (
                <p className="mt-2 text-xs font-semibold text-[#34D399]">
                  {fileName || 'Pasted Report'} · {rows.length} rows detected
                </p>
              )}
              {importError && <p className="mt-3 text-sm text-rose-300">{importError}</p>}
              {importWarnings.map((warning) => <p key={warning} className="mt-2 flex gap-2 text-xs text-amber-200"><AlertTriangle className="h-4 w-4 shrink-0" />{warning}</p>)}
              <details className="mt-4 rounded-xl border border-[#818CFD]/15 bg-[#0B092A]/70 p-3.5">
                <summary className="cursor-pointer text-xs font-bold text-[#C7D2FE]">{L('Ads Manager-এ কোন কোন column নেব?', 'Ads Manager में कौन से columns लें?', 'Which Ads Manager columns should I select?')}</summary>
                <div className="mt-3 grid gap-3 text-xs leading-relaxed sm:grid-cols-2"><div><b className="text-white">Essential</b><p className="mt-1 text-[#AAB4CC]">Campaign name · Ad set name · Ad name · Amount spent · Results · Cost per result · Reporting start/end</p></div><div><b className="text-white">For diagnosis</b><p className="mt-1 text-[#AAB4CC]">Impressions · Reach · Frequency · CPM · Link clicks · CPC (link) · CTR (link) · Landing page views · Leads/purchases · Purchase conversion value · Attribution setting</p></div></div>
                <p className="mt-3 text-xs text-[#8F9BB5]">Open Ads Manager → choose the date range → Campaigns, Ad sets or Ads → Columns → Customize columns → select metrics → Export table data as CSV. For placement/age/gender diagnosis, create a separate Breakdown export and review it separately.</p>
              </details>
              <p className="mt-3 text-xs leading-relaxed text-[#8390AA]">{L('রিপোর্টটি এই কম্পিউটারের browser profile-এ রাখা হয়। Agent-কে বিশ্লেষণের সময় শুধু নির্বাচিত aggregate metrics ও row names পাঠানো হয়; raw CSV পাঠানো হয় না।', 'रिपोर्ट इस कंप्यूटर पर रहती है। विश्लेषण के लिए agent को केवल चुने गए totals और row names भेजे जाते हैं; raw CSV नहीं।', 'The report stays in this computer’s app profile. Agent analysis sends selected aggregate metrics and row names, not the raw CSV.')}</p>
            </div>
            <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-white">{L('রিপোর্ট অ্যানালাইজ করুন', 'रिपोर्ट विश्लेषण करें', 'Analyze Report')}</h2>
                <p className="mt-1 text-xs text-[#9AA6C1]">
                  {L(
                    'বাম পাশের বক্সে রিপোর্ট পেস্ট করে নিচের বাটনে ক্লিক করলেই AI অ্যানালাইজ শুরু করবে।',
                    'बाईं ओर रिपोर्ट पेस्ट करके नीचे दिए बटन पर क्लिक करें।',
                    'Paste your report on the left and click below to analyze.'
                  )}
                </p>
                <details className="mt-4 rounded-xl border border-[#818CFD]/15 bg-[#0B092A]/70 p-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[#C7D2FE]">
                    {L('ঐচ্ছিক সেটিংস (প্রয়োজন হলে বদলান)', 'वैकल्पिक सेटिंग्स (यदि आवश्यक हो)', 'Optional settings (Outcome / Currency / Target)')}
                  </summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-xs text-[#AAB4CC]">{L('প্রধান ফলাফল', 'मुख्य परिणाम', 'Primary outcome')}<select value={outcome} onChange={(e) => setOutcome(e.target.value as ReportOutcome)} className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2 text-sm text-white"><option value="leads">Leads / CPL</option><option value="purchases">Purchases / CPA</option><option value="messages">Messaging conversations</option><option value="link_clicks">Link clicks / CPC</option></select></label>
                    <label className="text-xs text-[#AAB4CC]">{L('রিপোর্টের মুদ্রা', 'रिपोर्ट की मुद्रा', 'Report currency')}<select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2 text-sm text-white">{(['INR', 'BDT', 'NPR', 'USD', 'EUR', 'JPY'] as CurrencyCode[]).map((value) => <option key={value}>{value}</option>)}</select></label>
                    <label className="text-xs text-[#AAB4CC]">{L('আপনার লক্ষ্য CPL/CPA (ঐচ্ছিক)', 'आपका target CPL/CPA (वैकल्पिक)', 'Your target CPL/CPA (optional)')}<input type="number" min="0" value={targetCost} onChange={(e) => setTargetCost(e.target.value)} placeholder="e.g. 250" className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2 text-sm text-white placeholder:text-[#64708B]" /></label>
                    <label className="text-xs text-[#AAB4CC]">{L('ব্যবসা/অফারের তথ্য', 'व्यवसाय/ऑफ़र का संदर्भ', 'Business context')}<input value={businessContext} onChange={(e) => setBusinessContext(e.target.value)} placeholder="Offer, location, qualified lead definition" className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2 text-sm text-white placeholder:text-[#64708B]" /></label>
                  </div>
                </details>
              </div>
              <button type="button" disabled={!rows.length || isAnalyzing} onClick={analyzeWithAgent} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-4 py-3 text-sm font-bold text-white hover:bg-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-40">{isAnalyzing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <BarChart3 className="h-4 w-4" />}{isAnalyzing ? L('রিপোর্ট দেখা হচ্ছে…', 'रिपोर्ट देखी जा रही है…', 'Analyzing report…') : L('Agent-কে বিশ্লেষণ করতে দিন', 'Agent से विश्लेषण कराएँ', 'Ask Agent to analyze')}</button>
              {analysisError && <p className="mt-2 text-xs text-rose-300">{analysisError}</p>}
            </div>
          </div>

          {rows.length > 0 && <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {[
                ['Spend', money(summary.spend, currency)],
                ['Results', numberFmt.format(resultValue(summary, outcome))],
                [outcome === 'leads' ? 'CPL' : outcome === 'purchases' ? 'Cost / purchase' : outcome === 'messages' ? 'Cost / message' : 'CPC', money(outcome === 'link_clicks' ? summary.cpc : getOutcomeCost(summary, outcome), currency)],
                ['CTR (link)', percentage(summary.ctr)],
                ['ROAS', summary.roas === null ? '—' : `${summary.roas.toFixed(2)}×`],
              ].map(([label, value]) => <div key={label} className="rounded-xl border border-[#818CFD]/18 bg-[#100D32]/80 p-4"><p className="text-xs font-semibold text-[#8F9BB5]">{label}</p><p className="mt-2 text-xl font-bold text-white">{value}</p></div>)}
            </div>

            <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-white">{L('কোন স্তরে তুলনা করবেন?', 'किस स्तर पर तुलना करें?', 'Compare report rows')}</h2><p className="mt-1 text-xs text-[#8995AF]">{L('আপলোড করা রিপোর্টের ভেতরে তুলনা—বাইরের industry benchmark নয়।', 'तुलना इसी रिपोर्ट के भीतर है—बाहरी industry benchmark नहीं।', 'Comparisons use this report; no universal industry benchmark is assumed.')}</p></div><select value={level} onChange={(e) => setLevel(e.target.value as ReportLevel)} className="rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2 text-sm text-white"><option value="campaign">Campaign</option><option value="adset">Ad set</option><option value="ad">Ad</option></select></div>
              <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs"><thead className="border-b border-[#818CFD]/20 text-[#8F9BB5]"><tr><th className="py-3 pr-4">Name</th><th className="px-3 py-3 text-right">Spend</th><th className="px-3 py-3 text-right">Results</th><th className="px-3 py-3 text-right">Cost/result</th><th className="px-3 py-3 text-right">Link CTR</th><th className="px-3 py-3 text-right">Link CPC</th><th className="px-3 py-3 text-right">Frequency</th><th className="py-3 pl-3 text-right">ROAS</th></tr></thead><tbody className="divide-y divide-[#818CFD]/10">{grouped.map(({ name, metrics }) => { const cost = getOutcomeCost(metrics, outcome); const withinGoal = chosenTarget > 0 && cost !== null ? cost <= chosenTarget : null; const relative = chosenTarget > 0 ? withinGoal : cost !== null && medianCost !== null ? cost <= medianCost : null; return <tr key={name} className="text-[#CBD5E1]"><td className="max-w-[300px] truncate py-3 pr-4 font-semibold text-white" title={name}>{name}</td><td className="px-3 py-3 text-right">{money(metrics.spend, currency)}</td><td className="px-3 py-3 text-right">{numberFmt.format(resultValue(metrics, outcome))}</td><td className="px-3 py-3 text-right"><span className={relative === true ? 'text-emerald-300' : relative === false ? 'text-amber-200' : ''}>{money(cost, currency)}</span></td><td className="px-3 py-3 text-right">{percentage(metrics.ctr)}</td><td className="px-3 py-3 text-right">{money(metrics.cpc, currency)}</td><td className="px-3 py-3 text-right">{metrics.frequency?.toFixed(2) ?? '—'}</td><td className="py-3 pl-3 text-right">{metrics.roas === null ? '—' : `${metrics.roas.toFixed(2)}×`}</td></tr>; })}</tbody></table></div>
              <div className="mt-3 grid gap-2 text-xs text-[#AAB4CC] sm:grid-cols-2"><p><b className="text-white">CPC</b> = spend ÷ link clicks · <b className="text-white">CPL</b> = spend ÷ lead results · <b className="text-white">CTR</b> = link clicks ÷ impressions</p><p><b className="text-white">ROAS</b> = reported purchase value ÷ spend. Revenue return is not net profit.</p></div>
            </div>
          </>}

          {analysis && <div className="rounded-2xl border border-[#6366F1]/30 bg-[#13103B] p-5"><h2 className="flex items-center gap-2 text-lg font-bold text-white"><CheckCircle2 className="h-5 w-5 text-emerald-300" />Agent report readout</h2><p className="mt-3 text-sm leading-relaxed text-[#E2E8F0]">{analysis.assessment}</p><div className="mt-4 grid gap-4 md:grid-cols-2"><div><h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">Stronger signals</h3>{analysis.strengths.map((item) => <p key={item} className="mt-2 text-sm text-[#CBD5E1]">• {item}</p>)}</div><div><h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">Needs attention</h3>{analysis.concerns.map((item) => <p key={item} className="mt-2 text-sm text-[#CBD5E1]">• {item}</p>)}</div></div><div className="mt-5 grid gap-3 lg:grid-cols-2">{analysis.actions.map((action, i) => <article key={`${action.title}-${i}`} className="rounded-xl border border-[#818CFD]/20 bg-[#0B092A]/70 p-4"><p className="text-xs font-bold uppercase text-[#A5B4FC]">{action.priority} priority</p><h3 className="mt-1 font-bold text-white">{action.title}</h3><p className="mt-2 text-xs text-[#B9C2D7]">Evidence: {action.evidence}</p><p className="mt-2 text-sm text-[#E2E8F0]">Next step: {action.nextStep}</p></article>)}</div></div>}
        </section>
      )}

      {activeTab === 'audience' && <section className="mt-5 grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
        <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5"><h2 className="text-lg font-bold text-white">{L('Audience পরিকল্পনা করুন', 'Audience प्लान बनाएँ', 'Plan an audience')}</h2><p className="mt-1 text-sm text-[#9AA6C1]">Meta-তে Audience তৈরি হবে; এই অ্যাপ নাম, source ও exclusion rule সাজিয়ে দেবে।</p>
          <label className="mt-5 block text-xs text-[#AAB4CC]">Audience source<select value={audienceSource} onChange={(e) => setAudienceSource(e.target.value as AudienceSource)} className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2.5 text-sm text-white"><option value="customer_list">Customer list</option><option value="website">Website visitors / Pixel</option><option value="engagement">Facebook / Instagram engagement</option><option value="app">App activity</option><option value="lookalike">Lookalike prospecting</option></select></label>
          <label className="mt-3 block text-xs text-[#AAB4CC]">Audience name<input value={audienceName} onChange={(e) => setAudienceName(e.target.value)} placeholder="Brand | Purchasers | 180d" className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2.5 text-sm text-white placeholder:text-[#64708B]" /></label>
          {audienceSource !== 'customer_list' && audienceSource !== 'lookalike' && <label className="mt-3 block text-xs text-[#AAB4CC]">Retention window (days)<input type="number" min="1" max="365" value={retentionDays} onChange={(e) => setRetentionDays(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2.5 text-sm text-white" /></label>}
          <label className="mt-3 block text-xs text-[#AAB4CC]">Campaign purpose<input value={audienceGoal} onChange={(e) => setAudienceGoal(e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#818CFD]/25 bg-[#0B092A] px-3 py-2.5 text-sm text-white" /></label>
          <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-100"><AlertTriangle className="mr-1 inline h-4 w-4" />Only upload first-party data you are allowed to use for advertising. This planner does not upload contact lists or create audiences automatically.</div>
        </div>
        <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5"><h2 className="flex items-center gap-2 text-lg font-bold text-white"><UsersRound className="h-5 w-5 text-[#A5B4FC]" />{L('Meta Ads Manager-এ এইভাবে করুন', 'Meta Ads Manager में ऐसे करें', 'Follow these steps in Meta Ads Manager')}</h2><ol className="mt-4 space-y-3">{audienceInstructions.map((item, i) => <li key={item} className="flex gap-3 rounded-xl border border-[#818CFD]/12 bg-[#0B092A]/60 p-3.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-xs font-bold text-[#C7D2FE]">{i + 1}</span><p className="text-sm leading-relaxed text-[#D7DEEC]">{item}</p></li>)}</ol><div className="mt-4 text-xs">{helpLink('https://business.facebook.com/business/m/small-business/am-advertiser-success-center/ad-creation/audience', 'Meta: audience setup guidance')} · {helpLink('https://business.facebook.com/business/goals/retargeting', 'Meta: retargeting overview')}</div><p className="mt-3 text-xs text-[#8591AA]">{audienceGoal ? `Planned purpose: ${audienceGoal}.` : ''} Menu labels may vary by account and region. Check source status and exclusions before publishing.</p></div>
      </section>}

      {activeTab === 'settings' && <section className="mt-5 grid gap-4 lg:grid-cols-2">
        <GuideCard icon={<Megaphone className="h-5 w-5" />} title={L('Campaign ও Ad Set', 'Campaign और Ad Set', 'Campaign & Ad Set')} items={[
          'Choose one objective that matches the business outcome: leads, sales, messages, traffic, awareness or engagement. Keep the result definition and reporting window consistent.',
          'At Ad Set level, check conversion location and the correct lead/purchase event. For website outcomes, confirm Pixel/dataset events before spending.',
          'Set location, audience controls, placements, schedule and daily/lifetime budget for the actual market. Check account currency and time zone before the first campaign.',
          'Advantage+ audience or placements are options, not universal switches. Keep or change them based on the objective, creative coverage, and measured outcomes.',
        ]} />
        <GuideCard icon={<BookOpen className="h-5 w-5" />} title={L('Measurement ও রিপোর্ট', 'Measurement और रिपोर्ट', 'Measurement & Reporting')} items={[
          'Use the correct Meta Pixel/dataset and test the event that represents a qualified lead or completed purchase.',
          'Add UTMs to destination links when you also use website analytics. Do not add customer personal data to UTM values.',
          'Save a column preset with spend, results, cost per result, impressions, reach, frequency, CPM, link clicks, link CTR, link CPC and conversion value/ROAS when relevant.',
          'Review Campaign, Ad Set and Ad levels over matching dates and attribution settings; compare only rows with the same outcome and similar delivery period.',
        ]} />
        <GuideCard icon={<UsersRound className="h-5 w-5" />} title={L('Audience ও Access', 'Audience और Access', 'Audience & Access')} items={[
          'Verify the right Facebook Page, Instagram account, ad account, dataset and business portfolio are selected.',
          'Give people only the asset access and permissions their job requires. Remove old access and secure the account with two-factor authentication.',
          'For regulated or special-ad-category campaigns, declare the applicable category and follow the rules shown for that country and account.',
          'Keep audience exclusions intentional: exclude existing buyers from acquisition when appropriate, and avoid overlapping ad sets that compete for the same people.',
        ]} />
        <div className="rounded-2xl border border-amber-400/20 bg-[#100D32]/90 p-5"><h2 className="flex items-center gap-2 font-bold text-amber-100"><AlertTriangle className="h-5 w-5" />{L('সব switch অন করবেন না', 'हर switch on न करें', 'Do not turn on every switch')}</h2><p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">“সব Meta Ads feature অন” করা ঠিক নয়। Objective, offer, creative ও tracking setup অনুযায়ী প্রাসঙ্গিক option বেছে নিন। নতুন campaign-এ একবারে অনেক setting বদলালে কোন পরিবর্তনে ফল বদলেছে বোঝা কঠিন হয়। কোনো setting এই app আপনার Meta account-এ নিজে থেকে বদলায় না।</p></div>
      </section>}

      {activeTab === 'billing' && <section className="mt-5 grid gap-5 xl:grid-cols-[1fr_1fr]">
        <div className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5"><h2 className="flex items-center gap-2 text-lg font-bold text-white"><CreditCard className="h-5 w-5 text-[#A5B4FC]" />{L('Billing & payments checklist', 'Billing & payments checklist', 'Billing & payments checklist')}</h2><ol className="mt-4 space-y-3">{[
          'Open Meta Business Suite → Settings → Billing and payments, then select the correct ad account. Some accounts open Payment settings from Ads Manager Ad account settings.',
          'Check the ad account currency, current balance, payment status and recent payment history before increasing spend.',
          'Add a payment method accepted in your country and confirm the billing details directly in Meta. Never enter card details in AdPilot.',
          'Check available funds, card expiry, bank authorization and any failed or overdue payment. Resolve outstanding balance before restarting paused campaigns.',
          'Where available, add a backup payment method and keep the spending limit/threshold within the business cash-flow plan.',
        ].map((item, i) => <li key={item} className="flex gap-3 rounded-xl border border-[#818CFD]/12 bg-[#0B092A]/60 p-3.5"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#6366F1]/25 text-xs font-bold text-[#C7D2FE]">{i + 1}</span><p className="text-sm leading-relaxed text-[#D7DEEC]">{item}</p></li>)}</ol><p className="mt-4 text-xs text-[#8591AA]">Available payment methods, thresholds and menu names depend on country, currency and account eligibility. Confirm the amount and account before paying.</p></div>
        <div className="space-y-4"><div className="rounded-2xl border border-rose-400/20 bg-rose-500/5 p-5"><h3 className="font-bold text-rose-100">If an ad account is disabled for payment failure</h3><p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">Open the account’s payment settings, review the exact failed charge, correct the card/bank issue or choose another eligible method, then pay the due balance. Confirm delivery resumed in Ads Manager instead of assuming that the payment succeeded.</p><p className="mt-3 text-xs">{helpLink('https://en-gb.facebook.com/business/learn/video/fix-disabled-ad-account-payment-failure', 'Meta payment troubleshooting')}</p></div><GuideCard icon={<CheckCircle2 className="h-5 w-5" />} title="Before launch" items={[
          'Selected the intended ad account and currency.',
          'Payment method is active and spending limits are understood.',
          'Campaign budget and schedule match the business budget.',
          'Billing status and recent charges have been checked.',
        ]} /><p className="rounded-xl border border-[#818CFD]/15 bg-[#100D32]/70 p-4 text-xs leading-relaxed text-[#9AA6C1]">{helpLink('https://cb-iq.facebook.com/business/learn/lessons/introduction-meta-business-suite', 'Meta Business Suite billing and payment overview')} · {helpLink('https://en-gb.facebook.com/business/tools/ads-manager/help', 'Ads Manager help')}</p></div>
      </section>}
    </div>
  );
}

function GuideCard({ icon, title, items }: { icon: ReactNode; title: string; items: string[] }) {
  return <article className="rounded-2xl border border-[#818CFD]/20 bg-[#100D32]/90 p-5"><h2 className="flex items-center gap-2 font-bold text-white">{icon}{title}</h2><ul className="mt-4 space-y-3">{items.map((item) => <li key={item} className="flex gap-2 text-sm leading-relaxed text-[#CBD5E1]"><span className="mt-1 text-[#818CF8]">•</span><span>{item}</span></li>)}</ul></article>;
}
