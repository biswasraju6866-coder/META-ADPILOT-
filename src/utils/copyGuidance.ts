import type { GuideLanguage, StageId } from '../types/campaign';
import { tr } from '../data/presets';

export interface CopyFieldMeta {
  id: string;
  label: {
    bn: string;
    hi: string;
    en: string;
  };
}

export const STAGE_COPY_ORDER: Partial<Record<StageId, CopyFieldMeta[]>> = {
  campaign: [
    {
      id: 'campaignName',
      label: { bn: 'Campaign Name', hi: 'Campaign Name', en: 'Campaign Name' },
    },
    {
      id: 'dailyBudget',
      label: { bn: 'Daily Budget', hi: 'Daily Budget', en: 'Daily Budget' },
    },
  ],
  adset: [
    {
      id: 'adSetName',
      label: { bn: 'Ad Set Name', hi: 'Ad Set Name', en: 'Ad Set Name' },
    },
    {
      id: 'conversionLocation',
      label: { bn: 'Conversion Location', hi: 'Conversion Location', en: 'Conversion Location' },
    },
    {
      id: 'locationsAll',
      label: { bn: 'Target Locations', hi: 'Target Locations', en: 'Target Locations' },
    },
    {
      id: 'interestsAll',
      label: { bn: 'Detailed Targeting / Interests', hi: 'Detailed Targeting / Interests', en: 'Detailed Targeting / Interests' },
    },
  ],
  ad: [
    {
      id: 'adName',
      label: { bn: 'Ad Name', hi: 'Ad Name', en: 'Ad Name' },
    },
    {
      id: 'primaryText-0',
      label: { bn: 'Primary Text', hi: 'Primary Text', en: 'Primary Text' },
    },
    {
      id: 'headline-0',
      label: { bn: 'Headline', hi: 'Headline', en: 'Headline' },
    },
    {
      id: 'description-0',
      label: { bn: 'Description', hi: 'Description', en: 'Description' },
    },
    {
      id: 'callToAction',
      label: { bn: 'Call to Action (CTA)', hi: 'Call to Action (CTA)', en: 'Call to Action (CTA)' },
    },
    {
      id: 'bannerText',
      label: { bn: 'Banner Text', hi: 'Banner Text', en: 'Banner Text' },
    },
    {
      id: 'videoScript',
      label: { bn: 'Video Script', hi: 'Video Script', en: 'Video Script' },
    },
    {
      id: 'destinationTitle',
      label: { bn: 'Destination / Form Title', hi: 'Destination / Form Title', en: 'Destination / Form Title' },
    },
  ],
};

export interface NextCopyGuidance {
  nextFieldId: string | null;
  nextFieldLabel: string | null;
  stageComplete: boolean;
  copiedInStage: number;
  totalInStage: number;
  message: string;
}

export function getNextCopyGuidance(
  stage: StageId,
  copiedFieldIds: string[],
  guideLanguage: GuideLanguage,
): NextCopyGuidance {
  const fields = STAGE_COPY_ORDER[stage] ?? [];
  const copiedInStage = fields.filter((f) => copiedFieldIds.includes(f.id)).length;
  const nextField = fields.find((f) => !copiedFieldIds.includes(f.id)) ?? null;

  if (fields.length === 0) {
    return {
      nextFieldId: null,
      nextFieldLabel: null,
      stageComplete: false,
      copiedInStage: 0,
      totalInStage: 0,
      message: '',
    };
  }

  if (!nextField) {
    return {
      nextFieldId: null,
      nextFieldLabel: null,
      stageComplete: true,
      copiedInStage,
      totalInStage: fields.length,
      message: tr(
        guideLanguage,
        'এই ধাপের সব প্রয়োজনীয় অংশ কপি করা শেষ! এবার নিচের "Next" বাটনে ক্লিক করে পরের ধাপে যান।',
        'इस चरण के सभी ज़रूरी हिस्से कॉपी हो गए हैं! अब नीचे "Next" बटन पर क्लिक करके अगले चरण में जाएं।',
        'All key items in this stage are copied! Click "Next" below to move to the next step.',
      ),
    };
  }

  const label = tr(guideLanguage, nextField.label.bn, nextField.label.hi, nextField.label.en);
  const hasCopiedAny = copiedFieldIds.length > 0;

  const message = hasCopiedAny
    ? tr(
        guideLanguage,
        `পরের ধাপ: "${label}" কপি করুন (ব্লিঙ্কিং বাটন দেখুন) এবং Meta Ads Manager-এ পেস্ট করুন।`,
        `अगला कदम: "${label}" कॉपी करें (ब्लिंक करता बटन देखें) और Meta Ads Manager में पेस्ट करें।`,
        `Next step: Copy "${label}" (see the blinking button) and paste it into Meta Ads Manager.`,
      )
    : tr(
        guideLanguage,
        `শুরু করতে প্রথমে "${label}" কপি করুন এবং Meta Ads Manager-এ পেস্ট করুন।`,
        `शुरू करने के लिए पहले "${label}" कॉपी करें और Meta Ads Manager में पेस्ट करें।`,
        `Start by copying "${label}" and pasting it into Meta Ads Manager.`,
      );

  return {
    nextFieldId: nextField.id,
    nextFieldLabel: label,
    stageComplete: false,
    copiedInStage,
    totalInStage: fields.length,
    message,
  };
}
