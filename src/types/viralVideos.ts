export type ViralPlatform =
  | 'all'
  | 'instagram_reels'
  | 'youtube_shorts'
  | 'facebook_reels'
  | 'tiktok'
  | 'youtube';

export type ViralTimeframe = '7d' | '30d' | '90d' | 'evergreen';

export interface ViralVideoSource {
  url: string;
  title?: string;
}

export interface ViralVideoItem {
  id: string;
  title: string;
  creator: string;
  platform: string;
  videoUrl: string;
  sourceUrl?: string;
  sourceTitle?: string;
  publishedHint?: string;
  viewsText?: string;
  engagementHint?: string;
  durationHint?: string;
  hookText: string;
  whyItWentViral: string;
  formatStyle: string;
  reusableAngle: string;
  viralScore: number;
  savedAt?: string;
}

export interface ViralSearchResponse {
  status: 'ok';
  topic: string;
  platform: ViralPlatform;
  country: string;
  timeframe: ViralTimeframe;
  trendSummary: string;
  videos: ViralVideoItem[];
  groundedSources: ViralVideoSource[];
  topPatterns: string[];
  searchedAt: string;
}

export interface ViralRemixScript {
  title: string;
  hookFirst3Sec: string;
  visualShotList: string[];
  spokenScript: string;
  onScreenText: string[];
  caption: string;
  cta: string;
  audioStyle: string;
  hashtags: string[];
}

export const VIRAL_VIDEO_SAVED_KEY = 'adpilot_viral_videos_saved_v1';
export const VIRAL_VIDEO_LAST_SEARCH_KEY = 'adpilot_viral_videos_last_v1';

export const VIRAL_PLATFORMS: Array<{ value: ViralPlatform; label: string }> = [
  { value: 'all', label: 'All Platforms' },
  { value: 'instagram_reels', label: 'Instagram Reels' },
  { value: 'youtube_shorts', label: 'YouTube Shorts' },
  { value: 'facebook_reels', label: 'Facebook Reels' },
  { value: 'youtube', label: 'YouTube Videos' },
  { value: 'tiktok', label: 'TikTok' },
];

export const VIRAL_TIMEFRAMES: Array<{ value: ViralTimeframe; label: string }> = [
  { value: '7d', label: 'Last 7 Days (Trending)' },
  { value: '30d', label: 'Last 30 Days' },
  { value: '90d', label: 'Last 90 Days' },
  { value: 'evergreen', label: 'Evergreen Winners' },
];

export const VIRAL_COUNTRIES: Array<{ code: string; label: string }> = [
  { code: 'IN', label: 'India' },
  { code: 'BD', label: 'Bangladesh' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'AE', label: 'UAE' },
  { code: 'GLOBAL', label: 'Global' },
];

export function loadSavedViralVideos(): ViralVideoItem[] {
  try {
    const raw = localStorage.getItem(VIRAL_VIDEO_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v) => v && typeof v === 'object' && typeof v.id === 'string');
  } catch {
    return [];
  }
}

export function saveViralVideos(items: ViralVideoItem[]): void {
  try {
    localStorage.setItem(VIRAL_VIDEO_SAVED_KEY, JSON.stringify(items.slice(0, 150)));
  } catch {
    // Ignore storage quota errors
  }
}
