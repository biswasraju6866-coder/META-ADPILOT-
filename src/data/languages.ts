import type { AdCopyLanguage, GuideLanguage } from '../types/campaign';

export type LanguageGroup = 'foreign' | 'indian';

export interface LanguageOption {
  id: GuideLanguage;
  nativeLabel: string;
  englishName: string;
  shortCode: string;
  group: LanguageGroup;
  speechLocale: string;
  promptInstruction: string;
  ttsInstruction: string;
  adCopyInstruction: string;
}

export const DEFAULT_GUIDE_LANGUAGE: GuideLanguage = 'en';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  // Foreign / International Languages (English is ALWAYS first & default)
  {
    id: 'en',
    nativeLabel: 'English',
    englishName: 'English',
    shortCode: 'EN',
    group: 'foreign',
    speechLocale: 'en-US',
    promptInstruction: 'clear, simple, beginner-friendly English',
    ttsInstruction: 'clear, friendly, natural English',
    adCopyInstruction: 'clear, high-converting English',
  },
  {
    id: 'es',
    nativeLabel: 'Español',
    englishName: 'Spanish',
    shortCode: 'ES',
    group: 'foreign',
    speechLocale: 'es-ES',
    promptInstruction: 'clear, warm, beginner-friendly Spanish (Español)',
    ttsInstruction: 'warm, natural Spanish',
    adCopyInstruction: 'persuasive, natural Spanish (Español)',
  },
  {
    id: 'fr',
    nativeLabel: 'Français',
    englishName: 'French',
    shortCode: 'FR',
    group: 'foreign',
    speechLocale: 'fr-FR',
    promptInstruction: 'clear, natural, beginner-friendly French (Français)',
    ttsInstruction: 'warm, natural French',
    adCopyInstruction: 'persuasive, natural French (Français)',
  },
  {
    id: 'ja',
    nativeLabel: '日本語',
    englishName: 'Japanese',
    shortCode: 'JA',
    group: 'foreign',
    speechLocale: 'ja-JP',
    promptInstruction: 'clear, polite, beginner-friendly Japanese (日本語)',
    ttsInstruction: 'polite, natural Japanese',
    adCopyInstruction: 'persuasive, natural Japanese (日本語)',
  },
  {
    id: 'zh',
    nativeLabel: '中文',
    englishName: 'Chinese',
    shortCode: 'ZH',
    group: 'foreign',
    speechLocale: 'zh-CN',
    promptInstruction: 'clear, natural, beginner-friendly Simplified Chinese (简体中文)',
    ttsInstruction: 'clear, natural Mandarin Chinese',
    adCopyInstruction: 'persuasive, natural Simplified Chinese (简体中文)',
  },
  {
    id: 'de',
    nativeLabel: 'Deutsch',
    englishName: 'German',
    shortCode: 'DE',
    group: 'foreign',
    speechLocale: 'de-DE',
    promptInstruction: 'clear, natural, beginner-friendly German (Deutsch)',
    ttsInstruction: 'clear, natural German',
    adCopyInstruction: 'persuasive, natural German (Deutsch)',
  },
  {
    id: 'ar',
    nativeLabel: 'العربية',
    englishName: 'Arabic',
    shortCode: 'AR',
    group: 'foreign',
    speechLocale: 'ar-SA',
    promptInstruction: 'clear, natural, beginner-friendly Modern Standard Arabic (العربية)',
    ttsInstruction: 'clear, natural Arabic',
    adCopyInstruction: 'persuasive, natural Arabic (العربية)',
  },

  // Indian & South Asian Languages (including Nepali)
  {
    id: 'ne',
    nativeLabel: 'नेपाली',
    englishName: 'Nepali',
    shortCode: 'NE',
    group: 'indian',
    speechLocale: 'ne-NP',
    promptInstruction:
      'warm, simple, beginner-friendly Nepali (नेपाली in Devanagari script, keeping official Meta Ads button names like Leads, Campaign, Ad Set, Publish in English)',
    ttsInstruction: 'warm, natural spoken Nepali (नेपाली)',
    adCopyInstruction: 'natural, high-converting Nepali (नेपाली in Devanagari script)',
  },
  {
    id: 'bn',
    nativeLabel: 'বাংলা',
    englishName: 'Bengali',
    shortCode: 'BN',
    group: 'indian',
    speechLocale: 'bn-IN',
    promptInstruction:
      'warm, simple, beginner-friendly Bengali (বাংলা in Bengali script, keeping official Meta Ads UI labels like Leads, Campaign, Ad Set, Publish in English)',
    ttsInstruction: 'warm, natural spoken Bengali (বাংলা)',
    adCopyInstruction: 'natural, high-converting Bengali (বাংলা in Bengali script)',
  },
  {
    id: 'hi',
    nativeLabel: 'हिन्दी',
    englishName: 'Hindi',
    shortCode: 'HI',
    group: 'indian',
    speechLocale: 'hi-IN',
    promptInstruction:
      'warm, simple, beginner-friendly Hindi (हिन्दी in Devanagari script, keeping official Meta Ads UI labels in English)',
    ttsInstruction: 'warm, natural spoken Hindi (हिन्दी)',
    adCopyInstruction: 'natural, high-converting Hindi (हिन्दी in Devanagari script)',
  },
  {
    id: 'ta',
    nativeLabel: 'தமிழ்',
    englishName: 'Tamil',
    shortCode: 'TA',
    group: 'indian',
    speechLocale: 'ta-IN',
    promptInstruction:
      'warm, simple, beginner-friendly Tamil (தமிழ் in Tamil script, keeping official Meta Ads UI labels in English)',
    ttsInstruction: 'warm, natural spoken Tamil (தமிழ்)',
    adCopyInstruction: 'natural, high-converting Tamil (தமிழ் in Tamil script)',
  },
  {
    id: 'te',
    nativeLabel: 'తెలుగు',
    englishName: 'Telugu',
    shortCode: 'TE',
    group: 'indian',
    speechLocale: 'te-IN',
    promptInstruction:
      'warm, simple, beginner-friendly Telugu (తెలుగు in Telugu script, keeping official Meta Ads UI labels in English)',
    ttsInstruction: 'warm, natural spoken Telugu (తెలుగు)',
    adCopyInstruction: 'natural, high-converting Telugu (తెలుగు in Telugu script)',
  },
  {
    id: 'mr',
    nativeLabel: 'मराठी',
    englishName: 'Marathi',
    shortCode: 'MR',
    group: 'indian',
    speechLocale: 'mr-IN',
    promptInstruction:
      'warm, simple, beginner-friendly Marathi (मराठी in Devanagari script, keeping official Meta Ads UI labels in English)',
    ttsInstruction: 'warm, natural spoken Marathi (मराठी)',
    adCopyInstruction: 'natural, high-converting Marathi (मराठी in Devanagari script)',
  },
];

export const FOREIGN_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.group === 'foreign');
export const INDIAN_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.group === 'indian');

const LANGUAGE_MAP = new Map<GuideLanguage, LanguageOption>(
  SUPPORTED_LANGUAGES.map((l) => [l.id, l])
);

export function normalizeGuideLanguage(value: unknown): GuideLanguage {
  if (typeof value === 'string' && LANGUAGE_MAP.has(value as GuideLanguage)) {
    return value as GuideLanguage;
  }
  return DEFAULT_GUIDE_LANGUAGE;
}

export function getLanguageMeta(lang: GuideLanguage): LanguageOption {
  return LANGUAGE_MAP.get(lang) ?? SUPPORTED_LANGUAGES[0];
}

export function getSpeechLocale(lang: GuideLanguage): string {
  return getLanguageMeta(lang).speechLocale;
}

export function getLanguagePromptInstruction(lang: unknown): string {
  return getLanguageMeta(normalizeGuideLanguage(lang)).promptInstruction;
}

export function getTtsLanguageInstruction(lang: unknown): string {
  return getLanguageMeta(normalizeGuideLanguage(lang)).ttsInstruction;
}

export function getAdCopyLanguageInstruction(
  adCopyLang: AdCopyLanguage | string | undefined,
  additionalLanguages?: GuideLanguage[]
): string {
  const extras = (additionalLanguages ?? [])
    .map((l) => normalizeGuideLanguage(l))
    .filter((l) => l !== adCopyLang);

  const primaryDesc =
    adCopyLang === 'bilingual'
      ? 'Bilingual mix (primary local language combined with crisp English hooks and CTAs)'
      : getLanguageMeta(normalizeGuideLanguage(adCopyLang)).adCopyInstruction;

  if (extras.length === 0) {
    return primaryDesc;
  }

  const extraNames = extras
    .map((id) => {
      const m = getLanguageMeta(id);
      return `${m.englishName} (${m.nativeLabel})`;
    })
    .join(', ');

  return `${primaryDesc}, AND also provide multilingual ad variations covering: ${extraNames} (label each variation clearly with its language name)`;
}

/**
 * Targeted UI translations for Nepali, Indian, and Foreign languages beyond BN/HI/EN
 * so switching the language selector immediately updates core interface copy.
 */
export const CORE_UI_TRANSLATIONS: Partial<Record<GuideLanguage, Record<string, string>>> = {
  ne: {
    'Business Brief': 'व्यवसाय विवरण',
    'Lead Intelligence': 'लिड इन्टेलिजेन्स',
    'Coach': 'कोच',
    'Brief': 'विवरण',
    'Step-by-step Meta Ads Coach for Beginners': 'सुरुवात गर्नेहरूका लागि चरणबद्ध Meta Ads गाइड',
    'Tell the Agent about your business first': 'पहिले आफ्नो व्यवसायको बारेमा एजेन्टलाई बताउनुहोस्',
    'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.':
      'आफ्नो कम्पनी, उत्पादन, दर्शक र स्थान लेख्नुहोस्। एजेन्टले वास्तविक Meta Ads Manager जस्तै सम्पूर्ण चरणहरू तयार पार्नेछ—जहाँबाट कपी गरेर सिधै Meta Ads मा पेस्ट गर्न सक्नुहुन्छ।',
    'Quick-fill with a realistic business example:': 'डेमो उदाहरणबाट छिटो सुरु गर्नुहोस् (१ क्लिकमा फारम भरिनेछ):',
    'Company / Brand Name *': 'कम्पनी वा ब्रान्डको नाम *',
    'Facebook Page Name': 'फेसबुक पेजको नाम',
    'What product or service do you offer? *': 'तपाईं कुन उत्पादन वा सेवा दिनुहुन्छ? *',
    'Special Offer / Unique Selling Point (Optional)': 'विशेष अफर / छुट (वैकल्पिक)',
    'Who is your target audience?': 'तपाईंका लक्षित ग्राहक (Audience) को हुन्?',
    'Target Location (City / Region)': 'लक्षित स्थान (शहर / क्षेत्र)',
    'What is your main goal for this ad?': 'यो विज्ञापनबाट तपाईंको मुख्य लक्ष्य के हो?',
    'Daily Budget': 'दैनिक बजेट (Daily Budget)',
    'Website URL or WhatsApp / Phone (Optional)': 'वेबसाइट लिङ्क वा WhatsApp / फोन (वैकल्पिक)',
    'Language for generated Ad Copy (Primary Text & Headline)': 'विज्ञापनको भाषा (Primary Text र Headline) छान्नुहोस्',
    'AI-Selected Meta Algorithm Strategy & Retargeting System': 'AI ले छानेको Meta एल्गोरिदम रणनीति र रिटार्गेटिङ प्रणाली',
    'Build My Meta Ads Step-by-Step Plan': 'मेरो Meta Ads योजना तयार पार्नुहोस्',
    'AI Ads Coach': 'AI विज्ञापन कोच',
    'Coach is typing...': 'एजेन्टले उत्तर लेख्दैछ...',
    'Update': 'अपडेट',
    'How it works': 'यसले कसरी काम गर्छ',
    'What TO add': 'यहाँ के थप्ने',
    'What NOT to add': 'के नथप्ने',
    'What TO add here': 'यहाँ के थप्नुपर्छ',
    'Auto-fill Safe Rules': 'सुरक्षित नियम भर्नुहोस्',
    'Reset blank': 'खाली रिसेट',
  },
  es: {
    'Business Brief': 'Resumen del Negocio',
    'Lead Intelligence': 'Inteligencia de Leads',
    'Coach': 'Guía',
    'Brief': 'Resumen',
    'Step-by-step Meta Ads Coach for Beginners': 'Guía paso a paso de Meta Ads para principiantes',
    'Tell the Agent about your business first': 'Cuéntale primero al Agente sobre tu negocio',
    'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.':
      'Comparte tu empresa, producto, audiencia y ubicación. El Agente creará un recorrido completo de Meta Ads Manager listo para copiar y pegar.',
    'Quick-fill with a realistic business example:': 'Rellena rápido con un ejemplo real:',
    'Company / Brand Name *': 'Nombre de empresa o marca *',
    'Facebook Page Name': 'Nombre de la página de Facebook',
    'What product or service do you offer? *': '¿Qué producto o servicio ofreces? *',
    'Special Offer / Unique Selling Point (Optional)': 'Oferta especial / Ventaja (Opcional)',
    'Who is your target audience?': '¿Quién es tu público objetivo?',
    'Target Location (City / Region)': 'Ubicación objetivo (Ciudad / Región)',
    'What is your main goal for this ad?': '¿Cuál es el objetivo principal de este anuncio?',
    'Daily Budget': 'Presupuesto diario',
    'Website URL or WhatsApp / Phone (Optional)': 'Sitio web o WhatsApp / Teléfono (Opcional)',
    'Language for generated Ad Copy (Primary Text & Headline)': 'Idioma para el texto del anuncio',
    'AI-Selected Meta Algorithm Strategy & Retargeting System': 'Estrategia Meta y Retargeting elegida por IA',
    'Build My Meta Ads Step-by-Step Plan': 'Crear mi plan paso a paso de Meta Ads',
    'AI Ads Coach': 'Coach de Meta Ads IA',
    'Coach is typing...': 'El coach está escribiendo...',
    'Update': 'Actualizar',
    'What TO add': 'Qué añadir',
    'What NOT to add': 'Qué NO añadir',
  },
  fr: {
    'Business Brief': 'Profil Entreprise',
    'Lead Intelligence': 'Intelligence Leads',
    'Coach': 'Coach',
    'Brief': 'Profil',
    'Step-by-step Meta Ads Coach for Beginners': 'Guide Meta Ads étape par étape pour débutants',
    'Tell the Agent about your business first': 'Parlez d’abord de votre entreprise à l’Agent',
    'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.':
      'Indiquez votre entreprise, produit, audience et zone. L’Agent construira un guide Meta Ads Manager complet prêt à copier.',
    'Quick-fill with a realistic business example:': 'Remplir rapidement avec un exemple :',
    'Company / Brand Name *': 'Nom de l’entreprise / marque *',
    'Facebook Page Name': 'Nom de la page Facebook',
    'What product or service do you offer? *': 'Quel produit ou service proposez-vous ? *',
    'Special Offer / Unique Selling Point (Optional)': 'Offre spéciale (Optionnel)',
    'Who is your target audience?': 'Quelle est votre audience cible ?',
    'Target Location (City / Region)': 'Zone géographique cible',
    'What is your main goal for this ad?': 'Quel est l’objectif principal de votre pub ?',
    'Daily Budget': 'Budget quotidien',
    'Website URL or WhatsApp / Phone (Optional)': 'Site web ou WhatsApp / Téléphone (Optionnel)',
    'Language for generated Ad Copy (Primary Text & Headline)': 'Langue du texte publicitaire',
    'AI-Selected Meta Algorithm Strategy & Retargeting System': 'Stratégie Meta & Retargeting sélectionnée par IA',
    'Build My Meta Ads Step-by-Step Plan': 'Créer mon plan Meta Ads étape par étape',
    'AI Ads Coach': 'Coach Meta Ads IA',
    'Coach is typing...': 'Le coach écrit...',
    'Update': 'Mettre à jour',
    'What TO add': 'À ajouter',
    'What NOT to add': 'À éviter',
  },
  ja: {
    'Business Brief': 'ビジネス情報',
    'Lead Intelligence': 'リード分析',
    'Coach': 'コーチ',
    'Brief': '概要',
    'Step-by-step Meta Ads Coach for Beginners': '初心者向けステップバイステップ Meta広告ガイド',
    'Tell the Agent about your business first': 'まずあなたのビジネスについて教えてください',
    'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.':
      '会社名、商品・サービス、ターゲット、地域を入力すると、Meta広告マネージャーの完全な設定ガイドと広告コピーを自動生成します。',
    'Quick-fill with a realistic business example:': 'サンプル例で1クリック入力：',
    'Company / Brand Name *': '会社名・ブランド名 *',
    'Facebook Page Name': 'Facebookページ名',
    'What product or service do you offer? *': '提供する商品・サービス内容 *',
    'Special Offer / Unique Selling Point (Optional)': '特典・キャンペーン（任意）',
    'Who is your target audience?': 'ターゲット顧客層',
    'Target Location (City / Region)': '配信エリア（都市・地域）',
    'What is your main goal for this ad?': 'この広告の主な目的は？',
    'Daily Budget': '1日の予算',
    'Website URL or WhatsApp / Phone (Optional)': 'WebサイトURLまたは連絡先（任意）',
    'Language for generated Ad Copy (Primary Text & Headline)': '広告コピーの言語（本文・見出し）',
    'AI-Selected Meta Algorithm Strategy & Retargeting System': 'AI選定 Metaアルゴリズム戦略＆リターゲティング',
    'Build My Meta Ads Step-by-Step Plan': 'Meta広告プランを作成する',
    'AI Ads Coach': 'AI広告コーチ',
    'Coach is typing...': '入力中...',
    'Update': '更新',
    'What TO add': '追加すべき設定',
    'What NOT to add': '避けるべき設定',
  },
  zh: {
    'Business Brief': '业务信息',
    'Lead Intelligence': '线索智能分析',
    'Coach': '指导',
    'Brief': '简介',
    'Step-by-step Meta Ads Coach for Beginners': '新手分步 Meta 广告智能导师',
    'Tell the Agent about your business first': '先向智能助手介绍您的业务',
    'Share your company, product, audience, and location. The Agent will build a complete Meta Ads Manager walkthrough with ready-to-copy campaign names, targeting keywords, ad copy, and creative blueprints.':
      '填写公司、产品、受众与地区，助手将生成完整的 Meta 广告后台分步指南与可直接复制的文案。',
    'Quick-fill with a realistic business example:': '使用真实示例一键填充：',
    'Company / Brand Name *': '公司 / 品牌名称 *',
    'Facebook Page Name': 'Facebook 主页名称',
    'What product or service do you offer? *': '您提供什么产品或服务？ *',
    'Special Offer / Unique Selling Point (Optional)': '优惠活动 / 核心卖点（选填）',
    'Who is your target audience?': '目标客户是谁？',
    'Target Location (City / Region)': '投放地区（城市 / 区域）',
    'What is your main goal for this ad?': '本次广告的主要目标是？',
    'Daily Budget': '每日预算',
    'Website URL or WhatsApp / Phone (Optional)': '网站链接或 WhatsApp / 电话（选填）',
    'Language for generated Ad Copy (Primary Text & Headline)': '广告文案语言（正文与标题）',
    'AI-Selected Meta Algorithm Strategy & Retargeting System': 'AI 智能推荐 Meta 算法策略与再营销体系',
    'Build My Meta Ads Step-by-Step Plan': '生成我的 Meta 广告分步方案',
    'AI Ads Coach': 'AI 广告导师',
    'Coach is typing...': '助手正在输入...',
    'Update': '更新',
    'What TO add': '建议添加',
    'What NOT to add': '请勿添加',
  },
  ta: {
    'Business Brief': 'வணிக விவரம்',
    'Lead Intelligence': 'லீட் நுண்ணறிவு',
    'Coach': 'வழிகாட்டி',
    'Step-by-step Meta Ads Coach for Beginners': 'புதியவர்களுக்கான படிப்படியான Meta விளம்பர வழிகாட்டி',
    'Tell the Agent about your business first': 'முதலில் உங்கள் வணிகத்தைப் பற்றி கூறுங்கள்',
    'Company / Brand Name *': 'நிறுவனம் / பிராண்ட் பெயர் *',
    'Daily Budget': 'தினசரி பட்ஜெட்',
    'Build My Meta Ads Step-by-Step Plan': 'எனது Meta விளம்பரத் திட்டத்தை உருவாக்கு',
    'AI Ads Coach': 'AI விளம்பர வழிகாட்டி',
  },
  te: {
    'Business Brief': 'వ్యాపార వివరాలు',
    'Lead Intelligence': 'లీడ్ ఇంటెలిజెన్స్',
    'Coach': 'గైడ్',
    'Step-by-step Meta Ads Coach for Beginners': 'కొత్తవారి కోసం స్టెప్-బై-స్టెప్ Meta Ads గైడ్',
    'Tell the Agent about your business first': 'ముందుగా మీ వ్యాపారం గురించి చెప్పండి',
    'Company / Brand Name *': 'కంపెనీ / బ్రాండ్ పేరు *',
    'Daily Budget': 'రోజువారీ బడ్జెట్',
    'Build My Meta Ads Step-by-Step Plan': 'నా Meta Ads ప్లాన్ రూపొందించండి',
    'AI Ads Coach': 'AI Ads కోచ్',
  },
  mr: {
    'Business Brief': 'व्यवसाय माहिती',
    'Lead Intelligence': 'लीड इंटेलिजन्स',
    'Coach': 'मार्गदर्शक',
    'Step-by-step Meta Ads Coach for Beginners': 'नवीन लोकांसाठी टप्प्याटप्प्याने Meta Ads मार्गदर्शक',
    'Tell the Agent about your business first': 'आधी तुमच्या व्यवसायाबद्दल एजंटला सांगा',
    'Company / Brand Name *': 'कंपनी / ब्रँडचे नाव *',
    'Daily Budget': 'दैनिक बजेट',
    'Build My Meta Ads Step-by-Step Plan': 'माझा Meta Ads प्लॅन तयार करा',
    'AI Ads Coach': 'AI जाहिरात कोच',
  },
  de: {
    'Business Brief': 'Unternehmensprofil',
    'Lead Intelligence': 'Lead-Intelligenz',
    'Coach': 'Coach',
    'Step-by-step Meta Ads Coach for Beginners': 'Schritt-für-Schritt Meta Ads Coach für Einsteiger',
    'Tell the Agent about your business first': 'Erzähle dem Agenten zuerst von deinem Unternehmen',
    'Company / Brand Name *': 'Firmen- / Markenname *',
    'Daily Budget': 'Tagesbudget',
    'Build My Meta Ads Step-by-Step Plan': 'Meinen Meta Ads Plan erstellen',
    'AI Ads Coach': 'KI Ads Coach',
  },
  ar: {
    'Business Brief': 'ملف النشاط التجاري',
    'Lead Intelligence': 'تحليل العملاء المحتملين',
    'Coach': 'المدرب',
    'Step-by-step Meta Ads Coach for Beginners': 'دليل إعلانات ميتا خطوة بخطوة للمبتدئين',
    'Tell the Agent about your business first': 'أخبر الوكيل أولاً عن نشاطك التجاري',
    'Company / Brand Name *': 'اسم الشركة / العلامة التجارية *',
    'Daily Budget': 'الميزانية اليومية',
    'Build My Meta Ads Step-by-Step Plan': 'أنشئ خطة إعلانات ميتا الخاصة بي',
    'AI Ads Coach': 'مدرب إعلانات ميتا الذكي',
  },
};
