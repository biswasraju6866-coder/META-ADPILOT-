import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Info,
  Layers,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  BusinessProfile,
  CampaignPlan,
  GuideLanguage,
  MetaValueRule,
  MetaValueRuleSet,
  ValueRuleCriteriaType,
} from '../types/campaign';
import { tr } from '../data/presets';

interface ValueRulesModalProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  initialRuleSet?: MetaValueRuleSet;
  onClose: () => void;
  onSave: (ruleSet: MetaValueRuleSet) => void;
}

type CriteriaCategory = '' | 'Audience' | 'Placement';

interface AudienceOptionDef {
  type: Exclude<ValueRuleCriteriaType, '' | 'Placement' | 'Device operating system' | 'Mobile placement'>;
  desc: string;
}

const AUDIENCE_CRITERIA_DEFS: AudienceOptionDef[] = [
  { type: 'Age', desc: 'Choose from specific age ranges.' },
  { type: 'Gender', desc: 'Choose men or women.' },
  { type: 'Device platform', desc: 'Choose desktop or mobile.' },
  { type: 'Mobile operating system', desc: 'Choose iOS or Android.' },
  {
    type: 'Location',
    desc: 'Choose specific towns/cities, countries, regions/states, Designated Market Areas (DMAs) or Comscore markets.',
  },
  {
    type: 'Audience labels',
    desc: 'Choose new audiences or custom audiences that you labelled.',
  },
];

const PLACEMENT_GROUPS: { group: string; items: string[] }[] = [
  {
    group: 'Facebook',
    items: ['Facebook Feed', 'Facebook Stories', 'Facebook Reels'],
  },
  {
    group: 'Instagram',
    items: ['Instagram Feed', 'Instagram Stories', 'Instagram Reels'],
  },
  {
    group: 'Others',
    items: ['Audience Network'],
  },
];

export function normalizeCriteriaType(type: ValueRuleCriteriaType): ValueRuleCriteriaType {
  if (type === 'Device operating system') return 'Mobile operating system';
  if (type === 'Mobile placement') return 'Placement';
  return type;
}

function getCategoryForCriteriaType(type: ValueRuleCriteriaType): CriteriaCategory {
  const norm = normalizeCriteriaType(type);
  if (!norm) return '';
  if (norm === 'Placement') return 'Placement';
  return 'Audience';
}

export function isEmploymentCampaign(business: BusinessProfile, plan: CampaignPlan): boolean {
  const hay = `${business.companyName} ${business.productOrService} ${business.targetAudience} ${plan.campaignStep.specialAdCategory}`.toLowerCase();
  return /(employment|job|jobs|hiring|recruit|vacancy|career|fresher|চাকরি|জব|নিয়োগ|नौकरी|भर्ती)/i.test(
    hay
  );
}

function getRecommendedAgeBracket(ageMin: number): string {
  if (ageMin >= 55) return '55–64';
  if (ageMin >= 45) return '45–54';
  if (ageMin >= 35) return '35–44';
  if (ageMin >= 25) return '25–34';
  return '18–24';
}

export interface ValueRulesGuidanceSummary {
  verdictLevel: 'skip_first' | 'optional_light' | 'recommended';
  verdictTitle: string;
  verdictReason: string;
  isEmployment: boolean;
  whatToAdd: string[];
  whatNotToAdd: string[];
}

export function getValueRulesGuidance(
  business: BusinessProfile,
  plan: CampaignPlan,
  lang: GuideLanguage
): ValueRulesGuidanceSummary {
  const L = (bn: string, hi: string, en: string) => tr(lang, bn, hi, en);
  const employment = isEmploymentCampaign(business, plan);
  const budget = Number(business.dailyBudget || 0);
  const isSmallBudget =
    (business.currency === 'INR' && budget < 800) ||
    (business.currency === 'NPR' && budget < 1200) ||
    (business.currency === 'BDT' && budget < 1000) ||
    (business.currency === 'JPY' && budget < 2000) ||
    ((business.currency === 'USD' || business.currency === 'EUR') && budget < 15);
  const primaryLoc = plan.adSetStep.locations[0] || business.targetLocation || 'Primary city';
  const ageBracket = getRecommendedAgeBracket(plan.adSetStep.ageMin);

  const verdictLevel: ValueRulesGuidanceSummary['verdictLevel'] = isSmallBudget
    ? 'skip_first'
    : 'optional_light';

  const verdictTitle = isSmallBudget
    ? L(
        `সিদ্ধান্ত: ${business.currency} ${budget}/দিন নতুন ক্যাম্পেইনে প্রথম ৫–৭ দিন Value rules ছাড়াই (Show later) চালানো সবচেয়ে নিরাপদ`,
        `फैसला: ${business.currency} ${budget}/दिन नए कैंपेन में पहले 5–7 दिन Value rules खाली छोड़कर चलाना सबसे सुरक्षित है`,
        `Verdict: On a ${business.currency} ${budget}/day new campaign, skipping Value rules for the first 5–7 days is safest`
      )
    : L(
        'সিদ্ধান্ত: হালকা ১–২টি Value rule (+15%–20% / -25%) সেট করতে পারেন, তবে বড় বিড পরিবর্তন নয়',
        'फैसला: आप 1–2 हल्के Value rules (+15%–20% / -25%) लगा सकते हैं, पर बड़े बिड बदलाव से बचें',
        'Verdict: Optional 1–2 light Value rules (+15%–20% / -25%) can help prioritize higher-quality segments'
      );

  const verdictReason = isSmallBudget
    ? L(
        'কম বাজেটে শুরুতেই বিড বাড়ালে Meta-র Learning Phase ধীর হয়ে যায় এবং প্রতি মেসেজ/লিডের খরচ হঠাৎ বেড়ে যেতে পারে। ৫–৭ দিন চালানোর পর যে লোকেশন বা প্লেসমেন্ট থেকে আসল ক্রেতা আসছে, শুধু সেটার জন্য ১–২টি হালকা রুল যোগ করুন।',
        'कम बजट में शुरुआत में ही बिड बढ़ाने से Learning Phase धीमा होता है और Cost Per Lead बढ़ सकता है। 5–7 दिन डेटा आने के बाद ही 1–2 हल्के रूल जोड़ें।',
        'Adjusting bids aggressively on a tight budget slows Meta’s Learning Phase and can raise Cost Per Lead. Let Meta gather 5–7 days of real conversion data first, or only apply 1–2 light rules.'
      )
    : L(
        'আপনার বাজেট যথেষ্ট—তাই কম মানের প্লেসমেন্টে বিড কমিয়ে এবং মূল ক্রেতাদের জন্য সামান্য বিড বাড়িয়ে লিড কোয়ালিটি উন্নত করা যাবে।',
        'आपका बजट पर्याप्त है—कम क्वालिटी प्लेसमेंट पर बिड घटाकर और मुख्य खरीदारों पर हल्की बिड बढ़ाकर लीड क्वालिटी सुधारी जा सकती है।',
        'Your budget can support 1–2 targeted rules to steer delivery away from low-intent placements and toward proven buyers.'
      );

  const whatToAdd: string[] = employment
    ? [
        L(
          'Rule 1 (আগে রাখুন): Criteria type = "Placement" → "Audience Network" টিক দিন → "Decrease bid by 30%" (ফেক/ভুল ক্লিক কমাবে)।',
          'Rule 1 (ऊपर रखें): Criteria type = "Placement" → "Audience Network" चुनें → "Decrease bid by 30%"।',
          'Rule 1 (Place first): Criteria type = "Placement" → check "Audience Network" → "Decrease bid by 30%" to cut accidental clicks.'
        ),
        L(
          'Rule 2 (OR দিয়ে ঐচ্ছিক): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%" (সবচেয়ে সিরিয়াস আবেদনকারীরা ফিড থেকে আসে)।',
          'Rule 2 (OR के साथ वैकल्पिक): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%"।',
          'Rule 2 (Optional via OR): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%" where serious applicants convert best.'
        ),
        L(
          'Rule order টিপস: একাধিক রুল থাকলে যে রুলটি সবচেয়ে গুরুত্বপূর্ণ, "Change rule order" দিয়ে সেটিকে সবার উপরে (Rule 1) রাখুন—Meta শুধু প্রথম মিলে যাওয়া রুলটাই প্রয়োগ করে।',
          'Rule order टिप: मल्टीपल रूल में जो सबसे ज़रूरी है उसे "Change rule order" से सबसे ऊपर (Rule 1) रखें।',
          'Rule order tip: Use "Change rule order" to place your most important rule at #1 — Meta only applies the first matching rule.'
        ),
      ]
    : [
        L(
          `Rule 1 (সবার উপরে): Criteria type = "Audience" → "Location" (${primaryLoc}) + "Add criteria" → "Audience" → "Age" (${ageBracket}) → "Increase bid by 15%–20%"।`,
          `Rule 1 (सबसे ऊपर): Criteria type = "Audience" → "Location" (${primaryLoc}) + "Age" (${ageBracket}) → "Increase bid by 15%–20%"।`,
          `Rule 1 (Place #1): Criteria type = "Audience" → "Location" (${primaryLoc}) + "Add criteria" → "Age" (${ageBracket}) → "Increase bid by 15%–20%".`
        ),
        L(
          'Rule 2 (OR দিয়ে খরচ বাঁচাতে): Criteria type = "Placement" → "Audience Network" টিক দিন → "Decrease bid by 25%–30%"।',
          'Rule 2 (OR से बजट बचाने के लिए): Criteria type = "Placement" → "Audience Network" → "Decrease bid by 25%–30%"।',
          'Rule 2 (OR to save wasted spend): Criteria type = "Placement" → check "Audience Network" → "Decrease bid by 25%–30%".'
        ),
        L(
          'হাই-টিকিট প্রোডাক্ট/সার্ভিস হলে ৭ দিন পর ডেটা দেখে "Audience" → "Mobile operating system" → "iOS" (+15%) টেস্ট করতে পারেন।',
          'हाई-टिकट प्रोडक्ट/सर्विस में 7 दिन डेटा के बाद "Audience" → "Mobile operating system" → "iOS" (+15%) टेस्ट कर सकते हैं।',
          'For higher-ticket offers, after 7 days of data you can test "Audience" → "Mobile operating system" → "iOS" (+15%).'
        ),
      ];

  const whatNotToAdd: string[] = [
    L(
      'Meta-র ডিফল্ট "Increase bid by 50%" একদমই রাখবেন না! +50% দিলে CPM ও প্রতি মেসেজ/লিডের খরচ অকারণে অনেক বেড়ে যাবে—১৫%–২০% রাখুন।',
      'Meta का डिफ़ॉल्ट "Increase bid by 50%" बिल्कुल न छोड़ें! +50% से CPM और Cost Per Lead तेज़ी से बढ़ जाता है—15%–20% रखें।',
      'NEVER leave Meta’s default "Increase bid by 50%" — +50% spikes CPM unnecessarily. Lower it to 15%–20%.'
    ),
    ...(employment
      ? [
          L(
            'গুরুত্বপূর্ণ (জব/Employment পলিসি): "Age" বা "Gender" দিয়ে কখনোই Value Rule বানাবেন না—Meta-র Employment পলিসিতে এটি নিষিদ্ধ, অ্যাড রিজেক্ট হতে পারে।',
            'ज़रूरी (Job/Employment पॉलिसी): "Age" या "Gender" पर कभी Value Rule न लगाएं।',
            'CRITICAL (Employment Policy): Do NOT add "Age" or "Gender" Value Rules for job/hiring campaigns — Meta prohibits it.'
          ),
        ]
      : [
          L(
            'একসাথে ৫–১০টি রুল (Rule 1 থেকে Rule 10) বসাবেন না—কারণ একাধিক রুল মিললে Meta শুধু প্রথম রুলটাই নেয়। সর্বোচ্চ ১–২টি রুল রাখুন।',
            'एक साथ 5–10 रूल न जोड़ें—कई रूल मैच होने पर Meta सिर्फ पहला रूल लागू करता है। अधिकतम 1–2 रूल रखें।',
            'Do NOT stack 5–10 rules — Meta only applies the first matching rule in the list. Keep it to 1–2 crisp rules.'
          ),
        ]),
    L(
      'মূল Facebook/Instagram Feed-এ বড় বিড কাট (-60% থেকে -90%) করবেন না এবং "Untitled rule" ফাঁকা অবস্থায় "Create" চাপবেন না।',
      'मुख्य Facebook/Instagram Feed पर बड़ा बिड कट (-60% से -90%) न लगाएं और बिना क्राइटेरिया चुने रूल खाली न छोड़ें।',
      'Do NOT slash bids (-60% to -90%) on core Facebook/Instagram Feeds or leave rules incomplete.'
    ),
  ];

  return {
    verdictLevel,
    verdictTitle,
    verdictReason,
    isEmployment: employment,
    whatToAdd,
    whatNotToAdd,
  };
}

function getCriteriaValues(type: ValueRuleCriteriaType, locations: string[]): string[] {
  const normalized = normalizeCriteriaType(type);
  switch (normalized) {
    case 'Age':
      return ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];
    case 'Gender':
      return ['Men', 'Women'];
    case 'Device platform':
      return ['Mobile', 'Desktop'];
    case 'Location': {
      const cleaned = locations.map((l) => l.trim()).filter(Boolean);
      const defaults = ['Primary target city', 'Surrounding suburbs', 'Rest of state / region'];
      return Array.from(new Set([...cleaned, ...defaults]));
    }
    case 'Mobile operating system':
      return ['iOS', 'Android'];
    case 'Audience labels':
      return ['Existing customers', 'Website visitors', 'High-intent leads', 'Lookalike buyers'];
    case 'Placement':
      return PLACEMENT_GROUPS.flatMap((g) => g.items);
    default:
      return [];
  }
}

function createMetaBlankRule(index: number): MetaValueRule {
  return {
    id: `vr_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    criteria: [{ type: '', value: '' }],
    bidAdjustmentDirection: 'increase',
    bidAdjustmentPercent: 50,
  };
}

function getDisplayRuleTitle(rule: MetaValueRule, index: number): string {
  if (rule.name.trim()) return rule.name.trim();
  const filledCriteria = rule.criteria.filter((c) => c.type && c.value);
  if (filledCriteria.length > 0) {
    return filledCriteria.map((c) => `${normalizeCriteriaType(c.type)}: ${c.value}`).join(' + ');
  }
  return index === 0 ? 'Untitled rule' : `Untitled rule (${index})`;
}

function isRuleComplete(rule: MetaValueRule): boolean {
  return (
    rule.criteria.length >= 1 &&
    rule.criteria.every((c) => c.type !== '' && c.value.trim().length > 0) &&
    rule.bidAdjustmentPercent >= 1
  );
}

export function buildRecommendedValueRuleSet(
  business: BusinessProfile,
  plan: CampaignPlan
): MetaValueRuleSet {
  const employment = isEmploymentCampaign(business, plan);
  const primaryLoc = plan.adSetStep.locations[0] || business.targetLocation || 'Primary target city';
  const companySlug = (business.companyName || 'Brand').replace(/\s+/g, '').slice(0, 16);
  const ageBracket = getRecommendedAgeBracket(plan.adSetStep.ageMin);

  if (employment) {
    return {
      ruleSetName: `${companySlug}_Placement_SafeRules`,
      rules: [
        {
          id: `vr_preset_1_${Date.now()}`,
          name: 'Cut Audience Network Waste',
          criteria: [{ type: 'Placement', value: 'Audience Network' }],
          bidAdjustmentDirection: 'decrease',
          bidAdjustmentPercent: 30,
        },
        {
          id: `vr_preset_2_${Date.now()}`,
          name: 'Prioritize Facebook Feed',
          criteria: [{ type: 'Placement', value: 'Facebook Feed' }],
          bidAdjustmentDirection: 'increase',
          bidAdjustmentPercent: 15,
        },
      ],
    };
  }

  return {
    ruleSetName: `${companySlug}_HighIntent_ValueRules`,
    rules: [
      {
        id: `vr_preset_1_${Date.now()}`,
        name: `Core Buyers (${primaryLoc}, ${ageBracket})`,
        criteria: [
          { type: 'Location', value: primaryLoc },
          { type: 'Age', value: ageBracket },
        ],
        bidAdjustmentDirection: 'increase',
        bidAdjustmentPercent: 20,
      },
      {
        id: `vr_preset_2_${Date.now()}`,
        name: 'Reduce Audience Network Waste',
        criteria: [{ type: 'Placement', value: 'Audience Network' }],
        bidAdjustmentDirection: 'decrease',
        bidAdjustmentPercent: 30,
      },
    ],
  };
}

export function ValueRulesModal({
  business,
  plan,
  guideLanguage,
  initialRuleSet,
  onClose,
  onSave,
}: ValueRulesModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const locations = plan.adSetStep.locations;
  const advice = getValueRulesGuidance(business, plan, guideLanguage);

  const hasSavedRules = Boolean(initialRuleSet && initialRuleSet.rules.length > 0);
  const normalizedInitialRules: MetaValueRule[] = hasSavedRules
    ? initialRuleSet!.rules.map((r) => ({
        ...r,
        criteria: r.criteria.map((c) => ({
          type: normalizeCriteriaType(c.type),
          value: c.value,
        })),
      }))
    : [createMetaBlankRule(0)];

  // Meta's exact 2-step flow: Step 1 = Intro Consent Modal ("I understand..."), Step 2 = Rule Builder
  const [stage, setStage] = useState<'intro' | 'builder'>(hasSavedRules ? 'builder' : 'intro');
  const [understoodTerms, setUnderstoodTerms] = useState<boolean>(hasSavedRules);

  const [ruleSetName, setRuleSetName] = useState<string>(initialRuleSet?.ruleSetName || '');
  const [rules, setRules] = useState<MetaValueRule[]>(normalizedInitialRules);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(
    normalizedInitialRules[0]?.id ?? null
  );
  // Tracks which criteria row explicitly picked "Audience" vs "Placement" before choosing a sub-option
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, CriteriaCategory>>({});
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [isReordering, setIsReordering] = useState(false);
  const [showAboutTooltip, setShowAboutTooltip] = useState(false);
  const [showMultipleRulesHelp, setShowMultipleRulesHelp] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyValue = async (key: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = clean;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const formatRuleSummary = (rule: MetaValueRule, idx: number) => {
    const title = getDisplayRuleTitle(rule, idx);
    const conds = rule.criteria
      .filter((c) => c.type && c.value)
      .map((c) => `${normalizeCriteriaType(c.type)}: ${c.value}`)
      .join(' AND ');
    const action = `${
      rule.bidAdjustmentDirection === 'increase' ? 'Increase bid by' : 'Decrease bid by'
    } ${rule.bidAdjustmentPercent}%`;
    return `Rule ${idx + 1}: ${title}\n${conds ? `Criteria: ${conds}\n` : ''}Bid: ${action}`;
  };

  const rowKey = (ruleId: string, cIdx: number) => `${ruleId}:${cIdx}`;

  const getRowCategory = (ruleId: string, cIdx: number, type: ValueRuleCriteriaType): CriteriaCategory => {
    const k = rowKey(ruleId, cIdx);
    if (categoryOverrides[k] !== undefined) return categoryOverrides[k];
    return getCategoryForCriteriaType(type);
  };

  const updateRule = (id: string, patch: Partial<MetaValueRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const selectCriteriaCategory = (ruleId: string, cIdx: number, cat: CriteriaCategory) => {
    const k = rowKey(ruleId, cIdx);
    setCategoryOverrides((prev) => ({ ...prev, [k]: cat }));
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const nextCriteria = r.criteria.map((c, idx) => {
          if (idx !== cIdx) return c;
          if (cat === 'Placement') {
            return { type: 'Placement' as ValueRuleCriteriaType, value: '' };
          }
          return { type: '' as ValueRuleCriteriaType, value: '' };
        });
        return { ...r, criteria: nextCriteria };
      })
    );
    // Open the second dropdown immediately like Meta does!
    if (cat === 'Audience') {
      setOpenMenuKey(`${k}:aud`);
    } else if (cat === 'Placement') {
      setOpenMenuKey(`${k}:plc`);
    } else {
      setOpenMenuKey(null);
    }
  };

  const selectAudienceType = (ruleId: string, cIdx: number, nextType: ValueRuleCriteriaType) => {
    const opts = getCriteriaValues(nextType, locations);
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const nextCriteria = r.criteria.map((c, idx) => {
          if (idx !== cIdx) return c;
          return { type: nextType, value: opts[0] || '' };
        });
        return { ...r, criteria: nextCriteria };
      })
    );
    setOpenMenuKey(null);
  };

  const togglePlacementItem = (ruleId: string, cIdx: number, item: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const nextCriteria = r.criteria.map((c, idx) => {
          if (idx !== cIdx) return c;
          const currentList = c.value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const exists = currentList.includes(item);
          const updated = exists
            ? currentList.filter((x) => x !== item)
            : [...currentList, item];
          return { type: 'Placement' as ValueRuleCriteriaType, value: updated.join(', ') };
        });
        return { ...r, criteria: nextCriteria };
      })
    );
  };

  const updateCriterionValue = (ruleId: string, cIdx: number, nextValue: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        return {
          ...r,
          criteria: r.criteria.map((c, idx) => (idx === cIdx ? { ...c, value: nextValue } : c)),
        };
      })
    );
  };

  const addCriterion = (ruleId: string) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId || r.criteria.length >= 2) return r;
        return {
          ...r,
          criteria: [...r.criteria, { type: '', value: '' }],
        };
      })
    );
  };

  const removeCriterion = (ruleId: string, cIdx: number) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId || r.criteria.length <= 1) return r;
        return { ...r, criteria: r.criteria.filter((_, idx) => idx !== cIdx) };
      })
    );
    setOpenMenuKey(null);
  };

  const addRule = () => {
    if (rules.length >= 10) return;
    const nextRule = createMetaBlankRule(rules.length);
    setRules((prev) => [...prev, nextRule]);
    setExpandedRuleId(nextRule.id);
    setIsReordering(false);
  };

  const removeRule = (ruleId: string) => {
    if (rules.length <= 1) return;
    setRules((prev) => {
      const next = prev.filter((r) => r.id !== ruleId);
      if (expandedRuleId === ruleId) {
        setExpandedRuleId(next[0]?.id ?? null);
      }
      if (next.length < 2) {
        setIsReordering(false);
      }
      return next;
    });
  };

  const moveRule = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rules.length) return;
    setRules((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const applyRecommendedPreset = () => {
    const preset = buildRecommendedValueRuleSet(business, plan);
    setUnderstoodTerms(true);
    setStage('builder');
    setRuleSetName(preset.ruleSetName);
    setRules(preset.rules);
    setCategoryOverrides({});
    setOpenMenuKey(null);
    setExpandedRuleId(preset.rules[0]?.id ?? null);
    setIsReordering(false);
  };

  const resetToMetaBlank = () => {
    const blank = createMetaBlankRule(0);
    setRuleSetName('');
    setRules([blank]);
    setCategoryOverrides({});
    setOpenMenuKey(null);
    setExpandedRuleId(blank.id);
    setIsReordering(false);
  };

  const canSave =
    ruleSetName.trim().length > 0 && rules.length > 0 && rules.every(isRuleComplete);

  const handleSave = () => {
    if (!canSave) return;
    onSave({
      ruleSetName: ruleSetName.trim(),
      rules: rules.map((r, idx) => ({
        ...r,
        name: getDisplayRuleTitle(r, idx),
      })),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="value-rules-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B3C96]/80 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="grid max-h-[92vh] w-full max-w-[1060px] grid-cols-1 overflow-hidden rounded-xl border border-[#38BDF8]/35 shadow-[0_28px_72px_rgba(0,0,0,0.68)] lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Exact 1:1 Meta 2-Stage Value Rules Flow */}
        <div className="flex max-h-[92vh] flex-col bg-white text-[#1C1E21] lg:col-span-7">
          {stage === 'intro' ? (
            /* ==================== STAGE 1: EXACT META INTRO GATE ==================== */
            <div className="flex h-full flex-col overflow-y-auto">
              {/* Top Close Button + Hero Banner replicating Meta's illustration card */}
              <div className="relative bg-gradient-to-br from-[#9C658B] via-[#B488C4] to-[#E29AC2] px-6 pt-6 pb-5 text-white">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Value rules"
                  className="absolute top-3 right-3 rounded-full bg-black/15 p-1.5 text-white transition-colors hover:bg-black/25"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="mx-auto flex max-w-sm flex-col items-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/40 bg-white/20 shadow-lg backdrop-blur-xs">
                    <Sparkles className="h-8 w-8 text-[#FDE047]" />
                  </div>
                  <span className="mt-2 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase">
                    Meta Ads Manager · Step 1 of 2
                  </span>
                </div>
              </div>

              <div className="flex-1 space-y-4 px-6 py-5">
                <div>
                  <h2
                    id="value-rules-modal-title"
                    className="text-[18px] font-extrabold leading-snug text-[#1C1E21]"
                  >
                    Reach your preferred audiences using value rules
                  </h2>
                  <p className="mt-1 text-[13px] leading-snug text-[#606770]">
                    Increase your bid on audiences that are worth more to your business. For example,
                    you can bid more for Android users.
                  </p>
                </div>

                {/* Exact 3 Meta Bullet Highlights */}
                <div className="space-y-3 rounded-xl border border-[#E4E6EB] bg-[#F8FAFC] p-4">
                  <div className="flex items-start gap-3">
                    <Target className="mt-0.5 h-5 w-5 shrink-0 text-[#1C1E21]" />
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">
                        Get more of the outcomes that you want
                      </div>
                      <p className="text-[12px] text-[#606770]">
                        Focus your budget on audiences using age, gender, location and mobile
                        operating system.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Crosshair className="mt-0.5 h-5 w-5 shrink-0 text-[#1C1E21]" />
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">
                        Optimise for all types of goals
                      </div>
                      <p className="text-[12px] text-[#606770]">
                        Ideal for long-term or strategic goals, including lifetime value or delayed
                        conversions.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#1C1E21]" />
                    <div>
                      <div className="text-[13px] font-bold text-[#1C1E21]">
                        See better results with a single ad set
                      </div>
                      <p className="text-[12px] text-[#606770]">
                        Reach more of your preferred audiences without setting up multiple ad sets.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Exact Meta Consent Checkbox with Blinking Pointer */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label
                      className={`flex flex-1 cursor-pointer items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[13px] font-medium text-[#1C1E21] transition-all ${
                        !understoodTerms
                          ? 'meta-blink-target border-[#0B5BFF] bg-[#EFF6FF] ring-2 ring-[#38BDF8]/50'
                          : 'border-[#16A34A]/50 bg-[#F0FDF4]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={understoodTerms}
                        onChange={(e) => setUnderstoodTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#0866FF]"
                      />
                      <span>
                        I understand that my overall cost per result may increase when using value
                        rules.
                      </span>
                    </label>
                    {!understoodTerms && (
                      <span className="meta-blink-pointer shrink-0 rounded-full bg-[#F59E0B] px-2.5 py-1 text-[10px] font-extrabold text-[#0F172A] shadow-sm">
                        {L('← ১. টিক দিন', '← 1. टिक करें', '← 1. Check')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#606770]">
                    {L(
                      'আসল Meta-তে "Create a rule set" চালু করতে আগে এই "I understand..." বক্সে টিক দিতেই হয়।',
                      'असली Meta में "Create a rule set" चालू करने के लिए पहले इस बॉक्स पर टिक करना ज़रूरी है।',
                      'In real Meta Ads Manager, you must check "I understand..." before "Create a rule set" activates.'
                    )}
                  </p>
                </div>
              </div>

              {/* Exact Meta Intro Footer: Show later | Create a rule set */}
              <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] bg-white px-6 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-[#CCD0D5] bg-white px-4 py-1.5 text-[13px] font-semibold text-[#1C1E21] hover:bg-[#F5F6F7]"
                >
                  Show later
                </button>
                <div className="inline-flex items-center gap-2">
                  {understoodTerms && (
                    <span className="meta-blink-pointer rounded-full bg-gradient-to-r from-[#0B5BFF] to-[#0EA5E9] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                      {L('২. ক্লিক করুন →', '2. क्लिक करें →', '2. Click →')}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!understoodTerms}
                    onClick={() => setStage('builder')}
                    className={`rounded-md px-4 py-1.5 text-[13px] font-semibold text-white transition-all ${
                      understoodTerms
                        ? 'meta-blink-target bg-[#0866FF] ring-2 ring-[#38BDF8]/55 hover:bg-[#0055D4]'
                        : 'cursor-not-allowed bg-[#AAC9FF]'
                    }`}
                  >
                    Create a rule set
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ==================== STAGE 2: EXACT META RULE BUILDER ==================== */
            <>
              {/* Exact Meta Header */}
              <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      id="value-rules-modal-title"
                      className="text-[17px] font-bold leading-snug text-[#1C1E21]"
                    >
                      Value rules
                    </h2>
                    <button
                      type="button"
                      onClick={() => setStage('intro')}
                      className="rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#334155] hover:bg-[#E2E8F0]"
                    >
                      ← {L('I understand পেজ দেখুন', 'Intro पेज देखें', 'View intro')}
                    </button>
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-[#606770]">
                    Prioritise the audiences, placements and other factors that matter most to your
                    business by adjusting bids for them.{' '}
                    <button
                      type="button"
                      onClick={() => setShowAboutTooltip((v) => !v)}
                      className="font-medium text-[#0866FF] hover:underline"
                    >
                      About value rules
                    </button>
                  </p>
                  {showAboutTooltip && (
                    <div className="mt-2 rounded-md border border-[#CCD0D5] bg-[#F5F6F7] px-3 py-2 text-[12px] leading-relaxed text-[#1C1E21]">
                      {L(
                        'প্রথমে "Select criteria type" থেকে Audience অথবা Placement বেছে নিন। Audience নিলে Age, Gender, Device platform, Mobile OS, Location ও Audience labels পাবেন; আর Placement নিলে Facebook/Instagram Feed, Stories, Reels ও Audience Network পাবেন।',
                        'पहले "Select criteria type" से Audience या Placement चुनें — फिर सही सब-ऑप्शन चुनकर बिड एडजस्ट करें।',
                        'First pick Audience or Placement under "Select criteria type". Then pick specific audience dimensions or placement checkboxes.'
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Value rules"
                  className="rounded-full p-1.5 text-[#606770] transition-colors hover:bg-[#F0F2F5] hover:text-[#1C1E21]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable Exact Meta Rules Body */}
              <div className="left-scrollbar left-scrollbar-thin flex-1 space-y-3 overflow-y-auto px-6 py-2">
                <div>
                  {rules.map((rule, ruleIdx) => {
                    const isOpen = expandedRuleId === rule.id && !isReordering;
                    const complete = isRuleComplete(rule);
                    const displayTitle = getDisplayRuleTitle(rule, ruleIdx);
                    const isHighBidWarning =
                      rule.bidAdjustmentDirection === 'increase' && rule.bidAdjustmentPercent >= 45;
                    const maxPct = rule.bidAdjustmentDirection === 'increase' ? 500 : 90;

                    return (
                      <div key={rule.id}>
                        <div
                          className={`overflow-visible rounded-lg border transition-colors ${
                            isOpen
                              ? 'border-[#D0D7E2] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)]'
                              : 'border-[#DADDE1] bg-white'
                          }`}
                        >
                          {/* Collapsible Meta Rule Header */}
                          <div
                            className={`flex items-center justify-between gap-2 rounded-t-lg px-3.5 py-2.5 ${
                              isOpen ? 'bg-[#EDF2FA]' : 'rounded-b-lg bg-white hover:bg-[#F5F6F7]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (isReordering) return;
                                setExpandedRuleId(isOpen ? null : rule.id);
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            >
                              {!complete && (
                                <AlertTriangle
                                  className="h-4 w-4 shrink-0 text-[#E41E3F]"
                                  aria-label="Incomplete rule"
                                />
                              )}
                              <span className="truncate text-[13px] text-[#1C1E21]">
                                <span className="font-bold">Rule {ruleIdx + 1}:</span>{' '}
                                <span className="font-normal text-[#1C1E21]">{displayTitle}</span>
                              </span>
                              {complete && !isOpen && (
                                <span className="font-mono-num ml-auto shrink-0 rounded bg-[#E7F3FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#0866FF]">
                                  {rule.bidAdjustmentDirection === 'increase' ? '+' : '-'}
                                  {rule.bidAdjustmentPercent}%
                                </span>
                              )}
                            </button>

                            {isReordering ? (
                              <div className="flex items-center gap-1">
                                <span className="mr-1 rounded bg-[#E7F3FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#0866FF]">
                                  #{ruleIdx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={ruleIdx === 0}
                                  onClick={() => moveRule(ruleIdx, -1)}
                                  aria-label="Move rule up"
                                  className="rounded border border-[#CCD0D5] bg-white p-1 text-[#1C1E21] hover:bg-[#F0F2F5] disabled:opacity-35"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={ruleIdx === rules.length - 1}
                                  onClick={() => moveRule(ruleIdx, 1)}
                                  aria-label="Move rule down"
                                  className="rounded border border-[#CCD0D5] bg-white p-1 text-[#1C1E21] hover:bg-[#F0F2F5] disabled:opacity-35"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyValue(
                                      `rule_full_${rule.id}`,
                                      formatRuleSummary(rule, ruleIdx)
                                    )
                                  }
                                  title={L('পুরো রুল কপি করুন', 'पूरा रूल कॉपी करें', 'Copy rule')}
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                                    copiedKey === `rule_full_${rule.id}`
                                      ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                      : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                  }`}
                                >
                                  {copiedKey === `rule_full_${rule.id}` ? (
                                    <Check className="h-3 w-3" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                  <span>
                                    {copiedKey === `rule_full_${rule.id}` ? 'Copied' : 'Copy'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedRuleId(isOpen ? null : rule.id)}
                                  aria-label={isOpen ? 'Collapse rule' : 'Expand rule'}
                                  className="p-0.5 text-[#1C1E21]"
                                >
                                  {isOpen ? (
                                    <ChevronUp className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Expanded Rule Body — Exact Two-Tier Audience / Placement Flow */}
                          {isOpen && (
                            <div className="space-y-4 border-t border-[#E4E6EB] bg-white p-4">
                              <div>
                                <div className="mb-2 text-[13px] text-[#1C1E21]">
                                  Define your rule using up to two criteria.
                                </div>
                                <div className="space-y-2.5 rounded-lg bg-[#F5F6F7] p-3">
                                  {rule.criteria.map((criterion, cIdx) => {
                                    const k = rowKey(rule.id, cIdx);
                                    const normalizedType = normalizeCriteriaType(criterion.type);
                                    const category = getRowCategory(rule.id, cIdx, criterion.type);
                                    const isCatOpen = openMenuKey === `${k}:cat`;
                                    const isAudOpen = openMenuKey === `${k}:aud`;
                                    const isPlcOpen = openMenuKey === `${k}:plc`;
                                    const selectedPlacements = criterion.value
                                      .split(',')
                                      .map((s) => s.trim())
                                      .filter(Boolean);
                                    const valueOptions =
                                      category === 'Audience' && normalizedType
                                        ? getCriteriaValues(normalizedType, locations)
                                        : [];

                                    return (
                                      <div key={cIdx} className="space-y-2">
                                        {cIdx > 0 && (
                                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#65676B]">
                                            AND
                                          </div>
                                        )}

                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                          {/* Dropdown 1: EXACT Meta "Select criteria type" (Audience / Placement) */}
                                          <div className="relative sm:col-span-5">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setOpenMenuKey(isCatOpen ? null : `${k}:cat`)
                                              }
                                              className={`flex w-full items-center justify-between rounded-md border bg-white px-2.5 py-2 text-left text-[13px] ${
                                                !category
                                                  ? 'border-[#0866FF] text-[#1C1E21] ring-1 ring-[#0866FF]/25'
                                                  : 'border-[#CCD0D5] text-[#1C1E21]'
                                              }`}
                                            >
                                              <span className="truncate font-medium">
                                                {category || 'Select criteria type'}
                                              </span>
                                              <ChevronDown className="h-4 w-4 shrink-0 text-[#606770]" />
                                            </button>

                                            {isCatOpen && (
                                              <div className="absolute left-0 top-full z-30 mt-1 w-full rounded-lg border border-[#CCD0D5] bg-white py-1.5 shadow-xl">
                                                {(['Audience', 'Placement'] as const).map((cat) => {
                                                  const active = category === cat;
                                                  return (
                                                    <button
                                                      key={cat}
                                                      type="button"
                                                      onClick={() =>
                                                        selectCriteriaCategory(rule.id, cIdx, cat)
                                                      }
                                                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-[#1C1E21] hover:bg-[#F2F4F7]"
                                                    >
                                                      <span
                                                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                                          active
                                                            ? 'border-[#0866FF]'
                                                            : 'border-[#8D949E]'
                                                        }`}
                                                      >
                                                        {active && (
                                                          <span className="h-2 w-2 rounded-full bg-[#0866FF]" />
                                                        )}
                                                      </span>
                                                      <span className="font-medium">{cat}</span>
                                                    </button>
                                                  );
                                                })}
                                              </div>
                                            )}
                                          </div>

                                          {/* Dropdown 2: Exact Sub-Picker based on Audience vs Placement */}
                                          <div
                                            className={`relative ${
                                              rule.criteria.length > 1
                                                ? 'sm:col-span-6'
                                                : 'sm:col-span-7'
                                            }`}
                                          >
                                            {category === 'Placement' ? (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setOpenMenuKey(isPlcOpen ? null : `${k}:plc`)
                                                  }
                                                  className="flex w-full items-center justify-between rounded-md border border-[#CCD0D5] bg-white px-2.5 py-2 text-left text-[13px] text-[#1C1E21]"
                                                >
                                                  <span className="truncate">
                                                    {selectedPlacements.length > 0
                                                      ? selectedPlacements.join(', ')
                                                      : 'Select placement'}
                                                  </span>
                                                  <ChevronDown className="h-4 w-4 shrink-0 text-[#606770]" />
                                                </button>
                                                {isPlcOpen && (
                                                  <div className="absolute right-0 top-full z-30 mt-1 max-h-64 w-full min-w-[230px] overflow-y-auto rounded-lg border border-[#CCD0D5] bg-white p-2 shadow-xl">
                                                    {PLACEMENT_GROUPS.map((grp) => (
                                                      <div key={grp.group} className="mb-2 last:mb-0">
                                                        <div className="px-2 py-1 text-[11px] font-bold text-[#1C1E21]">
                                                          {grp.group}
                                                        </div>
                                                        {grp.items.map((item) => {
                                                          const checked =
                                                            selectedPlacements.includes(item);
                                                          return (
                                                            <label
                                                              key={item}
                                                              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[12.5px] text-[#1C1E21] hover:bg-[#F2F4F7]"
                                                            >
                                                              <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() =>
                                                                  togglePlacementItem(
                                                                    rule.id,
                                                                    cIdx,
                                                                    item
                                                                  )
                                                                }
                                                                className="h-3.5 w-3.5 accent-[#0866FF]"
                                                              />
                                                              <span>{item}</span>
                                                            </label>
                                                          );
                                                        })}
                                                      </div>
                                                    ))}
                                                    <div className="mt-1 border-t border-[#E4E6EB] pt-1.5 text-right">
                                                      <button
                                                        type="button"
                                                        onClick={() => setOpenMenuKey(null)}
                                                        className="rounded bg-[#0866FF] px-3 py-1 text-[11px] font-bold text-white"
                                                      >
                                                        Done
                                                      </button>
                                                    </div>
                                                  </div>
                                                )}
                                              </>
                                            ) : category === 'Audience' ? (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setOpenMenuKey(isAudOpen ? null : `${k}:aud`)
                                                  }
                                                  className="flex w-full items-center justify-between rounded-md border border-[#CCD0D5] bg-white px-2.5 py-2 text-left text-[13px] text-[#1C1E21]"
                                                >
                                                  <span className="truncate">
                                                    {normalizedType || 'Select criteria'}
                                                  </span>
                                                  <ChevronDown className="h-4 w-4 shrink-0 text-[#606770]" />
                                                </button>
                                                {isAudOpen && (
                                                  <div className="absolute right-0 top-full z-30 mt-1 max-h-72 w-full min-w-[270px] overflow-y-auto rounded-lg border border-[#CCD0D5] bg-white py-1.5 shadow-xl">
                                                    {AUDIENCE_CRITERIA_DEFS.map((opt) => {
                                                      const active = normalizedType === opt.type;
                                                      return (
                                                        <button
                                                          key={opt.type}
                                                          type="button"
                                                          onClick={() =>
                                                            selectAudienceType(
                                                              rule.id,
                                                              cIdx,
                                                              opt.type
                                                            )
                                                          }
                                                          className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-[#F2F4F7]"
                                                        >
                                                          <span
                                                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                                              active
                                                                ? 'border-[#0866FF]'
                                                                : 'border-[#8D949E]'
                                                            }`}
                                                          >
                                                            {active && (
                                                              <span className="h-2 w-2 rounded-full bg-[#0866FF]" />
                                                            )}
                                                          </span>
                                                          <div>
                                                            <div className="text-[12.5px] font-semibold text-[#1C1E21]">
                                                              {opt.type}
                                                            </div>
                                                            <div className="text-[10.5px] leading-snug text-[#606770]">
                                                              {opt.desc}
                                                            </div>
                                                          </div>
                                                        </button>
                                                      );
                                                    })}
                                                  </div>
                                                )}
                                              </>
                                            ) : (
                                              <div className="flex w-full cursor-not-allowed items-center justify-between rounded-md border border-[#CCD0D5] bg-[#F0F2F5] px-2.5 py-2 text-[13px] text-[#8D949E]">
                                                <span>Select criteria</span>
                                                <ChevronDown className="h-4 w-4 shrink-0" />
                                              </div>
                                            )}
                                          </div>

                                          {rule.criteria.length > 1 && (
                                            <button
                                              type="button"
                                              onClick={() => removeCriterion(rule.id, cIdx)}
                                              aria-label="Remove criterion"
                                              className="inline-flex items-center justify-center rounded-md border border-[#CCD0D5] bg-white text-[#65676B] hover:border-[#E41E3F] hover:text-[#E41E3F] sm:col-span-1"
                                            >
                                              <X className="h-3.5 w-3.5" />
                                            </button>
                                          )}
                                        </div>

                                        {/* Third-step value chooser when an Audience criterion (e.g. Location / Age) is selected */}
                                        {category === 'Audience' &&
                                          normalizedType &&
                                          valueOptions.length > 0 && (
                                            <div className="space-y-1.5 pl-1">
                                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                <span className="text-[10.5px] font-bold text-[#606770]">
                                                  {normalizedType}:
                                                </span>
                                                <div className="flex flex-wrap items-center gap-1">
                                                  {criterion.value && (
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        void copyValue(
                                                          `sel_${k}`,
                                                          criterion.value
                                                        )
                                                      }
                                                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                                        copiedKey === `sel_${k}`
                                                          ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                                          : 'border-[#CBD5E1] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                                      }`}
                                                    >
                                                      {copiedKey === `sel_${k}` ? (
                                                        <Check className="h-2.5 w-2.5" />
                                                      ) : (
                                                        <Copy className="h-2.5 w-2.5" />
                                                      )}
                                                      <span>
                                                        {copiedKey === `sel_${k}`
                                                          ? 'Copied'
                                                          : L('নির্বাচিত কপি', 'चयन कॉपी', 'Copy selected')}
                                                      </span>
                                                    </button>
                                                  )}
                                                  {normalizedType === 'Location' &&
                                                    valueOptions.length > 1 && (
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          void copyValue(
                                                            `all_${k}`,
                                                            valueOptions.join(', ')
                                                          )
                                                        }
                                                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                                          copiedKey === `all_${k}`
                                                            ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                                            : 'border-[#CBD5E1] bg-white text-[#0866FF] hover:bg-[#E7F3FF]'
                                                        }`}
                                                      >
                                                        {copiedKey === `all_${k}` ? (
                                                          <Check className="h-2.5 w-2.5" />
                                                        ) : (
                                                          <Copy className="h-2.5 w-2.5" />
                                                        )}
                                                        <span>
                                                          {copiedKey === `all_${k}`
                                                            ? 'Copied'
                                                            : L('সব লোকেশন কপি', 'सभी लोकेशन कॉपी', 'Copy all')}
                                                        </span>
                                                      </button>
                                                    )}
                                                </div>
                                              </div>
                                              <div className="flex flex-wrap items-center gap-1.5">
                                                {valueOptions.map((valOpt) => {
                                                  const active = criterion.value === valOpt;
                                                  const chipKey = `chip_${k}_${valOpt}`;
                                                  const isCopied = copiedKey === chipKey;
                                                  return (
                                                    <div
                                                      key={valOpt}
                                                      className={`inline-flex items-center overflow-hidden rounded-full border transition-colors ${
                                                        active
                                                          ? 'border-[#0866FF] bg-[#E7F3FF] text-[#0866FF]'
                                                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                                                      }`}
                                                    >
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          updateCriterionValue(
                                                            rule.id,
                                                            cIdx,
                                                            valOpt
                                                          )
                                                        }
                                                        className="inline-flex items-center gap-1 py-0.5 pr-1.5 pl-2.5 text-[11px] font-semibold hover:opacity-80"
                                                      >
                                                        {active && <Check className="h-3 w-3" />}
                                                        <span>{valOpt}</span>
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          void copyValue(chipKey, valOpt)
                                                        }
                                                        title={`Copy "${valOpt}"`}
                                                        aria-label={`Copy ${valOpt}`}
                                                        className={`inline-flex items-center justify-center border-l px-1.5 py-0.5 text-[10px] transition-colors ${
                                                          isCopied
                                                            ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                                            : active
                                                              ? 'border-[#0866FF]/25 hover:bg-[#0866FF] hover:text-white'
                                                              : 'border-[#E2E8F0] text-[#64748B] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                                        }`}
                                                      >
                                                        {isCopied ? (
                                                          <Check className="h-2.5 w-2.5" />
                                                        ) : (
                                                          <Copy className="h-2.5 w-2.5" />
                                                        )}
                                                      </button>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            </div>
                                          )}
                                      </div>
                                    );
                                  })}

                                  {rule.criteria.length < 2 && (
                                    <button
                                      type="button"
                                      onClick={() => addCriterion(rule.id)}
                                      className="inline-flex items-center gap-1.5 pt-0.5 text-[13px] font-semibold text-[#1C1E21] hover:text-[#0866FF]"
                                    >
                                      <PlusCircle className="h-4 w-4" />
                                      <span>Add criteria</span>
                                    </button>
                                  )}
                                </div>

                                {advice.isEmployment &&
                                  rule.criteria.some(
                                    (c) => c.type === 'Age' || c.type === 'Gender'
                                  ) && (
                                    <p className="mt-2 rounded-md border border-[#F87171] bg-[#FEF2F2] px-2.5 py-1.5 text-[11.5px] font-medium text-[#B91C1C]">
                                      {L(
                                        'সতর্কতা (Employment পলিসি): জব/নিয়োগ অ্যাডে "Age" বা "Gender" দিয়ে Value Rule দিলে Meta অ্যাড রিজেক্ট করতে পারে। এর বদলে "Placement" ব্যবহার করুন।',
                                        'चेतावनी (Employment पॉलिसी): जॉब ऐड में "Age" या "Gender" पर Value Rule न लगाएं।',
                                        'Policy Warning (Employment): Avoid Age/Gender Value Rules on hiring campaigns. Switch to Placement instead.'
                                      )}
                                    </p>
                                  )}
                              </div>

                              {/* Bid Adjustment Block with Quick Selections matching Meta screenshot */}
                              <div>
                                <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px] text-[#1C1E21]">
                                  <div className="flex items-center gap-1.5">
                                    <span>
                                      Choose how much to bid on outcomes that meet your criteria.
                                    </span>
                                    <Info className="h-3.5 w-3.5 text-[#65676B]" />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void copyValue(
                                        `bid_${rule.id}`,
                                        `${
                                          rule.bidAdjustmentDirection === 'increase'
                                            ? 'Increase bid by'
                                            : 'Decrease bid by'
                                        } ${rule.bidAdjustmentPercent}%`
                                      )
                                    }
                                    className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                                      copiedKey === `bid_${rule.id}`
                                        ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                                        : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                                    }`}
                                  >
                                    {copiedKey === `bid_${rule.id}` ? (
                                      <Check className="h-3 w-3" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>
                                      {copiedKey === `bid_${rule.id}`
                                        ? 'Copied'
                                        : `Copy ${rule.bidAdjustmentPercent}%`}
                                    </span>
                                  </button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <select
                                    value={rule.bidAdjustmentDirection}
                                    onChange={(e) => {
                                      const dir = e.target.value as 'increase' | 'decrease';
                                      const clamped =
                                        dir === 'decrease'
                                          ? Math.min(90, Math.max(1, rule.bidAdjustmentPercent))
                                          : Math.min(500, Math.max(1, rule.bidAdjustmentPercent));
                                      updateRule(rule.id, {
                                        bidAdjustmentDirection: dir,
                                        bidAdjustmentPercent: clamped,
                                      });
                                    }}
                                    aria-label="Bid adjustment direction"
                                    className="flex-1 rounded-md border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] text-[#1C1E21] focus:border-[#0866FF] focus:outline-none"
                                  >
                                    <option value="increase">Increase bid by</option>
                                    <option value="decrease">Decrease bid by</option>
                                  </select>
                                  <div className="flex w-36 items-center rounded-md border border-[#CCD0D5] bg-white px-3 py-2 focus-within:border-[#0866FF]">
                                    <input
                                      type="number"
                                      min={1}
                                      max={maxPct}
                                      value={rule.bidAdjustmentPercent}
                                      onChange={(e) => {
                                        const raw = Number(e.target.value);
                                        const safe = Number.isFinite(raw)
                                          ? Math.min(maxPct, Math.max(1, Math.round(raw)))
                                          : 10;
                                        updateRule(rule.id, { bidAdjustmentPercent: safe });
                                      }}
                                      aria-label="Bid adjustment percentage"
                                      className="font-mono-num w-full bg-transparent text-[13px] text-[#1C1E21] focus:outline-none"
                                    />
                                    <span className="ml-2 text-[13px] text-[#606770]">%</span>
                                  </div>
                                </div>

                                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#606770]">
                                  <span>Quick selections:</span>
                                  {[
                                    { label: 'Default (50%)', pct: 50 },
                                    { label: 'Safe (20%)', pct: 20 },
                                    { label: 'Light (15%)', pct: 15 },
                                  ].map((q) => (
                                    <button
                                      key={q.pct}
                                      type="button"
                                      onClick={() =>
                                        updateRule(rule.id, { bidAdjustmentPercent: q.pct })
                                      }
                                      className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                                        rule.bidAdjustmentPercent === q.pct
                                          ? 'border-[#0866FF] bg-[#E7F3FF] text-[#0866FF]'
                                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F5F6F7]'
                                      }`}
                                    >
                                      {q.label}
                                    </button>
                                  ))}
                                </div>

                                {isHighBidWarning && (
                                  <p className="mt-2 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-2.5 py-1.5 text-[11.5px] font-medium text-[#92400E]">
                                    {L(
                                      'এজেন্ট টিপস: Meta ডিফল্ট 50% দিয়ে রাখে—এটা কমাতে ভুলবেন না! নতুন ক্যাম্পেইনে +15% থেকে +20% (অথবা Audience Network-এ Decrease 25%–30%) সবচেয়ে নিরাপদ।',
                                      'एजेंट टिप: Meta डिफ़ॉल्ट 50% रखता है—इसे घटाकर 15%–20% करें।',
                                      'Agent tip: Meta defaults to 50% — lower this to +15%–20% (or Decrease 25%–30% on Audience Network) to avoid CPM spikes.'
                                    )}
                                  </p>
                                )}
                              </div>

                              {rules.length > 1 && (
                                <div className="pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => removeRule(rule.id)}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CCD0D5] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#1C1E21] transition-colors hover:bg-[#F5F6F7]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Remove</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {ruleIdx < rules.length - 1 && (
                          <div className="flex justify-center py-2">
                            <span className="rounded border border-[#DADDE1] bg-[#F5F6F7] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#1C1E21]">
                              OR
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {rules.length >= 2 && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-[#DADDE1] bg-white px-3.5 py-3 text-[13px] leading-snug text-[#1C1E21]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1E21]" />
                    <span>
                      If a person meets the criteria for multiple rules, we&apos;ll only apply the
                      first applicable rule in the list.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={rules.length >= 10}
                    onClick={addRule}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CCD0D5] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#1C1E21] transition-colors hover:bg-[#F5F6F7] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>Add rule ({rules.length}/10)</span>
                  </button>

                  {rules.length >= 2 && (
                    <div className="flex flex-col items-end gap-1">
                      <button
                        type="button"
                        onClick={() => setIsReordering((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                          isReordering
                            ? 'border-[#0866FF] bg-[#E7F3FF] text-[#0866FF]'
                            : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:bg-[#F5F6F7]'
                        }`}
                      >
                        <ArrowUpDown className="h-3.5 w-3.5" />
                        <span>{isReordering ? 'Done reordering' : 'Change rule order'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowMultipleRulesHelp((v) => !v)}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1C1E21] hover:text-[#0866FF]"
                      >
                        <span>How multiple rules work</span>
                        <Info className="h-3.5 w-3.5 text-[#1C1E21]" />
                      </button>
                    </div>
                  )}
                </div>

                {showMultipleRulesHelp && rules.length >= 2 && (
                  <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-[12px] leading-relaxed text-[#1E3A8A]">
                    {L(
                      'একাধিক রুল কীভাবে কাজ করে: একজন ইউজার Rule 1 ও Rule 2 দুটোর মধ্যেই পড়লে Meta শুধু উপরের Rule 1-টাই প্রয়োগ করবে। তাই সবচেয়ে গুরুত্বপূর্ণ রুলটি Rule 1-এ রাখুন।',
                      'कई रूल मैच होने पर Meta सिर्फ सबसे ऊपर वाला Rule 1 लागू करता है।',
                      'How multiple rules work: Rules are evaluated top-to-bottom. Only the first matching rule applies.'
                    )}
                  </div>
                )}

                <div className="pt-1 pb-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="meta-rule-set-name"
                      className="text-[13px] font-bold text-[#1C1E21]"
                    >
                      Rule set name
                    </label>
                    <button
                      type="button"
                      disabled={!ruleSetName.trim()}
                      onClick={() => void copyValue('ruleset_name', ruleSetName)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition-colors disabled:opacity-45 ${
                        copiedKey === 'ruleset_name'
                          ? 'border-[#0A7A3A] bg-[#0A7A3A] text-white'
                          : 'border-[#CCD0D5] bg-white text-[#1C1E21] hover:border-[#0866FF] hover:bg-[#E7F3FF] hover:text-[#0866FF]'
                      }`}
                    >
                      {copiedKey === 'ruleset_name' ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>
                        {copiedKey === 'ruleset_name' ? 'Copied' : 'Copy'}
                      </span>
                    </button>
                  </div>
                  <input
                    id="meta-rule-set-name"
                    type="text"
                    value={ruleSetName}
                    onChange={(e) => setRuleSetName(e.target.value)}
                    placeholder="Enter a name for this rule set"
                    className="w-full rounded-md border border-[#CCD0D5] bg-white px-3 py-2 text-[13px] text-[#1C1E21] placeholder:text-[#8D949E] focus:border-[#0866FF] focus:outline-none"
                  />
                </div>
              </div>

              {/* Exact Meta Footer: Cancel | Create */}
              <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EB] bg-white px-6 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-[#CCD0D5] bg-white px-4 py-1.5 text-[13px] font-semibold text-[#1C1E21] transition-colors hover:bg-[#F5F6F7]"
                >
                  Cancel
                </button>
                <div className="relative inline-flex items-center">
                  {canSave && (
                    <span className="meta-blink-pointer pointer-events-none mr-2 inline-flex items-center rounded-full bg-gradient-to-r from-[#0B5BFF] to-[#0EA5E9] px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                      {L('২. Create ক্লিক করুন →', '2. Create क्लिक करें →', '2. Click Create →')}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={!canSave}
                    onClick={handleSave}
                    className={`rounded-md px-4 py-1.5 text-[13px] font-semibold text-white transition-all ${
                      canSave
                        ? 'meta-blink-target bg-[#0866FF] ring-2 ring-[#38BDF8]/50 hover:bg-[#0055D4]'
                        : 'cursor-not-allowed bg-[#AAC9FF]'
                    }`}
                  >
                    Create
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT COLUMN (5 cols): AdPilot AI Expert Guide (Royal Blue Cobalt Theme) */}
        <div className="flex max-h-[92vh] flex-col border-t border-[#38BDF8]/25 bg-gradient-to-b from-[#0E3B82] via-[#124899] to-[#0B3270] text-[#F8FAFC] lg:col-span-5 lg:border-t-0 lg:border-l">
          <div className="border-b border-white/15 px-5 py-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#7DD3FC]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                {L(
                  'AdPilot গাইড — বাম দিকের Meta ফর্মে কী বসাবেন',
                  'AdPilot गाइड — बाईं तरफ Meta फॉर्म में क्या भरें',
                  'AdPilot Guide — What to set in Meta’s form'
                )}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#DBEAFE]">
              {stage === 'intro'
                ? L(
                    '১. প্রথমে বাম দিকের "I understand..." চেকবক্সে টিক দিন → ২. তারপর "Create a rule set" ক্লিক করুন।',
                    '1. पहले "I understand..." पर टिक करें → 2. "Create a rule set" दबाएं।',
                    '1. Check "I understand..." on the left → 2. Click "Create a rule set".'
                  )
                : L(
                    '১. "Select criteria type" থেকে Audience অথবা Placement বেছে নিন — অথবা নিচের ১-ক্লিক বাটনে নিরাপদ রুল বসিয়ে দেখুন।',
                    '1. "Select criteria type" से Audience या Placement चुनें — या 1-क्लिक में सुरक्षित रूल भरें।',
                    '1. Choose Audience or Placement under "Select criteria type" — or auto-fill safe rules below.'
                  )}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative inline-flex items-center">
                <button
                  type="button"
                  onClick={applyRecommendedPreset}
                  className={`canva-wave-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110 ${
                    stage === 'builder' && !canSave
                      ? 'meta-blink-target ring-2 ring-[#7DD3FC]/70'
                      : ''
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {L('নিরাপদ রুল বসিয়ে দেখান', 'सुरक्षित रूल भरकर दिखाएँ', 'Auto-fill Safe Rules')}
                  </span>
                </button>
                {stage === 'builder' && !canSave && (
                  <span className="meta-blink-pointer pointer-events-none ml-2 inline-flex items-center rounded-full bg-[#F59E0B] px-2 py-0.5 text-[9.5px] font-extrabold text-[#0F172A] shadow-sm">
                    {L('← ১. এখানে ক্লিক করুন', '← 1. यहाँ क्लिक करें', '← 1. Click here')}
                  </span>
                )}
              </div>
              {stage === 'builder' && (
                <button
                  type="button"
                  onClick={resetToMetaBlank}
                  className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-[#E0F2FE] transition-colors hover:bg-white/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{L('ফাঁকা রিসেট', 'खाली रीसेट', 'Reset blank')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="left-scrollbar left-scrollbar-thin flex-1 space-y-3 overflow-y-auto px-5 py-4">
            <div className="rounded-lg border border-[#FBBF24]/40 bg-[#F59E0B]/15 p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FDE047]" />
                <div>
                  <div className="text-[11.5px] font-bold text-[#FEF08A]">{advice.verdictTitle}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#E0F2FE]">
                    {advice.verdictReason}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#34D399]/35 bg-[#10B981]/15 p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#A7F3D0]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{L('এখানে কী অ্যাড করা উচিত', 'यहाँ क्या ऐड करना चाहिए', 'What TO add')}</span>
              </div>
              <ul className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-[#E0F2FE]">
                {advice.whatToAdd.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#F87171]/35 bg-[#EF4444]/15 p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#FECACA]">
                <XCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {L('কী একদমই অ্যাড করবেন না', 'क्या बिल्कुल ऐड न करें', 'What NOT to add')}
                </span>
              </div>
              <ul className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-[#FEE2E2]">
                {advice.whatNotToAdd.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
