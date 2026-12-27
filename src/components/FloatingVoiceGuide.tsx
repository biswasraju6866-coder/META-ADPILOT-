import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  MousePointer2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  VolumeX,
  X,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage, StageId } from '../types/campaign';
import { tr } from '../data/presets';
import {
  getStageIntroScript,
  getZoneDisplayLabel,
  getZoneHoverScript,
} from '../data/voiceScripts';
import { RobotAvatarFace } from './RobotAvatarFace';
import {
  appendVoiceText,
  insertTextIntoInputElement,
  setInputElementValue,
  useVoiceTyping,
} from '../hooks/useVoiceTyping';
import { safeParseJsonResponse } from '../utils/safeFetchJson';
import { VOICE_GUIDE_EVENT, type SpeakGuideEventDetail } from '../utils/voiceBus';

const TTS_LOCALE_MAP: Record<GuideLanguage, string[]> = {
  bn: ['bn-BD', 'bn-IN', 'bn'],
  hi: ['hi-IN', 'hi'],
  en: ['en-IN', 'en-US', 'en-GB', 'en'],
  ne: ['ne-NP', 'hi-IN', 'ne'],
  ta: ['ta-IN', 'ta'],
  te: ['te-IN', 'te'],
  mr: ['mr-IN', 'mr'],
  es: ['es-ES', 'es-US', 'es'],
  fr: ['fr-FR', 'fr'],
  ja: ['ja-JP', 'ja'],
  zh: ['zh-CN', 'zh'],
  de: ['de-DE', 'de'],
  ar: ['ar-SA', 'ar'],
};

interface FieldSuggestionResult {
  zoneId: string | null;
  zoneLabel: string;
  userQuestion: string;
  spokenAdvice: string;
  suggestedText: string;
  alternatives: string[];
}

interface FloatingVoiceGuideProps {
  stage: StageId;
  guideLanguage: GuideLanguage;
  business: BusinessProfile;
  plan: CampaignPlan | null;
  onApplySuggestion?: (zoneId: string | null, text: string) => boolean;
  liftForBottomBar?: boolean;
}

const CLIENT_AUDIO_CACHE = new Map<string, string>();
const BROWSER_CACHE_NAME = 'adpilot-natural-tts-v1';

async function getBrowserCachedAudio(cacheKey: string): Promise<string | null> {
  const mem = CLIENT_AUDIO_CACHE.get(cacheKey);
  if (mem) return mem;
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await window.caches.open(BROWSER_CACHE_NAME);
    const reqUrl = `${window.location.origin}/__tts_cache__/${encodeURIComponent(cacheKey)}`;
    const matched = await cache.match(reqUrl);
    if (!matched) return null;
    const text = await matched.text();
    if (text) {
      CLIENT_AUDIO_CACHE.set(cacheKey, text);
      return text;
    }
  } catch {
    // Ignore Cache API errors in restricted contexts
  }
  return null;
}

async function saveBrowserCachedAudio(cacheKey: string, base64Audio: string): Promise<void> {
  CLIENT_AUDIO_CACHE.set(cacheKey, base64Audio);
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await window.caches.open(BROWSER_CACHE_NAME);
    const reqUrl = `${window.location.origin}/__tts_cache__/${encodeURIComponent(cacheKey)}`;
    await cache.put(reqUrl, new Response(base64Audio, { headers: { 'Content-Type': 'text/plain' } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function FloatingVoiceGuide({
  stage,
  guideLanguage,
  business,
  plan,
  onApplySuggestion,
  liftForBottomBar = false,
}: FloatingVoiceGuideProps) {
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [followCursor, setFollowCursor] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentCaption, setCurrentCaption] = useState<string>('');
  const [cursorVisible, setCursorVisible] = useState(false);

  // Interactive Avatar Suggestion + Voice Typing states
  const [activeZone, setActiveZone] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<FieldSuggestionResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [voiceMode, setVoiceMode] = useState<'ask' | 'dictate' | null>(null);
  const [dictateNotice, setDictateNotice] = useState<string | null>(null);

  const orbRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const targetPosRef = useRef({ x: 320, y: 200 });
  const currentPosRef = useRef({ x: 320, y: 200 });
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const pendingZoneRef = useRef<string | null>(null);
  const lastSpokenZoneRef = useRef<string | null>(null);
  const lastSpokenTextRef = useRef<string>('');
  const pendingIntroRef = useRef<string | null>(null);
  const lastFocusedInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const questionInputRef = useRef('');
  const micPressStartRef = useRef<number | null>(null);
  const ttsBackoffUntilRef = useRef<number>(0);

  useEffect(() => {
    questionInputRef.current = questionInput;
  }, [questionInput]);

  const voiceTyping = useVoiceTyping();
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const activeZoneLabel = getZoneDisplayLabel(activeZone, guideLanguage);

  const stopPlayback = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser TTS cancel errors
      }
    }
    setIsSpeaking(false);
    setIsLoadingAudio(false);
  }, []);

  const playNaturalWav = useCallback(async (base64Audio: string): Promise<void> => {
    const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
    activeAudioRef.current = audio;
    audio.onplay = () => setIsSpeaking(true);
    audio.onended = () => {
      if (activeAudioRef.current === audio) {
        activeAudioRef.current = null;
      }
      setIsSpeaking(false);
    };
    audio.onerror = () => {
      if (activeAudioRef.current === audio) {
        activeAudioRef.current = null;
      }
      setIsSpeaking(false);
    };
    try {
      await audio.play();
    } catch {
      setIsSpeaking(false);
    }
  }, []);

  const speakWithBrowserFallback = useCallback(
    (text: string): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const preferred = TTS_LOCALE_MAP[guideLanguage] ?? ['en-IN', 'en-US'];
        utter.lang = preferred[0];
        const voices = window.speechSynthesis.getVoices();
        const match =
          preferred
            .map((code) =>
              voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()))
            )
            .find(Boolean) ?? null;
        if (match) utter.voice = match;
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
        setIsSpeaking(true);
        return true;
      } catch {
        setIsSpeaking(false);
        return false;
      }
    },
    [guideLanguage]
  );

  const speakText = useCallback(
    async (text: string, force = false, opts?: { browserOnly?: boolean }) => {
      const clean = text.trim();
      if (!clean) return;
      setCurrentCaption(clean);
      lastSpokenTextRef.current = clean;

      if (!voiceEnabled && !force) return;
      if (!audioUnlocked && !force) {
        pendingIntroRef.current = clean;
        return;
      }

      stopPlayback();

      // Casual generic hover labels use instant zero-cost browser voice to avoid burning API quota
      if (opts?.browserOnly && !force) {
        speakWithBrowserFallback(clean);
        return;
      }

      const cacheKey = `${guideLanguage}:${clean}`;
      const cachedAudio = await getBrowserCachedAudio(cacheKey);
      if (cachedAudio) {
        await playNaturalWav(cachedAudio);
        return;
      }

      // If Gemini TTS is currently cooling down after a rate limit, use free browser voice silently
      if (Date.now() < ttsBackoffUntilRef.current) {
        speakWithBrowserFallback(clean);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoadingAudio(true);

      try {
        const res = await fetch('/api/agent/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, language: guideLanguage }),
          signal: controller.signal,
        });

        const parsed = await safeParseJsonResponse<{
          audioBase64?: string;
          useBrowserVoice?: boolean;
          retryAfterMs?: number;
        }>(res);
        if (controller.signal.aborted) return;

        setIsLoadingAudio(false);

        if (res.status === 429 || parsed.data?.useBrowserVoice) {
          const waitMs = Math.max(15_000, Math.min(parsed.data?.retryAfterMs ?? 90_000, 5 * 60_000));
          ttsBackoffUntilRef.current = Date.now() + waitMs;
          speakWithBrowserFallback(clean);
          return;
        }

        if (!parsed.ok || !parsed.data?.audioBase64) {
          ttsBackoffUntilRef.current = Date.now() + 30_000;
          throw new Error(parsed.error || 'No audio returned');
        }

        void saveBrowserCachedAudio(cacheKey, parsed.data.audioBase64);
        await playNaturalWav(parsed.data.audioBase64);
      } catch {
        if (controller.signal.aborted) return;
        setIsLoadingAudio(false);
        // Always fall back to browser speech synthesis so the guide NEVER goes silent!
        speakWithBrowserFallback(clean);
      }
    },
    [audioUnlocked, guideLanguage, playNaturalWav, speakWithBrowserFallback, stopPlayback, voiceEnabled]
  );

  // Keep latest values in a ref so the mousemove & animation effect NEVER tears down or cancels hover timers
  const latestRef = useRef({
    stage,
    guideLanguage,
    business,
    plan,
    voiceEnabled,
    followCursor,
    isListening: voiceTyping.isListening,
    isSuggesting,
    speakText,
  });

  useEffect(() => {
    latestRef.current = {
      stage,
      guideLanguage,
      business,
      plan,
      voiceEnabled,
      followCursor,
      isListening: voiceTyping.isListening,
      isSuggesting,
      speakText,
    };
  }, [
    stage,
    guideLanguage,
    business,
    plan,
    voiceEnabled,
    followCursor,
    voiceTyping.isListening,
    isSuggesting,
    speakText,
  ]);

  // Ask the AI Robot for a tailored, copy-paste-ready suggestion for the current hovered/focused field
  const requestFieldSuggestion = useCallback(
    async (question: string, zoneOverride?: string | null) => {
      const targetZone = zoneOverride !== undefined ? zoneOverride : activeZone;
      const zoneLabel = getZoneDisplayLabel(targetZone, guideLanguage);
      const currentFieldValue = lastFocusedInputRef.current?.value ?? '';

      setPanelOpen(true);
      setIsSuggesting(true);
      setSuggestError(null);
      setAudioUnlocked(true);

      try {
        const res = await fetch('/api/agent/suggest-field', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            zoneId: targetZone,
            zoneLabel,
            currentFieldValue,
            userQuestion:
              question.trim() ||
              L(
                `এই "${zoneLabel}" ঘরে কী লেখা উচিত?`,
                `इस "${zoneLabel}" बॉक्स में क्या लिखना चाहिए?`,
                `What should I write in "${zoneLabel}"?`
              ),
            stage,
            business,
            currentPlan: plan,
            guideLanguage,
          }),
        });

        const parsed = await safeParseJsonResponse<{
          spokenAdvice?: string;
          suggestedText?: string;
          alternatives?: string[];
          error?: string;
        }>(res, 'Could not generate suggestion right now.');

        if (!parsed.ok || !parsed.data?.suggestedText) {
          throw new Error(parsed.error || 'Could not generate suggestion right now.');
        }

        const data = parsed.data;
        const result: FieldSuggestionResult = {
          zoneId: targetZone,
          zoneLabel,
          userQuestion: question.trim(),
          spokenAdvice: data.spokenAdvice || '',
          suggestedText: data.suggestedText || '',
          alternatives: data.alternatives || [],
        };

        setSuggestion(result);
        setQuestionInput('');

        if (result.spokenAdvice && voiceEnabled) {
          void speakText(result.spokenAdvice, true);
        }
      } catch (err) {
        setSuggestError(
          err instanceof Error
            ? err.message
            : L('সাজেশন তৈরি করা যায়নি, আবার চেষ্টা করুন।', 'सुझाव नहीं बन सका, फिर कोशिश करें।', 'Failed to get suggestion.')
        );
      } finally {
        setIsSuggesting(false);
      }
    },
    [activeZone, business, guideLanguage, plan, speakText, stage, voiceEnabled]
  );

  // Start Voice Conversation with Robot ("এখানে কী লেখা উচিত?") — always appends to existing text & never cuts off early
  const handleStartAskByVoice = useCallback(
    (options?: { holdMode?: boolean; autoSubmitIfEmpty?: boolean }) => {
      setAudioUnlocked(true);
      setPanelOpen(true);
      setSuggestError(null);
      voiceTyping.clearError();

      if (voiceTyping.isListening && voiceMode === 'ask') {
        voiceTyping.stopListening();
        setVoiceMode(null);
        return;
      }

      const baseText = questionInputRef.current.trim();
      const shouldAutoSubmit = Boolean(options?.autoSubmitIfEmpty && baseText.length === 0);

      stopPlayback();
      setVoiceMode('ask');
      voiceTyping.startListening({
        language: guideLanguage,
        holdMode: Boolean(options?.holdMode),
        onInterim: (interim) => {
          setQuestionInput(appendVoiceText(baseText, interim));
        },
        onFinal: (transcript) => {
          setVoiceMode(null);
          const combined = appendVoiceText(baseText, transcript);
          setQuestionInput(combined);
          if (shouldAutoSubmit && combined) {
            void requestFieldSuggestion(combined);
          }
        },
        onCancel: () => {
          setVoiceMode(null);
        },
      });
    },
    [guideLanguage, requestFieldSuggestion, stopPlayback, voiceMode, voiceTyping]
  );

  // Direct Voice Typing into whichever <input> or <textarea> the user last clicked (always appends to existing text!)
  const handleStartDictateIntoFocused = useCallback(
    (holdMode = false) => {
      voiceTyping.clearError();
      if (voiceTyping.isListening && voiceMode === 'dictate') {
        voiceTyping.stopListening();
        setVoiceMode(null);
        return;
      }

      const activeEl = document.activeElement;
      const isEditable =
        (activeEl instanceof HTMLInputElement &&
          !['checkbox', 'radio', 'file', 'button', 'submit'].includes(activeEl.type)) ||
        activeEl instanceof HTMLTextAreaElement;

      const targetInput =
        isEditable && !panelRef.current?.contains(activeEl)
          ? (activeEl as HTMLInputElement | HTMLTextAreaElement)
          : lastFocusedInputRef.current;

      if (!targetInput || !document.body.contains(targetInput)) {
        setDictateNotice(
          L(
            'ভয়েস টাইপিং করতে আগে যেকোনো লেখার ঘরে ক্লিক করুন।',
            'वॉइस टाइपिंग के लिए पहले किसी भी टेक्स्ट बॉक्स पर क्लिक करें।',
            'Click inside any text box first, then press Voice Type.'
          )
        );
        window.setTimeout(() => setDictateNotice(null), 3200);
        return;
      }

      const baseText = (targetInput.value || '').trim();
      stopPlayback();
      setVoiceMode('dictate');
      setDictateNotice(null);

      voiceTyping.startListening({
        language: guideLanguage,
        holdMode,
        onInterim: (interim) => {
          if (document.body.contains(targetInput)) {
            setInputElementValue(targetInput, appendVoiceText(baseText, interim));
          }
        },
        onFinal: (transcript) => {
          setVoiceMode(null);
          if (document.body.contains(targetInput)) {
            setInputElementValue(targetInput, appendVoiceText(baseText, transcript));
            targetInput.focus();
          }
        },
        onCancel: () => {
          setVoiceMode(null);
        },
      });
    },
    [guideLanguage, stopPlayback, voiceMode, voiceTyping]
  );

  const handleAskMicPointerDown = (autoSubmitIfEmpty: boolean) => {
    if (voiceTyping.isListening && voiceMode === 'ask') {
      micPressStartRef.current = null;
      voiceTyping.stopListening();
      setVoiceMode(null);
      return;
    }
    micPressStartRef.current = Date.now();
    handleStartAskByVoice({ holdMode: true, autoSubmitIfEmpty });
  };

  const handleDictateMicPointerDown = (e: React.PointerEvent) => {
    e.preventDefault(); // Keep focus inside the active input box
    if (voiceTyping.isListening && voiceMode === 'dictate') {
      micPressStartRef.current = null;
      voiceTyping.stopListening();
      setVoiceMode(null);
      return;
    }
    micPressStartRef.current = Date.now();
    handleStartDictateIntoFocused(true);
  };

  const handleMicPointerUp = () => {
    const startedAt = micPressStartRef.current;
    if (startedAt === null) return;
    micPressStartRef.current = null;
    const heldMs = Date.now() - startedAt;
    if (heldMs >= 420) {
      voiceTyping.stopListening();
    } else {
      voiceTyping.setHoldMode(false);
    }
  };

  // Track globally focused inputs/textareas so Voice Typing & "Fill in Box" always know the exact target
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (panelRef.current?.contains(target as Node)) return;

      if (
        (target instanceof HTMLInputElement &&
          !['checkbox', 'radio', 'file', 'button', 'submit'].includes(target.type)) ||
        target instanceof HTMLTextAreaElement
      ) {
        lastFocusedInputRef.current = target;
        const zoneEl = target.closest<HTMLElement>('[data-voice-zone]');
        const zoneId = zoneEl?.getAttribute('data-voice-zone');
        if (zoneId) {
          setActiveZone((prev) => (prev === zoneId ? prev : zoneId));
        }
      }
    };

    document.addEventListener('focusin', handleFocusIn, true);
    return () => document.removeEventListener('focusin', handleFocusIn, true);
  }, []);

  // Keyboard shortcut Alt+M to immediately speak to the Robot Guide right where you are
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'm' || e.key === 'M')) {
        e.preventDefault();
        handleStartAskByVoice({ holdMode: false, autoSubmitIfEmpty: false });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleStartAskByVoice]);

  // Unlock browser audio on first pointer or keyboard interaction anywhere
  useEffect(() => {
    if (audioUnlocked) return;
    const unlock = () => setAudioUnlocked(true);
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    window.addEventListener('keydown', unlock, { once: true, capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, [audioUnlocked]);

  // Speak pending intro or hovered zone script right after audio unlocks
  useEffect(() => {
    if (audioUnlocked && voiceEnabled && pendingIntroRef.current) {
      const queued = pendingIntroRef.current;
      pendingIntroRef.current = null;
      void speakText(queued, true);
    }
  }, [audioUnlocked, voiceEnabled, speakText]);

  // Introduce each new stage automatically
  useEffect(() => {
    lastSpokenZoneRef.current = null;
    pendingZoneRef.current = null;
    setActiveZone(null);
    const intro = getStageIntroScript({ stage, guideLanguage, business, plan });
    const timer = window.setTimeout(() => {
      void speakText(intro);
    }, 280);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, guideLanguage, plan?.campaignStep.campaignName]);

  // Listen to global adpilot:speak events from Simulator, Upload/Creative Modal & Post-Publish Tracker
  const lastEventKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const handleCustomSpeak = (e: Event) => {
      const detail = (e as CustomEvent<SpeakGuideEventDetail>).detail;
      if (!detail?.text) return;
      if (detail.key && detail.key === lastEventKeyRef.current && !detail.force) {
        return;
      }
      if (detail.key) lastEventKeyRef.current = detail.key;
      void speakText(detail.text, Boolean(detail.force));
    };
    window.addEventListener(VOICE_GUIDE_EVENT, handleCustomSpeak);
    return () => window.removeEventListener(VOICE_GUIDE_EVENT, handleCustomSpeak);
  }, [speakText]);

  // Attach ONCE: smooth 60fps cursor follower + universal hover-zone / hint voice trigger
  useEffect(() => {
    let rafId = 0;

    const animate = () => {
      const cur = currentPosRef.current;
      const tgt = targetPosRef.current;
      cur.x += (tgt.x - cur.x) * 0.16;
      cur.y += (tgt.y - cur.y) * 0.16;

      if (orbRef.current && latestRef.current.followCursor) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const bubbleW = 295;
        const bubbleH = 132;

        let px = cur.x + 22;
        let py = cur.y + 22;
        if (px + bubbleW > vw - 16) {
          px = Math.max(12, cur.x - bubbleW - 18);
        }
        if (py + bubbleH > vh - 76) {
          py = Math.max(64, cur.y - bubbleH - 18);
        }

        orbRef.current.style.transform = `translate3d(${Math.round(px)}px, ${Math.round(py)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    const handleMouseMove = (e: MouseEvent) => {
      setCursorVisible(true);
      targetPosRef.current = { x: e.clientX, y: e.clientY };

      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (panelRef.current?.contains(el) || dockRef.current?.contains(el)) {
        return;
      }

      const zoneEl = el?.closest<HTMLElement>('[data-voice-zone]');
      const hintEl = !zoneEl ? el?.closest<HTMLElement>('[data-voice-hint]') : null;
      const interactiveEl =
        !zoneEl && !hintEl
          ? el?.closest<HTMLElement>('button, a[href], input, select, textarea')
          : null;

      let triggerId: string | null = null;
      let directScript: string | null = null;

      if (zoneEl) {
        triggerId = `zone:${zoneEl.getAttribute('data-voice-zone') ?? ''}`;
        const rawZone = zoneEl.getAttribute('data-voice-zone');
        if (rawZone) setActiveZone((prev) => (prev === rawZone ? prev : rawZone));
      } else if (hintEl) {
        const hintText = (hintEl.getAttribute('data-voice-hint') ?? '').trim();
        if (hintText) {
          triggerId = `hint:${hintText.slice(0, 60)}`;
          directScript = hintText;
        }
      } else if (interactiveEl) {
        const rawLabel = (
          interactiveEl.getAttribute('aria-label') ||
          interactiveEl.getAttribute('title') ||
          interactiveEl.getAttribute('placeholder') ||
          (interactiveEl instanceof HTMLButtonElement || interactiveEl instanceof HTMLAnchorElement
            ? interactiveEl.innerText
            : '')
        )
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 65);

        if (rawLabel && rawLabel.length >= 3) {
          triggerId = `el:${rawLabel.toLowerCase()}`;
          const lang = latestRef.current.guideLanguage;
          directScript =
            interactiveEl instanceof HTMLInputElement || interactiveEl instanceof HTMLTextAreaElement
              ? tr(lang, `এখানে লিখুন: ${rawLabel}`, `यहाँ लिखें: ${rawLabel}`, `Type here: ${rawLabel}`)
              : interactiveEl instanceof HTMLSelectElement
                ? tr(lang, `এখান থেকে বেছে নিন: ${rawLabel}`, `यहाँ से चुनें: ${rawLabel}`, `Choose from: ${rawLabel}`)
                : tr(lang, `${rawLabel} — ক্লিক করুন।`, `${rawLabel} — क्लिक करें।`, `${rawLabel}`);
        }
      }

      if (!triggerId) {
        pendingZoneRef.current = null;
        if (hoverTimerRef.current) {
          window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
        return;
      }

      const state = latestRef.current;
      if (!state.voiceEnabled || state.isListening || state.isSuggesting) return;

      // Already spoke this item, or already waiting to speak it — do NOT reset timer!
      if (triggerId === lastSpokenZoneRef.current || triggerId === pendingZoneRef.current) {
        return;
      }

      if (hoverTimerRef.current) {
        window.clearTimeout(hoverTimerRef.current);
      }

      const delayMs = zoneEl || hintEl ? 480 : 750;
      pendingZoneRef.current = triggerId;
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        pendingZoneRef.current = null;
        const latest = latestRef.current;
        if (!latest.voiceEnabled || latest.isListening || latest.isSuggesting) return;

        lastSpokenZoneRef.current = triggerId;
        if (directScript) {
          void latest.speakText(directScript, false, { browserOnly: true });
          return;
        }
        const rawZone = zoneEl?.getAttribute('data-voice-zone') ?? '';
        const script = getZoneHoverScript(rawZone, {
          stage: latest.stage,
          guideLanguage: latest.guideLanguage,
          business: latest.business,
          plan: latest.plan,
        });
        if (script) {
          void latest.speakText(script);
        }
      }, delayMs);
    };

    const handleMouseLeave = () => {
      setCursorVisible(false);
    };

    rafId = window.requestAnimationFrame(animate);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  useEffect(() => {
    return () => stopPlayback();
  }, [stopPlayback]);

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleApplyText = (id: string, zoneId: string | null, text: string) => {
    let applied = false;
    if (onApplySuggestion) {
      applied = onApplySuggestion(zoneId, text);
    }
    if (!applied && lastFocusedInputRef.current && document.body.contains(lastFocusedInputRef.current)) {
      insertTextIntoInputElement(lastFocusedInputRef.current, text, 'replace');
      lastFocusedInputRef.current.focus();
      applied = true;
    }
    if (!applied) {
      void handleCopyText(id, text);
      return;
    }
    setAppliedId(id);
    window.setTimeout(() => setAppliedId((prev) => (prev === id ? null : prev)), 2200);
  };

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      stopPlayback();
      setVoiceEnabled(false);
    } else {
      setAudioUnlocked(true);
      setVoiceEnabled(true);
      const script =
        lastSpokenTextRef.current ||
        getStageIntroScript({ stage, guideLanguage, business, plan });
      window.setTimeout(() => {
        void speakText(script, true);
      }, 60);
    }
  };

  const handleReplay = () => {
    setAudioUnlocked(true);
    setVoiceEnabled(true);
    const script =
      lastSpokenTextRef.current ||
      getStageIntroScript({ stage, guideLanguage, business, plan });
    void speakText(script, true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionInput.trim() || isSuggesting) return;
    void requestFieldSuggestion(questionInput.trim());
  };

  const isListeningAsk = voiceTyping.isListening && voiceMode === 'ask';
  const isListeningDictate = voiceTyping.isListening && voiceMode === 'dictate';

  return (
    <>
      {/* Cursor-Following Floating Robot Voice Agent & Live Speech Bubble */}
      {voiceEnabled && followCursor && cursorVisible && (
        <div
          ref={orbRef}
          aria-live="polite"
          className="pointer-events-none fixed top-0 left-0 z-[70] hidden max-w-[310px] will-change-transform md:block"
        >
          <div className="flex items-start gap-1.5">
            {/* Animated Cute 3D-Shaded Robot Face */}
            <div className="relative shrink-0">
              {(isSpeaking || isListeningDictate) && (
                <span className="absolute inset-2 rounded-full bg-[#0EA5E9]/30 animate-ping" />
              )}
              <RobotAvatarFace
                size={56}
                isSpeaking={isSpeaking}
                isThinking={isLoadingAudio || isSuggesting || voiceTyping.isTranscribing}
                className="relative z-10 drop-shadow-md"
              />
            </div>

            {/* Live Spoken Instruction Bubble */}
            {currentCaption && (
              <div className="mt-1.5 rounded-xl border border-[#38BDF8]/35 bg-[#124899]/95 px-3.5 py-2.5 shadow-[0_8px_30px_rgba(7,5,32,0.78)] backdrop-blur-md">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wide text-[#7DD3FC]">
                  <span>
                    {isListeningDictate
                      ? L('ভয়েস টাইপিং শুনছি...', 'वॉइस टाइपिंग सुन रहा हूँ...', 'Listening for voice typing...')
                      : isSpeaking
                        ? L('ভয়েস গাইড বলছে...', 'वॉइस गाइड बोल रहा है...', 'Voice Guide speaking...')
                        : isLoadingAudio
                          ? L('আওয়াজ তৈরি হচ্ছে...', 'आवाज़ तैयार हो रही है...', 'Preparing voice...')
                          : !audioUnlocked
                            ? L('শুনতে যেকোনো জায়গায় ক্লিক করুন', 'सुनने के लिए कहीं भी क्लिक करें', 'Click anywhere to enable sound')
                            : activeZone
                              ? activeZoneLabel
                              : L('ভয়েস গাইড প্রস্তুত', 'वॉइस गाइड तैयार है', 'Voice Guide ready')}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-3 text-[11px] leading-snug font-medium text-[#F1F5F9]">
                  {currentCaption}
                </p>
                <div className="mt-1.5 border-t border-[#38BDF8]/18 pt-1 text-[10px] text-[#94A3B8]">
                  {L(
                    'সাজেশন চাইলে Alt+M চাপুন বা নিচে "এজেন্টকে বলুন" ক্লিক করুন',
                    'सुझाव के लिए Alt+M दबाएं या नीचे "एजेंट से पूछें" क्लिक करें',
                    'Press Alt+M or click "Ask Robot" below for copy-ready text'
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive Robot Companion Panel (Anchored cleanly above Bottom-Left Dock) */}
      {panelOpen && (
        <div
          ref={panelRef}
          className={`fixed ${liftForBottomBar ? 'bottom-28 sm:bottom-18' : 'bottom-18'} left-4 z-[70] w-[min(410px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#5EEAD4]/35 bg-[#124899]/96 shadow-[0_20px_56px_rgba(11, 50, 112,0.45)] backdrop-blur-xl`}
        >
          {/* Panel Header with Live Robot Face + Active Box Context */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.14] bg-[#0E3B82]/92 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <RobotAvatarFace
                size={44}
                isSpeaking={isSpeaking}
                isThinking={isSuggesting || isLoadingAudio || voiceTyping.isTranscribing}
                className="shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F8FAFC]">
                  {L('রোবট সাজেশন ও ভয়েস অ্যাসিস্ট্যান্ট', 'रोबोट सुझाव और वॉइस असिस्टेंट', 'Robot Suggestion & Voice Assistant')}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-[#7DD3FC]">
                  {L('বর্তমান ঘর:', 'मौजूदा बॉक्स:', 'Active box:')} <span className="font-semibold text-white">{activeZoneLabel}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Close assistant"
              className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#185AC0] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-[60vh] space-y-3 overflow-y-auto p-4">
            {/* Quick 1-click "What should I write here?" button */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSuggesting}
                onClick={() =>
                  void requestFieldSuggestion(
                    L(
                      `এই "${activeZoneLabel}" ঘরে আমার ব্যবসার জন্য সবচেয়ে ভালো কী লেখা উচিত?`,
                      `इस "${activeZoneLabel}" बॉक्स में मेरे बिज़नेस के लिए सबसे अच्छा क्या लिखना चाहिए?`,
                      `What is the best text I should write in "${activeZoneLabel}" for my business?`
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#0EA5E9]/20 px-3 py-1.5 text-[11px] font-semibold text-[#E0F7FA] transition-colors hover:bg-[#0EA5E9] hover:text-white disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {L(
                    'এই ঘরে কী লিখব সাজেস্ট করুন',
                    'इस बॉक्स के लिए सुझाव दें',
                    'Suggest text for this box'
                  )}
                </span>
              </button>
            </div>

            {/* Live Listening / Transcribing Indicator */}
            {(isListeningAsk || voiceTyping.isTranscribing) && (
              <div className="rounded-xl border border-[#38BDF8]/45 bg-[#0EA5E9]/20 px-3.5 py-2.5 text-xs text-[#E0F7FA]">
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#34D399] animate-pulse" />
                    {voiceTyping.isTranscribing
                      ? L('আপনার কথা লেখা হচ্ছে...', 'आपकी आवाज़ लिखी जा रही है...', 'Transcribing your voice...')
                      : L('শুনছি... বলুন এই ঘরে কী জানতে চান', 'सुन रहा हूँ... बोलिए इस बॉक्स के बारे में क्या पूछना है', 'Listening... tell me what you want to write here')}
                  </span>
                  {isListeningAsk && (
                    <button
                      type="button"
                      onClick={() => {
                        voiceTyping.stopListening();
                        setVoiceMode(null);
                      }}
                      className="rounded bg-[#EF4444]/25 px-2 py-0.5 text-[11px] text-[#FCA5A5] hover:bg-[#EF4444]/40"
                    >
                      {L('শেষ করুন', 'रोकें', 'Done')}
                    </button>
                  )}
                </div>
                {voiceTyping.interimText && (
                  <p className="mt-1.5 text-[11px] text-white/90">“{voiceTyping.interimText}”</p>
                )}
              </div>
            )}

            {/* Loading AI Suggestion */}
            {isSuggesting && (
              <div className="flex items-center gap-2 rounded-xl border border-[#38BDF8]/25 bg-[#0E3B82] px-3.5 py-3 text-xs text-[#BAE6FD]">
                <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
                <span>
                  {L(
                    'রোবট আপনার জন্য কপি-রেডি সাজেশন তৈরি করছে...',
                    'रोबोट आपके लिए कॉपी-रेडी सुझाव बना रहा है...',
                    'Preparing your copy-ready suggestion...'
                  )}
                </span>
              </div>
            )}

            {/* Errors */}
            {(suggestError || voiceTyping.error) && (
              <div className="rounded-lg border border-[#F87171]/35 bg-[#EF4444]/15 px-3 py-2 text-xs text-[#FCA5A5]">
                {suggestError || voiceTyping.error}
              </div>
            )}

            {/* AI Suggestion Result Card with One-Click Copy + Fill in Box */}
            {suggestion && !isSuggesting && (
              <div className="space-y-3">
                {suggestion.spokenAdvice && (
                  <div className="rounded-xl border border-[#38BDF8]/25 bg-[#0E3B82]/90 px-3.5 py-2.5 text-xs leading-relaxed text-[#E2E8F0]">
                    {suggestion.spokenAdvice}
                  </div>
                )}

                {/* Primary Ready-to-Copy Box */}
                <div className="rounded-xl border border-[#34D399]/38 bg-[#0B3C96]/88 p-3.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#6EE7B7]">
                    <span>
                      {L('এটা কপি করে বসিয়ে দিন:', 'इसे कॉपी करके लगाएं:', 'Recommended text to paste:')}
                    </span>
                    <span className="text-[10px] text-[#94A3B8]">{suggestion.zoneLabel}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed font-medium text-[#F8FAFC]">
                    {suggestion.suggestedText}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText('main', suggestion.suggestedText)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        copiedId === 'main'
                          ? 'border-[#34D399]/60 bg-[#10B981]/25 text-[#6EE7B7]'
                          : 'border-[#38BDF8]/40 bg-[#124899] text-[#E0F7FA] hover:bg-[#0EA5E9] hover:text-white'
                      }`}
                    >
                      {copiedId === 'main' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>
                        {copiedId === 'main'
                          ? L('কপি হয়েছে', 'कॉपी हो गया', 'Copied')
                          : L('কপি করুন', 'कॉपी करें', 'Copy')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyText('main', suggestion.zoneId, suggestion.suggestedText)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                        appliedId === 'main'
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-[#0EA5E9] text-white hover:bg-[#2563EB]'
                      }`}
                    >
                      {appliedId === 'main' ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {appliedId === 'main'
                          ? L('বসানো হয়েছে!', 'लग गया!', 'Filled!')
                          : L('এই ঘরে বসান', 'बॉक्स में भरें', 'Fill in Box')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Alternative Copy Options */}
                {suggestion.alternatives.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#94A3B8]">
                      {L('আরও ২টি বিকল্প:', '2 और विकल्प:', '2 more options:')}
                    </div>
                    {suggestion.alternatives.map((alt, idx) => {
                      const altKey = `alt-${idx}`;
                      return (
                        <div
                          key={altKey}
                          className="flex items-start justify-between gap-2 rounded-lg border border-[#38BDF8]/20 bg-[#0E3B82]/75 px-3 py-2 text-xs text-[#CBD5E1]"
                        >
                          <span className="min-w-0 flex-1 leading-relaxed">{alt}</span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleCopyText(altKey, alt)}
                              title="Copy"
                              className="rounded border border-[#38BDF8]/25 bg-[#124899] p-1.5 text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white"
                            >
                              {copiedId === altKey ? (
                                <Check className="h-3 w-3 text-[#6EE7B7]" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApplyText(altKey, suggestion.zoneId, alt)}
                              title={L('এই ঘরে বসান', 'बॉक्स में भरें', 'Fill in Box')}
                              className="rounded bg-[#0EA5E9]/25 p-1.5 text-[#E0F7FA] hover:bg-[#0EA5E9] hover:text-white"
                            >
                              {appliedId === altKey ? (
                                <Check className="h-3 w-3 text-[#6EE7B7]" />
                              ) : (
                                <ArrowDownToLine className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!suggestion && !isSuggesting && !isListeningAsk && (
              <p className="text-xs leading-relaxed text-[#94A3B8]">
                {L(
                  'নিচের মাইকে ক্লিক করে বাংলা, হিন্দি বা ইংরেজিতে বলুন—যেমন: "আমার কলকাতায় কাপড়ের দোকান, এখানে কী লেখা উচিত?"—আমি সাথে সাথে কপি করার মতো উত্তর দেব।',
                  'नीचे माइक पर क्लिक करके बोलें—जैसे: "मेरी दुकान के लिए यहाँ क्या लिखूँ?"—मैं तुरंत कॉपी-पेस्ट करने लायक सुझाव दूंगा।',
                  'Tap the mic below and ask—e.g. "I run a local bakery, what should I write here?"—and I will give you ready-to-copy text.'
                )}
              </p>
            )}
          </div>

          {/* Interactive Voice + Text Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center gap-1.5 border-t border-white/[0.14] bg-[#0E3B82] p-3"
          >
            <button
              type="button"
              onPointerDown={() => handleAskMicPointerDown(false)}
              onPointerUp={handleMicPointerUp}
              onPointerCancel={handleMicPointerUp}
              title={L('ক্লিক করে বা চেপে ধরে মুখে বলুন (আগের লেখার সাথে যোগ হবে)', 'क्लिक करके या दबाए रखकर बोलें', 'Click or press-and-hold to dictate (appends to existing text)')}
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all ${
                isListeningAsk
                  ? 'bg-[#EF4444] text-white shadow-[0_0_16px_rgba(239,68,68,0.6)]'
                  : 'bg-[#0EA5E9]/25 text-[#BAE6FD] hover:bg-[#0EA5E9] hover:text-white'
              }`}
            >
              {isListeningAsk ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={L(
                'বলুন বা লিখুন: এখানে কী লেখা উচিত?',
                'बोलें या लिखें: यहाँ क्या लिखना चाहिए?',
                'Speak or type: What should I write here?'
              )}
              className="min-w-0 flex-1 rounded-lg border border-white/[0.18] bg-[#0E3B82] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#94B8C4] focus:border-[#5EEAD4] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSuggesting || !questionInput.trim()}
              aria-label="Send question"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0EA5E9] text-white hover:bg-[#2563EB] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Voice Typing Status Toast above Dock when dictating directly into an input */}
      {(isListeningDictate || dictateNotice || (voiceTyping.isTranscribing && voiceMode === 'dictate')) && (
        <div className={`fixed ${liftForBottomBar ? 'bottom-28 sm:bottom-18' : 'bottom-18'} left-4 z-[70] max-w-[340px] rounded-xl border border-[#34D399]/40 bg-[#0E3B82]/95 px-3.5 py-2.5 text-xs text-[#E2E8F0] shadow-xl backdrop-blur-md`}>
          {dictateNotice ? (
            <span className="text-[#FDE68A]">{dictateNotice}</span>
          ) : voiceTyping.isTranscribing ? (
            <span className="inline-flex items-center gap-2 text-[#BAE6FD]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {L('ভয়েস টাইপ হচ্ছে...', 'वॉइस टाइप हो रहा है...', 'Transcribing into box...')}
            </span>
          ) : (
            <div>
              <div className="flex items-center gap-2 font-semibold text-[#6EE7B7]">
                <span className="h-2 w-2 rounded-full bg-[#34D399] animate-pulse" />
                <span>
                  {L('ভয়েস টাইপিং চালু — এখন বলুন...', 'वॉइस टाइपिंग चालू — अब बोलें...', 'Voice Typing active — speak now...')}
                </span>
              </div>
              {voiceTyping.interimText && (
                <p className="mt-1 text-[11px] text-white">“{voiceTyping.interimText}”</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact Fixed Voice Control Dock (Bottom-Left) */}
      <div
        ref={dockRef}
        className={`fixed ${liftForBottomBar ? 'bottom-14 sm:bottom-3' : 'bottom-4'} left-4 z-[70] flex flex-wrap items-center gap-1.5 rounded-xl border border-[#38BDF8]/30 bg-[#124899]/95 p-1.5 shadow-[0_8px_30px_rgba(7,5,32,0.8)] backdrop-blur-md`}
      >
        {/* Primary Interactive Button: Talk to Robot for Field Suggestion */}
        <button
          type="button"
          onPointerDown={() => handleAskMicPointerDown(false)}
          onPointerUp={handleMicPointerUp}
          onPointerCancel={handleMicPointerUp}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
            isListeningAsk
              ? 'bg-[#EF4444] text-white shadow-[0_0_18px_rgba(239,68,68,0.55)]'
              : 'bg-[#0EA5E9] text-white shadow-[0_0_16px_rgba(0,196,204,0.4)] hover:bg-[#2563EB]'
          }`}
        >
          {isListeningAsk ? (
            <MicOff className="h-3.5 w-3.5" />
          ) : (
            <RobotAvatarFace size={22} isSpeaking={isSpeaking} isThinking={isSuggesting || isLoadingAudio} />
          )}
          <span>
            {isListeningAsk
              ? L('শুনছি... (থামান)', 'सुन रहा हूँ... (रोकें)', 'Listening... (Stop)')
              : L('এজেন্টকে বলুন', 'एजेंट से पूछें', 'Ask Robot')}
          </span>
        </button>

        {/* Direct Voice Typing Button (keeps focus in active input, supports click & press-and-hold!) */}
        <button
          type="button"
          onPointerDown={handleDictateMicPointerDown}
          onPointerUp={handleMicPointerUp}
          onPointerCancel={handleMicPointerUp}
          title={L(
            'যেকোনো বক্সে ক্লিক করে ক্লিক বা চেপে ধরে ভয়েস টাইপিং করুন (আগের লেখা মুছবে না)',
            'किसी भी बॉक्स में क्लिक करके बोलकर टाइप करें',
            'Click or press-and-hold to dictate into the active text box'
          )}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            isListeningDictate
              ? 'border-[#34D399] bg-[#10B981]/25 text-[#6EE7B7]'
              : 'border-[#38BDF8]/30 bg-[#124899] text-[#E0F7FA] hover:border-[#38BDF8] hover:bg-[#1D6CE0] hover:text-white'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>
            {isListeningDictate
              ? L('টাইপ হচ্ছে...', 'टाइप हो रहा है...', 'Dictating...')
              : L('ভয়েস টাইপ', 'वॉइस टाइप', 'Voice Type')}
          </span>
        </button>

        {/* Voice Guide On/Off Toggle */}
        <button
          type="button"
          onClick={handleToggleVoice}
          title={voiceEnabled ? L('ভয়েস গাইড বন্ধ করুন', 'वॉइस गाइड बंद करें', 'Mute voice guide') : L('ভয়েস গাইড চালু করুন', 'वॉइस गाइड चालू करें', 'Unmute voice guide')}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            voiceEnabled
              ? 'border-[#38BDF8]/30 bg-[#124899] text-[#BAE6FD] hover:text-white'
              : 'border-[#38BDF8]/18 bg-[#0E3B82] text-[#94A3B8] hover:text-white'
          }`}
        >
          {voiceEnabled ? (
            <span>{!audioUnlocked ? L('সাউন্ড চালু', 'साउंड चालू', 'Sound') : L('গাইড চালু', 'गाइड चालू', 'Guide On')}</span>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5" />
              <span>{L('বন্ধ', 'बंद', 'Muted')}</span>
            </>
          )}
        </button>

        {voiceEnabled && (
          <>
            <button
              type="button"
              onClick={() => setFollowCursor((prev) => !prev)}
              title={L(
                'মাউসের সাথে এজেন্ট ঘোরানো চালু/বন্ধ করুন',
                'माउस के साथ एजेंट फॉलो चालू/बंद करें',
                'Toggle mouse cursor following'
              )}
              className={`hidden items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors sm:inline-flex whitespace-nowrap ${
                followCursor
                  ? 'border-[#38BDF8]/45 bg-[#0EA5E9]/20 text-[#BAE6FD]'
                  : 'border-[#38BDF8]/20 bg-[#124899] text-[#94A3B8] hover:text-white'
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
            </button>

            {isSpeaking ? (
              <button
                type="button"
                onClick={stopPlayback}
                aria-label="Stop speaking"
                className="inline-flex items-center gap-1 rounded-lg border border-[#F87171]/35 bg-[#EF4444]/15 px-2 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/25"
              >
                <Square className="h-3 w-3 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReplay}
                aria-label="Replay current guidance"
                title={L('আবার শুনুন', 'दोबारा सुनें', 'Replay guidance')}
                className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/25 bg-[#124899] px-2 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#38BDF8]/50 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
