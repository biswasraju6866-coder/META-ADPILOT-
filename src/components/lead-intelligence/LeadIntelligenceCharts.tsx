import type { CurrencyCode, GuideLanguage } from '../../types/campaign';
import type {
  CacTrendPoint,
  CampaignQualityRow,
  DropOffReport,
  LeadIntelligenceMetrics,
} from '../../types/leadIntelligence';
import { LEAD_CATEGORY_LABELS } from '../../engine/leadIntelligenceEngine';
import { tr } from '../../data/presets';

interface LeadIntelligenceChartsProps {
  metrics: LeadIntelligenceMetrics;
  dropOffReport: DropOffReport;
  campaignBreakdown: CampaignQualityRow[];
  cacTrend: CacTrendPoint[];
  currency: CurrencyCode;
  guideLanguage: GuideLanguage;
}

function currencySymbol(code: CurrencyCode): string {
  if (code === 'BDT') return '৳';
  if (code === 'NPR') return 'रू ';
  if (code === 'USD') return '$';
  if (code === 'EUR') return '€';
  if (code === 'JPY') return '¥';
  return '₹';
}

function fmtMoney(val: number, code: CurrencyCode): string {
  const sym = currencySymbol(code);
  const abs = Math.abs(Math.round(val)).toLocaleString();
  return val < 0 ? `-${sym}${abs}` : `${sym}${abs}`;
}

export function LeadIntelligenceCharts({
  metrics,
  dropOffReport,
  campaignBreakdown,
  cacTrend,
  currency,
  guideLanguage,
}: LeadIntelligenceChartsProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const categoryRows: Array<{
    key: keyof typeof metrics.categoryCounts;
    color: string;
    count: number;
  }> = [
    { key: 'HIGH_INTENT', color: '#10B981', count: metrics.categoryCounts.HIGH_INTENT },
    { key: 'MEDIUM_INTENT', color: '#6366F1', count: metrics.categoryCounts.MEDIUM_INTENT },
    { key: 'LOW_INTENT', color: '#64748B', count: metrics.categoryCounts.LOW_INTENT },
    { key: 'PRICE_MISMATCH', color: '#F59E0B', count: metrics.categoryCounts.PRICE_MISMATCH },
    { key: 'DELIVERY_DROPOFF', color: '#FB7185', count: metrics.categoryCounts.DELIVERY_DROPOFF },
    { key: 'UNKNOWN', color: '#475569', count: metrics.categoryCounts.UNKNOWN },
  ];
  const totalCategorized = categoryRows.reduce((acc, r) => acc + r.count, 0);

  const funnelStages = [
    {
      label: L('মোট মেসেজ (Total Messages)', 'कुल मैसेज (Total Messages)', 'Total Messages'),
      value: metrics.totalMessages,
      color: '#6366F1',
    },
    {
      label: L('দাম ও বিস্তারিত জিজ্ঞাসা (Inquiries)', 'कीमत व जानकारी (Inquiries)', 'Price & Product Inquiries'),
      value: Math.min(metrics.totalMessages, metrics.priceInquiries + metrics.productDetailInquiries),
      color: '#818CF8',
    },
    {
      label: L('কোয়ালিফাইড লিড (High-Intent)', 'क्वालिफाइड लीड्स (High-Intent)', 'Qualified High-Intent Leads'),
      value: metrics.qualifiedLeads,
      color: '#38BDF8',
    },
    {
      label: L('কনফার্মড অর্ডার (Confirmed Orders)', 'कन्फर्म ऑर्डर (Confirmed Orders)', 'Confirmed Orders'),
      value: metrics.confirmedOrders,
      color: '#10B981',
    },
  ];
  const funnelMax = Math.max(1, metrics.totalMessages);

  const revVsSpendMax = Math.max(
    1,
    metrics.attributedRevenue,
    metrics.advertisingSpend,
    metrics.totalProductCosts + metrics.totalOtherVariableCosts,
    Math.abs(metrics.contributionProfit),
    Math.abs(metrics.netProfitAfterAds)
  );

  // CAC Trend SVG geometry
  const validCacPoints = cacTrend.filter((p) => p.cac !== null);
  const maxCacVal = Math.max(
    metrics.breakEvenCac || 1,
    ...validCacPoints.map((p) => p.cac ?? 0),
    1
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* 1. Lead Quality Distribution */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L('১. লিড কোয়ালিটি ডিস্ট্রিবিউশন', '1. लीड क्वालिटी डिस्ट्रीब्यूशन', '1. Lead Quality Distribution')}
          </h3>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            {totalCategorized} {L('টি চ্যাট', 'चैट्स', 'chats')}
          </span>
        </div>

        {totalCategorized === 0 ? (
          <p className="mt-6 text-xs text-[#94A3B8]">
            {L(
              'কনভার্সেশন অডিট ট্যাব থেকে CSV আপলোড বা চ্যাট যোগ করলে ৬টি ক্যাটাগরির আসল ব্রেকডাউন এখানে দেখা যাবে।',
              'Conversation Audit टैब से CSV अपलोड या चैट जोड़ने पर 6 कैटेगरी का असली ब्योरा यहाँ दिखेगा।',
              'Import a CSV or add real conversations in Conversation Audit to inspect the 6-category intent distribution.'
            )}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {categoryRows.map((row) => {
              const pct = totalCategorized > 0 ? (row.count / totalCategorized) * 100 : 0;
              const labelObj = LEAD_CATEGORY_LABELS[row.key];
              const label =
                guideLanguage === 'bn' ? labelObj.bn : guideLanguage === 'hi' ? labelObj.hi : labelObj.en;
              return (
                <div key={row.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-[#E2E8F0]">{label}</span>
                    <span className="font-mono tabular-nums text-[#CBD5E1]">
                      {row.count} · {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#090722]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.max(row.count > 0 ? 3 : 0, pct)}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Message-to-Sale Funnel */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L('২. মেসেজ-টু-সেল ফানেল', '2. मैसेज-टू-सेल फ़नल', '2. Message-to-Sale Funnel')}
          </h3>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            {metrics.overallMessageToOrderRate !== null
              ? `${metrics.overallMessageToOrderRate.toFixed(2)}% overall`
              : '—'}
          </span>
        </div>

        {!metrics.hasData ? (
          <p className="mt-6 text-xs text-[#94A3B8]">
            {L(
              'মেসেজ, কোয়ালিফাইড লিড এবং অর্ডারের আসল ডেটা দিলে ফানেল ড্রপ-অফ এখানে দেখাবে।',
              'असली मैसेज, क्वालिफाइड लीड और ऑर्डर डेटा जोड़ने पर पूरा फ़नल यहाँ दिखेगा।',
              'Import conversations or enter actual funnel totals in Unit Economics to populate the funnel.'
            )}
          </p>
        ) : (
          <div className="mt-4 space-y-3.5">
            {funnelStages.map((st) => {
              const pct = (st.value / funnelMax) * 100;
              return (
                <div key={st.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="text-[#E2E8F0]">{st.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-[#F8FAFC]">
                      {st.value.toLocaleString()} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-md bg-[#090722]">
                    <div
                      className="h-full rounded-md transition-all duration-300"
                      style={{ width: `${Math.max(st.value > 0 ? 4 : 0, pct)}%`, backgroundColor: st.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Conversation Drop-off Analysis */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 lg:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L('৩. কনভার্সেশন ড্রপ-অফ অ্যানালাইসিস', '3. कन्वर्सेशन ड्रॉप-ऑफ़ एनालिसिस', '3. Conversation Drop-off Analysis')}
          </h3>
          {dropOffReport.biggestBottleneck && (
            <span className="text-xs font-semibold text-[#FCA5A5]">
              {L('সবচেয়ে বড় বাধা:', 'सबसे बड़ी रुकावट:', 'Biggest Bottleneck:')}{' '}
              {dropOffReport.biggestBottleneck.label} ({dropOffReport.biggestBottleneck.percentage}%)
            </span>
          )}
        </div>

        {dropOffReport.rows.length === 0 ? (
          <p className="mt-4 text-xs text-[#94A3B8]">
            {L(
              'আসল কাস্টমার চ্যাট আপলোড করলে ঠিক কোন ধাপে (দাম জানার পর, ডেলিভারি চার্জের পর, দেরিতে রিপ্লাই) ক্রেতারা থেমে যাচ্ছে তার পূর্ণ রিপোর্ট দেখা যাবে।',
              'असली कस्टमर चैट अपलोड करने पर पता चलेगा कि ग्राहक ठीक किस स्टेज पर बातचीत बंद कर रहे हैं।',
              'Import customer transcripts to pinpoint the exact conversation stage where prospects stop replying.'
            )}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#818CF8]/20 text-[11px] font-semibold text-[#94A3B8]">
                  <th className="py-2 pr-3">{L('ড্রপ-অফ ধাপ', 'ड्रॉप-ऑफ़ स्टेज', 'Drop-off Stage')}</th>
                  <th className="px-3 py-2 text-right">{L('কাস্টমার', 'ग्राहक', 'Customers')}</th>
                  <th className="px-3 py-2 text-right">{L('শতাংশ', 'प्रतिशत', '% of Chats')}</th>
                  <th className="px-3 py-2">{L('সম্ভাব্য কারণ', 'संभावित कारण', 'Possible Reason')}</th>
                  <th className="py-2 pl-3">{L('করণীয় পদক্ষেপ', 'सुझाया गया कदम', 'Recommended Action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#818CF8]/12">
                {dropOffReport.rows.map((row, idx) => (
                  <tr key={row.stage} className="align-top hover:bg-[#181447]/45">
                    <td className="py-2.5 pr-3 font-semibold text-[#F8FAFC]">
                      <div>{row.label}</div>
                      {idx === 0 && (
                        <div className="mt-0.5 text-[11px] font-medium text-[#FCA5A5]">
                          {L('#১ প্রধান বাধা', '#1 मुख्य रुकावट', '#1 Primary Bottleneck')}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#E2E8F0]">
                      {row.count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#FCD34D]">
                      {row.percentage}%
                    </td>
                    <td className="px-3 py-2.5 text-[#CBD5E1]">{row.possibleReason}</td>
                    <td className="py-2.5 pl-3 text-[#A5B4FC]">{row.recommendedAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 4. Campaign-wise Lead Quality */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L('৪. ক্যাম্পেইন-ভিত্তিক লিড কোয়ালিটি', '4. कैंपेन-वार लीड क्वालिटी', '4. Campaign-wise Lead Quality')}
          </h3>
          <span className="font-mono text-xs tabular-nums text-[#94A3B8]">
            {campaignBreakdown.length} {L('টি ক্যাম্পেইন', 'कैंपेन', 'campaigns')}
          </span>
        </div>

        {campaignBreakdown.length === 0 ? (
          <p className="mt-6 text-xs text-[#94A3B8]">
            {L(
              'ক্যাম্পেইন নামসহ কনভার্সেশন আপলোড করলে কোন ক্যাম্পেইন সেরা মানের লিড দিচ্ছে তা এখানে তুলনা করা যাবে।',
              'कैंपेन नाम के साथ चैट डेटा अपलोड करने पर हर कैंपेन की लीड क्वालिटी तुलना यहाँ दिखेगी।',
              'Import conversations tagged with campaign names to compare qualified lead rates across campaigns.'
            )}
          </p>
        ) : (
          <div className="mt-4 space-y-3.5">
            {campaignBreakdown.slice(0, 6).map((c) => {
              const hiPct = c.totalMessages > 0 ? (c.highIntent / c.totalMessages) * 100 : 0;
              const medPct = c.totalMessages > 0 ? (c.mediumIntent / c.totalMessages) * 100 : 0;
              const lowPct = Math.max(0, 100 - hiPct - medPct);
              return (
                <div key={c.campaignName}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-semibold text-[#F8FAFC]">{c.campaignName}</span>
                    <span className="shrink-0 font-mono tabular-nums text-[#CBD5E1]">
                      {c.qualifiedRate}% qual · {c.confirmedOrders}/{c.totalMessages} orders
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#090722]">
                    <div style={{ width: `${hiPct}%` }} className="bg-[#10B981]" title={`High-Intent: ${c.highIntent}`} />
                    <div style={{ width: `${medPct}%` }} className="bg-[#6366F1]" title={`Medium-Intent: ${c.mediumIntent}`} />
                    <div style={{ width: `${lowPct}%` }} className="bg-[#F59E0B]/75" title={`Low/Mismatch: ${c.lowIntentAndMismatch}`} />
                  </div>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-[#94A3B8]">
              <span>Green: High-Intent</span>
              <span>·</span>
              <span>Indigo: Medium-Intent</span>
              <span>·</span>
              <span>Amber: Low-Intent / Mismatch</span>
            </div>
          </div>
        )}
      </section>

      {/* 5. Cost Per Acquisition Trend */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L('৫. কস্ট পার অ্যাকুইজিশন (CAC) ট্রেন্ড', '5. कॉस्ट पर एक्विजिशन (CAC) ट्रेंड', '5. Cost Per Acquisition Trend')}
          </h3>
          {metrics.breakEvenCac > 0 && (
            <span className="font-mono text-xs tabular-nums text-[#6EE7B7]">
              Break-even: {fmtMoney(metrics.breakEvenCac, currency)}
            </span>
          )}
        </div>

        {validCacPoints.length === 0 ? (
          <p className="mt-6 text-xs text-[#94A3B8]">
            {L(
              'তারিখসহ অর্ডার ডেটা এবং অ্যাড স্পেন্ড দিলে দিনভিত্তিক CAC ট্রেন্ড ও ব্রেক-ইভেন লাইন এখানে দেখা যাবে।',
              'तारीख के साथ ऑर्डर डेटा और ऐड स्पेंड जोड़ने पर दैनिक CAC ट्रेंड यहाँ दिखेगा।',
              'Add advertising spend and dated conversations with confirmed orders to chart your CAC trend vs Break-even CAC.'
            )}
          </p>
        ) : (
          <div className="mt-4">
            <svg viewBox="0 0 420 150" className="h-36 w-full" role="img" aria-label="CAC Trend Chart">
              {/* Break-even CAC dashed reference line */}
              {metrics.breakEvenCac > 0 && (
                <>
                  <line
                    x1="28"
                    x2="404"
                    y1={124 - (metrics.breakEvenCac / maxCacVal) * 96}
                    y2={124 - (metrics.breakEvenCac / maxCacVal) * 96}
                    stroke="#34D399"
                    strokeDasharray="4 4"
                    strokeWidth="1.2"
                  />
                </>
              )}
              {validCacPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#818CF8"
                  strokeWidth="2.5"
                  points={validCacPoints
                    .map((pt, idx) => {
                      const x = 36 + (idx / Math.max(1, validCacPoints.length - 1)) * 360;
                      const y = 124 - ((pt.cac ?? 0) / maxCacVal) * 96;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              )}
              {validCacPoints.map((pt, idx) => {
                const x =
                  validCacPoints.length === 1
                    ? 210
                    : 36 + (idx / Math.max(1, validCacPoints.length - 1)) * 360;
                const y = 124 - ((pt.cac ?? 0) / maxCacVal) * 96;
                const overBreakEven = metrics.breakEvenCac > 0 && (pt.cac ?? 0) > metrics.breakEvenCac;
                return (
                  <g key={pt.date}>
                    <circle
                      cx={x}
                      cy={y}
                      r="4.5"
                      fill={overBreakEven ? '#F87171' : '#34D399'}
                      stroke="#0B092A"
                      strokeWidth="1.5"
                    />
                    <text x={x} y={142} textAnchor="middle" fill="#94A3B8" fontSize="9">
                      {pt.date.slice(5)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* 6. Revenue vs Advertising Spend & Contribution Margin */}
      <section className="rounded-xl border border-[#818CF8]/22 bg-[#110E35]/88 p-5 lg:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            {L(
              '৬. রেভিনিউ বনাম অ্যাড স্পেন্ড ও নেট প্রফিট ব্রেকডাউন',
              '6. रेवेन्यू बनाम ऐड स्पेंड और नेट प्रॉफिट',
              '6. Revenue vs Advertising Spend & Net Profit'
            )}
          </h3>
          <span
            className={`font-mono text-xs font-semibold tabular-nums ${
              metrics.isAdSpendSustainable === false
                ? 'text-[#FCA5A5]'
                : metrics.isAdSpendSustainable === true
                  ? 'text-[#6EE7B7]'
                  : 'text-[#94A3B8]'
            }`}
          >
            {metrics.isAdSpendSustainable === true
              ? L('সাসটেইনেবল মার্জিন (লাভজনক)', 'सस्टेनेबल मार्जिन (लाभदायक)', 'Sustainable Margin')
              : metrics.isAdSpendSustainable === false
                ? L('সতর্কতা: CAC মার্জিনের চেয়ে বেশি (ক্ষতি হচ্ছে)', 'चेतावनी: CAC मार्जिन से ज़्यादा है', 'Unprofitable: CAC exceeds Contribution Margin')
                : L('খরচ ও রেভিনিউ ডেটা দিন', 'खर्च और रेवेन्यू डेटा भरें', 'Enter unit economics & spend')}
          </span>
        </div>

        {!metrics.hasData ? (
          <p className="mt-4 text-xs text-[#94A3B8]">
            {L(
              'ইউনিট ইকোনমিক্স ও অ্যাড স্পেন্ড ট্যাবে প্রোডাক্টের দাম, খরচ ও অ্যাড স্পেন্ড লিখলে আসল লাভ-ক্ষতির তুলনা এখানে দেখা যাবে।',
              'Economics & Creative टैब में प्रोडक्ट कॉस्ट और ऐड स्पेंड भरें।',
              'Enter product costs and advertising spend in Economics & Creative to compare revenue, contribution profit, and net profit.'
            )}
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: L('অ্যাট্রিবিউটেড রেভিনিউ', 'एट्रिब्यूटेड रेवेन्यू', 'Attributed Revenue'),
                value: metrics.attributedRevenue,
                color: '#38BDF8',
              },
              {
                label: L('প্রোডাক্ট + ভ্যারিয়েবল খরচ', 'प्रोडक्ट + वेरिएबल कॉस्ट', 'Product & Variable Costs'),
                value: metrics.totalProductCosts + metrics.totalOtherVariableCosts,
                color: '#94A3B8',
              },
              {
                label: L('কন্ট্রিবিউশন প্রফিট', 'कॉन्ट्रिब्यूशन प्रॉफिट', 'Contribution Profit'),
                value: metrics.contributionProfit,
                color: '#818CF8',
              },
              {
                label: L('অ্যাডভার্টাইজিং স্পেন্ড', 'ऐड स्पेंड', 'Advertising Spend'),
                value: metrics.advertisingSpend,
                color: '#F59E0B',
              },
              {
                label: L('অ্যাডের পর নেট প্রফিট', 'ऐड्स के बाद नेट प्रॉफिट', 'Net Profit After Ads'),
                value: metrics.netProfitAfterAds,
                color: metrics.netProfitAfterAds >= 0 ? '#10B981' : '#EF4444',
              },
            ].map((bar) => {
              const pct = Math.min(100, (Math.abs(bar.value) / revVsSpendMax) * 100);
              return (
                <div key={bar.label} className="rounded-lg border border-[#818CF8]/18 bg-[#0B092A]/80 p-3">
                  <div className="text-[11px] text-[#94A3B8]">{bar.label}</div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-[#F8FAFC]">
                    {fmtMoney(bar.value, currency)}
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#161242]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(bar.value !== 0 ? 6 : 0, pct)}%`, backgroundColor: bar.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
