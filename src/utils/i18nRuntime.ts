import type { GuideLanguage } from '../types/campaign';
import { CORE_UI_TRANSLATIONS } from '../data/languages';

const STORAGE_KEY = 'adpilot_i18n_runtime_cache_v1';
const MAX_PERSISTED_ENTRIES = 2500;
const CHUNK_SIZE = 60;
const FAILURE_COOLDOWN_MS = 45_000;
const RATE_LIMIT_COOLDOWN_MS = 65_000;

const BUILTIN_NATIVE_LANGS = new Set<GuideLanguage>(['en', 'bn', 'hi']);

export interface MinimalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface I18nRuntimeOptions {
  fetcher?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  storage?: MinimalStorage | null;
  flushDelayMs?: number;
}

export interface I18nRuntime {
  getCachedTranslation(lang: GuideLanguage, enText: string): string | undefined;
  requestTranslation(lang: GuideLanguage, enText: string): void;
  translateTextNow(text: string, lang: GuideLanguage): Promise<string>;
  subscribe(listener: () => void): () => void;
  getRevision(): number;
  flushNow(): Promise<void>;
}

function makeCacheKey(lang: GuideLanguage, text: string): string {
  return `${lang}::${text}`;
}

function getDefaultStorage(): MinimalStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access restrictions
  }
  return null;
}

export function createI18nRuntime(options: I18nRuntimeOptions = {}): I18nRuntime {
  const fetcher = options.fetcher ?? (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : undefined);
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const flushDelayMs = options.flushDelayMs ?? 120;

  const cache = new Map<string, string>();
  const knownLocalized = new Set<string>();
  const pendingByLang = new Map<GuideLanguage, Set<string>>();
  const inFlightKeys = new Set<string>();
  const inFlightDirect = new Map<string, Promise<string>>();
  const failedAt = new Map<string, number>();
  let rateLimitedUntil = 0;
  const listeners = new Set<() => void>();

  // Pre-register static CORE_UI_TRANSLATIONS outputs as already localized
  for (const [langKey, dict] of Object.entries(CORE_UI_TRANSLATIONS)) {
    if (!dict) continue;
    for (const translatedVal of Object.values(dict)) {
      if (typeof translatedVal === 'string' && translatedVal.trim()) {
        knownLocalized.add(makeCacheKey(langKey as GuideLanguage, translatedVal.trim()));
      }
    }
  }

  let revision = 0;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let persistTimer: ReturnType<typeof setTimeout> | null = null;

  // Hydrate persisted translations once on initialization
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'string' && v.trim()) {
              const trimmedVal = v.trim();
              cache.set(k, trimmedVal);
              const sepIdx = k.indexOf('::');
              if (sepIdx > 0) {
                const langPrefix = k.slice(0, sepIdx) as GuideLanguage;
                knownLocalized.add(makeCacheKey(langPrefix, trimmedVal));
              }
            }
          }
        }
      }
    } catch {
      // Ignore corrupt cache entries
    }
  }

  const notify = () => {
    revision += 1;
    for (const listener of listeners) {
      listener();
    }
  };

  const persistCacheSoon = () => {
    if (!storage) return;
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      try {
        // Keep most recent entries within budget
        const entries = Array.from(cache.entries());
        const trimmedEntries =
          entries.length > MAX_PERSISTED_ENTRIES
            ? entries.slice(entries.length - MAX_PERSISTED_ENTRIES)
            : entries;
        const obj: Record<string, string> = {};
        for (const [k, v] of trimmedEntries) {
          obj[k] = v;
        }
        storage.setItem(STORAGE_KEY, JSON.stringify(obj));
      } catch {
        // Ignore quota errors
      }
    }, 250);
  };

  const fetchBatch = async (lang: GuideLanguage, texts: string[]): Promise<Record<string, string>> => {
    if (!fetcher || texts.length === 0) return {};
    if (Date.now() < rateLimitedUntil) return {};

    const keys = texts.map((t) => makeCacheKey(lang, t));
    for (const k of keys) inFlightKeys.add(k);

    try {
      const res = await fetcher('/api/agent/translate-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLanguage: lang, texts }),
      });

      if (!res.ok) {
        const now = Date.now();
        if (res.status === 429) {
          rateLimitedUntil = now + RATE_LIMIT_COOLDOWN_MS;
        }
        for (const k of keys) failedAt.set(k, now);
        return {};
      }

      const data = (await res.json()) as { translations?: Record<string, string> };
      const map = data?.translations ?? {};
      let updatedCount = 0;

      for (const src of texts) {
        const translated = map[src];
        if (typeof translated === 'string' && translated.trim()) {
          const cleanTranslated = translated.trim();
          const k = makeCacheKey(lang, src);
          knownLocalized.add(makeCacheKey(lang, cleanTranslated));
          if (cache.get(k) !== cleanTranslated) {
            cache.set(k, cleanTranslated);
            updatedCount += 1;
          }
          failedAt.delete(k);
        }
      }

      if (updatedCount > 0) {
        persistCacheSoon();
        notify();
      }
      return map;
    } catch {
      const now = Date.now();
      for (const k of keys) failedAt.set(k, now);
      return {};
    } finally {
      for (const k of keys) inFlightKeys.delete(k);
    }
  };

  const flushNow = async (): Promise<void> => {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    if (Date.now() < rateLimitedUntil) {
      return;
    }

    const langs = Array.from(pendingByLang.entries());
    pendingByLang.clear();

    // Flush chunks sequentially to avoid bursting parallel requests that trip RPM limits
    for (const [lang, set] of langs) {
      const items = Array.from(set).filter((txt) => {
        const k = makeCacheKey(lang, txt);
        return !cache.has(k) && !inFlightKeys.has(k);
      });
      for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        if (Date.now() < rateLimitedUntil) break;
        const chunk = items.slice(i, i + CHUNK_SIZE);
        await fetchBatch(lang, chunk);
      }
    }
  };

  const scheduleFlush = () => {
    if (flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flushNow();
    }, flushDelayMs);
  };

  const getCachedTranslation = (lang: GuideLanguage, enText: string): string | undefined => {
    const trimmed = enText.trim();
    if (!trimmed) return undefined;
    if (BUILTIN_NATIVE_LANGS.has(lang)) return undefined;
    return cache.get(makeCacheKey(lang, trimmed));
  };

  const requestTranslation = (lang: GuideLanguage, enText: string): void => {
    const trimmed = enText.trim();
    if (!trimmed || BUILTIN_NATIVE_LANGS.has(lang)) return;
    if (CORE_UI_TRANSLATIONS[lang]?.[trimmed]) return;

    const key = makeCacheKey(lang, trimmed);
    if (cache.has(key) || knownLocalized.has(key) || inFlightKeys.has(key)) return;

    const lastFail = failedAt.get(key);
    if (lastFail && Date.now() - lastFail < FAILURE_COOLDOWN_MS) return;

    let bucket = pendingByLang.get(lang);
    if (!bucket) {
      bucket = new Set<string>();
      pendingByLang.set(lang, bucket);
    }
    if (!bucket.has(trimmed)) {
      bucket.add(trimmed);
      scheduleFlush();
    }
  };

  const translateTextNow = async (text: string, lang: GuideLanguage): Promise<string> => {
    const trimmed = text.trim();
    if (!trimmed || BUILTIN_NATIVE_LANGS.has(lang)) return text;

    const staticHit = CORE_UI_TRANSLATIONS[lang]?.[trimmed];
    if (staticHit) return staticHit;

    const key = makeCacheKey(lang, trimmed);
    if (knownLocalized.has(key)) return text;

    const cached = cache.get(key);
    if (cached) return cached;

    const existingPromise = inFlightDirect.get(key);
    if (existingPromise) return existingPromise;

    const promise = (async () => {
      const result = await fetchBatch(lang, [trimmed]);
      return result[trimmed]?.trim() || cache.get(key) || text;
    })();

    inFlightDirect.set(key, promise);
    promise.finally(() => {
      inFlightDirect.delete(key);
    });

    return promise;
  };

  const subscribe = (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const getRevision = (): number => revision;

  return {
    getCachedTranslation,
    requestTranslation,
    translateTextNow,
    subscribe,
    getRevision,
    flushNow,
  };
}

const defaultRuntime = createI18nRuntime();

export const getCachedRuntimeTranslation = defaultRuntime.getCachedTranslation;
export const requestRuntimeTranslation = defaultRuntime.requestTranslation;
export const translateTextNow = defaultRuntime.translateTextNow;
export const subscribeI18n = defaultRuntime.subscribe;
export const getI18nRevision = defaultRuntime.getRevision;
