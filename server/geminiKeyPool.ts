import { GoogleGenAI } from '@google/genai';

interface KeyEntry {
  key: string;
  label: string;
}

const PLACEHOLDER_RE = /^(my_gemini_api_key|your_.*key.*|replace_.*|changeme|example.*)$/i;

const authCooldownUntilByKey = new Map<string, number>();
const modelCooldownUntilByKey = new Map<string, number>();
const standardClients = new Map<string, GoogleGenAI>();
const liveClients = new Map<string, GoogleGenAI>();
let activeKeyIndex = 0;

function modelCooldownKey(apiKey: string, model?: string): string {
  return `${apiKey}::${model || '__default__'}`;
}

function getEffectiveCooldown(apiKey: string, model?: string): number {
  const authUntil = authCooldownUntilByKey.get(apiKey) ?? 0;
  if (!model) {
    return Math.max(authUntil, modelCooldownUntilByKey.get(modelCooldownKey(apiKey)) ?? 0);
  }
  const modelUntil = modelCooldownUntilByKey.get(modelCooldownKey(apiKey, model)) ?? 0;
  return Math.max(authUntil, modelUntil);
}

function isUsableKey(raw: string | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 10) return false;
  if (PLACEHOLDER_RE.test(trimmed)) return false;
  return true;
}

/**
 * Loads up to 10+ Gemini API keys from environment variables in deterministic priority order:
 * 1. GEMINI_API_KEY (primary)
 * 2. GEMINI_API_KEY_1 .. GEMINI_API_KEY_20 (numbered backup keys in .env)
 * 3. GEMINI_API_KEYS (optional comma/newline-separated list of keys)
 */
export function loadGeminiKeyEntries(): KeyEntry[] {
  const seen = new Set<string>();
  const entries: KeyEntry[] = [];

  const pushKey = (raw: string | undefined, label: string) => {
    if (!isUsableKey(raw)) return;
    const trimmed = raw.trim();
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    entries.push({ key: trimmed, label });
  };

  pushKey(process.env.GEMINI_API_KEY, 'GEMINI_API_KEY');

  for (let i = 1; i <= 20; i += 1) {
    pushKey(process.env[`GEMINI_API_KEY_${i}`], `GEMINI_API_KEY_${i}`);
  }

  const bulk = process.env.GEMINI_API_KEYS;
  if (bulk && bulk.trim()) {
    const parts = bulk.split(/[\s,;]+/).map((p) => p.trim());
    parts.forEach((part, idx) => {
      pushKey(part, `GEMINI_API_KEYS[${idx + 1}]`);
    });
  }

  return entries;
}

export function getConfiguredKeyCount(): number {
  return loadGeminiKeyEntries().length;
}

export function isAuthKeyError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes('api_key_invalid') ||
    raw.includes('api key not valid') ||
    raw.includes('permission_denied') ||
    raw.includes('billing_disabled') ||
    raw.includes('unauthenticated') ||
    /\b401\b/.test(raw) ||
    /\b403\b/.test(raw)
  );
}

export function isRateLimitOrQuotaError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    /\b429\b/.test(raw) ||
    raw.includes('resource_exhausted') ||
    raw.includes('quotafailure') ||
    raw.includes('quota exceeded') ||
    raw.includes('rate limit') ||
    raw.includes('rate exceeded') ||
    raw.includes('rate_limit_exceeded') ||
    raw.includes('too many requests') ||
    raw.includes('quota')
  );
}

export function isKeyRotationError(err: unknown): boolean {
  return isAuthKeyError(err) || isRateLimitOrQuotaError(err);
}

export function parseRetryCooldownMs(err: unknown): number {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (isAuthKeyError(err)) {
    return 60 * 60 * 1000; // 60 minutes for invalid/permission-denied keys
  }

  // Parse Google's retryDelay (e.g. "retryDelay":"45s") when present
  const retryDelayMatch = raw.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (retryDelayMatch) {
    const seconds = Number(retryDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.max(Math.ceil(seconds * 1000), 10_000), 60 * 60 * 1000);
    }
  }

  // Parse plain-text "retry in 32s" hints
  const retryInMatch = raw.match(/retry in\s+(\d+(?:\.\d+)?)\s*s/i);
  if (retryInMatch) {
    const seconds = Number(retryInMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.max(Math.ceil(seconds * 1000), 10_000), 5 * 60 * 1000);
    }
  }

  if (lower.includes('perday') || lower.includes('per day') || lower.includes('daily')) {
    return 30 * 60 * 1000; // 30 minutes before re-checking daily quota on this model
  }

  // Default for per-minute rate limits (RPM / TPM / "Rate exceeded.")
  return 60 * 1000;
}

function getClientForKey(apiKey: string, liveApi: boolean): GoogleGenAI {
  const map = liveApi ? liveClients : standardClients;
  let client = map.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      ...(liveApi ? { apiVersion: 'v1beta' } : {}),
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    map.set(apiKey, client);
  }
  return client;
}

export function getActiveClient(liveApi = false, model?: string): GoogleGenAI {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in your .env or Secrets panel.'
    );
  }
  const now = Date.now();
  const safeStart = activeKeyIndex % entries.length;
  for (let offset = 0; offset < entries.length; offset += 1) {
    const idx = (safeStart + offset) % entries.length;
    const entry = entries[idx];
    if (getEffectiveCooldown(entry.key, model) <= now) {
      activeKeyIndex = idx;
      return getClientForKey(entry.key, liveApi);
    }
  }
  return getClientForKey(entries[safeStart].key, liveApi);
}

/**
 * Checks whether all configured keys are currently cooling down for a specific model.
 * Returns remaining ms (0 if at least one key is healthy).
 */
export function getModelCooldownRemainingMs(model?: string): number {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) return 0;
  const now = Date.now();
  let minRemaining = Infinity;
  for (const entry of entries) {
    const remaining = Math.max(0, getEffectiveCooldown(entry.key, model) - now);
    if (remaining === 0) return 0;
    if (remaining < minRemaining) minRemaining = remaining;
  }
  return Number.isFinite(minRemaining) ? minRemaining : 0;
}

/**
 * Executes a Gemini API operation with automatic multi-key failover.
 * Rate-limit/quota errors cool down ONLY the specific (key, model) pair so other
 * lighter models (like gemini-3.5-flash-lite) stay immediately usable on the same key.
 */
export async function runWithKeyFailover<T>(
  operation: (client: GoogleGenAI, keyLabel: string) => Promise<T>,
  options?: { liveApi?: boolean; model?: string; skipIfAllCooling?: boolean }
): Promise<T> {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in your .env or Secrets panel.'
    );
  }

  const liveApi = Boolean(options?.liveApi);
  const model = options?.model;
  const now = Date.now();
  const start = activeKeyIndex % entries.length;

  const healthyCandidates: Array<{ entry: KeyEntry; index: number }> = [];
  const coolingCandidates: Array<{ entry: KeyEntry; index: number; cooldownUntil: number }> = [];

  for (let offset = 0; offset < entries.length; offset += 1) {
    const idx = (start + offset) % entries.length;
    const entry = entries[idx];
    const cooldownUntil = getEffectiveCooldown(entry.key, model);
    if (cooldownUntil <= now) {
      healthyCandidates.push({ entry, index: idx });
    } else {
      coolingCandidates.push({ entry, index: idx, cooldownUntil });
    }
  }

  if (healthyCandidates.length === 0 && options?.skipIfAllCooling) {
    const earliestWaitSec = Math.max(
      1,
      Math.ceil(((coolingCandidates[0]?.cooldownUntil ?? now + 30_000) - now) / 1000)
    );
    throw new Error(
      `RATE_LIMIT_COOLDOWN: Model ${model || 'default'} is cooling down after rate limit. retry in ${earliestWaitSec}s`
    );
  }

  // Try all healthy keys first; if every key is cooling down, try only the single earliest-expiring key
  // (instead of hammering all cooling keys in a loop).
  coolingCandidates.sort((a, b) => a.cooldownUntil - b.cooldownUntil);
  const orderedCandidates =
    healthyCandidates.length > 0
      ? healthyCandidates
      : [{ entry: coolingCandidates[0].entry, index: coolingCandidates[0].index }];

  let lastError: unknown;
  for (let i = 0; i < orderedCandidates.length; i += 1) {
    const { entry, index } = orderedCandidates[i];
    const client = getClientForKey(entry.key, liveApi);

    try {
      const result = await operation(client, entry.label);
      if (model) {
        modelCooldownUntilByKey.delete(modelCooldownKey(entry.key, model));
      } else {
        activeKeyIndex = index;
        modelCooldownUntilByKey.delete(modelCooldownKey(entry.key));
      }
      authCooldownUntilByKey.delete(entry.key);
      return result;
    } catch (err) {
      lastError = err;
      if (isAuthKeyError(err)) {
        const cooldownMs = parseRetryCooldownMs(err);
        authCooldownUntilByKey.set(entry.key, Date.now() + cooldownMs);
        activeKeyIndex = (index + 1) % entries.length;
        console.warn(
          `[GeminiKeyPool] ${entry.label} auth error (cooldown ${Math.round(
            cooldownMs / 1000
          )}s). Trying next key (${i + 1}/${orderedCandidates.length})...`
        );
        continue;
      }
      if (isRateLimitOrQuotaError(err)) {
        const cooldownMs = parseRetryCooldownMs(err);
        modelCooldownUntilByKey.set(modelCooldownKey(entry.key, model), Date.now() + cooldownMs);
        if (entries.length > 1) {
          activeKeyIndex = (index + 1) % entries.length;
        }
        console.warn(
          `[GeminiKeyPool] ${entry.label}${model ? ` [${model}]` : ''} rate-limited (cooldown ${Math.round(
            cooldownMs / 1000
          )}s). Trying next key (${i + 1}/${orderedCandidates.length})...`
        );
        continue;
      }
      // Non-quota error (e.g. bad request, transient 503 handled by inner retry) -> bubble up
      throw err;
    }
  }

  throw lastError;
}

/** For unit testing / inspection only (never exposes actual key strings). */
export function resetKeyPoolStateForTests(): void {
  authCooldownUntilByKey.clear();
  modelCooldownUntilByKey.clear();
  standardClients.clear();
  liveClients.clear();
  activeKeyIndex = 0;
}
