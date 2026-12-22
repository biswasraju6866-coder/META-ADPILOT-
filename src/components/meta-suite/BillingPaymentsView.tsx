import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  CreditCard,
  Receipt,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { BusinessProfile, CurrencyCode, GuideLanguage } from '../../types/campaign';
import { computeBillingEstimate } from '../../engine/adsReportingEngine';
import { tr } from '../../data/presets';
import { CopyActionButton } from '../CopyActionButton';

interface BillingPaymentsViewProps {
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  completedIds: string[];
  onToggleComplete: (id: string) => void;
  onAskCoach: (prompt: string) => void;
}

type BillingRegion = 'INR' | 'BDT' | 'NPR' | 'USD';

function regionFromCurrency(code: CurrencyCode): BillingRegion {
  if (code === 'BDT') return 'BDT';
  if (code === 'NPR') return 'NPR';
  if (code === 'USD' || code === 'EUR' || code === 'JPY') return 'USD';
  return 'INR';
}

function currencySym(code: CurrencyCode): string {
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return '₹';
}

const REGION_PAYMENT_GUIDES: Record<
  BillingRegion,
  {
    labelBn: string;
    labelHi: string;
    labelEn: string;
    methodsTitleBn: string;
    methodsTitleHi: string;
    methodsTitleEn: string;
    bestMethodBn: string;
    bestMethodHi: string;
    bestMethodEn: string;
    taxNoteBn: string;
    taxNoteHi: string;
    taxNoteEn: string;
    prepChecklistBn: string[];
    prepChecklistHi: string[];
    prepChecklistEn: string[];
  }
> = {
  INR: {
    labelBn: 'ভারত (INR ₹ · UPI / Card / GST)',
    labelHi: 'भारत (INR ₹ · UPI / Card / GST)',
    labelEn: 'India (INR ₹ · UPI / Card / GST)',
    methodsTitleBn: 'Prepaid Funds (UPI / Paytm / NetBanking) বনাম Auto-Pay Card',
    methodsTitleHi: 'Prepaid Funds (UPI / Paytm / NetBanking) बनाम Auto-Pay Card',
    methodsTitleEn: 'Prepaid Funds (UPI / Paytm / NetBanking) vs Postpaid Card',
    bestMethodBn:
      'নতুনদের জন্য সবচেয়ে নিরাপদ হলো Prepaid Funds (UPI বা NetBanking দিয়ে আগে টাকা অ্যাড করা)। এতে কখনোই অজান্তে ব্যাংক থেকে বাড়তি টাকা কাটবে না এবং RBI Auto-Pay ফেইল হওয়ার ঝামেলা থাকে না।',
    bestMethodHi:
      'शुरुआत करने वालों के लिए Prepaid Funds (UPI या NetBanking से पैसे जोड़ना) सबसे सुरक्षित है—इसमें RBI Auto-Pay फेल होने या अनचाहे कटौती का डर नहीं रहता।',
    bestMethodEn:
      'Best for beginners in India: Prepaid Funds via UPI / NetBanking / Paytm. Avoids RBI recurring e-mandate card failures and prevents surprise auto-charges.',
    taxNoteBn:
      'GST নিয়ম: আপনার GSTIN নম্বর থাকলে "Business info"-তে আগেই বসান (১৮% GST ইনপুট ক্রেডিট পাবেন)। GSTIN না থাকলে "I don\'t have a GSTIN" সিলেক্ট করুন—Meta ফান্ড অ্যাড করার সময় ১৮% GST যোগ করবে।',
    taxNoteHi:
      'GST नियम: अगर GSTIN है तो पहले "Business info" में जोड़ें। GSTIN न होने पर Meta फंड जोड़ते समय 18% GST अलग से जोड़ेगा।',
    taxNoteEn:
      'GST Rule: Enter your GSTIN under Business Info BEFORE adding funds to claim 18% GST input credit. Without GSTIN, Meta charges 18% GST on top of ad spend.',
    prepChecklistBn: [
      'Ad Account Currency অবশ্যই INR (Indian Rupee) এবং Country = India রাখুন।',
      'UPI / NetBanking বা International/E-commerce চালু থাকা Visa/Mastercard প্রস্তুত রাখুন।',
      'অন্তত ৩–৫ দিনের বাজেট + ১৮% GST হিসেবে Prepaid Funds অ্যাড করুন যাতে লার্নিং ফেজে ব্যালেন্স ০ না হয়ে যায়।',
    ],
    prepChecklistHi: [
      'Ad Account Currency को INR और Country को India रखें।',
      'UPI / NetBanking या ई-कॉमर्स चालू Visa/Mastercard तैयार रखें।',
      'कम से कम 3–5 दिन का बजट + 18% GST पहले से Prepaid Funds में रखें।',
    ],
    prepChecklistEn: [
      'Confirm Ad Account Currency is INR and Country is India.',
      'Use UPI / NetBanking (Prepaid) or a Visa/Mastercard with online e-commerce enabled.',
      'Keep a 3–5 day prepaid buffer (including 18% GST) so ads never stop mid-learning.',
    ],
  },
  BDT: {
    labelBn: 'বাংলাদেশ (BDT / USD · Dual-Currency Card / VAT)',
    labelHi: 'बांग्लादेश (BDT / USD · Dual-Currency Card / VAT)',
    labelEn: 'Bangladesh (Dual-Currency Card / BIN VAT)',
    methodsTitleBn: 'Dual-Currency International Visa / Mastercard (USD Endorsed)',
    methodsTitleHi: 'Dual-Currency International Visa / Mastercard',
    methodsTitleEn: 'Dual-Currency International Visa / Mastercard (USD Endorsed)',
    bestMethodBn:
      'বাংলাদেশ থেকে Meta Ads-এ পেমেন্ট করার জন্য পাসপোর্ট এন্ডোর্স করা Dual-Currency International Debit বা Credit Card (Visa/Mastercard) লাগবে এবং ব্যাংকের কল সেন্টারে ফোন করে "International E-Commerce / Facebook Ads Gateway" অন করে নিতে হবে।',
    bestMethodHi:
      'बांग्लादेश में Meta Ads के लिए पासपोर्ट एंडोर्स्ड Dual-Currency Visa/Mastercard चाहिए और बैंक से International E-Commerce चालू करवाना ज़रूरी है।',
    bestMethodEn:
      'Requires a passport-endorsed Dual-Currency Visa/Mastercard with International E-Commerce gateway enabled via your bank.',
    taxNoteBn:
      '১৫% VAT নিয়ম: আপনার ব্যবসার BIN (Business Identification Number) থাকলে Business Info-তে যোগ করুন। BIN না থাকলে Meta প্রতিটি বিলের সাথে অতিরিক্ত ১৫% VAT কাটবে।',
    taxNoteHi:
      '15% VAT नियम: BIN नंबर होने पर Business Info में जोड़ें, अन्यथा Meta बिल में 15% VAT जोड़ेगा।',
    taxNoteEn:
      '15% VAT Rule: Add your valid BIN under Business Info if registered. Without a BIN, Meta automatically adds 15% VAT to every charge.',
    prepChecklistBn: [
      'কার্ড অ্যাড করার আগে ব্যাংকের হেল্পলাইনে ফোন করে International E-Commerce পোর্টাল খুলে নিন।',
      'কার্ডে USD অংশে পর্যাপ্ত ডলার ব্যালেন্স রাখুন—পেমেন্ট ফেইল হলে Meta অ্যাকাউন্ট "Account error"-এ চলে যায়।',
      'সম্ভব হলে একটি ব্যাকআপ কার্ড রাখুন এবং অবশ্যই Account Spending Limit সেট করুন।',
    ],
    prepChecklistHi: [
      'कार्ड जोड़ने से पहले बैंक से International E-Commerce चालू करवा लें।',
      'कार्ड के USD बैलेंस में पर्याप्त राशि रखें ताकि पेमेंट फेल न हो।',
      'सुरक्षा के लिए Account Spending Limit ज़रूर सेट करें।',
    ],
    prepChecklistEn: [
      'Call your bank before adding the card to unlock the International E-Commerce / Meta Ads gateway.',
      'Maintain enough USD balance on the card so automatic threshold billing never fails.',
      'Set an Account Spending Limit immediately after linking the card.',
    ],
  },
  NPR: {
    labelBn: 'নেপাল (NPR / USD · Dollar Card)',
    labelHi: 'नेपाल (NPR / USD · Dollar Card)',
    labelEn: 'Nepal (NRB Prepaid Dollar Card)',
    methodsTitleBn: 'NRB Prepaid USD Dollar Card (Visa / Mastercard)',
    methodsTitleHi: 'NRB Prepaid USD Dollar Card (Visa / Mastercard)',
    methodsTitleEn: 'NRB Prepaid USD Dollar Card (Visa / Mastercard)',
    bestMethodBn:
      'নেপালে লোকাল ব্যাংকের Prepaid USD Dollar Card (বার্ষিক $500 লিমিট) দিয়ে Meta Ads চালানো যায়। কার্ড নেওয়ার সময় ব্যাংককে বলে Online International E-Commerce চালু করিয়ে নিন।',
    bestMethodHi:
      'नेपाल में बैंक का Prepaid USD Dollar Card (Visa/Mastercard) इस्तेमाल करें और Online International E-Commerce चालू रखें।',
    bestMethodEn:
      'Use a local Nepali bank NRB Prepaid USD Dollar Card with online international payments activated.',
    taxNoteBn:
      'Ad Account-এ USD কারেন্সি রাখলে কার্ড থেকে সরাসরি ডলার কাটবে এবং ব্যাংক কনভার্সন চার্জ কম থাকবে। ব্যবসার PAN থাকলে Business Info-তে দিন।',
    taxNoteHi:
      'USD करेंसी चुनें ताकि कार्ड से सीधा USD कटे और अतिरिक्त कन्वर्ज़न शुल्क न लगे।',
    taxNoteEn:
      'Match Ad Account currency to USD to avoid extra FX conversion losses, and add your business PAN if applicable.',
    prepChecklistBn: [
      'কার্ডে অন্তত $10–$20 ব্যালেন্স রেখে তবেই Meta-তে Add payment method করুন (Meta ছোট ভেরিফিকেশন চার্জ চেক করে)।',
      'বার্ষিক $500 লিমিট মাথায় রেখে Account Spending Limit সেট করুন।',
      'প্রতিবার ডলার লোড করার পর পেমেন্ট সেটিংসে গিয়ে "Pay now" করে বকেয়া ক্লিয়ার রাখুন।',
    ],
    prepChecklistHi: [
      'कार्ड जोड़ने से पहले कम से कम $10–$20 बैलेंस रखें।',
      '$500 वार्षिक सीमा ध्यान में रखकर Account Spending Limit सेट करें।',
      'समय-समय पर "Pay now" करके बकाया साफ़ रखें।',
    ],
    prepChecklistEn: [
      'Keep at least $10–$20 loaded before adding the card (Meta performs a small authorization hold).',
      'Set an Account Spending Limit aligned with your $500 annual Dollar Card quota.',
      'Use "Pay now" periodically to keep billing thresholds healthy.',
    ],
  },
  USD: {
    labelBn: 'আন্তর্জাতিক (USD / EUR · Card & PayPal)',
    labelHi: 'अंतर्राष्ट्रीय (USD / EUR · Card & PayPal)',
    labelEn: 'International (USD / EUR · Card & PayPal)',
    methodsTitleBn: 'Business Credit/Debit Card + Backup Payment Method',
    methodsTitleHi: 'Business Credit/Debit Card + Backup Payment Method',
    methodsTitleEn: 'Primary Credit/Debit Card + Backup Card or PayPal',
    bestMethodBn:
      'একটি প্রাইমারি Visa/Mastercard/Amex কার্ডের পাশাপাশি অবশ্যই একটি Backup Payment Method (২য় কার্ড বা PayPal) যুক্ত রাখুন যাতে অটো-বিলিং কখনো ফেইল না হয়।',
    bestMethodHi:
      'प्राइमरी कार्ड के साथ हमेशा एक Backup Payment Method (दूसरा कार्ड या PayPal) जोड़कर रखें।',
    bestMethodEn:
      'Attach a primary business Credit/Debit card plus a Backup Payment Method (second card or PayPal) so threshold charges never pause active ads.',
    taxNoteBn:
      'Meta নতুন অ্যাকাউন্টে ছোট থ্রেশহোল্ড ($2 → $10 → $25 → $50) থেকে শুরু করে এবং সফল পেমেন্টের পর স্বয়ংক্রিয়ভাবে থ্রেশহোল্ড বাড়ায়।',
    taxNoteHi:
      'नए अकाउंट में Meta छोटे थ्रेशहोल्ड ($2 → $10 → $25) से शुरू करता है और समय पर भुगतान के बाद लिमिट बढ़ाता है।',
    taxNoteEn:
      'New accounts start on small automatic billing thresholds ($2 → $10 → $25 → $50) that automatically increase after successful charges.',
    prepChecklistBn: [
      'কার্ডধারীর নাম ও Business Info যেন একই হয় (ভিন্ন দেশের কার্ড দিলে Meta সিকিউরিটি ফ্ল্যাগ করতে পারে)।',
      'Add payment method করার পরপরই Account Spending Limit সেট করুন।',
      'Payment activity থেকে প্রতি মাসে PDF রিসিট ডাউনলোড করে অ্যাকাউন্টিংয়ে রাখুন।',
    ],
    prepChecklistHi: [
      'कार्डधारक का नाम और Business Info मेल खाते हों।',
      'कार्ड जोड़ते ही Account Spending Limit सेट करें।',
      'Payment activity से हर महीने PDF इनवॉइस डाउनलोड करें।',
    ],
    prepChecklistEn: [
      'Ensure billing country matches your card issuing country to prevent automated risk flags.',
      'Set an Account Spending Limit right away for budget protection.',
      'Download monthly PDF tax invoices from Payment activity.',
    ],
  },
};

const BILLING_SETUP_STEPS = [
  {
    id: 'bill_step_1',
    titleBn: '১. Billing & payments → Payment settings খুলুন',
    titleHi: '1. Billing & payments → Payment settings खोलें',
    titleEn: '1. Open Billing & payments → Payment settings',
    detailBn:
      'Meta Ads Manager-এর বাম মেনু "All tools (☰)" → "Billing & payments"-এ ক্লিক করুন, তারপর বাম পাশ থেকে "Payment settings" বেছে নিন।',
    detailHi:
      'Meta Ads Manager में "All tools (☰)" → "Billing & payments" → "Payment settings" पर जाएं।',
    detailEn:
      'In Meta Ads Manager, open All tools (☰) → Billing & payments → click "Payment settings" in the left menu.',
  },
  {
    id: 'bill_step_2',
    titleBn: '২. প্রথমে Business Info ও Tax ID (GSTIN / BIN / VAT) সেভ করুন',
    titleHi: '2. पहले Business Info और Tax ID (GSTIN / BIN) सेव करें',
    titleEn: '2. Fill Business Info & Tax ID (GSTIN / BIN / VAT) First',
    detailBn:
      'পেমেন্ট করার আগেই "Business info" সেকশনে "Edit" ক্লিক করে কোম্পানির নাম, ঠিকানা ও GSTIN/BIN বসান—তাহলেই সব ইনভয়েসে আপনার ব্যবসার নাম আসবে।',
    detailHi:
      'भुगतान करने से पहले "Business info" में कंपनी का नाम, पता और GSTIN/BIN भरें ताकि बिल में बिज़नेस का नाम आए।',
    detailEn:
      'Click "Edit" under Business Info to enter your company legal name, address, and GSTIN/BIN before adding money so tax receipts are accurate.',
  },
  {
    id: 'bill_step_3',
    titleBn: '৩. Add payment method / Add funds যুক্ত করুন',
    titleHi: '3. Add payment method / Add funds जोड़ें',
    titleEn: '3. Click "Add payment method" (or "Add funds" for Prepaid)',
    detailBn:
      'সবুজ/নীল "Add payment method" বাটনে ক্লিক করে দেশ ও কারেন্সি নিশ্চিত করুন। ভারতে থাকলে UPI/NetBanking (Prepaid) এবং বাংলাদেশ/নেপালে Dual-Currency/Dollar Card যোগ করুন।',
    detailHi:
      '"Add payment method" पर क्लिक करें। भारत में UPI/NetBanking (Prepaid) और अन्य देशों में इंटरनेशनल कार्ड जोड़ें।',
    detailEn:
      'Click "Add payment method", verify Country & Currency, then link UPI/Prepaid Funds (India) or an international Visa/Mastercard.',
  },
  {
    id: 'bill_step_4',
    titleBn: '৪. Account Spending Limit (সুরক্ষা ক্যাপ) সেট করুন',
    titleHi: '4. Account Spending Limit (बजट सुरक्षा सीमा) सेट करें',
    titleEn: '4. Set an Account Spending Limit (Safety Cap)',
    detailBn:
      'Payment settings-এর নিচে "Account spending limit" → "..." → "Set limit"-এ গিয়ে নিচের ক্যালকুলেটরের সংখ্যাটি বসিয়ে দিন। এতে Meta কখনোই আপনার নির্ধারিত সীমার বেশি কাটতে পারবে না।',
    detailHi:
      'Payment settings में नीचे "Account spending limit" पर जाएं और नीचे कैलकुलेटर वाली सुरक्षित राशि सेट करें।',
    detailEn:
      'Scroll down in Payment settings to "Account spending limit" → click "Set limit" and paste the safe cap calculated below.',
  },
  {
    id: 'bill_step_5',
    titleBn: '৫. ইনভয়েস ও Payment Activity চেক করার নিয়ম',
    titleHi: '5. इनवॉइस और Payment Activity जांचना',
    titleEn: '5. Download Invoices & Track Payment Activity',
    detailBn:
      'Billing & payments → "Payment activity"-তে গিয়ে তারিখ সিলেক্ট করে প্রতিটি খরচের PDF Invoice ডাউনলোড করতে পারবেন।',
    detailHi:
      'Billing & payments → "Payment activity" में जाकर तारीख चुनें और PDF इनवॉइस डाउनलोड करें।',
    detailEn:
      'Go to Billing & payments → "Payment activity", select your date range, and click the download icon for official PDF tax receipts.',
  },
];

const TROUBLESHOOT_ITEMS = [
  {
    id: 'err_payment_failed',
    qBn: 'পেমেন্ট ফেইল বা "Account error" দেখালে কী করবো?',
    qHi: 'Payment Failed या "Account error" दिखे तो क्या करें?',
    qEn: 'What to do if Meta shows "Payment Failed" or "Account error"?',
    aBn: '১) ব্যাংকের অ্যাপে International/E-Commerce ট্রানজেকশন লিমিট চেক করুন। ২) Billing & payments → Payment settings → "Pay now" বাটনে ক্লিক করে বকেয়া পরিশোধ করুন। ৩) একই কার্ডে বারবার ফেইল হলে নতুন একটি ব্যাকআপ কার্ড যোগ করে সেটি "Make primary" করুন।',
    aHi: '1) बैंक ऐप में ऑनलाइन/इंटरनेशनल ई-कॉमर्स लिमिट चेक करें। 2) Payment settings में "Pay now" पर क्लिक करके बकाया भरें। 3) बार-बार फेल हो तो दूसरा बैकअप कार्ड जोड़कर "Make primary" करें।',
    aEn: '1) Check online/international e-commerce limits in your banking app. 2) Open Payment settings and click "Pay now" to clear the balance. 3) If it keeps failing, add a backup card and set it as Primary.',
  },
  {
    id: 'err_upi_deducted',
    qBn: 'UPI / ব্যাংক থেকে টাকা কেটেছে কিন্তু Meta ব্যালেন্সে যোগ হয়নি?',
    qHi: 'UPI से पैसे कट गए लेकिन Meta बैलेंस में नहीं दिखे?',
    qEn: 'Money deducted via UPI/NetBanking but Prepaid Balance not updated?',
    aBn: 'আতঙ্কিত হবেন না—পেমেন্ট গেটওয়ে (PayU/Razorpay) সিঙ্ক হতে সাধারণত ১৫ মিনিট থেকে ২৪ ঘণ্টা সময় নেয়। ২৪ ঘণ্টা পরও না এলে Billing & payments → Payment activity থেকে Transaction ID কপি করে Meta Business Support-এ চ্যাট করুন; টাকা স্বয়ংক্রিয়ভাবে ব্যালেন্সে যোগ হয় বা ৩–৫ কর্মদিবসে ব্যাংকে রিফান্ড আসে।',
    aHi: 'घबराएं नहीं—पेमेंट गेटवे अपडेट होने में 15 मिनट से 24 घंटे लग सकते हैं। 24 घंटे बाद भी न दिखे तो Payment activity से Transaction ID लेकर Meta Support से संपर्क करें।',
    aEn: 'Wait 15 minutes to 24 hours for the payment gateway to settle. If still missing after 24 hours, copy the Transaction ID from Payment activity and message Meta Business Support (unsettled transfers auto-refund in 3–5 business days).',
  },
  {
    id: 'err_disabled_card',
    qBn: 'কার্ড অ্যাড করার সাথে সাথেই Ad Account Disabled / Restricted হয়ে গেল কেন?',
    qHi: 'कार्ड जोड़ते ही Ad Account Disabled / Restricted क्यों हो गया?',
    qEn: 'Why did my Ad Account get restricted right after adding a card?',
    aBn: 'এটি সাধারণত অটোমেটেড সিকিউরিটি চেক—যদি Facebook প্রোফাইলের নামের সাথে কার্ডের নাম না মেলে, VPN চালু থাকে, বা আগে ব্যান হওয়া অ্যাকাউন্টের কার্ড দেওয়া হয়। VPN বন্ধ করে Business Support Home-এ গিয়ে "Request Review"-এ আপনার আসল NID/PAN/Passport দিয়ে ভেরিফাই করলেই সাধারণত ২৪–৪৮ ঘণ্টায় খুলে যায়।',
    aHi: 'यह अक्सर ऑटोमेटेड सिक्योरिटी चेक होता है (VPN चालू होना या नाम न मिलना)। VPN बंद करके Business Support Home में "Request Review" करें।',
    aEn: 'Usually an automated security check caused by VPN usage, mismatched billing country, or reusing a card from a previously flagged account. Turn off VPN, open Business Support Home, and submit "Request Review".',
  },
];

export function BillingPaymentsView({
  guideLanguage,
  business,
  completedIds,
  onToggleComplete,
  onAskCoach,
}: BillingPaymentsViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [region, setRegion] = useState<BillingRegion>(() => regionFromCurrency(business.currency));
  const [calcDailyBudget, setCalcDailyBudget] = useState<number>(business.dailyBudget || 500);
  const [calcDays, setCalcDays] = useState<number>(15);
  const [customTax, setCustomTax] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('err_payment_failed');
  const [copiedIds, setCopiedIds] = useState<string[]>([]);

  const activeCurrency: CurrencyCode = region;
  const regionGuide = REGION_PAYMENT_GUIDES[region];

  const estimate = useMemo(() => {
    const parsedTax = customTax.trim() !== '' ? Number(customTax) : null;
    return computeBillingEstimate({
      currency: activeCurrency,
      dailyBudget: calcDailyBudget,
      days: calcDays,
      taxPercentOverride: parsedTax !== null && Number.isFinite(parsedTax) ? parsedTax : null,
    });
  }, [activeCurrency, calcDailyBudget, calcDays, customTax]);

  const sym = currencySym(activeCurrency);
  const prepList = regionGuide.prepChecklistEn.map((enItem, idx) =>
    tr(
      guideLanguage,
      regionGuide.prepChecklistBn[idx] ?? enItem,
      regionGuide.prepChecklistHi[idx] ?? enItem,
      enItem
    )
  );

  return (
    <div className="space-y-6">
      {/* Section 1: Region Selector & Local Payment Method Guide */}
      <section data-voice-zone="suite-billing-region" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-[#818CF8]/18 pb-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#A5B4FC]">
              {L(
                'Meta Billing & Payments · পেমেন্ট, ট্যাক্স ও বাজেট সুরক্ষা গাইড',
                'Meta Billing & Payments · पेमेंट, टैक्स और बजट सुरक्षा गाइड',
                'Meta Billing & Payments · Payment Method, Tax & Spending Limit Guide'
              )}
            </p>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC] [text-wrap:balance]">
              {L(
                'বিলিং অ্যান্ড পেমেন্টস (Billing & Payments) কীভাবে সেটআপ করবেন',
                'Billing & Payments कैसे सेटअप करें',
                'How to Set Up Meta Billing & Payments Safely'
              )}
            </h2>
          </div>

          <a
            href="https://business.facebook.com/billing_hub/accounts"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/30 bg-[#181447] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] hover:border-[#818CF8] hover:bg-[#231D63] hover:text-white whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>{L('Meta Billing খুলুন', 'Meta Billing खोलें', 'Open Meta Billing')}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Country / Currency Switcher */}
        <div className="mt-4">
          <div className="text-[11px] font-semibold text-[#94A3B8]">
            {L('আপনার দেশ / পেমেন্ট রিজিয়ন বেছে নিন:', 'अपना देश / पेमेंट रीजन चुनें:', 'Select Your Country / Billing Region:')}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(['INR', 'BDT', 'NPR', 'USD'] as BillingRegion[]).map((code) => {
              const g = REGION_PAYMENT_GUIDES[code];
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setRegion(code);
                    setCustomTax('');
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    region === code
                      ? 'bg-[#6366F1] text-white'
                      : 'border border-[#818CF8]/22 bg-[#0D0A2E] text-[#CBD5E1] hover:bg-[#1B174D]'
                  }`}
                >
                  {L(g.labelBn, g.labelHi, g.labelEn)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Regional Advice Cards */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-lg bg-[#0B092A] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#6EE7B7]">
              <CreditCard className="h-4 w-4 shrink-0" />
              <span>{L(regionGuide.methodsTitleBn, regionGuide.methodsTitleHi, regionGuide.methodsTitleEn)}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0]">
              {L(regionGuide.bestMethodBn, regionGuide.bestMethodHi, regionGuide.bestMethodEn)}
            </p>
            <ul className="mt-3 space-y-1.5 border-t border-[#818CF8]/15 pt-2.5 text-xs text-[#CBD5E1]">
              {prepList.map((line, i) => (
                <li key={i}>• {line}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-[#0B092A] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FCD34D]">
              <Receipt className="h-4 w-4 shrink-0" />
              <span>{L('ট্যাক্স, GST / VAT ও ইনভয়েস নিয়ম', 'टैक्स, GST / VAT व इनवॉइस नियम', 'Tax (GST / VAT) & Invoice Rules')}</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0]">
              {L(regionGuide.taxNoteBn, regionGuide.taxNoteHi, regionGuide.taxNoteEn)}
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#A5B4FC]">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>All tools (☰) → Billing & payments → Payment settings → Business info</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Live Monthly Funding, Tax & Safe Account Spending Limit Calculator */}
      <section data-voice-zone="suite-billing-calculator" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#818CF8]/18 pb-4">
          <div className="flex items-center gap-2">
            <Calculator className="h-4.5 w-4.5 text-[#A5B4FC]" />
            <div>
              <h3 className="text-base font-bold text-[#F8FAFC]">
                {L(
                  'বাজেট, ট্যাক্স ও Account Spending Limit ক্যালকুলেটর',
                  'बजट, टैक्स और Account Spending Limit कैलकुलेटर',
                  'Funding, Tax & Safe Account Spending Limit Calculator'
                )}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {L(
                  'কত টাকা ফান্ড অ্যাড করবেন এবং Meta-তে কত টাকা Account Spending Limit বসাবেন তা এক ক্লিকে হিসাব করুন।',
                  'कितना फंड जोड़ें और Account Spending Limit क्या रखें—तुरंत हिसाब निकालें।',
                  'Calculate exact wallet funding (including tax) and copy a safe Account Spending Limit for Meta.'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="flex flex-col text-xs text-[#94A3B8]">
            <span>
              {L(`দৈনিক বাজেট (${sym}/day)`, `दैनिक बजट (${sym}/day)`, `Daily Ad Budget (${sym}/day)`)}
            </span>
            <input
              type="number"
              min="0"
              value={calcDailyBudget}
              onChange={(e) => setCalcDailyBudget(Number(e.target.value) || 0)}
              className="font-mono mt-1 rounded-md border border-[#818CF8]/28 bg-[#0B092A] px-3 py-2 text-sm font-semibold text-[#F8FAFC]"
            />
          </label>

          <label className="flex flex-col text-xs text-[#94A3B8]">
            <span>{L('কত দিন অ্যাড চালাবেন (Days)', 'कितने दिन ऐड चलाएंगे (Days)', 'Planned Run Duration (Days)')}</span>
            <input
              type="number"
              min="1"
              max="365"
              value={calcDays}
              onChange={(e) => setCalcDays(Math.max(1, Number(e.target.value) || 1))}
              className="font-mono mt-1 rounded-md border border-[#818CF8]/28 bg-[#0B092A] px-3 py-2 text-sm font-semibold text-[#F8FAFC]"
            />
          </label>

          <label className="flex flex-col text-xs text-[#94A3B8]">
            <span>
              {L(
                `ট্যাক্স % (ডিফল্ট: ${estimate.taxPercent}%)`,
                `टैक्स % (डिफ़ॉल्ट: ${estimate.taxPercent}%)`,
                `Tax % Override (Default: ${estimate.taxPercent}%)`
              )}
            </span>
            <input
              type="number"
              min="0"
              max="40"
              value={customTax}
              onChange={(e) => setCustomTax(e.target.value)}
              placeholder={`${estimate.taxPercent}`}
              className="font-mono mt-1 rounded-md border border-[#818CF8]/28 bg-[#0B092A] px-3 py-2 text-sm font-semibold text-[#F8FAFC] placeholder:text-[#64748B]"
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg bg-[#0D0A2E] p-3.5">
            <div className="text-[11px] text-[#94A3B8]">
              {L('অ্যাড স্পেন্ড সাবটোটাল', 'ऐड स्पेंड सबटोटल', 'Ad Spend Subtotal')}
            </div>
            <div className="font-mono mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">
              {sym}
              {estimate.adSpendSubtotal.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              {sym}
              {estimate.dailyBudget} × {estimate.days}d
            </div>
          </div>

          <div className="rounded-lg bg-[#0D0A2E] p-3.5">
            <div className="text-[11px] text-[#94A3B8]">
              {L(`আনুমানিক ট্যাক্স (${estimate.taxPercent}%)`, `अनुमानित टैक्स (${estimate.taxPercent}%)`, `Estimated Tax (${estimate.taxPercent}%)`)}
            </div>
            <div className="font-mono mt-1 text-lg font-bold tabular-nums text-[#FCD34D]">
              {sym}
              {estimate.estimatedTax.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">GST / VAT buffer</div>
          </div>

          <div className="rounded-lg bg-[#0D0A2E] p-3.5">
            <div className="text-[11px] text-[#94A3B8]">
              {L('মোট ফান্ডিং / কার্ড ব্যালেন্স দরকার', 'कुल फंड / बैलेंस ज़रूरी', 'Total Funding Needed')}
            </div>
            <div className="font-mono mt-1 text-lg font-bold tabular-nums text-[#6EE7B7]">
              {sym}
              {estimate.totalFundingNeeded.toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              3-day min buffer: {sym}
              {estimate.recommendedBufferAmount.toLocaleString()}
            </div>
          </div>

          <div className="rounded-lg border border-[#6366F1]/40 bg-[#17134A] p-3.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-[#C7D2FE]">
                {L('সেফ Account Spending Limit', 'सेफ़ Account Spending Limit', 'Safe Account Spending Limit')}
              </span>
              <CopyActionButton
                fieldId="billing_spend_limit"
                value={String(Math.round(estimate.recommendedSpendingLimit))}
                isCopiedBefore={copiedIds.includes('billing_spend_limit')}
                onCopied={(id) => setCopiedIds((p) => (p.includes(id) ? p : [...p, id]))}
                guideLanguage={guideLanguage}
                compact
              />
            </div>
            <div className="font-mono mt-1 text-lg font-bold tabular-nums text-white">
              {sym}
              {Math.round(estimate.recommendedSpendingLimit).toLocaleString()}
            </div>
            <div className="mt-0.5 text-[11px] text-[#A5B4FC]">
              {L('Meta-তে পেস্ট করুন (১০% সেফটি)', 'Meta में पेस्ट करें (10% बफ़र)', 'Paste in Meta (+10% safety margin)')}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: 5-Step Click-by-Click Billing Checklist */}
      <section data-voice-zone="suite-billing-steps" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#818CF8]/18 pb-4">
          <h3 className="text-base font-bold text-[#F8FAFC]">
            {L(
              'Billing & Payments সেটআপের ৫টি ধাপ (টিক দিয়ে এগোন)',
              'Billing & Payments सेटअप के 5 चरण',
              '5-Step Billing & Payments Setup Checklist'
            )}
          </h3>
          <span className="font-mono text-xs tabular-nums text-[#6EE7B7]">
            {completedIds.filter((id) => id.startsWith('bill_')).length}/{BILLING_SETUP_STEPS.length}{' '}
            {L('সম্পন্ন', 'पूरे हुए', 'completed')}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {BILLING_SETUP_STEPS.map((step) => {
            const done = completedIds.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onToggleComplete(step.id)}
                className={`flex w-full items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                  done
                    ? 'border-[#34D399]/40 bg-[#0F1E2B]'
                    : 'border-[#818CF8]/18 bg-[#0D0A2E]/85 hover:border-[#818CF8]/40'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    done
                      ? 'border-[#10B981] bg-[#10B981] text-[#042F2E]'
                      : 'border-[#64748B] bg-transparent'
                  }`}
                >
                  {done && <Check className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#F8FAFC]">
                    {L(step.titleBn, step.titleHi, step.titleEn)}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                    {L(step.detailBn, step.detailHi, step.detailEn)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Payment Error Troubleshooting Accordion */}
      <section data-voice-zone="suite-billing-errors" className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#818CF8]/18 pb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4.5 w-4.5 text-[#FCD34D]" />
            <h3 className="text-base font-bold text-[#F8FAFC]">
              {L(
                'পেমেন্ট সমস্যা ও সমাধান (Troubleshooting)',
                'पेमेंट समस्याओं का समाधान (Troubleshooting)',
                'Common Meta Payment Errors & Exact Fixes'
              )}
            </h3>
          </div>

          <button
            type="button"
            onClick={() =>
              onAskCoach(
                L(
                  `আমার দেশ (${region}) থেকে Meta Ads Billing & Payments সেটআপ করতে গিয়ে কোন পেমেন্ট মেথড ও GST/VAT সেটিংস সবচেয়ে ভালো হবে?`,
                  `मेरे देश (${region}) के लिए Meta Ads Billing & Payments में कौन सा पेमेंट मेथड और टैक्स सेटिंग सबसे अच्छी रहेगी?`,
                  `For my region (${region}), what is the safest Meta Billing & Payments setup and how do I avoid payment failures?`
                )
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/35 bg-[#1B174D] px-3 py-1.5 text-xs font-semibold text-[#E0E7FF] hover:bg-[#262068] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{L('বিলিং নিয়ে কোচকে জিজ্ঞাসা করুন', 'बिलिंग पर कोच से पूछें', 'Ask Coach About Billing')}</span>
          </button>
        </div>

        <div className="mt-4 divide-y divide-[#818CF8]/18">
          {TROUBLESHOOT_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id;
            return (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-3 text-left text-xs font-semibold text-[#F8FAFC] hover:text-[#A5B4FC]"
                >
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" />
                    <span>{L(item.qBn, item.qHi, item.qEn)}</span>
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                  )}
                </button>
                {isOpen && (
                  <p className="mt-2 pl-5.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {L(item.aBn, item.aHi, item.aEn)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
