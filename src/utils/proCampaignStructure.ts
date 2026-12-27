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

  const campaigns: ProCampaignNode[] = [];

  if (tier === 'starter') {
    const b1 = Math.round(rawBudget * 0.6);
    const b2 = Math.max(rawBudget - b1, 1);
    campaigns.push({
      id: 'cmp_cold_test',
      campaignName: `${brandSlug}_COLD_Testing_${obj}_${currency}${rawBudget}`,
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
          ? 'শুরুর বাজেট কম হওয়ায় ১টি ABO টেস্টিং ক্যাম্পেইনে ২টি অ্যাড সেট এবং প্রতিটি অ্যাড সেটে ৩টি করে ভিন্ন অ্যাড (মোট ৬টি অ্যাড) চালানো সবচেয়ে নিরাপদ ও কার্যকর।'
          : 'With a starter daily budget, running 1 ABO Testing campaign with 2 Ad Sets × 3 distinct Ads (6 Ads total) avoids spreading spend too thin while still testing winners properly.',
      adSets: [
        {
          id: 'adset_broad',
          adSetName: `${brandSlug}_AS01_Broad_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
          audienceType: 'Broad Advantage+',
          dailyBudgetAmount: b1,
          dailyBudgetLabel: `${formatMoney(currency, b1)}/day`,
          conversionLocation: plan.adSetStep.conversionLocation,
          performanceGoal: plan.adSetStep.performanceGoal,
          locations: baseLocations,
          ageMin: plan.adSetStep.ageMin,
          ageMax: plan.adSetStep.ageMax,
          gender: plan.adSetStep.gender,
          targetingNote: 'Leave Detailed Targeting EMPTY — let Meta Andromeda match buyers from your 3 creative angles.',
          interests: [],
          excludeCustomAudience: exclusionAudience,
          placements: 'Advantage+ placements (Recommended)',
          ads: buildThreeAds('AS01_Broad'),
        },
        {
          id: 'adset_interest',
          adSetName: `${brandSlug}_AS02_Interest_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
          audienceType: 'Core Interest Stack',
          dailyBudgetAmount: b2,
          dailyBudgetLabel: `${formatMoney(currency, b2)}/day`,
          conversionLocation: plan.adSetStep.conversionLocation,
          performanceGoal: plan.adSetStep.performanceGoal,
          locations: baseLocations,
          ageMin: plan.adSetStep.ageMin,
          ageMax: plan.adSetStep.ageMax,
          gender: plan.adSetStep.gender,
          targetingNote: 'Stack focused buyer interests to compare against Broad after 5–7 days.',
          interests: baseInterests,
          excludeCustomAudience: exclusionAudience,
          placements: 'Advantage+ placements (Recommended)',
          ads: buildThreeAds('AS02_Int'),
        },
      ],
    });
  } else if (tier === 'growth') {
    const retargetBudget = Math.round(rawBudget * 0.25);
    const coldBudget = Math.max(rawBudget - retargetBudget, 1);
    const coldA = Math.round(coldBudget * 0.5);
    const coldB = Math.max(coldBudget - coldA, 1);

    campaigns.push(
      {
        id: 'cmp_cold_test',
        campaignName: `${brandSlug}_COLD_Testing_${obj}_${currency}${coldBudget}`,
        phase: 'Cold Testing (ABO)',
        objective: obj,
        buyingType: plan.objectiveStep.buyingType,
        budgetStrategy: 'Ad set budget (ABO)',
        totalDailyBudget: coldBudget,
        totalDailyBudgetLabel: `${formatMoney(currency, coldBudget)}/day`,
        bidStrategy: 'Highest volume',
        specialAdCategory: plan.campaignStep.specialAdCategory || 'None (Leave unchecked)',
        whyThisCampaign:
          lang === 'bn'
            ? 'নতুন ক্রেতা খোঁজার জন্য ৭৫% বাজেট ২টি আলাদা অ্যাড সেটে (Broad + Interest) ভাগ করা হয়েছে, প্রতিটিতে ৩টি ভিন্ন কনসেপ্টের অ্যাড।'
            : '75% of daily budget tests Cold audiences across 2 Ad Sets (Broad vs Core Interests), each with 3 distinct creative concepts.',
        adSets: [
          {
            id: 'adset_broad',
            adSetName: `${brandSlug}_AS01_Broad_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
            audienceType: 'Broad Advantage+',
            dailyBudgetAmount: coldA,
            dailyBudgetLabel: `${formatMoney(currency, coldA)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Broad Advantage+ audience — let Meta AI find best converters using your 3 creatives.',
            interests: [],
            excludeCustomAudience: `${warmAudience}, ${exclusionAudience}`,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS01_Broad'),
          },
          {
            id: 'adset_interest',
            adSetName: `${brandSlug}_AS02_Interest_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
            audienceType: 'Core Interest Stack',
            dailyBudgetAmount: coldB,
            dailyBudgetLabel: `${formatMoney(currency, coldB)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Focused interest stack to validate high-intent buyer segments.',
            interests: baseInterests,
            excludeCustomAudience: `${warmAudience}, ${exclusionAudience}`,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS02_Int'),
          },
        ],
      },
      {
        id: 'cmp_retarget',
        campaignName: `${brandSlug}_RETARGET_Warm30d_${obj}_${currency}${retargetBudget}`,
        phase: 'Warm Retargeting (ABO)',
        objective: obj,
        buyingType: plan.objectiveStep.buyingType,
        budgetStrategy: 'Ad set budget (ABO)',
        totalDailyBudget: retargetBudget,
        totalDailyBudgetLabel: `${formatMoney(currency, retargetBudget)}/day`,
        bidStrategy: 'Highest volume',
        specialAdCategory: plan.campaignStep.specialAdCategory || 'None (Leave unchecked)',
        whyThisCampaign:
          lang === 'bn'
            ? 'যারা ভিডিও দেখেছে বা পেজে মেসেজ/এঙ্গেজ করেও কিনেনি, তাদেরকে ২৫% বাজেটে রিটার্গেট করে সবচেয়ে কম খরচে কনভার্ট করার জন্য আলাদা ক্যাম্পেইন।'
            : '25% of budget recaptures warm engagers, 50% video viewers, and unanswered leads at a much lower Cost Per Result.',
        adSets: [
          {
            id: 'adset_warm',
            adSetName: `${brandSlug}_AS03_WarmRetarget_30d_${locSlug}`,
            audienceType: 'Warm Retargeting 30d',
            dailyBudgetAmount: retargetBudget,
            dailyBudgetLabel: `${formatMoney(currency, retargetBudget)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Target ONLY your Custom Audience (Page/IG Engagers + Video Viewers 50% last 30 days).',
            interests: [],
            includeCustomAudience: warmAudience,
            excludeCustomAudience: exclusionAudience,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS03_Warm'),
          },
        ],
      }
    );
  } else {
    const retargetBudget = Math.round(rawBudget * 0.2);
    const coldBudget = Math.max(rawBudget - retargetBudget, 1);
    const perCold = Math.round(coldBudget / 3);
    const coldLast = Math.max(coldBudget - perCold * 2, 1);

    campaigns.push(
      {
        id: 'cmp_cold_scale',
        campaignName: `${brandSlug}_COLD_ProTesting_${obj}_${currency}${coldBudget}`,
        phase: 'Cold Testing (ABO)',
        objective: obj,
        buyingType: plan.objectiveStep.buyingType,
        budgetStrategy: 'Ad set budget (ABO)',
        totalDailyBudget: coldBudget,
        totalDailyBudgetLabel: `${formatMoney(currency, coldBudget)}/day`,
        bidStrategy: 'Highest volume',
        specialAdCategory: plan.campaignStep.specialAdCategory || 'None (Leave unchecked)',
        whyThisCampaign:
          lang === 'bn'
            ? 'বড় বাজেটে প্রফেশনাল মিডিয়া বায়াররা Broad, Interest Stack ও Lookalike 1%—এই ৩টি আলাদা অ্যাড সেটে (প্রতিটিতে ৩টি ক্রিয়েটিভ = ৯টি অ্যাড) টেস্ট করে উইনার স্কেল করে।'
            : 'Professional media buyers split scale budgets across Broad, Interest Stack, and Lookalike 1% (3 Ad Sets × 3 Ads = 9 Cold Ads) to find scalable winners fast.',
        adSets: [
          {
            id: 'adset_broad',
            adSetName: `${brandSlug}_AS01_Broad_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
            audienceType: 'Broad Advantage+',
            dailyBudgetAmount: perCold,
            dailyBudgetLabel: `${formatMoney(currency, perCold)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Pure Broad Advantage+ — widest scale potential.',
            interests: [],
            excludeCustomAudience: `${warmAudience}, ${exclusionAudience}`,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS01_Broad'),
          },
          {
            id: 'adset_interest',
            adSetName: `${brandSlug}_AS02_Interest_${locSlug}_${plan.adSetStep.ageMin}-${plan.adSetStep.ageMax}`,
            audienceType: 'Core Interest Stack',
            dailyBudgetAmount: perCold,
            dailyBudgetLabel: `${formatMoney(currency, perCold)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Tight interest stack tailored to your core buyers.',
            interests: baseInterests,
            excludeCustomAudience: `${warmAudience}, ${exclusionAudience}`,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS02_Int'),
          },
          {
            id: 'adset_lal',
            adSetName: `${brandSlug}_AS03_Lookalike1pct_${locSlug}`,
            audienceType: 'Lookalike 1%',
            dailyBudgetAmount: coldLast,
            dailyBudgetLabel: `${formatMoney(currency, coldLast)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: '1% Lookalike built from your warm engagers / past leads.',
            interests: [],
            includeCustomAudience: lalAudience,
            excludeCustomAudience: `${warmAudience}, ${exclusionAudience}`,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS03_LAL'),
          },
        ],
      },
      {
        id: 'cmp_retarget',
        campaignName: `${brandSlug}_RETARGET_Warm30d_${obj}_${currency}${retargetBudget}`,
        phase: 'Warm Retargeting (ABO)',
        objective: obj,
        buyingType: plan.objectiveStep.buyingType,
        budgetStrategy: 'Ad set budget (ABO)',
        totalDailyBudget: retargetBudget,
        totalDailyBudgetLabel: `${formatMoney(currency, retargetBudget)}/day`,
        bidStrategy: 'Highest volume',
        specialAdCategory: plan.campaignStep.specialAdCategory || 'None (Leave unchecked)',
        whyThisCampaign:
          lang === 'bn'
            ? '২০% বাজেটে আলাদা রিটার্গেটিং ক্যাম্পেইন চালু রাখলে যারা আগে ক্লিক/ভিডিও দেখেছে তাদেরকে অফার ও রিভিউ দেখিয়ে বেশি ROI পাওয়া যায়।'
            : '20% dedicated retargeting budget converts warm viewers and message drop-offs with proof & urgency ads.',
        adSets: [
          {
            id: 'adset_warm',
            adSetName: `${brandSlug}_AS04_WarmRetarget_30d_${locSlug}`,
            audienceType: 'Warm Retargeting 30d',
            dailyBudgetAmount: retargetBudget,
            dailyBudgetLabel: `${formatMoney(currency, retargetBudget)}/day`,
            conversionLocation: plan.adSetStep.conversionLocation,
            performanceGoal: plan.adSetStep.performanceGoal,
            locations: baseLocations,
            ageMin: plan.adSetStep.ageMin,
            ageMax: plan.adSetStep.ageMax,
            gender: plan.adSetStep.gender,
            targetingNote: 'Target warm Page/IG engagers + 50% Video Viewers (last 30 days).',
            interests: [],
            includeCustomAudience: warmAudience,
            excludeCustomAudience: exclusionAudience,
            placements: 'Advantage+ placements (Recommended)',
            ads: buildThreeAds('AS04_Warm'),
          },
        ],
      }
    );
  }

  const totalAdSets = campaigns.reduce((acc, c) => acc + c.adSets.length, 0);
  const totalAds = campaigns.reduce(
    (acc, c) => acc + c.adSets.reduce((a2, as) => a2 + as.ads.length, 0),
    0
  );

  const tierLabel =
    tier === 'starter'
      ? lang === 'bn'
        ? 'প্রো স্টার্টার সেটআপ'
        : 'Pro Starter Setup'
      : tier === 'growth'
        ? lang === 'bn'
          ? 'প্রো গ্রোথ + রিটার্গেট সেটআপ'
          : 'Pro Growth + Retarget Setup'
        : lang === 'bn'
          ? 'প্রো স্কেলিং সেটআপ (Full Funnel)'
          : 'Pro Full-Funnel Scale Setup';

  const recommendationReason =
    lang === 'bn'
      ? `আপনার দৈনিক বাজেট ${formatMoney(currency, rawBudget)} অনুযায়ী প্রফেশনাল মিডিয়া বায়ার স্ট্যান্ডার্ডে ${campaigns.length}টি ক্যাম্পেইন, ${totalAdSets}টি অ্যাড সেট এবং প্রতিটি অ্যাড সেটে ৩টি ভিন্ন ক্রিয়েটিভ কনসেপ্ট (মোট ${totalAds}টি অ্যাড) সাজানো হয়েছে।`
      : `Based on your ${formatMoney(currency, rawBudget)}/day budget, this professional structure uses ${campaigns.length} Campaign${campaigns.length > 1 ? 's' : ''}, ${totalAdSets} Ad Sets, and 3 distinct creative angles per Ad Set (${totalAds} Ads total).`;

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
