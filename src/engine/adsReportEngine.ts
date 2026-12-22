export type ReportOutcome = 'leads' | 'purchases' | 'messages' | 'link_clicks';
export type ReportLevel = 'campaign' | 'adset' | 'ad';

export interface AdsReportRow {
  date: string;
  campaign: string;
  adSet: string;
  ad: string;
  spend: number;
  impressions: number;
  reach: number;
  linkClicks: number;
  landingPageViews: number;
  leads: number;
  purchases: number;
  messages: number;
  results: number;
  purchaseValue: number;
  frequency: number;
  reportedCpc: number | null;
  reportedCpl: number | null;
}

export interface AdsMetricSummary {
  spend: number;
  impressions: number;
  reach: number;
  linkClicks: number;
  landingPageViews: number;
  leads: number;
  purchases: number;
  messages: number;
  results: number;
  purchaseValue: number;
  cpm: number | null;
  ctr: number | null;
  cpc: number | null;
  cpl: number | null;
  costPerResult: number | null;
  frequency: number | null;
  roas: number | null;
}

export interface CsvParseResult {
  rows: AdsReportRow[];
  headers: string[];
  warnings: string[];
}

function splitCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const table: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = !quoted;
    } else if (ch === ',' && !quoted) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && input[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== '')) table.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((value) => value !== '')) table.push(row);
  return table;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function findColumn(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const expected = normalizeHeader(alias);
    const exact = normalized.findIndex((header) => header === expected);
    if (exact >= 0) return exact;
  }
  for (const alias of aliases) {
    const expected = normalizeHeader(alias);
    const match = normalized.findIndex((header) => header.includes(expected));
    if (match >= 0) return match;
  }
  return -1;
}

function parseNumber(value: string | undefined): number {
  if (!value) return 0;
  const cleaned = value.replace(/[,%$₹৳€¥£\s]/g, '').replace(/\(([^)]+)\)/, '-$1');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function read(row: string[], index: number): string {
  return index >= 0 ? row[index] ?? '' : '';
}

export function parseAdsManagerCsv(text: string): CsvParseResult {
  const table = splitCsv(text);
  if (table.length < 2) return { rows: [], headers: table[0] ?? [], warnings: ['The CSV has no data rows.'] };
  const headers = table[0];
  const columns = {
    date: findColumn(headers, ['reporting starts', 'date', 'day']),
    campaign: findColumn(headers, ['campaign name', 'campaign']),
    adSet: findColumn(headers, ['ad set name', 'ad set']),
    ad: findColumn(headers, ['ad name', 'ad']),
    spend: findColumn(headers, ['amount spent', 'spend']),
    impressions: findColumn(headers, ['impressions']),
    reach: findColumn(headers, ['reach']),
    linkClicks: findColumn(headers, ['link clicks', 'outbound clicks']),
    landingPageViews: findColumn(headers, ['landing page views']),
    leads: findColumn(headers, ['leads', 'onsite conversion leads', 'website leads']),
    purchases: findColumn(headers, ['website purchases', 'purchases', 'purchase conversions']),
    messages: findColumn(headers, ['messaging conversations started', 'new messaging contacts', 'messaging contacts']),
    results: findColumn(headers, ['results']),
    purchaseValue: findColumn(headers, ['purchase conversion value', 'website purchase conversion value', 'conversion value']),
    frequency: findColumn(headers, ['frequency']),
    reportedCpc: findColumn(headers, ['cpc cost per link click', 'cpc', 'cost per link click']),
    reportedCpl: findColumn(headers, ['cost per lead', 'cost per onsite conversion lead']),
  };
  const warnings: string[] = [];
  if (columns.spend < 0) warnings.push('Could not find Amount spent. Add the Amount spent column in Ads Manager and export again.');
  if (columns.impressions < 0) warnings.push('Could not find Impressions. Add Impressions to the report for CTR and CPM analysis.');
  if (columns.frequency < 0) warnings.push('Frequency was not included. Add the Frequency column so delivery fatigue can be reviewed.');
  if (columns.campaign < 0 && columns.adSet < 0 && columns.ad < 0) {
    warnings.push('Campaign, Ad set and Ad name columns are missing; rows will be labeled by row number.');
  }
  const rows = table.slice(1).map((cells, index) => ({
    date: read(cells, columns.date),
    campaign: read(cells, columns.campaign) || `Campaign row ${index + 1}`,
    adSet: read(cells, columns.adSet),
    ad: read(cells, columns.ad),
    spend: parseNumber(read(cells, columns.spend)),
    impressions: parseNumber(read(cells, columns.impressions)),
    reach: parseNumber(read(cells, columns.reach)),
    linkClicks: parseNumber(read(cells, columns.linkClicks)),
    landingPageViews: parseNumber(read(cells, columns.landingPageViews)),
    leads: parseNumber(read(cells, columns.leads)),
    purchases: parseNumber(read(cells, columns.purchases)),
    messages: parseNumber(read(cells, columns.messages)),
    results: parseNumber(read(cells, columns.results)),
    purchaseValue: parseNumber(read(cells, columns.purchaseValue)),
    frequency: parseNumber(read(cells, columns.frequency)),
    reportedCpc: columns.reportedCpc >= 0 ? parseNumber(read(cells, columns.reportedCpc)) : null,
    reportedCpl: columns.reportedCpl >= 0 ? parseNumber(read(cells, columns.reportedCpl)) : null,
  })).filter((row) => row.spend > 0 || row.impressions > 0 || row.results > 0 || row.leads > 0 || row.purchases > 0);
  if (rows.length === 0) warnings.push('No usable delivery or result rows were found.');
  return { rows, headers, warnings };
}

export function summarizeAdsRows(rows: AdsReportRow[]): AdsMetricSummary {
  const totals = rows.reduce((acc, row) => ({
    spend: acc.spend + row.spend,
    impressions: acc.impressions + row.impressions,
    reach: acc.reach + row.reach,
    linkClicks: acc.linkClicks + row.linkClicks,
    landingPageViews: acc.landingPageViews + row.landingPageViews,
    leads: acc.leads + row.leads,
    purchases: acc.purchases + row.purchases,
    messages: acc.messages + row.messages,
    results: acc.results + row.results,
    purchaseValue: acc.purchaseValue + row.purchaseValue,
  }), { spend: 0, impressions: 0, reach: 0, linkClicks: 0, landingPageViews: 0, leads: 0, purchases: 0, messages: 0, results: 0, purchaseValue: 0 });
  const reportedFrequencyImpressions = rows.reduce((sum, row) => sum + (row.frequency > 0 ? row.frequency * row.impressions : 0), 0);
  return {
    ...totals,
    cpm: totals.impressions > 0 ? (totals.spend / totals.impressions) * 1000 : null,
    ctr: totals.impressions > 0 ? (totals.linkClicks / totals.impressions) * 100 : null,
    cpc: totals.linkClicks > 0 ? totals.spend / totals.linkClicks : null,
    cpl: totals.leads > 0 ? totals.spend / totals.leads : null,
    costPerResult: totals.results > 0 ? totals.spend / totals.results : null,
    frequency: reportedFrequencyImpressions > 0 && totals.impressions > 0
      ? reportedFrequencyImpressions / totals.impressions
      : totals.reach > 0 ? totals.impressions / totals.reach : null,
    roas: totals.spend > 0 && totals.purchaseValue > 0 ? totals.purchaseValue / totals.spend : null,
  };
}

export function summarizeByLevel(rows: AdsReportRow[], level: ReportLevel): Array<{ name: string; metrics: AdsMetricSummary }> {
  const groups = new Map<string, AdsReportRow[]>();
  for (const row of rows) {
    const name = level === 'campaign' ? row.campaign : level === 'adset' ? (row.adSet || row.campaign) : (row.ad || row.adSet || row.campaign);
    groups.set(name, [...(groups.get(name) ?? []), row]);
  }
  return [...groups.entries()].map(([name, group]) => ({ name, metrics: summarizeAdsRows(group) }))
    .sort((a, b) => b.metrics.spend - a.metrics.spend);
}

export function getOutcomeCount(summary: AdsMetricSummary, outcome: ReportOutcome): number {
  if (outcome === 'leads') return summary.leads || summary.results;
  if (outcome === 'purchases') return summary.purchases || summary.results;
  if (outcome === 'messages') return summary.messages || summary.results;
  return summary.linkClicks;
}

export function getOutcomeCost(summary: AdsMetricSummary, outcome: ReportOutcome): number | null {
  const count = getOutcomeCount(summary, outcome);
  return count > 0 ? summary.spend / count : null;
}
