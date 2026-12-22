export interface SafeJsonResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

/**
 * Safely parses JSON from an API response without ever throwing
 * `Unexpected token '<', "<!doctype "... is not valid JSON` when a proxy,
 * timeout, or dev-server restart returns an HTML page.
 */
export async function safeParseJsonResponse<T = Record<string, unknown>>(
  response: Response,
  fallbackError = 'সার্ভার থেকে সঠিক উত্তর আসেনি। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
): Promise<SafeJsonResult<T>> {
  const rawText = await response.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    return {
      ok: false,
      status: response.status,
      data: null,
      error: response.ok ? fallbackError : `${fallbackError} (HTTP ${response.status})`,
    };
  }

  // Detect HTML responses (e.g. dev server restarting, gateway timeout, or SPA fallback)
  if (trimmed.startsWith('<') || /^<!doctype/i.test(trimmed)) {
    return {
      ok: false,
      status: response.status,
      data: null,
      error:
        'সার্ভার সাময়িকভাবে রিস্টার্ট বা ব্যস্ত আছে। অনুগ্রহ করে পেজটি রিফ্রেশ করে ২–৩ সেকেন্ড পর আবার চেষ্টা করুন।',
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T & { error?: string };
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data: parsed,
        error: typeof parsed?.error === 'string' && parsed.error.trim()
          ? parsed.error
          : `${fallbackError} (HTTP ${response.status})`,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: parsed,
      error: null,
    };
  } catch {
    return {
      ok: false,
      status: response.status,
      data: null,
      error: fallbackError,
    };
  }
}
