import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  PlusCircle,
  RotateCcw,
  Sparkles,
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

const META_CRITERIA_TYPES: Exclude<
  ValueRuleCriteriaType,
  '' | 'Device operating system' | 'Mobile placement'
>[] = ['Age', 'Gender', 'Location', 'Mobile operating system', 'Placement'];

export function normalizeCriteriaType(type: ValueRuleCriteriaType): ValueRuleCriteriaType {
  if (type === 'Device operating system') return 'Mobile operating system';
  if (type === 'Mobile placement') return 'Placement';
  return type;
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
        `সিদ্ধান্ত: ${business.currency} ${budget}/দিন নতুন ক্যাম্পেইনে প্রথম ৫–৭ দিন Value rules ছাড়াই (Skip করে) চালানো সবচেয়ে নিরাপদ`,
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
          'Rule 1 (আগে রাখুন): Criteria type = "Placement" → Criteria = "Audience Network" → "Decrease bid by 30%" (ফেক/ভুল ক্লিক কমাবে)।',
          'Rule 1 (ऊपर रखें): Criteria type = "Placement" → Criteria = "Audience Network" → "Decrease bid by 30%"।',
          'Rule 1 (Place first): Criteria type = "Placement" → Criteria = "Audience Network" → "Decrease bid by 30%" to cut accidental clicks.'
        ),
        L(
          'Rule 2 (OR দিয়ে ঐচ্ছিক): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%" (সবচেয়ে সিরিয়াস আবেদনকারীরা ফিড থেকে আসে)।',
          'Rule 2 (OR के साथ वैकल्पिक): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%"।',
          'Rule 2 (Optional via OR): Criteria type = "Placement" → "Facebook Feed" → "Increase bid by 15%" where serious applicants convert best.'
        ),
        L(
          'Rule order টিপস: একাধিক রুল থাকলে যে রুলটি সবচেয়ে গুরুত্বপূর্ণ, "Change rule order" দিয়ে সেটিকে সবার উপরে (Rule 1) রাখুন—Meta শুধু প্রথম মিলে যাওয়া রুলটাই প্রয়োগ করে।',
          'Rule order टिप: मल्टीपल रूल में जो सबसे ज़रूरी है उसे "Change rule order" से सबसे ऊपर (Rule 1) रखें—Meta सिर्फ पहला मैच होने वाला रूल लागू करता है।',
          'Rule order tip: Use "Change rule order" to place your most important/specific rule at #1 — Meta only applies the first matching rule.'
        ),
      ]
    : [
        L(
          `Rule 1 (সবার উপরে): Criteria type = "Location" (${primaryLoc}) + "Add criteria" → "Age" (${ageBracket}) → "Increase bid by 15%–20%"।`,
          `Rule 1 (सबसे ऊपर): Criteria type = "Location" (${primaryLoc}) + "Add criteria" → "Age" (${ageBracket}) → "Increase bid by 15%–20%"।`,
          `Rule 1 (Place #1): Criteria type = "Location" (${primaryLoc}) + "Add criteria" → "Age" (${ageBracket}) → "Increase bid by 15%–20%".`
        ),
        L(
          'Rule 2 (OR দিয়ে খরচ বাঁচাতে): Criteria type = "Placement" → "Audience Network" → "Decrease bid by 25%–30%"।',
          'Rule 2 (OR से बजट बचाने के लिए): Criteria type = "Placement" → "Audience Network" → "Decrease bid by 25%–30%"।',
          'Rule 2 (OR to save wasted spend): Criteria type = "Placement" → "Audience Network" → "Decrease bid by 25%–30%".'
        ),
        L(
          'হাই-টিকিট প্রোডাক্ট/সার্ভিস হলে ৭ দিন পর ডেটা দেখে "Mobile operating system" → "iOS" (+15%) টেস্ট করতে পারেন।',
          'हाई-टिकट प्रोडक्ट/सर्विस में 7 दिन डेटा के बाद "Mobile operating system" → "iOS" (+15%) टेस्ट कर सकते हैं।',
          'For higher-ticket offers, after 7 days of data you can test "Mobile operating system" → "iOS" (+15%).'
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
            'ज़रूरी (Job/Employment पॉलिसी): "Age" या "Gender" पर कभी Value Rule न लगाएं—Meta Employment पॉलिसी में यह प्रतिबंधित है।',
            'CRITICAL (Employment Policy): Do NOT add "Age" or "Gender" Value Rules for job/hiring campaigns — Meta prohibits it.'
          ),
        ]
      : [
          L(
            'একসাথে ৫–১০টি রুল (Rule 1 থেকে Rule 10) বসাবেন না—কারণ একাধিক রুল মিললে Meta শুধু প্রথম রুলটাই নেয়, নিচেরগুলো অকার্যকর হয়ে থাকে। সর্বোচ্চ ১–২টি রুল রাখুন।',
            'एक साथ 5–10 रूल न जोड़ें—क्योंकि कई रूल मैच होने पर Meta सिर्फ पहला रूल लागू करता है। अधिकतम 1–2 रूल रखें।',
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
    case 'Location': {
      const cleaned = locations.map((l) => l.trim()).filter(Boolean);
      const defaults = ['Primary target city', 'Surrounding suburbs', 'Rest of state / region'];
      return Array.from(new Set([...cleaned, ...defaults]));
    }
    case 'Mobile operating system':
      return ['iOS', 'Android'];
    case 'Placement':
      return [
        'Facebook Feed',
        'Instagram Feed',
        'Instagram Reels',
        'Facebook Reels',
        'Instagram Stories',
        'Facebook Stories',
        'Audience Network',
      ];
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

  const normalizedInitialRules: MetaValueRule[] =
    initialRuleSet && initialRuleSet.rules.length > 0
      ? initialRuleSet.rules.map((r) => ({
          ...r,
          criteria: r.criteria.map((c) => ({
            type: normalizeCriteriaType(c.type),
            value: c.value,
          })),
        }))
      : [createMetaBlankRule(0)];

  const [ruleSetName, setRuleSetName] = useState<string>(initialRuleSet?.ruleSetName || '');
  const [rules, setRules] = useState<MetaValueRule[]>(normalizedInitialRules);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(
    normalizedInitialRules[0]?.id ?? null
  );
  const [isReordering, setIsReordering] = useState(false);
  const [showAboutTooltip, setShowAboutTooltip] = useState(false);
  const [showMultipleRulesHelp, setShowMultipleRulesHelp] = useState(false);

  const updateRule = (id: string, patch: Partial<MetaValueRule>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const updateCriterion = (
    ruleId: string,
    cIdx: number,
    field: 'type' | 'value',
    nextValue: string
  ) => {
    setRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        const nextCriteria = r.criteria.map((c, idx) => {
          if (idx !== cIdx) return c;
          if (field === 'type') {
            const nextType = nextValue as ValueRuleCriteriaType;
            if (!nextType) {
              return { type: '' as ValueRuleCriteriaType, value: '' };
            }
            const opts = getCriteriaValues(nextType, locations);
            return { type: nextType, value: opts[0] || '' };
          }
          return { ...c, value: nextValue };
        });
        return { ...r, criteria: nextCriteria };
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
    setRuleSetName(preset.ruleSetName);
    setRules(preset.rules);
    setExpandedRuleId(preset.rules[0]?.id ?? null);
    setIsReordering(false);
  };

  const resetToMetaBlank = () => {
    const blank = createMetaBlankRule(0);
    setRuleSetName('');
    setRules([blank]);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040214]/80 p-3 backdrop-blur-xs sm:p-5"
    >
      <div className="grid max-h-[92vh] w-full max-w-[1040px] grid-cols-1 overflow-hidden rounded-xl border border-[#818CF8]/30 shadow-[0_28px_72px_rgba(0,0,0,0.72)] lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols): Exact 1:1 Meta Ads Manager Value Rules Dialog */}
        <div className="flex max-h-[92vh] flex-col bg-white text-[#1C1E21] lg:col-span-7">
          {/* Exact Meta Header */}
          <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
            <div>
              <h2
                id="value-rules-modal-title"
                className="text-[17px] font-bold leading-snug text-[#1C1E21]"
              >
                Value rules
              </h2>
              <p className="mt-1 text-[13px] leading-snug text-[#606770]">
                Prioritize the audiences, placements and other factors that matter most to your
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
                    'Value rules দিয়ে আপনি Meta-কে জানান কোন অডিয়েন্স বা প্লেসমেন্টের জন্য কত % বেশি বা কম বিড করবেন। ছোট বাজেটের নতুন ক্যাম্পেইনে এটি বাধ্যতামূলক নয়—প্রথম ৫–৭ দিন ফাঁকা রাখা বা সর্বোচ্চ ১–২টি হালকা রুল দেওয়া সবচেয়ে নিরাপদ।',
                    'Value rules से आप Meta को बताते हैं कि किस ऑडियंस या प्लेसमेंट पर कितने % ज़्यादा या कम बिड लगानी है। नए कम-बजट कैंपेन में यह ज़रूरी नहीं है।',
                    'Value rules tell Meta to bid higher or lower for specific audiences, locations, OS, or placements. They are optional on new low-budget campaigns.'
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
          <div className="flex-1 space-y-3 overflow-y-auto px-6 py-2">
            {/* Rules List with exact OR badges */}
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
                      className={`overflow-hidden rounded-lg border transition-colors ${
                        isOpen
                          ? 'border-[#D0D7E2] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.06)]'
                          : 'border-[#DADDE1] bg-white'
                      }`}
                    >
                      {/* Collapsible Meta Rule Header */}
                      <div
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                          isOpen ? 'bg-[#EDF2FA]' : 'bg-white hover:bg-[#F5F6F7]'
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
                        )}
                      </div>

                      {/* Expanded Rule Body (Exact Meta layout) */}
                      {isOpen && (
                        <div className="space-y-4 border-t border-[#E4E6EB] bg-white p-4">
                          {/* Criteria Block */}
                          <div>
                            <div className="mb-2 text-[13px] text-[#1C1E21]">
                              Define your rule using up to 2 criteria.
                            </div>
                            <div className="space-y-2.5 rounded-lg bg-[#F5F6F7] p-3">
                              {rule.criteria.map((criterion, cIdx) => {
                                const normalizedType = normalizeCriteriaType(criterion.type);
                                const valueOptions = getCriteriaValues(normalizedType, locations);
                                const otherUsedTypes = new Set(
                                  rule.criteria
                                    .filter((_, i) => i !== cIdx)
                                    .map((c) => normalizeCriteriaType(c.type))
                                    .filter(Boolean)
                                );

                                return (
                                  <div key={cIdx} className="space-y-1.5">
                                    {cIdx > 0 && (
                                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#65676B]">
                                        AND
                                      </div>
                                    )}
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                      <select
                                        value={normalizedType}
                                        onChange={(e) =>
                                          updateCriterion(rule.id, cIdx, 'type', e.target.value)
                                        }
                                        aria-label="Select criteria type"
                                        className="sm:col-span-5 rounded-md border border-[#CCD0D5] bg-white px-2.5 py-2 text-[13px] text-[#1C1E21] focus:border-[#0866FF] focus:outline-none"
                                      >
                                        <option value="">Select criteria type</option>
                                        {META_CRITERIA_TYPES.map((ct) => (
                                          <option
                                            key={ct}
                                            value={ct}
                                            disabled={otherUsedTypes.has(ct)}
                                          >
                                            {ct}
                                          </option>
                                        ))}
                                      </select>

                                      <select
                                        value={criterion.value}
                                        disabled={!normalizedType}
                                        onChange={(e) =>
                                          updateCriterion(rule.id, cIdx, 'value', e.target.value)
                                        }
                                        aria-label="Select criteria"
                                        className={`${
                                          rule.criteria.length > 1
                                            ? 'sm:col-span-6'
                                            : 'sm:col-span-7'
                                        } rounded-md border border-[#CCD0D5] px-2.5 py-2 text-[13px] focus:border-[#0866FF] focus:outline-none ${
                                          !normalizedType
                                            ? 'cursor-not-allowed bg-[#F0F2F5] text-[#8D949E]'
                                            : 'bg-white text-[#1C1E21]'
                                        }`}
                                      >
                                        {!normalizedType ? (
                                          <option value="">Select criteria</option>
                                        ) : (
                                          valueOptions.map((opt) => (
                                            <option key={opt} value={opt}>
                                              {opt}
                                            </option>
                                          ))
                                        )}
                                      </select>

                                      {rule.criteria.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => removeCriterion(rule.id, cIdx)}
                                          aria-label="Remove criterion"
                                          className="sm:col-span-1 inline-flex items-center justify-center rounded-md border border-[#CCD0D5] bg-white text-[#65676B] hover:border-[#E41E3F] hover:text-[#E41E3F]"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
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
                                    'चेतावनी (Employment पॉलिसी): जॉब ऐड में "Age" या "Gender" पर Value Rule न लगाएं—इसके बजाय "Placement" चुनें।',
                                    'Policy Warning (Employment): Avoid Age/Gender Value Rules on hiring campaigns. Switch to Placement instead.'
                                  )}
                                </p>
                              )}
                          </div>

                          {/* Bid Adjustment Block */}
                          <div>
                            <div className="mb-1.5 flex items-center gap-1.5 text-[13px] text-[#1C1E21]">
                              <span>Choose how much to bid on outcomes that meet your criteria.</span>
                              <Info className="h-3.5 w-3.5 text-[#65676B]" />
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

                            {isHighBidWarning && (
                              <p className="mt-2 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-2.5 py-1.5 text-[11.5px] font-medium text-[#92400E]">
                                {L(
                                  'এজেন্ট টিপস: Meta ডিফল্ট 50% দিয়ে রাখে—এটা কমাতে ভুলবেন না! নতুন ক্যাম্পেইনে +15% থেকে +20% (অথবা অপ্রয়োজনীয় প্লেসমেন্টে Decrease 25%–30%) সবচেয়ে নিরাপদ।',
                                  'एजेंट टिप: Meta डिफ़ॉल्ट 50% रखता है—इसे घटाकर 15%–20% (या Audience Network पर Decrease 25%–30%) करना सबसे सुरक्षित है।',
                                  'Agent tip: Meta defaults to 50% — lower this to +15%–20% (or Decrease 25%–30% on low-intent placements) to avoid CPM spikes.'
                                )}
                              </p>
                            )}
                          </div>

                          {/* Exact Meta Remove Button inside expanded card when >1 rule */}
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

                    {/* Exact Centered OR Divider Between Rules */}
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

            {/* Exact Meta Multi-Rule Priority Info Banner (when >= 2 rules) */}
            {rules.length >= 2 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#DADDE1] bg-white px-3.5 py-3 text-[13px] leading-snug text-[#1C1E21]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1E21]" />
                <span>
                  If a person meets the criteria for multiple rules, we&apos;ll only apply the first
                  applicable rule in the list.
                </span>
              </div>
            )}

            {/* Exact Action Row: Add rule (N/10) | Change rule order + How multiple rules work */}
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
                  'একাধিক রুল কীভাবে কাজ করে: ধরুন একজন ইউজার Rule 1 (Location + Age) এবং Rule 2 (Placement) দুটোর মধ্যেই পড়ে—তাহলে Meta দুটো যোগ করবে না, বরং শুধু উপরের Rule 1-টাই প্রয়োগ করবে। তাই সবচেয়ে নির্দিষ্ট ও দামি ক্রেতাদের রুলটি সবসময় Rule 1-এ রাখুন।',
                  'मल्टीपल रूल्स कैसे काम करते हैं: अगर कोई यूज़र Rule 1 और Rule 2 दोनों में आता है, तो Meta दोनों नहीं जोड़ता—सिर्फ सबसे ऊपर वाला Rule 1 लागू होता है। इसलिए सबसे खास रूल ऊपर रखें।',
                  'How multiple rules work: Rules are evaluated top-to-bottom (OR logic). If someone matches both Rule 1 and Rule 2, Meta only applies Rule 1 — so always keep your highest-priority rule at the top.'
                )}
              </div>
            )}

            {/* Exact Meta Rule set name */}
            <div className="pt-1 pb-2">
              <label
                htmlFor="meta-rule-set-name"
                className="mb-1.5 block text-[13px] font-bold text-[#1C1E21]"
              >
                Rule set name
              </label>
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
            <button
              type="button"
              disabled={!canSave}
              onClick={handleSave}
              className={`rounded-md px-4 py-1.5 text-[13px] font-semibold text-white transition-colors ${
                canSave
                  ? 'bg-[#0866FF] hover:bg-[#0055D4]'
                  : 'cursor-not-allowed bg-[#AAC9FF]'
              }`}
            >
              Create
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): AdPilot AI Expert Guide (Do / Don't + 1-click Auto-Fill) */}
        <div className="flex max-h-[92vh] flex-col border-t border-[#818CF8]/25 bg-[#0F0C2E] text-[#F8FAFC] lg:col-span-5 lg:border-t-0 lg:border-l">
          <div className="border-b border-[#818CF8]/20 px-5 py-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#A5B4FC]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                {L(
                  'AdPilot গাইড — বাম দিকের Meta ফর্মে কী বসাবেন',
                  'AdPilot गाइड — बाईं तरफ Meta फॉर्म में क्या भरें',
                  'AdPilot Guide — What to set in Meta’s form'
                )}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#CBD5E1]">
              {L(
                'বাম দিকের ফর্মটি আপনার আসল Meta Ads Manager-এর মতোই সাজানো হয়েছে। নিচের ১-ক্লিক বাটনে চাপ দিলে নিরাপদ রুল বসে যাবে—ঠিক সেভাবেই Meta-তে কপি করুন।',
                'बाईं तरफ का फॉर्म आपके असली Meta Ads Manager जैसा ही है। नीचे 1-क्लिक बटन से सुरक्षित रूल भरकर ठीक वैसे ही Meta में कॉपी करें।',
                'The left panel mirrors Meta Ads Manager 1:1. Click below to preview safe rules for your exact campaign, then mirror them in Meta.'
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={applyRecommendedPreset}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#6366F1] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#4F46E5]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{L('নিরাপদ রুল বসিয়ে দেখান', 'सुरक्षित रूल भरकर दिखाएँ', 'Auto-fill Safe Rules')}</span>
              </button>
              <button
                type="button"
                onClick={resetToMetaBlank}
                className="inline-flex items-center gap-1 rounded-md border border-[#818CF8]/30 bg-[#161242] px-2.5 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:bg-[#1E1957] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>{L('ফাঁকা রিসেট', 'खाली रीसेट', 'Reset blank')}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {/* Campaign-specific Verdict */}
            <div className="rounded-lg border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FCD34D]" />
                <div>
                  <div className="text-[11.5px] font-bold text-[#FDE68A]">{advice.verdictTitle}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#E2E8F0]">
                    {advice.verdictReason}
                  </p>
                </div>
              </div>
            </div>

            {/* What TO add */}
            <div className="rounded-lg border border-[#34D399]/30 bg-[#10B981]/10 p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#6EE7B7]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{L('এখানে কী অ্যাড করা উচিত', 'यहाँ क्या ऐड करना चाहिए', 'What TO add')}</span>
              </div>
              <ul className="mt-1.5 space-y-1.5 text-[11px] leading-relaxed text-[#E2E8F0]">
                {advice.whatToAdd.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            </div>

            {/* What NOT to add */}
            <div className="rounded-lg border border-[#F87171]/30 bg-[#EF4444]/10 p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#FCA5A5]">
                <XCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{L('কী একদমই অ্যাড করবেন না', 'क्या बिल्कुल ऐड न करें', 'What NOT to add')}</span>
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
