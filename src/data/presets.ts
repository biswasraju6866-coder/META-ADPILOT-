import type { BusinessProfile, GuideLanguage, MetaObjectiveId } from '../types/campaign';
import { CORE_UI_TRANSLATIONS } from './languages';

export function tr(lang: GuideLanguage, bn: string, hi: string, en: string): string {
  if (lang === 'bn') return bn;
  if (lang === 'hi') return hi;
  if (lang === 'en') return en;
  return CORE_UI_TRANSLATIONS[lang]?.[en] ?? en;
}

export interface BusinessPreset {
  id: string;
  labelBn: string;
  labelHi: string;
  labelEn: string;
  subtitleBn: string;
  subtitleHi: string;
  subtitleEn: string;
  profile: BusinessProfile;
}

export const BUSINESS_PRESETS: BusinessPreset[] = [
  {
    id: 'biswaz_modular',
    labelBn: 'মডুলার কিচেন ডিজাইন ও ইনস্টলেশন (BISWAZ Modular)',
    labelHi: 'मॉड्यूलर किचन डिज़ाइन और इंस्टॉलेशन (BISWAZ Modular)',
    labelEn: 'Modular Kitchen Design & Installation (BISWAZ Modular)',
    subtitleBn: 'কাস্টমাইজড Plywood, Block Board ও Aluminium Kitchen · EMI ও Free Google Meet',
    subtitleHi: 'कस्टमाइज्ड Plywood, Block Board और Aluminium किचन · EMI व Free Google Meet',
    subtitleEn: 'Customized Plywood, Block Board & Aluminium Kitchens · Appliances · EMI · Free Google Meet',
    profile: {
      companyName: 'BISWAZ Modular',
      facebookPageName: 'BISWAZ Modular',
      productOrService:
        'Customized Modular Kitchens (Standard Plywood, Century Ply, Block Board, STMFR/SMR Plywood, Aluminium, Acrylic Sunmica/Panel), Wardrobes, TV Units & Bespoke Full-Home Interiors, 3D Design & Video Presentation, Chimney, Hob & Water Purifier Complete Packages.',
      keyOffer:
        'Free Google Meet Kitchen Design Consultation + EMI Facilities on Eligible Packages (₹5,000 minimum booking token adjusted against advance) · Call/WhatsApp: +91 70015 37834',
      targetAudience:
        'Homeowners, new flat buyers, and families aged 26–55 planning a new modular kitchen, wardrobe, TV unit, or home interior renovation',
      targetLocation: 'Kolkata, West Bengal & Nearby Areas',
      goal: 'messages',
      dailyBudget: 500,
      currency: 'INR',
      websiteOrPhone: 'https://biswaz-modular.vercel.app/',
      adCopyLanguage: 'bilingual',
      guideLanguage: 'bn',
    },
  },
  {
    id: 'jobwala',
    labelBn: 'জব পোর্টাল / রিক্রুটমেন্ট (জবওয়ালা)',
    labelHi: 'जॉब पोर्टल / रिक्रूटमेंट (Jobwala)',
    labelEn: 'Job Portal / Recruitment (Jobwala)',
    subtitleBn: 'চাকরি প্রার্থীদের জন্য লিড ক্যাম্পেইন — কলকাতা ও পশ্চিমবঙ্গ',
    subtitleHi: 'नौकरी खोजने वालों के लिए लीड कैंपेन — कोलकाता व भारत',
    subtitleEn: 'Lead generation campaign for job seekers — Kolkata & West Bengal',
    profile: {
      companyName: 'Jobwala',
      facebookPageName: 'Jobwala Official',
      productOrService:
        'Free job alerts and direct interview placement support for private company, banking, back-office, and sales roles.',
      keyOffer: '100% Free Registration + Direct Interview Call Within 7 Days',
      targetAudience: 'Graduates, freshers, and job seekers aged 18 to 35',
      targetLocation: 'Kolkata, Howrah, Hooghly, North 24 Parganas, West Bengal',
      goal: 'leads',
      dailyBudget: 400,
      currency: 'INR',
      websiteOrPhone: 'WhatsApp & Instant Form',
      adCopyLanguage: 'en',
      guideLanguage: 'en',
    },
  },
  {
    id: 'fashion_boutique',
    labelBn: 'অনলাইন শাড়ি ও বুটিক স্টোর',
    labelHi: 'ऑनलाइन साड़ी और बुटीक स्टोर',
    labelEn: 'Online Ethnic Boutique & Fashion',
    subtitleBn: 'হোয়াটসঅ্যাপ ও ওয়েবসাইট সেলস — কলকাতা ও প্যান ইন্ডিয়া',
    subtitleHi: 'डायरेक्ट सेल्स और व्हाट्सऐप ऑर्डर — दिल्ली, जयपुर व कोलकाता',
    subtitleEn: 'Direct sales & WhatsApp orders — India & South Asia',
    profile: {
      companyName: 'Aranyak Handloom',
      facebookPageName: 'Aranyak Handloom Boutique',
      productOrService:
        'Handloom cotton, Jamdani & festive silk sarees with Cash on Delivery across India & Nepal.',
      keyOffer: 'Flat 15% OFF on First Order + Free Home Delivery',
      targetAudience: 'Women aged 24–48, working professionals, homemakers & ethnic fashion buyers',
      targetLocation: 'Kolkata, Delhi NCR, Mumbai, Kathmandu',
      goal: 'sales',
      dailyBudget: 600,
      currency: 'INR',
      websiteOrPhone: 'https://aranyakhandloom.example.com',
      adCopyLanguage: 'en',
      guideLanguage: 'en',
    },
  },
  {
    id: 'coaching_academy',
    labelBn: 'কোচিং / স্কিল ডেভেলপমেন্ট ইনস্টিটিউট',
    labelHi: 'कोचिंग / स्किल डेवलपमेंट एकेडमी',
    labelEn: 'Skill & Coaching Academy',
    subtitleBn: 'ফ্রি ডেমো ক্লাস ও কোর্স ভর্তি — অনলাইন ও লোকাল',
    subtitleHi: 'फ्री डेमो क्लास और कोर्स एडमिशन — ऑनलाइन व लोकल',
    subtitleEn: 'Free demo class bookings & student enrollment',
    profile: {
      companyName: 'SkillBridge Academy',
      facebookPageName: 'SkillBridge Digital Academy',
      productOrService:
        '3-month practical Digital Marketing & Graphic Design course with live projects and freelancing mentorship.',
      keyOffer: 'Free Live Demo Class This Sunday — Limited Seats',
      targetAudience: 'College students, freshers & job seekers aged 18–30 looking for practical skills',
      targetLocation: 'Delhi, Kathmandu, Kolkata, Mumbai',
      goal: 'messages',
      dailyBudget: 500,
      currency: 'INR',
      websiteOrPhone: 'WhatsApp Inquiry',
      adCopyLanguage: 'bilingual',
      guideLanguage: 'en',
    },
  },
];

export const META_OBJECTIVES: Array<{
  id: MetaObjectiveId;
  title: string;
  description: string;
  goodFor: string[];
}> = [
  {
    id: 'Awareness',
    title: 'Awareness',
    description: 'Show your ads to people who are most likely to remember them.',
    goodFor: ['Reach', 'Brand awareness', 'Video views', 'Store location awareness'],
  },
  {
    id: 'Traffic',
    title: 'Traffic',
    description: 'Send people to a destination, like your website, app, Instagram profile or Facebook event.',
    goodFor: ['Link clicks', 'Landing page views', 'Instagram profile visits', 'Messenger & WhatsApp'],
  },
  {
    id: 'Engagement',
    title: 'Engagement',
    description:
      'Get more messages, purchases through messaging, video views, post engagement, Page likes or event responses.',
    goodFor: ['Messenger, Instagram & WhatsApp', 'Video views', 'Post engagement', 'Conversions'],
  },
  {
    id: 'Leads',
    title: 'Leads',
    description: 'Collect leads for your business or brand via Instant Forms, Messenger, calls or your website.',
    goodFor: ['Instant forms', 'Messenger & Instagram', 'Conversions', 'Calls'],
  },
  {
    id: 'App promotion',
    title: 'App promotion',
    description: 'Find new people to install your app and continue using it.',
    goodFor: ['App installs', 'App events'],
  },
  {
    id: 'Sales',
    title: 'Sales',
    description: 'Find people likely to purchase your product or service.',
    goodFor: ['Conversions', 'Catalogue sales', 'Messenger, Instagram & WhatsApp', 'Calls'],
  },
];

export const CTA_OPTIONS = [
  'Learn More',
  'Sign Up',
  'Apply Now',
  'Send WhatsApp Message',
  'Send Message',
  'Shop Now',
  'Get Quote',
  'Book Now',
  'Contact Us',
  'Call Now',
  'Download',
];

export interface UiCopyStrings {
  appTagline: string;
  stepIntake: string;
  stepDashboard: string;
  stepObjective: string;
  stepCampaign: string;
  stepAdSet: string;
  stepAd: string;
  stepPublish: string;
  newBusinessBtn: string;
  copied: string;
  copy: string;
  pasteIntoMeta: string;
  agentGuideTab: string;
  agentChatTab: string;
  whatToDoNow: string;
  whereInMetaLabel: string;
  mistakeToAvoid: string;
  refineThisStep: string;
  askPlaceholder: string;
  openRealMeta: string;
  copyProgress: string;
  clickCreateHintTitle: string;
  clickCreateHintDesc: string;
  recommendedBadge: string;
}

const EN_UI_COPY: UiCopyStrings = {
  appTagline: 'Meta Ads Guided Agent',
  stepIntake: '1. Business Brief',
  stepDashboard: '2. Click + Create',
  stepObjective: '3. Choose Objective',
  stepCampaign: '4. Campaign Setup',
  stepAdSet: '5. Ad Set & Audience',
  stepAd: '6. Ad Copy & Creative',
  stepPublish: '7. Publish Checklist',
  newBusinessBtn: 'New Campaign',
  copied: 'Copied',
  copy: 'Copy',
  pasteIntoMeta: 'Paste in real Meta Ads Manager:',
  agentGuideTab: 'Step Guide',
  agentChatTab: 'Ask Agent',
  whatToDoNow: 'What to do on this screen',
  whereInMetaLabel: 'Where to find this in real Meta Ads Manager',
  mistakeToAvoid: 'Beginner mistake to avoid',
  refineThisStep: 'Refine or adjust this step',
  askPlaceholder: 'Ask anything... (e.g. What if I have no website?)',
  openRealMeta: 'Open Real Meta Ads',
  copyProgress: 'Copy Progress',
  clickCreateHintTitle: 'Step 1: Click the green "+ Create" button',
  clickCreateHintDesc:
    'In your real Meta Ads Manager tab, click this exact green "+ Create" button. Click it here to see the next step.',
  recommendedBadge: 'Agent Recommended',
};

export const UI_COPY: Record<GuideLanguage, UiCopyStrings> = {
  en: EN_UI_COPY,
  ne: {
    appTagline: 'मेटा एड्स गाइडेड एजेन्ट',
    stepIntake: '१. व्यवसाय विवरण',
    stepDashboard: '२. + Create क्लिक',
    stepObjective: '३. Objective छान्नुहोस्',
    stepCampaign: '४. Campaign सेटअप',
    stepAdSet: '५. Ad Set र दर्शक',
    stepAd: '६. Ad कपी र क्रिएटिभ',
    stepPublish: '७. Publish चेकलिस्ट',
    newBusinessBtn: 'नयाँ क्याम्पेन',
    copied: 'कपी भयो',
    copy: 'कपी गर्नुहोस्',
    pasteIntoMeta: 'वास्तविक Meta Ads मा पेस्ट गर्ने ठाउँ:',
    agentGuideTab: 'चरण गाइड',
    agentChatTab: 'एजेन्टलाई सोध्नुहोस्',
    whatToDoNow: 'अहिले तपाईंले के गर्नुपर्छ',
    whereInMetaLabel: 'वास्तविक Meta Ads Manager मा कहाँ भेटिन्छ',
    mistakeToAvoid: 'सुरुवातमा नगर्नुपर्ने गल्ती',
    refineThisStep: 'यो चरण सुधार्नुहोस् / बदल्नुहोस्',
    askPlaceholder: 'कुनै पनि प्रश्न सोध्नुहोस्... (जस्तै: बजेट कति राख्ने?)',
    openRealMeta: 'वास्तविक Meta Ads खोल्नुहोस्',
    copyProgress: 'कपी प्रगति',
    clickCreateHintTitle: 'चरण १: हरियो "+ Create" बटनमा क्लिक गर्नुहोस्',
    clickCreateHintDesc:
      'आफ्नो वास्तविक Meta Ads Manager मा पनि ठीक यही हरियो "+ Create" बटनमा क्लिक गर्नुहोस्। अर्को चरण हेर्न यहाँ क्लिक गर्नुहोस्।',
    recommendedBadge: 'एजेन्ट सिफारिस',
  },
  bn: {
    appTagline: 'মেটা অ্যাডস গাইডেড এজেন্ট',
    stepIntake: '১. ব্যবসার তথ্য',
    stepDashboard: '২. + Create ক্লিক',
    stepObjective: '৩. Objective নির্বাচন',
    stepCampaign: '৪. Campaign সেটআপ',
    stepAdSet: '৫. Ad Set ও অডিয়েন্স',
    stepAd: '৬. Ad কপি ও ক্রিয়েটিভ',
    stepPublish: '৭. Publish চেকলিস্ট',
    newBusinessBtn: 'নতুন ক্যাম্পেইন',
    copied: 'কপি হয়েছে',
    copy: 'কপি করুন',
    pasteIntoMeta: 'রিয়েল Meta Ads-এ বসানোর জায়গা:',
    agentGuideTab: 'স্টেপ গাইড',
    agentChatTab: 'এজেন্টকে জিজ্ঞাসা করুন',
    whatToDoNow: 'এখন আপনাকে যা করতে হবে',
    whereInMetaLabel: 'অরিজিনাল Meta Ads Manager-এ কোথায় পাবেন',
    mistakeToAvoid: 'নতুনরা যে ভুলটা করবেন না',
    refineThisStep: 'এই ধাপটি পরিবর্তন / উন্নত করুন',
    askPlaceholder: 'যেকোনো প্রশ্ন লিখুন... (যেমন: বাজেট কত দেবো?)',
    openRealMeta: 'অরিজিনাল Meta Ads খুলুন',
    copyProgress: 'কপি প্রগ্রেস',
    clickCreateHintTitle: 'প্রথম ধাপ: সবুজ "+ Create" বাটনে ক্লিক করুন',
    clickCreateHintDesc:
      'আপনার আসল Meta Ads Manager-এ গিয়েও ঠিক এই সবুজ "+ Create" বাটনে ক্লিক করবেন। এখানে ক্লিক করে পরবর্তী ধাপ দেখুন।',
    recommendedBadge: 'এজেন্ট রেকমেন্ডেড',
  },
  hi: {
    appTagline: 'मेटा ऐड्स गाइडेड एजेंट',
    stepIntake: '1. बिज़नेस जानकारी',
    stepDashboard: '2. + Create क्लिक',
    stepObjective: '3. Objective चुनें',
    stepCampaign: '4. Campaign सेटअप',
    stepAdSet: '5. Ad Set व ऑडियंस',
    stepAd: '6. Ad कॉपी व क्रिएटिव',
    stepPublish: '7. Publish चेकलिस्ट',
    newBusinessBtn: 'नया कैंपेन',
    copied: 'कॉपी हो गया',
    copy: 'कॉपी करें',
    pasteIntoMeta: 'रियल Meta Ads में पेस्ट करने की जगह:',
    agentGuideTab: 'स्टेप गाइड',
    agentChatTab: 'एजेंट से पूछें',
    whatToDoNow: 'अभी आपको क्या करना है',
    whereInMetaLabel: 'असली Meta Ads Manager में यह कहाँ मिलेगा',
    mistakeToAvoid: 'शुरुआत में यह गलती न करें',
    refineThisStep: 'इस स्टेप को बदलें / बेहतर करें',
    askPlaceholder: 'कोई भी सवाल पूछें... (जैसे: कितना बजट रखें?)',
    openRealMeta: 'असली Meta Ads खोलें',
    copyProgress: 'कॉपी प्रोग्रेस',
    clickCreateHintTitle: 'पहला स्टेप: हरे "+ Create" बटन पर क्लिक करें',
    clickCreateHintDesc:
      'अपने असली Meta Ads Manager में भी ठीक इसी हरे "+ Create" बटन पर क्लिक करें। अगला स्टेप देखने के लिए यहाँ क्लिक करें।',
    recommendedBadge: 'एजेंट रेकमेंडेड',
  },
  ta: {
    ...EN_UI_COPY,
    appTagline: 'மெட்டா விளம்பர வழிகாட்டி',
    stepIntake: '1. வணிக விவரம்',
    stepDashboard: '2. + Create கிளிக்',
    stepObjective: '3. Objective தேர்வு',
    stepCampaign: '4. Campaign அமைப்பு',
    stepAdSet: '5. Ad Set & பார்வையாளர்கள்',
    stepAd: '6. விளம்பர உரை',
    stepPublish: '7. Publish சரிபார்ப்பு',
    newBusinessBtn: 'புதிய பிரச்சாரம்',
    copied: 'நகலெடுக்கப்பட்டது',
    copy: 'நகலெடு',
    agentGuideTab: 'வழிகாட்டி',
    agentChatTab: 'ஏஜென்டிடம் கேள்',
    recommendedBadge: 'பரிந்துரைக்கப்பட்டது',
  },
  te: {
    ...EN_UI_COPY,
    appTagline: 'మెటా యాడ్స్ గైడెడ్ ఏజెంట్',
    stepIntake: '1. వ్యాపార వివరాలు',
    stepDashboard: '2. + Create క్లిక్',
    stepObjective: '3. Objective ఎంచుకోండి',
    stepCampaign: '4. Campaign సెటప్',
    stepAdSet: '5. Ad Set & ఆడియన్స్',
    stepAd: '6. యాడ్ కాపీ & క్రియేటివ్',
    stepPublish: '7. Publish చెక్‌లిస్ట్',
    newBusinessBtn: 'కొత్త క్యాంపెయిన్',
    copied: 'కాపీ అయింది',
    copy: 'కాపీ చేయండి',
    agentGuideTab: 'స్టెప్ గైడ్',
    agentChatTab: 'ఏజెంట్‌ను అడగండి',
    recommendedBadge: 'సిఫార్సు చేయబడింది',
  },
  mr: {
    ...EN_UI_COPY,
    appTagline: 'मेटा अ‍ॅड्स गाइडेड एजंट',
    stepIntake: '1. व्यवसाय माहिती',
    stepDashboard: '2. + Create क्लिक',
    stepObjective: '3. Objective निवडा',
    stepCampaign: '4. Campaign सेटअप',
    stepAdSet: '5. Ad Set आणि ऑडियन्स',
    stepAd: '6. जाहिरात मजकूर',
    stepPublish: '7. Publish चेकलिस्ट',
    newBusinessBtn: 'नवीन कॅम्पेन',
    copied: 'कॉपी झाले',
    copy: 'कॉपी करा',
    agentGuideTab: 'स्टेप गाइड',
    agentChatTab: 'एजंटला विचारा',
    recommendedBadge: 'शिफारस केलेले',
  },
  es: {
    appTagline: 'Agente Guiado de Meta Ads',
    stepIntake: '1. Resumen Negocio',
    stepDashboard: '2. Clic + Create',
    stepObjective: '3. Elegir Objetivo',
    stepCampaign: '4. Configurar Campaña',
    stepAdSet: '5. Ad Set y Audiencia',
    stepAd: '6. Texto y Creativo',
    stepPublish: '7. Lista Publicación',
    newBusinessBtn: 'Nueva Campaña',
    copied: 'Copiado',
    copy: 'Copiar',
    pasteIntoMeta: 'Pega en Meta Ads Manager real:',
    agentGuideTab: 'Guía Paso a Paso',
    agentChatTab: 'Preguntar al Agente',
    whatToDoNow: 'Qué hacer en esta pantalla',
    whereInMetaLabel: 'Dónde encontrarlo en Meta Ads Manager',
    mistakeToAvoid: 'Error común a evitar',
    refineThisStep: 'Mejorar o ajustar este paso',
    askPlaceholder: 'Pregunta lo que quieras... (ej. ¿Qué presupuesto usar?)',
    openRealMeta: 'Abrir Meta Ads Real',
    copyProgress: 'Progreso de Copia',
    clickCreateHintTitle: 'Paso 1: Haz clic en el botón verde "+ Create"',
    clickCreateHintDesc:
      'En tu Meta Ads Manager real, haz clic en el mismo botón verde "+ Create". Haz clic aquí para ver el siguiente paso.',
    recommendedBadge: 'Recomendado por IA',
  },
  fr: {
    appTagline: 'Agent Guidé Meta Ads',
    stepIntake: '1. Profil Entreprise',
    stepDashboard: '2. Clic + Create',
    stepObjective: '3. Choisir Objectif',
    stepCampaign: '4. Campagne',
    stepAdSet: '5. Ad Set & Audience',
    stepAd: '6. Texte & Créatif',
    stepPublish: '7. Checklist Publier',
    newBusinessBtn: 'Nouvelle Campagne',
    copied: 'Copié',
    copy: 'Copier',
    pasteIntoMeta: 'Coller dans Meta Ads Manager :',
    agentGuideTab: 'Guide Étape',
    agentChatTab: 'Demander à l’Agent',
    whatToDoNow: 'Que faire sur cet écran',
    whereInMetaLabel: 'Où le trouver dans Meta Ads Manager',
    mistakeToAvoid: 'Erreur de débutant à éviter',
    refineThisStep: 'Affiner cette étape',
    askPlaceholder: 'Posez une question... (ex. Quel budget choisir ?)',
    openRealMeta: 'Ouvrir Meta Ads',
    copyProgress: 'Progression',
    clickCreateHintTitle: 'Étape 1 : Cliquez sur le bouton vert "+ Create"',
    clickCreateHintDesc:
      'Dans votre Meta Ads Manager réel, cliquez sur ce bouton vert "+ Create". Cliquez ici pour passer à la suite.',
    recommendedBadge: 'Recommandé par IA',
  },
  ja: {
    appTagline: 'Meta広告ガイドAIエージェント',
    stepIntake: '1. ビジネス情報',
    stepDashboard: '2. + Createをクリック',
    stepObjective: '3. 目的を選択',
    stepCampaign: '4. キャンペーン設定',
    stepAdSet: '5. 広告セット・配信先',
    stepAd: '6. 広告文・クリエイティブ',
    stepPublish: '7. 公開チェックリスト',
    newBusinessBtn: '新規キャンペーン',
    copied: 'コピー済み',
    copy: 'コピー',
    pasteIntoMeta: 'Meta広告マネージャーに貼り付け：',
    agentGuideTab: 'ステップガイド',
    agentChatTab: 'AIに質問',
    whatToDoNow: 'この画面で行う操作',
    whereInMetaLabel: 'Meta広告マネージャーでの場所',
    mistakeToAvoid: '初心者が避けるべきミス',
    refineThisStep: 'このステップを調整する',
    askPlaceholder: '何でも質問してください…（例：予算はいくら？）',
    openRealMeta: 'Meta広告を開く',
    copyProgress: 'コピー進捗',
    clickCreateHintTitle: 'ステップ1：緑色の「+ Create」ボタンをクリック',
    clickCreateHintDesc:
      '実際のMeta広告マネージャーでも同じ緑色の「+ Create」ボタンをクリックします。ここを押して次へ進みましょう。',
    recommendedBadge: 'AIおすすめ',
  },
  zh: {
    appTagline: 'Meta 广告分步智能代理',
    stepIntake: '1. 业务信息',
    stepDashboard: '2. 点击 + Create',
    stepObjective: '3. 选择营销目标',
    stepCampaign: '4. 广告系列设置',
    stepAdSet: '5. 广告组与受众',
    stepAd: '6. 广告文案与创意',
    stepPublish: '7. 发布检查清单',
    newBusinessBtn: '新建广告系列',
    copied: '已复制',
    copy: '复制',
    pasteIntoMeta: '粘贴到真实 Meta 广告后台：',
    agentGuideTab: '步骤指南',
    agentChatTab: '询问智能助手',
    whatToDoNow: '当前页面需要做的操作',
    whereInMetaLabel: '在 Meta 广告管理工具中的位置',
    mistakeToAvoid: '新手请避免此错误',
    refineThisStep: '优化或调整此步骤',
    askPlaceholder: '输入任何问题…（例如：预算设多少合适？）',
    openRealMeta: '打开 Meta 广告后台',
    copyProgress: '复制进度',
    clickCreateHintTitle: '第 1 步：点击绿色 "+ Create" 按钮',
    clickCreateHintDesc:
      '在真实的 Meta 广告后台中同样点击绿色 "+ Create" 按钮。点击此处查看下一步。',
    recommendedBadge: 'AI 推荐',
  },
  de: {
    ...EN_UI_COPY,
    appTagline: 'Meta Ads Geführter Agent',
    stepIntake: '1. Unternehmensprofil',
    stepDashboard: '2. + Create klicken',
    stepObjective: '3. Ziel wählen',
    stepCampaign: '4. Kampagne',
    stepAdSet: '5. Ad Set & Zielgruppe',
    stepAd: '6. Anzeigentext',
    stepPublish: '7. Publish-Checkliste',
    newBusinessBtn: 'Neue Kampagne',
    copied: 'Kopiert',
    copy: 'Kopieren',
    agentGuideTab: 'Schritt-Guide',
    agentChatTab: 'Agent fragen',
    recommendedBadge: 'KI-Empfehlung',
  },
  ar: {
    ...EN_UI_COPY,
    appTagline: 'وكيل إعلانات ميتا الإرشادي',
    stepIntake: '1. ملف النشاط',
    stepDashboard: '2. اضغط + Create',
    stepObjective: '3. اختر الهدف',
    stepCampaign: '4. إعداد الحملة',
    stepAdSet: '5. المجموعة والجمهور',
    stepAd: '6. النص والإبداع',
    stepPublish: '7. قائمة النشر',
    newBusinessBtn: 'حملة جديدة',
    copied: 'تم النسخ',
    copy: 'نسخ',
    agentGuideTab: 'دليل الخطوات',
    agentChatTab: 'اسأل الوكيل',
    recommendedBadge: 'موصى به بالذكاء الاصطناعي',
  },
};
