import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  ImagePlus,
  MessageCircle,
  MoreHorizontal,
  MousePointerClick,
  Share2,
  Smartphone,
  ThumbsUp,
  Trash2,
  Video,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import { CTA_OPTIONS, tr } from '../data/presets';
import { CopyActionButton } from './CopyActionButton';

interface AdLevelViewProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  copiedFieldIds: string[];
  customCreativeImage?: string;
  onCopied: (fieldId: string) => void;
  onUploadCreativeImage: (dataUrl: string | undefined) => void;
  onUpdateAdStep: (updater: (prev: CampaignPlan['adStep']) => CampaignPlan['adStep']) => void;
  onLaunchFullPublish?: (stage: 'campaign' | 'adset' | 'ad') => void;
}

export function AdLevelView({
  business,
  plan,
  guideLanguage,
  copiedFieldIds,
  customCreativeImage,
  onCopied,
  onUploadCreativeImage,
  onUpdateAdStep,
  onLaunchFullPublish,
}: AdLevelViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const ad = plan.adStep;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [primaryIdx, setPrimaryIdx] = useState(0);
  const [headlineIdx, setHeadlineIdx] = useState(0);
  const [descIdx, setDescIdx] = useState(0);
  const [previewChannel, setPreviewChannel] = useState<'facebook' | 'instagram' | 'stories'>('facebook');

  const activePrimary = ad.primaryTextVariations[primaryIdx] ?? ad.primaryTextVariations[0];
  const activeHeadline = ad.headlineVariations[headlineIdx] ?? ad.headlineVariations[0];
  const activeDesc = ad.descriptionVariations[descIdx] ?? ad.descriptionVariations[0];

  const pageDisplay = business.facebookPageName || business.companyName;
  const palette =
    ad.creativeBlueprint.colorPalette?.length >= 2
      ? ad.creativeBlueprint.colorPalette
      : ['#0F172A', '#4F46E5', '#F8FAFC'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCreativeImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const updatePrimaryText = (val: string) => {
    onUpdateAdStep((prev) => ({
      ...prev,
      primaryTextVariations: prev.primaryTextVariations.map((item, i) =>
        i === primaryIdx ? { ...item, text: val } : item
      ),
    }));
  };

  const updateHeadlineText = (val: string) => {
    onUpdateAdStep((prev) => ({
      ...prev,
      headlineVariations: prev.headlineVariations.map((item, i) =>
        i === headlineIdx ? { ...item, text: val } : item
      ),
    }));
  };

  const updateDescText = (val: string) => {
    onUpdateAdStep((prev) => ({
      ...prev,
      descriptionVariations: prev.descriptionVariations.map((item, i) =>
        i === descIdx ? { ...item, text: val } : item
      ),
    }));
  };

  return (
    <div className="mx-auto grid max-w-[1060px] grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Left Column: Meta Ad Setup Form Cards (7 cols) */}
      <div className="space-y-4 lg:col-span-7">
        {onLaunchFullPublish && (
          <div className="flex flex-col gap-2.5 rounded-xl border border-[#34D399]/35 bg-[#0B3C96]/95 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <div className="font-bold text-[#F8FAFC]">
                {L(
                  'ব্লিঙ্কিং অ্যাড সেটআপ ও পাবলিশ গাইড',
                  'ब्लिंकिंग ऐड सेटअप और पब्लिश गाइड',
                  'Interactive Ad Setup → Publish Guide'
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-[#CBD5E1]">
                {L(
                  'Ad Name → Primary Text → Headline → Description → Quick Replies → Publish পর্যন্ত প্রতিটি কপি বাটন ব্লিংক করবে।',
                  'हर Copy और Publish बटन क्रम से ब्लिंक करेगा।',
                  'Every Copy button blinks in order all the way to the green Publish button.'
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onLaunchFullPublish('ad')}
              className="meta-blink-target inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-[#042F2E] hover:bg-[#34D399]"
            >
              <MousePointerClick className="h-4 w-4" />
              <span>
                {L('শুরু করুন → Publish', 'शुरू करें → Publish', 'Start Ad → Publish')}
              </span>
            </button>
          </div>
        )}

        {/* Card 1: Ad name */}
        <section
          data-voice-zone="ad-name"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">Ad name</h3>
            </div>
            <CopyActionButton
              fieldId="adName"
              value={ad.adName}
              isCopiedBefore={copiedFieldIds.includes('adName')}
              onCopied={onCopied}
              guideLanguage={guideLanguage}
            />
          </div>
          <input
            type="text"
            value={ad.adName}
            onChange={(e) => onUpdateAdStep((prev) => ({ ...prev, adName: e.target.value }))}
            className="mt-3 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
          />
        </section>

        {/* Card 2: Identity & Ad setup */}
        <section className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Identity & Ad setup</h3>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/75 p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">Facebook Page</div>
              <div className="mt-1 text-xs font-bold text-[#F8FAFC]">{pageDisplay}</div>
            </div>
            <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/75 p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">Format</div>
              <div className="mt-1 text-xs font-bold text-[#F8FAFC]">{ad.adFormat}</div>
            </div>
          </div>
        </section>

        {/* Card 3: Ad creative (Primary text, Headline, Description, CTA) */}
        <section className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
            <h3 className="text-sm font-bold text-[#F8FAFC]">Ad creative — Text & Copy</h3>
          </div>

          <div className="mt-4 space-y-5">
            {/* Primary Text */}
            <div data-voice-zone="ad-primary-text">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#F8FAFC]">
                  Primary text{' '}
                  <span className="font-normal text-[#94A3B8]">
                    ({L('ছবির উপরে যে বড় লেখাটি দেখায়', 'इमेज के ऊपर दिखने वाला मुख्य टेक्स्ट', 'Main caption above the image')})
                  </span>
                </label>
                <CopyActionButton
                  fieldId={`primaryText-${primaryIdx}`}
                  value={activePrimary?.text ?? ''}
                  isCopiedBefore={copiedFieldIds.includes(`primaryText-${primaryIdx}`)}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                />
              </div>

              {/* Variation switcher */}
              <div className="mt-2 flex flex-wrap gap-1 rounded-lg border border-[#818CF8]/20 bg-[#0B3C96] p-1">
                {ad.primaryTextVariations.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPrimaryIdx(i)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      primaryIdx === i
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#94A3B8] hover:bg-[#185AC0] hover:text-white'
                    }`}
                  >
                    {i + 1}. {v.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={5}
                value={activePrimary?.text ?? ''}
                onChange={(e) => updatePrimaryText(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2.5 text-sm leading-relaxed text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/25"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>
                  {L(
                    'আপনি চাইলে সরাসরি এখানে এডিট করতে পারবেন—ডান পাশের প্রিভিউ সাথে সাথে বদলে যাবে।',
                    'आप यहाँ सीधे एडिट कर सकते हैं—दाईं ओर लाइव प्रीव्यू तुरंत अपडेट होगा।',
                    'Editable: changes update the live ad preview on the right.'
                  )}
                </span>
                <span className="font-mono-num">{(activePrimary?.text ?? '').length} chars</span>
              </div>
            </div>

            {/* Headline */}
            <div data-voice-zone="ad-headline" className="border-t border-[#818CF8]/18 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#F8FAFC]">
                  Headline{' '}
                  <span className="font-normal text-[#94A3B8]">
                    ({L('ছবির নিচে বোল্ড টাইটেল', 'इमेज के नीचे बोल्ड टाइटल', 'Bold title below image')})
                  </span>
                </label>
                <CopyActionButton
                  fieldId={`headline-${headlineIdx}`}
                  value={activeHeadline?.text ?? ''}
                  isCopiedBefore={copiedFieldIds.includes(`headline-${headlineIdx}`)}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                />
              </div>

              <div className="mt-2 flex flex-wrap gap-1 rounded-lg border border-[#818CF8]/20 bg-[#0B3C96] p-1">
                {ad.headlineVariations.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setHeadlineIdx(i)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      headlineIdx === i
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#94A3B8] hover:bg-[#185AC0] hover:text-white'
                    }`}
                  >
                    {i + 1}. {v.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={activeHeadline?.text ?? ''}
                onChange={(e) => updateHeadlineText(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm font-semibold text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
              />
            </div>

            {/* Description */}
            <div data-voice-zone="ad-description" className="border-t border-[#818CF8]/18 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#F8FAFC]">
                  Description{' '}
                  <span className="font-normal text-[#94A3B8]">
                    ({L('হেডলাইনের নিচের ছোট লাইন', 'हेडलाइन के नीचे की छोटी लाइन', 'Optional sub-line below headline')})
                  </span>
                </label>
                <CopyActionButton
                  fieldId={`description-${descIdx}`}
                  value={activeDesc?.text ?? ''}
                  isCopiedBefore={copiedFieldIds.includes(`description-${descIdx}`)}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                />
              </div>

              <div className="mt-2 flex flex-wrap gap-1 rounded-lg border border-[#818CF8]/20 bg-[#0B3C96] p-1">
                {ad.descriptionVariations.map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setDescIdx(i)}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      descIdx === i
                        ? 'bg-[#6366F1] text-white'
                        : 'text-[#94A3B8] hover:bg-[#185AC0] hover:text-white'
                    }`}
                  >
                    {i + 1}. {v.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={activeDesc?.text ?? ''}
                onChange={(e) => updateDescText(e.target.value)}
                className="mt-2 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
              />
            </div>

            {/* Call to Action */}
            <div data-voice-zone="ad-cta" className="border-t border-[#818CF8]/18 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#F8FAFC]">Call to action</label>
                <CopyActionButton
                  fieldId="callToAction"
                  value={ad.callToAction}
                  isCopiedBefore={copiedFieldIds.includes('callToAction')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                />
              </div>
              <select
                value={CTA_OPTIONS.includes(ad.callToAction) ? ad.callToAction : CTA_OPTIONS[0]}
                onChange={(e) =>
                  onUpdateAdStep((prev) => ({ ...prev, callToAction: e.target.value }))
                }
                className="mt-2 w-full rounded-lg border border-[#818CF8]/30 bg-[#0B3C96] px-3 py-2 text-sm font-medium text-[#F8FAFC] focus:border-[#818CF8] focus:outline-none"
              >
                {!CTA_OPTIONS.includes(ad.callToAction) && (
                  <option value={ad.callToAction}>{ad.callToAction}</option>
                )}
                {CTA_OPTIONS.map((cta) => (
                  <option key={cta} value={cta}>
                    {cta}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Card 4: Ad Creative Visual & Video Script Blueprint */}
        <section
          data-voice-zone="ad-creative"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                {L(
                  'অ্যাড ক্রিয়েটিভ গাইড (ছবি / ব্যানার / ভিডিও)',
                  'ऐड क्रिएटिव गाइड (इमेज / बैनर / वीडियो)',
                  'Ad Creative Blueprint (Image / Banner / Video)'
                )}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/40 bg-[#6366F1]/25 px-3 py-1.5 text-xs font-semibold text-[#E0E7FF] transition-colors hover:bg-[#6366F1] hover:text-white whitespace-nowrap"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>
                  {L(
                    'নিজের ছবি আপলোড করে প্রিভিউ দেখুন',
                    'अपनी इमेज अपलोड करके प्रीव्यू देखें',
                    'Upload image to preview'
                  )}
                </span>
              </button>
              {customCreativeImage && (
                <button
                  type="button"
                  onClick={() => onUploadCreativeImage(undefined)}
                  aria-label="Remove uploaded image"
                  className="rounded-md border border-[#818CF8]/25 p-1.5 text-[#94A3B8] hover:border-[#F87171]/40 hover:text-[#FCA5A5]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/75 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Recommended Format</div>
                <div className="mt-1 font-semibold text-[#F8FAFC]">
                  {ad.creativeBlueprint.recommendedFormat}
                </div>
              </div>
              <div className="rounded-lg border border-[#818CF8]/18 bg-[#124899]/75 p-3">
                <div className="text-[11px] font-semibold text-[#94A3B8]">Image / Video Dimensions</div>
                <div className="font-mono-num mt-1 font-semibold text-[#F8FAFC]">
                  {ad.creativeBlueprint.aspectRatios}
                </div>
              </div>
            </div>

            <div>
              <div className="font-semibold text-[#E2E8F0]">
                {L('ছবি বা ডিজাইনে কী থাকবে:', 'इमेज या डिज़ाइन में क्या रखें:', 'Visual Concept:')}
              </div>
              <p className="mt-1 leading-relaxed text-[#CBD5E1]">
                {ad.creativeBlueprint.visualConcept}
              </p>
            </div>

            {/* Banner Text Overlay Copy Box */}
            <div className="rounded-lg border border-[#818CF8]/20 bg-[#124899]/75 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#F8FAFC]">
                  {L(
                    'ব্যানার / ছবির ওপর যা লিখবেন (Canva / ডিজাইনারকে দিন):',
                    'बैनर / इमेज के ऊपर क्या लिखें (Canva या डिज़ाइनर को दें):',
                    'Exact Text to Place on Your Ad Banner:'
                  )}
                </span>
                <CopyActionButton
                  fieldId="bannerText"
                  value={`${ad.creativeBlueprint.bannerTopText}\n${ad.creativeBlueprint.bannerMainHeadline}\n${ad.creativeBlueprint.bannerSubtext}\n[${ad.creativeBlueprint.bannerCtaButton}]`}
                  isCopiedBefore={copiedFieldIds.includes('bannerText')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                />
              </div>
              <div className="mt-2 space-y-1 text-[#E2E8F0]">
                <div>
                  <span className="text-[#94A3B8]">Top line:</span> {ad.creativeBlueprint.bannerTopText}
                </div>
                <div className="font-bold text-[#F8FAFC]">
                  <span className="font-normal text-[#94A3B8]">Main headline:</span>{' '}
                  {ad.creativeBlueprint.bannerMainHeadline}
                </div>
                <div>
                  <span className="text-[#94A3B8]">Sub-line:</span> {ad.creativeBlueprint.bannerSubtext}
                </div>
                <div>
                  <span className="text-[#94A3B8]">Button on banner:</span>{' '}
                  {ad.creativeBlueprint.bannerCtaButton}
                </div>
              </div>
            </div>

            {/* 15s Video / Reels Script */}
            <div className="rounded-lg border border-[#818CF8]/20 bg-[#0E3B82]/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-[#F8FAFC]">
                  <Video className="h-3.5 w-3.5 text-[#A5B4FC]" />
                  <span>
                    {L(
                      '১৫ সেকেন্ডের রিলস / ভিডিও স্ক্রিপ্ট',
                      '15 सेकंड की रील्स / वीडियो स्क्रिप्ट',
                      '15-Second Reels / Video Script'
                    )}
                  </span>
                </div>
                <CopyActionButton
                  fieldId="videoScript"
                  value={ad.creativeBlueprint.videoScriptHook}
                  isCopiedBefore={copiedFieldIds.includes('videoScript')}
                  onCopied={onCopied}
                  guideLanguage={guideLanguage}
                  compact
                />
              </div>
              <p className="mt-2 whitespace-pre-line leading-relaxed text-[#CBD5E1]">
                {ad.creativeBlueprint.videoScriptHook}
              </p>
            </div>
          </div>
        </section>

        {/* Card 5: Destination / Instant Form / WhatsApp Setup */}
        <section
          data-voice-zone="ad-destination"
          className="rounded-xl border border-[#818CF8]/22 bg-[#0E3B82]/88 p-4 backdrop-blur-md sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#34D399]" />
              <h3 className="text-sm font-bold text-[#F8FAFC]">
                Destination — {ad.destinationSetup.destinationType}
              </h3>
            </div>
            <CopyActionButton
              fieldId="destinationTitle"
              value={`${ad.destinationSetup.formOrGreetingTitle}\n${ad.destinationSetup.questionsOrQuickReplies.join('\n')}\n${ad.destinationSetup.thankYouOrUrlNote}`}
              isCopiedBefore={copiedFieldIds.includes('destinationTitle')}
              onCopied={onCopied}
              guideLanguage={guideLanguage}
              compact
            />
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
            {ad.destinationSetup.setupInstructions}
          </p>

          <div className="mt-3 space-y-2.5 rounded-lg border border-[#818CF8]/20 bg-[#124899]/75 p-3.5 text-xs">
            <div>
              <div className="text-[11px] font-semibold text-[#94A3B8]">
                {L(
                  'ফর্মের হেডলাইন / ওয়েলকাম মেসেজ:',
                  'फॉर्म हेडलाइन / वेलकम मैसेज:',
                  'Form Headline / Welcome Greeting:'
                )}
              </div>
              <div className="mt-0.5 font-semibold text-[#F8FAFC]">
                {ad.destinationSetup.formOrGreetingTitle}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-[#94A3B8]">
                {L(
                  'প্রশ্ন / কুইক রিপ্লাই (কপি করে বসান):',
                  'सवाल / क्विक रिप्लाई (कॉपी करके लगाएं):',
                  'Questions / Quick Replies:'
                )}
              </div>
              <ul className="mt-1 space-y-1.5 text-[#E2E8F0]">
                {ad.destinationSetup.questionsOrQuickReplies.map((q, idx) => (
                  <li key={idx} className="flex items-center justify-between gap-2">
                    <span>
                      {idx + 1}. {q}
                    </span>
                    <CopyActionButton
                      fieldId={`dest-q-${idx}`}
                      value={q}
                      isCopiedBefore={copiedFieldIds.includes(`dest-q-${idx}`)}
                      onCopied={onCopied}
                      guideLanguage={guideLanguage}
                      compact
                    />
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#818CF8]/18 pt-2">
              <div className="text-[11px] font-semibold text-[#94A3B8]">
                {L(
                  'ধন্যবাদ স্ক্রিন / লিংক নোট:',
                  'थैंक यू स्क्रीन / लिंक नोट:',
                  'Thank You Message / URL Note:'
                )}
              </div>
              <div className="mt-0.5 text-[#E2E8F0]">{ad.destinationSetup.thankYouOrUrlNote}</div>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Authentic Live Ad Preview (5 cols) */}
      <div data-voice-zone="ad-preview" className="lg:sticky lg:top-4 lg:col-span-5">
        <div className="rounded-xl border border-[#818CF8]/25 bg-[#0E3B82]/90 p-4 shadow-[0_14px_40px_rgba(3,2,18,0.6)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 border-b border-[#818CF8]/20 pb-3">
            <h4 className="text-xs font-bold text-[#F8FAFC]">Ad preview</h4>
            <div className="flex items-center gap-1 rounded-md border border-[#818CF8]/20 bg-[#0B3C96] p-0.5">
              {(
                [
                  { id: 'facebook', label: 'FB Feed' },
                  { id: 'instagram', label: 'IG Feed' },
                  { id: 'stories', label: 'Stories' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewChannel(tab.id)}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    previewChannel === tab.id
                      ? 'bg-[#6366F1] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Mockup Frame (Realistic Facebook/Instagram post card so users see real ad appearance) */}
          <div className="mt-4">
            {previewChannel === 'stories' ? (
              <div
                className="relative mx-auto flex aspect-[9/16] max-w-[270px] flex-col justify-between overflow-hidden rounded-xl border border-[#818CF8]/30 p-4 text-white shadow-xl"
                style={{
                  background: customCreativeImage
                    ? '#0F172A'
                    : `linear-gradient(160deg, ${palette[0]} 0%, ${palette[1]} 100%)`,
                }}
              >
                {customCreativeImage && (
                  <img
                    src={customCreativeImage}
                    alt="Uploaded ad creative preview"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                {customCreativeImage && (
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/45" />
                )}

                <div className="relative z-10 flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xs font-bold text-[#1877F2]">
                    {pageDisplay.slice(0, 1)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{pageDisplay}</div>
                    <div className="text-[10px] text-white/85">Sponsored</div>
                  </div>
                </div>

                {!customCreativeImage && (
                  <div className="relative z-10 my-auto text-center">
                    <div className="text-[11px] font-semibold tracking-wide text-white/85">
                      {ad.creativeBlueprint.bannerTopText}
                    </div>
                    <div className="mt-2 text-lg leading-snug font-bold">
                      {ad.creativeBlueprint.bannerMainHeadline}
                    </div>
                    <div className="mt-2 text-xs text-white/90">
                      {ad.creativeBlueprint.bannerSubtext}
                    </div>
                  </div>
                )}

                <div className="relative z-10 space-y-2 text-center">
                  <div className="line-clamp-2 text-[11px] text-white/95">
                    {activeHeadline?.text}
                  </div>
                  <div className="inline-flex items-center gap-1 rounded-md bg-white px-4 py-1.5 text-xs font-bold text-[#1C1E21]">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>{ad.callToAction}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-[#818CF8]/25 bg-white shadow-xl">
                {/* Post Header */}
                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-sm font-bold text-white">
                      {pageDisplay.slice(0, 1)}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-[#1C1E21]">{pageDisplay}</div>
                      <div className="flex items-center gap-1 text-[11px] text-[#606770]">
                        <span>Sponsored</span>
                        <span aria-hidden="true">·</span>
                        <Globe className="h-3 w-3" />
                      </div>
                    </div>
                  </div>
                  <MoreHorizontal className="h-4 w-4 text-[#606770]" />
                </div>

                {/* Primary Text (on FB feed appears above image) */}
                {previewChannel === 'facebook' && (
                  <div className="px-3.5 pb-2.5 text-xs leading-relaxed whitespace-pre-line text-[#1C1E21]">
                    {activePrimary?.text}
                  </div>
                )}

                {/* Visual Creative Banner (User uploaded OR AI Styled Banner Blueprint) */}
                {customCreativeImage ? (
                  <div className="aspect-square w-full bg-[#F0F2F5]">
                    <img
                      src={customCreativeImage}
                      alt="Ad creative preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="flex aspect-square w-full flex-col justify-between p-6 text-white"
                    style={{
                      background: `linear-gradient(135deg, ${palette[0]} 0%, ${palette[1]} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-white/85">
                      <span>{pageDisplay}</span>
                      <span>{ad.creativeBlueprint.bannerTopText}</span>
                    </div>

                    <div className="my-auto py-4">
                      <div className="text-xl leading-snug font-bold tracking-tight [text-wrap:balance]">
                        {ad.creativeBlueprint.bannerMainHeadline}
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-white/90">
                        {ad.creativeBlueprint.bannerSubtext}
                      </p>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="rounded-md bg-white px-3.5 py-1.5 text-xs font-bold text-[#1C1E21]">
                        {ad.creativeBlueprint.bannerCtaButton}
                      </span>
                      <span className="text-[10px] text-white/75">
                        {L('স্যাম্পল ব্যানার লেআউট', 'सैंपल बैनर लेआउट', 'Sample banner layout')}
                      </span>
                    </div>
                  </div>
                )}

                {/* Headline + Description + CTA Strip */}
                <div className="flex items-center justify-between gap-3 border-t border-[#EBEDF0] bg-[#F0F2F5] px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] font-medium text-[#606770]">
                      {ad.destinationSetup.destinationType}
                    </div>
                    <div className="truncate text-xs font-bold text-[#1C1E21]">
                      {activeHeadline?.text}
                    </div>
                    <div className="truncate text-[11px] text-[#606770]">
                      {activeDesc?.text}
                    </div>
                  </div>
                  <span className="rounded-md bg-[#E4E6EB] px-3 py-1.5 text-xs font-bold text-[#1C1E21] whitespace-nowrap shrink-0">
                    {ad.callToAction}
                  </span>
                </div>

                {/* Instagram Caption below image */}
                {previewChannel === 'instagram' && (
                  <div className="border-t border-[#EBEDF0] px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line text-[#1C1E21]">
                    <span className="mr-1.5 font-bold">{pageDisplay}</span>
                    {activePrimary?.text}
                  </div>
                )}

                {/* Social Bar */}
                <div className="grid grid-cols-3 border-t border-[#EBEDF0] px-2 py-2 text-[11px] font-semibold text-[#606770]">
                  <div className="flex items-center justify-center gap-1.5">
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>Like</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Comment</span>
                  </div>
                  <div className="flex items-center justify-center gap-1.5">
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-[#94A3B8]">
            {L(
              'উপরে বাম পাশের Primary text, Headline বা Description বদলালে এখানে লাইভ প্রিভিউ সাথে সাথে দেখাবে।',
              'बाईं ओर Primary text, Headline या इमेज बदलने पर यह लाइव प्रीव्यू तुरंत अपडेट होगा।',
              'Switching variations or uploading your image immediately updates this live preview.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
