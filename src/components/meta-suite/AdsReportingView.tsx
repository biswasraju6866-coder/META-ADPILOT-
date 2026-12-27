import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Compass,
  Download,
  FileSpreadsheet,
  Loader2,
  PauseCircle,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  Wrench,
} from 'lucide-react';
import type { BusinessProfile, CurrencyCode, GuideLanguage } from '../../types/campaign';
import type {
  AdPerformanceVerdict,
  AdsReportRowInput,
  AdsReportSummary,
  AiReportReview,
} from '../../types/metaSuite';
import {
  buildSampleMetaAdsReportRows,
  generateMetaAdsReportTemplateCsv,
  parseMetaAdsReportCsv,
} from '../../engine/adsReportingEngine';
import { tr } from '../../data/presets';
import { CopyActionButton } from '../CopyActionButton';
import { safeParseJsonResponse } from '../../utils/safeFetchJson';

interface AdsReportingViewProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  rows: AdsReportRowInput[];
  onRowsChange: (next: AdsReportRowInput[]) => void;
  currency: CurrencyCode;
  onCurrencyChange: (next: CurrencyCode) => void;
  targetCpl: string;
  onTargetCplChange: (next: string) => void;
  summary: AdsReportSummary;
  aiReview: AiReportReview | null;
  onAiReviewChange: (next: AiReportReview | null) => void;
  onAskCoach: (prompt: string) => void;
  onCreateCampaignFromReport?: (mode: 'retargeting' | 'lookalike' | 'scale', summaryText: string) => void;
}

function currencySym(code: CurrencyCode): string {
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return '₹';
}

function fmtMoney(val: number | null, code: CurrencyCode): string {
  if (val === null || !Number.isFinite(val)) return '—';
  const s = currencySym(code);
  return `${s}${val.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

interface RequiredReportColumn {
  id: string;
  metaName: string;
  group: 'breakdown' | 'metric';
  required: boolean;
  whyBn: string;
  whyHi: string;
  whyEn: string;
}

const REQUIRED_META_REPORT_COLUMNS: RequiredReportColumn[] = [
  {
    id: 'bk_campaign',
    metaName: 'Campaign name',
    group: 'breakdown',
    required: true,
    whyBn: 'কোন ক্যাম্পেইনটি চলছে তা আলাদাভাবে চেনার জন্য।',
    whyHi: 'कौन सा कैंपेन चल रहा है यह पहचानने के लिए।',
    whyEn: 'Identifies which top-level campaign generated the spend and leads.',
  },
  {
    id: 'bk_adset',
    metaName: 'Ad set name',
    group: 'breakdown',
    required: true,
    whyBn: 'কোন অডিয়েন্স বা লোকেশন ভালো ফল দিচ্ছে তা বোঝার জন্য।',
    whyHi: 'कौन सी ऑडियंस या लोकेशन बेहतर काम कर रही है यह समझने के लिए।',
    whyEn: 'Shows which audience targeting or location segment is winning.',
  },
  {
    id: 'bk_ad',
    metaName: 'Ad name',
    group: 'breakdown',
    required: true,
    whyBn: 'কোন ছবি বা ভিডিও অ্যাডটি কাজ করছে আর কোনটা বন্ধ করতে হবে তা ধরার জন্য।',
    whyHi: 'कौन सी इमेज या वीडियो ऐड काम कर रही है और किसे बंद करना है यह देखने के लिए।',
    whyEn: 'Essential to spot exact winning vs losing creatives to scale or pause.',
  },
  {
    id: 'bk_placement',
    metaName: 'Placement (Optional Breakdown)',
    group: 'breakdown',
    required: false,
    whyBn: 'Reels, Feed নাকি Audience Network-এ টাকা নষ্ট হচ্ছে তা দেখতে।',
    whyHi: 'Reels, Feed या Audience Network कहाँ पैसा खर्च हो रहा है देखने के लिए।',
    whyEn: 'Optional extra check to compare Feed vs Reels vs Stories performance.',
  },
  {
    id: 'm_spend',
    metaName: 'Amount spent',
    group: 'metric',
    required: true,
    whyBn: 'মোট কত টাকা খরচ হয়েছে এবং প্রতিটি অ্যাডের আসল খরচ বের করতে।',
    whyHi: 'कुल कितना बजट खर्च हुआ और हर ऐड की लागत निकालने के लिए।',
    whyEn: 'Total money spent — base denominator for CPC, CPL, CPM, and ROAS.',
  },
  {
    id: 'm_impressions',
    metaName: 'Impressions & Reach',
    group: 'metric',
    required: true,
    whyBn: 'অ্যাড কতবার ও কতজন নতুন মানুষের সামনে গেছে তা দেখতে।',
    whyHi: 'ऐड कितनी बार और कितने नए लोगों को दिखा यह जांचने के लिए।',
    whyEn: 'Measures ad visibility and unique people reached.',
  },
  {
    id: 'm_frequency',
    metaName: 'Frequency',
    group: 'metric',
    required: true,
    whyBn: '৩.২-এর বেশি হলে একই মানুষ বারবার দেখছে (Ad Fatigue) — ক্রিয়েটিভ বদলাতে হবে।',
    whyHi: '3.2 से ऊपर जाने पर एक ही व्यक्ति बार-बार ऐड देखता है (Ad Fatigue)।',
    whyEn: 'Above 3.2 signals Ad Fatigue — time to refresh the image/video.',
  },
  {
    id: 'm_clicks',
    metaName: 'Link clicks & CTR (link click-through rate)',
    group: 'metric',
    required: true,
    whyBn: 'মানুষ অ্যাড দেখে ক্লিক করছে কিনা (CTR ১.৫%+ হলে হুক দারুণ কাজ করছে)।',
    whyHi: 'लोग ऐड देखकर क्लिक कर रहे हैं या नहीं (CTR 1.5%+ अच्छा माना जाता है)।',
    whyEn: 'Tests if your visual hook stops the scroll (healthy target: 1.5%+).',
  },
  {
    id: 'm_cpc',
    metaName: 'CPC (cost per link click)',
    group: 'metric',
    required: true,
    whyBn: 'সিপিসি (প্রতি ক্লিকে কত খরচ) যাচাই করে অ্যাডের আগ্রহ ও প্রতিযোগিতা মাপতে।',
    whyHi: 'CPC (प्रति क्लिक खर्च) जांचकर ऐड की गुणवत्ता मापने के लिए।',
    whyEn: 'Core CPC metric — reveals if clicks are affordable or too expensive.',
  },
  {
    id: 'm_cpm',
    metaName: 'CPM (cost per 1,000 impressions)',
    group: 'metric',
    required: true,
    whyBn: 'প্রতি ১,০০০ বার দেখাতে কত টাকা নিচ্ছে Meta — অডিয়েন্স কতটা দামি বুঝতে।',
    whyHi: 'हर 1,000 इम्प्रेशन की लागत — ऑडियंस कितनी महंगी है जानने के लिए।',
    whyEn: 'Shows auction cost to reach 1,000 eyeballs in your chosen audience.',
  },
  {
    id: 'm_results',
    metaName: 'Results & Cost per result (CPL / CPA)',
    group: 'metric',
    required: true,
    whyBn: 'সিপিএল (প্রতি লিড/মেসেজ/অর্ডারে কত খরচ) — আসল লাভ-ক্ষতি বোঝার সবচেয়ে জরুরি কলাম।',
    whyHi: 'CPL (प्रति लीड/मैसेज/ऑर्डर लागत) — असली प्रदर्शन का सबसे ज़रूरी कॉलम।',
    whyEn: 'Your exact CPL / Cost per Result — decides which ads to scale or pause.',
  },
  {
    id: 'm_roas',
    metaName: 'Purchases conversion value / Purchase ROAS (Optional)',
    group: 'metric',
    required: false,
    whyBn: 'ই-কমার্স বা ওয়েবসাইট সেলস ক্যাম্পেইন হলে রিটার্ন (ROAS) মাপতে।',
    whyHi: 'ई-कॉमर्स या वेबसाइट सेल्स कैंपेन के लिए ROAS मापने के लिए।',
    whyEn: 'Include for e-commerce / Pixel purchase campaigns to track ROAS.',
  },
];

export function AdsReportingView({
  guideLanguage,
  business,
  rows,
  onRowsChange,
  currency,
  onCurrencyChange,
  targetCpl,
  onTargetCplChange,
  summary,
  aiReview,
  onAiReviewChange,
  onAskCoach,
  onCreateCampaignFromReport,
}: AdsReportingViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [checkedCols, setCheckedCols] = useState<string[]>([
    'bk_campaign',
    'bk_adset',
    'bk_ad',
    'm_spend',
    'm_impressions',
    'm_frequency',
    'm_clicks',
    'm_cpc',
    'm_cpm',
    'm_results',
  ]);
  const [copiedIds, setCopiedIds] = useState<string[]>([]);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [pastedReportText, setPastedReportText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  // Manual row form state
  const [mCampaign, setMCampaign] = useState(business.companyName ? `${business.companyName}_Leads` : '');
  const [mAdSet, setMAdSet] = useState('Local_Audience_1');
  const [mAdName, setMAdName] = useState('');
  const [mSpend, setMSpend] = useState('');
  const [mImpressions, setMImpressions] = useState('');
  const [mReach, setMReach] = useState('');
  const [mClicks, setMClicks] = useState('');
  const [mResults, setMResults] = useState('');
  const [mRevenue, setMRevenue] = useState('');

  const copyableColumnString = useMemo(
    () =>
      REQUIRED_META_REPORT_COLUMNS.filter((c) => c.required)
        .map((c) => c.metaName)
        .join(', '),
    []
  );

  const toggleCheckedCol = (id: string) => {
    setCheckedCols((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadTemplate = () => {
    const csv = generateMetaAdsReportTemplateCsv(currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meta-ads-reporting-template-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePasteReport = (text: string) => {
    setPastedReportText(text);
    setUploadError(null);
    setUploadNotice(null);
    const trimmed = text.trim();
    if (!trimmed) {
      onRowsChange([]);
      return;
    }
    const parsed = parseMetaAdsReportCsv(trimmed);
    if (parsed.rows.length > 0) {
      if (parsed.detectedCurrency) {
        onCurrencyChange(parsed.detectedCurrency);
      }
      onRowsChange(parsed.rows);
      setUploadNotice(
        L(
          `পেস্ট করা রিপোর্ট থেকে ${parsed.rows.length}টি অ্যাডের ডেটা লোড হয়েছে!`,
          `पेस्ट की गई रिपोर्ट से ${parsed.rows.length} ऐड्स का डेटा लोड हो गया है!`,
          `Loaded ${parsed.rows.length} ad rows from your pasted report!`
        )
      );
    } else {
      onRowsChange([]);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadNotice(null);
    try {
      const text = await file.text();
      const parsed = parseMetaAdsReportCsv(text);
      if (parsed.rows.length === 0) {
        setUploadError(
          parsed.warnings[0] ||
            L(
              'এই CSV ফাইলে Meta Ads-এর সঠিক কলাম পাওয়া যায়নি। আমাদের টেমপ্লেট দেখুন।',
              'इस CSV फाइल में सही Meta Ads कॉलम नहीं मिले। कृपया हमारा टेम्पलेट देखें।',
              'No valid Meta Ads rows found in this CSV. Please check our required column list.'
            )
        );
        return;
      }
      if (parsed.detectedCurrency) {
        onCurrencyChange(parsed.detectedCurrency);
      }
      onRowsChange(parsed.rows);
      onAiReviewChange(null);
      setUploadNotice(
        L(
          `"${file.name}" থেকে ${parsed.rows.length}টি অ্যাডের রিপোর্ট সফলভাবে বিশ্লেষণ করা হয়েছে!`,
          `"${file.name}" से ${parsed.rows.length} ऐड्स की रिपोर्ट सफलतापूर्वक लोड हो गई है!`,
          `Loaded and analyzed ${parsed.rows.length} ad rows from "${file.name}".`
        )
      );
    } catch {
      setUploadError('Could not read the CSV file. Please export as UTF-8 CSV (.csv) from Meta Ads Reporting.');
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadSampleReport = () => {
    setUploadError(null);
    const sample = buildSampleMetaAdsReportRows(business.companyName || 'MyBrand', currency);
    onRowsChange(sample);
    onAiReviewChange(null);
    setUploadNotice(
      L(
        '৪টি বাস্তবসম্মত নমুনা অ্যাড রিপোর্ট লোড হয়েছে (Winner, Fatigue, Conversion Leak) — নিচে প্রতিটি অ্যাডের অ্যাকশন দেখুন।',
        '4 यथार्थवादी सैंपल ऐड रिपोर्ट लोड की गई हैं — नीचे हर ऐड का विश्लेषण और अगला कदम देखें।',
        'Loaded 4 realistic sample ad rows so you can preview CPC, CPL, Frequency, and Scale/Pause diagnostics.'
      )
    );
  };

  const handleAddManualRow = (e: React.FormEvent) => {
    e.preventDefault();
    const spend = Number(mSpend);
    const impressions = Math.round(Number(mImpressions) || 0);
    const reach = Math.round(Number(mReach) || impressions);
    const clicks = Math.round(Number(mClicks) || 0);
    const results = Math.round(Number(mResults) || 0);
    const revenue = Number(mRevenue) || 0;

    if (!mAdName.trim() || !Number.isFinite(spend) || spend < 0) {
      setUploadError(
        L(
          'অ্যাডের নাম এবং সঠিক Amount Spent লিখুন।',
          'कृपया ऐड का नाम और सही Amount Spent दर्ज करें।',
          'Please enter an Ad Name and valid Amount Spent.'
        )
      );
      return;
    }

    const newRow: AdsReportRowInput = {
      id: `manual_rep_${Date.now()}`,
      campaignName: mCampaign.trim() || 'My Campaign',
      adSetName: mAdSet.trim() || 'Main Ad Set',
      adName: mAdName.trim(),
      amountSpent: spend,
      impressions,
      reach,
      linkClicks: clicks,
      results,
      revenue,
    };

    onRowsChange([newRow, ...rows]);
    onAiReviewChange(null);
    setMAdName('');
    setMSpend('');
    setMImpressions('');
    setMReach('');
    setMClicks('');
    setMResults('');
    setMRevenue('');
    setUploadError(null);
    setUploadNotice(
      L(
        `"${newRow.adName}" রিপোর্টে যোগ হয়েছে এবং CPC/CPL স্বয়ংক্রিয়ভাবে হিসাব করা হয়েছে।`,
        `"${newRow.adName}" रिपोर्ट में जोड़ दिया गया है।`,
        `Added "${newRow.adName}" and updated CPC, CPL, CTR, and action verdicts.`
      )
    );
  };

  const handleRunAiAnalysis = async () => {
    if (summary.rowCount === 0) return;
    setIsAnalyzingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/meta-suite/analyze-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          business,
          guideLanguage,
        }),
      });
      const parsed = await safeParseJsonResponse<{ review?: AiReportReview; error?: string }>(
        res,
        'AI report review could not complete right now.'
      );
      if (!parsed.ok || !parsed.data?.review) {
        throw new Error(parsed.error || 'AI report review could not complete right now.');
      }
      onAiReviewChange(parsed.data.review);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const renderVerdictBadge = (verdict: AdPerformanceVerdict) => {
    switch (verdict) {
      case 'SCALE':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6EE7B7]">
            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            <span>{L('উইনার — স্কেল করুন', 'विनर — स्केल करें', 'Winner · Scale')}</span>
          </span>
        );
      case 'PAUSE':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FCA5A5]">
            <PauseCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{L('বন্ধ করুন (Pause)', 'बंद करें (Pause)', 'Pause · Cut Waste')}</span>
          </span>
        );
      case 'REFRESH_CREATIVE':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FCD34D]">
            <RefreshCw className="h-3.5 w-3.5 shrink-0" />
            <span>{L('নতুন ক্রিয়েটিভ দিন', 'नया क्रिएटिव दें', 'Refresh Creative')}</span>
          </span>
        );
      case 'FIX_CONVERSION':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#93C5FD]">
            <Wrench className="h-3.5 w-3.5 shrink-0" />
            <span>{L('ফর্ম/অফার ঠিক করুন', 'फ़ॉर्म/ऑफ़र सुधारें', 'Fix Form / Offer')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#CBD5E1]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{L('পর্যবেক্ষণ করুন', 'मॉनिटर करें', 'Monitor')}</span>
          </span>
        );
    }
  };

  const requiredCount = REQUIRED_META_REPORT_COLUMNS.filter((c) => c.required).length;
  const checkedRequiredCount = REQUIRED_META_REPORT_COLUMNS.filter(
    (c) => c.required && checkedCols.includes(c.id)
  ).length;

  return (
    <div className="space-y-6">
      {/* SECTION 1: Step-by-Step Guide — Which Reports to Build in Real Meta Ads Reporting */}
      <section data-voice-zone="suite-reporting-columns" className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/90 p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#38BDF8]/18 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#7DD3FC]">
              {L(
                'ধাপ ১ · Meta Ads Reporting সেটআপ গাইড',
                'चरण 1 · Meta Ads Reporting सेटअप गाइड',
                'Step 1 · Meta Ads Reporting Setup Guide'
              )}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC] [text-wrap:balance]">
              {L(
                'এজেন্টকে যে রিপোর্টগুলো দেবেন (যাতে CPC, CPL ও কোন অ্যাড কাজ করছে তা বোঝা যায়)',
                'एजेंट को कौन-सी रिपोर्ट देनी है (ताकि CPC, CPL और कौन सा ऐड काम कर रहा है पता चले)',
                'Exact Report Columns to Export from Meta Ads Reporting'
              )}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
              {L(
                'আসল Meta Ads Manager-এ All tools (☰) → Ads Reporting → "+ Create report" → "Pivot table"-এ গিয়ে নিচের Breakdown ও Metrics টিক দিয়ে CSV ডাউনলোড করুন এবং ধাপ ২-এ জমা দিন।',
                'असली Meta Ads Manager में All tools (☰) → Ads Reporting → "+ Create report" → "Pivot table" में जाकर नीचे दिए Breakdown व Metrics टिक करें, CSV एक्सपोर्ट करें और चरण 2 में अपलोड करें।',
                'In real Meta Ads Manager, go to All tools (☰) → Ads Reporting → "+ Create report" → "Pivot table", tick the Breakdowns & Metrics below, export as CSV, and submit in Step 2.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <CopyActionButton
              fieldId="meta_report_cols_list"
              value={copyableColumnString}
              isCopiedBefore={copiedIds.includes('meta_report_cols_list')}
              onCopied={(id) => setCopiedIds((p) => (p.includes(id) ? p : [...p, id]))}
              guideLanguage={guideLanguage}
              labelOverride={L('কলামের তালিকা কপি', 'कॉलम लिस्ट कॉपी', 'Copy Column List')}
            />
            <a
              href="https://adsmanager.facebook.com/ads/manager/reporting/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/30 bg-[#124899] px-3 py-1.5 text-xs font-semibold text-[#BAE6FD] transition-colors hover:border-[#38BDF8] hover:bg-[#185AC0] hover:text-white whitespace-nowrap shrink-0"
            >
              <span>{L('Meta Ads Reporting খুলুন', 'Meta Ads Reporting खोलें', 'Open Meta Ads Reporting')}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* 4-Step Real Meta Click Path */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
          {[
            {
              num: '01',
              title: L('Ads Reporting খুলুন', 'Ads Reporting खोलें', 'Open Ads Reporting'),
              desc: L(
                'বাম মেনু থেকে All tools (☰) → Ads Reporting ক্লিক করে সবুজ "+ Create report" বাটনে চাপুন।',
                'बाईं ओर All tools (☰) → Ads Reporting खोलें और "+ Create report" पर क्लिक करें।',
                'Click All tools (☰) → Ads Reporting → green "+ Create report" button.'
              ),
            },
            {
              num: '02',
              title: L('Pivot table ও সময় দিন', 'Pivot table और तारीख चुनें', 'Pick Pivot Table & Dates'),
              desc: L(
                'Format-এ "Pivot table" রাখুন এবং ডান উপরে তারিখ "Last 7 days" বা "Last 14 days" দিন।',
                'Format में "Pivot table" चुनें और ऊपर दाईं ओर "Last 7 days" या "Last 14 days" चुनें।',
                'Choose "Pivot table" format and set the top-right date range to "Last 7 days" or "Last 14 days".'
              ),
            },
            {
              num: '03',
              title: L('Breakdowns ও Metrics টিক দিন', 'Breakdowns व Metrics टिक करें', 'Tick Breakdowns & Metrics'),
              desc: L(
                'ডান পাশের Customize প্যানেলে নিচের ১০টি জরুরি কলাম (Spend, CPC, CPL, CTR, Frequency, Results) টিক করুন।',
                'दाएँ Customize पैनल में नीचे दिए 10 ज़रूरी कॉलम (Spend, CPC, CPL, CTR, Frequency, Results) टिक करें।',
                'In the right Customize panel, check the 10 essential columns below (Spend, CPC, CPL, CTR, Frequency, Results).'
              ),
            },
            {
              num: '04',
              title: L('CSV Export করে জমা দিন', 'CSV Export करके अपलोड करें', 'Export CSV & Submit Below'),
              desc: L(
                'উপরে "Export" → "Formatted data (.csv)" বা "Raw data (.csv)" ডাউনলোড করে নিচে আপলোড করুন।',
                'ऊपर "Export" → "Raw data (.csv)" डाउनलोड करें और नीचे अपलोड करें।',
                'Click "Export" → "Raw data (.csv)" and upload the file in Step 2 below.'
              ),
            },
          ].map((s) => (
            <div key={s.num} className="rounded-lg bg-[#0B3C96]/85 p-3.5">
              <div className="font-mono text-xs font-semibold text-[#7DD3FC]">
                {s.num}. {s.title}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{s.desc}</p>
            </div>
          ))}
        </div>

        {/* Interactive Column Checklist mirroring Meta Customize Panel */}
        <div className="mt-5 border-t border-[#38BDF8]/18 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F8FAFC]">
              {L(
                'Meta Ads Reporting কলাম চেকলিস্ট (আসল Meta-তে প্রতিটি টিক দিয়ে এখানে মার্ক করুন)',
                'Meta Ads Reporting कॉलम चेकलिस्ट (असली Meta में टिक करते जाएं)',
                'Required Breakdowns & Metrics Checklist (Match in Real Meta Customize Panel)'
              )}
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#6EE7B7]">
              {checkedRequiredCount}/{requiredCount} {L('জরুরি কলাম নির্বাচিত', 'ज़रूरी कॉलम चुने', 'required selected')}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {REQUIRED_META_REPORT_COLUMNS.map((col) => {
              const checked = checkedCols.includes(col.id);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => toggleCheckedCol(col.id)}
                  className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                    checked
                      ? 'border-[#0EA5E9]/55 bg-[#124899]/90'
                      : 'border-[#38BDF8]/18 bg-[#0B3C96]/70 hover:border-[#38BDF8]/40'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? 'border-[#0EA5E9] bg-[#0EA5E9] text-white'
                        : 'border-[#64748B] bg-transparent'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                      <span>{col.metaName}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                      {col.group === 'breakdown' ? 'Breakdown' : 'Metric'} ·{' '}
                      {col.required
                        ? L('অবশ্যই দরকার', 'अनिवार्य', 'Required')
                        : L('ঐচ্ছিক', 'वैकल्पिक', 'Optional')}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                      {L(col.whyBn, col.whyHi, col.whyEn)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 2: Submit Report (CSV Upload / Manual Entry / Sample) */}
      <section data-voice-zone="suite-reporting-submit" className="rounded-xl border border-[#38BDF8]/22 bg-[#0E3B82]/90 p-5">
        <div className="flex flex-col justify-between gap-4 border-b border-[#38BDF8]/18 pb-4 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-medium text-[#6EE7B7]">
              {L(
                'ধাপ ২ · রিপোর্ট জমা দিন ও এজেন্ট অডিট',
                'चरण 2 · रिपोर्ट जमा करें और एजेंट ऑडिट',
                'Step 2 · Submit Report & Get CPC / CPL Action Guidance'
              )}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC]">
              {L(
                'আপনার Meta Ads রিপোর্ট এখানে জমা দিন',
                'अपनी Meta Ads रिपोर्ट यहाँ जमा करें',
                'Upload Meta Ads Reporting CSV or Enter Ad Metrics'
              )}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md canva-wave-btn px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{L('রিপোর্ট CSV আপলোড করুন', 'रिपोर्ट CSV अपलोड करें', 'Upload Report CSV')}</span>
            </button>
            <button
              type="button"
              onClick={() => setManualOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/30 bg-[#124899] px-3 py-2 text-xs font-semibold text-[#E0F7FA] transition-colors hover:bg-[#185AC0] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{L('হাতে লিখে যোগ করুন', 'मैनुअल एंट्री जोड़ें', 'Add Ad Row Manually')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/25 bg-[#0E3B82] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#185AC0] hover:text-white whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{L('CSV টেমপ্লেট', 'CSV टेम्पलेट', 'CSV Template')}</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSampleReport}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#34D399]/35 bg-[#10B981]/15 px-3 py-2 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981]/25 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{L('ডেমো রিপোর্ট দেখুন', 'डेमो रिपोर्ट देखें', 'Load Example Report')}</span>
            </button>
          </div>
        </div>

        {/* Currency & Target CPL Benchmark Controls */}
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="flex flex-col text-xs text-[#94A3B8]">
            <span>{L('কারেন্সি (Currency)', 'करेंसी (Currency)', 'Currency')}</span>
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-3 py-2 text-xs font-medium text-[#F8FAFC]"
            >
              <option value="INR">INR (₹)</option>
              <option value="BDT">BDT (৳)</option>
              <option value="NPR">NPR (रू)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="JPY">JPY (¥)</option>
            </select>
          </label>

          <label className="flex flex-col text-xs text-[#94A3B8]">
            <span>
              {L(
                `টার্গেট CPL / প্রতি লিড সর্বোচ্চ খরচ (${currencySym(currency)}) — ঐচ্ছিক`,
                `टारगेट CPL / प्रति लीड अधिकतम खर्च (${currencySym(currency)}) — वैकल्पिक`,
                `Target Max CPL / Cost per Result (${currencySym(currency)}) — Optional`
              )}
            </span>
            <input
              type="number"
              min="0"
              step="any"
              value={targetCpl}
              onChange={(e) => onTargetCplChange(e.target.value)}
              placeholder={currency === 'USD' ? 'e.g. 4.00' : 'e.g. 50'}
              className="font-mono mt-1 w-56 rounded-md border border-[#38BDF8]/28 bg-[#0B3C96] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B]"
            />
          </label>

          {rows.length > 0 && (
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isAnalyzingAi}
                onClick={handleRunAiAnalysis}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-3.5 py-2 text-xs font-semibold text-[#042F2E] transition-colors hover:bg-[#34D399] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isAnalyzingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {L(
                    'AI এজেন্ট দিয়ে গভীর অডিট করুন',
                    'AI एजेंट से डीप ऑडिट करवाएं',
                    'Run AI Agent Deep Audit'
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRowsChange([]);
                  onAiReviewChange(null);
                  setUploadNotice(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-[#F87171]/35 bg-[#EF4444]/12 px-3 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/25 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{L('সব মুছুন', 'साफ़ करें', 'Clear Report')}</span>
              </button>
            </div>
          )}
        </div>

        {uploadNotice && (
          <div className="mt-3 rounded-lg border border-[#34D399]/35 bg-[#10B981]/12 px-3.5 py-2.5 text-xs text-[#6EE7B7]">
            {uploadNotice}
          </div>
        )}
        {uploadError && (
          <div className="mt-3 rounded-lg border border-[#F87171]/35 bg-[#EF4444]/12 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
            {uploadError}
          </div>
        )}

        {/* Direct Copy-Paste Empty Box */}
        <div className="mt-4 rounded-xl border border-[#818CFD]/30 bg-[#0B3C96] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#E0F7FA]">
              {L(
                'এখানে আপনার পুরো রিপোর্ট (টেক্সট / CSV) কপি-পেস্ট করুন',
                'यहाँ अपनी पूरी रिपोर्ट (टेक्स्ट / CSV) कॉपी-पेस्ट करें',
                'Paste Your Full Report (Text / CSV) Here'
              )}
            </label>
            {pastedReportText && (
              <button
                type="button"
                onClick={() => handlePasteReport('')}
                className="text-[11px] font-semibold text-[#94A3B8] hover:text-white"
              >
                {L('মুছুন', 'साफ़ करें', 'Clear')}
              </button>
            )}
          </div>
          <textarea
            value={pastedReportText}
            onChange={(e) => handlePasteReport(e.target.value)}
            rows={6}
            placeholder={L(
              'পুরো রিপোর্টটি কপি করে এখানে পেস্ট করুন—কোনো আলাদা বক্স ফিলাপ করতে হবে না...',
              'पूरी रिपोर्ट कॉपी करके यहाँ पेस्ट करें—कोई अलग बॉक्स भरने की ज़रूरत नहीं...',
              'Paste your full report here—no need to fill out individual boxes...'
            )}
            className="mt-2.5 w-full rounded-lg border border-[#818CFD]/30 bg-[#0E3B82] p-3 font-mono text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CFD] focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#94A3B8]">
              {rows.length > 0
                ? L(
                    `${rows.length}টি অ্যাডের ডেটা পাওয়া গেছে।`,
                    `${rows.length} ऐड्स का डेटा मिला है।`,
                    `Detected ${rows.length} ad rows.`
                  )
                : L(
                    'রিপোর্ট পেস্ট করার পর ডানের বাটনে ক্লিক করে AI-কে দিন।',
                    'रिपोर्ट पेस्ट करने के बाद दाएं बटन पर क्लिक करके AI को दें।',
                    'After pasting your report, click the button to send it to AI.'
                  )}
            </span>
            <button
              type="button"
              disabled={!pastedReportText.trim() || isAnalyzingAi}
              onClick={() => {
                if (rows.length > 0) {
                  handleRunAiAnalysis();
                } else {
                  onAskCoach(
                    L(
                      `আমার এই Meta Ads রিপোর্টটি বিশ্লেষণ করো, কোন অ্যাড বন্ধ ও কোনটা স্কেল করবো বলো, এবং এর ওপর ভিত্তি করে পরের নতুন ক্যাম্পেইন ও রিটার্গেটিং সেটআপ তৈরি করে দাও:\n\n${pastedReportText.trim()}`,
                      `मेरी इस Meta Ads रिपोर्ट का विश्लेषण करें और इसके आधार पर अगला नया कैंपेन और रीटारगेटिंग सेटअप बनाएं:\n\n${pastedReportText.trim()}`,
                      `Analyze this Meta Ads report, tell me what to pause/scale, and generate the next campaign & retargeting setup:\n\n${pastedReportText.trim()}`
                    )
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-4 py-2 text-xs font-bold text-[#042F2E] transition-colors hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isAnalyzingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {L(
                  'AI দিয়ে রিপোর্ট অ্যানালাইজ ও নতুন সেটআপ তৈরি করুন',
                  'AI से रिपोर्ट एनालाइज़ करें और नया सेटअप बनाएं',
                  'Analyze Report & Generate Next Setup with AI'
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Manual Row Entry Form */}
        {manualOpen && (
          <form
            onSubmit={handleAddManualRow}
            className="mt-4 space-y-3 rounded-lg border border-[#38BDF8]/25 bg-[#0B3C96] p-4"
          >
            <div className="text-xs font-bold text-[#E0F7FA]">
              {L(
                'আপনার Ads Manager দেখে নিচের সংখ্যাগুলো বসান (CPC, CPL, CTR, Frequency নিজে থেকেই হিসাব হবে)',
                'अपने Ads Manager से संख्याएं भरें (CPC, CPL, CTR, Frequency अपने आप निकलेंगे)',
                'Enter numbers from Ads Manager (CPC, CPL, CTR & Frequency calculate automatically)'
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Campaign name</span>
                <input
                  type="text"
                  value={mCampaign}
                  onChange={(e) => setMCampaign(e.target.value)}
                  placeholder="e.g. Leads_Kolkata"
                  className="mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Ad set name</span>
                <input
                  type="text"
                  value={mAdSet}
                  onChange={(e) => setMAdSet(e.target.value)}
                  placeholder="e.g. Broad_18_35"
                  className="mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Ad name *</span>
                <input
                  type="text"
                  required
                  value={mAdName}
                  onChange={(e) => setMAdName(e.target.value)}
                  placeholder="e.g. Ad01_VideoOffer"
                  className="mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Amount spent ({currencySym(currency)}) *</span>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={mSpend}
                  onChange={(e) => setMSpend(e.target.value)}
                  placeholder="1200"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Impressions</span>
                <input
                  type="number"
                  min="0"
                  value={mImpressions}
                  onChange={(e) => setMImpressions(e.target.value)}
                  placeholder="14000"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Reach</span>
                <input
                  type="number"
                  min="0"
                  value={mReach}
                  onChange={(e) => setMReach(e.target.value)}
                  placeholder="9500"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Link clicks</span>
                <input
                  type="number"
                  min="0"
                  value={mClicks}
                  onChange={(e) => setMClicks(e.target.value)}
                  placeholder="280"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Results (Leads/Msgs)</span>
                <input
                  type="number"
                  min="0"
                  value={mResults}
                  onChange={(e) => setMResults(e.target.value)}
                  placeholder="32"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
              <label className="flex flex-col text-[11px] text-[#94A3B8]">
                <span>Revenue (Optional)</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={mRevenue}
                  onChange={(e) => setMRevenue(e.target.value)}
                  placeholder="0"
                  className="font-mono mt-1 rounded-md border border-[#38BDF8]/28 bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                className="rounded-md border border-[#38BDF8]/25 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-[#1D6CE0]"
              >
                {L('বাতিল', 'रद्द करें', 'Cancel')}
              </button>
              <button
                type="submit"
                className="rounded-md canva-wave-btn px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB]"
              >
                {L('অ্যাড যোগ করে বিশ্লেষণ করুন', 'जोड़ें और विश्लेषण करें', 'Add & Analyze Row')}
              </button>
            </div>
          </form>
        )}

        {/* EMPTY STATE OR POPULATED RESULTS */}
        {summary.rowCount === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-[#38BDF8]/30 bg-[#0B3C96]/70 px-6 py-10 text-center">
            <FileSpreadsheet className="mx-auto h-9 w-9 text-[#38BDF8]/70" />
            <h3 className="mt-3 text-sm font-bold text-[#F8FAFC]">
              {L(
                'এখনো কোনো Ads Report জমা দেওয়া হয়নি',
                'अभी तक कोई Ads Report अपलोड नहीं की गई है',
                'No Ads Report Submitted Yet'
              )}
            </h3>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#94A3B8]">
              {L(
                'Meta Ads Reporting থেকে ডাউনলোড করা CSV ফাইল আপলোড করুন, অথবা হাতে লিখে অ্যাডের ডেটা দিন। এজেন্ট সাথে সাথেই CPC, CPL, CTR, Frequency এবং কোন অ্যাড স্কেল বা বন্ধ করবেন তা দেখিয়ে দেবে।',
                'Meta Ads Reporting से डाउनलोड की गई CSV अपलोड करें या मैनुअल एंट्री करें। एजेंट तुरंत CPC, CPL, CTR, Frequency और कौन सा ऐड बंद या स्केल करना है बता देगा।',
                'Upload your exported CSV from Meta Ads Reporting or enter ad rows manually. AdPilot immediately computes CPC, CPL, CTR, Frequency, and gives exact Meta Ads Manager actions for every ad.'
              )}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Account-Wide KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: L('মোট খরচ (Spend)', 'कुल खर्च (Spend)', 'Total Spend'),
                  value: fmtMoney(summary.totalSpend, currency),
                  sub: `${summary.rowCount} ads`,
                },
                {
                  label: L('গড় CPC', 'औसत CPC', 'Avg CPC'),
                  value: fmtMoney(summary.avgCpc, currency),
                  sub: `${summary.totalLinkClicks.toLocaleString()} link clicks`,
                },
                {
                  label: L('গড় CPL / রেজাল্ট', 'औसत CPL / रिज़ल्ट', 'Avg CPL / Result'),
                  value: fmtMoney(summary.avgCpl, currency),
                  sub: `${summary.totalResults.toLocaleString()} results`,
                  tone: 'good',
                },
                {
                  label: 'Link CTR',
                  value: summary.avgCtr !== null ? `${summary.avgCtr.toFixed(2)}%` : '—',
                  sub: summary.avgCtr !== null && summary.avgCtr >= 1.5 ? 'Healthy hook' : 'Test stronger hooks',
                },
                {
                  label: 'Avg CPM',
                  value: fmtMoney(summary.avgCpm, currency),
                  sub: `${summary.totalImpressions.toLocaleString()} impr.`,
                },
                {
                  label: 'Avg Frequency',
                  value: summary.avgFrequency !== null ? `${summary.avgFrequency.toFixed(2)}x` : '—',
                  sub:
                    summary.avgFrequency !== null && summary.avgFrequency >= 3.2
                      ? 'Fatigue warning'
                      : 'Fresh delivery',
                  tone:
                    summary.avgFrequency !== null && summary.avgFrequency >= 3.2 ? 'warn' : 'neutral',
                },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-[#38BDF8]/20 bg-[#0B3C96] p-3.5">
                  <div className="text-[11px] font-medium text-[#94A3B8]">{kpi.label}</div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      kpi.tone === 'good'
                        ? 'text-[#6EE7B7]'
                        : kpi.tone === 'warn'
                          ? 'text-[#FCD34D]'
                          : 'text-[#F8FAFC]'
                    }`}
                  >
                    {kpi.value}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#94A3B8]">{kpi.sub}</div>
                </div>
              ))}
            </div>

            {/* AI Deep Optimization Review Panel (if triggered) */}
            {aiError && (
              <div className="rounded-lg border border-[#F87171]/35 bg-[#EF4444]/12 px-4 py-3 text-xs text-[#FCA5A5]">
                {aiError}
              </div>
            )}

            {aiReview && (
              <div className="rounded-xl border border-[#34D399]/35 bg-[#0E3B82]/90 p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#6EE7B7]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>
                    {L(
                      'AI অ্যাডস এজেন্টের অডিট ও পরবর্তী ৪৮ ঘণ্টার গাইড',
                      'AI ऐड्स एजेंट का ऑडिट और अगले 48 घंटे का एक्शन प्लान',
                      'AI Ads Agent Executive Audit & Next 48-Hour Plan'
                    )}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0]">{aiReview.executiveVerdict}</p>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-lg bg-[#0B3C96] p-3.5">
                    <div className="text-xs font-semibold text-[#7DD3FC]">CPC & CTR Diagnosis</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{aiReview.cpcHealth}</p>
                  </div>
                  <div className="rounded-lg bg-[#0B3C96] p-3.5">
                    <div className="text-xs font-semibold text-[#6EE7B7]">CPL & Conversion Diagnosis</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">{aiReview.cplHealth}</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <h4 className="text-xs font-bold text-[#6EE7B7]">
                      {L('উইনিং অ্যাড (স্কেল করুন)', 'विनिंग ऐड (स्केल करें)', 'Winners to Scale')}
                    </h4>
                    <ul className="mt-1.5 space-y-1.5 text-xs text-[#CBD5E1]">
                      {aiReview.winnersToScale.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#FCA5A5]">
                      {L('যেগুলো বন্ধ বা ঠিক করবেন', 'जिन्हें बंद या ठीक करें', 'Pause or Fix')}
                    </h4>
                    <ul className="mt-1.5 space-y-1.5 text-xs text-[#CBD5E1]">
                      {aiReview.losersToPauseOrFix.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-[#BAE6FD]">
                      {L('আগামী ৪৮ ঘণ্টার কাজ', 'अगले 48 घंटे के कदम', 'Next 48 Hours in Meta')}
                    </h4>
                    <ol className="mt-1.5 space-y-1.5 text-xs text-[#CBD5E1]">
                      {aiReview.next48HourSteps.map((item, i) => (
                        <li key={i}>
                          {i + 1}. {item}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div>
            )}

            {/* High-Density Per-Ad Diagnostic Table */}
            <div className="overflow-x-auto rounded-lg border border-[#38BDF8]/20">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#38BDF8]/20 bg-[#0B3C96] text-[#94A3B8]">
                    <th className="min-w-[180px] px-3 py-2.5 font-semibold">Ad / Campaign</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Spend</th>
                    <th className="px-3 py-2.5 text-right font-semibold">CPC</th>
                    <th className="px-3 py-2.5 text-right font-semibold">CTR</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Results</th>
                    <th className="px-3 py-2.5 text-right font-semibold">CPL</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Freq.</th>
                    <th className="min-w-[160px] px-3 py-2.5 font-semibold">Verdict</th>
                    <th className="w-10 px-2 py-2.5" aria-label="Remove row" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#38BDF8]/15 bg-[#0E3B82]/60">
                  {summary.evaluatedRows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#1D6CE0]/70">
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[#F8FAFC]">{row.adName}</div>
                        <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                          {row.campaignName} · {row.adSetName}
                        </div>
                      </td>
                      <td className="font-mono px-3 py-3 text-right tabular-nums text-[#F8FAFC]">
                        {fmtMoney(row.amountSpent, currency)}
                      </td>
                      <td className="font-mono px-3 py-3 text-right tabular-nums text-[#E2E8F0]">
                        {fmtMoney(row.cpc, currency)}
                      </td>
                      <td className="font-mono px-3 py-3 text-right tabular-nums text-[#E2E8F0]">
                        {row.ctr !== null ? `${row.ctr.toFixed(2)}%` : '—'}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-semibold tabular-nums text-[#6EE7B7]">
                        {row.results.toLocaleString()}
                      </td>
                      <td className="font-mono px-3 py-3 text-right font-semibold tabular-nums text-[#F8FAFC]">
                        {fmtMoney(row.cpl, currency)}
                      </td>
                      <td
                        className={`font-mono px-3 py-3 text-right tabular-nums ${
                          row.computedFrequency !== null && row.computedFrequency >= 3.2
                            ? 'font-semibold text-[#FCD34D]'
                            : 'text-[#CBD5E1]'
                        }`}
                      >
                        {row.computedFrequency !== null ? `${row.computedFrequency.toFixed(2)}x` : '—'}
                      </td>
                      <td className="px-3 py-3">{renderVerdictBadge(row.verdict)}</td>
                      <td className="px-2 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete ${row.adName}`}
                          onClick={() => onRowsChange(rows.filter((r) => r.id !== row.id))}
                          className="rounded p-1 text-[#94A3B8] hover:bg-[#EF4444]/20 hover:text-[#FCA5A5]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Concrete "Where to Go & What to Do" Cards per Ad */}
            <div>
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                {L(
                  'কোথায় গিয়ে কী করবেন (প্রতিটি অ্যাডের জন্য অ্যাকশন গাইড)',
                  'Meta Ads Manager में कहाँ जाकर क्या करें (हर ऐड का एक्शन गाइड)',
                  'Exact Optimization Actions Inside Real Meta Ads Manager'
                )}
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {summary.evaluatedRows.map((row) => (
                  <div
                    key={`act_${row.id}`}
                    className="rounded-lg border border-[#38BDF8]/22 bg-[#0B3C96]/90 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F8FAFC]">{row.adName}</span>
                      {renderVerdictBadge(row.verdict)}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                      {L(row.verdictReasonBn, row.verdictReasonHi, row.verdictReasonEn)}
                    </p>
                    <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-[#E0F7FA]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" />
                      <span>{L(row.nextActionBn, row.nextActionHi, row.nextActionEn)}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                      <Compass className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                      <span>{row.whereInMeta}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Ask Coach CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#38BDF8]/18 pt-4">
              <span className="text-xs text-[#CBD5E1]">
                {L(
                  'রিপোর্ট নিয়ে আরও প্রশ্ন আছে? ডান পাশের AI কোচ আপনার এই রিপোর্টের সব সংখ্যা পড়তে পারে।',
                  'रिपोर्ट के बारे में और सवाल हैं? AI कोच इस रिपोर्ट के सभी आंकड़े पढ़ सकता है।',
                  'Need deeper help with CPC or CPL? Your AI Coach reads this exact submitted report.'
                )}
              </span>
              <button
                type="button"
                onClick={() =>
                  onAskCoach(
                    L(
                      'আমার জমা দেওয়া Ads Report দেখে বলুন কোন অ্যাডটা এখন বন্ধ করবো, কোনটা স্কেল করবো, আর CPC ও CPL কমানোর জন্য ঠিক কী বদলাবো?',
                      'मेरी सबमिट की गई Ads Report देखकर बताएं कि कौन सा ऐड बंद करना है, किसे स्केल करना है और CPC/CPL कैसे कम करें?',
                      'Based on my submitted Ads Report, which ad should I pause right now, which should I scale, and how do I lower my CPC and CPL?'
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/35 bg-[#124899] px-3.5 py-2 text-xs font-semibold text-[#E0F7FA] hover:bg-[#1D6CE0] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{L('AI কোচকে জিজ্ঞাসা করুন', 'AI कोच से पूछें', 'Ask AI Coach About This Report')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Retargeting & Next-Step Setup Generator (Auto-generated from Report) */}
        {(rows.length > 0 || pastedReportText.trim().length > 0) && (
          <div className="mt-5 rounded-xl border border-[#F59E0B]/35 bg-[#0E3B82]/95 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#FDE68A]">
                  {L(
                    'রিপোর্ট অনুযায়ী নতুন সেটআপ ও রিটার্গেটিং প্ল্যান',
                    'रिपोर्ट के अनुसार नया सेटअप और रीटारगेटिंग प्लान',
                    'Next-Step & Retargeting Setup (Based on Your Report)'
                  )}
                </h3>
                <p className="mt-0.5 text-xs text-[#CBD5E1]">
                  {L(
                    'আপনার রিপোর্টের ফলাফল দেখে নিচে স্কেলিং ও রিটার্গেটিংয়ের জন্য রেডিমেড ক্যাম্পেইন, অ্যাডসেট ও অ্যাড কপি তৈরি করা হয়েছে—কপি করে Meta Ads Manager-এ বসান।',
                    'आपकी रिपोर्ट के आधार पर स्केलिंग और रीटारगेटिंग के लिए तैयार कैंपेन, एडसेट और ऐड कॉपी नीचे दी गई है।',
                    'Ready-to-copy Campaign, Ad Set, and Retargeting Ad copy generated from your report.'
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Card A: Next Campaign / Scale Setup */}
              <div className="rounded-lg border border-[#38BDF8]/25 bg-[#0B3C96] p-4 space-y-3">
                <div className="text-xs font-bold text-[#7DD3FC]">
                  {L('১. নতুন স্কেলিং ক্যাম্পেইন সেটআপ', '1. नया स्केलिंग कैंपेन सेटअप', '1. Next Scaling Campaign Setup')}
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded border border-[#38BDF8]/20 bg-[#0E3B82] px-3 py-2">
                    <div>
                      <span className="text-[#94A3B8]">Campaign: </span>
                      <span className="font-semibold text-white">SCALE_WINNERS_{currency}_V2</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(`SCALE_WINNERS_${currency}_V2`)}
                      className="rounded bg-[#124899] px-2 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#1D6CE0]"
                    >
                      {L('কপি', 'कॉपी', 'Copy')}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-[#38BDF8]/20 bg-[#0E3B82] px-3 py-2">
                    <div>
                      <span className="text-[#94A3B8]">Ad Set: </span>
                      <span className="font-semibold text-white">Broad_Winners_Only_Test</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText('Broad_Winners_Only_Test')}
                      className="rounded bg-[#124899] px-2 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#1D6CE0]"
                    >
                      {L('কপি', 'कॉपी', 'Copy')}
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {L(
                      'টিপস: যে অ্যাডগুলোর CPL/CPA কম, শুধু সেগুলো নতুন ক্যাম্পেইনে রাখুন এবং বাজেট ২০% বাড়ান। দুর্বল অ্যাডগুলো বন্ধ করে দিন।',
                      'टिप: केवल कम CPL/CPA वाले ऐड्स को नए कैंपेन में रखें और बजट 20% बढ़ाएं।',
                      'Tip: Keep only your lowest CPL/CPA winning ads in this new campaign and increase budget by 20%.'
                    )}
                  </p>
                </div>
              </div>

              {/* Card B: Retargeting Campaign Setup */}
              <div className="rounded-lg border border-[#F59E0B]/30 bg-[#0B3C96] p-4 space-y-3">
                <div className="text-xs font-bold text-[#FCD34D]">
                  {L('২. রিটার্গেটিং ক্যাম্পেইন সেটআপ (Retargeting)', '2. रीटारगेटिंग कैंपेन सेटअप', '2. Retargeting Campaign Setup')}
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 rounded border border-[#38BDF8]/20 bg-[#0E3B82] px-3 py-2">
                    <div>
                      <span className="text-[#94A3B8]">Campaign: </span>
                      <span className="font-semibold text-white">RETARGET_WARM_30D_{currency}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(`RETARGET_WARM_30D_${currency}`)}
                      className="rounded bg-[#124899] px-2 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#1D6CE0]"
                    >
                      {L('কপি', 'कॉपी', 'Copy')}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-[#38BDF8]/20 bg-[#0E3B82] px-3 py-2">
                    <div className="truncate">
                      <span className="text-[#94A3B8]">Audience: </span>
                      <span className="font-semibold text-white">IG/FB Engagers + 50% Video Viewers (30D)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText('IG/FB Engagers + 50% Video Viewers (30D)')}
                      className="rounded bg-[#124899] px-2 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#1D6CE0] shrink-0"
                    >
                      {L('কপি', 'कॉपी', 'Copy')}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded border border-[#38BDF8]/20 bg-[#0E3B82] px-3 py-2">
                    <div className="truncate">
                      <span className="text-[#94A3B8]">Ad Copy: </span>
                      <span className="font-semibold text-white">
                        {L(
                          'আগে আমাদের অ্যাড দেখেছিলেন? আজই অফারটি মিস করবেন না—মেসেজ করুন!',
                          'पहले हमारा ऐड देखा था? आज ही ऑफ़र पाएं—अभी मैसेज करें!',
                          'Saw our ad earlier? Claim your limited-time offer today—message us now!'
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(
                          L(
                            'আগে আমাদের অ্যাড দেখেছিলেন? আজই অফারটি মিস করবেন না—মেসেজ করুন!',
                            'पहले हमारा ऐड देखा था? आज ही ऑफ़र पाएं—अभी मैसेज करें!',
                            'Saw our ad earlier? Claim your limited-time offer today—message us now!'
                          )
                        )
                      }
                      className="rounded bg-[#124899] px-2 py-1 text-[11px] font-semibold text-[#BAE6FD] hover:bg-[#1D6CE0] shrink-0"
                    >
                      {L('কপি', 'कॉपी', 'Copy')}
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {L(
                      'গাইডেন্স: মোট বাজেটের ২০% রিটার্গেটিংয়ে দিন এবং Frequency ৩.৫-এর নিচে রাখুন। কাস্টম অডিয়েন্স বানাতে "অডিয়েন্স ও সেটিংস" ট্যাব দেখুন।',
                      'गाइडेंस: कुल बजट का 20% रीटारगेटिंग में लगाएं और Frequency 3.5 से कम रखें।',
                      'Guidance: Allocate 20% of total budget to retargeting and keep Frequency below 3.5.'
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-[#38BDF8]/20 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">
                  {L(
                    'রিপোর্ট দেখে AI নিজেই সেরা ক্যাম্পেইন সাজেস্ট করবে:',
                    'रिपोर्ट देखकर AI खुद सबसे अच्छा कैंपेन सुझाएगा:',
                    'Let AI Choose & Build the Best Next Campaign:'
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `AI-Recommended Retargeting & Scale Campaign based on report (${rows.length} ads, ${currency}).`;
                    if (onCreateCampaignFromReport) {
                      onCreateCampaignFromReport('retargeting', msg);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#042F2E] hover:bg-[#34D399] transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{L('AI-কে দিয়ে সেরা ক্যাম্পেইন সাজেস্ট ও তৈরি করান', 'AI से बेस्ट कैंपेन बनवाएं', 'Let AI Suggest & Build Best Campaign')}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
                <span>{L('অথবা নিজে বেছে নিন:', 'या खुद चुनें:', 'Or choose manually:')}</span>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Retargeting Campaign based on report (${rows.length} ads, ${currency}). Target warm IG/FB engagers & 50% video viewers.`;
                    if (onCreateCampaignFromReport) onCreateCampaignFromReport('retargeting', msg);
                    else onAskCoach(L(`এই রিপোর্ট অনুযায়ী একটি সম্পূর্ণ Retargeting Campaign (Campaign, Ad Set, Ad Copy) তৈরি করে দাও।`, `इस रिपोर्ट के आधार पर एक Retargeting Campaign बनाएं।`, `Create a full Retargeting Campaign based on this report.`));
                  }}
                  className="rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1 font-semibold text-[#FCD34D] hover:bg-[#F59E0B]/20 transition-colors"
                >
                  Retargeting
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Lookalike (1%–2%) Campaign based on winning ads in report (${rows.length} ads, ${currency}).`;
                    if (onCreateCampaignFromReport) onCreateCampaignFromReport('lookalike', msg);
                    else onAskCoach(L(`এই রিপোর্ট অনুযায়ী একটি সম্পূর্ণ Lookalike (1%–2%) Campaign তৈরি করে দাও।`, `इस रिपोर्ट के आधार पर एक Lookalike Campaign बनाएं।`, `Create a full Lookalike Campaign based on this report.`));
                  }}
                  className="rounded border border-[#38BDF8]/40 bg-[#0EA5E9]/15 px-2.5 py-1 font-semibold text-[#BAE6FD] hover:bg-[#0EA5E9]/25 transition-colors"
                >
                  Lookalike
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Scaling Campaign for top-performing ads in report (${rows.length} ads, ${currency}).`;
                    if (onCreateCampaignFromReport) onCreateCampaignFromReport('scale', msg);
                    else onAskCoach(L(`এই রিপোর্ট অনুযায়ী একটি সম্পূর্ণ Scaling Campaign তৈরি করে দাও।`, `इस रिपोर्ट के आधार पर एक Scaling Campaign बनाएं।`, `Create a full Scaling Campaign based on this report.`));
                  }}
                  className="rounded border border-[#38BDF8]/30 bg-[#124899] px-2.5 py-1 font-semibold text-[#E0F7FA] hover:bg-[#1D6CE0] transition-colors"
                >
                  Scaling
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
