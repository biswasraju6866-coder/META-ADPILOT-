import { useCallback, useEffect, useRef, useState } from 'react';
import type { GuideLanguage } from '../types/campaign';
import { getSpeechLocale } from '../data/languages';
import { safeParseJsonResponse } from '../utils/safeFetchJson';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function appendVoiceText(baseText: string, spokenText: string): string {
  const base = baseText.trim();
  const spoken = spokenText.trim();
  if (!base) return spoken;
  if (!spoken) return base;
  return `${base} ${spoken}`;
}

export function setInputElementValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string
) {
  const isTextArea = el.tagName === 'TEXTAREA';
  const proto = isTextArea ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

  let valueToSet = nextValue;
  if (el.type === 'number') {
    const digits = nextValue.replace(/[^\d.]/g, '');
    if (!digits) return;
    valueToSet = digits;
  }

  if (nativeSetter) {
    nativeSetter.call(el, valueToSet);
  } else {
    el.value = valueToSet;
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function insertTextIntoInputElement(
  el: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  mode: 'append' | 'replace' = 'append'
) {
  const clean = text.trim();
  if (!clean) return;
  const nextValue = mode === 'append' ? appendVoiceText(el.value || '', clean) : clean;
  setInputElementValue(el, nextValue);
}

export interface StartVoiceTypingOptions {
  language: GuideLanguage;
  /** How long to wait in silence after the user stops speaking before committing (ms). Defaults to 3200ms. */
  silenceTimeoutMs?: number;
  /** If true, stays open until stopListening() is called (used for press-and-hold). */
  holdMode?: boolean;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onCancel?: () => void;
}

export function useVoiceTyping() {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const stopTimerRef = useRef<number | null>(null);

  // Continuous speech-session tracking so pauses never cut the user off mid-sentence
  const sessionIdRef = useRef(0);
  const activeOptsRef = useRef<StartVoiceTypingOptions | null>(null);
  const userStoppedRef = useRef(false);
  const holdModeRef = useRef(false);
  const finalSegmentsRef = useRef<string[]>([]);
  const latestInterimRef = useRef('');
  const committedRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const restartCountRef = useRef(0);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const cleanupMedia = useCallback(() => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
  }, []);

  const getAccumulatedTranscript = useCallback(() => {
    const committed = finalSegmentsRef.current.join(' ').trim();
    const interim = latestInterimRef.current.trim();
    if (!committed) return interim;
    if (!interim) return committed;
    return `${committed} ${interim}`;
  }, []);

  const commitCurrentSession = useCallback(() => {
    if (committedRef.current) return;
    committedRef.current = true;
    clearSilenceTimer();

    const opts = activeOptsRef.current;
    const fullTranscript = getAccumulatedTranscript();
    activeOptsRef.current = null;
    finalSegmentsRef.current = [];
    latestInterimRef.current = '';
    setInterimText('');
    setIsListening(false);

    if (fullTranscript) {
      opts?.onFinal(fullTranscript);
    } else {
      opts?.onCancel?.();
    }
  }, [clearSilenceTimer, getAccumulatedTranscript]);

  const stopListening = useCallback(() => {
    userStoppedRef.current = true;
    holdModeRef.current = false;
    clearSilenceTimer();

    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped errors
      }
      commitCurrentSession();
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupMedia();
        setIsListening(false);
      }
    } else if (!recognitionRef.current) {
      setIsListening(false);
      setInterimText('');
    }
  }, [cleanupMedia, clearSilenceTimer, commitCurrentSession]);

  const setHoldMode = useCallback((holding: boolean) => {
    holdModeRef.current = holding;
    if (holding) {
      clearSilenceTimer();
    }
  }, [clearSilenceTimer]);

  const startMediaRecorderFallback = useCallback(
    async (opts: StartVoiceTypingOptions) => {
      const { language, onFinal, onCancel } = opts;
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setError(
          language === 'bn'
            ? 'এই ব্রাউজারে মাইক্রোফোন সাপোর্ট পাওয়া যায়নি।'
            : language === 'hi'
              ? 'इस ब्राउज़र में माइक्रोफ़ोन सपोर्ट उपलब्ध नहीं है।'
              : 'Microphone is not supported in this browser.'
        );
        onCancel?.();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) {
            audioChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = async () => {
          const chunks = [...audioChunksRef.current];
          cleanupMedia();
          setIsListening(false);
          if (chunks.length === 0) {
            onCancel?.();
            return;
          }

          setIsTranscribing(true);
          try {
            const blob = new Blob(chunks, { type: mimeType });
            const base64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const res = typeof reader.result === 'string' ? reader.result : '';
                const comma = res.indexOf(',');
                resolve(comma >= 0 ? res.slice(comma + 1) : res);
              };
              reader.onerror = () => reject(new Error('Failed to read recorded audio'));
              reader.readAsDataURL(blob);
            });

            const response = await fetch('/api/agent/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType, language }),
            });
            const parsed = await safeParseJsonResponse<{ transcript?: string; error?: string }>(
              response,
              'Transcription failed'
            );
            if (!parsed.ok) {
              throw new Error(parsed.error || 'Transcription failed');
            }
            if (parsed.data?.transcript?.trim()) {
              onFinal(parsed.data.transcript.trim());
            } else {
              onCancel?.();
            }
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : language === 'bn'
                  ? 'ভয়েস বুঝতে সমস্যা হয়েছে, আবার চেষ্টা করুন।'
                  : 'Could not transcribe voice. Please try again.'
            );
            onCancel?.();
          } finally {
            setIsTranscribing(false);
          }
        };

        recorder.start();
        setIsListening(true);
        setError(null);

        // Generous 30-second max cap so user can finish long sentences comfortably
        stopTimerRef.current = window.setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
          }
        }, 30000);
      } catch {
        cleanupMedia();
        setIsListening(false);
        setError(
          language === 'bn'
            ? 'মাইক্রোফোন অনুমতি (Permission) দিন যাতে ভয়েস টাইপিং কাজ করে।'
            : language === 'hi'
              ? 'कृपया माइक्रोफ़ोन की अनुमति (Permission) दें।'
              : 'Please allow microphone access to use voice typing.'
        );
        onCancel?.();
      }
    },
    [cleanupMedia]
  );

  const startListening = useCallback(
    (opts: StartVoiceTypingOptions) => {
      setError(null);
      setInterimText('');

      // Abort any previous recognition silently before starting a fresh session
      clearSilenceTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          cleanupMedia();
        }
      }

      const mySessionId = ++sessionIdRef.current;
      activeOptsRef.current = opts;
      userStoppedRef.current = false;
      holdModeRef.current = Boolean(opts.holdMode);
      finalSegmentsRef.current = [];
      latestInterimRef.current = '';
      committedRef.current = false;
      restartCountRef.current = 0;

      const SpeechCtor = getSpeechRecognitionCtor();
      if (!SpeechCtor) {
        void startMediaRecorderFallback(opts);
        return;
      }

      const silenceMs = opts.silenceTimeoutMs ?? 3200;

      const scheduleSilenceCommit = (delayMs: number) => {
        clearSilenceTimer();
        if (holdModeRef.current) return; // Never auto-stop while user is holding the mic button
        silenceTimerRef.current = window.setTimeout(() => {
          if (sessionIdRef.current !== mySessionId) return;
          userStoppedRef.current = true;
          if (recognitionRef.current) {
            const rec = recognitionRef.current;
            recognitionRef.current = null;
            try {
              rec.stop();
            } catch {
              // ignore
            }
          }
          commitCurrentSession();
        }, delayMs);
      };

      const launchRecognition = () => {
        if (sessionIdRef.current !== mySessionId || userStoppedRef.current) return;

        try {
          const recognition = new SpeechCtor();
          recognitionRef.current = recognition;
          recognition.lang = getSpeechLocale(opts.language);
          // Continuous mode keeps listening across natural pauses & multi-clause sentences
          recognition.continuous = true;
          recognition.interimResults = true;

          let handledFallback = false;

          recognition.onresult = (event) => {
            if (sessionIdRef.current !== mySessionId) return;
            let currentInterim = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
              const res = event.results[i];
              const chunk = (res[0]?.transcript ?? '').trim();
              if (!chunk) continue;
              if (res.isFinal) {
                finalSegmentsRef.current.push(chunk);
              } else {
                currentInterim = currentInterim ? `${currentInterim} ${chunk}` : chunk;
              }
            }

            latestInterimRef.current = currentInterim;
            const combined = getAccumulatedTranscript();
            setInterimText(combined);
            opts.onInterim?.(combined);

            // Reset silence timer after every spoken word so the user can finish their entire thought
            scheduleSilenceCommit(silenceMs);
          };

          recognition.onerror = (event) => {
            if (sessionIdRef.current !== mySessionId) return;
            if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
              userStoppedRef.current = true;
              clearSilenceTimer();
              setError(
                opts.language === 'bn'
                  ? 'মাইক্রোফোন অনুমতি দিন অথবা সরাসরি টাইপ করুন।'
                  : opts.language === 'hi'
                    ? 'कृपया माइक्रोफ़ोन की अनुमति दें या टाइप करें।'
                    : 'Microphone permission denied. Please allow mic access or type.'
              );
              setIsListening(false);
              recognitionRef.current = null;
              opts.onCancel?.();
              return;
            }
            if (event.error === 'network' || event.error === 'language-not-supported') {
              handledFallback = true;
              userStoppedRef.current = true;
              clearSilenceTimer();
              recognitionRef.current = null;
              setIsListening(false);
              void startMediaRecorderFallback(opts);
              return;
            }
            if (event.error === 'no-speech') {
              // Ignore transient no-speech — keep listening patiently until silence timeout or user stops
              return;
            }
            if (event.error !== 'aborted') {
              userStoppedRef.current = true;
              clearSilenceTimer();
              setIsListening(false);
            }
          };

          recognition.onend = () => {
            if (sessionIdRef.current !== mySessionId) return;
            if (handledFallback) return;

            // Preserve any unfinalized interim phrase before potentially restarting
            if (latestInterimRef.current.trim()) {
              finalSegmentsRef.current.push(latestInterimRef.current.trim());
              latestInterimRef.current = '';
            }

            // If browser prematurely ended continuous recognition while user is still speaking/holding, seamlessly resume!
            if (!userStoppedRef.current && restartCountRef.current < 4) {
              restartCountRef.current += 1;
              try {
                launchRecognition();
                return;
              } catch {
                // Fall through and commit what we captured
              }
            }

            recognitionRef.current = null;
            commitCurrentSession();
          };

          recognition.start();
          setIsListening(true);

          // Generous initial wait (7s) before user starts speaking (unless holding button)
          if (!silenceTimerRef.current && !holdModeRef.current) {
            scheduleSilenceCommit(7500);
          }
        } catch {
          void startMediaRecorderFallback(opts);
        }
      };

      launchRecognition();
    },
    [cleanupMedia, clearSilenceTimer, commitCurrentSession, getAccumulatedTranscript, startMediaRecorderFallback]
  );

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      cleanupMedia();
    };
  }, [cleanupMedia, clearSilenceTimer]);

  return {
    isListening,
    isTranscribing,
    interimText,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
    setHoldMode,
  };
}
