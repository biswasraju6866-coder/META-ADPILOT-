import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Flame,
  Layers,
  Loader2,
  Megaphone,
  MessageSquareQuote,
  Music,
  Palette,
  Play,
  Scissors,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type { BusinessProfile, GuideLanguage } from '../types/campaign';
import {
  CREATIVE_AI_DURATIONS,
  CREATIVE_AI_LAST_KEY,
  CREATIVE_AI_PLATFORMS,
  formatCreativePackAsText,
  loadSavedCreativePacks,
  saveCreativePacks,
  type CreativeAiPack,
  type CreativeAiPlatform,
} from '../types/creativeAi';
import { VIRAL_COUNTRIES } from '../types/viralVideos';
import { tr } from '../data/presets';
import {
  playClickTone,
  playErrorTone,
  playStepComplete,
  playStepStart,
  playSuccessFanfare,
  previewSfxCue,
  speakStudioVoice,
  stopStudioVoice,
  unlockStudioAudio,
} from '../utils/studioSound';

interface CreativeAiWorkspaceProps {
  business: BusinessProfile;
  guideLanguage: GuideLanguage;
}

type InnerTab = 'studio' | 'saved';
type DeliverableFilter = 'all' | 'script' | 'editing' | 'music' | 'graphics' | 'sfx' | 'caption';

interface PipelineStepState {
  id: string;
  label: string;
  voiceLabel: string;
  status: 'pending' | 'running' | 'done' | 'skipped';
  percentTag: string;
}

const DEFAULT_PIPELINE_STEPS: PipelineStepState[] = [
  { id: 'brief', label: 'Reading brand profile, offer & target audience', voiceLabel: 'Reading your brand profile and offer.', status: 'pending', percentTag: '14%' },
  { id: 'ad_library', label: 'Searching Meta Ad Library for winning ads', voiceLabel: 'Searching Meta Ad Library for winning ads.', status: 'pending', percentTag: '30%' },
  { id: 'viral_reels', label: 'Finding viral Instagram & Facebook Reels', voiceLabel: 'Finding viral Instagram and Facebook Reels.', status: 'pending', percentTag: '48%' },
  { id: 'brand_style', label: 'Crafting Signature Brand Style & color palette', voiceLabel: 'Crafting your signature brand style and color palette.', status: 'pending', percentTag: '68%' },
  { id: 'script', label: 'Writing hook-first Script & scene storyboard', voiceLabel: 'Writing your hook-first script and scenes.', status: 'pending', percentTag: '80%' },
  { id: 'production', label: 'Building Editing Prompt, Music, Motion Graphics & SFX', voiceLabel: 'Building editing prompt, background music, motion graphics, and sound effects.', status: 'pending', percentTag: '92%' },
  { id: 'caption', label: 'Finalizing Brand Caption & studio pack', voiceLabel: 'Finalizing your caption and studio pack.', status: 'pending', percentTag: '100%' },
];

function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Source';
  }
}

export function CreativeAiWorkspace({ business, guideLanguage }: CreativeAiWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [brandName, setBrandName] = useState(() => business.companyName || business.facebookPageName || '');
  const [productOrService, setProductOrService] = useState(() => business.productOrService || '');
  const [keyOffer, setKeyOffer] = useState(() => business.keyOffer || '');
  const [targetAudience, setTargetAudience] = useState(() => business.targetAudience || '');
  const [platform, setPlatform] = useState<CreativeAiPlatform>('Instagram Reels');
  const [durationSec, setDurationSec] = useState<number>(30);
  const [country, setCountry] = useState<string>('IN');
  const [extraDirection, setExtraDirection] = useState<string>(() => {
    try {
      return localStorage.getItem('adpilot_creative_ai_idea_draft_v1') || '';
    } catch {
      return '';
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem('adpilot_creative_ai_sfx_enabled_v1');
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  });
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('adpilot_creative_ai_voice_enabled_v1') === 'true';
    } catch {
      return false;
    }
  });

  const [innerTab, setInnerTab] = useState<InnerTab>('studio');
  const [deliverableFilter, setDeliverableFilter] = useState<DeliverableFilter>('all');

  const [activePack, setActivePack] = useState<CreativeAiPack | null>(() => {
    try {
      const raw = localStorage.getItem(CREATIVE_AI_LAST_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as CreativeAiPack;
    } catch {
      return null;
    }
  });
  const [savedPacks, setSavedPacks] = useState<CreativeAiPack[]>(loadSavedCreativePacks);

  const [isGenerating, setIsGenerating] = useState(false);
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStepState[]>(DEFAULT_PIPELINE_STEPS);
  const [progressPercent, setProgressPercent] = useState(0);
  const [consoleLine, setConsoleLine] = useState('> ready -> enter your brand and click generate');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const lastSpokenStepRef = useRef<string>('');

  useEffect(() => {
    try {
      if (activePack) {
        localStorage.setItem(CREATIVE_AI_LAST_KEY, JSON.stringify(activePack));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [activePack]);

  useEffect(() => {
    try {
      localStorage.setItem('adpilot_creative_ai_idea_draft_v1', extraDirection);
    } catch {
      // Ignore storage quota errors
    }
  }, [extraDirection]);

  useEffect(() => {
    try {
      localStorage.setItem('adpilot_creative_ai_sfx_enabled_v1', soundEnabled ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('adpilot_creative_ai_voice_enabled_v1', voiceEnabled ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  }, [voiceEnabled]);

  useEffect(() => {
    return () => {
      stopStudioVoice();
    };
  }, []);

  const sfx = (fn: () => void) => {
    if (soundEnabled) {
      unlockStudioAudio();
      fn();
    }
  };

  const say = (text: string, interrupt = true) => {
    if (voiceEnabled && text.trim()) {
      speakStudioVoice(text, guideLanguage, { interrupt });
    }
  };

  const savedIdSet = useMemo(() => new Set(savedPacks.map((p) => p.id)), [savedPacks]);
  const completedCount = useMemo(
    () => pipelineSteps.filter((s) => s.status === 'done' || s.status === 'skipped').length,
    [pipelineSteps]
  );

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      sfx(playClickTone);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    }
  };

  const handleToggleSave = (pack: CreativeAiPack) => {
    sfx(playClickTone);
    setSavedPacks((prev) => {
      const exists = prev.some((item) => item.id === pack.id);
      const next = exists ? prev.filter((item) => item.id !== pack.id) : [pack, ...prev];
      saveCreativePacks(next);
      return next;
    });
  };

  const handleSyncFromBrief = () => {
    sfx(playClickTone);
    setBrandName(business.companyName || business.facebookPageName || '');
    setProductOrService(business.productOrService || '');
    setKeyOffer(business.keyOffer || '');
    setTargetAudience(business.targetAudience || '');
    say(L('ব্যবসার তথ্য লোড হয়েছে।', 'बिज़नेस की जानकारी लोड हो गई।', 'Business brief loaded.'));
  };

  const applyStepUpdate = (ev: {
    stepId: string;
    label: string;
    percent: number;
    consoleLine: string;
    status: 'running' | 'done' | 'skipped';
  }) => {
    setProgressPercent((prev) => Math.max(prev, ev.percent));
    setConsoleLine(ev.consoleLine);
    setPipelineSteps((prev) =>
      prev.map((step) =>
        step.id === ev.stepId ? { ...step, label: ev.label, status: ev.status } : step
      )
    );

    if (ev.status === 'running' && lastSpokenStepRef.current !== `${ev.stepId}:run`) {
      lastSpokenStepRef.current = `${ev.stepId}:run`;
      sfx(playStepStart);
      say(ev.label, true);
    } else if ((ev.status === 'done' || ev.status === 'skipped') && lastSpokenStepRef.current !== `${ev.stepId}:done`) {
      lastSpokenStepRef.current = `${ev.stepId}:done`;
      sfx(playStepComplete);
    }
  };

  const handleGenerate = async () => {
    unlockStudioAudio();
    const cleanBrand = brandName.trim();
    const cleanProduct = productOrService.trim();
    const cleanIdea = extraDirection.trim();
    if (!cleanBrand && !cleanProduct && !cleanIdea) {
      sfx(playErrorTone);
      const msg = L(
        'নিচের বড় আইডিয়া বক্সে আপনি কী বানাতে চান লিখুন (অথবা ব্র্যান্ড/সার্ভিসের নাম দিন)।',
        'नीचे बड़े आइडिया बॉक्स में लिखें आप क्या बनाना चाहते हैं (या ब्रांड/सर्विस का नाम दें)।',
        'Write what you want to create in the big Idea Box (or enter your Brand Name / Product).'
      );
      setError(msg);
      say(msg);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setInnerTab('studio');
    setProgressPercent(8);
    setConsoleLine(`> init -> Creative AI pipeline started for ${cleanBrand || cleanProduct}`);
    lastSpokenStepRef.current = '';
    setPipelineSteps(
      DEFAULT_PIPELINE_STEPS.map((s, i) => ({
        ...s,
        status: i === 0 ? 'running' : 'pending',
      }))
    );
    sfx(playStepStart);
    say(
      L(
        `${cleanBrand || cleanProduct}-এর জন্য অ্যাড লাইব্রেরি, ভাইরাল রিলস এবং ক্রিয়েটিভ স্টাইল তৈরি শুরু করছি।`,
        `${cleanBrand || cleanProduct} के लिए एड लाइब्रेरी, वायरल रील्स और क्रिएटिव पैक शुरू कर रहा हूँ।`,
        `Starting Creative AI for ${cleanBrand || cleanProduct}. Searching Ad Library, viral Reels, and building your unified brand style.`
      ),
      true
    );

    const payload = JSON.stringify({
      brandName: cleanBrand,
      productOrService: cleanProduct,
      keyOffer: keyOffer.trim(),
      targetAudience: targetAudience.trim(),
      platform,
      durationSec,
      country,
      extraDirection: extraDirection.trim(),
      business,
      guideLanguage,
    });

    try {
      const response = await fetch('/api/creative-ai/generate-pack-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });

      let receivedPack: CreativeAiPack | null = null;

      if (!response.ok || !response.body) {
        // Auto-fallback to standard JSON endpoint before giving up
        const fallbackRes = await fetch('/api/creative-ai/generate-pack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
        const fallbackText = await fallbackRes.text();
        if (fallbackRes.ok) {
          const parsedFallback = JSON.parse(fallbackText) as { pack?: CreativeAiPack; error?: string };
          if (parsedFallback.pack) {
            receivedPack = parsedFallback.pack;
          } else {
            throw new Error(parsedFallback.error || 'Creative AI returned an empty pack.');
          }
        } else {
          let errMsg = '';
          try {
            const parsed = JSON.parse(fallbackText) as { error?: string; message?: string };
            errMsg = parsed.error || parsed.message || '';
          } catch {
            // Non-JSON HTML error (e.g. 404 route not loaded or 502/504 proxy timeout)
          }
          if (!errMsg) {
            const statusCode = fallbackRes.status || response.status;
            if (statusCode === 404) {
              errMsg = 'Server route not loaded yet (HTTP 404). Please refresh/restart the preview once and try again.';
            } else if (statusCode === 502 || statusCode === 504) {
              errMsg = `Server gateway timeout (HTTP ${statusCode}). Please click Generate again.`;
            } else {
              const snippet = fallbackText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
              errMsg = `Creative AI request failed (HTTP ${statusCode})${snippet ? `: ${snippet}` : '.'}`;
            }
          }
          throw new Error(errMsg);
        }
      } else {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const processLine = (rawLine: string) => {
          const line = rawLine.trim();
          if (!line) return;
          try {
            const ev = JSON.parse(line) as
              | {
                  type: 'progress';
                  stepId: string;
                  label: string;
                  percent: number;
                  consoleLine: string;
                  status: 'running' | 'done' | 'skipped';
                }
              | { type: 'complete'; pack: CreativeAiPack }
              | { type: 'error'; message: string };

            if (ev.type === 'progress') {
              applyStepUpdate(ev);
            } else if (ev.type === 'complete' && ev.pack) {
              receivedPack = ev.pack;
            } else if (ev.type === 'error') {
              throw new Error(ev.message || 'Creative AI failed to generate pack.');
            }
          } catch (parseErr) {
            if (parseErr instanceof SyntaxError) return;
            throw parseErr;
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const rawLine of lines) processLine(rawLine);
        }
        if (buffer.trim()) processLine(buffer);
      }

      if (!receivedPack) {
        throw new Error('Creative AI stream ended without a completed pack. Please try again.');
      }

      setProgressPercent(100);
      setConsoleLine('> complete -> All 6 deliverables ready with unified brand style ✓');
      sfx(playSuccessFanfare);
      say(
        L(
          `তৈরি সম্পন্ন! ${receivedPack.brandStyle.styleName} স্টাইলে স্ক্রিপ্ট, এডিটিং প্রম্পট, মিউজিক, মোশন গ্রাফিক্স, সাউন্ড ও ক্যাপশন রেডি।`,
          `तैयार! ${receivedPack.brandStyle.styleName} स्टाइल में सभी 6 चीज़ें तैयार हैं।`,
          `Done! Your ${receivedPack.brandStyle.styleName} pack is ready with script, editing prompt, music, motion graphics, sound cues, and caption.`
        ),
        true
      );

      // Brief pause so user enjoys seeing 100% completion ring
      await new Promise((r) => setTimeout(r, 650));
      setActivePack(receivedPack);
      setDeliverableFilter('all');
    } catch (err) {
      sfx(playErrorTone);
      const msg = err instanceof Error ? err.message : 'Failed to generate Creative AI pack.';
      setError(msg);
      say(msg, true);
    } finally {
      setIsGenerating(false);
    }
  };

  const CopyBtn = ({ id, text, label = 'Copy' }: { id: string; text: string; label?: string }) => (
    <button
      type="button"
      onClick={() => void handleCopy(id, text)}
      className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E293B] transition-colors hover:bg-[#F1F5F9]"
    >
      {copiedId === id ? (
        <>
          <Check className="h-3 w-3 text-[#0A7A3A]" />
          <span className="text-[#0A7A3A]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </button>
  );

  const ReadBtn = ({ text, label = 'Listen' }: { text: string; label?: string }) => (
    <button
      type="button"
      onClick={() => {
        sfx(playClickTone);
        speakStudioVoice(text, guideLanguage, { interrupt: true });
      }}
      className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
      title="Read aloud"
    >
      <Volume2 className="h-3 w-3" />
      <span>{label}</span>
    </button>
  );

  const showSection = (key: Exclude<DeliverableFilter, 'all'>) =>
    deliverableFilter === 'all' || deliverableFilter === key;

  const filterButtons: Array<{ id: DeliverableFilter; label: string }> = [
    { id: 'all', label: 'All 6' },
    { id: 'script', label: 'Script' },
    { id: 'editing', label: 'Editing Prompt' },
    { id: 'music', label: 'Music' },
    { id: 'graphics', label: 'Motion Graphics' },
    { id: 'sfx', label: 'Motion Sound' },
    { id: 'caption', label: 'Caption' },
  ];

  // SVG Ring progress math
  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (Math.max(0, Math.min(100, progressPercent)) / 100) * ringCircumference;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#0B3C96] text-white">
      {/* Top Royal Blue Control Header */}
      <div className="shrink-0 border-b border-white/[0.16] bg-gradient-to-r from-[#0B3C96] via-[#124899] to-[#1D4ED8] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-fuchsia-400/20 text-fuchsia-200 ring-1 ring-fuchsia-300/40">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight text-white">
                {L(
                  'Creative AI — ব্র্যান্ড স্টাইল ও প্রোডাকশন স্টুডিও',
                  'Creative AI — ब्रांड स्टाइल और प्रोडक्शन स्टूडियो',
                  'Creative AI — Ad Library, Viral Reels & Production Studio'
                )}
              </h1>
              <p className="text-[11px] text-[#BAE6FD]">
                {L(
                  'Ad Library উইনিং অ্যাড + ভাইরাল Reels খুঁজে লাইভ সাউন্ড ও ভয়েস গাইডসহ একই স্টাইলে Script, Editing Prompt, Music, Motion Graphics, SFX ও Caption তৈরি করে',
                  'Ad Library + वायरल Reels ढूँढ़कर साउंड व वॉइस गाइड के साथ सभी 6 क्रिएटिव एक ही स्टाइल में तैयार करता है',
                  'Searches Ad Library winning ads & viral Reels live with full sound & voice narration — crafting one Brand Style across all 6 assets'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  unlockStudioAudio();
                  playClickTone();
                }
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                soundEnabled
                  ? 'border-emerald-300/50 bg-emerald-400/20 text-emerald-100'
                  : 'border-white/20 bg-white/10 text-white/70'
              }`}
              title="Toggle UI & SFX sound effects"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{soundEnabled ? 'SFX On' : 'SFX Off'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next) stopStudioVoice();
                else {
                  unlockStudioAudio();
                  playClickTone();
                  speakStudioVoice('Voice guide turned on.', guideLanguage);
                }
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                voiceEnabled
                  ? 'border-[#38BDF8]/60 bg-[#38BDF8]/25 text-white'
                  : 'border-white/20 bg-white/10 text-white/70'
              }`}
              title="Toggle Voice Guide narration"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
            </button>

            {(business.companyName || business.productOrService) && (
              <button
                type="button"
                onClick={handleSyncFromBrief}
                className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#E0F2FE] hover:bg-white/20"
              >
                {L('ব্র্যান্ড তথ্য আনুন', 'ब्रांड लोड करें', 'Load Brief')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sfx(playClickTone);
                setInnerTab('studio');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                innerTab === 'studio' ? 'bg-white text-[#0B3C96]' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => {
                sfx(playClickTone);
                setInnerTab('saved');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                innerTab === 'saved' ? 'bg-white text-[#0B3C96]' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BookmarkCheck className="h-3.5 w-3.5" />
              <span>Saved ({savedPacks.length})</span>
            </button>
          </div>
        </div>

        {/* Brand Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerate();
          }}
          className="mt-3 space-y-2"
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1fr_165px_90px_125px]">
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder={L('ব্র্যান্ড / কোম্পানির নাম', 'ब्रांड / कंपनी नाम', 'Brand name')}
              className="rounded-xl border border-white/25 bg-[#0A2E75]/85 px-3 py-2 text-xs text-white placeholder-[#93C5FD]/80 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
            <input
              type="text"
              value={productOrService}
              onChange={(e) => setProductOrService(e.target.value)}
              placeholder={L('প্রোডাক্ট বা সার্ভিস', 'प्रोडक्ट या सर्विस', 'Product or service')}
              className="rounded-xl border border-white/25 bg-[#0A2E75]/85 px-3 py-2 text-xs text-white placeholder-[#93C5FD]/80 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
            <input
              type="text"
              value={keyOffer}
              onChange={(e) => setKeyOffer(e.target.value)}
              placeholder={L('মূল অফার (ঐচ্ছিক)', 'ऑफर (वैकल्पिक)', 'Key offer (optional)')}
              className="rounded-xl border border-white/25 bg-[#0A2E75]/85 px-3 py-2 text-xs text-white placeholder-[#93C5FD]/80 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/30"
            />
            <select
              value={platform}
              onChange={(e) => {
                sfx(playClickTone);
                setPlatform(e.target.value as CreativeAiPlatform);
              }}
              className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
            >
              {CREATIVE_AI_PLATFORMS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={durationSec}
              onChange={(e) => {
                sfx(playClickTone);
                setDurationSec(Number(e.target.value));
              }}
              className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
            >
              {CREATIVE_AI_DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}s
                </option>
              ))}
            </select>
            <select
              value={country}
              onChange={(e) => {
                sfx(playClickTone);
                setCountry(e.target.value);
              }}
              className="rounded-xl border border-white/20 bg-[#0F3F93] px-2.5 py-2 text-xs text-white focus:border-[#38BDF8] focus:outline-none"
            >
              {VIRAL_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            placeholder={L('টার্গেট অডিয়েন্স (ঐচ্ছিক — যেমন: নতুন ফ্ল্যাট ক্রেতা, ২৬–৫৫ বছর বয়সী পরিবার)', 'टारगेट ऑडियंस (वैकल्पिक)', 'Target audience (optional — e.g., new homeowners aged 26–55)')}
            className="w-full rounded-xl border border-white/20 bg-[#0A2E75]/75 px-3 py-2 text-xs text-white placeholder-[#93C5FD]/75 focus:border-[#38BDF8] focus:outline-none"
          />

          {/* SPACIOUS CREATIVE IDEA & PROMPT BOX */}
          <div className="rounded-2xl border border-[#38BDF8]/45 bg-[#08245E]/90 p-3.5 shadow-[0_12px_36px_rgba(3,12,38,0.35)]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="creative-ai-idea-box"
                className="flex items-center gap-2 text-xs font-extrabold text-white"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#38BDF8]/25 text-[#7DD3FC]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span>
                  {L(
                    'আপনার আইডিয়া / কী বানাতে চান এখানে বিস্তারিত লিখুন',
                    'आपका आइडिया / आप क्या बनाना चाहते हैं यहाँ विस्तार से लिखें',
                    'Your Creative Idea & Full Prompt Box — describe exactly what you want'
                  )}
                </span>
              </label>
              <div className="flex items-center gap-2 text-[11px] text-[#BAE6FD]">
                <span className="tabular-nums">{extraDirection.length} chars</span>
                {extraDirection.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx(playClickTone);
                      setExtraDirection('');
                    }}
                    className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-white hover:bg-white/20"
                  >
                    {L('মুছুন', 'साफ़ करें', 'Clear')}
                  </button>
                )}
              </div>
            </div>

            <textarea
              id="creative-ai-idea-box"
              rows={5}
              value={extraDirection}
              onChange={(e) => setExtraDirection(e.target.value)}
              placeholder={L(
                'যেমন: আমাদের BISWAZ Modular kitchen-এর জন্য একটা ৩০ সেকেন্ডের Instagram Reel বানাতে চাই। শুরুতে ৩ সেকেন্ডে পুরনো অগোছালো রান্নাঘর দেখিয়ে বলবে "এখনও এইভাবে রান্না করছেন?" তারপর প্রিমিয়াম L-shape modular kitchen ট্রানজিশন, বাংলা ভয়েসওভার, লাক্সারি কিন্তু ট্রাস্টফুল টোন, শেষে Free Google Meet Consultation ও EMI অফারের কল-টু-অ্যাকশন দাও...',
                'जैसे: हमें अपने ब्रांड के लिए 30 सेकंड की हाई-कन्वर्टिंग Reel बनानी है। शुरुआत में एक मज़बूत हुक, फिर प्रोडक्ट का फायदा, कस्टमर ट्रस्ट पॉइंट, और अंत में क्लियर CTA...',
                'Write your complete idea here — video concept, opening hook, story/scenes, language & voiceover style, color mood, offer, pacing, reference style, or exact call-to-action...'
              )}
              className="min-h-[130px] w-full resize-y rounded-xl border border-white/25 bg-[#041A47]/90 px-4 py-3 text-sm leading-relaxed text-white placeholder-[#93C5FD]/70 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/35"
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: '+ Problem → Solution',
                    snippet: 'Start with a relatable customer problem in the first 3 seconds, then smoothly reveal our solution with proof.',
                  },
                  {
                    label: '+ Before / After',
                    snippet: 'Use a dramatic Before vs After visual transformation with crisp fast-cut reveal transition.',
                  },
                  {
                    label: '+ Bangla Voiceover',
                    snippet: 'Write warm, natural Kolkata Bengali spoken voiceover that sounds friendly and trustworthy.',
                  },
                  {
                    label: '+ Premium Luxury',
                    snippet: 'Give it a warm luxury architectural feel, slow hero zoom shots, clean minimal captions, and confident music.',
                  },
                  {
                    label: '+ Strong Offer & CTA',
                    snippet: 'End with a clear call-to-action inviting viewers to message on WhatsApp / book a free consultation today.',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      sfx(playClickTone);
                      setExtraDirection((prev) => (prev.trim() ? `${prev.trim()}\n${chip.snippet}` : chip.snippet));
                    }}
                    className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#E0F2FE] transition-colors hover:border-[#38BDF8]/70 hover:bg-[#38BDF8]/25 hover:text-white"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-2.5 text-xs font-extrabold text-[#082F49] shadow-md transition-colors hover:bg-[#7DD3FC] disabled:opacity-60 whitespace-nowrap"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                <span>
                  {isGenerating
                    ? L('AI লাইভ কাজ করছে...', 'AI लाइव काम कर रहा है...', 'Running Live Pipeline...')
                    : L('আমার আইডিয়া দিয়ে প্যাক বানান', 'मेरे आइडिया से पैक बनाएं', 'Build Creative Pack from My Idea')}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Main Viewport */}
      <div
        className={`min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 ${
          isGenerating
            ? 'flex items-center justify-center bg-gradient-to-br from-[#072B75] via-[#0B3C96] to-[#114EB8] text-white'
            : 'bg-[#F2F4F7] text-[#1C1E21]'
        }`}
      >
        {error && !isGenerating && (
          <div className="mx-auto mb-4 max-w-6xl rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* ==================== ANIMATED 7-STEP LIVE PIPELINE CARD (Matches Screenshot!) ==================== */}
        {isGenerating ? (
          <div className="w-full max-w-[660px] rounded-3xl border border-white/20 bg-[#0A2E75]/75 p-5 shadow-[0_28px_80px_rgba(3,12,38,0.55)] backdrop-blur-xl sm:p-7">
            <div className="flex items-center gap-5">
              {/* Circular SVG Progress Ring */}
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 76 76">
                  <circle cx="38" cy="38" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="6" />
                  <circle
                    cx="38"
                    cy="38"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#caiRingGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500 ease-out"
                  />
                  <defs>
                    <linearGradient id="caiRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#10B981" />
                    </linearGradient>
                  </defs>
                </svg>
                <span className="absolute font-mono text-base font-extrabold text-white">
                  {Math.round(progressPercent)}%
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#34D399]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{completedCount}/{pipelineSteps.length} completed</span>
                </div>
                <h2 className="mt-0.5 truncate text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  Building Creative Pack for {brandName.trim() || productOrService.trim()}...
                </h2>
                <p className="text-xs text-[#BAE6FD]">
                  {platform} · {durationSec}s · {country} · Audio cues {soundEnabled ? 'ON' : 'OFF'}
                </p>
              </div>
            </div>

            {/* Linear Progress Bar */}
            <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0EA5E9] via-[#38BDF8] to-[#34D399] transition-all duration-500 ease-out"
                style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
              />
            </div>

            {/* 7 Animated Step Rows */}
            <div className="mt-4 space-y-2">
              {pipelineSteps.map((step) => {
                const isDone = step.status === 'done';
                const isSkipped = step.status === 'skipped';
                const isRunning = step.status === 'running';
                return (
                  <div
                    key={step.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-all duration-300 ${
                      isDone
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                        : isSkipped
                          ? 'border-amber-300/30 bg-amber-400/10 text-amber-100'
                          : isRunning
                            ? 'border-[#38BDF8]/65 bg-[#0F49A8]/90 font-semibold text-white shadow-[0_0_24px_rgba(56,189,248,0.22)]'
                            : 'border-white/10 bg-white/[0.04] text-white/45'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {isDone ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/25 text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : isSkipped ? (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/25 text-amber-200">
                          <Check className="h-3 w-3" />
                        </span>
                      ) : isRunning ? (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#38BDF8]" />
                      ) : (
                        <span className="h-4 w-4 shrink-0 rounded-full border border-white/25" />
                      )}
                      <span className="truncate">{step.label}</span>
                    </div>

                    <span className="shrink-0 font-mono text-[11px] font-bold">
                      {isDone ? '✓' : isSkipped ? 'fast' : step.percentTag}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Bottom Console Output Line */}
            <div className="mt-4 overflow-hidden rounded-xl border border-white/15 bg-[#061D52]/90 px-3.5 py-2.5 font-mono text-[11.5px] text-[#7DD3FC]">
              <span className="truncate block">{consoleLine}</span>
            </div>
          </div>
        ) : innerTab === 'saved' ? (
          savedPacks.length === 0 ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-[#DDDFE2] bg-white p-10 text-center shadow-2xs">
              <Bookmark className="mx-auto h-8 w-8 text-[#94A3B8]" />
              <h2 className="mt-3 text-sm font-bold text-[#1C1E21]">No saved Creative AI packs yet</h2>
              <p className="mt-1 text-xs text-[#606770]">
                Generate a brand style pack and click Save to keep it ready for shoots and editors.
              </p>
            </div>
          ) : (
            <div className="mx-auto grid max-w-6xl gap-3 md:grid-cols-2">
              {savedPacks.map((pack) => (
                <div
                  key={pack.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wide text-[#7C3AED]">
                          {pack.brandStyle.styleName}
                        </div>
                        <h3 className="text-sm font-bold text-[#1C1E21]">
                          {pack.brandName} · {pack.productOrService}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[#606770]">
                          {pack.platform} · {pack.durationSec}s · {pack.foundAdCreatives.length} ads ·{' '}
                          {pack.foundViralVideos.length} reels
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {pack.brandStyle.colorPalette.slice(0, 4).map((hex, i) => (
                          <span
                            key={`${pack.id}_c_${i}`}
                            className="h-4 w-4 rounded-full border border-black/10"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-[#475569]">{pack.brandStyle.signatureMood}</p>
                  </div>

                  <div className="mt-3 flex items-center gap-2 border-t border-[#E5E7EB] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        sfx(playClickTone);
                        setActivePack(pack);
                        setInnerTab('studio');
                        setDeliverableFilter('all');
                      }}
                      className="flex-1 rounded-lg bg-[#1877F2] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166FE5]"
                    >
                      Open Pack
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx(playClickTone);
                        downloadTextFile(`${pack.brandName.replace(/\s+/g, '-')}-creative-pack.txt`, formatCreativePackAsText(pack));
                      }}
                      className="rounded-lg border border-[#CBD5E1] bg-white p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
                      title="Download .txt"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSave(pack)}
                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                      title="Delete saved pack"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : !activePack ? (
          <div className="mx-auto max-w-3xl rounded-2xl border border-[#DDDFE2] bg-white p-8 text-center shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#4F46E5]">
              <Wand2 className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#1C1E21]">
              {L(
                'Ad Library → Viral Reels → একটি ব্র্যান্ড স্টাইলে ৬টি অ্যাসেট (সাউন্ডসহ)',
                'Ad Library → Viral Reels → एक स्टाइल में सभी 6 क्रिएटिव (साउंड सहित)',
                'Ad Library → Viral Reels → Unified Brand Style Pack (With Live Sound)'
              )}
            </h2>
            <p className="mx-auto mt-1.5 max-w-xl text-xs text-[#606770]">
              {L(
                'বাটনে ক্লিক করলেই লাইভ অ্যানিমেটেড পাইপলাইন ও ভয়েস গাইড চলবে: আগে Ad Library উইনিং অ্যাড খুঁজবে, তারপর ভাইরাল Reels খুঁজবে, আর না পেলেও সমস্যা নেই—আপনার ব্র্যান্ডের জন্য একই স্টাইলে সব ৬টি অ্যাসেট বানিয়ে দেবে।',
                'बटन दबाते ही लाइव एनिमेटेड पाइपलाइन और वॉइस गाइड चलेगा और एक ही ब्रांड स्टाइल में सभी 6 क्रिएटिव बना देगा।',
                'Click Generate to launch the animated 7-step pipeline with live sound & voice narration: searches Ad Library winning ads, then viral Reels, then locks one Brand Style across all 6 deliverables:'
              )}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5 text-left sm:grid-cols-3">
              {[
                { icon: FileText, label: '1. Script & Scenes', color: 'text-[#1877F2] bg-[#E7F3FF]' },
                { icon: Scissors, label: '2. Editing Prompt', color: 'text-[#7C3AED] bg-[#F3E8FF]' },
                { icon: Music, label: '3. Background Music', color: 'text-[#0D9488] bg-[#CCFBF1]' },
                { icon: Layers, label: '4. Motion Graphics', color: 'text-[#EA580C] bg-[#FFEDD5]' },
                { icon: Volume2, label: '5. Motion Sound (▶ SFX)', color: 'text-[#DB2777] bg-[#FCE7F3]' },
                { icon: MessageSquareQuote, label: '6. Brand Caption', color: 'text-[#0A7A3A] bg-[#DCFCE7]' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${item.color}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-semibold text-[#1E293B]">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-6xl space-y-4">
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DDDFE2] bg-white px-4 py-3 shadow-2xs">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#4F46E5]">
                    {activePack.platform} · {activePack.durationSec}s
                  </span>
                  <h2 className="text-sm font-bold text-[#1C1E21]">
                    {activePack.brandName} — {activePack.brandStyle.styleName}
                  </h2>
                </div>
                <p className="mt-0.5 text-[11px] text-[#606770]">{activePack.searchNote}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <ReadBtn
                  text={`${activePack.brandName}, ${activePack.brandStyle.styleName}. ${activePack.script.hookFirst3Sec}`}
                  label="Read Summary"
                />
                <CopyBtn id="full_pack" text={formatCreativePackAsText(activePack)} label="Copy All 6" />
                <button
                  type="button"
                  onClick={() => {
                    sfx(playClickTone);
                    downloadTextFile(
                      `${activePack.brandName.replace(/\s+/g, '-')}-creative-pack.txt`,
                      formatCreativePackAsText(activePack)
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                >
                  <Download className="h-3 w-3" />
                  <span>Export .txt</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSave(activePack)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    savedIdSet.has(activePack.id)
                      ? 'border border-[#86EFAC] bg-[#DCFCE7] text-[#0A7A3A]'
                      : 'bg-[#1877F2] text-white hover:bg-[#166FE5]'
                  }`}
                >
                  {savedIdSet.has(activePack.id) ? (
                    <>
                      <BookmarkCheck className="h-3 w-3" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3 w-3" />
                      <span>Save Pack</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Discovered Ad Creatives & Viral Videos Strip */}
            {(activePack.foundAdCreatives.length > 0 || activePack.foundViralVideos.length > 0) && (
              <div className="grid gap-3 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Meta Ad Library Winners ({activePack.foundAdCreatives.length})</span>
                  </div>
                  {activePack.foundAdCreatives.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No exact competitor ad matched — built a direct-response Meta angle for your brand.</p>
                  ) : (
                    <div className="space-y-2">
                      {activePack.foundAdCreatives.map((a, i) => (
                        <div key={`ad_${i}`} className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-semibold text-[#0F172A]">{a.brandName}</div>
                            {a.url && (
                              <a
                                href={a.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[#1877F2] hover:underline"
                              >
                                <span>Source</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-[#64748B]">{a.platform} · {a.format}</div>
                          {a.offerOrAngle && <div className="mt-1 text-[11px] text-[#334155]">Angle: {a.offerOrAngle}</div>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#BE123C]">
                    <Flame className="h-3.5 w-3.5" />
                    <span>Viral Reels References ({activePack.foundViralVideos.length})</span>
                  </div>
                  {activePack.foundViralVideos.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No exact viral Reel matched — used proven high-retention hooks for your brand.</p>
                  ) : (
                    <div className="space-y-2">
                      {activePack.foundViralVideos.map((v, i) => (
                        <div key={`vv_${i}`} className="rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-semibold text-[#0F172A]">{v.title}</div>
                            {v.url && (
                              <a
                                href={v.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-[#1877F2] hover:underline"
                              >
                                <span>Open</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-[#64748B]">
                            {v.creator} · {v.platform} · {v.formatStyle}
                            {v.viewsText ? ` · ${v.viewsText}` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Verified Web Sources */}
            {activePack.groundedSources.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2 text-[11px]">
                <span className="font-bold text-[#1E40AF]">Verified Sources:</span>
                {activePack.groundedSources.slice(0, 8).map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]"
                  >
                    <span>{safeHost(src.url)}</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ))}
              </div>
            )}

            {/* Signature Brand Style Master Card */}
            <div className="rounded-2xl border border-[#C7D2FE] bg-gradient-to-br from-[#EEF2FF] via-white to-[#F5F3FF] p-4 shadow-2xs sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
                    <Palette className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#4F46E5]">
                      Signature Brand Style (Locked Across All 6 Assets)
                    </div>
                    <h3 className="text-base font-bold text-[#1E1B4B]">{activePack.brandStyle.styleName}</h3>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {activePack.brandStyle.colorPalette.map((hex, i) => (
                    <button
                      key={`${hex}_${i}`}
                      type="button"
                      onClick={() => void handleCopy(`hex_${i}`, hex)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 font-mono text-[11px] font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                      title="Click to copy hex"
                    >
                      <span className="h-3.5 w-3.5 rounded-full border border-black/15" style={{ backgroundColor: hex }} />
                      <span>{hex}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Mood</div>
                  <div className="mt-0.5 font-medium text-[#1E293B]">{activePack.brandStyle.signatureMood}</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Pacing & Rhythm</div>
                  <div className="mt-0.5 font-medium text-[#1E293B]">{activePack.brandStyle.pacingAndRhythm}</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Typography</div>
                  <div className="mt-0.5 font-medium text-[#1E293B]">{activePack.brandStyle.typographyStyle}</div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Voice & Tone</div>
                  <div className="mt-0.5 font-medium text-[#1E293B]">{activePack.brandStyle.voiceAndTone}</div>
                </div>
              </div>

              <div className="mt-2.5 grid gap-2.5 text-xs md:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#64748B]">Visual Treatment & Hook Formula</div>
                  <div className="mt-0.5 text-[#334155]">
                    {activePack.brandStyle.visualTreatment} — <strong>Hook:</strong> {activePack.brandStyle.signatureHookFormula}
                  </div>
                </div>
                <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-2.5">
                  <div className="text-[10px] font-bold uppercase text-[#6D28D9]">Style Lock Rule</div>
                  <div className="mt-0.5 text-[#3B0764]">{activePack.brandStyle.consistencyRule}</div>
                </div>
              </div>
            </div>

            {/* Deliverable Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              {filterButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    sfx(playClickTone);
                    setDeliverableFilter(btn.id);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    deliverableFilter === btn.id
                      ? 'bg-[#0B3C96] text-white'
                      : 'border border-[#DDDFE2] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* 1. SCRIPT */}
            {showSection('script') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F3FF] text-[#1877F2]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">1. Script — {activePack.script.title}</h3>
                      <p className="text-[11px] text-[#606770]">Styled with {activePack.brandStyle.styleName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ReadBtn text={`${activePack.script.hookFirst3Sec}. ${activePack.script.spokenScript}`} label="Read Script" />
                    <CopyBtn
                      id="sec_script"
                      text={`TITLE: ${activePack.script.title}\nHOOK (0-3s): ${activePack.script.hookFirst3Sec}\n\nSCRIPT:\n${activePack.script.spokenScript}\n\nCTA: ${activePack.script.cta}`}
                    />
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#1D4ED8]">0–3s Scroll-Stopping Hook</div>
                  <p className="mt-1 font-semibold text-[#0F172A]">{activePack.script.hookFirst3Sec}</p>
                </div>

                <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#475569]">Full Spoken Script ({activePack.durationSec}s)</div>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#1E293B]">{activePack.script.spokenScript}</p>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[10.5px] uppercase text-[#64748B]">
                        <th className="px-2.5 py-2">Time</th>
                        <th className="px-2.5 py-2">Visual</th>
                        <th className="px-2.5 py-2">Voice / Audio</th>
                        <th className="px-2.5 py-2">On-Screen Text</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activePack.script.scenes.map((scene, i) => (
                        <tr key={`sc_${i}`} className="border-b border-[#F1F5F9]">
                          <td className="px-2.5 py-2 font-mono font-semibold text-[#1877F2] whitespace-nowrap">{scene.timestamp}</td>
                          <td className="px-2.5 py-2 text-[#1E293B]">{scene.visual}</td>
                          <td className="px-2.5 py-2 text-[#334155]">{scene.audioOrVoice}</td>
                          <td className="px-2.5 py-2 font-medium text-[#0F172A]">{scene.onScreenText}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 text-xs">
                  <span className="font-bold text-[#0A7A3A]">CTA: </span>
                  <span className="text-[#1E293B]">{activePack.script.cta}</span>
                </div>
              </section>
            )}

            {/* 2. EDITING PROMPT */}
            {showSection('editing') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3E8FF] text-[#7C3AED]">
                      <Scissors className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">2. Editing Prompt (CapCut / Premiere / AI Editor)</h3>
                      <p className="text-[11px] text-[#606770]">Exact pacing, transitions, grading & framing matching your brand style</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ReadBtn text={activePack.editingPrompt.masterPrompt} />
                    <CopyBtn id="sec_editing" text={activePack.editingPrompt.masterPrompt} label="Copy Prompt" />
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#6D28D9]">Master Editing Prompt (Copy-Paste Ready)</div>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#2E1065]">{activePack.editingPrompt.masterPrompt}</p>
                </div>

                <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { k: 'Cut Pacing', v: activePack.editingPrompt.cutPacing },
                    { k: 'Transitions', v: activePack.editingPrompt.transitions },
                    { k: 'Color Grading', v: activePack.editingPrompt.colorGrading },
                    { k: 'Framing & Zoom', v: activePack.editingPrompt.framingAndZoom },
                    { k: 'Aspect Ratio Spec', v: activePack.editingPrompt.aspectRatioSpec },
                  ].map((row) => (
                    <div key={row.k} className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#64748B]">{row.k}</div>
                      <div className="mt-0.5 text-[#1E293B]">{row.v}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 3. BACKGROUND MUSIC */}
            {showSection('music') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0D9488]">
                      <Music className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">3. Background Music Direction</h3>
                      <p className="text-[11px] text-[#606770]">
                        {activePack.backgroundMusic.genre} · {activePack.backgroundMusic.bpmRange}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ReadBtn text={activePack.backgroundMusic.trackVibe} />
                    <CopyBtn id="sec_music" text={activePack.backgroundMusic.aiMusicPrompt} label="Copy AI Music Prompt" />
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { k: 'Track Vibe', v: activePack.backgroundMusic.trackVibe },
                    { k: 'Genre & BPM', v: `${activePack.backgroundMusic.genre} · ${activePack.backgroundMusic.bpmRange}` },
                    { k: 'Instrument Stack', v: activePack.backgroundMusic.instrumentStack },
                    { k: 'Mood Curve', v: activePack.backgroundMusic.moodCurve },
                    { k: 'Beat Drop Timing', v: activePack.backgroundMusic.dropTiming },
                  ].map((row) => (
                    <div key={row.k} className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#64748B]">{row.k}</div>
                      <div className="mt-0.5 text-[#1E293B]">{row.v}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#0F766E]">AI Music Prompt (Suno / Udio / Library Search)</div>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#134E4A]">{activePack.backgroundMusic.aiMusicPrompt}</p>
                </div>
              </section>
            )}

            {/* 4. MOTION GRAPHICS */}
            {showSection('graphics') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFEDD5] text-[#EA580C]">
                      <Layers className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">4. Motion Graphics & Kinetic Text</h3>
                      <p className="text-[11px] text-[#606770]">Colors, typography & animated overlays synced to every scene</p>
                    </div>
                  </div>
                  <CopyBtn id="sec_graphics" text={activePack.motionGraphics.designPrompt} label="Copy Design Prompt" />
                </div>

                <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    { k: 'Visual Identity', v: activePack.motionGraphics.visualIdentity },
                    { k: 'Kinetic Text Style', v: activePack.motionGraphics.kineticTextStyle },
                    { k: 'Lower Thirds & Callouts', v: activePack.motionGraphics.lowerThirdsAndCallouts },
                    { k: 'Icons & Shapes', v: activePack.motionGraphics.iconAndShapeStyle },
                    { k: 'Transition Overlays', v: activePack.motionGraphics.transitionOverlays },
                  ].map((row) => (
                    <div key={row.k} className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                      <div className="text-[10px] font-bold uppercase text-[#64748B]">{row.k}</div>
                      <div className="mt-0.5 text-[#1E293B]">{row.v}</div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase text-[#9A3412]">Animation Cue Sheet</div>
                  {activePack.motionGraphics.animationCueSheet.map((cue, i) => (
                    <div key={`mg_${i}`} className="flex items-start gap-2.5 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-xs">
                      <span className="font-mono font-bold text-[#C2410C] whitespace-nowrap">{cue.timestamp}</span>
                      <span className="text-[#431407]">{cue.graphic}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#C2410C]">Motion Graphics Design Prompt</div>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#431407]">{activePack.motionGraphics.designPrompt}</p>
                </div>
              </section>
            )}

            {/* 5. MOTION SOUND (SFX) — With Live Audition Preview Buttons! */}
            {showSection('sfx') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7F3] text-[#DB2777]">
                      <Volume2 className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">5. Motion Sound (SFX Cue Sheet — Click ▶ to Preview)</h3>
                      <p className="text-[11px] text-[#606770]">Whooshes, risers, pops & hits synced to cuts and graphics</p>
                    </div>
                  </div>
                  <CopyBtn id="sec_sfx" text={activePack.motionSound.aiSfxPrompt} label="Copy SFX Prompt" />
                </div>

                <div className="mt-3 grid gap-2.5 text-xs sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">Mix Philosophy</div>
                    <div className="mt-0.5 text-[#1E293B]">{activePack.motionSound.mixPhilosophy}</div>
                  </div>
                  <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5">
                    <div className="text-[10px] font-bold uppercase text-[#64748B]">Ambient Bed</div>
                    <div className="mt-0.5 text-[#1E293B]">{activePack.motionSound.ambientBed}</div>
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#FDF2F8] text-[10.5px] uppercase text-[#9D174D]">
                        <th className="px-2.5 py-2">Time</th>
                        <th className="px-2.5 py-2">Sound / SFX</th>
                        <th className="px-2.5 py-2">Purpose</th>
                        <th className="px-2.5 py-2">Mix</th>
                        <th className="px-2.5 py-2 text-right">Audition</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activePack.motionSound.sfxCueSheet.map((cue, i) => (
                        <tr key={`sfx_${i}`} className="border-b border-[#FCE7F3]">
                          <td className="px-2.5 py-2 font-mono font-semibold text-[#DB2777] whitespace-nowrap">{cue.timestamp}</td>
                          <td className="px-2.5 py-2 font-semibold text-[#1E293B]">{cue.soundName}</td>
                          <td className="px-2.5 py-2 text-[#334155]">{cue.purpose}</td>
                          <td className="px-2.5 py-2 font-mono text-[11px] text-[#64748B] whitespace-nowrap">{cue.levelHint}</td>
                          <td className="px-2.5 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                unlockStudioAudio();
                                previewSfxCue(cue.soundName);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#DB2777] px-2.5 py-1 text-[10.5px] font-bold text-white hover:bg-[#BE185D]"
                            >
                              <Play className="h-3 w-3" />
                              <span>Preview</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 rounded-xl border border-[#F9A8D4] bg-[#FDF2F8] p-3 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-[#BE185D]">AI SFX Prompt</div>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#500724]">{activePack.motionSound.aiSfxPrompt}</p>
                </div>
              </section>
            )}

            {/* 6. CAPTION */}
            {showSection('caption') && (
              <section className="rounded-2xl border border-[#DDDFE2] bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#0A7A3A]">
                      <MessageSquareQuote className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#1C1E21]">6. Social / Ad Caption (Same Brand Voice)</h3>
                      <p className="text-[11px] text-[#606770]">Ready to paste on Reels, Shorts, Feed Ads & Business Suite</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ReadBtn text={`${activePack.caption.hookLine}. ${activePack.caption.bodyCopy}. ${activePack.caption.ctaLine}`} />
                    <CopyBtn
                      id="sec_caption"
                      text={`${activePack.caption.hookLine}\n\n${activePack.caption.bodyCopy}\n\n${activePack.caption.ctaLine}\n\n${activePack.caption.hashtags.join(' ')}`}
                      label="Copy Caption"
                    />
                  </div>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs">
                    <p className="font-bold text-[#14532D]">{activePack.caption.hookLine}</p>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-[#1E293B]">{activePack.caption.bodyCopy}</p>
                    <p className="mt-2 font-semibold text-[#0A7A3A]">{activePack.caption.ctaLine}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {activePack.caption.hashtags.map((tag, i) => (
                        <span key={`tag_${i}`} className="rounded-md border border-[#BBF7D0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
                          {tag.startsWith('#') ? tag : `#${tag}`}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-[#64748B]">Pinned Comment</span>
                        <CopyBtn id="pin_comment" text={activePack.caption.pinnedComment} />
                      </div>
                      <p className="mt-1 text-[#1E293B]">{activePack.caption.pinnedComment}</p>
                    </div>
                    <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#64748B]">
                        <Film className="h-3 w-3" />
                        <span>Reel / Video Cover Text</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#0F172A]">{activePack.caption.postCoverText}</p>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
