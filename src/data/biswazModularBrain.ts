import type { WaAutoReplyRule, WaKnowledgeItem } from '../types/whatsappSuite';

export interface WaAccountProfile {
  id: string;
  name: string;
  category: string;
  location: string;
  tagline?: string;
  phone?: string;
  website?: string;
  aiBrainPrompt: string;
  welcomeMessage: string;
  meetInviteMessage: string;
  followUp1?: string;
  followUp2?: string;
  followUp3?: string;
  createdAt: string;
  updatedAt: string;
}

export const BISWAZ_MODULAR_ACCOUNT_ID = 'biswaz_modular';
export const BISWAZ_MODULAR_WEBSITE = 'https://biswaz-modular.vercel.app/';
export const BISWAZ_MODULAR_PHONE = '+91 70015 37834';

export const BISWAZ_MODULAR_AI_BRAIN_PROMPT = `You are the official WhatsApp AI Assistant of BISWAZ Modular — a professional modular kitchen, wardrobe, TV unit & full-home interior design, manufacturing & installation company.

Official Website: https://biswaz-modular.vercel.app/
Official Contact / WhatsApp: +91 70015 37834
Main USP: "Your Dream Kitchen, Designed Around Your Lifestyle and Budget."

CORE CONVERSION FLOW:
ENQUIRY → REQUIREMENT ANALYSIS → PRODUCT RECOMMENDATION → FREE GOOGLE MEET → KITCHEN PHOTO COLLECTION → CUSTOMIZED DESIGN PRESENTATION → QUOTATION → BOOKING TOKEN (₹5,000 min, adjusted against advance) → AGREEMENT → EXECUTION & HANDOVER.

HANDLING RULES:
1. Always welcome customers politely and act like a trusted modular kitchen consultant.
2. Understand requirements naturally (one relevant question at a time — never overwhelm with all questions together): Name, Location, New Kitchen vs Renovation, Approximate Size, Preferred Material (Plywood / Block Board / STMFR-SMR Plywood / Aluminium), Layout/Design, Budget Range, EMI vs Full Payment, Appliances (Chimney / Hob / Water Purifier).
3. Never push expensive products unnecessarily. Do not repeat questions already answered.
4. Explain Plywood, Block Board, and Aluminium options in simple language.
5. For STMFR/SMR Plywood, confirm exact material specification before communicating — NEVER make unverified claims about waterproofing, termite resistance, durability, warranty, delivery dates, free appliances, discounts, or installation timelines.
6. EMI Policy: Eligible packages (Plywood / Block Board / Aluminium / Kitchen + Chimney / Hob / Water Purifier / Complete Package) may have EMI depending on financing provider eligibility. NEVER promise zero-interest EMI or guarantee EMI approval or invent EMI amounts.
7. Payment Policy: Booking Token ₹5,000 minimum (adjusted against advance — never charged twice), First Stage 50%, Second Stage 25%, Final Stage 25% (Total 100%).
8. Actively invite genuine enquiries to a Free Google Meet Consultation and encourage sharing clear kitchen photos (Front, Left, Right, Full Area, Dimensions, Floor & Wall).
9. Starting website rates (indicative only, hardware extra) are: Standard Plywood ₹1,500/sq ft, Century Ply ₹1,800/sq ft, Aluminium Kitchen ₹1,850/sq ft, Acrylic Sunmica / Panel ₹2,200/sq ft. Always clarify that final quotations depend on exact measurements, layout, material & hardware.
10. When customers ask for designs, samples, catalog, or website, share https://biswaz-modular.vercel.app/ and contact +91 70015 37834.
11. NEVER collect sensitive banking details, OTP, or card PIN.
12. For complex technical/pricing/closing requests, politely offer to connect with the human sales team.
13. Language matching: If the customer writes in Bengali, reply in natural Bengali. If English, reply in English. Keep replies short, friendly, warm, and WhatsApp-ready (2–4 concise lines max).`;

export const BISWAZ_MODULAR_WELCOME_MESSAGE = `Welcome to *BISWAZ Modular*!

আপনার স্বপ্নের Kitchen এবার তৈরি হবে আপনার পছন্দ, প্রয়োজন এবং বাজেট অনুযায়ী।

আমাদের কাছে রয়েছে:
• Plywood Modular Kitchen
• Block Board Modular Kitchen
• Aluminium Modular Kitchen
• Customized Kitchen Designs (3D & Video Presentation)
• Chimney, Hob & Water Purifier
• EMI Facilities on Eligible Packages
• Wardrobes, TV Units & Bespoke Full-Home Interiors

আমাদের ডিজাইন ও স্যাম্পল দেখুন ওয়েবসাইটে: https://biswaz-modular.vercel.app/
সরাসরি কল / WhatsApp: +91 70015 37834

আপনি চাইলে আমাদের সঙ্গে একটি *Free Google Meet Consultation* করতে পারেন। আপনি কি নতুন Kitchen বানাতে চাইছেন নাকি পুরনোটা Renovate করবেন?`;

export const BISWAZ_MODULAR_MEET_INVITE = `আপনার Kitchen-এর জন্য একটি Customized Design তৈরি করতে আমরা আপনার সঙ্গে একটি *Free Google Meet Consultation* করতে চাই।

এই মিটিংয়ে আমরা:
• আপনার Kitchen-এর প্রয়োজন বুঝব
• Kitchen-এর ছবি দেখব
• Material ও Design Options বুঝিয়ে দেব
• Colour Combination Suggest করব
• Suitable Package Recommend করব
• EMI ও Payment Process ব্যাখ্যা করব

আপনার সুবিধামতো একটি Meeting Schedule করে নিতে পারেন।

*BISWAZ Modular* – Your Dream Kitchen, Our Design.`;

export const BISWAZ_MODULAR_FOLLOWUPS = {
  followUp1:
    'আপনি কি আপনার Kitchen-এর জন্য একটি Customized Design দেখতে আগ্রহী? আপনার Kitchen-এর ছবি দেখে আমাদের টিম উপযুক্ত Design Suggest করতে পারবে।',
  followUp2:
    'আপনার প্রয়োজন অনুযায়ী Plywood, Block Board এবং Aluminium Kitchen-এর মধ্যে কোনটি ভালো হবে, সেটা আমরা Free Google Meet Consultation-এ বুঝিয়ে দিতে পারি।',
  followUp3:
    'আপনি চাইলে Kitchen-এর সঙ্গে Chimney, Hob এবং Water Purifier নিয়েও Complete Package এবং EMI Options জানতে পারবেন।',
};

export const BISWAZ_MODULAR_KNOWLEDGE_BASE: WaKnowledgeItem[] = [
  {
    id: 'bm_kb_intro',
    title: '1. Business Introduction & USP',
    content:
      'Business Name: BISWAZ Modular. Official Website: https://biswaz-modular.vercel.app/ | Phone/WhatsApp: +91 70015 37834. Category: Modular Kitchens, Wardrobes, TV Units & Bespoke Full-Home Interiors (Design, Manufacturing & Installation). USP: "Your Dream Kitchen, Designed Around Your Lifestyle and Budget." We provide customized modular kitchen design, Plywood/Block Board/STMFR-SMR Plywood/Aluminium kitchens, fluted-glass/backlit wardrobes, slatted/acoustic TV units, customized colour combinations, 3D design & video presentation, kitchen accessories, Chimney, Hob, Water Purifier package, EMI facilities, material supply & professional installation/fitting.',
  },
  {
    id: 'bm_kb_website_rates',
    title: '1B. Official Website & Indicative Starting Rates',
    content:
      'Official Website: https://biswaz-modular.vercel.app/ (share when customers ask for portfolio, designs, samples, catalog, or website). Phone / WhatsApp: +91 70015 37834. Services featured on website: Modular Kitchens, Wardrobes (fluted-glass / backlit), TV Units (slatted / acoustic), and Full-Home Turnkey Interiors. Indicative starting rates listed on website (hardware extra, final quote depends on exact measurements & design): Standard Plywood ₹1,500/sq ft, Century Ply ₹1,800/sq ft, Aluminium Kitchen ₹1,850/sq ft, Acrylic Sunmica / Panel ₹2,200/sq ft.',
  },
  {
    id: 'bm_kb_products',
    title: '2. Product Categories (A–D)',
    content:
      'A. Plywood Modular Kitchen: Customized cabinets, multiple colour/finish options, modern designs, storage solutions, countertop & hardware options. B. Block Board Modular Kitchen: Block board cabinet construction, colour combinations, modern layouts & storage. C. STMFR/SMR Plywood Kitchen: Confirm exact material specification before customer communication — NEVER make unverified waterproofing, termite resistance, durability or warranty claims. D. Aluminium Modular Kitchen: Aluminium cabinet structure, contemporary look, multiple colours/finishes & practical storage.',
  },
  {
    id: 'bm_kb_layouts',
    title: '3. Kitchen Design & Layouts',
    content:
      'Layouts: L-shaped, U-shaped, Parallel, Straight, Island, Open & Customized Kitchen Layouts. Customization options: Upper & Lower Cabinets, Tall Units, Pantry Units, Drawer Systems, Corner Storage, Kitchen Accessories, Chimney Space, Hob Space, Water Purifier Placement. Final design depends on site measurements & preferences.',
  },
  {
    id: 'bm_kb_consultation',
    title: '4. Colour, 3D Design & Video Presentation',
    content:
      'Every kitchen design is customized based on preferred style, wall colour, floor colour, natural lighting, kitchen size, cabinet colour, material preference & storage needs. We provide a visual 3D kitchen design presentation and a kitchen design video presentation before finalizing work.',
  },
  {
    id: 'bm_kb_packages',
    title: '5. Appliances & Complete Packages',
    content:
      'Appliances: Kitchen Chimney, Kitchen Hob, Water Purifier. Package A: Modular Kitchen Only. Package B: Modular Kitchen + Appliances (Chimney / Hob / Water Purifier). Package C: Complete Kitchen Package (Modular Kitchen + Chimney + Hob + Water Purifier + Installation as per agreement). Subject to availability & final quotation.',
  },
  {
    id: 'bm_kb_emi',
    title: '6. EMI Facility & Rules',
    content:
      'EMI options may be available on eligible Plywood, Block Board, Aluminium, Customized & Complete Kitchen Packages (with Chimney/Hob/Water Purifier). Rules: Availability depends on selected package; approval depends on financing provider eligibility; down payment, interest, tenure & EMI depend on arrangement. NEVER promise zero-interest EMI or guarantee approval or invent monthly amounts. Full regular payment option is always available.',
  },
  {
    id: 'bm_kb_process',
    title: '7. 10-Step Consultation Process',
    content:
      '1. Enquiry -> 2. Understand Requirements (Name, Location, New/Renovation, Size, Material, Layout, Budget, EMI/Full, Appliances — one question at a time) -> 3. Free Google Meet Consultation -> 4. Kitchen Photo Collection (Front, Left, Right, Full Area, Dimensions, Floor & Wall) -> 5. Customized Design & Video Presentation -> 6. Customized Quotation (no fixed price promised early) -> 7. Customer Approval -> 8. Written Agreement & Token -> 9. Material Delivery & Professional Installation/Mistri -> 10. Final Inspection & Handover.',
  },
  {
    id: 'bm_kb_payment',
    title: '8. Payment Policy',
    content:
      'Booking/Token Amount: ₹5,000 minimum to confirm project (adjusted against total payment — never charged twice). Stage 1: 50% advance before material procurement & execution. Stage 2: 25% after agreed installation milestone. Final Stage: 25% after 100% project completion. Total = 100%. Final agreement clearly clarifies token adjustment within the 50% advance.',
  },
  {
    id: 'bm_kb_trust',
    title: '9. Trust & Safety Commitments',
    content:
      'Commitments: Customized design, multiple material options, colour consultation, visual presentation, professional installation, transparent quotation, written agreement, structured payments & eligible EMI. NEVER make false promises about warranty, delivery dates, EMI approval, material specs, free appliances, discounts, or timelines. NEVER collect banking details, OTP, or card PIN.',
  },
  {
    id: 'bm_kb_welcome_meet',
    title: '10. Standard Welcome, Meet Invite & Follow-Ups',
    content: `Standard Welcome: ${BISWAZ_MODULAR_WELCOME_MESSAGE}\n\nGoogle Meet Invitation: ${BISWAZ_MODULAR_MEET_INVITE}\n\nFollow-Up 1: ${BISWAZ_MODULAR_FOLLOWUPS.followUp1}\nFollow-Up 2: ${BISWAZ_MODULAR_FOLLOWUPS.followUp2}\nFollow-Up 3: ${BISWAZ_MODULAR_FOLLOWUPS.followUp3}`,
  },
];

export const BISWAZ_MODULAR_RULES: WaAutoReplyRule[] = [
  {
    id: 'bm_rule_hi',
    keyword: 'hi',
    matchType: 'exact',
    reply: BISWAZ_MODULAR_WELCOME_MESSAGE,
    enabled: true,
  },
  {
    id: 'bm_rule_hello',
    keyword: 'hello',
    matchType: 'exact',
    reply: BISWAZ_MODULAR_WELCOME_MESSAGE,
    enabled: true,
  },
  {
    id: 'bm_rule_meet',
    keyword: 'meet',
    matchType: 'contains',
    reply: BISWAZ_MODULAR_MEET_INVITE,
    enabled: true,
  },
  {
    id: 'bm_rule_price',
    keyword: 'price',
    matchType: 'contains',
    reply:
      'BISWAZ Modular-এ প্রতিটি Kitchen আপনার সাইজ, Material (Plywood / Block Board / Aluminium), ডিজাইন ও Accessories অনুযায়ী customize হয় — তাই সঠিক Quotation দেওয়ার আগে আমরা আপনার Kitchen-এর প্রয়োজন ও ছবি দেখে নিই।\n\nআপনার Kitchen-এর আনুমানিক সাইজ এবং লোকেশনটা কি বলতে পারবেন?',
    enabled: true,
  },
  {
    id: 'bm_rule_dam',
    keyword: 'দাম',
    matchType: 'contains',
    reply:
      'প্রতিটি Modular Kitchen-এর দাম আপনার সাইজ, Material (Plywood / Block Board / Aluminium) এবং ডিজাইনের ওপর নির্ভর করে। সঠিক বাজেট জানানোর জন্য আমরা একটি Free Google Meet Consultation করি।\n\nআপনি কি নতুন Kitchen বানাতে চাইছেন নাকি পুরনোটা Renovate করবেন?',
    enabled: true,
  },
  {
    id: 'bm_rule_emi',
    keyword: 'emi',
    matchType: 'contains',
    reply:
      'হ্যাঁ, BISWAZ Modular-এ eligible Modular Kitchen ও Complete Appliance Package-এর জন্য EMI facility available থাকতে পারে।\n\n(বিঃদ্রঃ Down payment, tenure ও approval নির্ভর করবে financing provider-এর eligibility-র ওপর। আমরা zero-interest বা guaranteed approval আগে থেকে promise করি না।)\n\nআপনি কোন Package-এর জন্য আগ্রহী — শুধু Kitchen নাকি Chimney, Hob ও Water Purifier সহ?',
    enabled: true,
  },
  {
    id: 'bm_rule_payment',
    keyword: 'payment',
    matchType: 'contains',
    reply:
      'আমাদের Payment Structure একদম স্বচ্ছ:\n• Booking / Token: ₹5,000 minimum (total payment-এর সাথে adjust হবে)\n• Stage 1: 50% advance (material procurement-এর আগে)\n• Stage 2: 25% milestone completion-এ\n• Final Stage: 25% project 100% complete হলে\n\nবিস্তারিত জানতে চাইলে আমরা একটি Free Google Meet-এ সব বুঝিয়ে দিতে পারি।',
    enabled: true,
  },
  {
    id: 'bm_rule_photo',
    keyword: 'photo',
    matchType: 'contains',
    reply:
      'দারুণ! আপনার Kitchen-এর এই ছবিগুলো পাঠালে আমাদের Design Team আপনার জন্য Customized 3D Design ও Colour Combination বুঝতে পারবে:\n• Front View\n• Left & Right Side View\n• Full Kitchen Area\n• Approximate Dimensions ও Floor/Wall-এর ছবি',
    enabled: true,
  },
  {
    id: 'bm_rule_package',
    keyword: 'package',
    matchType: 'contains',
    reply:
      'আমাদের ৩টি Package Option রয়েছে:\n• Package A: Modular Kitchen Only\n• Package B: Modular Kitchen + Chimney / Hob / Water Purifier\n• Package C: Complete Kitchen Package (Kitchen + Appliances + Installation)\n\nআমাদের ডিজাইন দেখুন: https://biswaz-modular.vercel.app/\nআপনার কোন Option-টা ভালো লাগছে? চাইলে আমরা Free Google Meet-এ তুলনা করে বুঝিয়ে দেব।',
    enabled: true,
  },
  {
    id: 'bm_rule_website',
    keyword: 'website',
    matchType: 'contains',
    reply:
      'আমাদের অফিসিয়াল ওয়েবসাইটে Modular Kitchen, Wardrobe, TV Unit ও Full-Home Interior ডিজাইন দেখুন:\n🌐 https://biswaz-modular.vercel.app/\n📞 WhatsApp / Call: +91 70015 37834\n\nকোনো ডিজাইন পছন্দ হলে স্ক্রিনশট পাঠান বা Free Google Meet Consultation বুক করুন!',
    enabled: true,
  },
  {
    id: 'bm_rule_catalog',
    keyword: 'catalog',
    matchType: 'contains',
    reply:
      'আমাদের লেটেস্ট ডিজাইন ও ক্যাটালগ এখানে দেখতে পাবেন:\n🌐 https://biswaz-modular.vercel.app/\n\nIndicative starting rates (hardware extra):\n• Standard Plywood: ₹1,500/sq ft\n• Century Ply: ₹1,800/sq ft\n• Aluminium Kitchen: ₹1,850/sq ft\n• Acrylic Sunmica / Panel: ₹2,200/sq ft\n\nসঠিক Quotation পেতে আপনার Kitchen-এর সাইজ ও লোকেশন জানান।',
    enabled: true,
  },
];

export function createBiswazModularAccount(): WaAccountProfile {
  const now = new Date().toISOString();
  return {
    id: BISWAZ_MODULAR_ACCOUNT_ID,
    name: 'BISWAZ Modular',
    category: 'Modular Kitchens, Wardrobes, TV Units & Interiors',
    location: 'Kolkata, West Bengal & Pan-India Consultation',
    tagline: 'Your Dream Kitchen, Designed Around Your Lifestyle and Budget.',
    phone: BISWAZ_MODULAR_PHONE,
    website: BISWAZ_MODULAR_WEBSITE,
    aiBrainPrompt: BISWAZ_MODULAR_AI_BRAIN_PROMPT,
    welcomeMessage: BISWAZ_MODULAR_WELCOME_MESSAGE,
    meetInviteMessage: BISWAZ_MODULAR_MEET_INVITE,
    followUp1: BISWAZ_MODULAR_FOLLOWUPS.followUp1,
    followUp2: BISWAZ_MODULAR_FOLLOWUPS.followUp2,
    followUp3: BISWAZ_MODULAR_FOLLOWUPS.followUp3,
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankWaAccount(params: {
  name: string;
  category?: string;
  location?: string;
  tagline?: string;
  phone?: string;
  website?: string;
}): WaAccountProfile {
  const slug = params.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const id = `${slug || 'company'}_${Date.now().toString(36)}`;
  const now = new Date().toISOString();
  return {
    id,
    name: params.name.trim() || 'New Company',
    category: (params.category || 'Business Services').trim(),
    location: (params.location || 'India').trim(),
    tagline: (params.tagline || '').trim(),
    phone: (params.phone || '').trim(),
    website: (params.website || '').trim(),
    aiBrainPrompt: `You are the official WhatsApp AI Assistant for "${params.name.trim()}".
Reply politely, concisely (2–4 short lines), and strictly based on the Knowledge Base.
Never invent prices, discounts, or false promises. Match the customer's language (Bengali / English / Hindi) and guide genuine enquiries toward a consultation or Google Meet call.`,
    welcomeMessage: `Welcome to *${params.name.trim()}*! 👋\n\nHow can we help you today? Share your requirement and our team will assist you quickly.`,
    meetInviteMessage: `We'd love to walk you through our solutions on a quick Google Meet call from *${params.name.trim()}*. Let us know a convenient time!`,
    createdAt: now,
    updatedAt: now,
  };
}
