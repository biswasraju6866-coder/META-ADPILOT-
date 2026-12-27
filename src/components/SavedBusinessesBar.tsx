import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Building2,
  Check,
  Download,
  Edit3,
  FolderHeart,
  Globe,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  Save,
  Search,
  ShoppingBag,
  Smartphone,
  Target,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AdCopyLanguage,
  BusinessGoal,
  BusinessProfile,
  CurrencyCode,
  GuideLanguage,
  SavedBusinessRecord,
} from '../types/campaign';
import { tr } from '../data/presets';
import { FOREIGN_LANGUAGES, INDIAN_LANGUAGES } from '../data/languages';
import { DEFAULT_STRATEGY_SELECTION } from '../data/marketingStrategies';
import { speakGuideNow } from '../utils/voiceBus';

interface SavedBusinessesBarProps {
  guideLanguage: GuideLanguage;
  businesses: SavedBusinessRecord[];
  activeBusinessId: string | null;
  currentForm: BusinessProfile;
  onLoadBusiness: (record: SavedBusinessRecord) => void;
  onSaveBusiness: (profile: BusinessProfile, options?: { id?: string; label?: string }) => SavedBusinessRecord;
  onDeleteBusiness: (id: string) => void;
  onImportBusinesses: (records: SavedBusinessRecord[]) => number;
}

const GOAL_META: Record<
  BusinessGoal,
  { labelBn: string; labelHi: string; labelEn: string; icon: typeof Target }
> = {
  leads: { labelBn: 'লিড / কল', labelHi: 'लीड / कॉल', labelEn: 'Leads & Calls', icon: Target },
  sales: { labelBn: 'বিক্রি (Sales)', labelHi: 'सेल्स', labelEn: 'Sales', icon: ShoppingBag },
  messages: { labelBn: 'মেসেজ / WhatsApp', labelHi: 'मैसेज / WhatsApp', labelEn: 'Messages', icon: MessageSquare },
  traffic: { labelBn: 'ওয়েবসাইট ভিজিটর', labelHi: 'ट्रैफिक', labelEn: 'Traffic', icon: Globe },
  awareness: { labelBn: 'ব্র্যান্ড প্রচার', labelHi: 'अवेयरनेस', labelEn: 'Awareness', icon: Megaphone },
  app_installs: { labelBn: 'অ্যাপ ইনস্টল', labelHi: 'ऐप इंस्टॉल', labelEn: 'App Installs', icon: Smartphone },
};

const MODAL_INPUT_CLASS =
  'w-full rounded-xl border border-white/[0.18] bg-[#0E3B82]/90 px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#BFDBFE]/75 transition-colors focus:border-[#34D399]/80 focus:bg-[#0E3B82] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25';

function makeBlankProfile(guideLanguage: GuideLanguage): BusinessProfile {
  return {
    companyName: '',
    facebookPageName: '',
    productOrService: '',
    keyOffer: '',
    targetAudience: '',
    targetLocation: '',
    goal: 'leads',
    dailyBudget: 500,
    currency: 'INR',
    websiteOrPhone: '',
    adCopyLanguage: guideLanguage,
    guideLanguage,
    strategySelection: { ...DEFAULT_STRATEGY_SELECTION, mode: 'ai_auto' },
  };
}

export function SavedBusinessesBar({
  guideLanguage,
  businesses,
  activeBusinessId,
  currentForm,
  onLoadBusiness,
  onSaveBusiness,
  onDeleteBusiness,
  onImportBusinesses,
}: SavedBusinessesBarProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorLabel, setEditorLabel] = useState('');
  const [editorProfile, setEditorProfile] = useState<BusinessProfile>(() =>
    makeBlankProfile(guideLanguage)
  );
  const [editorError, setEditorError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const showToast = (msg: string, voice = false) => {
    setToastMsg(msg);
    if (voice) {
      speakGuideNow(msg, { key: `saved-biz-${msg}`, force: false });
    }
  };

  const openAddModal = (prefillFromForm = false) => {
    setEditingId(null);
    setEditorError(null);
    if (prefillFromForm && currentForm.companyName.trim()) {
      setEditorLabel('');
      setEditorProfile({
        ...currentForm,
        guideLanguage,
      });
    } else {
      setEditorLabel('');
      setEditorProfile(makeBlankProfile(guideLanguage));
    }
    setEditorOpen(true);
    speakGuideNow(
      L(
        'এখানে আপনার ব্যবসার তথ্য লিখে পার্মানেন্টভাবে সেভ করুন।',
        'यहाँ अपने बिज़नेस की जानकारी भरकर हमेशा के लिए सेव करें।',
        'Fill in your business details here to save them permanently.'
      ),
      { key: 'biz-modal-add', force: false }
    );
  };

  const openEditModal = (rec: SavedBusinessRecord) => {
    setEditingId(rec.id);
    setEditorLabel(rec.label || '');
    setEditorProfile({ ...rec.profile });
    setEditorError(null);
    setEditorOpen(true);
    speakGuideNow(
      L(
        `${rec.profile.companyName} ব্যবসার তথ্য এডিট করুন এবং আপডেট সেভ করুন।`,
        `${rec.profile.companyName} की जानकारी एडिट करके सेव करें।`,
        `Edit ${rec.profile.companyName} details and save updates.`
      ),
      { key: `biz-modal-edit-${rec.id}`, force: false }
    );
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorProfile.companyName.trim()) {
      setEditorError(
        L(
          'অনুগ্রহ করে কোম্পানি বা ব্যবসার নাম লিখুন।',
          'कृपया कंपनी या बिज़नेस का नाम लिखें।',
          'Please enter a company or business name.'
        )
      );
      return;
    }
    if (!editorProfile.productOrService.trim()) {
      setEditorError(
        L(
          'আপনার প্রোডাক্ট বা সার্ভিস কী তা সংক্ষেপে লিখুন।',
          'कृपया संक्षेप में लिखें कि आपका प्रोडक्ट या सर्विस क्या है।',
          'Please briefly describe your product or service.'
        )
      );
      return;
    }

    const saved = onSaveBusiness(editorProfile, {
      id: editingId ?? undefined,
      label: editorLabel.trim() || undefined,
    });
    setEditorOpen(false);
    setEditingId(null);
    setEditorError(null);
    showToast(
      editingId
        ? L(
            `"${saved.profile.companyName}" আপডেট ও সেভ হয়েছে`,
            `"${saved.profile.companyName}" अपडेट और सेव हुआ`,
            `Updated "${saved.profile.companyName}"`
          )
        : L(
            `"${saved.profile.companyName}" পার্মানেন্টলি সেভ হয়েছে`,
            `"${saved.profile.companyName}" स्थायी रूप से सेव हुआ`,
            `Saved "${saved.profile.companyName}" permanently`
          ),
      true
    );
  };

  const handleQuickSaveCurrentForm = () => {
    if (!currentForm.companyName.trim() || !currentForm.productOrService.trim()) {
      openAddModal(true);
      return;
    }
    const existing = activeBusinessId
      ? businesses.find((b) => b.id === activeBusinessId)
      : undefined;
    const saved = onSaveBusiness(currentForm, {
      id: existing?.id,
      label: existing?.label,
    });
    showToast(
      existing
        ? L(
            `"${saved.profile.companyName}" পরিবর্তনগুলো সেভ হয়েছে`,
            `"${saved.profile.companyName}" के बदलाव सेव हुए`,
            `Saved updates to "${saved.profile.companyName}"`
          )
        : L(
            `"${saved.profile.companyName}" আমার ব্যবসায় সেভ হয়েছে`,
            `"${saved.profile.companyName}" आपके बिज़नेस वॉल्ट में सेव हुआ`,
            `Saved "${saved.profile.companyName}" to My Businesses`
          ),
      true
    );
  };

  const handleExportJson = () => {
    if (businesses.length === 0) return;
    const payload = JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), businesses },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-saved-businesses-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(
      L(
        'ব্যাকআপ ফাইল ডাউনলোড হয়েছে',
        'बैकअप फ़ाइल डाउनलोड हो गई',
        'Business backup exported as JSON'
      )
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.businesses)
          ? parsed.businesses
          : [];
      const count = onImportBusinesses(list);
      showToast(
        count > 0
          ? L(
              `${count}টি ব্যবসা ইমপোর্ট ও সেভ হয়েছে`,
              `${count} बिज़नेस इम्पोर्ट और सेव हुए`,
              `Imported ${count} saved business(es)`
            )
          : L(
              'এই ফাইলে কোনো বৈধ ব্যবসার তথ্য পাওয়া যায়নি',
              'इस फ़ाइल में कोई मान्य बिज़नेस डेटा नहीं मिला',
              'No valid business profiles found in file'
            )
      );
    } catch {
      showToast(
        L(
          'ফাইলটি পড়া যায়নি — সঠিক JSON ব্যাকআপ দিন',
          'फ़ाइल पढ़ी नहीं जा सकी — सही JSON बैकअप चुनें',
          'Could not read file — please select a valid JSON backup'
        )
      );
    }
  };

  const filteredBusinesses = businesses.filter((rec) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return [
      rec.profile.companyName,
      rec.profile.facebookPageName,
      rec.profile.targetLocation,
      rec.profile.productOrService,
      rec.label || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const canQuickSaveForm = Boolean(
    currentForm.companyName.trim() && currentForm.productOrService.trim()
  );
  const activeBusiness = activeBusinessId
    ? businesses.find((b) => b.id === activeBusinessId) ?? null
    : null;

  return (
    <div data-voice-zone="intake-presets" className="space-y-3">
      {/* Section Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#5EEAD4]/35 bg-[#0B3C96]/85 text-[#5EEAD4]">
            <FolderHeart className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-white">
                {L(
                  'আমার সেভ করা ব্যবসা',
                  'मेरे सेव किए गए बिज़नेस',
                  'My Saved Businesses'
                )}
              </h2>
              <span className="font-mono-num inline-flex h-5 min-w-[22px] items-center justify-center rounded-full border border-white/[0.16] bg-[#0B3C96]/80 px-1.5 text-[11px] font-medium text-[#BAE6FD]">
                {businesses.length}
              </span>
            </div>
            <p className="text-[11px] text-[#C8E4EC]">
              {L(
                'এখানে আপনার নিজের ব্যবসাগুলো পার্মানেন্টলি সেভ, এডিট ও এক ক্লিকে লোড করতে পারবেন।',
                'यहाँ अपने बिज़नेस स्थायी रूप से सेव, एडिट और एक क्लिक में लोड करें।',
                'Permanently save, edit, and load your own businesses in one click.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toastMsg && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-100">
              <Check className="h-3 w-3" />
              {toastMsg}
            </span>
          )}

          {canQuickSaveForm && (
            <button
              type="button"
              onClick={handleQuickSaveCurrentForm}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-400/55 bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-500 hover:text-[#0B3C96] whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {activeBusiness
                  ? L('পরিবর্তন সেভ করুন', 'बदलाव सेव करें', 'Update Active')
                  : L('ফর্ম থেকে সেভ করুন', 'फॉर्म से सेव करें', 'Save Current Form')}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openAddModal(false)}
            className="canva-wave-btn inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{L('নতুন ব্যবসা যোগ করুন', 'नया बिज़नेस जोड़ें', 'Add Business')}</span>
          </button>

          {businesses.length > 0 && (
            <button
              type="button"
              onClick={handleExportJson}
              title={L('ব্যাকআপ ডাউনলোড (JSON)', 'बैकअप डाउनलोड (JSON)', 'Export JSON Backup')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.16] bg-[#0B3C96]/85 text-[#D8EEF5] transition-colors hover:border-[#5EEAD4]/60 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={L('ব্যাকআপ ইমপোর্ট (JSON)', 'बैकअप इम्पोर्ट (JSON)', 'Import JSON Backup')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.16] bg-[#0B3C96]/85 text-[#D8EEF5] transition-colors hover:border-[#5EEAD4]/60 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Optional Search when 4+ saved businesses exist */}
      {businesses.length >= 4 && (
        <div className="relative max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9FC2CE]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={L('ব্যবসা খুঁজুন...', 'बिज़नेस खोजें...', 'Search saved businesses...')}
            className="w-full rounded-full border border-white/[0.16] bg-[#0B3C96]/85 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#BFDBFE]/75 focus:border-[#5EEAD4] focus:outline-none"
          />
        </div>
      )}

      {/* Clean Empty State (No Demo Businesses!) */}
      {businesses.length === 0 ? (
        <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-dashed border-white/[0.25] bg-[#124899]/68 px-5 py-6 text-center backdrop-blur-md sm:flex-row sm:text-left">
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#5EEAD4]/35 bg-[#0B3C96]/90 text-[#5EEAD4]">
              <BookmarkPlus className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">
                {L(
                  'এখনও কোনো ব্যবসা সেভ করা হয়নি',
                  'अभी कोई बिज़नेस सेव नहीं है',
                  'No businesses saved yet'
                )}
              </div>
              <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-[#C8E4EC]">
                {L(
                  'কোনো ডেমো নয়—আপনার আসল ব্যবসার নাম, প্রোডাক্ট, অফার ও অডিয়েন্স এখানে সেভ করে রাখুন। পরে যেকোনো সময় এডিট করতে ও এক ক্লিকে অ্যাড বানাতে পারবেন।',
                  'कोई डेमो नहीं—अपना असली बिज़नेस यहाँ हमेशा के लिए सेव करें, कभी भी एडिट करें और एक क्लिक में कैंपेन बनाएं।',
                  'No demo presets—add your real businesses here to keep them permanently saved, editable, and ready for instant campaigns.'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAddModal(canQuickSaveForm)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#5EEAD4]/55 bg-[#0B3C96]/90 px-4 text-xs font-semibold text-[#BAE6FD] transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {L('প্রথম ব্যবসা সেভ করুন', 'पहला बिज़नेस सेव करें', 'Save First Business')}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredBusinesses.map((rec) => {
            const isSelected = activeBusinessId === rec.id;
            const goalMeta = GOAL_META[rec.profile.goal] || GOAL_META.leads;
            const GoalIcon = goalMeta.icon;
            const isConfirmingDelete = confirmDeleteId === rec.id;

            return (
              <div
                key={rec.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-2xl border backdrop-blur-md transition-all duration-150 ${
                  isSelected
                    ? 'border-[#7DD3FC] bg-[#1860D4]/92 shadow-[0_10px_28px_-8px_rgba(56,189,248,0.45)]'
                    : 'border-white/20 bg-[#1557C4]/85 hover:border-[#7DD3FC] hover:bg-[#2473EE]'
                }`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadBusiness(rec);
                        showToast(
                          L(
                            `"${rec.profile.companyName}" ফর্মে লোড হয়েছে`,
                            `"${rec.profile.companyName}" फॉर्म में लोड हुआ`,
                            `Loaded "${rec.profile.companyName}" into form`
                          )
                        );
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-white">
                          {rec.profile.companyName}
                        </span>
                        {isSelected && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#7DD3FC]/60 bg-[#38BDF8]/25 px-2 py-0.5 text-[10px] font-bold text-white">
                            <Check className="h-2.5 w-2.5" />
                            {L('সক্রিয়', 'सक्रिय', 'Active')}
                          </span>
                        )}
                      </div>
                      {(rec.label || rec.profile.facebookPageName) && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#BAE6FD]">
                          <Building2 className="h-3 w-3 shrink-0 opacity-80" />
                          <span className="truncate">
                            {rec.label ? `${rec.label} · ` : ''}
                            {rec.profile.facebookPageName || ''}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        aria-label={`Edit ${rec.profile.companyName}`}
                        title={L('এডিট করুন', 'एडिट करें', 'Edit business')}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/20 bg-[#1D6CE0]/70 text-[#E0F2FE] transition-colors hover:border-[#7DD3FC] hover:bg-[#38BDF8]/40 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) => (prev === rec.id ? null : rec.id))
                        }
                        aria-label={`Delete ${rec.profile.companyName}`}
                        title={L('মুছে ফেলুন', 'हटाएं', 'Delete business')}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/20 bg-[#1D6CE0]/70 text-[#E0F2FE] transition-colors hover:border-red-300 hover:bg-red-500/30 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#E0F2FE]">
                    {rec.profile.productOrService}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#E0F2FE]">
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#1D6CE0]/65 px-2 py-0.5">
                      <GoalIcon className="h-3 w-3 text-[#7DD3FC]" />
                      {L(goalMeta.labelBn, goalMeta.labelHi, goalMeta.labelEn)}
                    </span>
                    <span className="font-mono-num inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#1D6CE0]/65 px-2 py-0.5">
                      <Wallet className="h-3 w-3 text-[#7DD3FC]" />
                      {rec.profile.currency} {rec.profile.dailyBudget}/day
                    </span>
                    {rec.profile.targetLocation && (
                      <span className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-full border border-white/20 bg-[#1D6CE0]/65 px-2 py-0.5">
                        <MapPin className="h-3 w-3 shrink-0 text-[#7DD3FC]" />
                        <span className="truncate">{rec.profile.targetLocation}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Bottom Action Strip */}
                {isConfirmingDelete ? (
                  <div className="flex items-center justify-between gap-2 border-t border-red-400/35 bg-red-950/55 px-4 py-2 text-xs">
                    <span className="text-red-200">
                      {L('স্থায়ীভাবে মুছে ফেলবেন?', 'स्थायी रूप से हटाएं?', 'Delete permanently?')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] text-white hover:bg-white/10"
                      >
                        {L('না', 'नहीं', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBusiness(rec.id);
                          setConfirmDeleteId(null);
                          showToast(
                            L(
                              `"${rec.profile.companyName}" মুছে ফেলা হয়েছে`,
                              `"${rec.profile.companyName}" हटाया गया`,
                              `Deleted "${rec.profile.companyName}"`
                            )
                          );
                        }}
                        className="rounded-full bg-red-500 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-red-400"
                      >
                        {L('হ্যাঁ মুছুন', 'हाँ हटाएं', 'Delete')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 border-t border-white/15 bg-[#1D6CE0]/45 px-4 py-2">
                    <span className="text-[10.5px] text-[#DBEAFE]">
                      {L('আপডেট:', 'अपडेट:', 'Updated:')}{' '}
                      {new Date(rec.updatedAt).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="text-[11px] font-medium text-[#E0F2FE] hover:text-white"
                      >
                        {L('এডিট', 'एडिट', 'Edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onLoadBusiness(rec);
                          showToast(
                            L(
                              `"${rec.profile.companyName}" ফর্মে লোড হয়েছে`,
                              `"${rec.profile.companyName}" फॉर्म में लोड हुआ`,
                              `Loaded "${rec.profile.companyName}"`
                            )
                          );
                        }}
                        className="rounded-full border border-[#7DD3FC]/65 bg-[#38BDF8]/25 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#38BDF8] hover:text-[#0B3C96]"
                      >
                        {isSelected
                          ? L('লোড আছে ✓', 'लोड है ✓', 'Loaded ✓')
                          : L('ব্যবহার করুন →', 'उपयोग करें →', 'Load →')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Business Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit saved business' : 'Add new business'}
          className="fixed inset-0 z-[65] flex items-center justify-center bg-[#0B3C96]/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditorOpen(false);
          }}
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border border-[#7DD3FC]/40 bg-[#124899] shadow-[0_28px_80px_rgba(4,24,64,0.65)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.14] bg-[#0E3B82] px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {editingId
                    ? L('ব্যবসার তথ্য এডিট করুন', 'बिज़नेस की जानकारी एडिट करें', 'Edit Saved Business')
                    : L('নতুন ব্যবসা পার্মানেন্টলি সেভ করুন', 'नया बिज़नेस हमेशा के लिए सेव करें', 'Save New Business Permanently')}
                </h3>
                <p className="mt-0.5 text-xs text-[#C8E4EC]">
                  {L(
                    'একবার সেভ করলে প্রতিবার ফর্ম পূরণ না করেই এক ক্লিকে লোড ও এডিট করতে পারবেন।',
                    'एक बार सेव करने के बाद बार-बार फॉर्म भरने की ज़रूरत नहीं होगी।',
                    'Save once, then load or update anytime without re-typing details.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.16] bg-[#124899] text-[#CBD5E1] hover:border-white/35 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Form Body (uses sleek left-side scrollbar too!) */}
            <form onSubmit={handleSaveEditor} className="flex min-h-0 flex-1 flex-col">
              <div className="left-scrollbar left-scrollbar-thin min-h-0 flex-1 overflow-y-auto px-6 py-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('কোম্পানি বা ব্যবসার নাম *', 'कंपनी या बिज़नेस का नाम *', 'Company / Brand Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={editorProfile.companyName}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, companyName: e.target.value }))
                      }
                      placeholder={L('আপনার ব্যবসার নাম', 'आपके बिज़नेस का नाम', 'Your business name')}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('সংক্ষিপ্ত লেবেল / ক্যাটাগরি (ঐচ্ছিক)', 'छोटा लेबल / कैटेगरी (वैकल्पिक)', 'Short Label / Category (Optional)')}
                    </label>
                    <input
                      type="text"
                      value={editorLabel}
                      onChange={(e) => setEditorLabel(e.target.value)}
                      placeholder={L('যেমন: বুটিক, জব পোর্টাল, জিম', 'जैसे: बुटीक, जिम, क्लिनिक', 'e.g. Boutique, Clinic, Gym')}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('Facebook পেজের নাম', 'Facebook पेज का नाम', 'Facebook Page Name')}
                    </label>
                    <input
                      type="text"
                      value={editorProfile.facebookPageName}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, facebookPageName: e.target.value }))
                      }
                      placeholder={L('পেজের নাম লিখুন', 'पेज का नाम लिखें', 'Official Facebook Page')}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('ওয়েবসাইট বা WhatsApp / ফোন', 'वेबसाइट या WhatsApp / फ़ोन', 'Website or WhatsApp / Phone')}
                    </label>
                    <input
                      type="text"
                      value={editorProfile.websiteOrPhone}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, websiteOrPhone: e.target.value }))
                      }
                      placeholder="+91... বা https://..."
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('প্রোডাক্ট বা সার্ভিস কী? *', 'प्रोडक्ट या सर्विस क्या है? *', 'Product or Service *')}
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={editorProfile.productOrService}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, productOrService: e.target.value }))
                      }
                      placeholder={L(
                        'আপনি কী বিক্রি করছেন বা কী সার্ভিস দেন তা লিখুন...',
                        'आप क्या बेचते हैं या कौन सी सर्विस देते हैं...',
                        'Describe what you sell or promote...'
                      )}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('বিশেষ অফার / USP', 'खास ऑफर / USP', 'Key Offer / USP')}
                    </label>
                    <input
                      type="text"
                      value={editorProfile.keyOffer}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, keyOffer: e.target.value }))
                      }
                      placeholder={L(
                        'যেমন: ফ্রি ডেলিভারি, ২০% ছাড়, ফ্রি কনসালটেশন...',
                        'जैसे: फ्री डिलीवरी, 20% छूट...',
                        'e.g. Free delivery, 20% off...'
                      )}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('টার্গেট অডিয়েন্স', 'टारगेट ऑडियंस', 'Target Audience')}
                    </label>
                    <input
                      type="text"
                      value={editorProfile.targetAudience}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, targetAudience: e.target.value }))
                      }
                      placeholder={L('যেমন: ১৮-৩৫ বছর বয়সী নারী ও পুরুষ', 'जैसे: 18-35 वर्ष के ग्राहक', 'e.g. Ages 20-35, local buyers')}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('টার্গেট লোকেশন', 'टारगेट लोकेशन', 'Target Location')}
                    </label>
                    <input
                      type="text"
                      value={editorProfile.targetLocation}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, targetLocation: e.target.value }))
                      }
                      placeholder={L('যেমন: Kolkata, West Bengal', 'जैसे: Delhi, India', 'e.g. Kolkata, West Bengal')}
                      className={MODAL_INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('মূল লক্ষ্য (Goal)', 'मुख्य लक्ष्य (Goal)', 'Primary Goal')}
                    </label>
                    <select
                      value={editorProfile.goal}
                      onChange={(e) =>
                        setEditorProfile((p) => ({ ...p, goal: e.target.value as BusinessGoal }))
                      }
                      className={MODAL_INPUT_CLASS}
                    >
                      {(Object.keys(GOAL_META) as BusinessGoal[]).map((g) => (
                        <option key={g} value={g}>
                          {L(GOAL_META[g].labelBn, GOAL_META[g].labelHi, GOAL_META[g].labelEn)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('দৈনিক বাজেট', 'दैनिक बजट', 'Daily Budget')}
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={editorProfile.currency}
                        onChange={(e) =>
                          setEditorProfile((p) => ({
                            ...p,
                            currency: e.target.value as CurrencyCode,
                          }))
                        }
                        className="rounded-xl border border-white/[0.18] bg-[#0E3B82]/90 px-2.5 py-2.5 text-sm text-white focus:border-[#34D399] focus:outline-none"
                      >
                        <option value="INR">INR</option>
                        <option value="BDT">BDT</option>
                        <option value="NPR">NPR</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                        <option value="JPY">JPY</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={editorProfile.dailyBudget}
                        onChange={(e) =>
                          setEditorProfile((p) => ({
                            ...p,
                            dailyBudget: Math.max(1, Number(e.target.value) || 0),
                          }))
                        }
                        className={`font-mono-num ${MODAL_INPUT_CLASS}`}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[#E4F4F8]">
                      {L('অ্যাডের লেখার ভাষা', 'ऐड कॉपी की भाषा', 'Default Ad Copy Language')}
                    </label>
                    <select
                      value={editorProfile.adCopyLanguage}
                      onChange={(e) =>
                        setEditorProfile((p) => ({
                          ...p,
                          adCopyLanguage: e.target.value as AdCopyLanguage,
                        }))
                      }
                      className={MODAL_INPUT_CLASS}
                    >
                      <optgroup label="International Languages">
                        {FOREIGN_LANGUAGES.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.nativeLabel} ({l.englishName})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Indian & South Asian Languages">
                        {INDIAN_LANGUAGES.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.nativeLabel} ({l.englishName})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Mixed">
                        <option value="bilingual">Bilingual (Local + English)</option>
                      </optgroup>
                    </select>
                  </div>
                </div>

                {editorError && (
                  <div className="mt-4 rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-100">
                    {editorError}
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.14] bg-[#0E3B82] px-6 py-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-full border border-white/[0.18] px-4 py-2 text-xs font-medium text-[#E4F4F8] transition-colors hover:bg-white/[0.08]"
                >
                  {L('বাতিল', 'रद्द करें', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="canva-wave-btn inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>
                    {editingId
                      ? L('আপডেট সেভ করুন', 'अपडेट सेव करें', 'Save Changes')
                      : L('পার্মানেন্টলি সেভ করুন', 'स्थायी रूप से सेव करें', 'Save Permanently')}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
