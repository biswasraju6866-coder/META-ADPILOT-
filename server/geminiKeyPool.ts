import { GoogleGenAI } from '@google/genai';

interface KeyEntry {
  key: string;
  label: string;
}

const PLACEHOLDER_RE = /^(my_gemini_api_key|your_.*key.*|replace_.*|changeme|example.*)$/i;

const cooldownUntilByKey = new Map<string, number>();
const standardClients = new Map<string, GoogleGenAI>();
const liveClients = new Map<string, GoogleGenAI>();
let activeKeyIndex = 0;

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

export function isKeyRotationError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  return (
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('QuotaFailure') ||
    raw.includes('quota') ||
    raw.includes('rate limit') ||
    raw.includes('RATE_LIMIT_EXCEEDED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('403') ||
    raw.includes('401') ||
    raw.includes('UNAUTHENTICATED') ||
    raw.includes('BILLING_DISABLED')
  );
}

function computeCooldownMs(err: unknown): number {
  const raw = err instanceof Error ? err.message : String(err);

  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('BILLING_DISABLED') ||
    raw.includes('403') ||
    raw.includes('401')
  ) {
    return 60 * 60 * 1000; // 60 minutes for invalid/permission-denied keys
  }

  // Parse Google's retryDelay (e.g. "retryDelay":"58905s") when present
  const retryDelayMatch = raw.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch) {
    const seconds = Number(retryDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      // Cap cooldown at 6 hours so keys automatically recover once daily quota resets
      return Math.min(seconds * 1000, 6 * 60 * 60 * 1000);
    }
  }

  if (raw.includes('PerDay') || raw.includes('per day')) {
    return 60 * 60 * 1000; // 1 hour cooldown before re-checking daily quota
  }

  // Default for per-minute rate limits (RPM / TPM)
  return 65 * 1000;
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

export function getActiveClient(liveApi = false): GoogleGenAI {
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
    const cooldown = cooldownUntilByKey.get(entry.key) ?? 0;
    if (cooldown <= now) {
      activeKeyIndex = idx;
      return getClientForKey(entry.key, liveApi);
    }
  }
  return getClientForKey(entries[safeStart].key, liveApi);
}

/**
 * Executes a Gemini API operation with automatic multi-key failover.
 * When the active key hits quota (429 / RESOURCE_EXHAUSTED) or auth errors,
 * it puts that key on cooldown and immediately retries with the next healthy key
 * in the pool (.env GEMINI_API_KEY, GEMINI_API_KEY_1..10, GEMINI_API_KEYS).
 */
export async function runWithKeyFailover<T>(
  operation: (client: GoogleGenAI, keyLabel: string) => Promise<T>,
  options?: { liveApi?: boolean }
): Promise<T> {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in your .env or Secrets panel.'
    );
  }

  const liveApi = Boolean(options?.liveApi);
  const now = Date.now();
  const start = activeKeyIndex % entries.length;

  const healthyCandidates: Array<{ entry: KeyEntry; index: number }> = [];
  const coolingCandidates: Array<{ entry: KeyEntry; index: number; cooldownUntil: number }> = [];

  for (let offset = 0; offset < entries.length; offset += 1) {
    const idx = (start + offset) % entries.length;
    const entry = entries[idx];
    const cooldownUntil = cooldownUntilByKey.get(entry.key) ?? 0;
    if (cooldownUntil <= now) {
      healthyCandidates.push({ entry, index: idx });
    } else {
      coolingCandidates.push({ entry, index: idx, cooldownUntil });
    }
  }

  // Try all healthy keys first; if every key is cooling down, try the earliest-expiring ones
  coolingCandidates.sort((a, b) => a.cooldownUntil - b.cooldownUntil);
  const orderedCandidates =
    healthyCandidates.length > 0
      ? healthyCandidates
      : coolingCandidates.map(({ entry, index }) => ({ entry, index }));

  let lastError: unknown;
  for (let i = 0; i < orderedCandidates.length; i += 1) {
    const { entry, index } = orderedCandidates[i];
    const client = getClientForKey(entry.key, liveApi);

    try {
      const result = await operation(client, entry.label);
      activeKeyIndex = index;
      cooldownUntilByKey.delete(entry.key);
      return result;
    } catch (err) {
      lastError = err;
      if (isKeyRotationError(err)) {
        const cooldownMs = computeCooldownMs(err);
        cooldownUntilByKey.set(entry.key, Date.now() + cooldownMs);
        const nextIdx = (index + 1) % entries.length;
        activeKeyIndex = nextIdx;
        console.warn(
          `[GeminiKeyPool] ${entry.label} reached quota/auth limit (cooldown ${Math.round(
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
  cooldownUntilByKey.clear();
  standardClients.clear();
  liveClients.clear();
  activeKeyIndex = 0;
}
