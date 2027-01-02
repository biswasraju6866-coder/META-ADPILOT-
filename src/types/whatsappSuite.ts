export type WaSuiteTab =
  | 'qr_connect'
  | 'campaign'
  | 'autoreply'
  | 'meet_calendar'
  | 'agreement'
  | 'catalog'
  | 'quotation'
  | 'invoice';

export interface WaContact {
  id: string;
  name: string;
  phone: string;
  tag?: string;
  customNote?: string;
  status: 'pending' | 'sent' | 'failed';
  sentAt?: string;
  error?: string;
}

export interface WaAutoReplyRule {
  id: string;
  keyword: string;
  matchType: 'contains' | 'exact';
  reply: string;
  enabled: boolean;
}

export interface WaKnowledgeItem {
  id: string;
  title: string;
  content: string;
}

export interface CatalogItem {
  id: string;
  name: string;
  type: 'product' | 'service';
  category: string;
  sku: string;
  price: number;
  unit: string;
  gstPercent: number;
  description: string;
  features: string[];
}

export interface DocLineItem {
  id: string;
  catalogItemId?: string;
  name: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  gstPercent: number;
}

export interface CustomerInfo {
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
}

export interface CompanyInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  website: string;
  upiId: string;
  bankDetails: string;
}

export interface AgreementClause {
  id: string;
  heading: string;
  body: string;
}

export interface CustomerAgreementDoc {
  id: string;
  agreementNo: string;
  title: string;
  createdAt: string;
  effectiveDate: string;
  durationTerm: string;
  productOrService: string;
  totalValue: string;
  paymentSchedule: string;
  governingLaw: string;
  company: CompanyInfo;
  customer: CustomerInfo;
  summary: string;
  clauses: AgreementClause[];
}

export interface QuotationDoc {
  id: string;
  quoteNo: string;
  createdAt: string;
  validUntil: string;
  company: CompanyInfo;
  customer: CustomerInfo;
  items: DocLineItem[];
  discountAmount: number;
  gstMode: 'cgst_sgst' | 'igst' | 'none';
  notes: string;
  terms: string;
}

export interface InvoiceDoc {
  id: string;
  invoiceNo: string;
  createdAt: string;
  dueDate: string;
  status: 'unpaid' | 'partial' | 'paid';
  amountPaid: number;
  linkedQuoteNo?: string;
  company: CompanyInfo;
  customer: CustomerInfo;
  items: DocLineItem[];
  discountAmount: number;
  gstMode: 'cgst_sgst' | 'igst' | 'none';
  notes: string;
  terms: string;
}

export const WA_STORAGE_KEYS = {
  accounts: 'adpilot_wa_accounts_v2',
  activeAccountId: 'adpilot_wa_active_account_id_v2',
  contacts: 'adpilot_wa_contacts_v1',
  rules: 'adpilot_wa_rules_v1',
  kb: 'adpilot_wa_kb_v1',
  company: 'adpilot_wa_company_v1',
  catalog: 'adpilot_wa_catalog_v1',
  agreements: 'adpilot_wa_agreements_v1',
  quotations: 'adpilot_wa_quotations_v1',
  lastQuotation: 'adpilot_wa_last_quotation_v1',
  lastQuotationBrief: 'adpilot_wa_last_quote_brief_v1',
  invoices: 'adpilot_wa_invoices_v1',
  campaignDraft: 'adpilot_wa_campaign_draft_v1',
} as const;

export function sanitizeAccountId(raw?: string): string {
  const clean = String(raw || 'biswaz_modular')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || 'biswaz_modular';
}

export function waAccountStorageKey(
  accountId: string,
  slice: 'contacts' | 'rules' | 'kb' | 'campaignDraft' | 'brainPrompt'
): string {
  return `adpilot_wa_acc_${sanitizeAccountId(accountId)}_${slice}_v2`;
}

export function safeLoadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeSaveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizePhoneForWa(phone: string): string {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWaMeUrl(phone: string, text: string): string {
  const clean = sanitizePhoneForWa(phone);
  const encoded = encodeURIComponent(text);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function parseContactsCsv(raw: string): WaContact[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: WaContact[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const parts = lines[i].split(/[,\t;]+/).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length === 0) continue;
    // Skip header row
    const joined = parts.join(' ').toLowerCase();
    if (i === 0 && (joined.includes('phone') || joined.includes('mobile') || joined.includes('number'))) {
      continue;
    }
    const phoneCandidate = parts.find((p) => p.replace(/[^\d]/g, '').length >= 8) || '';
    if (!phoneCandidate) continue;
    const nameCandidate = parts.find((p) => p !== phoneCandidate && p.length > 0) || 'Customer';
    const tagCandidate = parts[2] && parts[2] !== phoneCandidate && parts[2] !== nameCandidate ? parts[2] : '';
    out.push({
      id: `wac_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      name: nameCandidate,
      phone: phoneCandidate,
      tag: tagCandidate || undefined,
      status: 'pending',
    });
  }
  return out;
}

export function computeDocTotals(
  items: DocLineItem[],
  discountAmount: number,
  gstMode: 'cgst_sgst' | 'igst' | 'none'
) {
  const safeDiscount = Math.max(0, Number(discountAmount) || 0);
  const subTotal = items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.unitPrice) || 0),
    0
  );
  const taxableBase = Math.max(0, subTotal - safeDiscount);
  const ratio = subTotal > 0 ? taxableBase / subTotal : 0;
  const gstTotal =
    gstMode === 'none'
      ? 0
      : items.reduce((sum, item) => {
          const lineNet = Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.unitPrice) || 0);
          const pct = Math.max(0, Number(item.gstPercent) || 0);
          return sum + lineNet * ratio * (pct / 100);
        }, 0);
  const grandTotal = taxableBase + gstTotal;
  return {
    subTotal: Math.round(subTotal * 100) / 100,
    discount: Math.round(safeDiscount * 100) / 100,
    taxableBase: Math.round(taxableBase * 100) / 100,
    gstTotal: Math.round(gstTotal * 100) / 100,
    cgst: gstMode === 'cgst_sgst' ? Math.round((gstTotal / 2) * 100) / 100 : 0,
    sgst: gstMode === 'cgst_sgst' ? Math.round((gstTotal / 2) * 100) / 100 : 0,
    igst: gstMode === 'igst' ? Math.round(gstTotal * 100) / 100 : 0,
    grandTotal: Math.round(grandTotal * 100) / 100,
  };
}

export function formatMoney(amount: number, sym = '₹'): string {
  return `${sym}${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCatalogForWhatsApp(companyName: string, items: CatalogItem[], sym = '₹'): string {
  const header = `*${companyName || 'Our Business'} — Product & Service Catalog*\n`;
  if (items.length === 0) return `${header}\nNo items listed yet.`;
  const body = items
    .map(
      (item, idx) =>
        `\n*${idx + 1}. ${item.name}* (${item.type === 'service' ? 'Service' : 'Product'})\n` +
        `💰 Price: ${formatMoney(item.price, sym)} / ${item.unit}${item.gstPercent > 0 ? ` (+${item.gstPercent}% GST)` : ''}\n` +
        (item.description ? `📝 ${item.description}\n` : '') +
        (item.features.length > 0 ? `✅ ${item.features.slice(0, 3).join(' · ')}\n` : '')
    )
    .join('');
  return `${header}${body}\nReply with the item number to order or get a quotation!`;
}

export function formatQuotationForWhatsApp(doc: QuotationDoc, sym = '₹'): string {
  const totals = computeDocTotals(doc.items, doc.discountAmount, doc.gstMode);
  const lines = doc.items
    .map(
      (item, i) =>
        `${i + 1}. *${item.name}* — ${item.qty} ${item.unit} × ${formatMoney(item.unitPrice, sym)} = ${formatMoney(item.qty * item.unitPrice, sym)}`
    )
    .join('\n');
  return [
    `*QUOTATION: ${doc.quoteNo}*`,
    `From: *${doc.company.name || 'Our Company'}*`,
    `To: *${doc.customer.name || 'Valued Customer'}*${doc.customer.company ? ` (${doc.customer.company})` : ''}`,
    `Valid Until: ${doc.validUntil}`,
    '',
    '*Items:*',
    lines || '—',
    '',
    `Subtotal: ${formatMoney(totals.subTotal, sym)}`,
    totals.discount > 0 ? `Discount: -${formatMoney(totals.discount, sym)}` : '',
    totals.gstTotal > 0 ? `GST: ${formatMoney(totals.gstTotal, sym)}` : '',
    `*Grand Total: ${formatMoney(totals.grandTotal, sym)}*`,
    doc.notes ? `\nNote: ${doc.notes}` : '',
    '',
    'Reply *APPROVE* to confirm and receive your invoice!',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatInvoiceForWhatsApp(doc: InvoiceDoc, sym = '₹'): string {
  const totals = computeDocTotals(doc.items, doc.discountAmount, doc.gstMode);
  const balanceDue = Math.max(0, totals.grandTotal - (doc.amountPaid || 0));
  const lines = doc.items
    .map(
      (item, i) =>
        `${i + 1}. *${item.name}* — ${item.qty} ${item.unit} × ${formatMoney(item.unitPrice, sym)} = ${formatMoney(item.qty * item.unitPrice, sym)}`
    )
    .join('\n');
  return [
    `*INVOICE: ${doc.invoiceNo}* (${doc.status.toUpperCase()})`,
    `From: *${doc.company.name || 'Our Company'}*`,
    `Bill To: *${doc.customer.name || 'Valued Customer'}*`,
    `Due Date: ${doc.dueDate}`,
    '',
    '*Items:*',
    lines || '—',
    '',
    `Subtotal: ${formatMoney(totals.subTotal, sym)}`,
    totals.discount > 0 ? `Discount: -${formatMoney(totals.discount, sym)}` : '',
    totals.gstTotal > 0 ? `GST: ${formatMoney(totals.gstTotal, sym)}` : '',
    `*Grand Total: ${formatMoney(totals.grandTotal, sym)}*`,
    doc.amountPaid > 0 ? `Paid: ${formatMoney(doc.amountPaid, sym)}` : '',
    `*Balance Due: ${formatMoney(balanceDue, sym)}*`,
    doc.company.upiId ? `\nUPI Payment ID: ${doc.company.upiId}` : '',
    doc.notes ? `Note: ${doc.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatAgreementForWhatsApp(doc: CustomerAgreementDoc): string {
  return [
    `*CUSTOMER AGREEMENT: ${doc.agreementNo}*`,
    `*${doc.title}*`,
    `Between: *${doc.company.name}* & *${doc.customer.name || 'Client'}*`,
    `Effective: ${doc.effectiveDate} | Term: ${doc.durationTerm}`,
    `Scope: ${doc.productOrService}`,
    doc.totalValue ? `Value: ${doc.totalValue}` : '',
    doc.paymentSchedule ? `Payment: ${doc.paymentSchedule}` : '',
    '',
    doc.summary,
    '',
    'Please reply *I AGREE* on WhatsApp after reviewing the full PDF agreement.',
  ]
    .filter(Boolean)
    .join('\n');
}
