import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileText,
  HelpCircle,
  Info,
  Landmark,
  Layers,
  Lock,
  Menu,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { CurrencyCode, GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';
import { MetaNavPathStepper, type NavPathStep } from './MetaNavPathStepper';

type BillingNavTab = 'accounts' | 'methods' | 'activity' | 'credit';
type PopupStep = 'none' | 'method' | 'amount' | 'complete_qr' | 'complete_card';
type PayMethodId = 'card' | 'upi' | 'netbanking' | 'ad_credit';

interface SimulatedActivityRow {
  id: string;
  date: string;
  method: string;
  amount: number;
  gst: number;
  status: 'Paid (Simulated)';
}

interface BillingPaymentsSimulatorModalProps {
  open: boolean;
  guideLanguage: GuideLanguage;
  businessName: string;
  currency: CurrencyCode;
  dailyBudget: number;
  initialPopupStep?: PopupStep;
  onClose: () => void;
  onConfirmReadyToPublish?: () => void;
}

function currencySymbol(code: CurrencyCode): string {
  if (code === 'INR') return '₹';
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return `${code} `;
}

/** Clearly non-scannable stylized practice QR grid for safe UPI flow learning */
function DemoPracticeQr() {
  const size = 15;
  const isCornerFinder = (r: number, c: number) =>
    (r < 4 && c < 4) || (r < 4 && c >= size - 4) || (r >= size - 4 && c < 4);
  const cells: Array<{ r: number; c: number; fill: boolean }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let fill = false;
      if (isCornerFinder(r, c)) {
        const lr = r >= size - 4 ? r - (size - 4) : r;
        const lc = c >= size - 4 ? c - (size - 4) : c;
        fill = lr === 0 || lr === 3 || lc === 0 || lc === 3 || (lr >= 1 && lr <= 2 && lc >= 1 && lc <= 2);
      } else {
        fill = (r * 7 + c * 11 + r * c) % 3 === 0;
      }
      cells.push({ r, c, fill });
    }
  }
  return (
    <div className="relative mx-auto flex h-44 w-44 flex-col items-center justify-center rounded-xl border-2 border-[#CBD5E1] bg-white p-3 shadow-sm">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-32 w-32 opacity-35" aria-hidden="true">
        {cells.map(
          (cell) =>
            cell.fill && (
              <rect
                key={`${cell.r}-${cell.c}`}
                x={cell.c}
                y={cell.r}
                width="0.92"
                height="0.92"
                rx="0.15"
                fill="#0F172A"
              />
            )
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="rounded-full bg-[#0B5BFF] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
          DEMO QR
        </span>
        <span className="mt-1 rounded bg-white/90 px-2 py-0.5 text-[9.5px] font-bold text-[#0F172A]">
          Practice only · Do not scan
        </span>
      </div>
    </div>
  );
}

export function BillingPaymentsSimulatorModal({
  open,
  guideLanguage,
  businessName,
  currency,
  dailyBudget,
  initialPopupStep = 'none',
  onClose,
  onConfirmReadyToPublish,
}: BillingPaymentsSimulatorModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const sym = currencySymbol(currency);
  const safeDaily = Math.max(100, Math.round(dailyBudget || 100));
  const gstRate = currency === 'INR' ? 0.18 : 0;

  // Match Meta's exact "7 days + 18% GST" default (e.g. ₹100 × 7 = ₹700 + ₹126 = ₹826.00)
  const sevenDayWithTax = Math.round(safeDaily * 7 * (1 + gstRate) * 100) / 100;
  const fourteenDayWithTax = Math.round(safeDaily * 14 * (1 + gstRate) * 100) / 100;

  const [navTab, setNavTab] = useState<BillingNavTab>('accounts');
  const [bannerVisible, setBannerVisible] = useState(true);
  const [availableFunds, setAvailableFunds] = useState<number>(0);
  const [savedMethod, setSavedMethod] = useState<string | null>(null);
  const [popupStep, setPopupStep] = useState<PopupStep>(initialPopupStep);
  const [payMethod, setPayMethod] = useState<PayMethodId>('upi');
  const [upiAutoPay, setUpiAutoPay] = useState<boolean>(true);
  const [selectedChip, setSelectedChip] = useState<'7d' | '14d' | 'other'>('7d');
  const [totalAmountInput, setTotalAmountInput] = useState<number>(sevenDayWithTax);
  const [gstNumber, setGstNumber] = useState('');
  const [activities, setActivities] = useState<SimulatedActivityRow[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPopupStep(initialPopupStep);
      setTotalAmountInput(sevenDayWithTax);
    }
  }, [open, initialPopupStep, sevenDayWithTax]);

  if (!open) return null;

  const isFunded = availableFunds > 0;
  const safeTotal = Math.max(1, Number(totalAmountInput) || 0);
  const netAdBudget =
    gstRate > 0 ? Math.round((safeTotal / (1 + gstRate)) * 100) / 100 : safeTotal;
  const gstPortion = Math.round((safeTotal - netAdBudget) * 100) / 100;

  const methodLabelMap: Record<PayMethodId, string> = {
    card: 'Debit or credit card (VISA / MC / RuPay)',
    upi: 'UPI (GPay / PhonePe / Paytm)',
    netbanking: 'Net Banking',
    ad_credit: 'Ad credit',
  };

  const handleFinishSimulatedPayment = () => {
    const nextBalance = Math.round((availableFunds + netAdBudget) * 100) / 100;
    setAvailableFunds(nextBalance);
    setSavedMethod(
      payMethod === 'upi'
        ? `UPI ${upiAutoPay ? '(AutoPay enabled)' : '(Manual Prepaid)'}`
        : `${methodLabelMap[payMethod]} (Simulated)`
    );
    setActivities((prev) => [
      {
        id: `tx_${Date.now()}`,
        date: new Date().toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        method: methodLabelMap[payMethod],
        amount: netAdBudget,
        gst: gstPortion,
        status: 'Paid (Simulated)',
      },
      ...prev,
    ]);
    setPopupStep('none');
    setToastMsg(
      L(
        `দারুণ! সিমুলেশনে ${sym}${safeTotal.toFixed(2)} পেমেন্ট সম্পন্ন (GST বাদে অ্যাড ব্যালেন্স: ${sym}${nextBalance.toFixed(2)})।`,
        `बढ़िया! सिमुलेशन में ${sym}${safeTotal.toFixed(2)} पेमेंट पूरा हुआ।`,
        `Simulated payment of ${sym}${safeTotal.toFixed(2)} complete! Available ad funds: ${sym}${nextBalance.toFixed(2)}.`
      )
    );
  };

  const billingSteps: NavPathStep[] = [
    {
      id: 'bill_pub',
      shortLabel: 'Publish চাপলে কী আসে',
      whereLabel: 'Ads Manager Review → Publish',
      titleBn: 'Publish চাপলেই Meta-র "Add payment information" পপআপ আসে',
      titleHi: 'Publish दबाते ही "Add payment information" पॉपअप आता है',
      titleEn: 'Clicking Publish opens Meta’s "Add payment information" flow',
      detailBn:
        'হ্যাঁ! নতুন অ্যাকাউন্টে বা ব্যালেন্স ₹0.00 থাকলে Publish বাটনে ক্লিক করার সাথে সাথেই নিচের মতো Add payment information → Add to balance → Complete payment (QR) পেজগুলো একে একে চলে আসে।',
      detailHi:
        'हाँ! बैलेंस 0 होने पर Publish दबाते ही पेमेंट मेथड और QR पेज अपने-आप आते हैं।',
      detailEn:
        'Yes! On a new account or ₹0.00 balance, clicking Publish triggers this exact 3-step popup flow: Add payment information → Add to balance → Complete payment.',
      visualMenuHint: {
        section: 'Meta Billing Flow',
        highlightItem: 'Add payment information → Next',
      },
    },
    {
      id: 'bill_menu',
      shortLabel: 'UPI + AutoPay',
      whereLabel: 'Add payment information Modal',
      titleBn: 'UPI বেছে নিন — AutoPay চাইলে বন্ধ রাখতে পারেন',
      titleHi: 'UPI चुनें — चाहें तो AutoPay बंद रखें',
      titleEn: 'Pick UPI — toggle "Set up UPI AutoPay" off for manual control',
      detailBn:
        'ভারতে নতুনদের জন্য UPI (GPay / PhonePe / Paytm) সবচেয়ে সহজ। প্রতি মাসে অটো-টাকা কাটা না চাইলে "Set up UPI AutoPay" টিক চিহ্নটি তুলে দিন।',
      detailHi: 'UPI सबसे आसान है। ऑटो-पेमेंट न चाहिए तो टिक हटा दें।',
      detailEn: 'UPI is fastest in India. Uncheck "Set up UPI AutoPay" if you prefer manual top-ups.',
      visualMenuHint: {
        section: 'Add payment method',
        highlightItem: 'UPI  (GPay · PhonePe · Paytm)',
      },
    },
    {
      id: 'bill_funds',
      shortLabel: 'Choose amount + GST',
      whereLabel: 'Add to balance Modal',
      titleBn: 'Meta ৭ দিনের বাজেট + ১৮% GST হিসাব করে দেয়',
      titleHi: 'Meta 7 दिन का बजट + 18% GST जोड़कर दिखाता है',
      titleEn: 'Meta pre-fills 7 days of ad spend + 18% GST',
      detailBn: `যেমন আপনার দৈনিক বাজেট ${sym}${safeDaily} হলে ৭ দিন = ${sym}${safeDaily * 7} + ১৮% GST = ${sym}${sevenDayWithTax.toFixed(2)}। চাইলে "Other" ক্লিক করে নিজের মতো অ্যামাউন্ট দিন।`,
      detailHi: `7 दिन = ${sym}${safeDaily * 7} + 18% GST = ${sym}${sevenDayWithTax.toFixed(2)}।`,
      detailEn: `For ${sym}${safeDaily}/day, 7 days + 18% GST = ${sym}${sevenDayWithTax.toFixed(2)}. Click "Other" for any custom amount.`,
      visualMenuHint: {
        section: 'Add to balance',
        highlightItem: `${sym}${sevenDayWithTax.toFixed(2)}  |  Other`,
      },
    },
    {
      id: 'bill_qr',
      shortLabel: 'Complete payment (QR)',
      whereLabel: 'Final QR Confirmation',
      titleBn: 'আসল Meta-তে QR স্ক্যান করলেই ব্যালেন্স চালু হয়ে যাবে',
      titleHi: 'असली Meta में QR स्कैन करते ही बैलेंस जुड़ जाता है',
      titleEn: 'In real Meta, scan the UPI QR to activate funds',
      detailBn:
        'ফোনের GPay / PhonePe / Paytm / BHIM দিয়ে স্ক্যান করলেই ১০ মিনিটের মধ্যে ব্যালেন্স যুক্ত হয় এবং "Payment error" চলে যায়। নিচের প্র্যাকটিসে শুধু ডেমো বাটন চাপবেন।',
      detailHi: 'PhonePe/GPay/Paytm से स्कैन करते ही बैलेंस जुड़ता है।',
      detailEn:
        'Paying via PhonePe, GooglePay, Paytm or BHIM clears "Payment error" and starts ad delivery.',
      visualMenuHint: {
        section: 'Complete payment',
        highlightItem: 'Demo QR → Simulate Complete',
      },
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Meta Billing and Payments Simulator"
      className="fixed inset-0 z-[68] flex items-center justify-center bg-[#0B3C96]/78 p-2.5 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[94vh] w-full max-w-[1080px] flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] shadow-2xl">
        {/* Top Safety Simulation Strip (Royal Blue Theme) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] bg-gradient-to-r from-[#0B3C96] via-[#0B5BFF] to-[#0EA5E9] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#7DD3FC]" />
            <span className="text-xs font-extrabold sm:text-sm">
              {L(
                'Meta Billing & payments — ১:১ লাইভ প্র্যাকটিস সিমুলেটর (আসল টাকা কাটবে না)',
                'Meta Billing & payments — 1:1 प्रैक्टिस सिम्युलेटर (असली पैसा नहीं कटेगा)',
                'Meta Billing & payments — Exact 1:1 Safe Practice Simulator'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close billing simulator"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="left-scrollbar left-scrollbar-thin relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="space-y-3">
            {/* Step-by-step Click-Path Guide (collapsed by default so Billing & payments is immediately visible!) */}
            <MetaNavPathStepper
              guideLanguage={guideLanguage}
              accent="teal"
              defaultCollapsed={true}
              headingBn="পাবলিশ করার পর পেমেন্ট মেথড ও Add funds কীভাবে আসবে? (৪টি ধাপ)"
              headingHi="पब्लिश के बाद पेमेंट मेथड व Add funds कैसे आएगा?"
              headingEn="Exact 4-step payment flow right after clicking Publish"
              doneButtonLabelBn="বুঝেছি, নিচের সিমুলেশনে প্র্যাকটিস করছি ↓"
              doneButtonLabelHi="समझ गया, नीचे अभ्यास करूँगा ↓"
              doneButtonLabelEn="Got it, practice below ↓"
              steps={billingSteps}
            />

            {toastMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-[#16A34A]/45 bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#14532D]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                <span>{toastMsg}</span>
              </div>
            )}

            {/* ==================== 1:1 REAL META ADS MANAGER SIDEBAR + BILLING HUB ==================== */}
            <div className="flex overflow-hidden rounded-xl border border-[#DDDFE2] bg-[#F0F2F5] shadow-sm">
              {/* Authentic White Left Meta Ads Manager Sidebar (Matches Screenshot 1 exactly!) */}
              <aside className="hidden w-[202px] shrink-0 flex-col justify-between border-r border-[#DDDFE2] bg-white px-2.5 py-3 text-[#1C1E21] md:flex">
                <div>
                  <div className="mb-3 px-1.5">
                    <div className="flex items-center gap-1.5">
                      <svg viewBox="0 0 36 24" className="h-3.5 w-5 fill-[#1877F2]" aria-hidden="true">
                        <path d="M9.6 3C5.3 3 2 6.8 2 12.2 2 17.6 5 21 8.9 21c3.1 0 5.4-2.3 8.1-6.9l1.3-2.2 1.3 2.2c2.7 4.6 5 6.9 8.1 6.9 3.9 0 6.9-3.4 6.9-8.8C34.6 6.8 31.3 3 27 3c-2.8 0-5.1 1.7-7.4 5.2l-1.3 2.1-1.3-2.1C14.7 4.7 12.4 3 9.6 3zm0 3.5c1.6 0 3 1.2 4.8 4l1.1 1.8-1.1 1.9c-2 3.3-3.5 4.4-5.2 4.4-2 0-3.5-1.9-3.5-5.6 0-3.9 1.6-6.5 3.9-6.5zm17.4 0c2.3 0 3.9 2.6 3.9 6.5 0 3.7-1.5 5.6-3.5 5.6-1.7 0-3.2-1.1-5.2-4.4l-1.1-1.9 1.1-1.8c1.8-2.8 3.2-4 4.8-4z" />
                      </svg>
                      <span className="text-[11px] font-semibold text-[#1C1E21]">Meta</span>
                    </div>
                    <div className="mt-0.5 text-[16px] font-extrabold leading-tight tracking-tight text-[#1C1E21]">
                      Ads Manager
                    </div>
                  </div>
                  <div className="space-y-0.5 text-[12px]">
                    {[
                      { label: 'Notifications', icon: Bell, dividerAfter: true },
                      { label: 'Account overview', icon: BarChart3 },
                      { label: 'Campaigns', icon: Layers },
                      { label: 'Ads Reporting', icon: FileText },
                      { label: 'Audiences', icon: Users },
                      { label: 'Advertising settings', icon: Settings },
                      { label: 'Billing and payments', icon: CreditCard, active: true },
                      { label: 'Events Manager', icon: Database },
                      { label: 'All tools', icon: Menu },
                    ].map((row) => {
                      const RowIcon = row.icon;
                      return (
                        <div key={row.label}>
                          <button
                            type="button"
                            onClick={() => {
                              if (!row.active) onClose();
                            }}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                              row.active
                                ? 'bg-[#E7F3FF] font-semibold text-[#1877F2]'
                                : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                            }`}
                          >
                            <RowIcon className={`h-4 w-4 shrink-0 ${row.active ? 'text-[#1877F2]' : 'text-[#1C1E21]'}`} />
                            <span className="truncate">{row.label}</span>
                          </button>
                          {row.dividerAfter && <div className="my-2 border-b border-[#E4E6EB]" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1.5 border-t border-[#E4E6EB] pt-2.5">
                  <div className="flex items-center gap-2 px-2 py-1 text-[11.5px] font-medium text-[#1C1E21]">
                    <Sparkles className="h-4 w-4 shrink-0 text-[#7C3AED]" />
                    <span className="truncate">Meta AI business assistant</span>
                  </div>
                  <div className="flex items-center gap-2 px-2 text-[#4B4F56]">
                    <HelpCircle className="h-3.5 w-3.5" />
                    <Settings className="h-3.5 w-3.5" />
                    <Search className="h-3.5 w-3.5" />
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </div>
                </div>
              </aside>

              {/* Right Main Billing Hub Content */}
              <div className="min-w-0 flex-1">
              {/* Top Meta Header Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDFE2] bg-white px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-extrabold text-[#1C1E21]">
                    Billing and payments
                  </span>
                  <span className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#334155]">
                    {businessName || 'Your Ad Account'}
                  </span>
                </div>
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                  {L('নিরাপদ সিমুলেশন · কোনো আসল পেমেন্ট নয়', 'केवल अभ्यास · असली भुगतान नहीं', 'Simulation Mode · No Real Charge')}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
                {/* Left Billing Menu (Matches Screenshot 1 exactly!) */}
                <div className="space-y-1 rounded-xl border border-[#E4E6EB] bg-white p-2 lg:col-span-3">
                  {(
                    [
                      { id: 'accounts', label: 'Accounts', icon: Wallet },
                      { id: 'methods', label: 'Payment methods', icon: CreditCard },
                      { id: 'activity', label: 'Payment activity', icon: Receipt },
                      { id: 'credit', label: 'Credit lines', icon: FileText },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = navTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setNavTab(item.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#E7F3FF] text-[#1877F2]'
                            : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Main Content Area (Matches Screenshot 1 exactly!) */}
                <div className="space-y-3 lg:col-span-6">
                  <div className="flex items-center gap-2 text-base font-extrabold text-[#1C1E21]">
                    <span>{businessName || 'Your Ad Account'}</span>
                  </div>

                  {navTab === 'accounts' && (
                    <>
                      {/* Pay for ads automatically banner */}
                      {bannerVisible && (
                        <div className="relative rounded-xl border border-[#CBD5E1] bg-white p-3.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setBannerVisible(false)}
                            aria-label="Dismiss banner"
                            className="absolute right-2.5 top-2.5 text-[#64748B] hover:text-[#1C1E21]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <div className="flex items-start gap-2 pr-5">
                            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1877F2]" />
                            <div>
                              <div className="text-xs font-bold text-[#1C1E21]">
                                Pay for ads automatically
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#4B5563]">
                                Switch to automatic billing to pay for ads as they run instead of
                                manually adding funds in advance. Add an eligible payment method to
                                get started.
                              </p>
                              <div className="mt-2 flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPopupStep('method')}
                                  className="rounded bg-[#0866FF] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0055D4]"
                                >
                                  Get details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setBannerVisible(false)}
                                  className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1C1E21]"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Available funds card */}
                      <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1E21]">
                            Available funds
                          </span>
                          <div className="flex items-center gap-1.5">
                            {!isFunded && (
                              <span className="meta-blink-pointer rounded-full bg-[#F59E0B] px-2 py-0.5 text-[9.5px] font-extrabold text-[#0F172A]">
                                {L('১. এখানে ক্লিক →', '1. यहाँ क्लिक →', '1. Click →')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setPopupStep('amount')}
                              className={`rounded-md border px-3 py-1.5 text-xs font-bold transition-all ${
                                !isFunded
                                  ? 'meta-blink-target border-[#0EA5E9] bg-[#0866FF] text-white ring-2 ring-[#38BDF8]/50'
                                  : 'border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] hover:bg-[#E4E6EB]'
                              }`}
                            >
                              Add funds
                            </button>
                          </div>
                        </div>

                        <div className="font-mono-num mt-2 text-2xl font-extrabold text-[#0F172A]">
                          {sym}
                          {availableFunds.toFixed(2)}
                        </div>

                        <div className="mt-3 border-t border-[#E4E6EB] pt-3 text-[11px]">
                          <div className="font-bold text-[#1C1E21]">How you&apos;ll pay</div>
                          <div className="mt-1 inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                            <Wallet className="h-3.5 w-3.5" />
                            <span>Available funds</span>
                          </div>
                          <p className="mt-1 text-[10.5px] text-[#606770]">
                            We&apos;ll deduct funds about once a day when you run ads. If funds run
                            out, your ads will be paused.
                          </p>
                          <div className="mt-2 text-[10.5px] text-[#334155]">
                            Daily spending limit (set by Meta):{' '}
                            <span className="font-mono-num font-bold">
                              {sym}
                              {(safeDaily * 19).toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10.5px] font-semibold text-[#15803D]">
                            <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                            <span>Your projected spend today is within this limit</span>
                          </div>
                        </div>
                      </div>

                      {/* Payment methods card */}
                      <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1E21]">
                            Payment methods
                          </span>
                          <button
                            type="button"
                            onClick={() => setPopupStep('method')}
                            className={`rounded-md border px-3 py-1.5 text-xs font-bold transition-colors ${
                              !savedMethod
                                ? 'meta-blink-target border-[#0866FF] bg-[#E7F3FF] text-[#0866FF]'
                                : 'border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] hover:bg-[#E4E6EB]'
                            }`}
                          >
                            Add payment method
                          </button>
                        </div>
                        <p className="mt-2 text-[11px] text-[#606770]">
                          {savedMethod
                            ? `✓ ${savedMethod}`
                            : "You haven't added any payment methods."}
                        </p>
                      </div>

                      {/* Payment activity card */}
                      <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                        <div className="text-xs font-bold text-[#1C1E21]">Payment activity</div>
                        {activities.length === 0 ? (
                          <p className="mt-1.5 text-[11px] text-[#606770]">
                            You have no recent spending.
                          </p>
                        ) : (
                          <div className="mt-2 space-y-1.5 text-[11px]">
                            {activities.slice(0, 3).map((row) => (
                              <div
                                key={row.id}
                                className="flex items-center justify-between border-t border-[#F1F5F9] pt-1.5"
                              >
                                <span className="font-semibold text-[#1C1E21]">{row.method}</span>
                                <span className="font-mono-num font-bold text-[#15803D]">
                                  +{sym}
                                  {row.amount.toFixed(2)} (incl. GST {sym}
                                  {row.gst.toFixed(2)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Business info card (Matches Screenshot 1 bottom card!) */}
                      <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1C1E21]">Business info</span>
                          <span className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#334155]">
                            Edit
                          </span>
                        </div>
                        <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10.5px]">
                          <div>
                            <div className="font-bold text-[#1C1E21]">Business name</div>
                            <div className="text-[#606770]">{businessName || '-'}</div>
                          </div>
                          <div>
                            <div className="font-bold text-[#1C1E21]">Address</div>
                            <div className="text-[#606770]">WB, India</div>
                          </div>
                          <div>
                            <div className="font-bold text-[#1C1E21]">Currency</div>
                            <div className="text-[#606770]">{currency}</div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {navTab === 'methods' && (
                    <div className="space-y-3 rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold">Saved Payment Methods</span>
                        <button
                          type="button"
                          onClick={() => setPopupStep('method')}
                          className="rounded-md bg-[#0866FF] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          + Add payment method
                        </button>
                      </div>
                      {savedMethod ? (
                        <div className="flex items-center gap-2 rounded-lg border border-[#16A34A]/40 bg-[#F0FDF4] p-3 text-xs font-bold text-[#14532D]">
                          <Check className="h-4 w-4 text-[#16A34A]" />
                          <span>{savedMethod}</span>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#606770]">
                          No payment methods saved yet. Click above to open Meta&apos;s exact popup.
                        </p>
                      )}
                    </div>
                  )}

                  {navTab === 'activity' && (
                    <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 shadow-2xs">
                      <div className="mb-2 text-xs font-bold">Payment activity</div>
                      {activities.length === 0 ? (
                        <p className="text-[11px] text-[#606770]">
                          No transactions yet — complete a simulated payment in Accounts to see the
                          receipt entry here.
                        </p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead className="border-b border-[#E2E8F0] text-[#606770]">
                              <tr>
                                <th className="py-1.5 pr-2">Date</th>
                                <th className="py-1.5 pr-2">Payment method</th>
                                <th className="py-1.5 pr-2">Total</th>
                                <th className="py-1.5">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {activities.map((row) => (
                                <tr key={row.id}>
                                  <td className="py-2 pr-2">{row.date}</td>
                                  <td className="py-2 pr-2 font-semibold">{row.method}</td>
                                  <td className="font-mono-num py-2 pr-2 font-bold">
                                    {sym}
                                    {(row.amount + row.gst).toFixed(2)}
                                  </td>
                                  <td className="py-2">
                                    <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                                      {row.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {navTab === 'credit' && (
                    <div className="rounded-xl border border-[#CBD5E1] bg-white p-4 text-[11px] text-[#4B5563] shadow-2xs">
                      Credit lines are only for eligible enterprise invoicing accounts. Use
                      Prepaid funds (UPI) or Card under Accounts.
                    </div>
                  )}
                </div>

                {/* Right Sidebar: Always-visible Payment history, Help Centre, GST Note & Live Status */}
                <aside className="space-y-3 lg:sticky lg:top-2 lg:col-span-3 lg:self-start">
                  <div className="rounded-xl border border-[#1877F2]/30 bg-white p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1C1E21]">Quick Setup Status</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${savedMethod ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF3C7] text-[#92400E]'}`}>
                        {savedMethod ? 'Ready' : 'Pending'}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1.5 text-[11px] text-[#334155]">
                      <div className="flex items-center justify-between">
                        <span>Payment method</span>
                        <span className="font-bold text-[#1C1E21]">{savedMethod ? 'Added ✓' : 'Not added'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Transactions</span>
                        <span className="font-mono-num font-bold text-[#1C1E21]">{activities.length}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPopupStep('method')}
                      className="mt-2.5 w-full rounded-lg bg-[#0866FF] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0055D4]"
                    >
                      {savedMethod ? '+ Add more funds' : '+ Add payment method'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 shadow-2xs">
                    <div className="text-xs font-bold text-[#1C1E21]">Payment history</div>
                    <button
                      type="button"
                      onClick={() => setNavTab('activity')}
                      className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0866FF] hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>View transaction history</span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 shadow-2xs">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1E21]">
                      <HelpCircle className="h-3.5 w-3.5 text-[#0866FF]" />
                      <span>Help Centre</span>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-[10.5px] font-medium text-[#0866FF]">
                      <li>Troubleshoot Billing and payments</li>
                      <li>How ads billing works</li>
                      <li>What to do if your payment fails</li>
                      <li>Open Help Centre</li>
                    </ul>
                  </div>

                  <div className="rounded-xl border border-[#CBD5E1] bg-[#EFF6FF] p-3 text-[10.5px] text-[#1E3A8A]">
                    <div className="font-bold">GST / Tax Note</div>
                    <p className="mt-1 leading-relaxed">
                      {currency === 'INR'
                        ? `ভারতে ১৮% GST লাগে: ${sym}${safeDaily * 7} অ্যাড বাজেট = ${sym}${sevenDayWithTax.toFixed(2)} টোটাল পে।`
                        : 'Ensure online/international transactions are enabled on your payment method.'}
                    </p>
                  </div>
                </aside>
              </div>
              </div>
            </div>
          </div>

          {/* ==================== 1:1 CENTERED META POPUP OVERLAY (Matches Screenshots 2, 3, 4, 5!) ==================== */}
          {popupStep !== 'none' && (
            <div
              className="fixed inset-0 z-[72] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
              onClick={(e) => {
                if (e.target === e.currentTarget) setPopupStep('none');
              }}
            >
              <div className="w-full max-w-[430px] overflow-hidden rounded-2xl bg-white text-[#1C1E21] shadow-[0_24px_60px_rgba(0,0,0,0.4)]">
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-[#E4E6EB] px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    {(popupStep === 'amount' ||
                      popupStep === 'complete_qr' ||
                      popupStep === 'complete_card') && (
                      <button
                        type="button"
                        onClick={() =>
                          setPopupStep(
                            popupStep === 'amount' ? 'method' : 'amount'
                          )
                        }
                        aria-label="Back"
                        className="rounded-full p-1 text-[#1C1E21] hover:bg-[#F0F2F5]"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    )}
                    <h3 className="text-[15px] font-bold text-[#1C1E21]">
                      {popupStep === 'method'
                        ? 'Add payment information'
                        : popupStep === 'amount'
                          ? 'Add to balance'
                          : 'Complete payment'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPopupStep('none')}
                    aria-label="Close popup"
                    className="rounded-full p-1 text-[#606770] hover:bg-[#F0F2F5]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Safe Simulation Notice */}
                <div className="mx-5 mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[10.5px] font-semibold text-amber-950">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>
                    {L(
                      'প্র্যাকটিস সিমুলেশন — আসল কার্ড বা UPI পিন দেবেন না',
                      'प्रैक्टिस सिमुलेशन — असली कार्ड/UPI पिन न डालें',
                      'Safe practice simulation — never enter real card/UPI details'
                    )}
                  </span>
                </div>

                {/* STEP A: Add payment information (EXACT Screenshot 2 & 3 replica!) */}
                {popupStep === 'method' && (
                  <div className="space-y-3 p-5">
                    <div className="text-[13px] font-bold text-[#1C1E21]">
                      Add payment method
                    </div>

                    <div className="space-y-1">
                      {/* Debit or credit card */}
                      <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2.5 hover:bg-[#F5F6F7]">
                        <span className="flex items-center gap-2 text-[13px] font-medium">
                          <span>Debit or credit card</span>
                          <span className="inline-flex gap-1 text-[9px] font-extrabold">
                            <span className="rounded bg-[#1A1F71] px-1 py-0.5 text-white">
                              VISA
                            </span>
                            <span className="rounded bg-[#EB001B] px-1 py-0.5 text-white">
                              MC
                            </span>
                            <span className="rounded bg-[#097939] px-1 py-0.5 text-white">
                              RuPay
                            </span>
                          </span>
                        </span>
                        <input
                          type="radio"
                          name="meta_pay_method"
                          checked={payMethod === 'card'}
                          onChange={() => setPayMethod('card')}
                          className="h-4 w-4 accent-[#0866FF]"
                        />
                      </label>

                      {/* UPI (with exact info strip + Set up UPI AutoPay checkbox from Screenshot 3!) */}
                      <div className="rounded-lg">
                        <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2.5 hover:bg-[#F5F6F7]">
                          <span className="flex items-center gap-2 text-[13px] font-medium">
                            <span>UPI</span>
                            <span className="inline-flex gap-1 text-[9px] font-bold">
                              <span className="rounded border border-[#CBD5E1] bg-white px-1 py-0.5 text-[#334155]">
                                UPI
                              </span>
                              <span className="rounded bg-[#E8F0FE] px-1 py-0.5 text-[#1967D2]">
                                GPay
                              </span>
                              <span className="rounded bg-[#5F259F] px-1 py-0.5 text-white">
                                Pe
                              </span>
                              <span className="rounded bg-[#00BAF2] px-1 py-0.5 text-white">
                                Paytm
                              </span>
                            </span>
                          </span>
                          <input
                            type="radio"
                            name="meta_pay_method"
                            checked={payMethod === 'upi'}
                            onChange={() => setPayMethod('upi')}
                            className="h-4 w-4 accent-[#0866FF]"
                          />
                        </label>

                        {payMethod === 'upi' && (
                          <div className="mx-2 mb-2 space-y-2">
                            <div className="rounded-md bg-[#EBF5FF] px-3 py-1.5 text-[11px] text-[#1C1E21]">
                              This payment method can only be used to add funds.{' '}
                              <span className="font-semibold text-[#0866FF]">Learn more</span>
                            </div>
                            <label className="flex cursor-pointer items-start justify-between gap-2 rounded-md border border-[#E4E6EB] bg-[#F8FAFC] px-3 py-2 text-[11.5px]">
                              <div>
                                <div className="font-bold text-[#1C1E21]">Set up UPI AutoPay</div>
                                <div className="text-[10.5px] text-[#606770]">
                                  Automatically add funds when your balance gets low.
                                </div>
                              </div>
                              <input
                                type="checkbox"
                                checked={upiAutoPay}
                                onChange={(e) => setUpiAutoPay(e.target.checked)}
                                className="mt-1 h-4 w-4 accent-[#0866FF]"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Net Banking */}
                      <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2.5 hover:bg-[#F5F6F7]">
                        <span className="flex items-center gap-2 text-[13px] font-medium">
                          <span>Net Banking</span>
                          <Landmark className="h-3.5 w-3.5 text-[#334155]" />
                        </span>
                        <input
                          type="radio"
                          name="meta_pay_method"
                          checked={payMethod === 'netbanking'}
                          onChange={() => setPayMethod('netbanking')}
                          className="h-4 w-4 accent-[#0866FF]"
                        />
                      </label>

                      {/* Ad credit */}
                      <label className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2.5 hover:bg-[#F5F6F7]">
                        <span className="text-[13px] font-medium">Ad credit</span>
                        <input
                          type="radio"
                          name="meta_pay_method"
                          checked={payMethod === 'ad_credit'}
                          onChange={() => setPayMethod('ad_credit')}
                          className="h-4 w-4 accent-[#0866FF]"
                        />
                      </label>
                    </div>

                    <div className="border-t border-[#E4E6EB] pt-3 text-center text-[10.5px] text-[#606770]">
                      <Lock className="mx-auto mb-1 h-3.5 w-3.5 text-[#606770]" />
                      <div>Your payment methods are saved and stored securely.</div>
                      <div className="font-semibold text-[#0866FF]">
                        Terms and privacy policies apply.
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setPopupStep('amount')}
                        className="meta-blink-target rounded-full bg-[#0866FF] px-6 py-2 text-xs font-bold text-white hover:bg-[#0055D4]"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP B: Add to balance — Choose amount (EXACT Screenshot 4 replica!) */}
                {popupStep === 'amount' && (
                  <div className="space-y-3 p-5">
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">Choose amount</div>
                      <p className="mt-0.5 text-[11.5px] text-[#606770]">
                        Choose an amount to add to your available funds. We&apos;ll deduct from your
                        total as your ads run.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChip('7d');
                          setTotalAmountInput(sevenDayWithTax);
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                          selectedChip === '7d'
                            ? 'border-[#1C1E21] bg-[#1C1E21] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#1C1E21]'
                        }`}
                      >
                        {sym}
                        {sevenDayWithTax.toFixed(2)}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedChip('14d');
                          setTotalAmountInput(fourteenDayWithTax);
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                          selectedChip === '14d'
                            ? 'border-[#1C1E21] bg-[#1C1E21] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#1C1E21]'
                        }`}
                      >
                        {sym}
                        {fourteenDayWithTax.toFixed(2)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedChip('other')}
                        className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                          selectedChip === 'other'
                            ? 'border-[#1C1E21] bg-[#1C1E21] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#1C1E21]'
                        }`}
                      >
                        Other
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-semibold text-[#606770]">
                        Amount ({sym})
                      </label>
                      <input
                        type="number"
                        min={100}
                        step="0.01"
                        value={totalAmountInput}
                        onChange={(e) => {
                          setSelectedChip('other');
                          setTotalAmountInput(Math.max(0, Number(e.target.value) || 0));
                        }}
                        className="font-mono-num mt-1 w-full rounded-lg border-2 border-[#1C1E21] bg-white px-3 py-2 text-sm font-bold text-[#1C1E21] focus:border-[#0866FF] focus:outline-none"
                      />
                      <p className="mt-1.5 text-[10.5px] text-[#606770]">
                        Amount needed to cover your next 7 days of ad spending plus estimated tax,
                        based on campaign budgets.
                      </p>
                    </div>

                    {gstRate > 0 && (
                      <div className="rounded-lg border border-[#E4E6EB] bg-[#F8FAFC] p-2.5 text-[11px]">
                        <div className="flex justify-between">
                          <span>Ad Spend Budget:</span>
                          <span className="font-mono-num font-bold">
                            {sym}
                            {netAdBudget.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#606770]">
                          <span>Estimated GST (18%):</span>
                          <span className="font-mono-num">
                            {sym}
                            {gstPortion.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setPopupStep(
                            payMethod === 'upi' ? 'complete_qr' : 'complete_card'
                          )
                        }
                        className="meta-blink-target rounded-full bg-[#0866FF] px-6 py-2 text-xs font-bold text-white hover:bg-[#0055D4]"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP C1: Complete payment — UPI Demo QR (EXACT Screenshot 5 replica!) */}
                {popupStep === 'complete_qr' && (
                  <div className="space-y-3 p-5 text-center">
                    <div className="font-mono-num text-xl font-extrabold text-[#1C1E21]">
                      {sym}
                      {safeTotal.toFixed(2)}
                    </div>

                    <DemoPracticeQr />

                    <div className="space-y-1.5 rounded-xl bg-[#F8FAFC] p-3 text-left text-[11px] text-[#334155]">
                      <div className="font-bold text-[#1C1E21]">
                        {businessName || 'Super Marble'} (Practice Ad Account)
                      </div>
                      <div>Payment request expires in 10 minutes</div>
                      <div>
                        PhonePe, GooglePay, Paytm and BHIM are supported.{' '}
                        <span className="font-semibold text-[#0866FF]">All supported apps</span>
                      </div>
                      <div className="text-[10.5px] text-[#606770]">
                        UPI processing times may vary. If you already paid, you can close this
                        screen and check back later for your updated balance.
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleFinishSimulatedPayment}
                      className="meta-blink-target w-full rounded-full bg-[#0A7A3A] py-2.5 text-xs font-bold text-white hover:bg-[#086530]"
                    >
                      Simulate Payment Complete ✓
                    </button>
                  </div>
                )}

                {/* STEP C2: Complete payment — Card / NetBanking / Ad Credit (Practice) */}
                {popupStep === 'complete_card' && (
                  <div className="space-y-3 p-5">
                    <div className="rounded-xl bg-[#F8FAFC] p-3 text-xs">
                      <div className="font-bold text-[#1C1E21]">
                        {methodLabelMap[payMethod]}
                      </div>
                      <div className="font-mono-num mt-1 text-lg font-extrabold text-[#0866FF]">
                        {sym}
                        {safeTotal.toFixed(2)}
                      </div>
                    </div>

                    {currency === 'INR' && (
                      <label className="block text-[11px] font-semibold text-[#334155]">
                        <span>Optional GSTIN (practice only)</span>
                        <input
                          type="text"
                          value={gstNumber}
                          onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                          placeholder="e.g. 19ABCDE1234F1Z5"
                          className="font-mono-num mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs"
                        />
                      </label>
                    )}

                    <div className="flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-2.5 text-[11px] text-[#1E3A8A]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        No real card number or bank login is requested here. Click below to finish
                        this practice step.
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleFinishSimulatedPayment}
                      className="meta-blink-target w-full rounded-full bg-[#0A7A3A] py-2.5 text-xs font-bold text-white hover:bg-[#086530]"
                    >
                      Simulate Payment Complete ✓
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DDDFE2] bg-white px-5 py-3">
          <span className="text-[11px] text-[#475569]">
            {isFunded
              ? L(
                  '✅ পেমেন্ট সিমুলেশন সম্পন্ন! আসল Meta-তে Publish চাপলেই ঠিক এই ৩টি পেজ আসবে।',
                  '✅ पेमेंट सिमुलेशन पूरा! असली Meta में Publish दबाने पर यही 3 पेज आएंगे।',
                  '✅ Payment simulation complete! Mirror these exact steps inside real Meta Ads Manager.'
                )
              : L(
                  'টিপস: "Add funds" বা "Add payment method" ক্লিক করে পুরো ৩-ধাপের পেমেন্ট প্রসেসটি প্র্যাকটিস করুন।',
                  'टिप: "Add funds" या "Add payment method" दबाकर पूरा अभ्यास करें।',
                  'Tip: click "Add funds" or "Add payment method" to walk through the exact 3-step Meta popup.'
                )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155]"
            >
              {L('বন্ধ করুন', 'बंद करें', 'Close')}
            </button>
            {onConfirmReadyToPublish && (
              <button
                type="button"
                onClick={() => {
                  onConfirmReadyToPublish();
                  onClose();
                }}
                className={`rounded-md px-4 py-1.5 text-xs font-bold text-white ${
                  isFunded
                    ? 'meta-blink-target bg-[#0A7A3A] hover:bg-[#086530]'
                    : 'bg-[#0866FF] hover:bg-[#0055D4]'
                }`}
              >
                {L('প্র্যাকটিস শেষ → পাবলিশ করুন ✓', 'पब्लिश के लिए तैयार ✓', 'Done → Ready to Publish ✓')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
