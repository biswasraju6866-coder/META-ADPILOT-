export interface SpeakGuideEventDetail {
  text: string;
  key?: string;
  force?: boolean;
}

export const VOICE_GUIDE_EVENT = 'adpilot:speak';

export function speakGuideNow(
  text: string,
  options?: { key?: string; force?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const clean = text.trim();
  if (!clean) return;
  window.dispatchEvent(
    new CustomEvent<SpeakGuideEventDetail>(VOICE_GUIDE_EVENT, {
      detail: {
        text: clean,
        key: options?.key,
        force: options?.force ?? false,
      },
    })
  );
}
