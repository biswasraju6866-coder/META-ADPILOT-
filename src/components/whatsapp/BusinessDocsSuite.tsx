import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Edit3,
  FileSignature,
  FileText,
  Loader2,
  Package,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../../types/campaign';
import {
  WA_STORAGE_KEYS,
  buildWaMeUrl,
  computeDocTotals,
  formatAgreementForWhatsApp,
  formatCatalogForWhatsApp,
  formatInvoiceForWhatsApp,
  formatMoney,
  formatQuotationForWhatsApp,
  safeLoadJson,
  safeSaveJson,
  type AgreementClause,
  type CatalogItem,
  type CompanyInfo,
  type CustomerAgreementDoc,
  type CustomerInfo,
  type DocLineItem,
  type InvoiceDoc,
  type QuotationDoc,
} from '../../types/whatsappSuite';

interface BusinessDocsSuiteProps {
  mode: 'agreement' | 'catalog' | 'quotation' | 'invoice';
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
  onSwitchMode: (mode: 'agreement' | 'catalog' | 'quotation' | 'invoice') => void;
}

function currencySym(code?: string): string {
  if (code === 'BDT') return '৳';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'GBP') return '£';
  return '₹';
}

function todayIso(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

function downloadTxt(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function emptyCustomer(): CustomerInfo {
  return { name: '', company: '', phone: '', email: '', address: '', gstin: '' };
}

function emptyLineItem(): DocLineItem {
  return {
    id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    description: '',
    qty: 1,
    unit: 'Unit',
    unitPrice: 0,
    gstPercent: 18,
  };
}

function printHtmlDocument(title: string, bodyHtml: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
  <style>
    body{font-family:'Segoe UI',Arial,sans-serif;color:#111B21;margin:0;padding:28px;font-size:12.5px;line-height:1.5;}
    .hdr{background:#075E54;color:#fff;padding:18px 22px;border-radius:10px;display:flex;justify-content:space-between;align-items:flex-start;}
    .hdr h1{margin:0;font-size:22px;letter-spacing:0.3px;}
    .tag{background:#25D366;color:#0B141A;padding:3px 10px;border-radius:999px;font-weight:700;font-size:11px;display:inline-block;}
    .grid{display:flex;gap:18px;margin-top:16px;}
    .box{flex:1;border:1px solid #d1e7dd;background:#f4fbf7;border-radius:8px;padding:12px;}
    .box h3{margin:0 0 6px;font-size:11px;text-transform:uppercase;color:#075E54;letter-spacing:0.5px;}
    table{width:100%;border-collapse:collapse;margin-top:16px;}
    th{background:#075E54;color:#fff;text-align:left;padding:8px 10px;font-size:11.5px;}
    td{border-bottom:1px solid #e2e8f0;padding:8px 10px;vertical-align:top;}
    .right{text-align:right;}
    .totals{margin-left:auto;width:280px;margin-top:14px;border:1px solid #d1e7dd;border-radius:8px;padding:10px 14px;background:#f4fbf7;}
    .totals div{display:flex;justify-content:space-between;padding:3px 0;}
    .grand{border-top:2px solid #075E54;margin-top:6px;padding-top:6px;font-weight:800;font-size:14px;color:#075E54;}
    .clause{margin-bottom:12px;page-break-inside:avoid;}
    .clause h4{margin:0 0 3px;color:#075E54;font-size:13px;}
    .sig{display:flex;justify-content:space-between;margin-top:42px;gap:40px;}
    .sig div{flex:1;border-top:1px solid #075E54;padding-top:6px;font-size:11.5px;}
    @media print{body{padding:14px;}}
  </style></head><body>${bodyHtml}</body></html>`);
  doc.close();
  iframe.contentWindow?.focus();
  window.setTimeout(() => {
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
    }, 1000);
  }, 250);
}

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function BusinessDocsSuite({
  mode,
  business,
  guideLanguage,
  onSwitchMode,
}: BusinessDocsSuiteProps) {
  const sym = currencySym(business.currency);

  const [company, setCompany] = useState<CompanyInfo>(() =>
    safeLoadJson<CompanyInfo>(WA_STORAGE_KEYS.company, {
      name: business.companyName || business.facebookPageName || '',
      phone: business.websiteOrPhone && !/^https?:\/\//i.test(business.websiteOrPhone) ? business.websiteOrPhone : '',
      email: '',
      address: business.targetLocation || '',
      gstin: '',
      website: business.websiteOrPhone && /^https?:\/\//i.test(business.websiteOrPhone) ? business.websiteOrPhone : '',
      upiId: '',
      bankDetails: '',
    })
  );

  const [catalog, setCatalog] = useState<CatalogItem[]>(() =>
    safeLoadJson<CatalogItem[]>(WA_STORAGE_KEYS.catalog, [])
  );
  const [agreements, setAgreements] = useState<CustomerAgreementDoc[]>(() =>
    safeLoadJson<CustomerAgreementDoc[]>(WA_STORAGE_KEYS.agreements, [])
  );
  const [quotations, setQuotations] = useState<QuotationDoc[]>(() =>
    safeLoadJson<QuotationDoc[]>(WA_STORAGE_KEYS.quotations, [])
  );
  const [invoices, setInvoices] = useState<InvoiceDoc[]>(() =>
    safeLoadJson<InvoiceDoc[]>(WA_STORAGE_KEYS.invoices, [])
  );

  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyAi, setBusyAi] = useState(false);

  // Save changes permanently
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.company, company), [company]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.catalog, catalog), [catalog]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.agreements, agreements), [agreements]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.quotations, quotations), [quotations]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.invoices, invoices), [invoices]);

  const notify = (msg: string) => {
    setToast(msg);
    setError(null);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 3000);
  };

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((p) => (p === id ? null : p)), 1500);
  };

  // ==================== CATALOG STATE ====================
  const [catalogNichePrompt, setCatalogNichePrompt] = useState(business.productOrService || '');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState<Omit<CatalogItem, 'id'>>({
    name: '',
    type: 'service',
    category: '',
    sku: '',
    price: 0,
    unit: 'Unit',
    gstPercent: 18,
    description: '',
    features: [],
  });
  const [catFeaturesInput, setCatFeaturesInput] = useState('');

  const handleSaveCatalogItem = () => {
    if (!catForm.name.trim()) {
      setError('Enter a product or service name.');
      return;
    }
    const features = catFeaturesInput
      .split(/[\n,]+/)
      .map((f) => f.trim())
      .filter(Boolean);
    if (editingCatId) {
      setCatalog((prev) =>
        prev.map((item) =>
          item.id === editingCatId ? { ...catForm, id: editingCatId, features } : item
        )
      );
      setEditingCatId(null);
      notify('Catalog item updated!');
    } else {
      setCatalog((prev) => [
        { ...catForm, id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, features },
        ...prev,
      ]);
      notify('Product/Service added to catalog!');
    }
    setCatForm({
      name: '',
      type: 'service',
      category: '',
      sku: '',
      price: 0,
      unit: 'Unit',
      gstPercent: 18,
      description: '',
      features: [],
    });
    setCatFeaturesInput('');
  };

  const handleGenerateCatalogAi = async () => {
    setBusyAi(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-generate-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: company.name || business.companyName,
          nicheOrOffer: catalogNichePrompt || business.productOrService,
          currencySymbol: sym,
          itemCount: 5,
          guideLanguage,
        }),
      });
      const data = (await res.json()) as { items?: Array<Omit<CatalogItem, 'id'>>; error?: string };
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || 'Could not generate catalog.');
      }
      const created = data.items.map((item, i) => ({
        ...item,
        id: `cat_${Date.now()}_${i}`,
        features: Array.isArray(item.features) ? item.features : [],
      }));
      setCatalog((prev) => [...created, ...prev]);
      notify(`Added ${created.length} AI-generated items to your catalog!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI catalog generation failed.');
    } finally {
      setBusyAi(false);
    }
  };

  // ==================== AGREEMENT STATE ====================
  const [activeAgreement, setActiveAgreement] = useState<CustomerAgreementDoc>(() => ({
    id: `agr_${Date.now()}`,
    agreementNo: `AGR-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
    title: 'Customer Service & Delivery Agreement',
    createdAt: new Date().toISOString(),
    effectiveDate: todayIso(0),
    durationTerm: '30 Days / Project Completion',
    productOrService: business.productOrService || '',
    totalValue: '',
    paymentSchedule: '50% Advance · 50% on Completion',
    governingLaw: 'Laws of India',
    company,
    customer: emptyCustomer(),
    summary: '',
    clauses: [],
  }));
  const [agreementExtraTerms, setAgreementExtraTerms] = useState('');

  const handleGenerateAgreementAi = async () => {
    setBusyAi(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-generate-agreement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: company.name || business.companyName,
          productOrService: activeAgreement.productOrService || business.productOrService,
          customerName: activeAgreement.customer.name || 'Client',
          totalValue: activeAgreement.totalValue,
          durationTerm: activeAgreement.durationTerm,
          paymentSchedule: activeAgreement.paymentSchedule,
          governingLaw: activeAgreement.governingLaw,
          extraTerms: agreementExtraTerms,
          guideLanguage,
        }),
      });
      const data = (await res.json()) as {
        result?: { title: string; summary: string; clauses: Array<{ heading: string; body: string }> };
        error?: string;
      };
      if (!res.ok || !data.result) throw new Error(data.error || 'Could not generate agreement.');
      const next: CustomerAgreementDoc = {
        ...activeAgreement,
        company,
        title: data.result.title,
        summary: data.result.summary,
        clauses: data.result.clauses.map((c, i) => ({
          id: `cl_${Date.now()}_${i}`,
          heading: c.heading,
          body: c.body,
        })),
      };
      setActiveAgreement(next);
      notify('AI Customer Agreement drafted! Edit any clause before saving or printing.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agreement generation failed.');
    } finally {
      setBusyAi(false);
    }
  };

  const handleSaveAgreement = () => {
    const doc = { ...activeAgreement, company };
    setAgreements((prev) => {
      const idx = prev.findIndex((a) => a.id === doc.id);
      if (idx >= 0) return prev.map((a) => (a.id === doc.id ? doc : a));
      return [doc, ...prev];
    });
    notify(`Saved Agreement ${doc.agreementNo}!`);
  };

  // ==================== QUOTATION STATE (AUTO-SAVES LAST QUOTATION FOR REUSE) ====================
  const makeFreshQuoteNo = () =>
    `QT-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`;

  const [quoteBrief, setQuoteBrief] = useState<{
    brief: string;
    targetBudget: string;
    validityDays: number;
    useCatalog: boolean;
    extraNotes: string;
  }>(() =>
    safeLoadJson(WA_STORAGE_KEYS.lastQuotationBrief, {
      brief: business.productOrService || '',
      targetBudget: '',
      validityDays: 15,
      useCatalog: true,
      extraNotes: '',
    })
  );

  const [activeQuote, setActiveQuote] = useState<QuotationDoc>(() => {
    const savedLast = safeLoadJson<QuotationDoc | null>(WA_STORAGE_KEYS.lastQuotation, null);
    if (savedLast && savedLast.quoteNo && Array.isArray(savedLast.items)) {
      return savedLast;
    }
    return {
      id: `qt_${Date.now()}`,
      quoteNo: makeFreshQuoteNo(),
      createdAt: new Date().toISOString(),
      validUntil: todayIso(15),
      company,
      customer: emptyCustomer(),
      items: [emptyLineItem()],
      discountAmount: 0,
      gstMode: 'cgst_sgst',
      notes: 'Thank you for your inquiry! Reply APPROVE on WhatsApp to confirm this quotation.',
      terms: '1. Prices valid until the validity date above.\n2. 50% advance to start work/dispatch.\n3. GST applicable as shown.',
    };
  });

  // Always auto-save the latest quotation & AI brief so it survives refreshes & app updates!
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.lastQuotation, activeQuote), [activeQuote]);
  useEffect(() => safeSaveJson(WA_STORAGE_KEYS.lastQuotationBrief, quoteBrief), [quoteBrief]);

  const quoteTotals = useMemo(
    () => computeDocTotals(activeQuote.items, activeQuote.discountAmount, activeQuote.gstMode),
    [activeQuote.items, activeQuote.discountAmount, activeQuote.gstMode]
  );

  const upsertSavedQuote = (doc: QuotationDoc) => {
    setQuotations((prev) => {
      const idx = prev.findIndex((q) => q.id === doc.id);
      if (idx >= 0) return prev.map((q) => (q.id === doc.id ? doc : q));
      return [doc, ...prev];
    });
    safeSaveJson(WA_STORAGE_KEYS.lastQuotation, doc);
  };

  const handleSaveQuote = () => {
    const doc = { ...activeQuote, company };
    upsertSavedQuote(doc);
    notify(`Quotation ${doc.quoteNo} saved (also saved as Last Quotation)!`);
  };

  const handleReuseQuoteAsNew = (source: QuotationDoc, keepItems = true) => {
    const cloned: QuotationDoc = {
      ...source,
      id: `qt_${Date.now()}`,
      quoteNo: makeFreshQuoteNo(),
      createdAt: new Date().toISOString(),
      validUntil: todayIso(quoteBrief.validityDays || 15),
      company,
      customer: { ...source.customer },
      items: keepItems
        ? source.items.map((item) => ({
            ...item,
            id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          }))
        : [emptyLineItem()],
    };
    setActiveQuote(cloned);
    notify(
      keepItems
        ? `Reused ${source.quoteNo} as new Quotation ${cloned.quoteNo}!`
        : `Copied customer & settings into new Quotation ${cloned.quoteNo}!`
    );
  };

  const handleGenerateQuotationAi = async () => {
    if (!quoteBrief.brief.trim()) {
      setError('Enter the quotation details / requirements first so AI can build your quotation.');
      return;
    }
    setBusyAi(true);
    setError(null);
    try {
      const res = await fetch('/api/whatsapp-suite/ai-generate-quotation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: company.name || business.companyName,
          customerName: activeQuote.customer.name || 'Valued Customer',
          customerCompany: activeQuote.customer.company || '',
          brief: quoteBrief.brief,
          targetBudget: quoteBrief.targetBudget,
          validityDays: quoteBrief.validityDays,
          gstMode: activeQuote.gstMode,
          currencySymbol: sym,
          catalogItems: quoteBrief.useCatalog ? catalog : [],
          extraNotes: quoteBrief.extraNotes,
          guideLanguage,
        }),
      });
      const data = (await res.json()) as {
        result?: {
          items: Array<{
            name: string;
            description: string;
            qty: number;
            unit: string;
            unitPrice: number;
            gstPercent: number;
          }>;
          discountAmount?: number;
          validDays?: number;
          notes?: string;
          terms?: string;
        };
        error?: string;
      };
      if (!res.ok || !data.result || !Array.isArray(data.result.items) || data.result.items.length === 0) {
        throw new Error(data.error || 'AI could not generate the quotation right now.');
      }

      const generatedItems: DocLineItem[] = data.result.items.map((it, idx) => ({
        id: `li_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
        name: String(it.name || `Item ${idx + 1}`).trim(),
        description: String(it.description || '').trim(),
        qty: Math.max(1, Number(it.qty) || 1),
        unit: String(it.unit || 'Unit').trim(),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        gstPercent: activeQuote.gstMode === 'none' ? 0 : Math.max(0, Number(it.gstPercent) || 0),
      }));

      const nextDoc: QuotationDoc = {
        ...activeQuote,
        id: `qt_${Date.now()}`,
        quoteNo: makeFreshQuoteNo(),
        createdAt: new Date().toISOString(),
        validUntil: todayIso(Number(data.result.validDays) || quoteBrief.validityDays || 15),
        company,
        items: generatedItems,
        discountAmount: Math.max(0, Number(data.result.discountAmount) || 0),
        notes: data.result.notes || activeQuote.notes,
        terms: data.result.terms || activeQuote.terms,
      };
      setActiveQuote(nextDoc);
      upsertSavedQuote(nextDoc);
      notify(`AI built & auto-saved Quotation ${nextDoc.quoteNo}! Edit any line item anytime.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI quotation generation failed.');
    } finally {
      setBusyAi(false);
    }
  };

  // ==================== INVOICE STATE ====================
  const [activeInvoice, setActiveInvoice] = useState<InvoiceDoc>(() => ({
    id: `inv_${Date.now()}`,
    invoiceNo: `INV-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
    createdAt: new Date().toISOString(),
    dueDate: todayIso(7),
    status: 'unpaid',
    amountPaid: 0,
    company,
    customer: emptyCustomer(),
    items: [emptyLineItem()],
    discountAmount: 0,
    gstMode: 'cgst_sgst',
    notes: 'Thank you for doing business with us!',
    terms: 'Please complete payment by the due date via UPI or bank transfer.',
  }));

  const invoiceTotals = useMemo(
    () => computeDocTotals(activeInvoice.items, activeInvoice.discountAmount, activeInvoice.gstMode),
    [activeInvoice.items, activeInvoice.discountAmount, activeInvoice.gstMode]
  );

  const handleConvertQuoteToInvoice = (q: QuotationDoc) => {
    const inv: InvoiceDoc = {
      id: `inv_${Date.now()}`,
      invoiceNo: `INV-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
      createdAt: new Date().toISOString(),
      dueDate: todayIso(7),
      status: 'unpaid',
      amountPaid: 0,
      linkedQuoteNo: q.quoteNo,
      company,
      customer: { ...q.customer },
      items: q.items.map((item) => ({ ...item, id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 5)}` })),
      discountAmount: q.discountAmount,
      gstMode: q.gstMode,
      notes: q.notes,
      terms: 'Please pay before the due date via UPI or bank transfer.',
    };
    setActiveInvoice(inv);
    onSwitchMode('invoice');
    notify(`Converted ${q.quoteNo} → ${inv.invoiceNo}!`);
  };

  const handleSaveInvoice = () => {
    const doc = { ...activeInvoice, company };
    setInvoices((prev) => {
      const idx = prev.findIndex((x) => x.id === doc.id);
      if (idx >= 0) return prev.map((x) => (x.id === doc.id ? doc : x));
      return [doc, ...prev];
    });
    notify(`Invoice ${doc.invoiceNo} saved!`);
  };

  const addCatalogItemToDoc = (cat: CatalogItem, target: 'quote' | 'invoice') => {
    const newLine: DocLineItem = {
      id: `li_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      catalogItemId: cat.id,
      name: cat.name,
      description: cat.description,
      qty: 1,
      unit: cat.unit || 'Unit',
      unitPrice: cat.price,
      gstPercent: cat.gstPercent,
    };
    if (target === 'quote') {
      setActiveQuote((prev) => ({
        ...prev,
        items: prev.items.length === 1 && !prev.items[0].name ? [newLine] : [...prev.items, newLine],
      }));
    } else {
      setActiveInvoice((prev) => ({
        ...prev,
        items: prev.items.length === 1 && !prev.items[0].name ? [newLine] : [...prev.items, newLine],
      }));
    }
    notify(`Added "${cat.name}"!`);
  };

  const renderLineItemsEditor = (
    items: DocLineItem[],
    onChange: (next: DocLineItem[]) => void,
    target: 'quote' | 'invoice'
  ) => (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#DCF8C6]">Products / Services</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {catalog.length > 0 && (
            <select
              defaultValue=""
              onChange={(e) => {
                const picked = catalog.find((c) => c.id === e.target.value);
                if (picked) addCatalogItemToDoc(picked, target);
                e.target.value = '';
              }}
              className="rounded-lg border border-[#00A884]/45 bg-[#0B141A] px-2.5 py-1 text-[11px] text-[#DCF8C6] focus:outline-none"
            >
              <option value="">+ Pick from Catalog ({catalog.length})</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — {sym}
                  {c.price}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => onChange([...items, emptyLineItem()])}
            className="inline-flex items-center gap-1 rounded-lg bg-[#00A884] px-2.5 py-1 text-[11px] font-bold text-[#0B141A] hover:bg-[#25D366]"
          >
            <Plus className="h-3 w-3" />
            Add Row
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={item.id} className="rounded-lg border border-[#2A3942] bg-[#0B141A] p-2.5">
            <div className="grid grid-cols-12 gap-2">
              <input
                placeholder={`Product / Service #${idx + 1}`}
                value={item.name}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, name: e.target.value } : x)))
                }
                className="col-span-12 rounded border border-[#2A3942] bg-[#111B21] px-2.5 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-5"
              />
              <input
                type="number"
                min={0}
                placeholder="Qty"
                value={item.qty}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, qty: Number(e.target.value) } : x)))
                }
                className="col-span-4 rounded border border-[#2A3942] bg-[#111B21] px-2 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-2"
              />
              <input
                placeholder="Unit"
                value={item.unit}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, unit: e.target.value } : x)))
                }
                className="col-span-4 rounded border border-[#2A3942] bg-[#111B21] px-2 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-1"
              />
              <input
                type="number"
                min={0}
                placeholder={`Price (${sym})`}
                value={item.unitPrice}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, unitPrice: Number(e.target.value) } : x)))
                }
                className="col-span-4 rounded border border-[#2A3942] bg-[#111B21] px-2 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-2"
              />
              <select
                value={item.gstPercent}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, gstPercent: Number(e.target.value) } : x)))
                }
                className="col-span-8 rounded border border-[#2A3942] bg-[#111B21] px-1.5 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-1"
              >
                <option value={0}>0%</option>
                <option value={5}>5%</option>
                <option value={12}>12%</option>
                <option value={18}>18%</option>
                <option value={28}>28%</option>
              </select>
              <button
                type="button"
                title="Remove row"
                onClick={() => onChange(items.filter((x) => x.id !== item.id))}
                className="col-span-4 flex items-center justify-center rounded border border-[#2A3942] bg-[#202C33] text-[#8696A0] hover:text-white sm:col-span-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <input
                placeholder="Short description / deliverable notes (optional)"
                value={item.description}
                onChange={(e) =>
                  onChange(items.map((x) => (x.id === item.id ? { ...x, description: e.target.value } : x)))
                }
                className="col-span-12 rounded border border-[#2A3942] bg-[#111B21] px-2.5 py-1 text-[11px] text-[#E9EDEF] focus:border-[#00A884] focus:outline-none"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const printQuoteOrInvoice = (
    kind: 'QUOTATION' | 'INVOICE',
    docNo: string,
    dateLabel: string,
    dateVal: string,
    cust: CustomerInfo,
    items: DocLineItem[],
    discount: number,
    gstMode: 'cgst_sgst' | 'igst' | 'none',
    notes: string,
    terms: string,
    extraMetaHtml = ''
  ) => {
    const totals = computeDocTotals(items, discount, gstMode);
    const rowsHtml = items
      .map(
        (it, i) => `<tr>
          <td>${i + 1}</td>
          <td><strong>${escapeHtml(it.name || 'Item')}</strong>${it.description ? `<br><span style="color:#4b5563;font-size:11px;">${escapeHtml(it.description)}</span>` : ''}</td>
          <td class="right">${it.qty} ${escapeHtml(it.unit)}</td>
          <td class="right">${escapeHtml(formatMoney(it.unitPrice, sym))}</td>
          <td class="right">${gstMode === 'none' ? '—' : `${it.gstPercent}%`}</td>
          <td class="right"><strong>${escapeHtml(formatMoney(it.qty * it.unitPrice, sym))}</strong></td>
        </tr>`
      )
      .join('');
    printHtmlDocument(
      `${kind} ${docNo}`,
      `<div class="hdr">
        <div>
          <span class="tag">${kind}</span>
          <h1>${escapeHtml(company.name || 'Our Company')}</h1>
          <div>${escapeHtml(company.address)}</div>
          <div>${escapeHtml(company.phone)} ${company.email ? `· ${escapeHtml(company.email)}` : ''}</div>
          ${company.gstin ? `<div>GSTIN: ${escapeHtml(company.gstin)}</div>` : ''}
        </div>
        <div style="text-align:right">
          <div style="font-size:16px;font-weight:800">${escapeHtml(docNo)}</div>
          <div>Date: ${todayIso()}</div>
          <div>${escapeHtml(dateLabel)}: ${escapeHtml(dateVal)}</div>
          ${extraMetaHtml}
        </div>
      </div>
      <div class="grid">
        <div class="box"><h3>${kind === 'INVOICE' ? 'Bill To' : 'Prepared For'}</h3>
          <strong>${escapeHtml(cust.name || 'Valued Customer')}</strong>${cust.company ? ` — ${escapeHtml(cust.company)}` : ''}<br>
          ${escapeHtml(cust.address)}<br>
          ${escapeHtml(cust.phone)} ${cust.email ? `· ${escapeHtml(cust.email)}` : ''}
          ${cust.gstin ? `<br>GSTIN: ${escapeHtml(cust.gstin)}` : ''}
        </div>
        ${company.upiId || company.bankDetails ? `<div class="box"><h3>Payment Details</h3>${company.upiId ? `<div><strong>UPI ID:</strong> ${escapeHtml(company.upiId)}</div>` : ''}${company.bankDetails ? `<div style="white-space:pre-line">${escapeHtml(company.bankDetails)}</div>` : ''}</div>` : ''}
      </div>
      <table><thead><tr><th>#</th><th>Product / Service</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">GST</th><th class="right">Amount</th></tr></thead><tbody>${rowsHtml}</tbody></table>
      <div class="totals">
        <div><span>Subtotal</span><span>${escapeHtml(formatMoney(totals.subTotal, sym))}</span></div>
        ${totals.discount > 0 ? `<div><span>Discount</span><span>-${escapeHtml(formatMoney(totals.discount, sym))}</span></div>` : ''}
        ${gstMode === 'cgst_sgst' ? `<div><span>CGST</span><span>${escapeHtml(formatMoney(totals.cgst, sym))}</span></div><div><span>SGST</span><span>${escapeHtml(formatMoney(totals.sgst, sym))}</span></div>` : ''}
        ${gstMode === 'igst' ? `<div><span>IGST</span><span>${escapeHtml(formatMoney(totals.igst, sym))}</span></div>` : ''}
        <div class="grand"><span>Grand Total</span><span>${escapeHtml(formatMoney(totals.grandTotal, sym))}</span></div>
      </div>
      ${notes ? `<p style="margin-top:16px"><strong>Note:</strong> ${escapeHtml(notes)}</p>` : ''}
      ${terms ? `<p style="white-space:pre-line;font-size:11px;color:#4b5563"><strong>Terms & Conditions:</strong>\n${escapeHtml(terms)}</p>` : ''}
      <div class="sig"><div>Customer Signature</div><div style="text-align:right">Authorized Signatory (${escapeHtml(company.name || 'Company')})</div></div>`
    );
  };

  return (
    <div className="space-y-4">
      {/* Shared Company Header Profile Bar (used across Agreement, Catalog, Quotation, Invoice) */}
      <details className="rounded-xl border border-[#00A884]/35 bg-[#111B21] p-3">
        <summary className="cursor-pointer select-none text-xs font-bold text-[#DCF8C6]">
          Company Header, GST &amp; Payment Details ({company.name || 'Set your company info'}) — Click to edit
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input placeholder="Company Name" value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="WhatsApp / Phone" value={company.phone} onChange={(e) => setCompany({ ...company, phone: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="Email" value={company.email} onChange={(e) => setCompany({ ...company, email: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="Address" value={company.address} onChange={(e) => setCompany({ ...company, address: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="GSTIN (optional)" value={company.gstin} onChange={(e) => setCompany({ ...company, gstin: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="UPI ID (for Invoices)" value={company.upiId} onChange={(e) => setCompany({ ...company, upiId: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none" />
          <input placeholder="Bank Details (A/C, IFSC, Branch)" value={company.bankDetails} onChange={(e) => setCompany({ ...company, bankDetails: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white focus:border-[#00A884] focus:outline-none sm:col-span-3" />
        </div>
      </details>

      {toast && (
        <div className="rounded-xl border border-[#25D366]/50 bg-[#075E54] px-3.5 py-2 text-xs font-semibold text-[#DCF8C6]">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#25D366]/40 bg-[#182229] px-3.5 py-2 text-xs text-[#E9EDEF]">
          {error}
        </div>
      )}

      {/* ==================== 1. CATALOG GENERATOR ==================== */}
      {mode === 'catalog' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-5">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <Package className="h-4 w-4 text-[#25D366]" />
              {editingCatId ? 'Edit Product / Service' : 'Add Product / Service'}
            </h4>
            <div className="flex gap-2 rounded-lg border border-[#00A884]/30 bg-[#0B141A] p-2">
              <input
                value={catalogNichePrompt}
                onChange={(e) => setCatalogNichePrompt(e.target.value)}
                placeholder="Describe your niche to auto-generate catalog..."
                className="min-w-0 flex-1 bg-transparent text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={busyAi}
                onClick={handleGenerateCatalogAi}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#00A884] px-2.5 py-1.5 text-[11px] font-bold text-[#0B141A] hover:bg-[#25D366] disabled:opacity-60"
              >
                {busyAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                AI Generate
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Product / Service Name *" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <select value={catForm.type} onChange={(e) => setCatForm({ ...catForm, type: e.target.value as 'product' | 'service' })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none">
                <option value="product">Product</option>
                <option value="service">Service</option>
              </select>
              <input placeholder="Category" value={catForm.category} onChange={(e) => setCatForm({ ...catForm, category: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="SKU / Code" value={catForm.sku} onChange={(e) => setCatForm({ ...catForm, sku: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Unit (pcs, pkg, mo)" value={catForm.unit} onChange={(e) => setCatForm({ ...catForm, unit: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input type="number" min={0} placeholder={`Price (${sym})`} value={catForm.price} onChange={(e) => setCatForm({ ...catForm, price: Number(e.target.value) })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <select value={catForm.gstPercent} onChange={(e) => setCatForm({ ...catForm, gstPercent: Number(e.target.value) })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none">
                <option value={0}>GST 0%</option>
                <option value={5}>GST 5%</option>
                <option value={12}>GST 12%</option>
                <option value={18}>GST 18%</option>
                <option value={28}>GST 28%</option>
              </select>
              <textarea rows={2} placeholder="Description" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <textarea rows={2} placeholder="Key features (comma or newline separated)" value={catFeaturesInput} onChange={(e) => setCatFeaturesInput(e.target.value)} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={handleSaveCatalogItem} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00A884] py-2 text-xs font-bold text-[#0B141A] hover:bg-[#25D366]">
                <Save className="h-3.5 w-3.5" />
                {editingCatId ? 'Update Item' : 'Add to Catalog'}
              </button>
              {editingCatId && (
                <button type="button" onClick={() => { setEditingCatId(null); setCatFeaturesInput(''); }} className="rounded-xl border border-[#2A3942] bg-[#202C33] px-3 text-xs text-white">
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-white">Saved Catalog ({catalog.length})</h4>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText('cat_wa', formatCatalogForWhatsApp(company.name, catalog, sym))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#00A884]/40 bg-[#202C33] px-2.5 py-1.5 text-[11px] font-semibold text-[#DCF8C6]"
                >
                  {copiedId === 'cat_wa' ? <Check className="h-3 w-3 text-[#25D366]" /> : <Copy className="h-3 w-3" />}
                  Copy Catalog
                </button>
                <a
                  href={buildWaMeUrl('', formatCatalogForWhatsApp(company.name, catalog, sym))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-[#0B141A]"
                >
                  <Send className="h-3 w-3" />
                  Share on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument(
                      `${company.name || 'Business'} Catalog`,
                      `<div class="hdr"><div><span class="tag">CATALOG</span><h1>${escapeHtml(company.name || 'Our Business')}</h1><div>${escapeHtml(company.phone)} ${escapeHtml(company.address)}</div></div></div>
                      <table><thead><tr><th>#</th><th>Item</th><th>Type</th><th class="right">Price</th><th class="right">GST</th></tr></thead><tbody>
                      ${catalog.map((c, i) => `<tr><td>${i + 1}</td><td><strong>${escapeHtml(c.name)}</strong><br>${escapeHtml(c.description)}${c.features.length ? `<br><small>• ${c.features.map(escapeHtml).join(' · ')}</small>` : ''}</td><td>${escapeHtml(c.type)}</td><td class="right">${escapeHtml(formatMoney(c.price, sym))}/${escapeHtml(c.unit)}</td><td class="right">${c.gstPercent}%</td></tr>`).join('')}
                      </tbody></table>`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  <Printer className="h-3 w-3" />
                  Print / PDF
                </button>
              </div>
            </div>

            {catalog.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#2A3942] bg-[#0B141A] p-8 text-center text-xs text-[#8696A0]">
                No catalog items yet. Add products/services manually or click <strong>AI Generate</strong> on the left!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {catalog.map((item) => (
                  <div key={item.id} className="flex flex-col justify-between rounded-xl border border-[#2A3942] bg-[#0B141A] p-3">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded bg-[#075E54] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#DCF8C6]">
                            {item.type}
                          </span>
                          <div className="mt-1 text-xs font-bold text-white">{item.name}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-extrabold text-[#25D366]">{formatMoney(item.price, sym)}</div>
                          <div className="text-[10px] text-[#8696A0]">/{item.unit} · GST {item.gstPercent}%</div>
                        </div>
                      </div>
                      {item.description && <p className="mt-1.5 text-[11px] text-[#8696A0]">{item.description}</p>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#202C33] pt-2">
                      <button type="button" onClick={() => addCatalogItemToDoc(item, 'quote')} className="rounded bg-[#075E54] px-2 py-1 text-[10px] font-bold text-[#DCF8C6] hover:bg-[#128C7E]">
                        + Quote
                      </button>
                      <button type="button" onClick={() => addCatalogItemToDoc(item, 'invoice')} className="rounded bg-[#128C7E] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#00A884]">
                        + Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(item.id);
                          setCatForm({
                            name: item.name,
                            type: item.type,
                            category: item.category,
                            sku: item.sku,
                            price: item.price,
                            unit: item.unit,
                            gstPercent: item.gstPercent,
                            description: item.description,
                            features: item.features,
                          });
                          setCatFeaturesInput(item.features.join(', '));
                        }}
                        className="ml-auto rounded p-1 text-[#8696A0] hover:bg-[#202C33] hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCatalog((prev) => prev.filter((x) => x.id !== item.id))}
                        className="rounded p-1 text-[#8696A0] hover:bg-[#202C33] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. CUSTOMER AGREEMENT GENERATOR ==================== */}
      {mode === 'agreement' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-5">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <FileSignature className="h-4 w-4 text-[#25D366]" />
              AI Customer Agreement Generator
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Agreement No." value={activeAgreement.agreementNo} onChange={(e) => setActiveAgreement({ ...activeAgreement, agreementNo: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input type="date" value={activeAgreement.effectiveDate} onChange={(e) => setActiveAgreement({ ...activeAgreement, effectiveDate: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Customer Name" value={activeAgreement.customer.name} onChange={(e) => setActiveAgreement({ ...activeAgreement, customer: { ...activeAgreement.customer, name: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Customer WhatsApp Phone" value={activeAgreement.customer.phone} onChange={(e) => setActiveAgreement({ ...activeAgreement, customer: { ...activeAgreement.customer, phone: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Product / Service Scope *" value={activeAgreement.productOrService} onChange={(e) => setActiveAgreement({ ...activeAgreement, productOrService: e.target.value })} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder={`Total Value (e.g. ${sym}25,000 + GST)`} value={activeAgreement.totalValue} onChange={(e) => setActiveAgreement({ ...activeAgreement, totalValue: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Duration / Term" value={activeAgreement.durationTerm} onChange={(e) => setActiveAgreement({ ...activeAgreement, durationTerm: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Payment Schedule" value={activeAgreement.paymentSchedule} onChange={(e) => setActiveAgreement({ ...activeAgreement, paymentSchedule: e.target.value })} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <input placeholder="Governing Law / City" value={activeAgreement.governingLaw} onChange={(e) => setActiveAgreement({ ...activeAgreement, governingLaw: e.target.value })} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
              <textarea rows={2} placeholder="Special conditions (refunds, warranty, NDA, revisions...)" value={agreementExtraTerms} onChange={(e) => setAgreementExtraTerms(e.target.value)} className="col-span-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none" />
            </div>
            <button type="button" disabled={busyAi} onClick={handleGenerateAgreementAi} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#00A884] py-2.5 text-xs font-bold text-[#0B141A] hover:bg-[#25D366] disabled:opacity-60">
              {busyAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Company Agreement with AI
            </button>

            {agreements.length > 0 && (
              <div className="space-y-1.5 border-t border-[#2A3942] pt-3">
                <div className="text-[11px] font-bold text-[#DCF8C6]">Saved Agreements ({agreements.length})</div>
                {agreements.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-[11px]">
                    <button type="button" onClick={() => setActiveAgreement(a)} className="truncate text-left font-semibold text-white hover:text-[#25D366]">
                      {a.agreementNo} · {a.customer.name || a.productOrService}
                    </button>
                    <button type="button" onClick={() => setAgreements((p) => p.filter((x) => x.id !== a.id))} className="text-[#8696A0] hover:text-white">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input value={activeAgreement.title} onChange={(e) => setActiveAgreement({ ...activeAgreement, title: e.target.value })} className="min-w-0 flex-1 rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-sm font-bold text-white focus:border-[#00A884] focus:outline-none" />
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={handleSaveAgreement} className="inline-flex items-center gap-1 rounded-lg bg-[#075E54] px-2.5 py-1.5 text-[11px] font-bold text-[#DCF8C6]">
                  <Save className="h-3 w-3" /> Save
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTxt(
                      `${activeAgreement.agreementNo}.txt`,
                      `${activeAgreement.title}\nAgreement No: ${activeAgreement.agreementNo}\n\n${activeAgreement.summary}\n\n` +
                        activeAgreement.clauses.map((c, i) => `${i + 1}. ${c.heading}\n${c.body}`).join('\n\n')
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A3942] bg-[#202C33] px-2.5 py-1.5 text-[11px] font-semibold text-white"
                >
                  <Download className="h-3 w-3" /> .txt
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printHtmlDocument(
                      activeAgreement.agreementNo,
                      `<div class="hdr"><div><span class="tag">AGREEMENT</span><h1>${escapeHtml(activeAgreement.title)}</h1><div>No: ${escapeHtml(activeAgreement.agreementNo)} · Effective: ${escapeHtml(activeAgreement.effectiveDate)}</div></div></div>
                      <div class="grid">
                        <div class="box"><h3>Provider</h3><strong>${escapeHtml(company.name)}</strong><br>${escapeHtml(company.address)}<br>${escapeHtml(company.phone)}</div>
                        <div class="box"><h3>Client</h3><strong>${escapeHtml(activeAgreement.customer.name || 'Client')}</strong><br>${escapeHtml(activeAgreement.customer.address)}<br>${escapeHtml(activeAgreement.customer.phone)}</div>
                      </div>
                      <p><strong>Scope:</strong> ${escapeHtml(activeAgreement.productOrService)} | <strong>Value:</strong> ${escapeHtml(activeAgreement.totalValue)} | <strong>Term:</strong> ${escapeHtml(activeAgreement.durationTerm)}</p>
                      <p>${escapeHtml(activeAgreement.summary)}</p>
                      ${activeAgreement.clauses.map((c, i) => `<div class="clause"><h4>${i + 1}. ${escapeHtml(c.heading)}</h4><div>${escapeHtml(c.body)}</div></div>`).join('')}
                      <div class="sig"><div><strong>For ${escapeHtml(company.name || 'Provider')}</strong><br>Signature &amp; Date</div><div><strong>For ${escapeHtml(activeAgreement.customer.name || 'Client')}</strong><br>Signature &amp; Date</div></div>`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00A884] px-2.5 py-1.5 text-[11px] font-bold text-[#0B141A]"
                >
                  <Printer className="h-3 w-3" /> Print / PDF
                </button>
                <a
                  href={buildWaMeUrl(activeAgreement.customer.phone, formatAgreementForWhatsApp(activeAgreement))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-[#0B141A]"
                >
                  <Send className="h-3 w-3" /> WhatsApp
                </a>
              </div>
            </div>

            <div className="max-h-[470px] space-y-2.5 overflow-y-auto pr-1">
              {activeAgreement.clauses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2A3942] bg-[#0B141A] p-8 text-center text-xs text-[#8696A0]">
                  Click <strong>Generate Company Agreement with AI</strong> to draft all clauses tailored to your company &amp; offer, or add custom clauses below.
                </div>
              ) : (
                activeAgreement.clauses.map((cl, i) => (
                  <div key={cl.id} className="rounded-lg border border-[#2A3942] bg-[#0B141A] p-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#25D366]">{i + 1}.</span>
                      <input
                        value={cl.heading}
                        onChange={(e) =>
                          setActiveAgreement({
                            ...activeAgreement,
                            clauses: activeAgreement.clauses.map((x) => (x.id === cl.id ? { ...x, heading: e.target.value } : x)),
                          })
                        }
                        className="flex-1 bg-transparent text-xs font-bold text-white focus:outline-none"
                      />
                      <button type="button" onClick={() => setActiveAgreement({ ...activeAgreement, clauses: activeAgreement.clauses.filter((x) => x.id !== cl.id) })} className="text-[#8696A0] hover:text-white">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={cl.body}
                      onChange={(e) =>
                        setActiveAgreement({
                          ...activeAgreement,
                          clauses: activeAgreement.clauses.map((x) => (x.id === cl.id ? { ...x, body: e.target.value } : x)),
                        })
                      }
                      className="mt-1.5 w-full rounded border border-[#202C33] bg-[#111B21] px-2.5 py-1.5 text-[11.5px] text-[#E9EDEF] focus:border-[#00A884] focus:outline-none"
                    />
                  </div>
                ))
              )}
              <button
                type="button"
                onClick={() =>
                  setActiveAgreement({
                    ...activeAgreement,
                    clauses: [
                      ...activeAgreement.clauses,
                      { id: `cl_${Date.now()}`, heading: 'Custom Clause', body: '' } as AgreementClause,
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#00A884]/50 bg-[#0B141A] px-3 py-1.5 text-xs font-semibold text-[#25D366] hover:bg-[#075E54]/30"
              >
                <Plus className="h-3.5 w-3.5" /> Add Custom Clause
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. AI QUOTATION MAKER (AUTO-SAVES LAST QUOTATION) ==================== */}
      {mode === 'quotation' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-3">
            <div>
              <h4 className="flex items-center gap-2 text-sm font-bold text-white">
                <FileText className="h-4 w-4 text-[#25D366]" />
                AI Quotation Maker — {activeQuote.quoteNo}
              </h4>
              <p className="mt-0.5 text-[10.5px] text-[#DCF8C6]">
                Auto-saved as your Last Quotation — edit anytime or 1-click Reuse for repeat clients.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => handleReuseQuoteAsNew(activeQuote, true)} className="inline-flex items-center gap-1 rounded-lg border border-[#00A884]/45 bg-[#202C33] px-2.5 py-1.5 text-xs font-bold text-[#DCF8C6] hover:bg-[#075E54]">
                <RotateCcw className="h-3.5 w-3.5" /> Reuse as New
              </button>
              <button type="button" onClick={handleSaveQuote} className="inline-flex items-center gap-1 rounded-lg bg-[#075E54] px-3 py-1.5 text-xs font-bold text-[#DCF8C6]">
                <Save className="h-3.5 w-3.5" /> Save
              </button>
              <button type="button" onClick={() => handleConvertQuoteToInvoice(activeQuote)} className="inline-flex items-center gap-1 rounded-lg bg-[#128C7E] px-3 py-1.5 text-xs font-bold text-white">
                Convert to Invoice <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  printQuoteOrInvoice(
                    'QUOTATION',
                    activeQuote.quoteNo,
                    'Valid Until',
                    activeQuote.validUntil,
                    activeQuote.customer,
                    activeQuote.items,
                    activeQuote.discountAmount,
                    activeQuote.gstMode,
                    activeQuote.notes,
                    activeQuote.terms
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#00A884] px-3 py-1.5 text-xs font-bold text-[#0B141A]"
              >
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
              <a
                href={buildWaMeUrl(activeQuote.customer.phone, formatQuotationForWhatsApp(activeQuote, sym))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-[#0B141A]"
              >
                <Send className="h-3.5 w-3.5" /> Send WhatsApp
              </a>
            </div>
          </div>

          {/* Step 1: Enter Details -> AI Builds Entire Quotation */}
          <div className="space-y-3 rounded-xl border border-[#25D366]/45 bg-[#075E54]/25 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#25D366]">
                <Sparkles className="h-4 w-4" />
                <span>Step 1: Enter Requirements — AI Will Build Your Full Quotation</span>
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[#DCF8C6]">
                <input
                  type="checkbox"
                  checked={quoteBrief.useCatalog}
                  onChange={(e) => setQuoteBrief({ ...quoteBrief, useCatalog: e.target.checked })}
                  className="accent-[#25D366]"
                />
                <span>Use saved Catalog ({catalog.length})</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <textarea
                rows={2}
                value={quoteBrief.brief}
                onChange={(e) => setQuoteBrief({ ...quoteBrief, brief: e.target.value })}
                placeholder="Describe what the customer wants (e.g. '1 website redesign, 3 months Meta Ads management, 10 social reels, logo refresh')..."
                className="rounded-lg border border-[#00A884]/40 bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#25D366] focus:outline-none sm:col-span-6"
              />
              <div className="grid grid-cols-2 gap-2 sm:col-span-3">
                <input
                  placeholder={`Target Budget (${sym})`}
                  value={quoteBrief.targetBudget}
                  onChange={(e) => setQuoteBrief({ ...quoteBrief, targetBudget: e.target.value })}
                  className="rounded-lg border border-[#00A884]/40 bg-[#0B141A] px-2.5 py-2 text-xs text-white focus:border-[#25D366] focus:outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={90}
                  placeholder="Valid Days"
                  value={quoteBrief.validityDays}
                  onChange={(e) => setQuoteBrief({ ...quoteBrief, validityDays: Number(e.target.value) })}
                  className="rounded-lg border border-[#00A884]/40 bg-[#0B141A] px-2.5 py-2 text-xs text-white focus:border-[#25D366] focus:outline-none"
                />
                <input
                  placeholder="Special note / discount / timeline (optional)"
                  value={quoteBrief.extraNotes}
                  onChange={(e) => setQuoteBrief({ ...quoteBrief, extraNotes: e.target.value })}
                  className="col-span-2 rounded-lg border border-[#00A884]/40 bg-[#0B141A] px-2.5 py-1.5 text-[11px] text-white focus:border-[#25D366] focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-3">
                <button
                  type="button"
                  disabled={busyAi}
                  onClick={() => void handleGenerateQuotationAi()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-3 py-2 text-xs font-extrabold text-[#0B141A] hover:bg-[#20bd5a] disabled:opacity-60"
                >
                  {busyAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Generate Quotation with AI
                </button>
                <button
                  type="button"
                  onClick={() => handleReuseQuoteAsNew(activeQuote, false)}
                  className="rounded-lg border border-[#00A884]/40 bg-[#0B141A] px-2 py-1 text-[10.5px] font-semibold text-[#DCF8C6] hover:bg-[#075E54]"
                >
                  Same Info → Blank New Quote
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-8">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input placeholder="Quote No." value={activeQuote.quoteNo} onChange={(e) => setActiveQuote({ ...activeQuote, quoteNo: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input type="date" value={activeQuote.validUntil} onChange={(e) => setActiveQuote({ ...activeQuote, validUntil: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <select value={activeQuote.gstMode} onChange={(e) => setActiveQuote({ ...activeQuote, gstMode: e.target.value as 'cgst_sgst' | 'igst' | 'none' })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2 py-1.5 text-xs text-white">
                  <option value="cgst_sgst">CGST + SGST</option>
                  <option value="igst">IGST</option>
                  <option value="none">No GST</option>
                </select>
                <input type="number" min={0} placeholder={`Discount (${sym})`} value={activeQuote.discountAmount} onChange={(e) => setActiveQuote({ ...activeQuote, discountAmount: Number(e.target.value) })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="Customer Name" value={activeQuote.customer.name} onChange={(e) => setActiveQuote({ ...activeQuote, customer: { ...activeQuote.customer, name: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="Customer Company" value={activeQuote.customer.company} onChange={(e) => setActiveQuote({ ...activeQuote, customer: { ...activeQuote.customer, company: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="WhatsApp Phone" value={activeQuote.customer.phone} onChange={(e) => setActiveQuote({ ...activeQuote, customer: { ...activeQuote.customer, phone: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="Address / GSTIN" value={activeQuote.customer.address} onChange={(e) => setActiveQuote({ ...activeQuote, customer: { ...activeQuote.customer, address: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
              </div>

              {renderLineItemsEditor(activeQuote.items, (items) => setActiveQuote({ ...activeQuote, items }), 'quote')}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <textarea rows={2} placeholder="Customer Note" value={activeQuote.notes} onChange={(e) => setActiveQuote({ ...activeQuote, notes: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white" />
                <textarea rows={2} placeholder="Terms & Conditions" value={activeQuote.terms} onChange={(e) => setActiveQuote({ ...activeQuote, terms: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white" />
              </div>
            </div>

            <div className="space-y-3 lg:col-span-4">
              <div className="rounded-xl border border-[#00A884]/40 bg-[#0B141A] p-4 text-xs">
                <div className="font-bold text-[#25D366]">Quotation Summary</div>
                <div className="mt-2 space-y-1.5 text-[#E9EDEF]">
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(quoteTotals.subTotal, sym)}</span></div>
                  <div className="flex justify-between"><span>Discount</span><span>-{formatMoney(quoteTotals.discount, sym)}</span></div>
                  {activeQuote.gstMode === 'cgst_sgst' && (
                    <>
                      <div className="flex justify-between text-[#8696A0]"><span>CGST</span><span>{formatMoney(quoteTotals.cgst, sym)}</span></div>
                      <div className="flex justify-between text-[#8696A0]"><span>SGST</span><span>{formatMoney(quoteTotals.sgst, sym)}</span></div>
                    </>
                  )}
                  {activeQuote.gstMode === 'igst' && (
                    <div className="flex justify-between text-[#8696A0]"><span>IGST</span><span>{formatMoney(quoteTotals.igst, sym)}</span></div>
                  )}
                  <div className="flex justify-between border-t border-[#2A3942] pt-2 text-base font-extrabold text-[#25D366]">
                    <span>Grand Total</span>
                    <span>{formatMoney(quoteTotals.grandTotal, sym)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#2A3942] bg-[#111B21] p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#DCF8C6]">
                  <span>Saved Quotations ({quotations.length})</span>
                  <span className="text-[10px] font-normal text-[#8696A0]">Click to load / Reuse</span>
                </div>
                {quotations.length === 0 ? (
                  <p className="text-[11px] text-[#8696A0]">Generate a quotation with AI or click Save to keep it here for reuse.</p>
                ) : (
                  <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
                    {quotations.map((q) => (
                      <div key={q.id} className="flex items-center justify-between gap-1.5 rounded-lg bg-[#0B141A] px-2.5 py-2 text-[11px]">
                        <button type="button" onClick={() => setActiveQuote(q)} className="min-w-0 flex-1 truncate text-left font-semibold text-white hover:text-[#25D366]">
                          <div>{q.quoteNo} · {q.customer.name || 'Client'}</div>
                          <div className="text-[10px] font-normal text-[#8696A0]">
                            {q.items.length} item(s) · {formatMoney(computeDocTotals(q.items, q.discountAmount, q.gstMode).grandTotal, sym)}
                          </div>
                        </button>
                        <button
                          type="button"
                          title="Reuse as new quotation"
                          onClick={() => handleReuseQuoteAsNew(q, true)}
                          className="rounded bg-[#075E54] px-1.5 py-1 text-[10px] font-bold text-[#DCF8C6] hover:bg-[#128C7E]"
                        >
                          Reuse
                        </button>
                        <button type="button" title="Delete" onClick={() => setQuotations((p) => p.filter((x) => x.id !== q.id))} className="text-[#8696A0] hover:text-white">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. INVOICE MAKER ==================== */}
      {mode === 'invoice' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-3">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <Receipt className="h-4 w-4 text-[#25D366]" />
              Invoice Maker — {activeInvoice.invoiceNo}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={handleSaveInvoice} className="inline-flex items-center gap-1 rounded-lg bg-[#075E54] px-3 py-1.5 text-xs font-bold text-[#DCF8C6]">
                <Save className="h-3.5 w-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={() =>
                  printQuoteOrInvoice(
                    'INVOICE',
                    activeInvoice.invoiceNo,
                    'Due Date',
                    activeInvoice.dueDate,
                    activeInvoice.customer,
                    activeInvoice.items,
                    activeInvoice.discountAmount,
                    activeInvoice.gstMode,
                    activeInvoice.notes,
                    activeInvoice.terms,
                    `<div style="margin-top:4px"><span class="tag">${activeInvoice.status.toUpperCase()}</span></div>`
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#00A884] px-3 py-1.5 text-xs font-bold text-[#0B141A]"
              >
                <Printer className="h-3.5 w-3.5" /> Print / PDF
              </button>
              <a
                href={buildWaMeUrl(activeInvoice.customer.phone, formatInvoiceForWhatsApp(activeInvoice, sym))}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-[#0B141A]"
              >
                <Send className="h-3.5 w-3.5" /> Send Invoice on WhatsApp
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-8">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input placeholder="Invoice No." value={activeInvoice.invoiceNo} onChange={(e) => setActiveInvoice({ ...activeInvoice, invoiceNo: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input type="date" value={activeInvoice.dueDate} onChange={(e) => setActiveInvoice({ ...activeInvoice, dueDate: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <select value={activeInvoice.status} onChange={(e) => setActiveInvoice({ ...activeInvoice, status: e.target.value as 'unpaid' | 'partial' | 'paid' })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2 py-1.5 text-xs text-white">
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                </select>
                <input type="number" min={0} placeholder={`Amount Paid (${sym})`} value={activeInvoice.amountPaid} onChange={(e) => setActiveInvoice({ ...activeInvoice, amountPaid: Number(e.target.value) })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <select value={activeInvoice.gstMode} onChange={(e) => setActiveInvoice({ ...activeInvoice, gstMode: e.target.value as 'cgst_sgst' | 'igst' | 'none' })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2 py-1.5 text-xs text-white">
                  <option value="cgst_sgst">CGST + SGST</option>
                  <option value="igst">IGST</option>
                  <option value="none">No GST</option>
                </select>
                <input type="number" min={0} placeholder={`Discount (${sym})`} value={activeInvoice.discountAmount} onChange={(e) => setActiveInvoice({ ...activeInvoice, discountAmount: Number(e.target.value) })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="Customer Name" value={activeInvoice.customer.name} onChange={(e) => setActiveInvoice({ ...activeInvoice, customer: { ...activeInvoice.customer, name: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
                <input placeholder="Customer WhatsApp Phone" value={activeInvoice.customer.phone} onChange={(e) => setActiveInvoice({ ...activeInvoice, customer: { ...activeInvoice.customer, phone: e.target.value } })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1.5 text-xs text-white" />
              </div>

              {renderLineItemsEditor(activeInvoice.items, (items) => setActiveInvoice({ ...activeInvoice, items }), 'invoice')}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <textarea rows={2} placeholder="Invoice Notes" value={activeInvoice.notes} onChange={(e) => setActiveInvoice({ ...activeInvoice, notes: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white" />
                <textarea rows={2} placeholder="Payment Terms" value={activeInvoice.terms} onChange={(e) => setActiveInvoice({ ...activeInvoice, terms: e.target.value })} className="rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-1.5 text-xs text-white" />
              </div>
            </div>

            <div className="space-y-3 lg:col-span-4">
              <div className="rounded-xl border border-[#00A884]/40 bg-[#0B141A] p-4 text-xs">
                <div className="font-bold text-[#25D366]">Invoice Totals</div>
                <div className="mt-2 space-y-1.5 text-[#E9EDEF]">
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatMoney(invoiceTotals.subTotal, sym)}</span></div>
                  <div className="flex justify-between"><span>Discount</span><span>-{formatMoney(invoiceTotals.discount, sym)}</span></div>
                  {invoiceTotals.gstTotal > 0 && <div className="flex justify-between text-[#8696A0]"><span>GST</span><span>{formatMoney(invoiceTotals.gstTotal, sym)}</span></div>}
                  <div className="flex justify-between border-t border-[#2A3942] pt-2 text-base font-extrabold text-white">
                    <span>Grand Total</span>
                    <span>{formatMoney(invoiceTotals.grandTotal, sym)}</span>
                  </div>
                  <div className="flex justify-between text-[#8696A0]"><span>Paid</span><span>{formatMoney(activeInvoice.amountPaid, sym)}</span></div>
                  <div className="flex justify-between text-sm font-extrabold text-[#25D366]">
                    <span>Balance Due</span>
                    <span>{formatMoney(Math.max(0, invoiceTotals.grandTotal - activeInvoice.amountPaid), sym)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#2A3942] bg-[#111B21] p-3">
                <div className="mb-2 text-xs font-bold text-[#DCF8C6]">Saved Invoices ({invoices.length})</div>
                {invoices.length === 0 ? (
                  <p className="text-[11px] text-[#8696A0]">No saved invoices yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {invoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#0B141A] px-2.5 py-1.5 text-[11px]">
                        <button type="button" onClick={() => setActiveInvoice(inv)} className="truncate text-left font-semibold text-white hover:text-[#25D366]">
                          {inv.invoiceNo} · {inv.status.toUpperCase()}
                        </button>
                        <button type="button" onClick={() => setInvoices((p) => p.filter((x) => x.id !== inv.id))} className="text-[#8696A0] hover:text-white">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
