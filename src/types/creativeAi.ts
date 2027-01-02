export type CreativeAiPlatform =
  | 'Instagram Reels'
  | 'Facebook Reels'
  | 'YouTube Shorts'
  | 'Meta Feed Ad'
  | 'YouTube Video';

export interface CreativeAiSourceLink {
  url: string;
  title?: string;
}

export interface CreativeAiReferenceVideo {
  title: string;
  creator: string;
  platform: string;
  url?: string;
  hook: string;
  whyItWorks: string;
  formatStyle: string;
  viewsText?: string;
}

export interface CreativeAiReferenceAd {
  brandName: string;
  platform: string;
  format: string;
  url?: string;
  hook: string;
  offerOrAngle: string;
  visualStyle: string;
  whyItWorks: string;
}

export interface BrandCreativeStyle {
  styleName: string;
  signatureMood: string;
  pacingAndRhythm: string;
  colorPalette: string[];
  typographyStyle: string;
  voiceAndTone: string;
  visualTreatment: string;
  signatureHookFormula: string;
  consistencyRule: string;
}

export interface CreativeAiSceneCue {
  timestamp: string;
  visual: string;
  audioOrVoice: string;
  onScreenText: string;
}

export interface CreativeAiGraphicCue {
  timestamp: string;
  graphic: string;
}

export interface CreativeAiSfxCue {
  timestamp: string;
  soundName: string;
  purpose: string;
  levelHint: string;
}

export interface CreativeAiPack {
  id: string;
  createdAt: string;
  brandName: string;
  productOrService: string;
  platform: CreativeAiPlatform;
  durationSec: number;
  country: string;
  foundViralVideos: CreativeAiReferenceVideo[];
  foundAdCreatives: CreativeAiReferenceAd[];
  searchNote: string;
  groundedSources: CreativeAiSourceLink[];
  brandStyle: BrandCreativeStyle;
  script: {
    title: string;
    hookFirst3Sec: string;
    spokenScript: string;
    scenes: CreativeAiSceneCue[];
    cta: string;
  };
  editingPrompt: {
    masterPrompt: string;
    cutPacing: string;
    transitions: string;
    colorGrading: string;
    framingAndZoom: string;
    aspectRatioSpec: string;
  };
  backgroundMusic: {
    trackVibe: string;
    genre: string;
    bpmRange: string;
    moodCurve: string;
    instrumentStack: string;
    dropTiming: string;
    aiMusicPrompt: string;
  };
  motionGraphics: {
    visualIdentity: string;
    kineticTextStyle: string;
    lowerThirdsAndCallouts: string;
    iconAndShapeStyle: string;
    transitionOverlays: string;
    animationCueSheet: CreativeAiGraphicCue[];
    designPrompt: string;
  };
  motionSound: {
    mixPhilosophy: string;
    ambientBed: string;
    sfxCueSheet: CreativeAiSfxCue[];
    aiSfxPrompt: string;
  };
  caption: {
    hookLine: string;
    bodyCopy: string;
    ctaLine: string;
    hashtags: string[];
    pinnedComment: string;
    postCoverText: string;
  };
}

export const CREATIVE_AI_PLATFORMS: Array<{ value: CreativeAiPlatform; label: string }> = [
  { value: 'Instagram Reels', label: 'Instagram Reels (9:16)' },
  { value: 'Facebook Reels', label: 'Facebook Reels (9:16)' },
  { value: 'YouTube Shorts', label: 'YouTube Shorts (9:16)' },
  { value: 'Meta Feed Ad', label: 'Meta Feed Video Ad (4:5)' },
  { value: 'YouTube Video', label: 'YouTube Video (16:9)' },
];

export const CREATIVE_AI_DURATIONS: number[] = [15, 30, 45, 60];

export const CREATIVE_AI_SAVED_KEY = 'adpilot_creative_ai_saved_packs_v1';
export const CREATIVE_AI_LAST_KEY = 'adpilot_creative_ai_last_pack_v1';

export function loadSavedCreativePacks(): CreativeAiPack[] {
  try {
    const raw = localStorage.getItem(CREATIVE_AI_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CreativeAiPack[]) : [];
  } catch {
    return [];
  }
}

export function saveCreativePacks(packs: CreativeAiPack[]): void {
  try {
    localStorage.setItem(CREATIVE_AI_SAVED_KEY, JSON.stringify(packs.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatCreativePackAsText(pack: CreativeAiPack): string {
  const lines: string[] = [
    `=== CREATIVE AI BRAND PACK: ${pack.brandName} ===`,
    `Product/Service: ${pack.productOrService}`,
    `Platform: ${pack.platform} | Duration: ${pack.durationSec}s | Created: ${pack.createdAt}`,
    ``,
    `--- SIGNATURE BRAND STYLE: ${pack.brandStyle.styleName} ---`,
    `Mood: ${pack.brandStyle.signatureMood}`,
    `Pacing & Rhythm: ${pack.brandStyle.pacingAndRhythm}`,
    `Color Palette: ${pack.brandStyle.colorPalette.join(', ')}`,
    `Typography: ${pack.brandStyle.typographyStyle}`,
    `Voice & Tone: ${pack.brandStyle.voiceAndTone}`,
    `Visual Treatment: ${pack.brandStyle.visualTreatment}`,
    `Hook Formula: ${pack.brandStyle.signatureHookFormula}`,
    `Consistency Rule: ${pack.brandStyle.consistencyRule}`,
    ``,
    `--- 1. SCRIPT ---`,
    `Title: ${pack.script.title}`,
    `0-3s Hook: ${pack.script.hookFirst3Sec}`,
    `Spoken Script:\n${pack.script.spokenScript}`,
    `Scenes:`,
    ...pack.script.scenes.map(
      (s) => `  [${s.timestamp}] Visual: ${s.visual} | Voice: ${s.audioOrVoice} | Text: ${s.onScreenText}`
    ),
    `CTA: ${pack.script.cta}`,
    ``,
    `--- 2. EDITING PROMPT ---`,
    `Master Prompt:\n${pack.editingPrompt.masterPrompt}`,
    `Cut Pacing: ${pack.editingPrompt.cutPacing}`,
    `Transitions: ${pack.editingPrompt.transitions}`,
    `Color Grading: ${pack.editingPrompt.colorGrading}`,
    `Framing & Zoom: ${pack.editingPrompt.framingAndZoom}`,
    `Aspect Ratio: ${pack.editingPrompt.aspectRatioSpec}`,
    ``,
    `--- 3. BACKGROUND MUSIC ---`,
    `Genre: ${pack.backgroundMusic.genre} | BPM: ${pack.backgroundMusic.bpmRange}`,
    `Track Vibe: ${pack.backgroundMusic.trackVibe}`,
    `Instruments: ${pack.backgroundMusic.instrumentStack}`,
    `Mood Curve: ${pack.backgroundMusic.moodCurve}`,
    `Drop Timing: ${pack.backgroundMusic.dropTiming}`,
    `AI Music Prompt:\n${pack.backgroundMusic.aiMusicPrompt}`,
    ``,
    `--- 4. MOTION GRAPHICS ---`,
    `Visual Identity: ${pack.motionGraphics.visualIdentity}`,
    `Kinetic Text: ${pack.motionGraphics.kineticTextStyle}`,
    `Lower Thirds & Callouts: ${pack.motionGraphics.lowerThirdsAndCallouts}`,
    `Icons & Shapes: ${pack.motionGraphics.iconAndShapeStyle}`,
    `Transition Overlays: ${pack.motionGraphics.transitionOverlays}`,
    `Cue Sheet:`,
    ...pack.motionGraphics.animationCueSheet.map((c) => `  [${c.timestamp}] ${c.graphic}`),
    `Design Prompt:\n${pack.motionGraphics.designPrompt}`,
    ``,
    `--- 5. MOTION SOUND (SFX) ---`,
    `Mix Philosophy: ${pack.motionSound.mixPhilosophy}`,
    `Ambient Bed: ${pack.motionSound.ambientBed}`,
    `SFX Cue Sheet:`,
    ...pack.motionSound.sfxCueSheet.map(
      (c) => `  [${c.timestamp}] ${c.soundName} (${c.levelHint}) — ${c.purpose}`
    ),
    `AI SFX Prompt:\n${pack.motionSound.aiSfxPrompt}`,
    ``,
    `--- 6. CAPTION ---`,
    `Cover Text: ${pack.caption.postCoverText}`,
    `${pack.caption.hookLine}\n\n${pack.caption.bodyCopy}\n\n${pack.caption.ctaLine}`,
    `Hashtags: ${pack.caption.hashtags.join(' ')}`,
    `Pinned Comment: ${pack.caption.pinnedComment}`,
  ];
  return lines.join('\n');
}
