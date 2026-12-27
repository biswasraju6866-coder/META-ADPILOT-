import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  Table2,
  Wrench,
  X,
} from 'lucide-react';
import type { CurrencyCode, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { MetaNavPathStepper, type NavPathStep } from './MetaNavPathStepper';
import { MetaLeftMenuScreenshotGuide } from './MetaLeftMenuScreenshotGuide';

type ModalTab = 'overview' | 'capi' | 'sheets' | 'checklist';
type PartnerChoice = 'gtm' | 'shopify' | 'woocommerce' | 'manual';

interface EventsManagerCapiModalProps {
  open: boolean;
  guideLanguage: GuideLanguage;
  currency: CurrencyCode;
  businessName: string;
  onClose: () => void;
}

const DATASET_STORAGE_KEY = 'adpilot_events_dataset_id_v1';
const TEST_CODE_STORAGE_KEY = 'adpilot_events_test_code_v1';
const CHECKLIST_STORAGE_KEY = 'adpilot_capi_checklist_v1';

const SHEET_HEADERS = [
  'event_time',
  'event_name',
  'event_id',
  'lead_id',
  'email',
  'phone',
  'first_name',
  'last_name',
  'city',
  'value',
  'currency',
  'status',
  'capi_sent',
];

function buildAppsScript(datasetId: string, testCode: string, defaultCurrency: CurrencyCode): string {
  const safeId = datasetId.trim() || 'YOUR_DATASET_ID_HERE';
  const safeTest = testCode.trim();
  return `/**
 * Meta Conversions API (CAPI) ← Google Sheets Sync (100% Free!)
 * ------------------------------------------------------------------
 * Security First:
 * 1) Never paste your Access Token directly into this code if sharing.
 * 2) Go to Apps Script → Project Settings (⚙️) → Script properties → Add:
 *      Property: META_CAPI_TOKEN
 *      Value:    (your token from Events Manager → Settings → Generate access token)
 * 3) Add a Time-driven Trigger for: sendPendingCapiEvents (every 15 minutes)
 */

const DATASET_ID = '${safeId}';
const API_VERSION = 'v21.0';
const DEFAULT_CURRENCY = '${defaultCurrency}';
const TEST_EVENT_CODE = '${safeTest}'; // Clear this after Test Events shows "Received"
const ALLOWED_STATUSES = ['qualified', 'converted', 'won', 'booked', 'paid'];

function sha256Hex(value) {
  if (!value) return '';
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(value).trim().toLowerCase(),
    Utilities.Charset.UTF_8
  );
  return bytes
    .map(function (b) {
      const v = b < 0 ? b + 256 : b;
      return ('0' + v.toString(16)).slice(-2);
    })
    .join('');
}

function normalizePhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\\D/g, '');
  if (!digits) return '';
  // Default India (+91) if 10 digits without country code
  if (digits.length === 10) return '91' + digits;
  return digits;
}

function toUnixSeconds(rawDate) {
  if (!rawDate) return Math.floor(Date.now() / 1000);
  const dt = rawDate instanceof Date ? rawDate : new Date(rawDate);
  if (isNaN(dt.getTime())) return Math.floor(Date.now() / 1000);
  return Math.floor(dt.getTime() / 1000);
}

function sendPendingCapiEvents() {
  const token = PropertiesService.getScriptProperties().getProperty('META_CAPI_TOKEN');
  if (!token) {
    throw new Error('Missing META_CAPI_TOKEN in Project Settings → Script properties.');
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return;

  const headers = data[0].map(function (h) {
    return String(h).trim().toLowerCase();
  });
  const col = function (name) {
    return headers.indexOf(name);
  };

  const statusIdx = col('status');
  const sentIdx = col('capi_sent');
  if (statusIdx === -1 || sentIdx === -1) {
    throw new Error('Sheet must contain "status" and "capi_sent" columns.');
  }

  const endpoint =
    'https://graph.facebook.com/' + API_VERSION + '/' + DATASET_ID + '/events?access_token=' + encodeURIComponent(token);

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const status = String(row[statusIdx] || '').trim().toLowerCase();
    const alreadySent = String(row[sentIdx] || '').trim();
    if (!ALLOWED_STATUSES.includes(status) || alreadySent.startsWith('SENT')) {
      continue;
    }

    const email = row[col('email')];
    const phone = normalizePhone(row[col('phone')]);
    const firstName = row[col('first_name')];
    const lastName = row[col('last_name')];
    const city = row[col('city')];
    const leadId = String(row[col('lead_id')] || '').trim();
    const eventName = String(row[col('event_name')] || 'Lead').trim();
    const eventId = String(row[col('event_id')] || ('gs_' + r + '_' + Date.now())).trim();
    const valueNum = Number(row[col('value')] || 0);
    const currency = String(row[col('currency')] || DEFAULT_CURRENCY).trim().toUpperCase();

    const userData = {};
    if (email) userData.em = [sha256Hex(email)];
    if (phone) userData.ph = [sha256Hex(phone)];
    if (firstName) userData.fn = [sha256Hex(firstName)];
    if (lastName) userData.ln = [sha256Hex(lastName)];
    if (city) userData.ct = [sha256Hex(city)];
    if (leadId) userData.lead_id = leadId;

    const payload = {
      data: [
        {
          event_name: eventName,
          event_time: toUnixSeconds(row[col('event_time')]),
          event_id: eventId,
          action_source: leadId ? 'system_generated' : 'website',
          user_data: userData,
          custom_data: {
            currency: currency,
            value: isNaN(valueNum) ? 0 : valueNum,
            lead_event_source: 'Google Sheets CRM',
            event_source: 'crm',
          },
        },
      ],
    };

    if (TEST_EVENT_CODE) {
      payload.test_event_code = TEST_EVENT_CODE;
    }

    const res = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });

    const code = res.getResponseCode();
    if (code >= 200 && code < 300) {
      sheet.getRange(r + 1, sentIdx + 1).setValue('SENT ' + new Date().toISOString().slice(0, 16));
    } else {
      sheet.getRange(r + 1, sentIdx + 1).setValue('ERR ' + code + ': ' + res.getContentText().slice(0, 90));
    }
  }
}
`;
}

export function EventsManagerCapiModal({
  open,
  guideLanguage,
  currency,
  businessName,
  onClose,
}: EventsManagerCapiModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [tab, setTab] = useState<ModalTab>('overview');
  const [partner, setPartner] = useState<PartnerChoice>('gtm');
  const [datasetId, setDatasetId] = useState<string>(() => {
    try {
      return localStorage.getItem(DATASET_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [testCode, setTestCode] = useState<string>(() => {
    try {
      return localStorage.getItem(TEST_CODE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DATASET_STORAGE_KEY, datasetId);
    } catch {
      // ignore
    }
  }, [datasetId]);

  useEffect(() => {
    try {
      localStorage.setItem(TEST_CODE_STORAGE_KEY, testCode);
    } catch {
      // ignore
    }
  }, [testCode]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedSteps));
    } catch {
      // ignore
    }
  }, [checkedSteps]);

  const appsScriptCode = useMemo(
    () => buildAppsScript(datasetId, testCode, currency),
    [datasetId, testCode, currency]
  );

  if (!open) return null;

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
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadCsvTemplate = () => {
    const sample1 = [
      new Date().toISOString().slice(0, 10),
      'Lead',
      'evt_1001',
      '123456789012345',
      'customer@example.com',
      '919876543210',
      'Rahul',
      'Das',
      'Kolkata',
      '0',
      currency,
      'Qualified',
      '',
    ];
    const sample2 = [
      new Date().toISOString().slice(0, 10),
      'Purchase',
      'evt_1002',
      '',
      'buyer@example.com',
      '919811122233',
      'Priya',
      'Sen',
      'Howrah',
      '1500',
      currency,
      'Won',
      '',
    ];
    const csv = [SHEET_HEADERS.join(','), sample1.join(','), sample2.join(',')].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meta_capi_google_sheet_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleCheck = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const checklistItems = [
    {
      id: 'chk_dataset',
      title: L('১. Events Manager → Connect data থেকে Dataset / Pixel তৈরি করুন', '1. Events Manager में Dataset / Pixel बनाएं', '1. Create Dataset / Pixel in Events Manager → Connect data'),
      desc: L('ওয়েবসাইট হলে Web, আর Google Sheet/CRM লিডের জন্য CRM সিলেক্ট করুন।', 'वेबसाइट के लिए Web और Google Sheet हेतु CRM चुनें।', 'Choose Web for site events, CRM for offline/Sheet lead status.'),
    },
    {
      id: 'chk_partner',
      title: L('২. Partner Integration (GTM / Shopify / WooCommerce) বা ম্যানুয়াল Pixel যুক্ত করুন', '2. Partner Integration या मैनुअल Pixel लगाएं', '2. Connect GTM, Shopify, WooCommerce, or manual Pixel code'),
      desc: L('ওয়েবসাইট না থাকলে এটি স্কিপ করে সরাসরি Step 3-এ CRM CAPI সেট করতে পারেন।', 'वेबसाइट न हो तो सीधे Step 3 (CRM CAPI) पर जाएं।', 'No website? Skip straight to Step 3 for CRM/Google Sheets CAPI.'),
    },
    {
      id: 'chk_token',
      title: L('৩. Dataset Settings → Conversions API → Generate access token নিন', '3. Dataset Settings से Access Token जनरेट करें', '3. Generate Access Token in Dataset Settings → Conversions API'),
      desc: L('টোকেনটি কখনো কাউকে শেয়ার করবেন না—শুধু Apps Script → Script properties-এ রাখুন।', 'टोकन को केवल Apps Script properties में सुरक्षित रखें।', 'Store token safely in Apps Script → Script properties only.'),
    },
    {
      id: 'chk_sheet',
      title: L('৪. Google Sheet-এ Row 1 হেডার বসিয়ে Apps Script (Code.gs) ও ১৫ মিনিটের Trigger দিন', '4. Google Sheet में हेडर + Apps Script + 15-min Trigger लगाएं', '4. Paste Sheet headers, Code.gs script & set 15-min Trigger'),
      desc: L('যখনই status কলামে Qualified / Won / Paid লিখবেন, ১৫ মিনিটে Meta-তে সিগন্যাল চলে যাবে।', 'status = Qualified/Won होते ही डेटा Meta को चला जाएगा।', 'Updating status to Qualified/Won/Paid automatically sends hashed event to Meta.'),
    },
    {
      id: 'chk_test',
      title: L('৫. Events Manager → Test events দিয়ে ইভেন্ট "Received" হয়েছে কিনা যাচাই করুন', '5. Test events में "Received" वेरीफाई करें', '5. Verify "Received" inside Events Manager → Test events'),
      desc: L('যাচাই শেষ হলে Script থেকে TEST_EVENT_CODE ফাঁকা করে সেভ করে দিন।', 'टेस्ट होने पर TEST_EVENT_CODE खाली करके सेव करें।', 'Once verified, clear TEST_EVENT_CODE so live events count properly.'),
    },
  ];

  const completionPct = Math.round((checkedSteps.length / checklistItems.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Events Manager, CAPI and Google Sheets Setup Guide"
      className="fixed inset-0 z-[66] flex items-center justify-center bg-[#0B3C96]/75 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[93vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white text-[#1C1E21] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDDFE2] bg-gradient-to-r from-[#F0F9FF] via-[#ECFEFF] to-[#ECFDF5] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] via-[#0EA5E9] to-[#10B981] text-white shadow-sm">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
                {L(
                  'Events Manager + CAPI + Google Sheets (সম্পূর্ণ সেটআপ গাইড)',
                  'Events Manager + CAPI + Google Sheets (पूरी सेटअप गाइड)',
                  'Events Manager, Conversions API & Google Sheets Guide'
                )}
              </h2>
              <p className="text-[11px] text-[#475569]">
                {L(
                  `${businessName}-এর জন্য Meta Pixel, CAPI Token এবং একদম ফ্রিতে Google Sheet সিঙ্ক করার স্টেপ-বাই-স্টেপ নির্দেশনা।`,
                  `${businessName} के लिए Meta Pixel, CAPI और फ्री Google Sheet सिंक करने की पूरी गाइड।`,
                  `Step-by-step Meta Pixel, CAPI token & free Google Sheets CRM sync for ${businessName}.`
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Events Manager guide"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] bg-white px-4 py-2">
          {(
            [
              { id: 'overview', label: L('১. Events Manager Overview', '1. Overview', '1. Overview'), icon: Layers },
              { id: 'capi', label: L('২. Dataset ও CAPI Token', '2. CAPI Token', '2. CAPI Token'), icon: KeyRound },
              { id: 'sheets', label: L('৩. Google Sheets সিঙ্ক (ফ্রি!)', '3. Google Sheets (Free)', '3. Google Sheets CAPI'), icon: FileSpreadsheet },
              { id: 'checklist', label: L(`৪. টুলস ও চেকলিস্ট (${completionPct}%)`, `4. चेकलिस्ट (${completionPct}%)`, `4. Tools & Checklist (${completionPct}%)`), icon: CheckCircle2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] text-white shadow-xs'
                    : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body (with sleek left-side scrollbar) */}
        <div className="left-scrollbar left-scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-[#F8FAFC] p-4 sm:p-5">
          {/* Real Meta Left-Sidebar + All Tools Screenshot with Blinking Click Pins */}
          <div className="mb-4">
            <MetaLeftMenuScreenshotGuide
              mode="events_manager"
              guideLanguage={guideLanguage}
              defaultExpanded={true}
            />
          </div>

          {/* ==================== TAB 1: EVENTS MANAGER OVERVIEW REPLICA ==================== */}
          {tab === 'overview' && (
            <div className="space-y-4">
              {/* Interactive Click-Path: How to reach Events Manager in real Meta! */}
              <MetaNavPathStepper
                guideLanguage={guideLanguage}
                accent="emerald"
                headingBn="কোথায় যাবেন? (Events Manager ও Dataset পর্যন্ত যাওয়ার ৫টি ক্লিক)"
                headingHi="कहाँ जाएं? (Events Manager तक 5 क्लिक)"
                headingEn="Where to go: Exact 5 clicks to Events Manager & Dataset"
                doneButtonLabelBn="হ্যাঁ, Events Manager খুলেছি →"
                doneButtonLabelHi="हाँ, Events Manager खुल गया →"
                doneButtonLabelEn="I reached Events Manager →"
                steps={[
                  {
                    id: 'em_url',
                    shortLabel: 'Events Manager',
                    whereLabel: 'Browser URL (সবচেয়ে সহজ)',
                    titleBn: 'সরাসরি eventsmanager.facebook.com খুলুন (অথবা Ads Manager থেকে যান)',
                    titleHi: 'सीधे eventsmanager.facebook.com खोलें',
                    titleEn: 'Open eventsmanager.facebook.com directly',
                    detailBn: 'নিচের বাটনে Copy করে নতুন ব্রাউজার ট্যাবে খুলুন এবং ডান পাশের ড্রপডাউন থেকে সঠিক Ad Account বেছে নিন।',
                    detailHi: 'नीचे कॉपी करके नए टैब में खोलें और सही Ad Account चुनें।',
                    detailEn: 'Copy & open this link in a new tab, then select your Ad Account from the top-right dropdown.',
                    copyValue: 'https://eventsmanager.facebook.com/events_manager2/overview',
                    copyLabel: 'Copy Events Manager URL',
                  },
                  {
                    id: 'em_alt',
                    shortLabel: 'All tools (☰)',
                    whereLabel: 'Ads Manager বাম মেনু',
                    titleBn: 'Ads Manager থেকে যেতে চাইলে "All tools (☰)" → "Events Manager" ক্লিক করুন',
                    titleHi: 'Ads Manager में "All tools (☰)" → "Events Manager" चुनें',
                    titleEn: 'Or via Ads Manager → All tools (☰) → Events Manager',
                    detailBn: 'একদম বাম পাশের মেনুতে "All tools (☰)" চাপলে "Frequently used" তালিকাতেই "Events Manager" পেয়ে যাবেন।',
                    detailHi: 'बाईं ओर "All tools (☰)" के अंदर Frequently used में "Events Manager" है।',
                    detailEn: 'In Ads Manager left sidebar click All tools (☰), then click Events Manager under Frequently used.',
                    visualMenuHint: {
                      section: 'Frequently used',
                      highlightItem: 'Events Manager',
                    },
                  },
                  {
                    id: 'em_connect',
                    shortLabel: '+ Connect data',
                    whereLabel: 'Events Manager Left Menu',
                    titleBn: 'সবুজ "+ Connect data" বাটনে ক্লিক করুন',
                    titleHi: 'हरे "+ Connect data" बटन पर क्लिक करें',
                    titleEn: 'Click green "+ Connect data" in the left menu',
                    detailBn: 'বাম দিকের মেনুতে একদম উপরে "+ Connect data" বাটনে চাপ দিন।',
                    detailHi: 'बाईं मेनू में सबसे ऊपर "+ Connect data" दबाएं।',
                    detailEn: 'Click the green "+ Connect data" button at the top of the left sidebar.',
                    visualMenuHint: {
                      section: 'Events Manager Overview',
                      highlightItem: '＋  Connect data',
                    },
                  },
                  {
                    id: 'em_type',
                    shortLabel: 'Web বা CRM',
                    whereLabel: 'Popup Option',
                    titleBn: 'ওয়েবসাইট থাকলে "Web" আর শুধু Google Sheet হলে "CRM" সিলেক্ট করুন',
                    titleHi: 'वेबसाइट हो तो "Web", केवल Sheet हो तो "CRM" चुनें',
                    titleEn: 'Pick "Web" (website) or "CRM" (Google Sheets only)',
                    detailBn: 'GTM / Shopify / WooCommerce হলে "Web" বেছে নিন। শুধু Instant Form / WhatsApp লিড হলে "CRM" বেছে Dataset তৈরি করুন!',
                    detailHi: 'GTM/Shopify के लिए Web और Instant Form/Sheet के लिए CRM चुनें।',
                    detailEn: 'Select Web for websites or CRM for offline Google Sheet lead tracking, then click Connect.',
                    visualMenuHint: {
                      section: 'Connect a new data source',
                      highlightItem: 'Web  /  CRM  →  Connect',
                    },
                  },
                  {
                    id: 'em_dataset',
                    shortLabel: 'Datasets → Settings',
                    whereLabel: 'Dataset Settings Tab',
                    titleBn: 'বাম মেনু "Datasets" → আপনার Dataset → "Settings" ট্যাবে যান',
                    titleHi: 'बाईं मेनू "Datasets" → अपना Dataset → "Settings" खोलें',
                    titleEn: 'Open Datasets → Select yours → Settings tab',
                    detailBn: 'এখানেই পাবেন Dataset ID এবং নিচে "Generate access token" বাটন! পরের ট্যাবে (২. CAPI Token) গিয়ে সব বসান।',
                    detailHi: 'यहीं Dataset ID और Access Token मिलेगा।',
                    detailEn: 'Inside Settings you will find your Dataset ID and the Generate access token button.',
                    visualMenuHint: {
                      section: 'Datasets → Settings',
                      highlightItem: 'Dataset ID & Generate token',
                    },
                  },
                ] satisfies NavPathStep[]}
              />

              {/* Replica of User's Screenshot (Events Manager Overview) */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs lg:grid-cols-12">
                {/* Left Sidebar Replica */}
                <div className="space-y-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 lg:col-span-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                    Events Manager Menu
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('capi')}
                    className="flex w-full items-center gap-2 rounded-md bg-[#E6F4EA] px-2.5 py-2 text-left text-[11.5px] font-bold text-[#0A7A3A]"
                  >
                    <span>＋</span>
                    <span>Connect data</span>
                  </button>
                  <div className="rounded-md bg-[#E7F3FF] px-2.5 py-2 text-[11.5px] font-bold text-[#1877F2]">
                    Overview (বর্তমান পেজ)
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('capi')}
                    className="w-full rounded-md px-2.5 py-1.5 text-left text-[11.5px] font-medium text-[#334155] hover:bg-white"
                  >
                    Datasets (Pixel & CAPI Token)
                  </button>
                  <div className="px-2.5 py-1.5 text-[11.5px] text-[#64748B]">
                    Custom conversions
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('sheets')}
                    className="w-full rounded-md px-2.5 py-1.5 text-left text-[11.5px] font-medium text-[#0E7490] hover:bg-white"
                  >
                    Integrations (Google Sheets)
                  </button>
                </div>

                {/* Main Connect Your Data Card Replica */}
                <div className="space-y-3 lg:col-span-9">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#0F172A]">
                        Connect your data
                      </h3>
                      <p className="text-[11px] text-[#475569]">
                        {L(
                          'Meta Pixel + Conversions API যুক্ত করলে কনভার্সন খরচ প্রায় ২৫% পর্যন্ত কমে যায়! আপনার ওয়েবসাইট অনুযায়ী নিচে ক্লিক করুন:',
                          'Pixel + CAPI जोड़ने से खर्च लगभग 25% तक कम होता है! नीचे से अपना प्लेटफॉर्म चुनें:',
                          'Pairing Pixel + Conversions API improves match rate (Meta notes ~25% lower cost per offsite conversion).'
                        )}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[10.5px] font-bold text-[#047857]">
                      25% lower cost per conversion
                    </span>
                  </div>

                  {/* Partner Radio Cards (matches user screenshot exactly!) */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        { id: 'gtm', title: 'Google Tag Manager', sub: 'Web Events · ⭐ সবচেয়ে নমনীয়', badge: 'Best for Custom Sites' },
                        { id: 'shopify', title: 'Shopify', sub: 'Web Events · ১-ক্লিক অফিসিয়াল অ্যাপ', badge: '1-Click CAPI' },
                        { id: 'woocommerce', title: 'WooCommerce', sub: 'Web Events · WordPress প্লাগিন', badge: 'WordPress' },
                        { id: 'manual', title: 'See other ways to set up', sub: 'CRM / Google Sheets / Custom Code', badge: 'No Website / Sheets' },
                      ] as const
                    ).map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setPartner(card.id)}
                        className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                          partner === card.id
                            ? 'border-[#1877F2] bg-[#E7F3FF]/60 ring-1 ring-[#1877F2]/30'
                            : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold text-[#0F172A]">
                            {card.title}
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-[#475569]">
                            {card.sub}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[9.5px] font-bold text-[#0E7490] shadow-2xs">
                          {card.badge}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Selected Partner Exact Steps */}
                  <div className="rounded-xl border border-[#0EA5E9]/35 bg-gradient-to-br from-[#F0F9FF] to-[#ECFDF5] p-3.5 text-[11.5px] text-[#0F172A]">
                    {partner === 'gtm' && (
                      <div className="space-y-1.5">
                        <div className="font-extrabold text-[#0E7490]">
                          Google Tag Manager (GTM) দিয়ে সেটআপ করার ধাপ:
                        </div>
                        <ol className="list-decimal space-y-1 pl-5 text-[11px] text-[#334155]">
                          <li>উপরের ছবিতে <b>Google Tag Manager</b> রেডিও বাটনে টিক দিয়ে <b>Set up for me</b> / Next ক্লিক করুন।</li>
                          <li>আপনার Google অ্যাকাউন্ট দিয়ে GTM Container (Web) কানেক্ট করুন অথবা <b>Meta Pixel Template</b> যোগ করুন।</li>
                          <li>Server-side CAPI চাইলে <b>Stape.io (ফ্রি টিয়ার)</b> বা সরাসরি আমাদের <b>Google Sheets CAPI ট্যাব</b> ব্যবহার করুন!</li>
                          <li>GTM-এ <b>Preview → Submit → Publish</b> চাপতে ভুলবেন না।</li>
                        </ol>
                      </div>
                    )}
                    {partner === 'shopify' && (
                      <div className="space-y-1.5">
                        <div className="font-extrabold text-[#047857]">
                          Shopify দিয়ে ১-ক্লিক Pixel + CAPI সেটআপ:
                        </div>
                        <ol className="list-decimal space-y-1 pl-5 text-[11px] text-[#334155]">
                          <li>Shopify Admin → <b>Apps → Facebook &amp; Instagram</b> ইনস্টল করুন।</li>
                          <li>Settings → <b>Share data → Data sharing level = Maximum</b> সিলেক্ট করুন।</li>
                          <li>এতে Pixel এবং Conversions API দুটোই একসাথে অটোমেটিক চালু হয়ে যাবে!</li>
                        </ol>
                      </div>
                    )}
                    {partner === 'woocommerce' && (
                      <div className="space-y-1.5">
                        <div className="font-extrabold text-[#6D28D9]">
                          WooCommerce (WordPress) দিয়ে সেটআপ:
                        </div>
                        <ol className="list-decimal space-y-1 pl-5 text-[11px] text-[#334155]">
                          <li>WordPress Dashboard → Plugins → <b>Meta for WordPress</b> (বা PixelYourSite) ইনস্টল করুন।</li>
                          <li>Connect Business → Ad Account ও Dataset সিলেক্ট করুন।</li>
                          <li><b>Conversions API</b> টগলটি <b>ON</b> রেখে Test Events দিয়ে চেক করুন।</li>
                        </ol>
                      </div>
                    )}
                    {partner === 'manual' && (
                      <div className="space-y-2">
                        <div className="font-extrabold text-[#0E7490]">
                          ওয়েবসাইট নেই / সরাসরি Google Sheets দিয়ে CRM CAPI সেটআপ!
                        </div>
                        <p className="text-[11px] text-[#334155]">
                          {L(
                            'আপনার যদি নিজস্ব ওয়েবসাইট না থাকে (শুধু Instant Forms বা WhatsApp লিড চালান), তাহলে "See other ways to set up → CRM" বেছে নিয়ে Google Sheets থেকে কোয়ালিফাইড লিড Meta-তে পাঠান—এতে অ্যাডের খরচ অনেক কমে যায়!',
                            'बिना वेबसाइट के Instant Forms/WhatsApp लीड को Google Sheets से Meta CAPI में भेजें।',
                            'If you run Instant Forms or WhatsApp ads without a website, use CRM + Google Sheets CAPI to feed qualified lead signals back to Meta.'
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => setTab('sheets')}
                          className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          <FileSpreadsheet className="h-3.5 w-3.5" />
                          <span>{L('Google Sheets CAPI সেটআপ খুলুন →', 'Google Sheets CAPI खोलें →', 'Open Google Sheets CAPI Setup →')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-[#334155]">
                  <Sparkles className="h-4 w-4 text-[#0EA5E9]" />
                  {L(
                    'পরবর্তী ধাপ: আপনার Dataset ID ও Access Token তৈরি করতে ট্যাব ২-এ যান।',
                    'अगला कदम: Dataset ID और Access Token के लिए Tab 2 पर जाएं।',
                    'Next step: go to Tab 2 to grab your Dataset ID and CAPI Access Token.'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('capi')}
                  className="rounded-md bg-[#1877F2] px-3 py-1.5 font-bold text-white hover:bg-[#166FE5]"
                >
                  {L('ধাপ ২: CAPI Token →', 'Step 2: CAPI Token →', 'Step 2: CAPI Token →')}
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: DATASET ID & CAPI ACCESS TOKEN ==================== */}
          {tab === 'capi' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#0EA5E9]/35 bg-white p-4 shadow-2xs">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E7490] sm:text-sm">
                  <KeyRound className="h-4 w-4" />
                  {L(
                    'Dataset ID ও Conversions API Access Token কোথায় পাবেন?',
                    'Dataset ID और CAPI Access Token कहाँ मिलेगा?',
                    'Where to find your Dataset ID & CAPI Access Token'
                  )}
                </h3>
                <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[11.5px] text-[#334155]">
                  <li>
                    Events Manager-এর বাম মেনুতে <b>Datasets</b> এ ক্লিক করুন → আপনার Pixel/Dataset সিলেক্ট করুন।
                  </li>
                  <li>
                    ডান পাশে <b>Settings</b> ট্যাবে যান → <b>Dataset ID</b> (১৫-১৬ সংখ্যার নম্বর) কপি করে নিচের ঘরে বসান।
                  </li>
                  <li>
                    একটু নিচে স্ক্রল করে <b>Conversions API → Set up direct integration → Generate access token</b> এ ক্লিক করে টোকেনটি কপি করুন।
                  </li>
                  <li>
                    টেস্টিংয়ের জন্য <b>Test events</b> ট্যাবে যান এবং <code>TEST12345</code>-এর মতো <b>Test event code</b>-টি নিচে বসান।
                  </li>
                </ol>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-[11px] font-bold text-[#0F172A]">
                    <span>Dataset ID / Pixel ID (পাবলিক — স্বয়ংক্রিয়ভাবে স্ক্রিপ্টে বসবে)</span>
                    <input
                      type="text"
                      value={datasetId}
                      onChange={(e) => setDatasetId(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="উদা: 123456789012345"
                      className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold focus:border-[#1877F2] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="space-y-1 text-[11px] font-bold text-[#0F172A]">
                    <span>Test Event Code (ঐচ্ছিক — যাচাই শেষে মুছে দেবেন)</span>
                    <input
                      type="text"
                      value={testCode}
                      onChange={(e) => setTestCode(e.target.value.trim())}
                      placeholder="উদা: TEST48291"
                      className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold uppercase focus:border-[#1877F2] focus:bg-white focus:outline-none"
                    />
                  </label>
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    {L(
                      'নিরাপত্তা নিয়ম: আপনার আসল Access Token কখনো এখানে বা কোনো পাবলিক ফাইলে রাখবেন না। সরাসরি Google Apps Script → Project Settings (⚙️) → Script properties-এ "META_CAPI_TOKEN" নামে সংরক্ষণ করুন।',
                      'सुरक्षा नियम: अपना Access Token केवल Google Apps Script → Script properties में "META_CAPI_TOKEN" नाम से सेव करें।',
                      'Security rule: never paste your secret Access Token here or share it publicly. Save it only inside Google Apps Script → Project Settings → Script properties as META_CAPI_TOKEN.'
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-[11px]">
                <span className="font-semibold text-[#334155]">
                  {L(
                    'এখন Google Sheets-এ হেডার ও রেডিমেড Apps Script বসান (১০০% ফ্রি, Zapier লাগবে না!)।',
                    'अब Google Sheets में हेडर और Apps Script लगाएं (बिल्कुल फ्री!)।',
                    'Ready! Open Tab 3 to copy your Google Sheet template & ready-to-run Apps Script.'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('sheets')}
                  className="canva-wave-btn rounded-md px-3.5 py-1.5 font-bold text-white"
                >
                  {L('ধাপ ৩: Google Sheets স্ক্রিপ্ট →', 'Step 3: Sheets Script →', 'Step 3: Google Sheets Script →')}
                </button>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: GOOGLE SHEETS -> META CAPI (100% FREE!) ==================== */}
          {tab === 'sheets' && (
            <div className="space-y-4">
              {/* Interactive Click-Path: How to open Google Sheets -> Apps Script -> Token -> Trigger! */}
              <MetaNavPathStepper
                guideLanguage={guideLanguage}
                accent="emerald"
                headingBn="Google Sheets থেকে CAPI চালু করার ৬টি ক্লিক (কীভাবে স্ক্রিপ্ট বসাবেন?)"
                headingHi="Google Sheets से CAPI चालू करने के 6 क्लिक"
                headingEn="Where to click in Google Sheets to activate CAPI (6 clicks)"
                doneButtonLabelBn="বুঝেছি, নিচের কোড কপি করছি →"
                doneButtonLabelHi="समझ गया, कोड कॉपी करूँगा →"
                doneButtonLabelEn="Got it, let me copy the code →"
                steps={[
                  {
                    id: 'gs_new',
                    shortLabel: 'sheets.new',
                    whereLabel: 'New Browser Tab',
                    titleBn: 'নতুন Google Sheet খুলুন (sheets.new)',
                    titleHi: 'नई Google Sheet खोलें (sheets.new)',
                    titleEn: 'Open a new Google Sheet (sheets.new)',
                    detailBn: 'ব্রাউজারের অ্যাড্রেস বারে sheets.new লিখে Enter চাপলেই ফাঁকা Sheet খুলে যাবে।',
                    detailHi: 'एड्रेस बार में sheets.new लिखकर Enter दबाएं।',
                    detailEn: 'Type sheets.new in your browser URL bar to create a fresh Google Sheet instantly.',
                    copyValue: 'https://sheets.new',
                    copyLabel: 'Copy sheets.new URL',
                  },
                  {
                    id: 'gs_headers',
                    shortLabel: 'Row 1 হেডার',
                    whereLabel: 'Cell A1',
                    titleBn: 'Cell A1-এ নিচের "Copy Row 1 Headers" পেস্ট করুন',
                    titleHi: 'Cell A1 में Row 1 Headers पेस्ट करें',
                    titleEn: 'Paste Row 1 Headers into cell A1',
                    detailBn: 'প্রথম ঘর (A1)-এ ক্লিক করে Ctrl+V চাপলেই সব ১৩টি কলাম (status, capi_sent সহ) সুন্দরভাবে বসে যাবে।',
                    detailHi: 'A1 सेल में पेस्ट करते ही सभी कॉलम सेट हो जाएंगे।',
                    detailEn: 'Click cell A1 and press Ctrl+V (or import the CSV template below).',
                  },
                  {
                    id: 'gs_ext',
                    shortLabel: 'Apps Script',
                    whereLabel: 'Google Sheet Top Menu',
                    titleBn: 'উপরের মেনুতে Extensions → Apps Script ক্লিক করুন',
                    titleHi: 'ऊपर मेनू में Extensions → Apps Script खोलें',
                    titleEn: 'Click Extensions → Apps Script in top menu',
                    detailBn: 'Google Sheet-এর একদম উপরে File/Edit/View লাইনের ডান দিকে "Extensions" → "Apps Script"-এ ক্লিক করুন।',
                    detailHi: 'शीट के ऊपर मेनू में Extensions के अंदर Apps Script खोलें।',
                    detailEn: 'From the Sheet top menu bar, open Extensions → Apps Script.',
                    visualMenuHint: {
                      section: 'Google Sheet Menu',
                      highlightItem: 'Extensions  →  Apps Script',
                    },
                  },
                  {
                    id: 'gs_paste',
                    shortLabel: 'Code.gs পেস্ট',
                    whereLabel: 'Apps Script Editor',
                    titleBn: 'পুরনো কোড মুছে নিচের Code.gs পেস্ট করুন ও Save (Ctrl+S) চাপুন',
                    titleHi: 'पुराना कोड हटाकर Code.gs पेस्ट करें और Save दबाएं',
                    titleEn: 'Replace default code with Code.gs and Save (Ctrl+S)',
                    detailBn: 'Editor-এ থাকা `function myFunction() {}` মুছে দিয়ে নিচের "Copy Code.gs" কোডটি পেস্ট করুন এবং Save আইকনে ক্লিক করুন।',
                    detailHi: 'डिफ़ॉल्ट कोड हटाकर नीचे का Code.gs पेस्ट कर सेव करें।',
                    detailEn: 'Delete the empty function, paste Code.gs from Step B below, and click Save.',
                  },
                  {
                    id: 'gs_prop',
                    shortLabel: 'Token সেভ',
                    whereLabel: '⚙️ Project Settings',
                    titleBn: 'বাম পাশে Project Settings (⚙️) → Script properties-এ Token বসান',
                    titleHi: 'बाईं ओर ⚙️ Project Settings → Script properties में Token रखें',
                    titleEn: 'Add META_CAPI_TOKEN in ⚙️ Project Settings → Script properties',
                    detailBn: 'Property ঘরে লিখুন `META_CAPI_TOKEN`, আর Value ঘরে Events Manager থেকে নেওয়া Access Token পেস্ট করে Save করুন।',
                    detailHi: 'Property: META_CAPI_TOKEN और Value में अपना Access Token डालकर Save करें।',
                    detailEn: 'Click Add script property → Property: META_CAPI_TOKEN → Value: your Meta Access Token → Save.',
                    copyValue: 'META_CAPI_TOKEN',
                    copyLabel: 'Copy property name: META_CAPI_TOKEN',
                    visualMenuHint: {
                      section: 'Apps Script Left Menu',
                      highlightItem: '⚙️  Project Settings → Script properties',
                    },
                  },
                  {
                    id: 'gs_trigger',
                    shortLabel: '⏰ Trigger (15m)',
                    whereLabel: '⏰ Triggers Menu',
                    titleBn: 'বাম পাশে Triggers (⏰) → + Add Trigger → Every 15 minutes দিন',
                    titleHi: 'बाईं ओर ⏰ Triggers → + Add Trigger → Every 15 minutes सेट करें',
                    titleEn: 'Add a 15-minute Time-driven Trigger in ⏰ Triggers',
                    detailBn: 'Function: `sendPendingCapiEvents`, Event source: Time-driven, Type: Minutes timer → Every 15 minutes দিয়ে Save ও Allow করুন!',
                    detailHi: 'Function: sendPendingCapiEvents, Time-driven, Every 15 minutes चुनकर Save करें।',
                    detailEn: 'Pick sendPendingCapiEvents → Time-driven → Minutes timer → Every 15 minutes, then approve permissions.',
                    visualMenuHint: {
                      section: 'Apps Script Left Menu',
                      highlightItem: '⏰  Triggers  →  + Add Trigger',
                    },
                  },
                ] satisfies NavPathStep[]}
              />
              {/* Step A: Sheet Headers + CSV download */}
              <div className="rounded-xl border border-[#16A34A]/40 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D] sm:text-[13px]">
                    <Table2 className="h-4 w-4 text-[#16A34A]" />
                    <span>
                      {L(
                        'ধাপ ক: Google Sheet-এর Row 1 কলাম হেডার তৈরি করুন',
                        'चरण A: Google Sheet की Row 1 हेडर बनाएं',
                        'Step A: Add Row 1 Column Headers in Google Sheets'
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyText('headers', SHEET_HEADERS.join('\t'))}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-bold ${
                        copiedId === 'headers'
                          ? 'bg-[#0A7A3A] text-white'
                          : 'bg-[#1877F2] text-white hover:bg-[#166FE5]'
                      }`}
                    >
                      {copiedId === 'headers' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === 'headers' ? 'Copied ✓' : 'Copy Row 1 Headers'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={downloadCsvTemplate}
                      className="inline-flex items-center gap-1 rounded-md border border-[#16A34A]/50 bg-[#F0FDF4] px-2.5 py-1 text-[10.5px] font-bold text-[#15803D] hover:bg-[#DCFCE7]"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download CSV Template</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {SHEET_HEADERS.map((col) => (
                    <span
                      key={col}
                      className={`font-mono-num rounded border px-2 py-0.5 text-[10.5px] font-bold ${
                        col === 'status' || col === 'capi_sent'
                          ? 'border-[#16A34A]/50 bg-[#DCFCE7] text-[#14532D]'
                          : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155]'
                      }`}
                    >
                      {col}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[10.5px] text-[#475569]">
                  {L(
                    'নতুন Google Sheet খুলে Cell A1-এ পেস্ট করুন (অথবা CSV ডাউনলোড করে File → Import করুন)। যখনই কোনো লিডের "status" ঘরে Qualified / Won / Paid লিখবেন, স্ক্রিপ্টটি অটোমেটিক SHA-256 হ্যাশ করে Meta CAPI-তে পাঠিয়ে "capi_sent" ঘরে SENT লিখে দেবে!',
                    'नई Sheet के Cell A1 में पेस्ट करें। जैसे ही "status" में Qualified / Won / Paid लिखेंगे, डेटा ऑटो Meta CAPI में चला जाएगा!',
                    'Paste into cell A1 (or import the CSV). Whenever "status" becomes Qualified / Won / Paid, the script SHA-256 hashes PII and sends the event to Meta CAPI.'
                  )}
                </p>
              </div>

              {/* Step B: Ready-to-Paste Google Apps Script */}
              <div className="rounded-xl border border-[#0EA5E9]/40 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#0E7490] sm:text-[13px]">
                    <Code2 className="h-4 w-4" />
                    <span>
                      {L(
                        'ধাপ খ: রেডিমেড Google Apps Script (Code.gs)',
                        'चरण B: रेडीमेड Google Apps Script (Code.gs)',
                        'Step B: Ready-to-Paste Google Apps Script (Code.gs)'
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText('apps_script', appsScriptCode)}
                    className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-[11px] font-bold ${
                      copiedId === 'apps_script'
                        ? 'bg-[#0A7A3A] text-white'
                        : 'canva-wave-btn text-white'
                    }`}
                  >
                    {copiedId === 'apps_script' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedId === 'apps_script' ? 'Script Copied ✓' : 'Copy Code.gs'}</span>
                  </button>
                </div>

                <pre className="mt-2.5 max-h-60 overflow-auto rounded-lg border border-[#CBD5E1] bg-[#0E3B82] p-3 font-mono text-[10.5px] leading-relaxed text-[#E0F2FE]">
                  {appsScriptCode}
                </pre>

                <ol className="mt-3 list-decimal space-y-1 pl-5 text-[11px] text-[#334155]">
                  <li>আপনার Google Sheet-এ যান → উপরের মেনু <b>Extensions → Apps Script</b> খুলুন।</li>
                  <li>পুরনো কোড মুছে <b>Copy Code.gs</b> পেস্ট করুন এবং <b>Save (Ctrl+S)</b> চাপুন।</li>
                  <li>বাম পাশে <b>Project Settings (⚙️) → Script properties → Add script property</b>: Property = <code>META_CAPI_TOKEN</code>, Value = আপনার Meta Access Token দিন।</li>
                  <li>বাম পাশে <b>Triggers (⏰) → Add Trigger</b>: Function = <code>sendPendingCapiEvents</code>, Event source = <b>Time-driven</b>, Select type = <b>Minutes timer → Every 15 minutes</b> দিয়ে Save করুন।</li>
                  <li>একবার <b>Run</b> চাপুন ও Google Permission Allow দিন। এবার Events Manager → <b>Test events</b>-এ দেখুন ইভেন্ট পৌঁছে গেছে!</li>
                </ol>
              </div>

              {/* Step C: How Instant Forms / WhatsApp Leads enter Google Sheet */}
              <div className="rounded-xl border border-[#CBD5E1] bg-gradient-to-br from-[#F0F9FF] to-[#ECFDF5] p-3.5 text-[11px] text-[#334155]">
                <div className="font-extrabold text-[#0F172A]">
                  {L(
                    'ধাপ গ: Meta Instant Form থেকে লিড কীভাবে অটোমেটিক Google Sheet-এ আনবেন?',
                    'चरण C: Instant Form से लीड ऑटो Google Sheet में कैसे लाएं?',
                    'Step C: How to bring Meta Instant Form leads into this Google Sheet'
                  )}
                </div>
                <p className="mt-1">
                  {L(
                    'Meta Business Suite → Leads Center থেকে সরাসরি CSV ডাউনলোড করে বসাতে পারেন (ফ্রি), অথবা অটোমেটিক আনতে চাইলে Pabbly Connect / Make.com (ফ্রি প্ল্যান আছে) / Zapier দিয়ে "Facebook Lead Ads → New Lead → Google Sheets: Add Row" যুক্ত করে দিন!',
                    'Leads Center से CSV डाउनलोड करें, या Make.com / Pabbly / Zapier से ऑटो Row जोड़ें।',
                    'Download leads free from Meta Leads Center CSV, or automate with Make.com / Pabbly Connect / Zapier ("Facebook Lead Ads → Add Row in Google Sheets").'
                  )}
                </p>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: TOOLS COMPARISON & CHECKLIST ==================== */}
          {tab === 'checklist' && (
            <div className="space-y-4">
              {/* Tools Comparison */}
              <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A] sm:text-sm">
                  <Wrench className="h-4 w-4 text-[#0E7490]" />
                  {L(
                    'CAPI + Google Sheets সংযোগের সেরা মাধ্যমগুলোর তুলনা',
                    'CAPI + Google Sheets जोड़ने के तरीकों की तुलना',
                    'Comparison: Best Ways to Connect CAPI & Google Sheets'
                  )}
                </h3>
                <div className="mt-2.5 overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                        <th className="px-3 py-2 font-bold">Tool / Method</th>
                        <th className="px-3 py-2 font-bold">Cost</th>
                        <th className="px-3 py-2 font-bold">Best For</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      <tr>
                        <td className="px-3 py-2 font-bold text-[#047857]">Google Apps Script (Tab 3)</td>
                        <td className="px-3 py-2 font-bold text-[#047857]">100% Free</td>
                        <td className="px-3 py-2">Offline / Instant Form / WhatsApp Qualified Lead → Meta CAPI</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-bold text-[#0F172A]">Stape.io + GTM Server</td>
                        <td className="px-3 py-2">Free tier / Low</td>
                        <td className="px-3 py-2">Websites needing maximum Event Match Quality</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-bold text-[#0F172A]">Make.com / Pabbly Connect</td>
                        <td className="px-3 py-2">Free plan / One-time</td>
                        <td className="px-3 py-2">No-code Lead Ads → Google Sheets → Meta CAPI</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-bold text-[#0F172A]">Zapier (Meta Partner)</td>
                        <td className="px-3 py-2">Paid (easiest)</td>
                        <td className="px-3 py-2">Official plug-and-play Conversions API app</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Interactive Checklist */}
              <div className="rounded-xl border border-[#0EA5E9]/35 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E7490] sm:text-sm">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {L('আপনার সেটআপ চেকলিস্ট', 'सेटअप चेकलिस्ट', 'Setup Progress Checklist')}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[10.5px] font-bold text-[#047857]">
                    {checkedSteps.length} / {checklistItems.length} ({completionPct}%)
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#10B981] transition-all"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>

                <div className="mt-3 space-y-2">
                  {checklistItems.map((item) => {
                    const done = checkedSteps.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors ${
                          done
                            ? 'border-[#16A34A]/50 bg-[#F0FDF4]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleCheck(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#0A7A3A]"
                        />
                        <div>
                          <div className={`text-[11.5px] font-bold ${done ? 'text-[#14532D] line-through' : 'text-[#0F172A]'}`}>
                            {item.title}
                          </div>
                          <div className="text-[10.5px] text-[#475569]">{item.desc}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DDDFE2] bg-white px-5 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>
              {L(
                'আসল Events Manager খুলে এই ধাপগুলো অনুসরণ করুন (সব চেকলিস্ট ও Dataset ID ব্রাউজারে সেভ থাকে)।',
                'असली Events Manager खोलकर ये कदम फॉलो करें।',
                'Follow along in real Meta Events Manager (Dataset ID & checklist auto-save locally).'
              )}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[#1877F2] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#166FE5]"
          >
            {L('সম্পন্ন ও বন্ধ করুন', 'हो गया, बंद करें', 'Done')}
          </button>
        </div>
      </div>
    </div>
  );
}
