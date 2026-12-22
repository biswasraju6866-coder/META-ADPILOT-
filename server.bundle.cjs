var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_config = require("dotenv/config");
var import_crypto = __toESM(require("crypto"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_os = __toESM(require("os"), 1);
var import_express2 = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_url = require("url");
var import_genai3 = require("@google/genai");

// src/data/languages.ts
var DEFAULT_GUIDE_LANGUAGE = "en";
var SUPPORTED_LANGUAGES = [
  // Foreign / International Languages (English is ALWAYS first & default)
  {
    id: "en",
    nativeLabel: "English",
    englishName: "English",
    shortCode: "EN",
    group: "foreign",
    speechLocale: "en-US",
    promptInstruction: "clear, simple, beginner-friendly English",
    ttsInstruction: "clear, friendly, natural English",
    adCopyInstruction: "clear, high-converting English"
  },
  {
    id: "es",
    nativeLabel: "Espa\xF1ol",
    englishName: "Spanish",
    shortCode: "ES",
    group: "foreign",
    speechLocale: "es-ES",
    promptInstruction: "clear, warm, beginner-friendly Spanish (Espa\xF1ol)",
    ttsInstruction: "warm, natural Spanish",
    adCopyInstruction: "persuasive, natural Spanish (Espa\xF1ol)"
  },
  {
    id: "fr",
    nativeLabel: "Fran\xE7ais",
    englishName: "French",
    shortCode: "FR",
    group: "foreign",
    speechLocale: "fr-FR",
    promptInstruction: "clear, natural, beginner-friendly French (Fran\xE7ais)",
    ttsInstruction: "warm, natural French",
    adCopyInstruction: "persuasive, natural French (Fran\xE7ais)"
  },
  {
    id: "ja",
    nativeLabel: "\u65E5\u672C\u8A9E",
    englishName: "Japanese",
    shortCode: "JA",
    group: "foreign",
    speechLocale: "ja-JP",
    promptInstruction: "clear, polite, beginner-friendly Japanese (\u65E5\u672C\u8A9E)",
    ttsInstruction: "polite, natural Japanese",
    adCopyInstruction: "persuasive, natural Japanese (\u65E5\u672C\u8A9E)"
  },
  {
    id: "zh",
    nativeLabel: "\u4E2D\u6587",
    englishName: "Chinese",
    shortCode: "ZH",
    group: "foreign",
    speechLocale: "zh-CN",
    promptInstruction: "clear, natural, beginner-friendly Simplified Chinese (\u7B80\u4F53\u4E2D\u6587)",
    ttsInstruction: "clear, natural Mandarin Chinese",
    adCopyInstruction: "persuasive, natural Simplified Chinese (\u7B80\u4F53\u4E2D\u6587)"
  },
  {
    id: "de",
    nativeLabel: "Deutsch",
    englishName: "German",
    shortCode: "DE",
    group: "foreign",
    speechLocale: "de-DE",
    promptInstruction: "clear, natural, beginner-friendly German (Deutsch)",
    ttsInstruction: "clear, natural German",
    adCopyInstruction: "persuasive, natural German (Deutsch)"
  },
  {
    id: "ar",
    nativeLabel: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629",
    englishName: "Arabic",
    shortCode: "AR",
    group: "foreign",
    speechLocale: "ar-SA",
    promptInstruction: "clear, natural, beginner-friendly Modern Standard Arabic (\u0627\u0644\u0639\u0631\u0628\u064A\u0629)",
    ttsInstruction: "clear, natural Arabic",
    adCopyInstruction: "persuasive, natural Arabic (\u0627\u0644\u0639\u0631\u0628\u064A\u0629)"
  },
  // Indian & South Asian Languages (including Nepali)
  {
    id: "ne",
    nativeLabel: "\u0928\u0947\u092A\u093E\u0932\u0940",
    englishName: "Nepali",
    shortCode: "NE",
    group: "indian",
    speechLocale: "ne-NP",
    promptInstruction: "warm, simple, beginner-friendly Nepali (\u0928\u0947\u092A\u093E\u0932\u0940 in Devanagari script, keeping official Meta Ads button names like Leads, Campaign, Ad Set, Publish in English)",
    ttsInstruction: "warm, natural spoken Nepali (\u0928\u0947\u092A\u093E\u0932\u0940)",
    adCopyInstruction: "natural, high-converting Nepali (\u0928\u0947\u092A\u093E\u0932\u0940 in Devanagari script)"
  },
  {
    id: "bn",
    nativeLabel: "\u09AC\u09BE\u0982\u09B2\u09BE",
    englishName: "Bengali",
    shortCode: "BN",
    group: "indian",
    speechLocale: "bn-IN",
    promptInstruction: "warm, simple, beginner-friendly Bengali (\u09AC\u09BE\u0982\u09B2\u09BE in Bengali script, keeping official Meta Ads UI labels like Leads, Campaign, Ad Set, Publish in English)",
    ttsInstruction: "warm, natural spoken Bengali (\u09AC\u09BE\u0982\u09B2\u09BE)",
    adCopyInstruction: "natural, high-converting Bengali (\u09AC\u09BE\u0982\u09B2\u09BE in Bengali script)"
  },
  {
    id: "hi",
    nativeLabel: "\u0939\u093F\u0928\u094D\u0926\u0940",
    englishName: "Hindi",
    shortCode: "HI",
    group: "indian",
    speechLocale: "hi-IN",
    promptInstruction: "warm, simple, beginner-friendly Hindi (\u0939\u093F\u0928\u094D\u0926\u0940 in Devanagari script, keeping official Meta Ads UI labels in English)",
    ttsInstruction: "warm, natural spoken Hindi (\u0939\u093F\u0928\u094D\u0926\u0940)",
    adCopyInstruction: "natural, high-converting Hindi (\u0939\u093F\u0928\u094D\u0926\u0940 in Devanagari script)"
  },
  {
    id: "ta",
    nativeLabel: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD",
    englishName: "Tamil",
    shortCode: "TA",
    group: "indian",
    speechLocale: "ta-IN",
    promptInstruction: "warm, simple, beginner-friendly Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD in Tamil script, keeping official Meta Ads UI labels in English)",
    ttsInstruction: "warm, natural spoken Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD)",
    adCopyInstruction: "natural, high-converting Tamil (\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD in Tamil script)"
  },
  {
    id: "te",
    nativeLabel: "\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41",
    englishName: "Telugu",
    shortCode: "TE",
    group: "indian",
    speechLocale: "te-IN",
    promptInstruction: "warm, simple, beginner-friendly Telugu (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41 in Telugu script, keeping official Meta Ads UI labels in English)",
    ttsInstruction: "warm, natural spoken Telugu (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41)",
    adCopyInstruction: "natural, high-converting Telugu (\u0C24\u0C46\u0C32\u0C41\u0C17\u0C41 in Telugu script)"
  },
  {
    id: "mr",
    nativeLabel: "\u092E\u0930\u093E\u0920\u0940",
    englishName: "Marathi",
    shortCode: "MR",
    group: "indian",
    speechLocale: "mr-IN",
    promptInstruction: "warm, simple, beginner-friendly Marathi (\u092E\u0930\u093E\u0920\u0940 in Devanagari script, keeping official Meta Ads UI labels in English)",
    ttsInstruction: "warm, natural spoken Marathi (\u092E\u0930\u093E\u0920\u0940)",
    adCopyInstruction: "natural, high-converting Marathi (\u092E\u0930\u093E\u0920\u0940 in Devanagari script)"
  }
];
var FOREIGN_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.group === "foreign");
var INDIAN_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.group === "indian");
var LANGUAGE_MAP = new Map(
  SUPPORTED_LANGUAGES.map((l) => [l.id, l])
);
function normalizeGuideLanguage(value) {
  if (typeof value === "string" && LANGUAGE_MAP.has(value)) {
    return value;
  }
  return DEFAULT_GUIDE_LANGUAGE;
}
function getLanguageMeta(lang) {
  return LANGUAGE_MAP.get(lang) ?? SUPPORTED_LANGUAGES[0];
}
function getLanguagePromptInstruction(lang) {
  return getLanguageMeta(normalizeGuideLanguage(lang)).promptInstruction;
}
function getTtsLanguageInstruction(lang) {
  return getLanguageMeta(normalizeGuideLanguage(lang)).ttsInstruction;
}
function getAdCopyLanguageInstruction(adCopyLang, additionalLanguages) {
  const extras = (additionalLanguages ?? []).map((l) => normalizeGuideLanguage(l)).filter((l) => l !== adCopyLang);
  const primaryDesc = adCopyLang === "bilingual" ? "Bilingual mix (primary local language combined with crisp English hooks and CTAs)" : getLanguageMeta(normalizeGuideLanguage(adCopyLang)).adCopyInstruction;
  if (extras.length === 0) {
    return primaryDesc;
  }
  const extraNames = extras.map((id) => {
    const m = getLanguageMeta(id);
    return `${m.englishName} (${m.nativeLabel})`;
  }).join(", ");
  return `${primaryDesc}, AND also provide multilingual ad variations covering: ${extraNames} (label each variation clearly with its language name)`;
}

// src/data/marketingStrategies.ts
var DEFAULT_STRATEGY_SELECTION = {
  mode: "ai_auto",
  contentStrategy: "andromeda_3_concepts",
  budgetStrategy: "abo_test_cbo_scale",
  retargetingLayers: ["warm_engagers_7_14d", "inbox_dropoff_recovery"],
  aspectRatios: ["9:16_reels", "4:5_feed"]
};
var CONTENT_STRATEGIES = [
  {
    id: "andromeda_3_concepts",
    titleBn: "Andromeda \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09C7\u099F\u09BF\u09AD \u09A1\u09BE\u0987\u09AD\u09BE\u09B0\u09CD\u09B8\u09BF\u09AB\u09BF\u0995\u09C7\u09B6\u09A8 (\u09E9 \u0986\u09B2\u09BE\u09A6\u09BE \u0995\u09A8\u09B8\u09C7\u09AA\u09CD\u099F)",
    titleHi: "Andromeda \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u0921\u093E\u0907\u0935\u0930\u094D\u0938\u093F\u092B\u093F\u0915\u0947\u0936\u0928 (3 \u0905\u0932\u0917 \u0915\u0949\u0928\u094D\u0938\u0947\u092A\u094D\u091F)",
    titleEn: "Andromeda Creative Diversification (3 Distinct Concepts)",
    whyItWorksBn: "\u09AE\u09C7\u099F\u09BE\u09B0 \u09A8\u09A4\u09C1\u09A8 Andromeda \u0985\u09CD\u09AF\u09BE\u09B2\u0997\u09B0\u09BF\u09A6\u09AE \u098F\u0996\u09A8 \u0985\u09A1\u09BF\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8\u09C7\u09B0 \u099A\u09C7\u09AF\u09BC\u09C7 \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09C7\u099F\u09BF\u09AD\u0995\u09C7 \u09AC\u09C7\u09B6\u09BF \u0997\u09C1\u09B0\u09C1\u09A4\u09CD\u09AC \u09A6\u09C7\u09AF\u09BC\u0964 \u098F\u0995\u0987 \u0985\u09CD\u09AF\u09BE\u09A1\u09C7 \u09B6\u09C1\u09A7\u09C1 \u09B0\u0999 \u09AC\u09BE \u09B9\u09C7\u09A1\u09B2\u09BE\u0987\u09A8 \u09AC\u09A6\u09B2\u09BE\u09B2\u09C7 \u09AE\u09C7\u099F\u09BE \u0993\u099F\u09BE\u0995\u09C7 \u09A1\u09C1\u09AA\u09CD\u09B2\u09BF\u0995\u09C7\u099F \u09A7\u09B0\u09C7\u2014\u0995\u09BF\u09A8\u09CD\u09A4\u09C1 \u09E9\u099F\u09BF \u09B8\u09AE\u09CD\u09AA\u09C2\u09B0\u09CD\u09A3 \u09AD\u09BF\u09A8\u09CD\u09A8 \u0985\u09CD\u09AF\u09BE\u0999\u09CD\u0997\u09C7\u09B2 (\u09A1\u09C7\u09AE\u09CB + \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0 \u09B0\u09BF\u09AD\u09BF\u0989 + \u09A1\u09BE\u0987\u09B0\u09C7\u0995\u09CD\u099F \u0985\u09AB\u09BE\u09B0) \u09A6\u09BF\u09B2\u09C7 \u0985\u09CD\u09AF\u09BE\u09B2\u0997\u09B0\u09BF\u09A6\u09AE \u09A8\u09BF\u099C\u09C7\u0987 \u09B8\u09C7\u09B0\u09BE \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u0996\u09C1\u0981\u099C\u09C7 \u09AC\u09C7\u09B0 \u0995\u09B0\u09C7\u0964",
    whyItWorksHi: "Meta \u0915\u0947 \u0928\u090F Andromeda \u090F\u0932\u094D\u0917\u094B\u0930\u093F\u0926\u092E \u092E\u0947\u0902 \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u0939\u0940 \u0905\u0938\u0932\u0940 \u091F\u093E\u0930\u0917\u0947\u091F\u093F\u0902\u0917 \u0939\u0948\u0964 \u090F\u0915 \u0939\u0940 \u0910\u0921 \u092E\u0947\u0902 \u0939\u0932\u094D\u0915\u0947 \u092C\u0926\u0932\u093E\u0935 \u0915\u0930\u0928\u0947 \u0915\u0947 \u092C\u091C\u093E\u092F 3 \u092C\u093F\u0932\u094D\u0915\u0941\u0932 \u0905\u0932\u0917 \u0915\u0949\u0928\u094D\u0938\u0947\u092A\u094D\u091F (\u0921\u0947\u092E\u094B + \u0930\u093F\u0935\u094D\u092F\u0942 + \u0911\u092B\u0930) \u0926\u0947\u0928\u0947 \u0938\u0947 \u090F\u0932\u094D\u0917\u094B\u0930\u093F\u0926\u092E \u0938\u0939\u0940 \u0916\u0930\u0940\u0926\u093E\u0930 \u0922\u0942\u0901\u0922\u0924\u093E \u0939\u0948\u0964",
    whyItWorksEn: "Meta\u2019s Andromeda retrieval engine treats creative as primary targeting. Running 3 genuinely distinct angles (Demo + Social Proof + Direct Offer) prevents ad-similarity grouping and unlocks cheaper qualified reach.",
    maxRunDays: "Test 5\u20137 days \xB7 Refresh winning concept every 14\u201321 days",
    bestForBn: "\u09A8\u09A4\u09C1\u09A8 \u0993 \u09B8\u09CD\u0995\u09C7\u09B2\u09BF\u0982\u2014\u09B8\u09AC \u09AC\u09CD\u09AF\u09AC\u09B8\u09BE\u09B0 \u099C\u09A8\u09CD\u09AF \u09B8\u09C7\u09B0\u09BE",
    bestForHi: "\u0928\u090F \u0914\u0930 \u0938\u094D\u0915\u0947\u0932\u093F\u0902\u0917\u2014\u0926\u094B\u0928\u094B\u0902 \u092C\u093F\u091C\u093C\u0928\u0947\u0938 \u0915\u0947 \u0932\u093F\u090F \u092C\u0947\u0938\u094D\u091F",
    bestForEn: "Best default for both testing & scaling"
  },
  {
    id: "price_anchor_qualifier",
    titleBn: "\u09AA\u09CD\u09B0\u09BE\u0987\u09B8-\u0985\u09CD\u09AF\u09BE\u0999\u09CD\u0995\u09B0 \u0993 \u09AD\u09CD\u09AF\u09BE\u09B2\u09C1 \u09AA\u09CD\u09B0\u09C1\u09AB (\u0995\u09CB\u09AF\u09BC\u09BE\u09B2\u09BF\u09AB\u09BE\u0987\u09A1 \u09AC\u09BE\u09AF\u09BC\u09BE\u09B0 \u09AB\u09BF\u09B2\u09CD\u099F\u09BE\u09B0)",
    titleHi: "\u092A\u094D\u0930\u093E\u0907\u0938-\u090F\u0902\u0915\u0930 \u0914\u0930 \u0935\u0948\u0932\u094D\u092F\u0942 \u092A\u094D\u0930\u0942\u092B (\u0915\u094D\u0935\u093E\u0932\u093F\u092B\u093E\u0907\u0921 \u092C\u093E\u092F\u0930 \u092B\u093F\u0932\u094D\u091F\u0930)",
    titleEn: "Price-Anchor & Value Proof (Buyer Pre-Qualification)",
    whyItWorksBn: "\u09AF\u09A6\u09BF \u09AE\u09C7\u09B8\u09C7\u099C \u0985\u09A8\u09C7\u0995 \u0986\u09B8\u09C7 \u0995\u09BF\u09A8\u09CD\u09A4\u09C1 \u09A6\u09BE\u09AE \u09B6\u09C1\u09A8\u09C7 \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0 \u099A\u09B2\u09C7 \u09AF\u09BE\u09AF\u09BC, \u09A4\u09BE\u09B9\u09B2\u09C7 \u0985\u09CD\u09AF\u09BE\u09A1\u09C7\u09B0 \u09AA\u09CD\u09B0\u09A5\u09AE \u09E8 \u09B2\u09BE\u0987\u09A8\u09C7 \u0993 \u09AC\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0\u09C7 \u0986\u09B8\u09B2 \u09A6\u09BE\u09AE \u09AC\u09BE \u09AA\u09CD\u09B0\u09BE\u0987\u09B8-\u09B0\u09C7\u099E\u09CD\u099C + \u0995\u09CB\u09AF\u09BC\u09BE\u09B2\u09BF\u099F\u09BF \u09AA\u09CD\u09B0\u09C1\u09AB \u09B0\u09BE\u0996\u09C1\u09A8\u0964 \u098F\u09A4\u09C7 \u0985\u09CD\u09AF\u09BE\u09B2\u0997\u09B0\u09BF\u09A6\u09AE \u09B6\u09C1\u09A7\u09C1 \u09AC\u09BE\u099C\u09C7\u099F-\u09AE\u09CD\u09AF\u09BE\u099A \u0995\u09CD\u09B0\u09C7\u09A4\u09BE\u09A6\u09C7\u09B0 \u0995\u09BE\u099B\u09C7\u0987 \u0985\u09CD\u09AF\u09BE\u09A1 \u09A6\u09C7\u0996\u09BE\u09AC\u09C7\u0964",
    whyItWorksHi: "\u0905\u0917\u0930 \u092E\u0948\u0938\u0947\u091C \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u0906\u0924\u0947 \u0939\u0948\u0902 \u0932\u0947\u0915\u093F\u0928 \u0915\u0940\u092E\u0924 \u0938\u0941\u0928\u0915\u0930 \u0932\u094B\u0917 \u091A\u0932\u0947 \u091C\u093E\u0924\u0947 \u0939\u0948\u0902, \u0924\u094B \u0910\u0921 \u0915\u0940 \u0936\u0941\u0930\u0941\u0906\u0924 \u092E\u0947\u0902 \u0939\u0940 \u092A\u094D\u0930\u093E\u0907\u0938 \u0930\u0947\u0902\u091C \u0914\u0930 \u0915\u094D\u0935\u093E\u0932\u093F\u091F\u0940 \u092A\u094D\u0930\u0942\u092B \u0926\u093F\u0916\u093E\u090F\u0902 \u0924\u093E\u0915\u093F \u0938\u093F\u0930\u094D\u092B \u0938\u0940\u0930\u093F\u092F\u0938 \u0916\u0930\u0940\u0926\u093E\u0930 \u0939\u0940 \u0915\u094D\u0932\u093F\u0915 \u0915\u0930\u0947\u0902\u0964",
    whyItWorksEn: "Prevents curiosity-only DMs by placing price/starting range + craftsmanship proof upfront, training Meta\u2019s delivery engine toward purchase-ready buyers.",
    maxRunDays: "Test 5\u20137 days \xB7 Max 14 days per static offer card",
    bestForBn: "\u09AA\u09CD\u09B0\u09BF\u09AE\u09BF\u09AF\u09BC\u09BE\u09AE \u09AA\u09CD\u09B0\u09CB\u09A1\u09BE\u0995\u09CD\u099F \u09AC\u09BE \u09B9\u09BE\u0987-\u099F\u09BF\u0995\u09BF\u099F \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8",
    bestForHi: "\u092A\u094D\u0930\u0940\u092E\u093F\u092F\u092E \u092A\u094D\u0930\u094B\u0921\u0915\u094D\u091F \u092F\u093E \u0939\u093E\u0908-\u091F\u093F\u0915\u091F \u0938\u0930\u094D\u0935\u093F\u0938",
    bestForEn: "Premium products & high-ticket services"
  },
  {
    id: "ugc_problem_solution",
    titleBn: "UGC \u09B6\u09B0\u09CD\u099F \u09B0\u09BF\u09B2\u09B8 (\u09E9-\u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1 \u09B9\u09C1\u0995 + \u09AA\u09CD\u09B0\u09AC\u09B2\u09C7\u09AE-\u09B8\u09B2\u09BF\u0989\u09B6\u09A8)",
    titleHi: "UGC \u0936\u0949\u0930\u094D\u091F \u0930\u0940\u0932\u094D\u0938 (3-\u0938\u0947\u0915\u0902\u0921 \u0939\u0941\u0915 + \u092A\u094D\u0930\u0949\u092C\u094D\u0932\u092E-\u0938\u0949\u0932\u094D\u092F\u0942\u0936\u0928)",
    titleEn: "UGC Short Reels (3-Sec Hook + Problem-Solution)",
    whyItWorksBn: "\u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09AB\u09BF\u09A1 \u0993 \u09B0\u09BF\u09B2\u09B8\u09C7 \u09AA\u09BE\u09B2\u09BF\u09B6\u09A1 \u09AC\u09CD\u09AF\u09BE\u09A8\u09BE\u09B0\u09C7\u09B0 \u099A\u09C7\u09AF\u09BC\u09C7 \u09B8\u09BE\u09A7\u09BE\u09B0\u09A3 \u09AE\u09BE\u09A8\u09C1\u09B7\u09C7\u09B0 \u09AE\u09A4\u09CB \u09B6\u09CD\u09AF\u09C1\u099F \u0995\u09B0\u09BE \u09E7\u09EB\u2013\u09E9\u09E6 \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1\u09C7\u09B0 \u09AD\u09BF\u09A1\u09BF\u0993\u09A4\u09C7 CTR \u09AC\u09C7\u09B6\u09BF \u09B9\u09AF\u09BC \u098F\u09AC\u0982 CPM \u0995\u09AE \u09A5\u09BE\u0995\u09C7\u0964 \u09AA\u09CD\u09B0\u09A5\u09AE \u09E9 \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1\u09C7 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE\u09B0 \u09B8\u09AE\u09B8\u09CD\u09AF\u09BE \u09AC\u09B2\u09B2\u09C7 \u0985\u09CD\u09AF\u09BE\u09B2\u0997\u09B0\u09BF\u09A6\u09AE \u09A6\u09CD\u09B0\u09C1\u09A4 \u09B8\u09A0\u09BF\u0995 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u09B8\u09BF\u0997\u09A8\u09CD\u09AF\u09BE\u09B2 \u09AA\u09BE\u09AF\u09BC\u0964",
    whyItWorksHi: "\u0930\u0940\u0932\u094D\u0938 \u0914\u0930 \u092B\u0940\u0921 \u092E\u0947\u0902 \u0938\u093E\u0927\u093E\u0930\u0923 \u092B\u094B\u0928 \u0938\u0947 \u092C\u0928\u0947 15\u201330 \u0938\u0947\u0915\u0902\u0921 \u0915\u0947 \u092A\u094D\u0930\u0949\u092C\u094D\u0932\u092E-\u0938\u0949\u0932\u094D\u092F\u0942\u0936\u0928 \u0935\u0940\u0921\u093F\u092F\u094B \u092A\u0930 \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u0915\u094D\u0932\u093F\u0915 \u0914\u0930 \u0915\u092E CPM \u092E\u093F\u0932\u0924\u093E \u0939\u0948\u0964 \u092A\u0939\u0932\u0947 3 \u0938\u0947\u0915\u0902\u0921 \u0915\u093E \u0939\u0941\u0915 \u090F\u0932\u094D\u0917\u094B\u0930\u093F\u0926\u092E \u0915\u094B \u0938\u0939\u0940 \u0938\u093F\u0917\u094D\u0928\u0932 \u0926\u0947\u0924\u093E \u0939\u0948\u0964",
    whyItWorksEn: "Native vertical 15\u201330s creator-style videos win Reels/Stories micro-auctions with lower CPM and stronger hook retention than glossy banners.",
    maxRunDays: "Test 4\u20136 days \xB7 Max 10\u201314 days before hook fatigue",
    bestForBn: "\u0987-\u0995\u09AE\u09BE\u09B0\u09CD\u09B8, \u09AC\u09BF\u0989\u099F\u09BF, \u09AB\u09CD\u09AF\u09BE\u09B6\u09A8, \u09B2\u09CB\u0995\u09BE\u09B2 \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8",
    bestForHi: "\u0908-\u0915\u0949\u092E\u0930\u094D\u0938, \u092B\u0948\u0936\u0928, \u092C\u094D\u092F\u0942\u091F\u0940 \u0914\u0930 \u0932\u094B\u0915\u0932 \u0938\u0930\u094D\u0935\u093F\u0938",
    bestForEn: "D2C, fashion, beauty & local services"
  },
  {
    id: "founder_trust_offer",
    titleBn: "\u09AB\u09BE\u0989\u09A8\u09CD\u09A1\u09BE\u09B0 \u099F\u09CD\u09B0\u09BE\u09B8\u09CD\u099F + \u09B8\u09CB\u09B6\u09CD\u09AF\u09BE\u09B2 \u09AA\u09CD\u09B0\u09C1\u09AB (\u09B9\u09BE\u0987-\u099F\u09CD\u09B0\u09BE\u09B8\u09CD\u099F \u09B2\u09BF\u09A1\u09B8)",
    titleHi: "\u092B\u093E\u0909\u0902\u0921\u0930 \u091F\u094D\u0930\u0938\u094D\u091F + \u0938\u094B\u0936\u0932 \u092A\u094D\u0930\u0942\u092B (\u0939\u093E\u0908-\u091F\u094D\u0930\u0938\u094D\u091F \u0932\u0940\u0921\u094D\u0938)",
    titleEn: "Founder Trust + Social Proof (High-Trust Leads)",
    whyItWorksBn: "\u0995\u09CB\u099A\u09BF\u0982, \u09B0\u09BF\u0995\u09CD\u09B0\u09C1\u099F\u09AE\u09C7\u09A8\u09CD\u099F, \u09B9\u09C7\u09B2\u09A5 \u09AC\u09BE \u0995\u09A8\u09B8\u09BE\u09B2\u09CD\u099F\u09BF\u0982-\u098F \u09AE\u09BE\u09A8\u09C1\u09B7 \u0985\u099A\u09C7\u09A8\u09BE \u09AC\u09CD\u09B0\u09CD\u09AF\u09BE\u09A8\u09CD\u09A1\u09C7 \u09AC\u09BF\u09B6\u09CD\u09AC\u09BE\u09B8 \u0995\u09B0\u09C7 \u09A8\u09BE\u0964 \u09AB\u09BE\u0989\u09A8\u09CD\u09A1\u09BE\u09B0 \u09AC\u09BE \u0986\u09B8\u09B2 \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0\u09C7\u09B0 \u09B0\u09C7\u099C\u09BE\u09B2\u09CD\u099F \u0993 \u09B0\u09BF\u09AD\u09BF\u0989 \u09A6\u09C7\u0996\u09BE\u09B2\u09C7 \u09B2\u09BF\u09A1 \u0995\u09CB\u09AF\u09BC\u09BE\u09B2\u09BF\u099F\u09BF \u0993 \u0995\u09A8\u09AD\u09BE\u09B0\u09CD\u09B8\u09A8 \u0985\u09A8\u09C7\u0995 \u09AC\u09C7\u09A1\u09BC\u09C7 \u09AF\u09BE\u09AF\u09BC\u0964",
    whyItWorksHi: "\u0915\u094B\u091A\u093F\u0902\u0917, \u0930\u093F\u0915\u094D\u0930\u0942\u091F\u092E\u0947\u0902\u091F \u092F\u093E \u0938\u0930\u094D\u0935\u093F\u0938 \u092C\u093F\u091C\u093C\u0928\u0947\u0938 \u092E\u0947\u0902 \u0905\u0938\u0932\u0940 \u0930\u093F\u091C\u093C\u0932\u094D\u091F \u0914\u0930 \u092B\u093E\u0909\u0902\u0921\u0930 \u0935\u0940\u0921\u093F\u092F\u094B \u0926\u093F\u0916\u093E\u0928\u0947 \u0938\u0947 \u092D\u0930\u094B\u0938\u093E \u092C\u0922\u093C\u0924\u093E \u0939\u0948 \u0914\u0930 \u0915\u094D\u0935\u093E\u0932\u093F\u092B\u093E\u0907\u0921 \u0932\u0940\u0921\u094D\u0938 \u0915\u0940 \u0915\u0949\u0938\u094D\u091F \u0918\u091F\u0924\u0940 \u0939\u0948\u0964",
    whyItWorksEn: "Builds instant credibility for services, education, and recruitment where trust friction causes chat drop-offs.",
    maxRunDays: "Run 7\u201310 days \xB7 Max 21\u201328 days evergreen trust asset",
    bestForBn: "\u0995\u09CB\u099A\u09BF\u0982, \u099C\u09AC \u09AA\u09CB\u09B0\u09CD\u099F\u09BE\u09B2, \u0995\u09CD\u09B2\u09BF\u09A8\u09BF\u0995, B2B \u09B8\u09BE\u09B0\u09CD\u09AD\u09BF\u09B8",
    bestForHi: "\u0915\u094B\u091A\u093F\u0902\u0917, \u091C\u0949\u092C \u092A\u094B\u0930\u094D\u091F\u0932, \u0915\u094D\u0932\u093F\u0928\u093F\u0915, B2B \u0938\u0930\u094D\u0935\u093F\u0938",
    bestForEn: "Coaching, recruitment, clinics & B2B"
  }
];
var BUDGET_STRATEGIES = [
  {
    id: "abo_test_cbo_scale",
    titleBn: "ABO \u099F\u09C7\u09B8\u09CD\u099F\u09BF\u0982 \u2192 CBO \u0989\u0987\u09A8\u09BE\u09B0 \u09B8\u09CD\u0995\u09C7\u09B2\u09BF\u0982 (\u09B9\u09BE\u0987\u09AC\u09CD\u09B0\u09BF\u09A1 \u09AA\u09CD\u09B0\u09CB \u09B8\u09BF\u09B8\u09CD\u099F\u09C7\u09AE)",
    titleHi: "ABO \u091F\u0947\u0938\u094D\u091F\u093F\u0902\u0917 \u2192 CBO \u0935\u093F\u0928\u0930 \u0938\u094D\u0915\u0947\u0932\u093F\u0902\u0917 (\u0939\u093E\u0907\u092C\u094D\u0930\u093F\u0921 \u092A\u094D\u0930\u094B \u0938\u093F\u0938\u094D\u091F\u092E)",
    titleEn: "ABO Testing \u2192 CBO Winner Scaling (Hybrid Pro System)",
    whyItWorksBn: "\u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09C7\u099F\u09BF\u09AD \u09B8\u09B0\u09BE\u09B8\u09B0\u09BF CBO-\u09A4\u09C7 \u09A6\u09BF\u09B2\u09C7 \u09AE\u09C7\u099F\u09BE \u09B8\u09AC \u099F\u09BE\u0995\u09BE \u09E7\u099F\u09BF \u0985\u09CD\u09AF\u09BE\u09A1\u09C7 \u09A2\u09C7\u09B2\u09C7 \u09A6\u09C7\u09AF\u09BC\u0964 \u09A4\u09BE\u0987 \u09AA\u09CD\u09B0\u09A5\u09AE\u09C7 ABO-\u09A4\u09C7 \u09AA\u09CD\u09B0\u09A4\u09BF\u099F\u09BF \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09C7\u099F\u09C7 \u09B8\u09AE\u09BE\u09A8 \u09AC\u09BE\u099C\u09C7\u099F \u09A6\u09BF\u09AF\u09BC\u09C7 \u09EB\u2013\u09ED \u09A6\u09BF\u09A8 \u099F\u09C7\u09B8\u09CD\u099F \u0995\u09B0\u09C1\u09A8, \u09A4\u09BE\u09B0\u09AA\u09B0 \u09B6\u09C1\u09A7\u09C1 \u0989\u0987\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1 (Post ID \u09B8\u09B9) \u098F\u0995\u099F\u09BF CBO \u09B8\u09CD\u0995\u09C7\u09B2\u09BF\u0982 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8\u09C7 \u09A8\u09BF\u09AF\u09BC\u09C7 \u09AF\u09BE\u09A8\u0964",
    whyItWorksHi: "\u0928\u090F \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u0938\u0940\u0927\u0947 CBO \u092E\u0947\u0902 \u0921\u093E\u0932\u0928\u0947 \u092A\u0930 Meta \u0938\u093E\u0930\u093E \u092C\u091C\u091F \u090F\u0915 \u0939\u0940 \u0910\u0921 \u092A\u0930 \u0916\u0930\u094D\u091A \u0915\u0930 \u0926\u0947\u0924\u093E \u0939\u0948\u0964 \u092A\u0939\u0932\u0947 ABO \u092E\u0947\u0902 5\u20137 \u0926\u093F\u0928 \u092C\u0930\u093E\u092C\u0930 \u092C\u091C\u091F \u0938\u0947 \u091F\u0947\u0938\u094D\u091F \u0915\u0930\u0947\u0902, \u092B\u093F\u0930 \u0938\u093F\u0930\u094D\u092B \u0935\u093F\u0928\u0930 \u0910\u0921 \u0915\u094B CBO \u092E\u0947\u0902 \u0938\u094D\u0915\u0947\u0932 \u0915\u0930\u0947\u0902\u0964",
    whyItWorksEn: "ABO guarantees fair testing spend per concept for 5\u20137 days; once a winner proves profitable CAC, graduate its Post ID into a consolidated Advantage+ CBO campaign.",
    maxRunDays: "ABO Test: 5\u20137 days max \xB7 CBO Winner: 14\u201330 days (scale +15\u201320% every 3 days)",
    bestForBn: "\u09AE\u09BE\u09B0\u09CD\u0995\u09C7\u099F\u09C7 \u09B8\u09AC\u099A\u09C7\u09AF\u09BC\u09C7 \u09AC\u09C7\u09B6\u09BF \u09B8\u09AB\u09B2 \u09AA\u09CD\u09B0\u09AB\u09C7\u09B6\u09A8\u09BE\u09B2 \u09B8\u09BF\u09B8\u09CD\u099F\u09C7\u09AE",
    bestForHi: "\u092E\u093E\u0930\u094D\u0915\u0947\u091F \u092E\u0947\u0902 \u0938\u092C\u0938\u0947 \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u0915\u093E\u092E \u0915\u0930\u0928\u0947 \u0935\u093E\u0932\u093E \u092A\u094D\u0930\u094B \u0938\u093F\u0938\u094D\u091F\u092E",
    bestForEn: "Industry-standard testing & scaling system"
  },
  {
    id: "advantage_cbo_consolidated",
    titleBn: "Advantage+ CBO \u0995\u09A8\u09B8\u09CB\u09B2\u09BF\u09A1\u09C7\u099F\u09C7\u09A1 (\u09E7 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8 + \u09AC\u09CD\u09B0\u09A1 \u0985\u09A1\u09BF\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8)",
    titleHi: "Advantage+ CBO \u0915\u0902\u0938\u094B\u0932\u093F\u0921\u0947\u091F\u0947\u0921 (1 \u0915\u0948\u0902\u092A\u0947\u0928 + \u092C\u094D\u0930\u0949\u0921 \u0911\u0921\u093F\u092F\u0902\u0938)",
    titleEn: "Advantage+ Consolidated CBO (Single Campaign + Broad)",
    whyItWorksBn: "\u0985\u09CD\u09AF\u09BE\u0995\u09BE\u0989\u09A8\u09CD\u099F\u09C7 \u0985\u09A8\u09C7\u0995\u0997\u09C1\u09B2\u09CB \u099B\u09CB\u099F \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09C7\u099F \u09AC\u09BE\u09A8\u09BE\u09B2\u09C7 \u09B2\u09BE\u09B0\u09CD\u09A8\u09BF\u0982 \u09AB\u09C7\u099C \u09B6\u09C7\u09B7 \u09B9\u09AF\u09BC \u09A8\u09BE\u0964 \u09E7\u099F\u09BF CBO \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8\u09C7 \u09E9\u2013\u09EB\u099F\u09BF \u09AD\u09BF\u09A8\u09CD\u09A8 \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09C7\u099F\u09BF\u09AD \u098F\u0995\u09B8\u09BE\u09A5\u09C7 \u09B0\u09BE\u0996\u09B2\u09C7 \u09AE\u09C7\u099F\u09BE\u09B0 AI \u09B0\u09BF\u09AF\u09BC\u09C7\u09B2-\u099F\u09BE\u0987\u09AE\u09C7 \u09B8\u09C7\u09B0\u09BE \u09AA\u09BE\u09B0\u09AB\u09B0\u09CD\u09AE\u09BF\u0982 \u0985\u09CD\u09AF\u09BE\u09A1\u09C7 \u09AC\u09BE\u099C\u09C7\u099F \u09AA\u09BE\u09A0\u09BE\u09AF\u09BC\u0964",
    whyItWorksHi: "\u092C\u0939\u0941\u0924 \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u091B\u094B\u091F\u0947 \u0910\u0921 \u0938\u0947\u091F \u092C\u0928\u093E\u0928\u0947 \u0938\u0947 \u0932\u0930\u094D\u0928\u093F\u0902\u0917 \u092B\u0947\u091C\u093C \u0905\u091F\u0915 \u091C\u093E\u0924\u093E \u0939\u0948\u0964 1 CBO \u0915\u0948\u0902\u092A\u0947\u0928 \u092E\u0947\u0902 3\u20135 \u0905\u0932\u0917 \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u0930\u0916\u0928\u0947 \u0938\u0947 Meta AI \u0905\u092A\u0928\u0947-\u0906\u092A \u092C\u0947\u0938\u094D\u091F \u0910\u0921 \u092A\u0930 \u092C\u091C\u091F \u0932\u0917\u093E\u0924\u093E \u0939\u0948\u0964",
    whyItWorksEn: "Consolidates conversion signals to exit Learning Phase faster under Meta\u2019s GEM/Andromeda ranking models.",
    maxRunDays: "Do not touch first 72 hrs \xB7 Refresh bottom 20% ads every 14 days",
    bestForBn: "\u09B8\u09B9\u099C \u09B8\u09C7\u099F\u0986\u09AA \u0993 \u09AE\u09BE\u099D\u09BE\u09B0\u09BF/\u09AC\u09A1\u09BC \u09AC\u09BE\u099C\u09C7\u099F",
    bestForHi: "\u0906\u0938\u093E\u0928 \u0938\u0947\u091F\u0905\u092A \u0914\u0930 \u092E\u0940\u0921\u093F\u092F\u092E/\u092C\u0921\u093C\u093E \u092C\u091C\u091F",
    bestForEn: "Clean low-maintenance Advantage+ scaling"
  },
  {
    id: "local_daily_pacing",
    titleBn: "\u09B2\u09CB-\u09AC\u09BE\u099C\u09C7\u099F \u09B2\u09CB\u0995\u09BE\u09B2 \u09AA\u09C7\u09B8\u09BF\u0982 (\u0995\u09AE \u0996\u09B0\u099A\u09C7 \u09A8\u09BF\u09B0\u09BE\u09AA\u09A6 \u09B6\u09C1\u09B0\u09C1)",
    titleHi: "\u0932\u094B-\u092C\u091C\u091F \u0932\u094B\u0915\u0932 \u092A\u0947\u0938\u093F\u0902\u0917 (\u0915\u092E \u0916\u0930\u094D\u091A \u092E\u0947\u0902 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0936\u0941\u0930\u0941\u0906\u0924)",
    titleEn: "Low-Budget Local Daily Pacing (Beginner Safe)",
    whyItWorksBn: "\u09A6\u09C8\u09A8\u09BF\u0995 \u20B9\u09E9\u09E6\u09E6\u2013\u20B9\u09ED\u09E6\u09E6 \u09AC\u09BE \u099B\u09CB\u099F \u09AC\u09BE\u099C\u09C7\u099F\u09C7 \u09AC\u09C7\u09B6\u09BF \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09C7\u099F \u09AC\u09BE\u09A8\u09BE\u09B2\u09C7 \u099F\u09BE\u0995\u09BE \u09AD\u09BE\u0997 \u09B9\u09AF\u09BC\u09C7 \u09A8\u09B7\u09CD\u099F \u09B9\u09AF\u09BC\u0964 \u09E7\u099F\u09BF \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09C7\u099F + \u09E8\u099F\u09BF \u09AD\u09BF\u09A8\u09CD\u09A8 \u0985\u09CD\u09AF\u09BE\u09A1 (\u09E7\u099F\u09BF \u09EA:\u09EB \u0987\u09AE\u09C7\u099C \u0993 \u09E7\u099F\u09BF \u09EF:\u09E7\u09EC \u09B0\u09BF\u09B2) \u09A6\u09BF\u09AF\u09BC\u09C7 \u09ED \u09A6\u09BF\u09A8 \u099A\u09BE\u09B2\u09BE\u09A8, \u09AB\u09CD\u09B0\u09BF\u0995\u09CB\u09AF\u09BC\u09C7\u09A8\u09CD\u09B8\u09BF \u09E8.\u09EB \u09AA\u09C7\u09B0\u09CB\u09B2\u09C7 \u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09B0\u09BF\u09AF\u09BC\u09C7\u099F\u09BF\u09AD \u09A6\u09BF\u09A8\u0964",
    whyItWorksHi: "\u20B9300\u2013\u20B9700 \u091C\u0948\u0938\u0947 \u091B\u094B\u091F\u0947 \u092C\u091C\u091F \u092E\u0947\u0902 1 \u0939\u0940 \u0910\u0921 \u0938\u0947\u091F \u0914\u0930 2 \u0905\u0932\u0917 \u0910\u0921 (1 \u0907\u092E\u0947\u091C 4:5 + 1 \u0930\u0940\u0932 9:16) \u091A\u0932\u093E\u0928\u093E \u0938\u092C\u0938\u0947 \u0938\u0941\u0930\u0915\u094D\u0937\u093F\u0924 \u0939\u0948\u0964 \u092B\u094D\u0930\u0940\u0915\u094D\u0935\u0947\u0902\u0938\u0940 2.5 \u092A\u093E\u0930 \u0939\u094B\u0924\u0947 \u0939\u0940 \u0928\u092F\u093E \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u0932\u0917\u093E\u090F\u0902\u0964",
    whyItWorksEn: "Concentrates tight daily budgets into 1 Ad Set + 2 complementary formats so Meta accumulates enough signal without budget fragmentation.",
    maxRunDays: "Run 7 days steady \xB7 Max 12\u201315 days per local creative (watch Frequency > 2.5)",
    bestForBn: "\u09A6\u09C8\u09A8\u09BF\u0995 \u20B9\u09E9\u09E6\u09E6\u2013\u20B9\u09EE\u09E6\u09E6 \u09AC\u09BE\u099C\u09C7\u099F \u09AC\u09BE \u09A8\u09A4\u09C1\u09A8 \u09B6\u09C1\u09B0\u09C1",
    bestForHi: "\u20B9300\u2013\u20B9800 \u0930\u094B\u091C\u093C\u093E\u0928\u093E \u092C\u091C\u091F \u092F\u093E \u092A\u0939\u0932\u0940 \u092C\u093E\u0930 \u0910\u0921",
    bestForEn: "Tight local budgets & first-time advertisers"
  }
];
var ASPECT_RATIO_OPTIONS = [
  {
    id: "9:16_reels",
    ratio: "9:16",
    pixels: "1080 \xD7 1920 px",
    placementBn: "Reels & Stories (\u09AB\u09C1\u09B2-\u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09AE\u09CB\u09AC\u09BE\u0987\u09B2)",
    placementHi: "Reels \u0914\u0930 Stories (\u092B\u0941\u0932-\u0938\u094D\u0915\u094D\u0930\u0940\u0928 \u092E\u094B\u092C\u093E\u0907\u0932)",
    placementEn: "Reels & Stories (Full-Screen Mobile)",
    adTypeBn: "\u09E7\u09EB\u2013\u09E9\u09E6 \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1\u09C7\u09B0 \u09B6\u09B0\u09CD\u099F \u09B9\u09C1\u0995 \u09AD\u09BF\u09A1\u09BF\u0993 / \u09AE\u09CB\u09B6\u09A8 \u0985\u09AB\u09BE\u09B0 (\u0989\u09AA\u09B0\u09C7-\u09A8\u09BF\u099A\u09C7 \u09E7\u09EB% \u09B8\u09C7\u09AB \u099C\u09CB\u09A8)",
    adTypeHi: "15\u201330 \u0938\u0947\u0915\u0902\u0921 \u0915\u093E \u0936\u0949\u0930\u094D\u091F \u0939\u0941\u0915 \u0935\u0940\u0921\u093F\u092F\u094B / \u092E\u094B\u0936\u0928 \u0911\u092B\u0930 (\u090A\u092A\u0930-\u0928\u0940\u091A\u0947 15% \u0938\u0947\u092B \u091C\u093C\u094B\u0928)",
    adTypeEn: "15\u201330s vertical hook video / UGC reel (keep top/bottom 15% safe zone)",
    maxRunDays: "Max 10\u201314 days before hook fatigue"
  },
  {
    id: "4:5_feed",
    ratio: "4:5",
    pixels: "1080 \xD7 1350 px",
    placementBn: "Facebook & Instagram Feed (\u09B8\u09AC\u099A\u09C7\u09AF\u09BC\u09C7 \u09AC\u09C7\u09B6\u09BF \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8 \u09A6\u0996\u09B2)",
    placementHi: "Facebook \u0914\u0930 Instagram Feed (\u0938\u092C\u0938\u0947 \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u0938\u094D\u0915\u094D\u0930\u0940\u0928 \u0915\u0935\u0930)",
    placementEn: "Facebook & Instagram Feed (Maximum Feed Space)",
    adTypeBn: "\u09AA\u09CD\u09B0\u09BE\u0987\u09B8 + \u09AC\u09C7\u09A8\u09BF\u09AB\u09BF\u099F \u09B8\u09CD\u099F\u09CD\u09AF\u09BE\u099F\u09BF\u0995 \u09AA\u09CB\u09B8\u09CD\u099F\u09BE\u09B0 \u09AC\u09BE \u09A1\u09C7\u09AE\u09CB \u09AD\u09BF\u09A1\u09BF\u0993 (\u09E7:\u09E7-\u098F\u09B0 \u099A\u09C7\u09AF\u09BC\u09C7 \u09E8\u09E6% \u09AC\u09C7\u09B6\u09BF \u099C\u09BE\u09AF\u09BC\u0997\u09BE \u09A8\u09C7\u09AF\u09BC)",
    adTypeHi: "\u092A\u094D\u0930\u093E\u0907\u0938 + \u092C\u0947\u0928\u093F\u092B\u093F\u091F \u0938\u094D\u091F\u0948\u091F\u093F\u0915 \u092A\u094B\u0938\u094D\u091F\u0930 \u092F\u093E \u0921\u0947\u092E\u094B \u0935\u0940\u0921\u093F\u092F\u094B (1:1 \u0938\u0947 20% \u091C\u093C\u094D\u092F\u093E\u0926\u093E \u091C\u0917\u0939)",
    adTypeEn: "High-contrast benefit poster or product demo video (20% taller than 1:1)",
    maxRunDays: "Max 14\u201321 days"
  },
  {
    id: "1:1_carousel",
    ratio: "1:1",
    pixels: "1080 \xD7 1080 px",
    placementBn: "Carousel & Marketplace (\u098F\u0995\u09BE\u09A7\u09BF\u0995 \u09AB\u09BF\u099A\u09BE\u09B0 / \u0995\u09CD\u09AF\u09BE\u099F\u09BE\u09B2\u0997)",
    placementHi: "Carousel \u0914\u0930 Marketplace (\u092E\u0932\u094D\u091F\u0940-\u092A\u094D\u0930\u094B\u0921\u0915\u094D\u091F / \u092B\u0940\u091A\u0930\u094D\u0938)",
    placementEn: "Carousel & Catalog Cards (Multi-Feature / SKU)",
    adTypeBn: "\u09EA\u2013\u09EC \u09B8\u09CD\u09B2\u09BE\u0987\u09A1 \u0995\u09CD\u09AF\u09BE\u09B0\u09CB\u09B8\u09C7\u09B2: \u0995\u09BE\u09B0\u09CD\u09A1 \u09E7 \u09B9\u09C1\u0995, \u0995\u09BE\u09B0\u09CD\u09A1 \u09E8\u2013\u09EA \u09B8\u09CD\u09AA\u09C7\u0995 \u0993 \u09AA\u09CD\u09B0\u09BE\u0987\u09B8, \u09B6\u09C7\u09B7 \u0995\u09BE\u09B0\u09CD\u09A1 \u0985\u09AB\u09BE\u09B0 \u0993 CTA",
    adTypeHi: "4\u20136 \u0938\u094D\u0932\u093E\u0907\u0921 \u0915\u0948\u0930\u094B\u0938\u0947\u0932: \u0938\u094D\u0932\u093E\u0907\u0921 1 \u0939\u0941\u0915, 2\u20134 \u092B\u0940\u091A\u0930 \u0935 \u0915\u0940\u092E\u0924, \u0906\u0916\u093F\u0930\u0940 \u0938\u094D\u0932\u093E\u0907\u0921 \u0911\u092B\u0930",
    adTypeEn: "4\u20136 card carousel: Hook \u2192 Specs & Pricing \u2192 Reviews \u2192 Offer CTA",
    maxRunDays: "Max 14\u201321 days"
  },
  {
    id: "1:1_static_offer",
    ratio: "1:1",
    pixels: "1080 \xD7 1080 px",
    placementBn: "Universal Feed & Instant Form Banner",
    placementHi: "Universal Feed \u0914\u0930 Instant Form \u092C\u0948\u0928\u0930",
    placementEn: "Universal Feed & Direct Offer Graphic",
    adTypeBn: "\u09E7-\u09A8\u099C\u09B0\u09C7 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u0985\u09AB\u09BE\u09B0, \u09A6\u09BE\u09AE \u0993 \u09AC\u09CB\u09B2\u09CD\u09A1 \u0995\u09B2-\u0986\u0989\u099F \u0995\u09BE\u09B0\u09CD\u09A1 (\u099F\u09C7\u0995\u09CD\u09B8\u099F \u09E8\u09E6%-\u098F\u09B0 \u09A8\u09BF\u099A\u09C7)",
    adTypeHi: "\u0938\u093E\u092B\u093C \u0911\u092B\u0930, \u0915\u0940\u092E\u0924 \u0914\u0930 \u092C\u094B\u0932\u094D\u0921 \u0915\u0949\u0932-\u0906\u0909\u091F \u0915\u093E\u0930\u094D\u0921 (\u091F\u0947\u0915\u094D\u0938\u094D\u091F 20% \u0938\u0947 \u0915\u092E)",
    adTypeEn: "Clean direct-response offer card with bold headline & price anchor",
    maxRunDays: "Max 10\u201314 days"
  }
];
var RETARGETING_LAYERS = [
  {
    id: "warm_engagers_7_14d",
    window: "7\u201314 Days",
    titleBn: "\u0993\u09AF\u09BC\u09BE\u09B0\u09CD\u09AE \u098F\u09A8\u0997\u09C7\u099C\u09BE\u09B0 \u09B0\u09BF\u099F\u09BE\u09B0\u09CD\u0997\u09C7\u099F\u09BF\u0982 (\u09AA\u09C7\u099C/\u09B0\u09BF\u09B2\u09B8/\u0987\u09A8\u09B8\u09CD\u099F\u09BE\u0997\u09CD\u09B0\u09BE\u09AE \u09AD\u09BF\u099C\u09BF\u099F\u09B0)",
    titleHi: "\u0935\u093E\u0930\u094D\u092E \u090F\u0902\u0917\u0947\u091C\u0930 \u0930\u0940\u091F\u093E\u0930\u0917\u0947\u091F\u093F\u0902\u0917 (\u092A\u0947\u091C/\u0930\u0940\u0932\u094D\u0938/\u0907\u0902\u0938\u094D\u091F\u093E\u0917\u094D\u0930\u093E\u092E \u0935\u093F\u091C\u093C\u093F\u091F\u0930)",
    titleEn: "Warm Engagers Retargeting (FB/IG Page & Ad Interactors)",
    setupBn: "Custom Audience > Facebook Page + Instagram Account (Last 14 Days) \u09B8\u09BF\u09B2\u09C7\u0995\u09CD\u099F \u0995\u09B0\u09C7 \u09B6\u09C1\u09A7\u09C1 \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0 \u09B0\u09BF\u09AD\u09BF\u0989, \u09AA\u09CD\u09B0\u09C1\u09AB \u0993 \u09B2\u09BF\u09AE\u09BF\u099F\u09C7\u09A1 \u0985\u09AB\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1 \u09A6\u09C7\u0996\u09BE\u09A8\u0964",
    setupHi: "Custom Audience > Facebook Page + Instagram Account (Last 14 Days) \u091A\u0941\u0928\u0947\u0902 \u0914\u0930 \u0938\u093F\u0930\u094D\u092B \u0930\u093F\u0935\u094D\u092F\u0942, \u091F\u094D\u0930\u0938\u094D\u091F \u092A\u094D\u0930\u0942\u092B \u0935 \u0932\u093F\u092E\u093F\u091F\u0947\u0921 \u0911\u092B\u0930 \u0926\u093F\u0916\u093E\u090F\u0902\u0964",
    setupEn: "Create Custom Audience of FB/IG engagers (14d) and serve testimonial, FAQ objection-busting, and urgency offer ads.",
    maxRunDays: "Max 14 days per creative (keep Frequency < 4)"
  },
  {
    id: "inbox_dropoff_recovery",
    window: "3\u20137 Days",
    titleBn: "\u09AE\u09C7\u09B8\u09C7\u099C/\u0987\u09A8\u09AC\u0995\u09CD\u09B8 \u09A1\u09CD\u09B0\u09AA-\u0985\u09AB \u09B0\u09BF\u0995\u09AD\u09BE\u09B0\u09BF (\u09AF\u09BE\u09B0\u09BE \u09A6\u09BE\u09AE \u099C\u09C7\u09A8\u09C7 \u099A\u09C1\u09AA \u09B9\u09AF\u09BC\u09C7 \u0997\u09C7\u099B\u09C7)",
    titleHi: "\u0907\u0928\u092C\u0949\u0915\u094D\u0938 \u0921\u094D\u0930\u0949\u092A-\u0911\u092B \u0930\u093F\u0915\u0935\u0930\u0940 (\u091C\u093F\u0928\u094D\u0939\u094B\u0902\u0928\u0947 \u092E\u0948\u0938\u0947\u091C \u0915\u093F\u092F\u093E \u092A\u0930 \u0911\u0930\u094D\u0921\u0930 \u0928\u0939\u0940\u0902 \u0915\u093F\u092F\u093E)",
    titleEn: "Inbox Drop-Off Recovery (Messaged Page, Did Not Buy)",
    setupBn: "Custom Audience > People who sent a message to your Page (Last 7\u201314 Days) \u09A8\u09BF\u09AF\u09BC\u09C7 \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF \u0997\u09CD\u09AF\u09BE\u09B0\u09BE\u09A8\u09CD\u099F\u09BF, \u0995\u09CB\u09AF\u09BC\u09BE\u09B2\u09BF\u099F\u09BF \u09AA\u09CD\u09B0\u09C1\u09AB \u09AC\u09BE \u0987\u099C\u09BF-\u098F\u0995\u09CD\u09B8\u099A\u09C7\u099E\u09CD\u099C \u0985\u09CD\u09AF\u09BE\u09A1 \u099A\u09BE\u09B2\u09BE\u09A8\u2014\u098F\u09AC\u0982 \u0987\u09A4\u09BF\u09AE\u09A7\u09CD\u09AF\u09C7 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u0995\u09B0\u09BE \u0995\u09CD\u09B0\u09C7\u09A4\u09BE\u09A6\u09C7\u09B0 Exclude \u0995\u09B0\u09C1\u09A8\u0964",
    setupHi: "Custom Audience > People who messaged your Page (7\u201314 Days) \u092A\u0930 \u091F\u094D\u0930\u0938\u094D\u091F, COD/\u0930\u093F\u091F\u0930\u094D\u0928 \u092A\u0949\u0932\u093F\u0938\u0940 \u0914\u0930 \u0911\u092B\u0930 \u0910\u0921 \u091A\u0932\u093E\u090F\u0902\u2014\u092A\u0941\u0930\u093E\u0928\u0947 \u0916\u0930\u0940\u0926\u093E\u0930\u094B\u0902 \u0915\u094B Exclude \u0915\u0930\u0947\u0902\u0964",
    setupEn: "Target people who messaged your Page in last 7\u201314 days (excluding confirmed buyers) with trust proof, delivery clarity, and closing incentives.",
    maxRunDays: "Max 7\u201310 days (small warm pool fatigues fast)"
  },
  {
    id: "video_viewers_50pct",
    window: "14\u201330 Days",
    titleBn: "\u09EB\u09E6%+ \u09AD\u09BF\u09A1\u09BF\u0993/\u09B0\u09BF\u09B2\u09B8 \u09A6\u09B0\u09CD\u09B6\u0995 \u09B0\u09BF\u099F\u09BE\u09B0\u09CD\u0997\u09C7\u099F\u09BF\u0982 (\u09AE\u09BF\u09A1-\u09AB\u09BE\u09A8\u09C7\u09B2)",
    titleHi: "50%+ \u0935\u0940\u0921\u093F\u092F\u094B/\u0930\u0940\u0932\u094D\u0938 \u0935\u094D\u092F\u0942\u0905\u0930 \u0930\u0940\u091F\u093E\u0930\u0917\u0947\u091F\u093F\u0902\u0917 (\u092E\u093F\u0921-\u092B\u0928\u0932)",
    titleEn: "50%+ Video / Reels Viewers (Mid-Funnel Consideration)",
    setupBn: "Custom Audience > Video > 50% ThruPlay viewers (Last 30 Days) \u09B8\u09BF\u09B2\u09C7\u0995\u09CD\u099F \u0995\u09B0\u09C7 \u09AC\u09BF\u09B8\u09CD\u09A4\u09BE\u09B0\u09BF\u09A4 \u09A1\u09C7\u09AE\u09CB, \u09B8\u09CD\u09AA\u09C7\u09B8\u09BF\u09AB\u09BF\u0995\u09C7\u09B6\u09A8 \u0993 \u09A6\u09BE\u09AE \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u0995\u09B0\u09C7 \u09A1\u09BE\u0987\u09B0\u09C7\u0995\u09CD\u099F \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 CTA \u09A6\u09BF\u09A8\u0964",
    setupHi: "Custom Audience > Video > 50% viewers (30 Days) \u0915\u094B \u092A\u094D\u0930\u094B\u0921\u0915\u094D\u091F \u0921\u0947\u092E\u094B, \u0938\u094D\u092A\u0947\u0938\u093F\u092B\u093F\u0915\u0947\u0936\u0928 \u0914\u0930 \u0938\u094D\u092A\u0937\u094D\u091F \u0915\u0940\u092E\u0924 \u0915\u0947 \u0938\u093E\u0925 \u0921\u093E\u092F\u0930\u0947\u0915\u094D\u091F \u0911\u0930\u094D\u0921\u0930 CTA \u0926\u093F\u0916\u093E\u090F\u0902\u0964",
    setupEn: "Retarget 50%+ video viewers from the last 30 days with product specs, transparent pricing, and direct conversion CTA.",
    maxRunDays: "Max 14\u201321 days"
  },
  {
    id: "broad_exclude_buyers",
    window: "30\u201390 Days",
    titleBn: "\u09AA\u09CD\u09B0\u09AB\u09C7\u09B6\u09A8\u09BE\u09B2 \u098F\u0995\u09CD\u09B8\u0995\u09CD\u09B2\u09C1\u09B6\u09A8 \u09B0\u09C1\u09B2 (\u09AA\u09C1\u09B0\u09A8\u09CB \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u09AC\u09BE\u09A6 \u09A6\u09BF\u09A8)",
    titleHi: "\u092A\u094D\u0930\u094B\u092B\u0947\u0936\u0928\u0932 \u090F\u0915\u094D\u0938\u0915\u094D\u0932\u0942\u091C\u093C\u0928 \u0930\u0942\u0932 (\u092E\u094C\u091C\u0942\u0926\u093E \u0916\u0930\u0940\u0926\u093E\u0930\u094B\u0902 \u0915\u094B Exclude \u0915\u0930\u0947\u0902)",
    titleEn: "Buyer Exclusion Hygiene (Stop Wasting Spend on Past Buyers)",
    setupBn: "\u0995\u09CB\u09B2\u09CD\u09A1 \u0995\u09CD\u09AF\u09BE\u09AE\u09CD\u09AA\u09C7\u0987\u09A8\u09C7 Past Purchasers / Confirmed Leads (30\u201390 Days) Exclude \u0995\u09B0\u09C1\u09A8 \u09AF\u09BE\u09A4\u09C7 \u09A8\u09A4\u09C1\u09A8 \u09AC\u09BE\u099C\u09C7\u099F \u09B6\u09C1\u09A7\u09C1 \u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u0986\u09A8\u09A4\u09C7\u0987 \u0996\u09B0\u099A \u09B9\u09AF\u09BC\u0964",
    setupHi: "\u0915\u094B\u0932\u094D\u0921 \u0915\u0948\u0902\u092A\u0947\u0928 \u092E\u0947\u0902 \u092A\u093F\u091B\u0932\u0947 30\u201390 \u0926\u093F\u0928 \u0915\u0947 \u0916\u0930\u0940\u0926\u093E\u0930\u094B\u0902 \u0915\u094B Exclude \u0915\u0930\u0947\u0902 \u0924\u093E\u0915\u093F \u092C\u091C\u091F \u0938\u093F\u0930\u094D\u092B \u0928\u090F \u0917\u094D\u0930\u093E\u0939\u0915\u094B\u0902 \u092A\u0930 \u0916\u0930\u094D\u091A \u0939\u094B\u0964",
    setupEn: "Exclude 30\u201390 day confirmed buyers from prospecting ad sets so fresh budget acquires net-new customers.",
    maxRunDays: "Always-on account hygiene rule"
  }
];
function summarizeStrategyForPrompt(selection, _lang) {
  const s = selection ?? DEFAULT_STRATEGY_SELECTION;
  if (s.mode !== "manual" && !s.aiRationale) {
    return [
      "STRATEGY MODE: AI AUTO-SELECT FOR THIS BUSINESS & PRODUCT.",
      "The client is a beginner and relies on YOU (the Meta Ads Strategist AI) to choose the SINGLE BEST modern Meta algorithm strategy for their exact business, product, offer, goal, and daily budget:",
      "1. Pick the best Content Strategy (Andromeda 3 Distinct Concepts vs Price-Anchor Qualifier vs UGC Short Reels vs Founder Trust + Social Proof) and explain WHY it fits this specific product.",
      "2. Pick the best Budget Strategy (Low-Budget Local Daily Pacing for small budgets <\u20B9800/day, ABO Testing \u2192 CBO Winner Scaling for testing/growth, or Advantage+ Consolidated CBO) and state exact MAX RUN DAYS per ad before refresh.",
      "3. Recommend the exact Aspect Ratios & Ad Formats (9:16 Reels 1080\xD71920, 4:5 Vertical Feed 1080\xD71350, 1:1 Carousel/Static 1080\xD71080) best suited to showcase THIS product.",
      "4. Include concrete Retargeting & Buyer Exclusion setup steps (Warm Engagers 7\u201314d, Inbox Drop-off Recovery 3\u20137d, 50% Video Viewers 14\u201330d, Past Buyer Exclusion 30\u201390d) tailored to this business."
    ].join("\n");
  }
  const content = CONTENT_STRATEGIES.find((c) => c.id === s.contentStrategy) ?? CONTENT_STRATEGIES[0];
  const budget = BUDGET_STRATEGIES.find((b) => b.id === s.budgetStrategy) ?? BUDGET_STRATEGIES[0];
  const ratios = ASPECT_RATIO_OPTIONS.filter((r) => s.aspectRatios.includes(r.id));
  const retargeting = RETARGETING_LAYERS.filter((r) => s.retargetingLayers.includes(r.id));
  return [
    `Strategy Mode: ${s.mode === "manual" ? "Manually Selected by User" : "AI Auto-Recommended for this Business"}`,
    `Selected Content Strategy: ${content.titleEn} (Why: ${content.whyItWorksEn} | Max Run Window: ${content.maxRunDays})`,
    `Selected Budget Strategy: ${budget.titleEn} (Why: ${budget.whyItWorksEn} | Pacing & Max Duration: ${budget.maxRunDays})`,
    `Selected Aspect Ratios & Ad Formats: ${ratios.length > 0 ? ratios.map((r) => `${r.ratio} (${r.pixels}) for ${r.placementEn} \u2014 ${r.adTypeEn} [${r.maxRunDays}]`).join("; ") : "9:16 Reels/Stories + 4:5 Vertical Feed"}`,
    `Selected Retargeting & Marketing System Layers: ${retargeting.length > 0 ? retargeting.map((r) => `${r.titleEn} (${r.window}, ${r.maxRunDays}): ${r.setupEn}`).join("; ") : "Warm Engagers 7\u201314d + Buyer Exclusion Hygiene"}`,
    s.aiRationale?.whyBestForThisBusiness ? `AI Business-Specific Rationale: ${s.aiRationale.whyBestForThisBusiness}` : ""
  ].filter(Boolean).join("\n");
}

// server/leadIntelligenceRoutes.ts
var import_express = __toESM(require("express"), 1);
var import_genai = require("@google/genai");

// src/engine/leadIntelligenceEngine.ts
function redactPII(text) {
  if (!text) return "";
  return text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]").replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}/g, (match) => {
    const digitsOnly = match.replace(/\D/g, "");
    return digitsOnly.length >= 8 ? "[redacted-phone]" : match;
  });
}
function extractEvidenceLine(transcript, pattern) {
  const lines = transcript.split(/\r?\n|(?<=[.!?।])\s+/).map((l) => l.trim()).filter(Boolean);
  const matched = lines.find((line) => pattern.test(line));
  return (matched ?? lines[lines.length - 1] ?? transcript).slice(0, 180);
}
function classifyConversationEvidence(input) {
  const clean = redactPII(input.transcript || "").trim();
  const lower = clean.toLowerCase();
  if (clean.length < 8 && !input.orderConfirmed) {
    return {
      category: "UNKNOWN",
      dropOffStage: "NONE",
      evidenceQuote: clean || "(empty transcript)",
      reasoning: "Insufficient conversation data to determine buyer intent without assumptions."
    };
  }
  const priceShockRe = /(too expensive|too costly|out of (my )?budget|high price|very costly|budget is|my budget|can't afford|cant afford|overpriced|much cheaper|dam beshi|দাম বেশি|বাজেট কম|বাজেটের বাইরে|महंगा|बजट कम|बजट से बाहर)/i;
  const deliveryChargeRe = /(delivery charge|shipping charge|shipping fee|delivery fee|cod charge|courier charge|extra charge for delivery|ডেলিভারি চার্জ|শিপিং চার্জ|डिलीवरी चार्ज|शिपिंग चार्ज)/i;
  const deliveryTimeRe = /(delivery time|how many days|too late|takes \d+ days|slow delivery|need it tomorrow|urgent delivery|কত দিন লাগবে|দেরি হবে|कितने दिन|देर लगेगी)/i;
  const highIntentRe = /(want to order|place (an |my )?order|how to order|ready to buy|book now|confirm order|send (me )?(upi|payment|gpay|phonepe|paytm|link|qr|account)|payment details|payment link|is it available|in stock|cod available|cash on delivery|deliver to|my address|অর্ডার করতে|কিনতে চাই|পেমেন্ট লিংক|ক্যাশ অন ডেলিভারি|ऑर्डर करना|खरीदना है|पेमेंट लिंक)/i;
  const paymentDropRe = /(upi|payment link|paytm|gpay|phonepe|qr code|bank transfer|advance payment|prepaid|পেমেন্ট|भुगतान|पेमेंट)/i;
  const mediumIntentRe = /(size|color|colour|material|fabric|leather|quality|warranty|guarantee|spec|specification|feature|compare|difference|benefit|dimension|weight|photo|video|review|সাইজ|কোয়ালিটি|ফিচার|साइज|क्वालिटी|फीचर)/i;
  const priceAskRe = /(price|cost|rate|how much|mrp|pp|দাম কত|কত টাকা|দাম|कीमत|प्राइस|कितने का)/i;
  const businessPriceReplyRe = /(₹|rs\.?|inr|৳|bdt|\$|price is|costs?\s*\d|দাম\s*[:\-]?\s*\d|कीमत\s*[:\-]?\s*\d)/i;
  if (input.orderConfirmed) {
    return {
      category: "HIGH_INTENT",
      dropOffStage: "CONVERTED",
      evidenceQuote: extractEvidenceLine(clean, highIntentRe),
      reasoning: "Order confirmed in conversation record."
    };
  }
  if (deliveryChargeRe.test(lower)) {
    return {
      category: "DELIVERY_DROPOFF",
      dropOffStage: "AFTER_DELIVERY_CHARGES",
      evidenceQuote: extractEvidenceLine(clean, deliveryChargeRe),
      reasoning: "Customer stopped after discussing delivery/shipping charges."
    };
  }
  if (deliveryTimeRe.test(lower) && !highIntentRe.test(lower)) {
    return {
      category: "DELIVERY_DROPOFF",
      dropOffStage: "AFTER_DELIVERY_TIME",
      evidenceQuote: extractEvidenceLine(clean, deliveryTimeRe),
      reasoning: "Customer stopped after inquiring about delivery timeline."
    };
  }
  if (priceShockRe.test(lower)) {
    return {
      category: "PRICE_MISMATCH",
      dropOffStage: "AFTER_RECEIVING_PRICE",
      evidenceQuote: extractEvidenceLine(clean, priceShockRe),
      reasoning: "Customer explicitly expressed affordability or budget mismatch after seeing price."
    };
  }
  if (highIntentRe.test(lower)) {
    let dropOff = "AFTER_PURCHASE_INTENT";
    if (paymentDropRe.test(lower)) {
      dropOff = "AFTER_PAYMENT_INSTRUCTIONS";
    } else if (input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30) {
      dropOff = "AFTER_DELAYED_RESPONSE";
    }
    return {
      category: "HIGH_INTENT",
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, highIntentRe),
      reasoning: "Explicit purchase, ordering, payment, or availability inquiry found in transcript."
    };
  }
  if (mediumIntentRe.test(lower)) {
    const dropOff = input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30 ? "AFTER_DELAYED_RESPONSE" : "AFTER_PRODUCT_DETAILS";
    return {
      category: "MEDIUM_INTENT",
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, mediumIntentRe),
      reasoning: "Customer asked about product quality, specifications, features, or comparisons."
    };
  }
  if (priceAskRe.test(lower)) {
    const businessRepliedPrice = businessPriceReplyRe.test(lower);
    const dropOff = input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30 ? "AFTER_DELAYED_RESPONSE" : businessRepliedPrice ? "AFTER_RECEIVING_PRICE" : "AFTER_ASKING_PRICE";
    return {
      category: businessRepliedPrice ? "PRICE_MISMATCH" : "LOW_INTENT",
      dropOffStage: dropOff,
      evidenceQuote: extractEvidenceLine(clean, priceAskRe),
      reasoning: businessRepliedPrice ? "Customer stopped responding immediately after receiving product price." : "Customer only asked basic price/info without follow-up purchase signals."
    };
  }
  if (input.responseDelayMinutes !== null && input.responseDelayMinutes >= 30) {
    return {
      category: "LOW_INTENT",
      dropOffStage: "AFTER_DELAYED_RESPONSE",
      evidenceQuote: clean.slice(0, 180),
      reasoning: `Customer received a delayed response (${input.responseDelayMinutes} mins) and did not continue.`
    };
  }
  if (clean.split(/\s+/).length >= 3) {
    return {
      category: "LOW_INTENT",
      dropOffStage: "AFTER_PRODUCT_DETAILS",
      evidenceQuote: clean.slice(0, 180),
      reasoning: "Basic informational message with no explicit purchase or specification intent."
    };
  }
  return {
    category: "UNKNOWN",
    dropOffStage: "NONE",
    evidenceQuote: clean.slice(0, 180),
    reasoning: "Insufficient conversation detail to classify reliably."
  };
}

// server/leadIntelligenceRoutes.ts
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "HIGH_INTENT",
  "MEDIUM_INTENT",
  "LOW_INTENT",
  "PRICE_MISMATCH",
  "DELIVERY_DROPOFF",
  "UNKNOWN"
]);
var VALID_DROPOFFS = /* @__PURE__ */ new Set([
  "AFTER_ASKING_PRICE",
  "AFTER_RECEIVING_PRICE",
  "AFTER_PRODUCT_DETAILS",
  "AFTER_DELIVERY_CHARGES",
  "AFTER_DELIVERY_TIME",
  "AFTER_PAYMENT_INSTRUCTIONS",
  "AFTER_DELAYED_RESPONSE",
  "AFTER_PURCHASE_INTENT",
  "CONVERTED",
  "NONE"
]);
function createLeadIntelligenceRouter(deps) {
  const router = import_express.default.Router();
  router.post("/classify", async (req, res) => {
    try {
      const { conversations, productContext, guideLanguage } = req.body;
      if (!Array.isArray(conversations) || conversations.length === 0) {
        res.status(400).json({ error: "At least one real conversation is required for classification." });
        return;
      }
      const batch = conversations.slice(0, 60).map((c) => ({
        id: String(c.id),
        transcript: redactPII(String(c.transcript || "")).slice(0, 900),
        orderConfirmed: Boolean(c.orderConfirmed),
        responseDelayMinutes: typeof c.responseDelayMinutes === "number" && Number.isFinite(c.responseDelayMinutes) ? c.responseDelayMinutes : null
      }));
      const ai = deps.createAiClient();
      const langNote = `Write reasoning briefly in ${getLanguagePromptInstruction(guideLanguage)}.`;
      const schema = {
        type: import_genai.Type.OBJECT,
        properties: {
          results: {
            type: import_genai.Type.ARRAY,
            items: {
              type: import_genai.Type.OBJECT,
              properties: {
                id: { type: import_genai.Type.STRING },
                category: {
                  type: import_genai.Type.STRING,
                  description: "Exactly one of: HIGH_INTENT, MEDIUM_INTENT, LOW_INTENT, PRICE_MISMATCH, DELIVERY_DROPOFF, UNKNOWN"
                },
                dropOffStage: {
                  type: import_genai.Type.STRING,
                  description: "Exactly one of: AFTER_ASKING_PRICE, AFTER_RECEIVING_PRICE, AFTER_PRODUCT_DETAILS, AFTER_DELIVERY_CHARGES, AFTER_DELIVERY_TIME, AFTER_PAYMENT_INSTRUCTIONS, AFTER_DELAYED_RESPONSE, AFTER_PURCHASE_INTENT, CONVERTED, NONE"
                },
                evidenceQuote: {
                  type: import_genai.Type.STRING,
                  description: "Exact short quote from the transcript proving this classification (max 160 chars)."
                },
                reasoning: {
                  type: import_genai.Type.STRING,
                  description: "One concise sentence explaining the classification strictly from actual evidence."
                }
              },
              required: ["id", "category", "dropOffStage", "evidenceQuote", "reasoning"]
            }
          }
        },
        required: ["results"]
      };
      const systemInstruction = `You are a strict Meta Ads Lead Quality & Conversation Audit Analyst.
RULES:
1. NEVER classify based on assumptions. Use ONLY actual text evidence from each transcript.
2. If transcript data is too short or ambiguous (e.g. just "Hi"), classify as UNKNOWN and dropOffStage as NONE.
3. If orderConfirmed is true, classify as HIGH_INTENT and dropOffStage as CONVERTED.
4. Category definitions:
   - HIGH_INTENT: Explicitly wants to buy/order, asks for payment info, asks availability to buy, shares address/order intent.
   - MEDIUM_INTENT: Asks product specs, quality, features, sizing, benefits, or compares products\u2014genuine interest but undecided.
   - LOW_INTENT: Only asks basic info without purchase signals and goes silent.
   - PRICE_MISMATCH: Product price exceeds customer's budget or customer drops off after learning the price with affordability concern.
   - DELIVERY_DROPOFF: Shows interest then stops responding after delivery charges or delivery timeline are disclosed.
   - UNKNOWN: Insufficient evidence.
5. ${langNote}`;
      const prompt = `Product context: ${JSON.stringify(productContext || {})}
Classify each of these ${batch.length} anonymized customer conversations using ONLY actual transcript evidence:
${JSON.stringify(batch)}`;
      const response = await deps.generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });
      const raw = (response.text ?? "").trim();
      const parsed = raw ? JSON.parse(raw) : { results: [] };
      const byId = /* @__PURE__ */ new Map();
      for (const item of parsed.results ?? []) {
        if (item?.id) byId.set(String(item.id), item);
      }
      const normalized = batch.map((item) => {
        const aiRow = byId.get(item.id);
        const fallback = classifyConversationEvidence(item);
        const rawCat = String(aiRow?.category || "");
        const rawDrop = String(aiRow?.dropOffStage || "");
        return {
          id: item.id,
          aiCategory: VALID_CATEGORIES.has(rawCat) ? rawCat : fallback.category,
          aiDropOffStage: item.orderConfirmed ? "CONVERTED" : VALID_DROPOFFS.has(rawDrop) ? rawDrop : fallback.dropOffStage,
          evidenceQuote: redactPII(String(aiRow?.evidenceQuote || fallback.evidenceQuote)).slice(0, 180),
          reasoning: String(aiRow?.reasoning || fallback.reasoning).slice(0, 260),
          classifiedBy: aiRow ? "gemini" : "rules"
        };
      });
      res.json({
        analyzedCount: normalized.length,
        totalSubmitted: conversations.length,
        results: normalized
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  router.post("/creative-audit", async (req, res) => {
    try {
      const { creativeInput, funnelSummary, guideLanguage } = req.body;
      if (!creativeInput || !creativeInput.primaryText?.trim() && !creativeInput.headline?.trim()) {
        res.status(400).json({ error: "Please provide your ad Primary Text or Headline to evaluate." });
        return;
      }
      const ai = deps.createAiClient();
      const langDesc = getLanguagePromptInstruction(guideLanguage);
      const schema = {
        type: import_genai.Type.OBJECT,
        properties: {
          aiSummary: {
            type: import_genai.Type.STRING,
            description: "2-3 sentence executive diagnosis of whether this creative attracts purchase-ready buyers or curiosity clicks."
          },
          priceMismatchExplanation: {
            type: import_genai.Type.STRING,
            description: "Concrete assessment of price vs value positioning mismatch."
          },
          recommendations: {
            type: import_genai.Type.ARRAY,
            items: { type: import_genai.Type.STRING },
            description: "4 to 6 actionable recommendations to increase QUALIFIED messages (not just raw message volume)."
          }
        },
        required: ["aiSummary", "priceMismatchExplanation", "recommendations"]
      };
      const response = await deps.generateWithRetry(ai, {
        contents: `Evaluate this real Meta Ad Creative:
${JSON.stringify(creativeInput)}

Observed funnel/conversation evidence (if available):
${JSON.stringify(funnelSummary || {})}

Assess value communication, price visibility, price range clarity, benefits, specs, audience relevance, intent signals, delivery info, offer clarity, and CTA effectiveness. Respond in ${langDesc}.`,
        config: {
          systemInstruction: "You are a senior Meta Ads Creative Strategist focused on qualified buyer intent rather than cheap curiosity messages. Be evidence-driven and specific to the user product and price.",
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });
      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json({
        aiSummary: parsed.aiSummary || "",
        priceMismatchExplanation: parsed.priceMismatchExplanation || "",
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : []
      });
    } catch (err) {
      const formatted = deps.formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  router.post("/meta-conversations", async (req, res) => {
    try {
      const { pageId, pageAccessToken, limit, dateFrom, dateTo, campaignName, productName } = req.body;
      const safePageId = (pageId ?? "").trim();
      const token = (pageAccessToken ?? process.env.META_PAGE_ACCESS_TOKEN ?? "").trim();
      if (!safePageId || !/^\d{5,30}$/.test(safePageId)) {
        res.status(400).json({
          error: "A valid numeric Facebook Page ID is required. If you do not have direct Meta API access, use CSV Import instead.",
          requiredPermissions: ["pages_messaging", "pages_read_engagement", "ads_read"]
        });
        return;
      }
      if (!token) {
        res.status(401).json({
          error: "No Meta Page Access Token provided. Direct Meta Messaging API access requires a Page Access Token with pages_messaging and pages_read_engagement permissions. Use CSV Import if API access is not yet configured.",
          requiredPermissions: ["pages_messaging", "pages_read_engagement", "ads_read"]
        });
        return;
      }
      const safeLimit = Math.min(60, Math.max(10, Number(limit) || 50));
      const url = new URL(`https://graph.facebook.com/v21.0/${safePageId}/conversations`);
      url.searchParams.set("fields", "id,updated_time,messages.limit(15){message,from,created_time}");
      url.searchParams.set("limit", String(safeLimit));
      url.searchParams.set("access_token", token);
      const graphRes = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" }
      });
      const payload = await graphRes.json();
      if (!graphRes.ok || payload.error) {
        res.status(graphRes.status >= 400 ? graphRes.status : 502).json({
          error: payload.error?.message || "Meta Graph API rejected the request. Verify your Page Access Token and required permissions.",
          requiredPermissions: ["pages_messaging", "pages_read_engagement", "ads_read"]
        });
        return;
      }
      const rawThreads = Array.isArray(payload.data) ? payload.data : [];
      const records = [];
      rawThreads.forEach((thread, index) => {
        const msgs = [...thread.messages?.data ?? []].reverse();
        const threadDate = (thread.updated_time ?? msgs[0]?.created_time ?? (/* @__PURE__ */ new Date()).toISOString()).slice(0, 10);
        if (dateFrom && threadDate < dateFrom) return;
        if (dateTo && threadDate > dateTo) return;
        let responseDelayMinutes = null;
        const firstCustomerMsg = msgs.find((m) => m.from?.id && m.from.id !== safePageId);
        if (firstCustomerMsg?.created_time) {
          const customerTs = Date.parse(firstCustomerMsg.created_time);
          const firstReply = msgs.find(
            (m) => m.from?.id === safePageId && m.created_time && Date.parse(m.created_time) >= customerTs
          );
          if (firstReply?.created_time) {
            responseDelayMinutes = Math.max(0, Math.round((Date.parse(firstReply.created_time) - customerTs) / 6e4));
          }
        }
        const transcript = redactPII(
          msgs.map((m) => {
            const role = m.from?.id === safePageId ? "Business" : "Customer";
            return `${role}: ${(m.message ?? "").trim()}`;
          }).filter((line) => !line.endsWith(": ")).join("\n")
        );
        const classified = classifyConversationEvidence({
          transcript,
          orderConfirmed: false,
          responseDelayMinutes
        });
        records.push({
          id: thread.id || `meta_${Date.now()}_${index}`,
          customerAlias: `Meta Chat #${index + 1}`,
          date: threadDate,
          campaignName: (campaignName ?? "").trim() || "Meta Page Inbox",
          adSetName: "Meta Messaging",
          adName: "Page Conversation",
          productName: (productName ?? "").trim() || "Unspecified Product",
          transcript,
          responseDelayMinutes,
          orderConfirmed: false,
          orderValue: 0,
          source: "meta_api",
          aiCategory: classified.category,
          aiDropOffStage: classified.dropOffStage,
          evidenceQuote: classified.evidenceQuote,
          reasoning: classified.reasoning,
          classifiedBy: "rules"
        });
      });
      res.json({
        fetchedCount: records.length,
        records
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? `Meta Graph API connection failed: ${err.message}. You can use CSV Import instead.` : "Could not reach Meta Graph API. Use CSV Import instead.",
        requiredPermissions: ["pages_messaging", "pages_read_engagement", "ads_read"]
      });
    }
  });
  return router;
}

// server/geminiKeyPool.ts
var import_genai2 = require("@google/genai");
var PLACEHOLDER_RE = /^(my_gemini_api_key|your_.*key.*|replace_.*|changeme|example.*)$/i;
var cooldownUntilByKey = /* @__PURE__ */ new Map();
var standardClients = /* @__PURE__ */ new Map();
var liveClients = /* @__PURE__ */ new Map();
var activeKeyIndex = 0;
function isUsableKey(raw) {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 10) return false;
  if (PLACEHOLDER_RE.test(trimmed)) return false;
  return true;
}
function loadGeminiKeyEntries() {
  const seen = /* @__PURE__ */ new Set();
  const entries = [];
  const pushKey = (raw, label) => {
    if (!isUsableKey(raw)) return;
    const trimmed = raw.trim();
    if (seen.has(trimmed)) return;
    seen.add(trimmed);
    entries.push({ key: trimmed, label });
  };
  pushKey(process.env.GEMINI_API_KEY, "GEMINI_API_KEY");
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
function getConfiguredKeyCount() {
  return loadGeminiKeyEntries().length;
}
function isKeyRotationError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED") || raw.includes("QuotaFailure") || raw.includes("quota") || raw.includes("rate limit") || raw.includes("RATE_LIMIT_EXCEEDED") || raw.includes("API_KEY_INVALID") || raw.includes("API key not valid") || raw.includes("PERMISSION_DENIED") || raw.includes("403") || raw.includes("401") || raw.includes("UNAUTHENTICATED") || raw.includes("BILLING_DISABLED");
}
function computeCooldownMs(err) {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("API key not valid") || raw.includes("PERMISSION_DENIED") || raw.includes("BILLING_DISABLED") || raw.includes("403") || raw.includes("401")) {
    return 60 * 60 * 1e3;
  }
  const retryDelayMatch = raw.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch) {
    const seconds = Number(retryDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1e3, 6 * 60 * 60 * 1e3);
    }
  }
  if (raw.includes("PerDay") || raw.includes("per day")) {
    return 60 * 60 * 1e3;
  }
  return 65 * 1e3;
}
function getClientForKey(apiKey, liveApi) {
  const map = liveApi ? liveClients : standardClients;
  let client = map.get(apiKey);
  if (!client) {
    client = new import_genai2.GoogleGenAI({
      apiKey,
      ...liveApi ? { apiVersion: "v1beta" } : {},
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
    map.set(apiKey, client);
  }
  return client;
}
function getActiveClient(liveApi = false) {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in your .env or Secrets panel."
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
async function runWithKeyFailover(operation, options) {
  const entries = loadGeminiKeyEntries();
  if (entries.length === 0) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in your .env or Secrets panel."
    );
  }
  const liveApi = Boolean(options?.liveApi);
  const now = Date.now();
  const start = activeKeyIndex % entries.length;
  const healthyCandidates = [];
  const coolingCandidates = [];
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
  coolingCandidates.sort((a, b) => a.cooldownUntil - b.cooldownUntil);
  const orderedCandidates = healthyCandidates.length > 0 ? healthyCandidates : coolingCandidates.map(({ entry, index }) => ({ entry, index }));
  let lastError;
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
            cooldownMs / 1e3
          )}s). Trying next key (${i + 1}/${orderedCandidates.length})...`
        );
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

// server.ts
var import_meta = {};
var __filename = (0, import_url.fileURLToPath)(import_meta.url);
var __dirname = import_path.default.dirname(__filename);
var PRIMARY_MODEL = "gemini-4-hydrogen";
var FALLBACK_MODEL = "gemini-3.5-flash-lite";
var LIVE_VOICE_MODEL = "gemini-4-live";
var TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
var ttsCache = /* @__PURE__ */ new Map();
var inFlightTts = /* @__PURE__ */ new Map();
var MAX_TTS_CACHE = 240;
var TTS_DISK_CACHE_DIR = import_path.default.join(import_os.default.tmpdir(), "adpilot-tts-cache-v2");
try {
  import_fs.default.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
} catch {
}
function getTtsDiskPath(cacheKey) {
  const hash = import_crypto.default.createHash("sha256").update(cacheKey).digest("hex");
  return import_path.default.join(TTS_DISK_CACHE_DIR, `${hash}.b64`);
}
function readTtsCache(cacheKey) {
  const mem = ttsCache.get(cacheKey);
  if (mem) return mem;
  try {
    const filePath = getTtsDiskPath(cacheKey);
    if (import_fs.default.existsSync(filePath)) {
      const data = import_fs.default.readFileSync(filePath, "utf8");
      if (data) {
        ttsCache.set(cacheKey, data);
        return data;
      }
    }
  } catch {
  }
  return null;
}
function writeTtsCache(cacheKey, base64Audio) {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsCache.keys().next().value;
    if (firstKey) ttsCache.delete(firstKey);
  }
  ttsCache.set(cacheKey, base64Audio);
  try {
    import_fs.default.writeFileSync(getTtsDiskPath(cacheKey), base64Audio, "utf8");
  } catch {
  }
}
function pcm24kMonoToWavBase64(pcm) {
  const sampleRate = 24e3;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * bitsPerSample / 8;
  const blockAlign = numChannels * bitsPerSample / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString("base64");
}
var liveSynthQueue = Promise.resolve();
async function synthesizeNaturalVoiceWithLive(text, langKey) {
  const runSynthesis = async () => runWithKeyFailover(
    async (liveAi) => {
      const langInstruction = `Speak in ${getTtsLanguageInstruction(langKey)} with warm, everyday human intonation.`;
      const pcmChunks = [];
      let resolved = false;
      let finishResolve = null;
      let finishReject = null;
      const donePromise = new Promise((resolve, reject) => {
        finishResolve = () => {
          if (!resolved) {
            resolved = true;
            resolve();
          }
        };
        finishReject = (err) => {
          if (!resolved) {
            resolved = true;
            reject(err);
          }
        };
      });
      const session = await liveAi.live.connect({
        model: LIVE_VOICE_MODEL,
        config: {
          responseModalities: [import_genai3.Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" }
            }
          },
          systemInstruction: `You are a voice narrator for a Meta Ads beginner guide. ${langInstruction} Read aloud ONLY the exact text provided by the user verbatim\u2014do not add any greeting, extra words, translation, or commentary.`
        },
        callbacks: {
          onmessage: (message) => {
            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                pcmChunks.push(Buffer.from(part.inlineData.data, "base64"));
              }
            }
            if (message.serverContent?.turnComplete) {
              finishResolve?.();
            }
          },
          onerror: (err) => {
            finishReject?.(err);
          },
          onclose: () => {
            finishResolve?.();
          }
        }
      });
      try {
        session.sendClientContent({
          turns: [{ role: "user", parts: [{ text }] }],
          turnComplete: true
        });
        let timeoutId = null;
        await Promise.race([
          donePromise,
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error("Voice synthesis timed out")), 14e3);
          })
        ]).finally(() => {
          if (timeoutId) clearTimeout(timeoutId);
        });
      } finally {
        try {
          session.close();
        } catch {
        }
      }
      const combinedPcm = Buffer.concat(pcmChunks);
      if (combinedPcm.length === 0) {
        throw new Error("Empty audio payload returned from Gemini Live voice.");
      }
      return pcm24kMonoToWavBase64(combinedPcm);
    },
    { liveApi: true }
  );
  const resultPromise = liveSynthQueue.then(runSynthesis, runSynthesis);
  liveSynthQueue = resultPromise.then(
    () => void 0,
    () => void 0
  );
  return resultPromise;
}
function createAiClient() {
  return getActiveClient(false);
}
function isTransientError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  return raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("high demand") || raw.includes("DEADLINE_EXCEEDED") || raw.includes("REQUEST_TIMEOUT") || raw.includes("500") || raw.includes("INTERNAL") || raw.includes("fetch failed");
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function withTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`REQUEST_TIMEOUT after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}
async function generateWithRetry(_ai, params, options) {
  const timeoutMs = options?.timeoutMs ?? 25e3;
  const attempts = options?.preferFast ? [
    { model: FALLBACK_MODEL, delayMs: 0 },
    { model: PRIMARY_MODEL, delayMs: 400 },
    { model: FALLBACK_MODEL, delayMs: 900 }
  ] : [
    { model: PRIMARY_MODEL, delayMs: 0 },
    { model: FALLBACK_MODEL, delayMs: 400 },
    { model: FALLBACK_MODEL, delayMs: 1200 }
  ];
  return runWithKeyFailover(async (client) => {
    let lastError;
    for (const attempt of attempts) {
      if (attempt.delayMs > 0) {
        await sleep(attempt.delayMs);
      }
      try {
        const config = { ...params.config ?? {} };
        if (attempt.model === PRIMARY_MODEL) {
          config.thinkingConfig = { thinkingLevel: import_genai3.ThinkingLevel.LOW };
        } else {
          delete config.thinkingConfig;
        }
        return await withTimeout(
          client.models.generateContent({
            ...params,
            model: attempt.model,
            config
          }),
          timeoutMs
        );
      } catch (err) {
        lastError = err;
        if (!isTransientError(err)) {
          throw err;
        }
      }
    }
    throw lastError;
  });
}
function formatGeminiError(err) {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API key is invalid or missing permissions. Please verify GEMINI_API_KEY (or GEMINI_API_KEY_1..10) in .env / Secrets."
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    const totalKeys = getConfiguredKeyCount();
    return {
      status: 429,
      message: totalKeys > 1 ? `All ${totalKeys} configured Gemini API keys reached their quota limit. Please wait a moment or add another key in .env.` : "Rate limit reached on Gemini API. Add backup keys (GEMINI_API_KEY_1..10) in .env or wait a few seconds and try again."
    };
  }
  if (raw.includes("503") || raw.includes("UNAVAILABLE") || raw.includes("high demand")) {
    return {
      status: 503,
      message: "AI \u09B8\u09BE\u09B0\u09CD\u09AD\u09BE\u09B0 \u098F\u0996\u09A8 \u09B8\u09BE\u09AE\u09DF\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u09AC\u09CD\u09AF\u09B8\u09CD\u09A4 \u0986\u099B\u09C7 (High demand)\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u09EB\u2013\u09E7\u09E6 \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1 \u09AA\u09B0 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
    };
  }
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      status: 500,
      message: raw
    };
  }
  return {
    status: 500,
    message: "AI Agent \u09B8\u09BE\u09AE\u09DF\u09BF\u0995\u09AD\u09BE\u09AC\u09C7 \u0989\u09A4\u09CD\u09A4\u09B0 \u09A6\u09BF\u09A4\u09C7 \u09AA\u09BE\u09B0\u09C7\u09A8\u09BF\u0964 \u0985\u09A8\u09C1\u0997\u09CD\u09B0\u09B9 \u0995\u09B0\u09C7 \u0986\u09AC\u09BE\u09B0 \u099A\u09C7\u09B7\u09CD\u099F\u09BE \u0995\u09B0\u09C1\u09A8\u0964"
  };
}
var stepGuidanceSchema = {
  type: import_genai3.Type.OBJECT,
  properties: {
    headline: { type: import_genai3.Type.STRING, description: "Short friendly step title in the requested guide language." },
    whatToDo: {
      type: import_genai3.Type.ARRAY,
      items: { type: import_genai3.Type.STRING },
      description: "3 to 4 numbered/actionable beginner instructions telling the user exactly what to click, select, or paste."
    },
    whereInMeta: {
      type: import_genai3.Type.STRING,
      description: "Exact location/button path in real Meta Ads Manager (always keep Meta UI button names in English so beginners can spot them)."
    },
    beginnerMistakeToAvoid: {
      type: import_genai3.Type.STRING,
      description: "One crucial beginner mistake to avoid on this exact Meta Ads Manager screen."
    }
  },
  required: ["headline", "whatToDo", "whereInMeta", "beginnerMistakeToAvoid"]
};
var copyVariationSchema = {
  type: import_genai3.Type.OBJECT,
  properties: {
    label: { type: import_genai3.Type.STRING, description: "Short angle label, e.g. Problem-Solution Hook, Direct Offer, Social Proof." },
    text: { type: import_genai3.Type.STRING, description: "Ready-to-paste ad copy in the requested ad copy language." }
  },
  required: ["label", "text"]
};
var campaignPlanSchema = {
  type: import_genai3.Type.OBJECT,
  properties: {
    summary: {
      type: import_genai3.Type.STRING,
      description: "2-sentence encouraging overview of the complete strategy in the requested guide language."
    },
    objectiveStep: {
      type: import_genai3.Type.OBJECT,
      properties: {
        buyingType: { type: import_genai3.Type.STRING, description: "Auction or Reservation (almost always Auction for beginners)." },
        recommendedObjective: {
          type: import_genai3.Type.STRING,
          description: "Must be exactly one of: Awareness, Traffic, Engagement, Leads, App promotion, Sales"
        },
        whyThisObjective: { type: import_genai3.Type.STRING, description: "Plain-language reason why this objective fits this exact company." },
        goodForList: {
          type: import_genai3.Type.ARRAY,
          items: { type: import_genai3.Type.STRING },
          description: "3 short Meta sub-use cases like Instant forms, Messenger, Conversions."
        },
        guidance: stepGuidanceSchema
      },
      required: ["buyingType", "recommendedObjective", "whyThisObjective", "goodForList", "guidance"]
    },
    campaignStep: {
      type: import_genai3.Type.OBJECT,
      properties: {
        campaignName: { type: import_genai3.Type.STRING, description: "Clean professional Meta Ads naming convention including company, objective, and location." },
        specialAdCategory: { type: import_genai3.Type.STRING, description: "Either None (most businesses) or Employment / Housing / Financial products if applicable, with short reason." },
        advantagePlusBudgetOn: { type: import_genai3.Type.BOOLEAN, description: "Whether to turn on Advantage+ campaign budget (CBO)." },
        budgetStrategy: { type: import_genai3.Type.STRING, description: "Daily budget or Lifetime budget with short explanation." },
        recommendedDailyBudget: { type: import_genai3.Type.STRING, description: "Formatted daily budget with currency symbol, e.g. \u20B9500/day or \u09F31,000/day." },
        bidStrategy: { type: import_genai3.Type.STRING, description: "Highest volume (recommended for beginners)." },
        guidance: stepGuidanceSchema
      },
      required: ["campaignName", "specialAdCategory", "advantagePlusBudgetOn", "budgetStrategy", "recommendedDailyBudget", "bidStrategy", "guidance"]
    },
    adSetStep: {
      type: import_genai3.Type.OBJECT,
      properties: {
        adSetName: { type: import_genai3.Type.STRING, description: "Structured Ad Set name with target location, age range, and audience angle." },
        conversionLocation: { type: import_genai3.Type.STRING, description: "Exact Meta conversion location option, e.g. Instant forms, Website, Messaging apps (WhatsApp & Messenger), Calls." },
        performanceGoal: { type: import_genai3.Type.STRING, description: "Exact Meta performance goal, e.g. Maximize number of leads." },
        scheduleTip: { type: import_genai3.Type.STRING, description: "When to start the ad and how many days to let it run." },
        locations: {
          type: import_genai3.Type.ARRAY,
          items: { type: import_genai3.Type.STRING },
          description: "Exact city/state/country names to type into Meta Locations box."
        },
        locationRadiusTip: { type: import_genai3.Type.STRING, description: "Advice on choosing People living in or recently in this location and km radius." },
        ageMin: { type: import_genai3.Type.INTEGER, description: "Minimum target age (18-65)." },
        ageMax: { type: import_genai3.Type.INTEGER, description: "Maximum target age (18-65)." },
        gender: { type: import_genai3.Type.STRING, description: "Must be exactly one of: All, Men, Women" },
        detailedTargetingInterests: {
          type: import_genai3.Type.ARRAY,
          items: { type: import_genai3.Type.STRING },
          description: "6 to 10 exact English interest, behavior, or job title keywords that exist in Meta Ads Manager Detailed Targeting search box."
        },
        languages: { type: import_genai3.Type.STRING, description: "Recommended audience languages to type in Meta, e.g. Bengali, English (All)." },
        placements: { type: import_genai3.Type.STRING, description: "Advantage+ placements (Recommended) or specific feeds/reels advice." },
        estimatedAudienceNote: { type: import_genai3.Type.STRING, description: "Realistic guidance on healthy audience size (e.g. 500K - 3M local reach)." },
        guidance: stepGuidanceSchema
      },
      required: [
        "adSetName",
        "conversionLocation",
        "performanceGoal",
        "scheduleTip",
        "locations",
        "locationRadiusTip",
        "ageMin",
        "ageMax",
        "gender",
        "detailedTargetingInterests",
        "languages",
        "placements",
        "estimatedAudienceNote",
        "guidance"
      ]
    },
    adStep: {
      type: import_genai3.Type.OBJECT,
      properties: {
        adName: { type: import_genai3.Type.STRING, description: "Clean Ad name, e.g. Ad01_StaticBanner_MainOffer." },
        adFormat: { type: import_genai3.Type.STRING, description: "Must be one of: Single image or video, Carousel, Collection" },
        primaryTextVariations: {
          type: import_genai3.Type.ARRAY,
          items: copyVariationSchema,
          description: "3 distinct, high-converting Primary Text variations (with line breaks, clear hook, bullet benefits, and CTA)."
        },
        headlineVariations: {
          type: import_genai3.Type.ARRAY,
          items: copyVariationSchema,
          description: "3 punchy Headlines (under 40 characters ideal for mobile Feed)."
        },
        descriptionVariations: {
          type: import_genai3.Type.ARRAY,
          items: copyVariationSchema,
          description: "2 crisp Descriptions (trust signal, urgency, or offer subline)."
        },
        callToAction: {
          type: import_genai3.Type.STRING,
          description: "Exact Meta CTA button label, e.g. Apply Now, Learn More, Send WhatsApp Message, Sign Up, Shop Now, Get Quote, Book Now."
        },
        destinationSetup: {
          type: import_genai3.Type.OBJECT,
          properties: {
            destinationType: { type: import_genai3.Type.STRING, description: "e.g. Instant Form, WhatsApp Chat, Website Landing Page." },
            setupInstructions: { type: import_genai3.Type.STRING, description: "Step-by-step instructions to set up the destination inside Meta Ad level." },
            formOrGreetingTitle: { type: import_genai3.Type.STRING, description: "Ready-to-paste Instant Form headline or WhatsApp Welcome Message." },
            questionsOrQuickReplies: {
              type: import_genai3.Type.ARRAY,
              items: { type: import_genai3.Type.STRING },
              description: "3 to 4 ready-to-paste form questions or WhatsApp quick-reply buttons."
            },
            thankYouOrUrlNote: { type: import_genai3.Type.STRING, description: "Ready-to-paste Thank You message or URL + UTM tracking tip." }
          },
          required: ["destinationType", "setupInstructions", "formOrGreetingTitle", "questionsOrQuickReplies", "thankYouOrUrlNote"]
        },
        creativeBlueprint: {
          type: import_genai3.Type.OBJECT,
          properties: {
            recommendedFormat: { type: import_genai3.Type.STRING, description: "e.g. 1:1 Square Graphic Banner or 9:16 Vertical Reel." },
            aspectRatios: { type: import_genai3.Type.STRING, description: "e.g. 1080x1080px (Feed) and 1080x1920px (Stories/Reels)." },
            visualConcept: { type: import_genai3.Type.STRING, description: "Detailed description of what image/photo/scene to design or shoot." },
            bannerTopText: { type: import_genai3.Type.STRING, description: "Short top kicker text for the ad banner image (in the ad copy language)." },
            bannerMainHeadline: { type: import_genai3.Type.STRING, description: "Bold center headline text to place on the ad image (in the ad copy language)." },
            bannerSubtext: { type: import_genai3.Type.STRING, description: "1-line value proposition or offer price to place on the ad image." },
            bannerCtaButton: { type: import_genai3.Type.STRING, description: "Short CTA text inside the visual banner." },
            colorPalette: {
              type: import_genai3.Type.ARRAY,
              items: { type: import_genai3.Type.STRING },
              description: '3 hex color codes suited for the brand visual, e.g. ["#0F172A", "#1877F2", "#F8FAFC"].'
            },
            videoScriptHook: { type: import_genai3.Type.STRING, description: "15-second Reels/Video spoken script hook + CTA in the ad copy language." },
            designChecklist: {
              type: import_genai3.Type.ARRAY,
              items: { type: import_genai3.Type.STRING },
              description: "4 short practical creative tips (text coverage under 20%, clear focal point, mobile legibility, brand logo)."
            }
          },
          required: [
            "recommendedFormat",
            "aspectRatios",
            "visualConcept",
            "bannerTopText",
            "bannerMainHeadline",
            "bannerSubtext",
            "bannerCtaButton",
            "colorPalette",
            "videoScriptHook",
            "designChecklist"
          ]
        },
        guidance: stepGuidanceSchema
      },
      required: [
        "adName",
        "adFormat",
        "primaryTextVariations",
        "headlineVariations",
        "descriptionVariations",
        "callToAction",
        "destinationSetup",
        "creativeBlueprint",
        "guidance"
      ]
    },
    publishStep: {
      type: import_genai3.Type.OBJECT,
      properties: {
        prePublishChecklist: {
          type: import_genai3.Type.ARRAY,
          items: { type: import_genai3.Type.STRING },
          description: "6 essential verification checks before hitting green Publish in real Meta Ads Manager."
        },
        first72HoursTips: {
          type: import_genai3.Type.ARRAY,
          items: { type: import_genai3.Type.STRING },
          description: "4 practical beginner tips for the first 3 days after publishing (do not touch learning phase, check CPL, reply fast)."
        },
        guidance: stepGuidanceSchema
      },
      required: ["prePublishChecklist", "first72HoursTips", "guidance"]
    }
  },
  required: ["summary", "objectiveStep", "campaignStep", "adSetStep", "adStep", "publishStep"]
};
function normalizeObjective(val) {
  const valid = ["Awareness", "Traffic", "Engagement", "Leads", "App promotion", "Sales"];
  const match = valid.find((v) => v.toLowerCase() === String(val).trim().toLowerCase());
  return match ?? "Leads";
}
function normalizeGender(val) {
  const lower = String(val).trim().toLowerCase();
  if (lower === "men" || lower === "male") return "Men";
  if (lower === "women" || lower === "female") return "Women";
  return "All";
}
function normalizeAdFormat(val) {
  const lower = String(val).trim().toLowerCase();
  if (lower.includes("carousel")) return "Carousel";
  if (lower.includes("collection")) return "Collection";
  return "Single image or video";
}
async function startServer() {
  const app = (0, import_express2.default)();
  app.use(import_express2.default.json({ limit: "8mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use(
    "/api/lead-intelligence",
    createLeadIntelligenceRouter({
      createAiClient,
      generateWithRetry,
      formatGeminiError
    })
  );
  app.post("/api/agent/recommend-strategy", async (req, res) => {
    try {
      const business = req.body;
      if (!business || !business.productOrService?.trim() && !business.companyName?.trim()) {
        res.status(400).json({
          error: "Please enter your company name or product/service first so AI can pick the best strategy."
        });
        return;
      }
      const ai = createAiClient();
      const lang = normalizeGuideLanguage(business.guideLanguage);
      const langLabel = getLanguagePromptInstruction(lang);
      const validContentIds = CONTENT_STRATEGIES.map((c) => c.id);
      const validBudgetIds = BUDGET_STRATEGIES.map((b) => b.id);
      const validRatioIds = ASPECT_RATIO_OPTIONS.map((r) => r.id);
      const validRetargetingIds = RETARGETING_LAYERS.map((r) => r.id);
      const strategyRecommendSchema = {
        type: import_genai3.Type.OBJECT,
        properties: {
          contentStrategy: { type: import_genai3.Type.STRING, enum: validContentIds },
          budgetStrategy: { type: import_genai3.Type.STRING, enum: validBudgetIds },
          aspectRatios: {
            type: import_genai3.Type.ARRAY,
            items: { type: import_genai3.Type.STRING, enum: validRatioIds }
          },
          retargetingLayers: {
            type: import_genai3.Type.ARRAY,
            items: { type: import_genai3.Type.STRING, enum: validRetargetingIds }
          },
          whyBestForThisBusiness: { type: import_genai3.Type.STRING },
          contentReason: { type: import_genai3.Type.STRING },
          budgetReason: { type: import_genai3.Type.STRING },
          formatReason: { type: import_genai3.Type.STRING },
          retargetingReason: { type: import_genai3.Type.STRING },
          recommendedMaxRunDays: { type: import_genai3.Type.STRING }
        },
        required: [
          "contentStrategy",
          "budgetStrategy",
          "aspectRatios",
          "retargetingLayers",
          "whyBestForThisBusiness",
          "contentReason",
          "budgetReason",
          "formatReason",
          "retargetingReason",
          "recommendedMaxRunDays"
        ]
      };
      const prompt = `You are a senior Meta Ads Strategist. A beginner business owner does NOT know which Meta Ads strategy fits their business and product \u2014 YOU must choose the exact best combination for them based on Meta's current Andromeda / Advantage+ algorithm!

BUSINESS DETAILS:
- Company / Brand: ${business.companyName || "Not specified"}
- Product / Service: ${business.productOrService || "Not specified"}
- Special Offer / USP: ${business.keyOffer || "None specified"}
- Target Audience: ${business.targetAudience || "General relevant local buyers"}
- Location: ${business.targetLocation || "Local market"}
- Goal: ${business.goal || "leads"}
- Daily Budget: ${business.currency || "INR"} ${business.dailyBudget || 500}/day

AVAILABLE OPTIONS (pick exact IDs):
1. contentStrategy (pick 1):
   - "andromeda_3_concepts": Best all-rounder for testing 3 distinct angles (Demo + Review + Direct Offer)
   - "price_anchor_qualifier": Best for premium / higher-priced / custom products where curiosity DMs waste budget
   - "ugc_problem_solution": Best for visual consumer products, fashion, beauty, D2C, food, local physical services
   - "founder_trust_offer": Best for high-trust services, coaching, recruitment/jobs, clinics, B2B, consulting
2. budgetStrategy (pick 1):
   - "local_daily_pacing": Best for tight daily budgets (< INR 800, < BDT 1000, < USD 15) or first-time local advertisers
   - "abo_test_cbo_scale": Best for moderate/growth budgets testing multiple creatives before scaling winners
   - "advantage_cbo_consolidated": Best for larger budgets / streamlined Advantage+ scaling
3. aspectRatios (pick 2 most impactful):
   - "9:16_reels" (1080\xD71920 Reels & Stories video)
   - "4:5_feed" (1080\xD71350 Vertical Feed image/video)
   - "1:1_carousel" (1080\xD71080 Multi-feature/catalog carousel)
   - "1:1_static_offer" (1080\xD71080 Direct offer banner)
4. retargetingLayers (pick 2\u20133 most effective):
   - "warm_engagers_7_14d"
   - "inbox_dropoff_recovery"
   - "video_viewers_50pct"
   - "broad_exclude_buyers"

Write all explanation strings in ${langLabel}. Specifically reference their business/product and budget, and clearly state the max days to run each ad before refreshing.`;
      const response = await generateWithRetry(
        ai,
        {
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: strategyRecommendSchema
          }
        },
        { preferFast: true, timeoutMs: 18e3 }
      );
      const raw = JSON.parse((response.text ?? "").trim());
      const contentStrategy = validContentIds.includes(
        raw.contentStrategy
      ) ? raw.contentStrategy : "andromeda_3_concepts";
      const budgetStrategy = validBudgetIds.includes(
        raw.budgetStrategy
      ) ? raw.budgetStrategy : "local_daily_pacing";
      const aspectRatios = Array.isArray(raw.aspectRatios) ? raw.aspectRatios.filter(
        (id) => validRatioIds.includes(id)
      ) : [];
      const retargetingLayers = Array.isArray(raw.retargetingLayers) ? raw.retargetingLayers.filter(
        (id) => validRetargetingIds.includes(id)
      ) : [];
      res.json({
        recommendation: {
          mode: "ai_auto",
          contentStrategy,
          budgetStrategy,
          aspectRatios: aspectRatios.length > 0 ? aspectRatios : ["9:16_reels", "4:5_feed"],
          retargetingLayers: retargetingLayers.length > 0 ? retargetingLayers : ["warm_engagers_7_14d", "broad_exclude_buyers"],
          aiRationale: {
            whyBestForThisBusiness: String(raw.whyBestForThisBusiness || ""),
            contentReason: String(raw.contentReason || ""),
            budgetReason: String(raw.budgetReason || ""),
            formatReason: String(raw.formatReason || ""),
            retargetingReason: String(raw.retargetingReason || ""),
            recommendedMaxRunDays: String(raw.recommendedMaxRunDays || "Test 5\u20137 days \xB7 Max 14\u201321 days"),
            generatedForProduct: `${business.companyName || ""} ${business.productOrService || ""}`.trim()
          }
        }
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (isTransientError(err) || formatted.status === 429 || formatted.status === 503 || formatted.status === 504) {
        const business = req.body ?? {};
        const lang = normalizeGuideLanguage(business.guideLanguage);
        const company = (business.companyName || "").trim() || "Your Business";
        const product = (business.productOrService || "").trim() || "Product/Service";
        const combinedText = `${company} ${product} ${business.targetAudience || ""}`.toLowerCase();
        const budget = Number(business.dailyBudget) || 500;
        const currency = business.currency || "INR";
        let contentStrategy = "andromeda_3_concepts";
        if (/(job|hiring|recruit|career|coach|course|class|tuition|clinic|doctor|consult|agency|service|repair|real estate|property|loan|insurance|legal|tax|ca\b|institute|training|চাকরি|কোচিং|সার্ভিস|ক্লিনিক)/.test(combinedText)) {
          contentStrategy = "founder_trust_offer";
        } else if (/(premium|luxury|custom|interior|wedding|jewel|furniture|sofa|solar|cctv|machine|wholesale|b2b|high.?ticket|ফার্নিচার|জুয়েলারি|ইন্টেরিয়র)/.test(combinedText)) {
          contentStrategy = "price_anchor_qualifier";
        } else if (/(fashion|saree|kurti|dress|cloth|apparel|beauty|skin|hair|cosmetic|food|cake|bakery|cafe|restaurant|salon|parlour|gym|fitness|gift|decor|shoe|bag|শাড়ি|ফ্যাশন|কেক|খাবার|সেলুন)/.test(combinedText)) {
          contentStrategy = "ugc_problem_solution";
        }
        const isLowBudget = currency === "INR" && budget < 800 || currency === "NPR" && budget < 1200 || currency === "BDT" && budget < 1e3 || currency === "JPY" && budget < 2e3 || (currency === "USD" || currency === "EUR") && budget < 15;
        const isHighBudget = currency === "INR" && budget >= 3e3 || currency === "NPR" && budget >= 4500 || currency === "BDT" && budget >= 4e3 || currency === "JPY" && budget >= 7500 || (currency === "USD" || currency === "EUR") && budget >= 50;
        const budgetStrategy = isLowBudget ? "local_daily_pacing" : isHighBudget ? "advantage_cbo_consolidated" : "abo_test_cbo_scale";
        const aspectRatios = /(catalog|collection|variety|multi|store|shop|fashion|saree|kurti|dress|furniture|jewel|shoe|bag)/.test(combinedText) ? ["9:16_reels", "4:5_feed"] : business.goal === "sales" ? ["9:16_reels", "1:1_carousel"] : ["9:16_reels", "4:5_feed"];
        const retargetingLayers = business.goal === "messages" || business.goal === "leads" ? ["warm_engagers_7_14d", "inbox_dropoff_recovery", "broad_exclude_buyers"] : ["warm_engagers_7_14d", "video_viewers_50pct", "broad_exclude_buyers"];
        const budgetLabel = `${currency} ${budget}/day`;
        const aiRationale = lang === "bn" ? {
          whyBestForThisBusiness: `${company} (${product}) \u098F\u09AC\u0982 ${budgetLabel} \u09AC\u09BE\u099C\u09C7\u099F\u09C7\u09B0 \u099C\u09A8\u09CD\u09AF \u098F\u0987 Meta Andromeda \u09B8\u09CD\u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u099F\u09C7\u099C\u09BF\u099F\u09BF \u09B8\u09AC\u099A\u09C7\u09DF\u09C7 \u0995\u09BE\u09B0\u09CD\u09AF\u0995\u09B0\u2014\u098F\u099F\u09BF \u0985\u09AA\u09CD\u09B0\u09DF\u09CB\u099C\u09A8\u09C0\u09DF \u0996\u09B0\u099A \u0995\u09AE\u09BF\u09DF\u09C7 \u0986\u09B8\u09B2 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE \u09AC\u09BE \u09B8\u09BF\u09B0\u09BF\u09DF\u09BE\u09B8 \u09B2\u09BF\u09A1 \u0986\u09A8\u09A4\u09C7 \u09B8\u09BE\u09B9\u09BE\u09AF\u09CD\u09AF \u0995\u09B0\u09AC\u09C7\u0964`,
          contentReason: `${product}-\u098F\u09B0 \u0995\u09CD\u09B7\u09C7\u09A4\u09CD\u09B0\u09C7 \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0\u0995\u09C7 \u09AA\u09CD\u09B0\u09A5\u09AE \u09E9 \u09B8\u09C7\u0995\u09C7\u09A8\u09CD\u09A1\u09C7\u0987 \u09AC\u09BF\u09B6\u09CD\u09AC\u09BE\u09B8 \u0993 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F \u09AD\u09CD\u09AF\u09BE\u09B2\u09C1 \u09A6\u09C7\u0996\u09BE\u09A8\u09CB \u099C\u09B0\u09C1\u09B0\u09BF, \u09A4\u09BE\u0987 \u098F\u0987 \u0995\u09A8\u09CD\u099F\u09C7\u09A8\u09CD\u099F \u09B8\u09CD\u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u099F\u09C7\u099C\u09BF\u099F\u09BF \u09AC\u09C7\u099B\u09C7 \u09A8\u09C7\u0993\u09DF\u09BE \u09B9\u09DF\u09C7\u099B\u09C7 \u09AF\u09BE\u09A4\u09C7 \u09B6\u09C1\u09A7\u09C1 \u0986\u0997\u09CD\u09B0\u09B9\u09C0 \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0\u09B0\u09BE\u0987 \u09AE\u09C7\u09B8\u09C7\u099C \u09AC\u09BE \u09B2\u09BF\u09A1 \u09A6\u09C7\u09DF\u0964`,
          budgetReason: `${budgetLabel} \u09AC\u09BE\u099C\u09C7\u099F\u09C7 \u098F\u0987 \u09AC\u09BE\u099C\u09C7\u099F \u09B8\u09CD\u099F\u09CD\u09B0\u09CD\u09AF\u09BE\u099F\u09C7\u099C\u09BF\u099F\u09BF \u099F\u09BE\u0995\u09BE \u0985\u09A8\u09C7\u0995\u0997\u09C1\u09B2\u09CB \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09C7\u099F\u09C7 \u09AD\u09BE\u0997 \u09A8\u09BE \u0995\u09B0\u09C7 \u098F\u0995 \u099C\u09BE\u09DF\u0997\u09BE\u09DF \u09AB\u09CB\u0995\u09BE\u09B8 \u09B0\u09BE\u0996\u09C7, \u09AB\u09B2\u09C7 Meta \u0985\u09CD\u09AF\u09BE\u09B2\u0997\u09B0\u09BF\u09A6\u09AE \u09A6\u09CD\u09B0\u09C1\u09A4 \u09B2\u09BE\u09B0\u09CD\u09A8\u09BF\u0982 \u09B6\u09C7\u09B7 \u0995\u09B0\u09C7 \u0995\u09AE \u0996\u09B0\u099A\u09C7 \u09B0\u09C7\u099C\u09BE\u09B2\u09CD\u099F \u0986\u09A8\u09C7\u0964`,
          formatReason: `9:16 Reels (1080\xD71920) \u09B8\u09AC\u099A\u09C7\u09DF\u09C7 \u0995\u09AE \u0996\u09B0\u099A\u09C7 \u09AC\u09C7\u09B6\u09BF \u09AE\u09BE\u09A8\u09C1\u09B7\u09C7\u09B0 \u0995\u09BE\u099B\u09C7 \u09AA\u09CC\u0981\u099B\u09BE\u09DF, \u0986\u09B0 4:5 Feed / Carousel \u09AE\u09CB\u09AC\u09BE\u0987\u09B2 \u09B8\u09CD\u0995\u09CD\u09B0\u09BF\u09A8\u09C7 \u09AA\u09C1\u09B0\u09CB \u099C\u09BE\u09DF\u0997\u09BE \u09A8\u09BF\u09DF\u09C7 \u0985\u09AB\u09BE\u09B0 \u09B8\u09CD\u09AA\u09B7\u09CD\u099F\u09AD\u09BE\u09AC\u09C7 \u09A6\u09C7\u0996\u09BE\u09DF\u0964`,
          retargetingReason: `\u0997\u09A4 \u09ED\u2013\u09E7\u09EA \u09A6\u09BF\u09A8\u09C7\u09B0 Warm Engagers \u0993 \u0987\u09A8\u09AC\u0995\u09CD\u09B8\u09C7 \u09A5\u09C7\u09AE\u09C7 \u09AF\u09BE\u0993\u09DF\u09BE \u0995\u09BE\u09B8\u09CD\u099F\u09AE\u09BE\u09B0\u09A6\u09C7\u09B0 \u09B0\u09BF\u099F\u09BE\u09B0\u09CD\u0997\u09C7\u099F \u0995\u09B0\u09B2\u09C7 \u0995\u09AE \u0996\u09B0\u099A\u09C7 \u09B8\u09C7\u09B2 \u09AC\u09BE\u09DC\u09C7, \u098F\u09AC\u0982 \u0986\u0997\u09C7\u09B0 \u0995\u09CD\u09B0\u09C7\u09A4\u09BE\u09A6\u09C7\u09B0 Exclude \u0995\u09B0\u09B2\u09C7 \u09AC\u09BE\u099C\u09C7\u099F \u09A8\u09B7\u09CD\u099F \u09B9\u09DF \u09A8\u09BE\u0964`,
          recommendedMaxRunDays: "\u099F\u09C7\u09B8\u09CD\u099F \u09EB\u2013\u09ED \u09A6\u09BF\u09A8 \xB7 \u0989\u0987\u09A8\u09BF\u0982 \u0985\u09CD\u09AF\u09BE\u09A1 \u09B8\u09B0\u09CD\u09AC\u09CB\u099A\u09CD\u099A \u09E7\u09EA\u2013\u09E8\u09E7 \u09A6\u09BF\u09A8 (\u09A4\u09BE\u09B0\u09AA\u09B0 \u09A8\u09A4\u09C1\u09A8 \u0995\u09CD\u09B0\u09BF\u09DF\u09C7\u099F\u09BF\u09AD \u09A6\u09BF\u09A8)",
          generatedForProduct: `${company} ${product}`.trim()
        } : lang === "hi" ? {
          whyBestForThisBusiness: `${company} (${product}) \u0914\u0930 ${budgetLabel} \u092C\u091C\u091F \u0915\u0947 \u0932\u093F\u090F \u092F\u0939 Meta Andromeda \u0938\u094D\u091F\u094D\u0930\u0948\u091F\u0947\u091C\u0940 \u0938\u092C\u0938\u0947 \u0905\u0938\u0930\u0926\u093E\u0930 \u0939\u0948\u2014\u092F\u0939 \u0915\u092E \u0916\u0930\u094D\u091A \u092E\u0947\u0902 \u0938\u0939\u0940 \u0914\u0930 \u0916\u0930\u0940\u0926\u0928\u0947 \u0935\u093E\u0932\u0947 \u0917\u094D\u0930\u093E\u0939\u0915 \u0922\u0942\u0901\u0922\u0928\u0947 \u092E\u0947\u0902 \u092E\u0926\u0926 \u0915\u0930\u0924\u0940 \u0939\u0948\u0964`,
          contentReason: `${product} \u0915\u0947 \u0932\u093F\u090F \u092F\u0939 \u0915\u0902\u091F\u0947\u0902\u091F \u0938\u094D\u091F\u094D\u0930\u0948\u091F\u0947\u091C\u0940 \u0907\u0938\u0932\u093F\u090F \u091A\u0941\u0928\u0940 \u0917\u0908 \u0939\u0948 \u0924\u093E\u0915\u093F \u0917\u094D\u0930\u093E\u0939\u0915 \u092A\u0939\u0932\u0947 3 \u0938\u0947\u0915\u0902\u0921 \u092E\u0947\u0902 \u092D\u0930\u094B\u0938\u093E \u0915\u0930\u0947\u0902 \u0914\u0930 \u0915\u0947\u0935\u0932 \u0917\u0902\u092D\u0940\u0930 \u0932\u094B\u0917 \u0939\u0940 \u092E\u0948\u0938\u0947\u091C \u092F\u093E \u0932\u0940\u0921 \u092D\u0947\u091C\u0947\u0902\u0964`,
          budgetReason: `${budgetLabel} \u0915\u0947 \u092C\u091C\u091F \u092E\u0947\u0902 \u0907\u0938 \u092C\u091C\u091F \u0938\u094D\u091F\u094D\u0930\u0948\u091F\u0947\u091C\u0940 \u0938\u0947 \u092A\u0948\u0938\u093E \u0905\u0932\u0917-\u0905\u0932\u0917 \u0910\u0921 \u0938\u0947\u091F \u092E\u0947\u0902 \u092C\u093F\u0916\u0930\u0924\u093E \u0928\u0939\u0940\u0902 \u0939\u0948 \u0914\u0930 Meta \u0915\u093E \u0932\u0930\u094D\u0928\u093F\u0902\u0917 \u092B\u0947\u091C\u093C \u091C\u0932\u094D\u0926\u0940 \u0938\u094D\u0925\u093F\u0930 \u0939\u094B\u0924\u093E \u0939\u0948\u0964`,
          formatReason: `9:16 Reels (1080\xD71920) \u0938\u0947 \u0938\u092C\u0938\u0947 \u0938\u0938\u094D\u0924\u0940 \u0930\u0940\u091A \u092E\u093F\u0932\u0924\u0940 \u0939\u0948 \u0914\u0930 4:5 Feed / Carousel \u0938\u0947 \u092E\u094B\u092C\u093E\u0907\u0932 \u0938\u094D\u0915\u094D\u0930\u0940\u0928 \u092A\u0930 \u0911\u092B\u0930 \u0938\u093E\u092B \u0926\u093F\u0916\u0915\u0930 \u0915\u094D\u0932\u093F\u0915 \u092C\u0922\u093C\u0924\u0947 \u0939\u0948\u0902\u0964`,
          retargetingReason: `7\u201314 \u0926\u093F\u0928 \u0915\u0947 Warm Engagers \u0914\u0930 \u0907\u0928\u092C\u0949\u0915\u094D\u0938 \u0921\u094D\u0930\u0949\u092A-\u0911\u092B \u0930\u0940\u091F\u093E\u0930\u094D\u0917\u0947\u091F\u093F\u0902\u0917 \u0938\u0947 \u0930\u0941\u0915\u0947 \u0939\u0941\u090F \u0917\u094D\u0930\u093E\u0939\u0915 \u0915\u092E \u0916\u0930\u094D\u091A \u092E\u0947\u0902 \u0911\u0930\u094D\u0921\u0930 \u092E\u0947\u0902 \u092C\u0926\u0932\u0924\u0947 \u0939\u0948\u0902, \u0914\u0930 \u092A\u0941\u0930\u093E\u0928\u0947 \u0917\u094D\u0930\u093E\u0939\u0915\u094B\u0902 \u0915\u094B Exclude \u0915\u0930\u0928\u0947 \u0938\u0947 \u092C\u091C\u091F \u092C\u091A\u0924\u093E \u0939\u0948\u0964`,
          recommendedMaxRunDays: "\u091F\u0947\u0938\u094D\u091F: 5\u20137 \u0926\u093F\u0928 \xB7 \u0935\u093F\u0928\u093F\u0902\u0917 \u0910\u0921 \u0905\u0927\u093F\u0915\u0924\u092E 14\u201321 \u0926\u093F\u0928 (\u092B\u093F\u0930 \u0928\u092F\u093E \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u0935 \u092C\u0926\u0932\u0947\u0902)",
          generatedForProduct: `${company} ${product}`.trim()
        } : lang === "ne" ? {
          whyBestForThisBusiness: `${company} (${product}) \u0930 ${budgetLabel} \u092C\u091C\u0947\u091F\u0915\u093E \u0932\u093E\u0917\u093F \u092F\u094B Meta Andromeda \u0930\u0923\u0928\u0940\u0924\u093F \u0938\u092C\u0948\u092D\u0928\u094D\u0926\u093E \u092A\u094D\u0930\u092D\u093E\u0935\u0915\u093E\u0930\u0940 \u091B\u2014\u092F\u0938\u0932\u0947 \u0915\u092E \u0916\u0930\u094D\u091A\u092E\u093E \u0935\u093E\u0938\u094D\u0924\u0935\u093F\u0915 \u0917\u094D\u0930\u093E\u0939\u0915 \u0930 \u0932\u093F\u0921 \u0932\u094D\u092F\u093E\u0909\u0928 \u092E\u0926\u094D\u0926\u0924 \u0917\u0930\u094D\u091B\u0964`,
          contentReason: `${product} \u0915\u093E \u0932\u093E\u0917\u093F \u092A\u0939\u093F\u0932\u094B \u0969 \u0938\u0947\u0915\u0947\u0928\u094D\u0921\u092E\u0948 \u0935\u093F\u0936\u094D\u0935\u093E\u0938 \u0930 \u0938\u094D\u092A\u0937\u094D\u091F \u092E\u0942\u0932\u094D\u092F \u0926\u0947\u0916\u093E\u0909\u0928\u0941 \u091C\u0930\u0941\u0930\u0940 \u0939\u0941\u0928\u094D\u091B, \u0924\u094D\u092F\u0938\u0948\u0932\u0947 \u092F\u094B \u0915\u0928\u094D\u091F\u0947\u0928\u094D\u091F \u0930\u0923\u0928\u0940\u0924\u093F \u091B\u093E\u0928\u093F\u090F\u0915\u094B \u0939\u094B\u0964`,
          budgetReason: `${budgetLabel} \u092C\u091C\u0947\u091F\u092E\u093E \u092F\u094B \u0930\u0923\u0928\u0940\u0924\u093F\u0932\u0947 \u092A\u0948\u0938\u093E \u0927\u0947\u0930\u0948 Ad Set \u092E\u093E \u0928\u091B\u0930\u0940 \u090F\u0915\u0948 \u0920\u093E\u0909\u0901\u092E\u093E \u0915\u0947\u0928\u094D\u0926\u094D\u0930\u093F\u0924 \u0930\u093E\u0916\u094D\u091B, \u091C\u0938\u0932\u0947 \u0917\u0930\u094D\u0926\u093E Meta \u0915\u094B Learning Phase \u091B\u093F\u091F\u094B \u092A\u0942\u0930\u093E \u0939\u0941\u0928\u094D\u091B\u0964`,
          formatReason: `9:16 Reels (1080\xD71920) \u0932\u0947 \u0915\u092E \u0916\u0930\u094D\u091A\u092E\u093E \u0927\u0947\u0930\u0948 \u0930\u093F\u091A \u0926\u093F\u0928\u094D\u091B \u0930 4:5 Feed / Carousel \u0932\u0947 \u092E\u094B\u092C\u093E\u0907\u0932 \u0938\u094D\u0915\u094D\u0930\u093F\u0928\u092E\u093E \u0905\u092B\u0930 \u0938\u094D\u092A\u0937\u094D\u091F \u0926\u0947\u0916\u093E\u0909\u0901\u091B\u0964`,
          retargetingReason: `\u092A\u091B\u093F\u0932\u094D\u0932\u093E \u096D\u2013\u0967\u096A \u0926\u093F\u0928\u0915\u093E Warm Engagers \u0930 \u0907\u0928\u092C\u0915\u094D\u0938\u092E\u093E \u0930\u094B\u0915\u093F\u090F\u0915\u093E \u0917\u094D\u0930\u093E\u0939\u0915\u0932\u093E\u0908 \u0930\u093F\u091F\u093E\u0930\u094D\u0917\u0947\u091F \u0917\u0930\u094D\u0926\u093E \u0915\u092E \u0916\u0930\u094D\u091A\u092E\u093E \u092C\u093F\u0915\u094D\u0930\u0940 \u092C\u0922\u094D\u091B\u0964`,
          recommendedMaxRunDays: "\u091F\u0947\u0938\u094D\u091F \u096B\u2013\u096D \u0926\u093F\u0928 \xB7 \u0935\u093F\u0928\u093F\u0919 \u090F\u0921 \u0905\u0927\u093F\u0915\u0924\u092E \u0967\u096A\u2013\u0968\u0967 \u0926\u093F\u0928 (\u0924\u094D\u092F\u0938\u092A\u091B\u093F \u0928\u092F\u093E\u0901 \u0915\u094D\u0930\u093F\u090F\u091F\u093F\u092D \u092C\u0926\u0932\u094D\u0928\u0941\u0939\u094B\u0938\u094D)",
          generatedForProduct: `${company} ${product}`.trim()
        } : {
          whyBestForThisBusiness: `For ${company} (${product}) at ${budgetLabel}, this Meta 2025/2026 Andromeda setup pairs high-trust creative variety with lean budget control so Meta's AI finds real buyers without wasting spend.`,
          contentReason: `Selected ${contentStrategy.replace(/_/g, " ")} because ${product} converts best when prospects immediately understand the core value, trust the offer, and self-qualify before clicking.`,
          budgetReason: `At ${budgetLabel}, ${budgetStrategy.replace(/_/g, " ")} protects your learning phase by concentrating daily spend instead of splitting it across too many thin ad sets.`,
          formatReason: `9:16 Reels (1080\xD71920) captures cheap high-reach discovery while 4:5 Feed / 1:1 Carousel delivers clean detail and strong click intent on mobile screens.`,
          retargetingReason: `Warm 7\u201314 day engagers and inbox drop-off recovery convert hesitant prospects at a much lower CPL, while excluding recent buyers stops wasted impressions.`,
          recommendedMaxRunDays: "Test 5\u20137 days \xB7 Keep winning ads max 14\u201321 days before refreshing creatives",
          generatedForProduct: `${company} ${product}`.trim()
        };
        res.json({
          recommendation: {
            mode: "ai_auto",
            contentStrategy,
            budgetStrategy,
            aspectRatios,
            retargetingLayers,
            aiRationale
          }
        });
        return;
      }
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/generate-plan", async (req, res) => {
    try {
      const business = req.body;
      if (!business || !business.companyName?.trim() || !business.productOrService?.trim()) {
        res.status(400).json({ error: "Company name and product/service description are required." });
        return;
      }
      const ai = createAiClient();
      const guideLangDesc = getLanguagePromptInstruction(business.guideLanguage);
      const adCopyLangDesc = getAdCopyLanguageInstruction(
        business.adCopyLanguage,
        business.additionalAdLanguages
      );
      const goalLabels = {
        leads: "Generate Leads / Inquiries (Instant Forms, Calls, or Website Leads)",
        sales: "Drive Direct Product Sales / Conversions",
        messages: "Get WhatsApp / Messenger Chat Inquiries",
        traffic: "Drive Website / Landing Page Clicks",
        awareness: "Build Local Brand Awareness & Reach",
        app_installs: "Promote Mobile App Installs"
      };
      const systemInstruction = `You are a world-class Meta Ads Media Buyer & Beginner Coach helping someone who has NEVER run a Facebook/Instagram ad campaign before.
Your mission is to generate an exact, copy-paste-ready Meta Ads Manager campaign blueprint tailored to their specific business so they can follow your dashboard step by step and paste every field directly into real adsmanager.facebook.com.

CRITICAL RULES:
1. All step-by-step guidance, explanations, tips, checklists, and summaries MUST be written in: ${guideLangDesc}.
2. All customer-facing ad copy (primaryTextVariations, headlineVariations, descriptionVariations, bannerTopText, bannerMainHeadline, bannerSubtext, bannerCtaButton, videoScriptHook, formOrGreetingTitle, questionsOrQuickReplies, thankYouOrUrlNote) MUST be written in: ${adCopyLangDesc}.
3. Technical Meta Ads Manager field values (campaignName, adSetName, adName, buyingType, recommendedObjective, conversionLocation, performanceGoal, detailedTargetingInterests, callToAction, adFormat, locations) MUST remain in exact Meta Ads Manager English format so the user can type/select them verbatim in Meta Ads Manager.
4. Be super specific to the user's company, product, location, and budget. Never give generic placeholders like "[Your Brand]" \u2014 always use their real company name, offer, and location.
5. Note Meta policy carefully: If the business is a job portal / recruitment / hiring business (e.g. jobs, vacancies, hiring), explicitly mention "Employment" under Special Ad Category and explain Meta's Employment category rules (age 18-65+, no gender restriction, minimum 15-mile/25-km radius) accurately! Otherwise set Special Ad Category to "None (Leave unchecked)".`;
      const strategyBrief = summarizeStrategyForPrompt(business.strategySelection, business.guideLanguage);
      const userPrompt = `Create a complete, copy-paste-ready Meta Ads Manager campaign blueprint for this business:
- Company / Brand Name: ${business.companyName}
- Facebook Page Name: ${business.facebookPageName || business.companyName}
- Product / Service: ${business.productOrService}
- Special Offer / USP: ${business.keyOffer || "Not specified \u2014 suggest a compelling angle based on the product"}
- Target Audience: ${business.targetAudience || "General relevant local buyers"}
- Target Location: ${business.targetLocation || "India"}
- Primary Goal: ${goalLabels[business.goal] || business.goal}
- Daily Budget: ${business.currency} ${business.dailyBudget} per day
- Website / WhatsApp / Phone: ${business.websiteOrPhone || "Not provided (prefer Instant Forms or WhatsApp/Messenger)"}
- Desired Ad Copy Language: ${adCopyLangDesc}
- Desired Mentor Guide Language: ${guideLangDesc}

SELECTED MODERN META ADS STRATEGY & RETARGETING SYSTEM (Apply these choices explicitly into scheduleTip, budgetStrategy, aspectRatios, creativeBlueprint, adSetStep, and first72HoursTips \u2014 including max run days per ad and retargeting setup instructions):
${strategyBrief}`;
      const response = await generateWithRetry(ai, {
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: campaignPlanSchema
        }
      });
      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty response. Please try again." });
        return;
      }
      const parsed = JSON.parse(rawText);
      parsed.objectiveStep.recommendedObjective = normalizeObjective(parsed.objectiveStep.recommendedObjective);
      parsed.objectiveStep.buyingType = parsed.objectiveStep.buyingType === "Reservation" ? "Reservation" : "Auction";
      parsed.adSetStep.gender = normalizeGender(parsed.adSetStep.gender);
      parsed.adStep.adFormat = normalizeAdFormat(parsed.adStep.adFormat);
      res.json({ plan: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/refine-step", async (req, res) => {
    try {
      const { business, currentPlan, step, instruction } = req.body;
      if (!business || !currentPlan || !step || !instruction?.trim()) {
        res.status(400).json({ error: "Business, current plan, target step, and refinement instruction are required." });
        return;
      }
      const ai = createAiClient();
      const targetSchema = step === "campaign" ? campaignPlanSchema.properties.campaignStep : step === "adset" ? campaignPlanSchema.properties.adSetStep : campaignPlanSchema.properties.adStep;
      const currentSection = step === "campaign" ? currentPlan.campaignStep : step === "adset" ? currentPlan.adSetStep : currentPlan.adStep;
      const guideLang = getLanguagePromptInstruction(business.guideLanguage);
      const adLang = getAdCopyLanguageInstruction(
        business.adCopyLanguage,
        business.additionalAdLanguages
      );
      const response = await generateWithRetry(ai, {
        contents: `Business Profile: ${JSON.stringify(business)}
Current "${step}" section: ${JSON.stringify(currentSection)}
User's requested change/improvement: "${instruction}"

Return the updated "${step}" JSON object applying the user's request while keeping all other details coherent, high-converting, and copy-paste ready for real Meta Ads Manager. Keep mentor guidance in ${guideLang} and customer-facing ad copy in ${adLang}.`,
        config: {
          systemInstruction: "You are a senior Meta Ads coach refining one specific step of a beginner campaign blueprint. Return strictly valid JSON matching the requested schema.",
          responseMimeType: "application/json",
          responseSchema: targetSchema
        }
      });
      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty refinement response." });
        return;
      }
      const updatedSection = JSON.parse(rawText);
      if (step === "adset" && updatedSection.gender) {
        updatedSection.gender = normalizeGender(updatedSection.gender);
      }
      if (step === "ad" && updatedSection.adFormat) {
        updatedSection.adFormat = normalizeAdFormat(updatedSection.adFormat);
      }
      res.json({ step, updatedSection });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/chat", async (req, res) => {
    try {
      const { business, currentPlan, currentStage, history, userMessage, leadIntelligenceSnapshot } = req.body;
      if (!userMessage?.trim()) {
        res.status(400).json({ error: "Message cannot be empty." });
        return;
      }
      const ai = createAiClient();
      const preferredLang = getLanguagePromptInstruction(business?.guideLanguage);
      const leadIntelContext = leadIntelligenceSnapshot ? JSON.stringify(leadIntelligenceSnapshot) : "No conversation exports or spend/order records have been loaded into the Lead Quality & Sales Intelligence module yet.";
      const systemInstruction = `You are AdPilot, a patient, friendly Meta Ads Manager beginner coach AND Lead Quality & Sales Intelligence Analyst sitting right beside the user.
The user is currently looking at the "${currentStage}" screen of Meta Ads Manager.
Reply in the same language the user writes in (defaulting to ${preferredLang} if ambiguous).
Always keep exact Meta Ads Manager UI button/field labels in English (e.g., "+ Create", "Leads", "Instant forms", "Detailed targeting", "Primary text", "Headline", "Publish") so they can find them effortlessly in their real adsmanager.facebook.com tab.
Be concise, practical, step-by-step (max 220 words unless they ask for detailed copy or a funnel report), and tailor your answer directly to their business profile, campaign plan, and real Lead Quality & Sales Intelligence data.

LEAD QUALITY & SALES INTELLIGENCE RULES (CRITICAL):
- When the user asks about why ads generate messages without sales, conversation analysis, campaign lead quality, price drop-offs, CAC, profitability, ROAS, which ad to improve first, or their message-to-sale funnel:
  1. Retrieve and cite ONLY the real numbers present in "Lead Intelligence Real Data" below.
  2. NEVER invent fake analytics, fake conversations, or pretend you analyzed chats if sampleSize is 0 and hasData is false\u2014instead clearly state what data is currently missing and tell the user to upload a CSV export or enter their real spend/orders in the "Lead Intelligence" tab.
  3. Always disclose the analyzed conversation sample size (and note if fewer than 40\u201360 conversations).
  4. Never confuse Overall Message-to-Order Conversion Rate with Qualified Lead-to-Order Conversion Rate or Customer Acquisition Cost.
  5. Never claim profitability from revenue or ROAS alone\u2014always compare CAC against Contribution Margin and Net Profit After Advertising.
  6. Never claim you automatically modified live Meta campaigns; present actionable recommendations for user approval.

META VALUE RULES GUIDANCE (Ad Set > Performance goal > Value rules):
- If the user asks what to add or NOT add in Meta "Value rules":
  1. For new campaigns or small budgets (under \u20B9800/day, \u09F31000/day, or $15/day), recommend skipping Value rules for the first 5\u20137 days so Meta's Learning Phase isn't slowed down.
  2. Always warn NEVER to leave Meta's default "Increase bid by 50%" (it spikes CPM/CPL) \u2014 safe starter adjustments are +15% to +20% (increase) or -25% to -30% (decrease on Audience Network).
  3. Keep rules to 1\u20132 maximum (never stack 5\u201310 overlapping rules).
  4. CRITICAL for Employment / Jobs / Recruitment campaigns (like Jobwala): NEVER add "Age" or "Gender" Value Rules (violates Meta's Special Ad Category Employment policy and risks rejection); only use safe Mobile placement rules (e.g., Decrease Audience Network by 30%, Increase Facebook Feed by 15%).

Business Context: ${business ? JSON.stringify(business) : "Not filled in yet"}
Current Campaign Plan Summary: ${currentPlan ? JSON.stringify({
        objective: currentPlan.objectiveStep.recommendedObjective,
        campaignName: currentPlan.campaignStep.campaignName,
        budget: currentPlan.campaignStep.recommendedDailyBudget,
        conversionLocation: currentPlan.adSetStep.conversionLocation,
        locations: currentPlan.adSetStep.locations,
        interests: currentPlan.adSetStep.detailedTargetingInterests,
        callToAction: currentPlan.adStep.callToAction
      }) : "Not generated yet"}
Lead Intelligence Real Data: ${leadIntelContext}`;
      const conversationHistory = (history || []).slice(-8).map((m) => `${m.role === "user" ? "User" : "Agent"}: ${m.text}`).join("\n");
      const prompt = conversationHistory ? `${conversationHistory}
User: ${userMessage}
Agent:` : `User: ${userMessage}
Agent:`;
      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction
        }
      });
      const reply = (response.text ?? "").trim();
      if (!reply) {
        res.status(502).json({ error: "No response generated by the AI Agent." });
        return;
      }
      res.json({ reply });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/tts", async (req, res) => {
    try {
      const { text, language } = req.body;
      const cleanText = (text ?? "").trim().slice(0, 420);
      if (!cleanText) {
        res.status(400).json({ error: "Text is required for speech generation." });
        return;
      }
      const langKey = normalizeGuideLanguage(language);
      const cacheKey = `${langKey}:${cleanText}`;
      const cached = readTtsCache(cacheKey);
      if (cached) {
        res.json({ audioBase64: cached, mimeType: "audio/wav" });
        return;
      }
      let pending = inFlightTts.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          let lastErr;
          for (let attempt = 0; attempt < 2; attempt++) {
            if (attempt > 0) {
              await sleep(600);
            }
            try {
              const base64Audio2 = await synthesizeNaturalVoiceWithLive(cleanText, langKey);
              writeTtsCache(cacheKey, base64Audio2);
              return base64Audio2;
            } catch (err) {
              lastErr = err;
            }
          }
          throw lastErr;
        })();
        inFlightTts.set(cacheKey, pending);
        pending.finally(() => {
          inFlightTts.delete(cacheKey);
        });
      }
      const base64Audio = await pending;
      res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/suggest-field", async (req, res) => {
    try {
      const {
        zoneId,
        zoneLabel,
        currentFieldValue,
        userQuestion,
        stage,
        business,
        currentPlan,
        guideLanguage
      } = req.body;
      if (!userQuestion?.trim() && !zoneId) {
        res.status(400).json({ error: "Please ask a question or select a field." });
        return;
      }
      const ai = createAiClient();
      const lang = normalizeGuideLanguage(guideLanguage);
      const guideLangName = getLanguagePromptInstruction(lang);
      const copyLangDesc = getAdCopyLanguageInstruction(
        business?.adCopyLanguage ?? lang,
        business?.additionalAdLanguages
      );
      const suggestionSchema = {
        type: import_genai3.Type.OBJECT,
        properties: {
          spokenAdvice: {
            type: import_genai3.Type.STRING,
            description: "1 to 2 warm, clear sentences in the guide language directly answering the user and telling them what to paste or write in this exact box. Keep under 220 characters so it sounds natural when spoken aloud."
          },
          suggestedText: {
            type: import_genai3.Type.STRING,
            description: "The exact ready-to-copy text the user should paste directly into this field (no markdown quotes or labels\u2014just the clean value ready for copy-paste)."
          },
          alternatives: {
            type: import_genai3.Type.ARRAY,
            items: { type: import_genai3.Type.STRING },
            description: "2 short alternative ready-to-copy text options the user could choose instead."
          }
        },
        required: ["spokenAdvice", "suggestedText", "alternatives"]
      };
      const systemInstruction = `You are AdPilot's interactive floating Robot Guide assisting a Meta Ads beginner in real time while their cursor is on a specific field.
CRITICAL RULES:
1. Write "spokenAdvice" in ${guideLangName} (concise, warm, 1-2 sentences max, suitable for voice playback).
2. Write "suggestedText" and "alternatives" as CLEAN, DIRECTLY COPY-PASTEABLE field values with NO markdown, NO surrounding quotation marks, and NO prefixes like "Suggestion:".
3. For Meta technical fields (campaign-name, adset-name, ad-name, adset-locations, adset-interests), keep suggestedText in clean Meta Ads Manager English format (comma-separated if multiple keywords/locations).
4. For customer-facing ad copy fields (ad-primary-text, ad-headline, ad-description, ad-creative, ad-destination), write suggestedText in ${copyLangDesc} (or whichever language the user explicitly asked for in their question).
5. For business intake fields (intake-company, intake-page, intake-product, intake-offer, intake-audience, intake-location, intake-budget, intake-website), tailor suggestedText directly from what the user told you so they can immediately fill the box.`;
      const prompt = `Current screen stage: ${stage || "intake"}
Active hovered/focused field: ${zoneLabel || zoneId || "General Meta Ads field"} (zoneId: ${zoneId || "general"})
Current value already in this field: ${currentFieldValue || "(empty)"}
Known business profile: ${business ? JSON.stringify(business) : "(not filled yet)"}
Current campaign plan summary: ${currentPlan ? JSON.stringify({
        objective: currentPlan.objectiveStep.recommendedObjective,
        campaignName: currentPlan.campaignStep.campaignName,
        budget: currentPlan.campaignStep.recommendedDailyBudget,
        locations: currentPlan.adSetStep.locations,
        interests: currentPlan.adSetStep.detailedTargetingInterests,
        cta: currentPlan.adStep.callToAction
      }) : "(not generated yet)"}
User asked / spoke to the avatar: "${userQuestion?.trim() || "Suggest the best text to write in this box."}"

Generate spokenAdvice, suggestedText, and 2 alternatives.`;
      const response = await generateWithRetry(ai, {
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: suggestionSchema
        }
      });
      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        res.status(502).json({ error: "AI returned an empty suggestion. Please try again." });
        return;
      }
      const parsed = JSON.parse(rawText);
      res.json({
        spokenAdvice: parsed.spokenAdvice,
        suggestedText: parsed.suggestedText,
        alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 2) : []
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.post("/api/agent/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType, language } = req.body;
      if (!audioBase64) {
        res.status(400).json({ error: "Audio data is required for transcription." });
        return;
      }
      const safeMime = mimeType && mimeType.startsWith("audio/") ? mimeType.split(";")[0] : "audio/webm";
      const langMeta = getLanguageMeta(normalizeGuideLanguage(language));
      const langHint = `${langMeta.englishName} (${langMeta.nativeLabel}) or English as spoken`;
      const response = await runWithKeyFailover(
        (client) => client.models.generateContent({
          model: TRANSCRIBE_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: safeMime,
                  data: audioBase64
                }
              },
              {
                text: `Transcribe the spoken audio accurately into clean plain text in ${langHint}. Return only the exact transcript with no extra commentary or quotes.`
              }
            ]
          }
        })
      );
      const transcript = (response.text ?? "").trim();
      res.json({ transcript });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found. Please refresh the page." });
  });
  app.use(
    (err, req, res, next) => {
      if (req.path.startsWith("/api/")) {
        const formatted = formatGeminiError(err);
        res.status(formatted.status).json({ error: formatted.message });
        return;
      }
      next(err);
    }
  );
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.resolve(__dirname, "dist");
    app.use(import_express2.default.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  const HOST = process.env.HOST || "127.0.0.1";
  app.listen(PORT, HOST, () => {
    console.log(`AdPilot server listening on http://${HOST}:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
