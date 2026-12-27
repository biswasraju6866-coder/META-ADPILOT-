import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Film,
  Globe,
  Layers,
  ListPlus,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Play,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import type { SuiteCtaType, SyncedSuitePost } from '../types/businessSuiteReplica';
import { tr } from '../data/presets';

const FRAME_GRADIENTS = [
  'linear-gradient(155deg, #0f172a 0%, #1d4ed8 52%, #0ea5e9 100%)',
  'linear-gradient(155deg, #1e293b 0%, #0e7490 50%, #34d399 100%)',
  'linear-gradient(155deg, #312e81 0%, #1d4ed8 55%, #38bdf8 100%)',
  'linear-gradient(155deg, #0c4a6e 0%, #0284c7 52%, #f59e0b 100%)',
];

function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return Promise.resolve(ok);
  } catch {
    return Promise.resolve(false);
  }
}

/* ------------------------------------------------------------------ */
/* 1. BULK UPLOAD REELS DROP MODAL (matches image_bb7b42e8.png)       */
/* ------------------------------------------------------------------ */
interface BulkUploadDropModalProps {
  open: boolean;
  guideLanguage: GuideLanguage;
  syncedReelCount: number;
  onClose: () => void;
  onFilesSelected: (files: Array<{ name: string }>) => void;
  onLoadSyncedReels: () => void;
}

export function BulkUploadDropModal({
  open,
  guideLanguage,
  syncedReelCount,
  onClose,
  onFilesSelected,
  onLoadSyncedReels,
}: BulkUploadDropModalProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1E47]/65 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-[520px] overflow-hidden rounded-xl bg-white text-[#1C1E21] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E4E6EB] px-5 py-3.5">
          <div className="flex-1 text-center text-[17px] font-bold text-[#050505]">
            Bulk upload reels
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#E4E6EB] text-[#606770] hover:bg-[#D8DADF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Tip inside modal */}
        <div className="border-b border-[#DBEAFE] bg-[#EFF6FF] px-5 py-2 text-[11px] font-medium text-[#1E40AF]">
          {L(
            'ধাপ ২/৬: কম্পিউটার থেকে ভিডিও সিলেক্ট করুন অথবা ক্যাম্পেইন-সিঙ্কড রিলস লোড করে পুরো প্র্যাকটিস করুন।',
            'स्टेप 2/6: कंप्यूटर से वीडियो चुनें या कैंपेन-सिंक्ड रील्स लोड करके पूरा अभ्यास करें।',
            'Step 2/6: Pick videos from your computer, or load your campaign-synced Reels to walk through the full flow.'
          )}
        </div>

        {/* Dropzone */}
        <div className="p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const list = Array.from(e.dataTransfer.files || []).map((f) => ({ name: f.name }));
              if (list.length > 0) onFilesSelected(list);
            }}
            className={`meta-blink-target flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
              dragging ? 'border-[#1877F2] bg-[#EBF5FF]' : 'border-[#CED0D4] bg-[#F7F8FA]'
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#050505] text-white shadow">
              <Play className="ml-0.5 h-5 w-5 fill-white" />
            </div>
            <p className="mt-4 text-sm font-semibold text-[#050505]">Drag and drop videos</p>
            <p className="mt-1 text-xs text-[#65676B]">
              or{' '}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="font-semibold text-[#1877F2] hover:underline"
              >
                Upload from your computer
              </button>
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files || []).map((f) => ({ name: f.name }));
                if (list.length > 0) onFilesSelected(list);
                e.target.value = '';
              }}
            />
          </div>

          <p className="mt-3 text-center text-xs text-[#65676B]">
            Upload up to 50 videos up to 10 GB each
          </p>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#E4E6EB] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] text-[#65676B]">
              {syncedReelCount > 0
                ? L(
                    `${syncedReelCount}টি সিঙ্কড ক্যাম্পেইন রিল প্রস্তুত আছে`,
                    `${syncedReelCount} सिंक्ड कैंपेन रील तैयार हैं`,
                    `${syncedReelCount} campaign-synced reel(s) ready`
                  )
                : L(
                    'ডেমো/প্র্যাকটিসের জন্য রেডি রিল লোড করুন',
                    'अभ्यास के लिए तैयार रील्स लोड करें',
                    'Load reels into the bulk uploader queue'
                  )}
            </span>
            <button
              type="button"
              onClick={onLoadSyncedReels}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1877F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166FE5]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {L(
                  'সিঙ্কড রিলস লোড করুন →',
                  'सिंक्ड रील्स लोड करें →',
                  'Load Synced Reels →'
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. BULK-UPLOAD ITEMS SCREEN                                        */
/*    (matches image_b53e17be, image_4fefb06e, image_b368c516, 67d8f) */
/* ------------------------------------------------------------------ */
interface BulkUploadItemsViewProps {
  guideLanguage: GuideLanguage;
  items: SyncedSuitePost[];
  playlists: string[];
  onChangeItems: (next: SyncedSuitePost[]) => void;
  onAddMoreVideos: () => void;
  onOpenEditor: (postId: string) => void;
  onSaveBatch: () => void;
  onBack: () => void;
}

export function BulkUploadItemsView({
  guideLanguage,
  items,
  playlists,
  onChangeItems,
  onAddMoreVideos,
  onOpenEditor,
  onSaveBatch,
  onBack,
}: BulkUploadItemsViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [openScheduleRowId, setOpenScheduleRowId] = useState<string | null>(null);
  const [scheduleStep, setScheduleStep] = useState<'menu' | 'calendar'>('menu');
  const [bulkMenuOpen, setBulkMenuOpen] = useState(false);
  const [sequenceMenuOpen, setSequenceMenuOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeChipRow, setActiveChipRow] = useState<{
    id: string;
    field: 'playlist' | 'people' | 'collaborator' | 'location';
  } | null>(null);

  // Calendar picker state
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [draftDate, setDraftDate] = useState('');
  const [draftTime, setDraftTime] = useState('19:00');

  // Simulate realistic upload progress & copyright check ticking up smoothly
  useEffect(() => {
    const needsTick = items.some((i) => i.uploadProgress < 100 || i.copyrightStatus === 'checking');
    if (!needsTick) return;
    const timer = window.setInterval(() => {
      onChangeItems(
        items.map((item, idx) => {
          const nextProg = Math.min(100, item.uploadProgress + (idx === 0 ? 22 : 14));
          const nextCopy = nextProg >= 100 ? 'safe' : item.copyrightStatus;
          return nextProg !== item.uploadProgress || nextCopy !== item.copyrightStatus
            ? { ...item, uploadProgress: nextProg, copyrightStatus: nextCopy }
            : item;
        })
      );
    }, 650);
    return () => window.clearInterval(timer);
  }, [items, onChangeItems]);

  const uploadedCount = items.filter((i) => i.uploadProgress >= 100).length;
  const allUploaded = items.length > 0 && uploadedCount === items.length;

  const monthLabel = useMemo(
    () => new Date(calYear, calMonth, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    [calYear, calMonth]
  );

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, iso: `pad_${i}` });
    for (let d = 1; d <= totalDays; d++) {
      const m = String(calMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      cells.push({ day: d, iso: `${calYear}-${m}-${dayStr}` });
    }
    return cells;
  }, [calYear, calMonth]);

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyText(text);
    if (!ok) return;
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const applySequence = (daysGap: number) => {
    const base = new Date();
    onChangeItems(
      items.map((item, idx) => {
        const dt = new Date(base);
        dt.setDate(base.getDate() + idx * daysGap + 1);
        const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        return {
          ...item,
          status: 'scheduled',
          scheduledDate: iso,
          scheduledTime: idx % 2 === 0 ? '19:00' : '11:30',
        };
      })
    );
    setSequenceMenuOpen(false);
  };

  const openSchedule = (item: SyncedSuitePost) => {
    if (openScheduleRowId === item.id) {
      setOpenScheduleRowId(null);
      return;
    }
    setOpenScheduleRowId(item.id);
    setScheduleStep('menu');
    setDraftDate(item.scheduledDate);
    setDraftTime(item.scheduledTime || '19:00');
  };

  return (
    <div className="flex h-full flex-col bg-[#F0F2F5] text-[#1C1E21]">
      {/* Step-by-Step Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-[11px] text-[#1E3A8A]">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#1877F2] px-2 py-0.5 text-[10px] font-bold text-white">
            STEP 3–5 / 6
          </span>
          <span className="font-semibold">
            {L(
              'ক্যাপশন এডিট/কপি করুন → Sequence posts বা Publish now ▾ → Schedule for later → পেন্সিল আইকন (Edit video) → Save',
              'कैप्शन एडिट/कॉपी करें → Publish now ▾ → Schedule for later → पेंसिल आइकन (Edit video) → Save',
              'Edit/copy captions → Sequence posts or Publish now ▾ → Schedule for later → Pencil (Edit video) → Save'
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 rounded-md border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>{L('ফিরে যান', 'वापस जाएं', 'Back')}</span>
        </button>
      </div>

      {/* Main White Card */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5">
        <div className="mx-auto max-w-5xl rounded-xl border border-[#CED0D4] bg-white shadow-sm">
          {/* Header */}
          <div className="border-b border-[#E4E6EB] px-5 pt-4 pb-3">
            <h2 className="text-[19px] font-bold text-[#050505]">Bulk-upload items</h2>
            <p className="mt-0.5 text-xs text-[#65676B]">
              Keep this window open until all uploads have been completed.
            </p>

            {/* Toolbar */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onAddMoreVideos}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#E7F3FF] px-3 py-1.5 text-xs font-semibold text-[#1877F2] hover:bg-[#DBEAFE]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add more videos</span>
                </button>

                {/* Sequence posts dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSequenceMenuOpen((p) => !p);
                      setBulkMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[#E4E6EB] px-3 py-1.5 text-xs font-semibold text-[#050505] hover:bg-[#D8DADF]"
                  >
                    <span>Sequence posts</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {sequenceMenuOpen && (
                    <div className="absolute top-full left-0 z-30 mt-1 w-56 rounded-lg border border-[#CED0D4] bg-white p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => applySequence(1)}
                        className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        1 Reel every day (Recommended)
                      </button>
                      <button
                        type="button"
                        onClick={() => applySequence(2)}
                        className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        1 Reel every 2 days
                      </button>
                      <button
                        type="button"
                        onClick={() => applySequence(3)}
                        className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        1 Reel every 3 days
                      </button>
                    </div>
                  )}
                </div>

                {/* Bulk actions dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setBulkMenuOpen((p) => !p);
                      setSequenceMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[#E4E6EB] px-3 py-1.5 text-xs font-semibold text-[#050505] hover:bg-[#D8DADF]"
                  >
                    <span>Bulk actions</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {bulkMenuOpen && (
                    <div className="absolute top-full left-0 z-30 mt-1 w-60 rounded-lg border border-[#CED0D4] bg-white p-1.5 shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          const targetPl = playlists[0] || 'Campaign Reels';
                          onChangeItems(items.map((i) => ({ ...i, playlistName: targetPl })));
                          setBulkMenuOpen(false);
                        }}
                        className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        Assign playlist to all ({playlists[0] || 'Campaign Reels'})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeItems(items.map((i) => ({ ...i, uploadProgress: 100, copyrightStatus: 'safe' })));
                          setBulkMenuOpen(false);
                        }}
                        className="flex w-full items-center rounded-md px-3 py-2 text-left text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        Finish upload &amp; copyright check
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <span className="text-xs font-medium text-[#65676B]">
                Uploaded {uploadedCount}/{items.length} videos
              </span>
            </div>
          </div>

          {/* Item Rows */}
          <div className="divide-y divide-[#E4E6EB] px-4 py-2 sm:px-5">
            {items.map((item, rowIdx) => {
              const isUploading = item.uploadProgress < 100;
              return (
                <div key={item.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-start">
                  {/* Thumbnail + progress */}
                  <div
                    className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg shadow-sm"
                    style={{ background: FRAME_GRADIENTS[item.thumbnailIndex % FRAME_GRADIENTS.length] }}
                  >
                    <div className="flex h-full flex-col justify-between p-2 text-white">
                      <span className="rounded bg-black/35 px-1 py-0.5 text-[9px] font-bold">
                        REEL {rowIdx + 1}
                      </span>
                      <span className="line-clamp-2 text-[9px] leading-tight font-semibold drop-shadow">
                        {item.hookLine || item.title}
                      </span>
                    </div>
                    {isUploading ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        <span className="mt-1 text-[10px] font-semibold">
                          Uploading {item.uploadProgress}%
                        </span>
                      </div>
                    ) : (
                      <span
                        title="Upload complete"
                        className="absolute right-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#1877F2] shadow"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Caption + Quick Chips */}
                  <div className="min-w-0 flex-1">
                    <div className="relative">
                      <textarea
                        rows={3}
                        value={item.caption}
                        onChange={(e) =>
                          onChangeItems(
                            items.map((x) => (x.id === item.id ? { ...x, caption: e.target.value } : x))
                          )
                        }
                        placeholder="What's on your mind?"
                        className="w-full rounded-lg border border-[#CED0D4] bg-white px-3 py-2 pr-16 text-xs leading-relaxed text-[#050505] placeholder:text-[#65676B] focus:border-[#1877F2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(`cap_${item.id}`, item.caption)}
                        className="absolute top-2 right-2 inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-semibold text-[#1E40AF] hover:bg-[#EFF6FF]"
                      >
                        {copiedId === `cap_${item.id}` ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveChipRow(
                            activeChipRow?.id === item.id && activeChipRow.field === 'playlist'
                              ? null
                              : { id: item.id, field: 'playlist' }
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                          item.playlistName
                            ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#CED0D4] bg-white text-[#050505] hover:bg-[#F0F2F5]'
                        }`}
                      >
                        <ListPlus className="h-3 w-3" />
                        <span>{item.playlistName || 'Add to playlist'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveChipRow(
                            activeChipRow?.id === item.id && activeChipRow.field === 'people'
                              ? null
                              : { id: item.id, field: 'people' }
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#CED0D4] bg-white px-2 py-1 text-[11px] font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        <Users className="h-3 w-3" />
                        <span>{item.peopleTag || 'People'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveChipRow(
                            activeChipRow?.id === item.id && activeChipRow.field === 'collaborator'
                              ? null
                              : { id: item.id, field: 'collaborator' }
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#CED0D4] bg-white px-2 py-1 text-[11px] font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>{item.collaborator || 'Collaborator'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setActiveChipRow(
                            activeChipRow?.id === item.id && activeChipRow.field === 'location'
                              ? null
                              : { id: item.id, field: 'location' }
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium ${
                          item.location
                            ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#CED0D4] bg-white text-[#050505] hover:bg-[#F0F2F5]'
                        }`}
                      >
                        <MapPin className="h-3 w-3" />
                        <span>{item.location || 'Location'}</span>
                      </button>
                    </div>

                    {/* Inline editor for clicked chip */}
                    {activeChipRow?.id === item.id && (
                      <div className="mt-2 flex items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-2">
                        {activeChipRow.field === 'playlist' ? (
                          <select
                            value={item.playlistName}
                            onChange={(e) => {
                              onChangeItems(
                                items.map((x) =>
                                  x.id === item.id ? { ...x, playlistName: e.target.value } : x
                                )
                              );
                              setActiveChipRow(null);
                            }}
                            className="h-7 flex-1 rounded border border-[#93C5FD] bg-white px-2 text-xs text-[#050505]"
                          >
                            <option value="">None</option>
                            {(playlists.length ? playlists : ['Customer Proof', 'Product Showcase', 'Offers']).map(
                              (pl) => (
                                <option key={pl} value={pl}>
                                  {pl}
                                </option>
                              )
                            )}
                          </select>
                        ) : (
                          <input
                            type="text"
                            autoFocus
                            value={
                              activeChipRow.field === 'people'
                                ? item.peopleTag
                                : activeChipRow.field === 'collaborator'
                                  ? item.collaborator
                                  : item.location
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              onChangeItems(
                                items.map((x) =>
                                  x.id === item.id
                                    ? {
                                        ...x,
                                        peopleTag: activeChipRow.field === 'people' ? val : x.peopleTag,
                                        collaborator:
                                          activeChipRow.field === 'collaborator' ? val : x.collaborator,
                                        location: activeChipRow.field === 'location' ? val : x.location,
                                      }
                                    : x
                                )
                              );
                            }}
                            placeholder={`Enter ${activeChipRow.field}...`}
                            className="h-7 flex-1 rounded border border-[#93C5FD] bg-white px-2 text-xs text-[#050505]"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveChipRow(null)}
                          className="rounded bg-[#1877F2] px-2.5 py-1 text-[11px] font-semibold text-white"
                        >
                          Done
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Schedule dropdown + Copyright + Edit Pencil + Delete */}
                  <div className="flex flex-wrap items-center gap-3 lg:w-[340px] lg:shrink-0 lg:flex-nowrap">
                    {/* Schedule selector */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => openSchedule(item)}
                        className={`flex h-16 w-[142px] flex-col items-start justify-center rounded-lg border px-3 text-left transition-colors ${
                          openScheduleRowId === item.id
                            ? 'border-[#1877F2] bg-[#EFF6FF]'
                            : item.status === 'scheduled'
                              ? 'border-[#93C5FD] bg-[#F8FAFC]'
                              : 'border-[#CED0D4] bg-white hover:bg-[#F7F8FA]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between text-xs font-semibold text-[#050505]">
                          <span>{item.status === 'scheduled' ? 'Scheduled' : 'Publish now'}</span>
                          <ChevronDown className="h-3.5 w-3.5 text-[#65676B]" />
                        </div>
                        {item.status === 'scheduled' && (
                          <span className="mt-1 text-[10px] font-medium text-[#1877F2]">
                            {item.scheduledDate} · {item.scheduledTime}
                          </span>
                        )}
                      </button>

                      {/* Schedule Popover (Menu -> Calendar matches image_4fefb06e & image_b368c516) */}
                      {openScheduleRowId === item.id && (
                        <div className="absolute top-full right-0 z-40 mt-1.5 rounded-xl border border-[#CED0D4] bg-white shadow-2xl">
                          {scheduleStep === 'menu' ? (
                            <div className="w-56 p-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onChangeItems(
                                    items.map((x) =>
                                      x.id === item.id ? { ...x, status: 'published' } : x
                                    )
                                  );
                                  setOpenScheduleRowId(null);
                                }}
                                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                              >
                                <span>Publish now</span>
                                {item.status !== 'scheduled' && <Check className="h-3.5 w-3.5 text-[#1877F2]" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => setScheduleStep('calendar')}
                                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-[#050505] hover:bg-[#F0F2F5]"
                              >
                                <span>Schedule for later</span>
                                <ChevronRight className="h-4 w-4 text-[#65676B]" />
                              </button>
                            </div>
                          ) : (
                            <div className="w-[270px] p-3">
                              <div className="flex items-center gap-2 border-b border-[#E4E6EB] pb-2">
                                <button
                                  type="button"
                                  onClick={() => setScheduleStep('menu')}
                                  className="rounded p-1 hover:bg-[#F0F2F5]"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5 text-[#050505]" />
                                </button>
                                <span className="text-xs font-bold text-[#050505]">
                                  Schedule for later
                                </span>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (calMonth === 0) {
                                      setCalMonth(11);
                                      setCalYear((y) => y - 1);
                                    } else {
                                      setCalMonth((m) => m - 1);
                                    }
                                  }}
                                  className="rounded p-1 hover:bg-[#F0F2F5]"
                                >
                                  <ChevronLeft className="h-4 w-4 text-[#050505]" />
                                </button>
                                <span className="text-xs font-bold text-[#050505]">{monthLabel}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (calMonth === 11) {
                                      setCalMonth(0);
                                      setCalYear((y) => y + 1);
                                    } else {
                                      setCalMonth((m) => m + 1);
                                    }
                                  }}
                                  className="rounded p-1 hover:bg-[#F0F2F5]"
                                >
                                  <ChevronRight className="h-4 w-4 text-[#050505]" />
                                </button>
                              </div>

                              <div className="mt-2 grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-[#65676B]">
                                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                                  <div key={d}>{d}</div>
                                ))}
                              </div>
                              <div className="mt-1 grid grid-cols-7 gap-0.5 text-center text-[11px]">
                                {calendarDays.map((cell) =>
                                  cell.day === null ? (
                                    <div key={cell.iso} />
                                  ) : (
                                    <button
                                      key={cell.iso}
                                      type="button"
                                      onClick={() => setDraftDate(cell.iso)}
                                      className={`flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-medium ${
                                        draftDate === cell.iso
                                          ? 'bg-[#1877F2] font-bold text-white'
                                          : 'text-[#050505] hover:bg-[#E7F3FF]'
                                      }`}
                                    >
                                      {cell.day}
                                    </button>
                                  )
                                )}
                              </div>

                              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#CED0D4] px-2.5 py-1.5">
                                <Clock className="h-3.5 w-3.5 text-[#65676B]" />
                                <div className="flex-1">
                                  <div className="text-[9px] text-[#65676B]">Time</div>
                                  <input
                                    type="time"
                                    value={draftTime}
                                    onChange={(e) => setDraftTime(e.target.value)}
                                    className="w-full text-xs font-semibold text-[#050505] focus:outline-none"
                                  />
                                </div>
                              </div>

                              <div className="mt-3 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeItems(
                                      items.map((x) =>
                                        x.id === item.id ? { ...x, status: 'published' } : x
                                      )
                                    );
                                    setOpenScheduleRowId(null);
                                  }}
                                  className="flex-1 rounded-md bg-[#E4E6EB] py-1.5 text-xs font-semibold text-[#050505] hover:bg-[#D8DADF]"
                                >
                                  Reset
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onChangeItems(
                                      items.map((x) =>
                                        x.id === item.id
                                          ? {
                                              ...x,
                                              status: 'scheduled',
                                              scheduledDate: draftDate || x.scheduledDate,
                                              scheduledTime: draftTime || '19:00',
                                            }
                                          : x
                                      )
                                    );
                                    setOpenScheduleRowId(null);
                                  }}
                                  className="flex-1 rounded-md bg-[#1877F2] py-1.5 text-xs font-semibold text-white hover:bg-[#166FE5]"
                                >
                                  Apply
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Copyright status */}
                    <div className="flex min-w-[110px] items-center gap-1.5 text-[11px] text-[#65676B]">
                      {item.copyrightStatus === 'checking' ? (
                        <>
                          <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#CBD5E1] border-t-[#1877F2]" />
                          <span className="leading-tight">Checking for copyrighted content</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span className="leading-tight font-medium text-emerald-700">
                            Safe to publish!
                          </span>
                        </>
                      )}
                    </div>

                    {/* Edit video pencil (matches image_67d8f01d tooltip) + Delete */}
                    <div className="flex items-center gap-1">
                      <div className="group relative">
                        <button
                          type="button"
                          onClick={() => onOpenEditor(item.id)}
                          aria-label="Edit video"
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-[#050505] hover:bg-[#E4E6EB] ${
                            rowIdx === 0 ? 'ring-2 ring-[#1877F2]' : ''
                          }`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <div className="pointer-events-none absolute top-full left-1/2 z-30 mt-1 -translate-x-1/2 rounded bg-[#050505] px-2 py-1 text-[10px] font-medium whitespace-nowrap text-white opacity-0 shadow transition-opacity group-hover:opacity-100">
                          Edit video
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChangeItems(items.filter((x) => x.id !== item.id))}
                        aria-label="Remove video"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#050505] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EB] bg-[#F7F8FA] px-5 py-3">
            <span className="text-[11px] text-[#65676B]">
              {allUploaded
                ? L(
                    'সব ভিডিও আপলোড ও কপিরাইট চেক সম্পন্ন! Save চাপুন।',
                    'सभी वीडियो अपलोड व कॉपीराइट चेक पूरे! Save दबाएं।',
                    'All videos uploaded & verified safe. Click Save to push them into Content Library & Planner.'
                  )
                : L(
                    'ভিডিও আপলোড ও কপিরাইট চেক চলছে... (অপেক্ষা করুন বা Save করে পরের ধাপে যান)',
                    'वीडियो अपलोड और कॉपीराइट चेक चल रहा है...',
                    'Uploading & checking copyright...'
                  )}
            </span>
            <button
              type="button"
              onClick={onSaveBatch}
              disabled={items.length === 0}
              className={`rounded-lg px-7 py-2 text-xs font-bold transition-colors ${
                allUploaded
                  ? 'bg-[#1877F2] text-white hover:bg-[#166FE5]'
                  : 'bg-[#E4E6EB] text-[#606770] hover:bg-[#D8DADF]'
              }`}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. CREATE REEL EDITOR SCREEN (matches image_3e955550.png)          */
/* ------------------------------------------------------------------ */
interface ReelEditorViewProps {
  guideLanguage: GuideLanguage;
  pageName: string;
  post: SyncedSuitePost;
  playlists: string[];
  onSave: (updated: SyncedSuitePost) => void;
  onCancel: () => void;
}

export function ReelEditorView({
  guideLanguage,
  pageName,
  post,
  playlists,
  onSave,
  onCancel,
}: ReelEditorViewProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);
  const [draft, setDraft] = useState<SyncedSuitePost>(post);
  const [previewMode, setPreviewMode] = useState<'Reels' | 'Feed' | 'Profile'>('Reels');
  const [copied, setCopied] = useState(false);

  const ctaOptions: Array<{ id: SuiteCtaType; label: string; icon: typeof MessageCircle }> = [
    { id: 'Get messages', label: 'Get messages', icon: MessageCircle },
    { id: 'Get WhatsApp messages', label: 'Get WhatsApp messages', icon: MessageCircle },
    { id: 'Get calls', label: 'Get calls', icon: Phone },
  ];

  const handleCopy = async () => {
    const ok = await copyText(draft.caption);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex h-full flex-col bg-[#F0F2F5] text-[#1C1E21]">
      {/* Guide strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-[11px] text-[#1E3A8A]">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#1877F2] px-2 py-0.5 text-[10px] font-bold text-white">
            STEP 6 / 6
          </span>
          <span className="font-semibold">
            {L(
              'Create reel এডিটর: CTA বাটন, Thumbnail, Add AI label, Share to story, Playlist ও Boost post সেট করে Save দিন।',
              'Create reel एडिटर: CTA बटन, Thumbnail, AI label, Playlist और Boost post सेट करके Save करें।',
              'Reel Editor: Configure CTA button, Thumbnail frame, AI label, Share to story, Playlist, and Boost post toggle, then Save.'
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1 rounded-md border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>{L('Bulk-upload-এ ফিরুন', 'वापस जाएं', 'Back to Bulk upload')}</span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Left Editor Panel */}
        <div className="flex w-full flex-col border-r border-[#CED0D4] bg-white lg:w-[390px] lg:shrink-0">
          <div className="flex-1 overflow-y-auto p-4">
            <h3 className="text-[17px] font-bold text-[#050505]">Create reel</h3>

            {/* Quick meta chips */}
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setDraft((d) => ({ ...d, location: d.location ? '' : 'Kolkata, West Bengal' }))
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  draft.location
                    ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#CED0D4] text-[#050505]'
                }`}
              >
                <MapPin className="h-3 w-3" />
                <span>{draft.location || 'Location'}</span>
              </button>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#CED0D4] px-2.5 py-1 text-[11px] text-[#050505]">
                <Smile className="h-3 w-3" />
                Feeling/activity
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#CED0D4] px-2.5 py-1 text-[11px] text-[#050505]">
                <Users className="h-3 w-3" />
                Tag/collaborate
              </span>
            </div>

            {/* Caption */}
            <div className="relative mt-3">
              <textarea
                rows={4}
                value={draft.caption}
                onChange={(e) => setDraft((d) => ({ ...d, caption: e.target.value }))}
                placeholder="Describe your reel..."
                className="w-full rounded-lg border border-[#CED0D4] p-3 pr-14 text-xs leading-relaxed text-[#050505] focus:border-[#1877F2] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="absolute top-2 right-2 inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 text-[10px] font-semibold text-[#1E40AF]"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Uploaded media */}
            <div className="mt-4">
              <div className="text-xs font-bold text-[#050505]">Uploaded media</div>
              <div
                className="relative mt-2 h-24 w-20 overflow-hidden rounded-lg shadow"
                style={{ background: FRAME_GRADIENTS[draft.thumbnailIndex % FRAME_GRADIENTS.length] }}
              >
                <span className="absolute top-1 left-1 rounded bg-black/50 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  Edit
                </span>
                <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1 text-[9px] font-bold text-white">
                  0:45
                </span>
              </div>
            </div>

            {/* CTA buttons row */}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {ctaOptions.map((opt) => {
                const Icon = opt.icon;
                const active = draft.ctaType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, ctaType: opt.id }))}
                    className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center text-[10px] font-semibold transition-colors ${
                      active
                        ? 'border-[#1877F2] bg-[#EFF6FF] text-[#1877F2]'
                        : 'border-[#E4E6EB] bg-[#F7F8FA] text-[#050505] hover:bg-[#EBEDF0]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="leading-tight">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Thumbnail frames */}
            <div className="mt-4">
              <div className="text-xs font-bold text-[#050505]">Thumbnail</div>
              <div className="mt-2 flex items-center gap-2">
                {FRAME_GRADIENTS.map((grad, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, thumbnailIndex: idx }))}
                    style={{ background: grad }}
                    className={`h-16 w-12 rounded-md transition-all ${
                      draft.thumbnailIndex === idx
                        ? 'ring-2 ring-[#1877F2] ring-offset-1'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    title={`Select frame ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            {/* Share options */}
            <div className="mt-5 space-y-3 border-t border-[#E4E6EB] pt-4">
              <div className="text-xs font-bold text-[#050505]">Share</div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#65676B]" />
                  <div>
                    <div className="font-semibold text-[#050505]">Post audience</div>
                    <div className="text-[11px] text-[#65676B]">Public</div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#65676B]" />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 text-[#65676B]" />
                  <div>
                    <div className="font-semibold text-[#050505]">Add AI label</div>
                    <div className="text-[10px] leading-snug text-[#65676B]">
                      Turn ON only if video/voice contains realistic AI-generated content.
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.aiLabel}
                  onChange={(e) => setDraft((d) => ({ ...d, aiLabel: e.target.checked }))}
                  className="h-4 w-4 accent-[#1877F2]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#65676B]" />
                  <div>
                    <div className="font-semibold text-[#050505]">Share to groups</div>
                    <div className="text-[10px] text-[#65676B]">{draft.shareToGroups ? 'On' : 'Off'}</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.shareToGroups}
                  onChange={(e) => setDraft((d) => ({ ...d, shareToGroups: e.target.checked }))}
                  className="h-4 w-4 accent-[#1877F2]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#65676B]" />
                  <div>
                    <div className="font-semibold text-[#050505]">Share to story</div>
                    <div className="text-[10px] text-[#65676B]">{draft.shareToStory ? 'On' : 'Off'}</div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.shareToStory}
                  onChange={(e) => setDraft((d) => ({ ...d, shareToStory: e.target.checked }))}
                  className="h-4 w-4 accent-[#1877F2]"
                />
              </label>

              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-[#65676B]" />
                  <span className="font-semibold text-[#050505]">Add to playlist</span>
                </div>
                <select
                  value={draft.playlistName}
                  onChange={(e) => setDraft((d) => ({ ...d, playlistName: e.target.value }))}
                  className="max-w-[160px] rounded border border-[#CED0D4] px-2 py-1 text-[11px] text-[#050505]"
                >
                  <option value="">None</option>
                  {(playlists.length ? playlists : ['Customer Proof', 'Product Showcase', 'Offers']).map(
                    (pl) => (
                      <option key={pl} value={pl}>
                        {pl}
                      </option>
                    )
                  )}
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-2.5 text-xs">
                <div>
                  <div className="font-bold text-[#1E3A8A]">Boost post / Use in Ad</div>
                  <div className="text-[10px] text-[#1D4ED8]">
                    {L(
                      'চালু রাখলে Ads Manager-এ Use Existing Post হিসেবে ব্যবহার করতে পারবেন।',
                      'चालू रखें ताकि Ads Manager में Use Existing Post बन सके।',
                      'Flags this reel to reuse as a paid ad with social proof.'
                    )}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.useAsAd}
                  onChange={(e) => setDraft((d) => ({ ...d, useAsAd: e.target.checked }))}
                  className="h-4 w-4 accent-[#1877F2]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-[#65676B]" />
                  <div>
                    <div className="font-semibold text-[#050505]">Remixing and use of original audio</div>
                    <div className="text-[10px] text-[#65676B]">
                      {draft.remixEnabled ? 'Allowed' : 'Disabled'}
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.remixEnabled}
                  onChange={(e) => setDraft((d) => ({ ...d, remixEnabled: e.target.checked }))}
                  className="h-4 w-4 accent-[#1877F2]"
                />
              </label>
            </div>
          </div>

          {/* Bottom Safe / Schedule / Save */}
          <div className="border-t border-[#E4E6EB] bg-white px-4 py-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Your reel is safe to publish!</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSave({ ...draft, status: 'scheduled' })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#E4E6EB] py-2 text-xs font-semibold text-[#050505] hover:bg-[#D8DADF]"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Schedule</span>
              </button>
              <button
                type="button"
                onClick={() => onSave({ ...draft, copyrightStatus: 'safe', uploadProgress: 100 })}
                className="flex-[1.5] rounded-lg bg-[#1877F2] py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
              >
                Save
              </button>
            </div>
          </div>
        </div>

        {/* Right Live 9:16 Preview */}
        <div className="flex flex-1 flex-col items-center justify-center bg-[#F0F2F5] p-6">
          <div className="mb-4 flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
            {(['Reels', 'Feed', 'Profile'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPreviewMode(tab)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                  previewMode === tab ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#65676B] hover:bg-[#F0F2F5]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div
            className={`relative overflow-hidden rounded-2xl shadow-2xl transition-all ${
              previewMode === 'Feed' ? 'h-[360px] w-[300px]' : 'h-[470px] w-[265px]'
            }`}
            style={{ background: FRAME_GRADIENTS[draft.thumbnailIndex % FRAME_GRADIENTS.length] }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />
            <div className="relative flex h-full flex-col justify-between p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                  {previewMode} Preview
                </span>
                {draft.aiLabel && (
                  <span className="rounded bg-white/20 px-2 py-0.5 text-[9px] font-semibold backdrop-blur-sm">
                    AI info
                  </span>
                )}
              </div>

              <div className="my-auto text-center">
                <div className="mx-auto inline-block rounded-xl bg-black/40 px-3 py-2 text-sm font-bold leading-snug shadow-lg backdrop-blur-sm">
                  {draft.hookLine || draft.title}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1877F2] text-xs font-bold">
                    {(pageName || 'B').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold">{pageName || 'Your Business Page'}</div>
                    {draft.playlistName && (
                      <div className="truncate text-[10px] text-white/80">
                        Playlist: {draft.playlistName}
                      </div>
                    )}
                  </div>
                </div>
                <p className="line-clamp-3 text-[11px] leading-snug text-white/95">
                  {draft.caption}
                </p>
                {draft.ctaType !== 'None' && (
                  <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1877F2] py-1.5 text-[11px] font-bold text-white shadow">
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{draft.ctaType}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
