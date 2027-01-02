import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';

export interface ProAdNode {
  id: string;
  adName: string;
  conceptIndex: 0 | 1 | 2;
  conceptRole: 'Hook & Problem-Solution' | 'Direct Offer & Price Anchor' | 'Social Proof & Trust';
  formatBadge: string;
  aspectRatio: string;
  primaryText: string;
  headline: string;
  description: string;
  callToAction: string;
  visualHook: string;
  colorTone: string;
}

export interface ProAdSetNode {
  id: string;
  adSetName: string;
  audienceType: 'Broad Advantage+' | 'Core Interest Stack' | 'Lookalike 1%' | 'Warm Retargeting 30d';
  dailyBudgetAmount: number;
  dailyBudgetLabel: string;
  conversionLocation: string;
  performanceGoal: string;
  locations: string[];
  ageMin: number;
  ageMax: number;
  gender: 'All' | 'Men' | 'Women';
  targetingNote: string;
  interests: string[];
  includeCustomAudience?: string;
  excludeCustomAudience: string;
  placements: string;
  ads: ProAdNode[];
}

export interface ProCampaignNode {
  id: string;
  campaignName: string;
  phase: 'Cold Testing (ABO)' | 'Cold Scaling (CBO)' | 'Warm Retargeting (ABO)';
  objective: string;
  buyingType: 'Auction' | 'Reservation';
  budgetStrategy: 'Ad set budget (ABO)' | 'Advantage+ campaign budget (CBO)';
  totalDailyBudget: number;
  totalDailyBudgetLabel: string;
  bidStrategy: string;
  specialAdCategory: string;
  whyThisCampaign: string;
  adSets: ProAdSetNode[];
}

export interface ProStructurePlan {
  tier: 'starter' | 'growth' | 'scale';
  tierLabel: string;
  totalCampaigns: number;
  totalAdSets: number;
  totalAds: number;
  adsPerAdSet: number;
  dailyBudget: number;
  currency: string;
  recommendationReason: string;
  campaigns: ProCampaignNode[];
}

function slug(text: string, fallback = 'Brand'): string {
  const clean = (text || fallback)
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join('');
  return clean || fallback;
}

function formatMoney(currency: string, amount: number): string {
  const symbol =
    currency === 'INR'
      ? '₹'
      : currency === 'BDT'
        ? '৳'
        : currency === 'NPR'
          ? 'NPR '
          : currency === 'USD'
            ? '$'
            : currency === 'EUR'
              ? '€'
              : currency === 'JPY'
                ? '¥'
                : `${currency} `;
  return `${symbol}${Math.round(amount).toLocaleString('en-US')}`;
}

export function buildProCampaignStructure(
  business: BusinessProfile,
  plan: CampaignPlan,
  lang: GuideLanguage = 'en'
): ProStructurePlan {
  const currency = business.currency || 'INR';
  const rawBudget = Number(business.dailyBudget) > 0 ? Number(business.dailyBudget) : 500;
  const brandSlug = slug(business.companyName || business.facebookPageName, 'AdPilot');
  const locSlug = slug(
    plan.adSetStep.locations?.[0] || business.targetLocation || 'Local',
    'Local'
  );
  const obj = plan.objectiveStep.recommendedObjective || 'Engagement';
  const offerText = business.keyOffer || 'Special Offer';
  const productText = business.productOrService || 'our service';
  const company = business.companyName || business.facebookPageName || 'Your Business';

  const isLowCurrency = currency === 'USD' || currency === 'EUR';
  const normalizedInrApprox = isLowCurrency ? rawBudget * 85 : currency === 'JPY' ? rawBudget * 0.55 : rawBudget;

  const tier: 'starter' | 'growth' | 'scale' =
    normalizedInrApprox < 450 ? 'starter' : normalizedInrApprox < 1200 ? 'growth' : 'scale';

  const pVars = plan.adStep.primaryTextVariations || [];
  const hVars = plan.adStep.headlineVariations || [];
  const dVars = plan.adStep.descriptionVariations || [];

  const getPrimary = (i: number, fallback: string) =>
    pVars[i]?.text?.trim() || (i > 0 ? `${pVars[0]?.text || ''}\n\n${fallback}`.trim() : fallback);
  const getHeadline = (i: number, fallback: string) => hVars[i]?.text?.trim() || fallback;
  const getDesc = (i: number, fallback: string) => dVars[i]?.text?.trim() || fallback;

  const buildThreeAds = (prefix: string): ProAdNode[] => [
    {
      id: `${prefix}_ad1`,
      adName: `${prefix}_Ad01_HookReel_9x16`,
      conceptIndex: 0,
      conceptRole: 'Hook & Problem-Solution',
      formatBadge: '9:16 Video / Reel',
      aspectRatio: '1080 × 1920',
      primaryText: getPrimary(
        0,
        `${company} — ${offerText}. Stop wasting time searching elsewhere. Message us now for full details on ${productText}!`
      ),
      headline: getHeadline(0, `${offerText} — Message Us Now`),
      description: getDesc(0, 'Fast reply on WhatsApp / Messenger'),
      callToAction: plan.adStep.callToAction || 'Send WhatsApp message',
      visualHook:
        plan.adStep.creativeBlueprint.videoScriptHook ||
        'First 3 seconds: Call out the customer problem clearly on screen + show real result/product.',
      colorTone: '#1877F2',
    },
    {
      id: `${prefix}_ad2`,
      adName: `${prefix}_Ad02_OfferStatic_4x5`,
      conceptIndex: 1,
      conceptRole: 'Direct Offer & Price Anchor',
      formatBadge: '4:5 Feed Image',
      aspectRatio: '1080 × 1350',
      primaryText: getPrimary(
        1,
        `Clear pricing, real value: ${offerText} at ${company}. Only serious inquiries get priority slots — tap below to book!`
      ),
      headline: getHeadline(1, `${company} — Claim ${offerText}`),
      description: getDesc(1, 'Limited slots · Transparent details'),
      callToAction: plan.adStep.callToAction || 'Send WhatsApp message',
      visualHook:
        plan.adStep.creativeBlueprint.bannerMainHeadline ||
        `Bold offer banner with "${offerText}" headline + clear price/value anchor + CTA button.`,
      colorTone: '#0A7A3A',
    },
    {
      id: `${prefix}_ad3`,
      adName: `${prefix}_Ad03_SocialProof_4x5`,
      conceptIndex: 2,
      conceptRole: 'Social Proof & Trust',
      formatBadge: '4:5 Proof / Carousel',
      aspectRatio: '1080 × 1350',
      primaryText: getPrimary(
        2,
        `Why local customers in ${business.targetLocation || 'your area'} trust ${company}? Verified results, fast support & honest pricing. Send a message today!`
      ),
      headline: getHeadline(2, `Trusted by Customers — ${company}`),
      description: getDesc(2, 'Real reviews · Quick response'),
      callToAction: plan.adStep.callToAction || 'Send WhatsApp message',
      visualHook:
        'Customer testimonial, before/after result, or 3-slide carousel showing proof + benefits + contact.',
      colorTone: '#7C3AED',
    },
  ];

  const baseLocations =
    plan.adSetStep.locations && plan.adSetStep.locations.length > 0
      ? plan.adSetStep.locations
      : [business.targetLocation || 'India'];

  const baseInterests =
    plan.adSetStep.detailedTargetingInterests && plan.adSetStep.detailedTargetingInterests.length > 0
      ? plan.adSetStep.detailedTargetingInterests
      : ['Relevant local buyers'];

  const exclusionAudience = `EX_${brandSlug}_Converted_Buyers_30d`;
  const warmAudience = `CA_${brandSlug}_Engagers_Video50_30d`;
  const lalAudience = `LAL_${brandSlug}_1pct_Engagers_Leads`;

  const campaigns: ProCampaignNode[] = [
    {
      id: 'cmp_primary',
      campaignName: `${brandSlug}_${obj}_${locSlug}_${currency}${rawBudget}`,
      phase: 'Cold Testing (ABO)',
      objective: obj,
      buyingType: plan.objectiveStep.buyingType,
      budgetStrategy: 'Ad set budget (ABO)',
      totalDailyBudget: rawBudget,
      totalDailyBudgetLabel: `${formatMoney(currency, rawBudget)}/day`,
      bidStrategy: 'Highest volume',
      specialAdCategory: plan.campaignStep.specialAdCategory || 'None (Leave unchecked)',
      whyThisCampaign:
        lang === 'bn'
          ? 'বাজেট ভাগ না করে ১টি ক্যাম্পেইন, ১টি অ্যাড সেট এবং ৩টি ভিন্ন ক্রিয়েটিভ (মোট ৩টি অ্যাড) চালালে মেটা অ্যালগরিদম দ্রুত ভালো অ্যাড খুঁজে বের করে এবং খরচ কম রাখে।'
          : lang === 'hi'
            ? 'बजट बिना बाँटे 1 कैंपेन, 1 एड सेट और 3 अलग क्रिएटिव (कुल 3 एड) चलाने से मेटा एल्गोरिदम जल्दी विनर चुनता है और लागत कम रहती है।'
            : 'Keeping 100% of your daily budget in 1 Campaign → 1 Ad Set → 3 distinct Ad Creatives lets Meta optimize faster without splitting spend thin.',
      adSets: [
        {
          id: 'adset_primary',
          adSetName: `${brandSlug}_AS01_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
          audienceType: baseInterests.length > 0 && baseInterests[0] !== 'Relevant local buyers'
            ? 'Core Interest Stack'
            : 'Broad Advantage+',
          dailyBudgetAmount: rawBudget,
          dailyBudgetLabel: `${formatMoney(currency, rawBudget)}/day`,
          conversionLocation: plan.adSetStep.conversionLocation,
          performanceGoal: plan.adSetStep.performanceGoal,
          locations: baseLocations,
          ageMin: plan.adSetStep.ageMin,
          ageMax: plan.adSetStep.ageMax,
          gender: plan.adSetStep.gender,
          targetingNote:
            lang === 'bn'
              ? 'সব দৈনিক বাজেট এই ১টি অ্যাড সেটে রাখুন এবং ৩টি আলাদা ক্রিয়েটিভ (Hook Reel + Offer Banner + Proof) একসাথে টেস্ট করুন।'
              : lang === 'hi'
                ? 'पूरा दैनिक बजट इसी 1 एड सेट में रखें और 3 अलग क्रिएटिव (Hook Reel + Offer Banner + Proof) एक साथ टेस्ट करें।'
                : 'Keep 100% of daily budget in this single Ad Set and test all 3 distinct creative concepts together (Hook Reel, Offer Banner, and Social Proof).',
          interests: baseInterests,
          excludeCustomAudience: exclusionAudience,
          placements: 'Advantage+ placements (Recommended)',
          ads: buildThreeAds('AS01'),
        },
      ],
    },
  ];

  const totalAdSets = campaigns.reduce((acc, c) => acc + c.adSets.length, 0);
  const totalAds = campaigns.reduce(
    (acc, c) => acc + c.adSets.reduce((a2, as) => a2 + as.ads.length, 0),
    0
  );

  const tierLabel =
    lang === 'bn'
      ? 'ফোকাসড সেটআপ (1C · 1AS · 3 Ads)'
      : lang === 'hi'
        ? 'फोकस्ड सेटअप (1C · 1AS · 3 Ads)'
        : 'Focused Setup (1C · 1AS · 3 Ads)';

  const recommendationReason =
    lang === 'bn'
      ? `আপনার দৈনিক বাজেট ${formatMoney(currency, rawBudget)} অনুযায়ী ১টি ক্যাম্পেইন, ১টি অ্যাড সেট এবং ৩টি ভিন্ন ক্রিয়েটিভ কনসেপ্ট (মোট ৩টি অ্যাড) সাজানো হয়েছে।`
      : lang === 'hi'
        ? `आपके ${formatMoney(currency, rawBudget)}/दिन बजट के अनुसार 1 कैंपेन, 1 एड सेट और 3 अलग क्रिएटिव (कुल 3 एड) तैयार किए गए हैं।`
        : `Using ${formatMoney(currency, rawBudget)}/day in a focused structure: 1 Campaign, 1 Ad Set, and 3 distinct Ad Creatives (3 Ads total).`;

  return {
    tier,
    tierLabel,
    totalCampaigns: campaigns.length,
    totalAdSets,
    totalAds,
    adsPerAdSet: 3,
    dailyBudget: rawBudget,
    currency,
    recommendationReason,
    campaigns,
  };
}

export function buildProSetupExportText(
  business: BusinessProfile,
  structure: ProStructurePlan
): string {
  const lines: string[] = [
    `=== ADPILOT PRO META ADS SETUP BLUEPRINT ===`,
    `Business: ${business.companyName || business.facebookPageName}`,
    `Where to go FIRST: https://adsmanager.facebook.com/`,
    `Structure: ${structure.totalCampaigns} Campaign(s) | ${structure.totalAdSets} Ad Set(s) | ${structure.totalAds} Ads (3 distinct creatives per Ad Set)`,
    `Total Daily Budget: ${formatMoney(structure.currency, structure.dailyBudget)}/day`,
    ``,
  ];

  structure.campaigns.forEach((cmp, ci) => {
    lines.push(`--------------------------------------------------`);
    lines.push(`CAMPAIGN ${ci + 1}: ${cmp.campaignName}`);
    lines.push(`Phase: ${cmp.phase} | Objective: ${cmp.objective} | Buying Type: ${cmp.buyingType}`);
    lines.push(`Budget Strategy: ${cmp.budgetStrategy} | Daily Total: ${cmp.totalDailyBudgetLabel}`);
    lines.push(`Special Ad Category: ${cmp.specialAdCategory}`);
    lines.push(`Bid Strategy: ${cmp.bidStrategy}`);

    cmp.adSets.forEach((as, ai) => {
      lines.push(``);
      lines.push(`  AD SET ${ci + 1}.${ai + 1}: ${as.adSetName}`);
      lines.push(`  Audience Type: ${as.audienceType} | Daily Budget: ${as.dailyBudgetLabel}`);
      lines.push(`  Conversion Location: ${as.conversionLocation} | Performance Goal: ${as.performanceGoal}`);
      lines.push(`  Locations: ${as.locations.join(', ')} | Age: ${as.ageMin}-${as.ageMax} | Gender: ${as.gender}`);
      if (as.includeCustomAudience) lines.push(`  Include Custom Audience: ${as.includeCustomAudience}`);
      lines.push(`  Exclude Custom Audience: ${as.excludeCustomAudience}`);
      if (as.interests.length > 0) lines.push(`  Detailed Targeting Interests: ${as.interests.join(', ')}`);
      lines.push(`  Placements: ${as.placements}`);

      as.ads.forEach((ad, adi) => {
        lines.push(``);
        lines.push(`    AD ${ci + 1}.${ai + 1}.${adi + 1}: ${ad.adName} (${ad.formatBadge} - ${ad.aspectRatio})`);
        lines.push(`    Concept Role: ${ad.conceptRole}`);
        lines.push(`    Primary Text: ${ad.primaryText}`);
        lines.push(`    Headline: ${ad.headline}`);
        lines.push(`    Description: ${ad.description}`);
        lines.push(`    CTA: ${ad.callToAction}`);
        lines.push(`    Visual Hook: ${ad.visualHook}`);
      });
    });
    lines.push(``);
  });

  return lines.join('\n');
}
