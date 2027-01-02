// Zero-cost Web Audio API SFX synthesizer + Browser Voice narrator for Creative AI Studio.
// Works 100% offline with zero external audio files and zero API rate limits.

import type { GuideLanguage } from '../types/campaign';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay block until user interacts
    });
  }
  return sharedAudioCtx;
}

export function unlockStudioAudio(): void {
  getAudioContext();
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.06,
  delaySec = 0,
  endFreq?: number
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

function playNoiseBurst(durationSec: number, filterFreqStart: number, filterFreqEnd: number, gainPeak = 0.08): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreqStart, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), ctx.currentTime + durationSec);
  filter.Q.value = 1.4;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + durationSec * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  source.stop(ctx.currentTime + durationSec + 0.02);
}

export function playClickTone(): void {
  playTone(680, 0.055, 'triangle', 0.04, 0, 520);
}

export function playStepStart(): void {
  playTone(440, 0.11, 'sine', 0.045, 0, 560);
}

export function playStepComplete(): void {
  playTone(587.33, 0.12, 'triangle', 0.05, 0);
  playTone(880, 0.18, 'sine', 0.055, 0.075);
}

export function playSuccessFanfare(): void {
  playTone(523.25, 0.25, 'triangle', 0.055, 0);
  playTone(659.25, 0.25, 'triangle', 0.055, 0.08);
  playTone(783.99, 0.3, 'triangle', 0.055, 0.16);
  playTone(1046.5, 0.45, 'sine', 0.06, 0.24);
}

export function playErrorTone(): void {
  playTone(280, 0.16, 'sawtooth', 0.035, 0, 180);
  playTone(210, 0.22, 'sawtooth', 0.03, 0.12, 140);
}

/** Synthesizes an audible preview for Motion Sound / SFX cues inside Creative AI. */
export function previewSfxCue(soundName: string): void {
  const lower = (soundName || '').toLowerCase();
  if (lower.includes('whoosh') || lower.includes('swoosh') || lower.includes('swipe') || lower.includes('whip')) {
    playNoiseBurst(0.32, 260, 2600, 0.09);
  } else if (lower.includes('riser') || lower.includes('build') || lower.includes('swell') || lower.includes('sweep')) {
    playNoiseBurst(0.65, 220, 4200, 0.07);
    playTone(180, 0.65, 'sine', 0.045, 0, 880);
  } else if (lower.includes('hit') || lower.includes('boom') || lower.includes('impact') || lower.includes('bass') || lower.includes('drop')) {
    playTone(150, 0.36, 'sine', 0.12, 0, 42);
    playNoiseBurst(0.14, 520, 120, 0.07);
  } else if (lower.includes('pop') || lower.includes('bubble') || lower.includes('blip')) {
    playTone(320, 0.09, 'sine', 0.08, 0, 760);
  } else if (lower.includes('click') || lower.includes('tap') || lower.includes('snap') || lower.includes('tick')) {
    playTone(1400, 0.035, 'square', 0.035, 0, 620);
  } else if (lower.includes('chime') || lower.includes('ding') || lower.includes('bell') || lower.includes('sparkle') || lower.includes('shimmer')) {
    playTone(1046.5, 0.22, 'sine', 0.055, 0);
    playTone(1318.5, 0.28, 'sine', 0.045, 0.06);
    playTone(1567.98, 0.34, 'sine', 0.04, 0.12);
  } else {
    playTone(520, 0.16, 'triangle', 0.06, 0, 780);
  }
}

let activeStudioAudio: HTMLAudioElement | null = null;
const studioTtsCache = new Map<string, string>();
let studioTtsAbort: AbortController | null = null;

export function stopStudioVoice(): void {
  if (studioTtsAbort) {
    studioTtsAbort.abort();
    studioTtsAbort = null;
  }
  if (activeStudioAudio) {
    try {
      activeStudioAudio.pause();
      activeStudioAudio.currentTime = 0;
    } catch {
      // Ignore audio pause issues
    }
    activeStudioAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel issues
    }
  }
}

export function speakStudioVoice(
  text: string,
  lang: GuideLanguage = 'en',
  options?: { interrupt?: boolean; rate?: number }
): void {
  const clean = (text || '').replace(/[#*_`>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320);
  if (!clean) return;
  if (options?.interrupt !== false) {
    stopStudioVoice();
  }
  const cacheKey = `${lang}:${clean}`;
  const playWav = (base64Audio: string) => {
    const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
    activeStudioAudio = audio;
    audio.onended = () => {
      if (activeStudioAudio === audio) activeStudioAudio = null;
    };
    audio.onerror = () => {
      if (activeStudioAudio === audio) activeStudioAudio = null;
    };
    void audio.play().catch(() => {
      if (activeStudioAudio === audio) activeStudioAudio = null;
    });
  };
  const cached = studioTtsCache.get(cacheKey);
  if (cached) {
    playWav(cached);
    return;
  }
  const controller = new AbortController();
  studioTtsAbort = controller;
  void fetch('/api/agent/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: clean, language: lang }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as { audioBase64?: string };
      if (controller.signal.aborted || !data?.audioBase64) return;
      studioTtsCache.set(cacheKey, data.audioBase64);
      playWav(data.audioBase64);
    })
    .catch(() => {
      // Never fall back to a robotic male OS voice
    });
}
