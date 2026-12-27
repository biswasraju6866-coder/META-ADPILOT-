import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Copy,
  ExternalLink,
  FileText,
  Film,
  FlaskConical,
  Grid,
  HelpCircle,
  Home,
  Inbox,
  LayoutDashboard,
  Layers,
  ListVideo,
  Loader2,
  Megaphone,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  Users,
  Video,
  Wrench,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage } from '../types/campaign';
import {
  buildDefaultToolActivations,
  getSuiteBusinessKey,
  getTodayIsoOffset,
  loadBusinessSuitePlans,
  saveBusinessSuitePlans,
  type BusinessSuitePlan,
  type BusinessSuiteShell,
  type BusinessSuiteViewId,
  type SuitePostStatus,
  type SyncedSuitePost,
} from '../types/businessSuiteReplica';
import { loadLearnedStrategies, matchLearnedStrategiesToBusiness } from '../types/strategyBrain';
import { tr } from '../data/presets';
import { safeParseJsonResponse } from '../utils/safeFetchJson';
import {
  BulkUploadDropModal,
  BulkUploadItemsView,
  ReelEditorView,
} from './BulkUploadReelFlow';

interface BusinessSuiteReplicaWorkspaceProps {
  business: BusinessProfile;
  plan: CampaignPlan | null;
  activeCampaignId?: string | null;
  guideLanguage: GuideLanguage;
  onOpenAdsManager: () => void;
}

const THUMB_GRADIENTS = [
  'linear-gradient(135deg, #0b3c96 0%, #2473ee 55%, #38bdf8 100%)',
  'linear-gradient(135deg, #0f766e 0%, #0ea5e9 55%, #34d399 100%)',
  'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 55%, #f59e0b 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0284c7 55%, #38bdf8 100%)',
];

function copyToClipboard(text: string): Promise<boolean> {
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

export function BusinessSuiteReplicaWorkspace({
  business,
  plan,
  activeCampaignId,
  guideLanguage,
  onOpenAdsManager,
}: BusinessSuiteReplicaWorkspaceProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const businessKey = useMemo(
    () => getSuiteBusinessKey(business.companyName || business.facebookPageName),
    [business.companyName, business.facebookPageName]
  );
  const pageName =
    business.facebookPageName?.trim() || business.companyName?.trim() || 'Your Business Page';

  const [savedPlans, setSavedPlans] = useState<BusinessSuitePlan[]>(() => loadBusinessSuitePlans());
  const [shell, setShell] = useState<BusinessSuiteShell>('mbs');
  const [activeView, setActiveView] = useState<BusinessSuiteViewId>('home');
  const [contentTab, setContentTab] = useState<SuitePostStatus>('published');
  const [searchQuery, setSearchQuery] = useState('');
  const [createDropdownOpen, setCreateDropdownOpen] = useState(false);
  const [dashCreateOpen, setDashCreateOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkItems, setBulkItems] = useState<SyncedSuitePost[]>([]);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [showGuideDrawer, setShowGuideDrawer] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [igConnected, setIgConnected] = useState(false);

  const activeSuitePlan = useMemo(
    () => savedPlans.find((p) => p.businessKey === businessKey) || null,
    [savedPlans, businessKey]
  );

  const toolActivations = useMemo(
    () =>
      activeSuitePlan?.toolActivations?.length
        ? activeSuitePlan.toolActivations
        : buildDefaultToolActivations(business, plan, guideLanguage),
    [activeSuitePlan, business, plan, guideLanguage]
  );

  const activeToolSet = useMemo(
    () => new Set(toolActivations.filter((t) => t.activeForStrategy).map((t) => t.toolId)),
    [toolActivations]
  );

  useEffect(() => {
    saveBusinessSuitePlans(savedPlans);
  }, [savedPlans]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  const handleCopy = async (id: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (!ok) return;
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const updateActivePlanPosts = (updater: (posts: SyncedSuitePost[]) => SyncedSuitePost[]) => {
    setSavedPlans((prev) => {
      const idx = prev.findIndex((p) => p.businessKey === businessKey);
      if (idx === -1) {
        const fresh: BusinessSuitePlan = {
          id: `suite_${Date.now()}`,
          businessKey,
          campaignId: activeCampaignId || undefined,
          createdAt: new Date().toISOString(),
          pageName,
          executiveSummary: '',
          syncStrategyVerdict: '',
          existingPostVsUploadNewGuide: '',
          playlists: ['Customer Proof', 'Product Showcase'],
          posts: updater([]),
          inboxAutomations: [],
          toolActivations: buildDefaultToolActivations(business, plan, guideLanguage),
          recommendedWeeklyRhythm: [],
          instagramConnectTip: '',
        };
        return [fresh, ...prev];
      }
      return prev.map((p, i) => (i === idx ? { ...p, posts: updater(p.posts) } : p));
    });
  };

  const handleGenerateSyncedPlan = async () => {
    if (!business.companyName?.trim() && !business.productOrService?.trim()) {
      setGenError(
        L(
          'আগে Business Brief-এ আপনার কোম্পানির নাম বা প্রোডাক্ট লিখুন।',
          'पहले Business Brief में कंपनी का नाम या प्रोडक्ट लिखें।',
          'Enter your company name or product/service in Business Brief first.'
        )
      );
      return;
    }

    setIsGenerating(true);
    setGenError(null);
    try {
      const matched = matchLearnedStrategiesToBusiness(loadLearnedStrategies(), business);
      const response = await fetch('/api/agent/generate-business-suite-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business: {
            ...business,
            learnedStrategies: matched.map((m) => m.strategy),
          },
          plan,
          guideLanguage,
        }),
      });

      const parsed = await safeParseJsonResponse<{
        suitePlan?: {
          executiveSummary?: string;
          syncStrategyVerdict?: string;
          existingPostVsUploadNewGuide?: string;
          instagramConnectTip?: string;
          playlists?: string[];
          recommendedWeeklyRhythm?: string[];
          inboxAutomations?: Array<{ trigger: string; reply: string; goal: string }>;
          posts?: Array<Record<string, unknown>>;
        };
      }>(response, 'Could not generate Business Suite plan.');

      if (!parsed.ok || !parsed.data?.suitePlan) {
        throw new Error(parsed.error || 'Could not generate Business Suite plan.');
      }

      const raw = parsed.data.suitePlan;
      const mappedPosts: SyncedSuitePost[] = (Array.isArray(raw.posts) ? raw.posts : []).map(
        (p, idx) => {
          const type =
            p.type === 'reel' || p.type === 'story' || p.type === 'ad_post' ? p.type : 'post';
          const status =
            p.status === 'scheduled' || p.status === 'draft' || p.status === 'ad_post'
              ? p.status
              : type === 'ad_post'
                ? 'ad_post'
                : 'published';
          const dayOffset = Number.isFinite(Number(p.dayOffset)) ? Number(p.dayOffset) : idx;
          return {
            id: `post_${Date.now()}_${idx}`,
            type,
            status,
            title: String(p.title || `Post ${idx + 1}`),
            hookLine: String(p.hookLine || p.title || ''),
            caption: String(p.caption || ''),
            ctaType:
              p.ctaType === 'Get messages' ||
              p.ctaType === 'Get WhatsApp messages' ||
              p.ctaType === 'Get calls' ||
              p.ctaType === 'Learn more'
                ? p.ctaType
                : 'Get WhatsApp messages',
            scheduledDate: getTodayIsoOffset(dayOffset),
            scheduledTime: String(p.scheduledTime || '19:00'),
            playlistName: String(p.playlistName || (Array.isArray(raw.playlists) ? raw.playlists[0] || '' : '')),
            location: business.targetLocation || '',
            collaborator: '',
            peopleTag: '',
            aiLabel: false,
            shareToStory: Boolean(p.shareToStory),
            shareToGroups: Boolean(p.shareToGroups),
            remixEnabled: true,
            useAsAd: Boolean(p.useAsAd),
            boostRecommended: Boolean(p.boostRecommended),
            highQualityCreative: idx % 2 === 0,
            strategyReason: String(p.strategyReason || ''),
            thumbnailIndex: idx % THUMB_GRADIENTS.length,
            uploadProgress: 100,
            copyrightStatus: 'safe',
            viewsCount: 0,
            viewersCount: 0,
            engagementCount: 0,
            followsCount: 0,
            impressionsCount: 0,
            commentsCount: 0,
            watchTimeLabel: '0s',
          };
        }
      );

      const newPlan: BusinessSuitePlan = {
        id: `suite_${Date.now()}`,
        businessKey,
        campaignId: activeCampaignId || undefined,
        createdAt: new Date().toISOString(),
        pageName,
        executiveSummary: String(raw.executiveSummary || ''),
        syncStrategyVerdict: String(raw.syncStrategyVerdict || ''),
        existingPostVsUploadNewGuide: String(raw.existingPostVsUploadNewGuide || ''),
        instagramConnectTip: String(raw.instagramConnectTip || ''),
        playlists: Array.isArray(raw.playlists) ? raw.playlists.map(String).filter(Boolean) : [],
        recommendedWeeklyRhythm: Array.isArray(raw.recommendedWeeklyRhythm)
          ? raw.recommendedWeeklyRhythm.map(String).filter(Boolean)
          : [],
        inboxAutomations: Array.isArray(raw.inboxAutomations) ? raw.inboxAutomations : [],
        posts: mappedPosts,
        toolActivations: buildDefaultToolActivations(business, plan, guideLanguage),
      };

      setSavedPlans((prev) => [newPlan, ...prev.filter((p) => p.businessKey !== businessKey)]);
      showToast(
        L(
          'ক্যাম্পেইনের সাথে সিঙ্ক করে Business Suite প্ল্যান তৈরি হয়েছে ✓',
          'कैंपेन के साथ सिंक होकर Business Suite प्लान तैयार ✓',
          'Synced Business Suite plan generated ✓'
        )
      );
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not generate Business Suite plan.');
    } finally {
      setIsGenerating(false);
    }
  };

  const posts = useMemo(() => activeSuitePlan?.posts || [], [activeSuitePlan]);
  const playlists = useMemo(
    () => activeSuitePlan?.playlists || ['Customer Proof', 'Product Showcase', 'Offers'],
    [activeSuitePlan]
  );

  const syncedReels = useMemo(() => posts.filter((p) => p.type === 'reel'), [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (activeView === 'content_stories' && p.type !== 'story') return false;
      if (activeView === 'content_clips' && p.type !== 'reel') return false;
      if (activeView === 'content' || activeView === 'dashboard_library') {
        if (contentTab === 'ad_post' ? !p.useAsAd && p.status !== 'ad_post' : p.status !== contentTab) {
          return false;
        }
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.playlistName.toLowerCase().includes(q)
      );
    });
  }, [posts, activeView, contentTab, searchQuery]);

  const openBulkUploadModal = () => {
    setCreateDropdownOpen(false);
    setDashCreateOpen(false);
    setBulkModalOpen(true);
  };

  const handleLoadFilesIntoBulk = (files: Array<{ name: string }>) => {
    const base = files.map((f, idx): SyncedSuitePost => {
      const cleanTitle = f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      const matchedReel = syncedReels[idx];
      return {
        id: `bulk_${Date.now()}_${idx}`,
        type: 'reel',
        status: 'published',
        title: matchedReel?.title || cleanTitle || `Video ${idx + 1}`,
        hookLine: matchedReel?.hookLine || cleanTitle || `Hook ${idx + 1}`,
        caption: matchedReel?.caption || `${cleanTitle} — ${pageName}`,
        ctaType: matchedReel?.ctaType || 'Get WhatsApp messages',
        scheduledDate: getTodayIsoOffset(idx + 1),
        scheduledTime: idx % 2 === 0 ? '19:00' : '11:30',
        playlistName: matchedReel?.playlistName || playlists[0] || '',
        location: business.targetLocation || '',
        collaborator: '',
        peopleTag: '',
        aiLabel: false,
        shareToStory: true,
        shareToGroups: false,
        remixEnabled: true,
        useAsAd: true,
        boostRecommended: true,
        highQualityCreative: true,
        strategyReason: matchedReel?.strategyReason || '',
        thumbnailIndex: idx % THUMB_GRADIENTS.length,
        uploadProgress: 12,
        copyrightStatus: 'checking',
        viewsCount: 0,
        viewersCount: 0,
        engagementCount: 0,
        followsCount: 0,
        impressionsCount: 0,
        commentsCount: 0,
        watchTimeLabel: '0s',
      };
    });
    setBulkItems((prev) => [...prev, ...base]);
    setBulkModalOpen(false);
    setActiveView('bulk_upload_items');
  };

  const handleLoadSyncedReelsIntoBulk = () => {
    const source =
      syncedReels.length > 0
        ? syncedReels
        : [
            {
              id: `bulk_demo_1`,
              type: 'reel' as const,
              status: 'scheduled' as const,
              title: `${pageName} Showcase Reel 1`,
              hookLine: `Why customers choose ${pageName}`,
              caption: `See how ${pageName} delivers ${business.productOrService || 'trusted quality'}. Message us for details!`,
              ctaType: 'Get WhatsApp messages' as const,
              scheduledDate: getTodayIsoOffset(1),
              scheduledTime: '19:00',
              playlistName: playlists[0] || 'Customer Proof',
              location: business.targetLocation || '',
              collaborator: '',
              peopleTag: '',
              aiLabel: false,
              shareToStory: true,
              shareToGroups: false,
              remixEnabled: true,
              useAsAd: true,
              boostRecommended: true,
              highQualityCreative: true,
              strategyReason: 'Builds video-view custom audience for retargeting.',
              thumbnailIndex: 0,
              uploadProgress: 15,
              copyrightStatus: 'checking' as const,
              viewsCount: 0,
              viewersCount: 0,
              engagementCount: 0,
              followsCount: 0,
              impressionsCount: 0,
              commentsCount: 0,
              watchTimeLabel: '0s',
            },
            {
              id: `bulk_demo_2`,
              type: 'reel' as const,
              status: 'scheduled' as const,
              title: `${pageName} Offer Reel 2`,
              hookLine: business.keyOffer || `Direct quote from ${pageName}`,
              caption: `${business.keyOffer || 'Special offer available this week'} — DM or WhatsApp ${pageName} today.`,
              ctaType: 'Get messages' as const,
              scheduledDate: getTodayIsoOffset(2),
              scheduledTime: '11:30',
              playlistName: playlists[0] || 'Offers',
              location: business.targetLocation || '',
              collaborator: '',
              peopleTag: '',
              aiLabel: false,
              shareToStory: true,
              shareToGroups: false,
              remixEnabled: true,
              useAsAd: true,
              boostRecommended: true,
              highQualityCreative: true,
              strategyReason: 'Direct conversion angle synced with ad copy.',
              thumbnailIndex: 1,
              uploadProgress: 5,
              copyrightStatus: 'checking' as const,
              viewsCount: 0,
              viewersCount: 0,
              engagementCount: 0,
              followsCount: 0,
              impressionsCount: 0,
              commentsCount: 0,
              watchTimeLabel: '0s',
            },
          ];

    setBulkItems(
      source.map((r, idx) => ({
        ...r,
        id: `bulk_${Date.now()}_${idx}`,
        uploadProgress: idx === 0 ? 18 : 4,
        copyrightStatus: 'checking',
      }))
    );
    setBulkModalOpen(false);
    setActiveView('bulk_upload_items');
  };

  const handleSaveBulkBatch = () => {
    const finalized = bulkItems.map((i) => ({
      ...i,
      uploadProgress: 100,
      copyrightStatus: 'safe' as const,
    }));
    updateActivePlanPosts((existing) => [...finalized, ...existing]);
    setBulkItems([]);
    setContentTab('scheduled');
    setActiveView(shell === 'dashboard' ? 'dashboard_library' : 'content');
    showToast(
      L(
        `${finalized.length}টি রিল Content Library ও Planner-এ সেভ হয়েছে ✓`,
        `${finalized.length} रील्स Content Library व Planner में सेव हुईं ✓`,
        `Saved ${finalized.length} reel(s) into Content Library & Planner ✓`
      )
    );
  };

  const activeEditingPost = useMemo(() => {
    if (!editingPostId) return null;
    return (
      bulkItems.find((i) => i.id === editingPostId) ||
      posts.find((p) => p.id === editingPostId) ||
      null
    );
  }, [editingPostId, bulkItems, posts]);

  const handleSaveEditedPost = (updated: SyncedSuitePost) => {
    if (bulkItems.some((i) => i.id === updated.id)) {
      setBulkItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setEditingPostId(null);
      setActiveView('bulk_upload_items');
    } else {
      updateActivePlanPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditingPostId(null);
      setActiveView(shell === 'dashboard' ? 'dashboard_library' : 'content');
    }
    showToast(
      L('রিল এডিট সেভ হয়েছে ✓', 'रील एडिट सेव हुआ ✓', 'Reel settings saved ✓')
    );
  };

  const switchShell = (next: BusinessSuiteShell) => {
    setShell(next);
    setCreateDropdownOpen(false);
    setDashCreateOpen(false);
    if (next === 'dashboard') {
      setActiveView('dashboard_library');
    } else {
      setActiveView('home');
    }
  };

  const currentGuideTool = useMemo(() => {
    if (activeView === 'bulk_upload_items' || activeView === 'reel_editor') {
      return toolActivations.find((t) => t.toolId === 'bulk_upload');
    }
    if (activeView === 'dashboard_library') {
      return toolActivations.find((t) => t.toolId === 'dashboard_library');
    }
    if (activeView === 'creator_hub') {
      return toolActivations.find((t) => t.toolId === 'creator_hub');
    }
    if (activeView === 'planner') return toolActivations.find((t) => t.toolId === 'planner');
    if (activeView === 'inbox') return toolActivations.find((t) => t.toolId === 'inbox');
    if (activeView === 'insights') return toolActivations.find((t) => t.toolId === 'insights');
    if (activeView === 'ads') return toolActivations.find((t) => t.toolId === 'ads_sync');
    if (activeView === 'playlists') return toolActivations.find((t) => t.toolId === 'playlists');
    if (activeView === 'monetisation') return toolActivations.find((t) => t.toolId === 'monetisation');
    if (activeView === 'settings') return toolActivations.find((t) => t.toolId === 'settings');
    if (activeView.startsWith('content')) return toolActivations.find((t) => t.toolId === 'content');
    return toolActivations.find((t) => t.toolId === 'home');
  }, [activeView, toolActivations]);

  const mbsSidebarItems: Array<{
    id: BusinessSuiteViewId | 'ads_manager';
    label: string;
    icon: typeof Home;
    toolKey?: string;
    badge?: string;
  }> = [
    { id: 'home', label: 'Home', icon: Home, toolKey: 'home' },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'ads_manager', label: 'Ads Manager', icon: Megaphone, toolKey: 'ads_sync' },
    { id: 'inbox', label: 'Inbox', icon: Inbox, toolKey: 'inbox', badge: '•' },
    { id: 'content', label: 'Content', icon: FileText, toolKey: 'content' },
    { id: 'creator_hub', label: 'Creator Marketing', icon: Users, toolKey: 'creator_hub' },
    { id: 'planner', label: 'Planner', icon: CalendarDays, toolKey: 'planner' },
    { id: 'ads', label: 'Ads', icon: Megaphone, toolKey: 'ads_sync' },
    { id: 'insights', label: 'Insights', icon: BarChart3, toolKey: 'insights' },
    { id: 'monetisation', label: 'Monetisation', icon: CircleDollarSign, toolKey: 'monetisation' },
    { id: 'settings', label: 'Settings', icon: Settings, toolKey: 'settings' },
  ];

  const renderPostStatusTabs = (compact = false) => {
    const tabs: Array<{ id: SuitePostStatus; label: string }> = compact
      ? [
          { id: 'published', label: 'Published' },
          { id: 'scheduled', label: 'Scheduled' },
          { id: 'draft', label: 'Drafts' },
        ]
      : [
          { id: 'published', label: 'Published' },
          { id: 'scheduled', label: 'Scheduled' },
          { id: 'draft', label: 'Drafts' },
          { id: 'expiring', label: 'Expiring' },
          { id: 'expired', label: 'Expired' },
          { id: 'ad_post', label: 'Ad posts' },
        ];
    return (
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E4E6EB] pb-2">
        {tabs.map((tab) => {
          const active = contentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setContentTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#E7F3FF] text-[#1877F2]'
                  : 'text-[#65676B] hover:bg-[#F0F2F5] hover:text-[#050505]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  };

  const renderCenterSurface = () => {
    if (activeView === 'bulk_upload_items') {
      return (
        <BulkUploadItemsView
          guideLanguage={guideLanguage}
          items={bulkItems}
          playlists={playlists}
          onChangeItems={setBulkItems}
          onAddMoreVideos={() => setBulkModalOpen(true)}
          onOpenEditor={(id) => {
            setEditingPostId(id);
            setActiveView('reel_editor');
          }}
          onSaveBatch={handleSaveBulkBatch}
          onBack={() => setActiveView(shell === 'dashboard' ? 'dashboard_library' : 'content')}
        />
      );
    }

    if (activeView === 'reel_editor' && activeEditingPost) {
      return (
        <ReelEditorView
          guideLanguage={guideLanguage}
          pageName={pageName}
          post={activeEditingPost}
          playlists={playlists}
          onSave={handleSaveEditedPost}
          onCancel={() =>
            setActiveView(
              bulkItems.some((i) => i.id === activeEditingPost.id)
                ? 'bulk_upload_items'
                : shell === 'dashboard'
                  ? 'dashboard_library'
                  : 'content'
            )
          }
        />
      );
    }

    /* FACEBOOK BUSINESS DASHBOARD -> CONTENT LIBRARY (image_7832b23f & 5f2820bb) */
    if (shell === 'dashboard' && activeView === 'dashboard_library') {
      return (
        <div className="flex h-full flex-col bg-[#F0F2F5] text-[#1C1E21]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {/* IG Sync Banner */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E6EB] bg-white px-4 py-3 shadow-xs">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E7F3FF] text-[#1877F2]">
                  <ExternalLink className="h-3.5 w-3.5" />
                </span>
                <div>
                  <div className="font-semibold text-[#050505]">
                    Your connected Instagram content is now shown in your Content Library
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShell('mbs');
                      setActiveView('settings');
                    }}
                    className="font-semibold text-[#1877F2] hover:underline"
                  >
                    View or set up your connected account
                  </button>
                </div>
              </div>
              {igConnected && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  IG Linked ✓
                </span>
              )}
            </div>

            {/* Content Library Main Card */}
            <div className="rounded-xl border border-[#CED0D4] bg-white p-4 shadow-xs sm:p-5">
              <h2 className="text-[20px] font-bold text-[#050505]">Content Library</h2>
              <div className="mt-3">{renderPostStatusTabs(true)}</div>

              {/* Toolbar */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 max-w-xs">
                  <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for posts"
                    className="h-9 w-full rounded-full bg-[#F0F2F5] pr-3 pl-9 text-xs text-[#050505] placeholder:text-[#65676B] focus:outline-none focus:ring-2 focus:ring-[#1877F2]"
                  />
                </div>

                {/* + Create Dropdown (matches image_5f2820bb.png) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setDashCreateOpen((p) => !p)}
                    className="meta-blink-target inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1877F2] px-3.5 text-xs font-bold text-white hover:bg-[#166FE5]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Create</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                  {dashCreateOpen && (
                    <div className="absolute top-full left-0 z-30 mt-1.5 w-52 rounded-xl border border-[#CED0D4] bg-white p-1.5 shadow-2xl">
                      <button
                        type="button"
                        onClick={() => {
                          setDashCreateOpen(false);
                          switchShell('mbs');
                          setActiveView('content');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        <FileText className="h-4 w-4 text-[#65676B]" />
                        <span>Post</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDashCreateOpen(false);
                          switchShell('mbs');
                          setActiveView('content_stories');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        <Layers className="h-4 w-4 text-[#65676B]" />
                        <span>Story</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDashCreateOpen(false);
                          handleLoadSyncedReelsIntoBulk();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                      >
                        <Film className="h-4 w-4 text-[#65676B]" />
                        <span>Reel</span>
                      </button>
                      <button
                        type="button"
                        onClick={openBulkUploadModal}
                        className="flex w-full items-center gap-2.5 rounded-lg bg-[#E7F3FF] px-3 py-2 text-xs font-bold text-[#1877F2] hover:bg-[#DBEAFE]"
                      >
                        <Upload className="h-4 w-4" />
                        <span>Bulk upload reels</span>
                      </button>
                    </div>
                  )}
                </div>

                <span className="rounded-lg bg-[#E4E6EB] px-3 py-2 text-xs font-semibold text-[#050505]">
                  Filters ▾
                </span>
                <span className="rounded-lg bg-[#E4E6EB] px-3 py-2 text-xs font-semibold text-[#050505]">
                  Columns ▾
                </span>
                <span className="rounded-lg bg-[#E4E6EB] px-3 py-2 text-xs font-semibold text-[#050505]">
                  Last 30 days ▾
                </span>
              </div>

              {/* Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-y border-[#E4E6EB] text-[11px] font-semibold text-[#65676B]">
                    <tr>
                      <th className="py-2.5 pr-3">Preview</th>
                      <th className="px-2 py-2.5 text-right">Views</th>
                      <th className="px-2 py-2.5 text-right">Viewers</th>
                      <th className="px-2 py-2.5 text-right">Engagement</th>
                      <th className="px-2 py-2.5 text-right">Follows</th>
                      <th className="px-2 py-2.5 text-right">Impressions</th>
                      <th className="px-2 py-2.5 text-right">Comments</th>
                      <th className="px-2 py-2.5 text-right">Watch time</th>
                      <th className="px-2 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EB]">
                    {filteredPosts.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-14 text-center text-xs text-[#65676B]">
                          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F3FF] text-[#1877F2]">
                            <Film className="h-6 w-6" />
                          </div>
                          <div className="font-semibold text-[#050505]">
                            No {contentTab} posts in this tab yet
                          </div>
                          <p className="mt-1">
                            Click <strong>+ Create ▾ → Bulk upload reels</strong> or{' '}
                            <strong>Auto-Plan with Campaign</strong> above.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredPosts.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F7F8FA]">
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                                style={{ background: THUMB_GRADIENTS[p.thumbnailIndex % THUMB_GRADIENTS.length] }}
                              >
                                {p.type === 'reel' ? <Play className="h-4 w-4 fill-white" /> : <FileText className="h-4 w-4" />}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-[#050505]">{p.title}</div>
                                <div className="text-[11px] text-[#65676B]">
                                  {p.type.toUpperCase()} · {p.scheduledDate} {p.scheduledTime}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.viewsCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.viewersCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.engagementCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.followsCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.impressionsCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.commentsCount}</td>
                          <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.watchTimeLabel}</td>
                          <td className="px-2 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPostId(p.id);
                                setActiveView('reel_editor');
                              }}
                              className="rounded border border-[#CED0D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#050505] hover:bg-[#F0F2F5]"
                            >
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* META BUSINESS SUITE: HOME (image_505d1afb.png) */
    if (activeView === 'home') {
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-5xl space-y-4">
            {/* Cover Banner */}
            <div className="overflow-hidden rounded-xl border border-[#CED0D4] bg-white shadow-xs">
              <div
                className="relative flex h-40 items-end justify-between px-6 pb-4 text-white sm:h-48"
                style={{
                  background:
                    'linear-gradient(125deg, #0b3c96 0%, #1557c4 45%, #0ea5e9 100%)',
                }}
              >
                <div>
                  <div className="text-[11px] font-semibold tracking-wider uppercase text-sky-100">
                    Meta Business Suite · Live Synced Replica
                  </div>
                  <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">{pageName}</h2>
                  <p className="mt-0.5 text-xs text-blue-100">
                    {business.productOrService || 'Business Page'} · {business.targetLocation || 'Local Market'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('settings')}
                  className="hidden rounded-lg bg-black/45 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/60 sm:inline-flex"
                >
                  Edit cover photo
                </button>
              </div>

              {/* Profile & Actions Row */}
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#1877F2] text-2xl font-extrabold text-white shadow-md">
                      {pageName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-[#050505]">{pageName}</h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#65676B]">
                        <span>{pageName}</span>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIgConnected(true);
                            showToast(
                              L(
                                'Instagram লিঙ্ক গাইড সক্রিয় — Settings-এ ধাপগুলো দেখুন।',
                                'Instagram लिंक गाइड चालू — Settings देखें।',
                                'Instagram connect simulation ON — review steps in Settings.'
                              )
                            );
                          }}
                          className="font-semibold text-[#1877F2] hover:underline"
                        >
                          {igConnected ? 'Instagram connected ✓' : 'Connect Instagram'}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-medium text-[#65676B]">Page posts planned</div>
                    <div className="font-mono text-lg font-extrabold text-[#050505]">
                      {posts.length}
                    </div>
                  </div>
                </div>

                {/* Action buttons matching image_505d1afb.png */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('content')}
                    className="flex-1 min-w-[140px] rounded-lg bg-[#1877F2] px-4 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                  >
                    Create Post
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAdsManager}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] bg-white px-4 py-2 text-xs font-semibold text-[#050505] hover:bg-[#F0F2F5]"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Create ad</span>
                  </button>
                  <button
                    type="button"
                    onClick={openBulkUploadModal}
                    className="meta-blink-target inline-flex items-center gap-1.5 rounded-lg border border-[#1877F2] bg-[#E7F3FF] px-4 py-2 text-xs font-bold text-[#1877F2] hover:bg-[#DBEAFE]"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Bulk upload reels</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('content_stories');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] bg-white px-4 py-2 text-xs font-semibold text-[#050505] hover:bg-[#F0F2F5]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Create Story</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Strategy Sync Executive Card */}
            <div className="rounded-xl border border-[#BFDBFE] bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-[#050505]">
                  <Sparkles className="h-4 w-4 text-[#1877F2]" />
                  <span>
                    {L(
                      'ক্যাম্পেইন ও Business Suite একসাথে প্ল্যান (Synced Status)',
                      'कैंपेन और Business Suite सिंक्ड प्लान',
                      'Campaign + Business Suite Sync Summary'
                    )}
                  </span>
                </div>
                {plan ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    Synced with {plan.objectiveStep?.recommendedObjective} Campaign
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Page Warm-Up Mode
                  </span>
                )}
              </div>

              {activeSuitePlan ? (
                <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#334155]">
                  <p>{activeSuitePlan.executiveSummary}</p>
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <div className="rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] p-3">
                      <div className="text-[11px] font-bold text-[#1E3A8A]">
                        {L('স্ট্র্যাটেজি অনুযায়ী অ্যাক্টিভ টুলস:', 'रणनीति के अनुसार सक्रिय टूल्स:', 'Strategy Priority')}
                      </div>
                      <p className="mt-1 text-[11px] text-[#1E40AF]">
                        {activeSuitePlan.syncStrategyVerdict}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <div className="text-[11px] font-bold text-emerald-900">
                        {L('Use Existing Post নাকি নতুন Ad আপলোড?', 'Use Existing Post बनाम नया Ad?', 'Existing Post vs Upload New Ad')}
                      </div>
                      <p className="mt-1 text-[11px] text-emerald-800">
                        {activeSuitePlan.existingPostVsUploadNewGuide}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F0F2F5] p-3.5 text-xs text-[#475569]">
                  <span>
                    {L(
                      'উপরের "Auto-Plan with Campaign" বাটনে ক্লিক করলে AI আপনার ক্যাম্পেইনের সাথে মিলিয়ে ৭টি পোস্ট/রিল/স্টোরি ও অটো-রিপ্লাই বানিয়ে দেবে।',
                      'ऊपर "Auto-Plan with Campaign" क्लिक करें — AI आपके कैंपेन के साथ 7 पोस्ट/रील/स्टोरी सिंक कर देगा।',
                      'Click "Auto-Plan with Campaign" above to auto-generate 7 synced posts, reels, stories, playlists, and Inbox replies.'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateSyncedPlan}
                    disabled={isGenerating}
                    className="rounded-lg bg-[#1877F2] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                  >
                    {isGenerating ? 'Planning...' : 'Auto-Plan Now'}
                  </button>
                </div>
              )}
            </div>

            {/* To-do list */}
            <div className="rounded-xl border border-[#CED0D4] bg-white p-4 shadow-xs">
              <div className="text-sm font-bold text-[#050505]">To-do list</div>
              <p className="text-xs text-[#65676B]">
                Check unread messages, comments and other things that may require your attention.
              </p>
              <div className="mt-3 divide-y divide-[#E4E6EB] rounded-lg border border-[#E4E6EB]">
                <button
                  type="button"
                  onClick={() => setActiveView('inbox')}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs hover:bg-[#F7F8FA]"
                >
                  <div>
                    <div className="font-bold text-[#050505]">
                      Inbox &amp; Instant Reply Automations
                    </div>
                    <div className="text-[#65676B]">
                      {activeSuitePlan?.inboxAutomations?.length || 0} copy-paste replies prepared
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#65676B]" />
                </button>
                <button
                  type="button"
                  onClick={openBulkUploadModal}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs hover:bg-[#F7F8FA]"
                >
                  <div>
                    <div className="font-bold text-[#050505]">Bulk upload weekly Reels</div>
                    <div className="text-[#65676B]">
                      {syncedReels.length} reel(s) ready to queue &amp; schedule
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#65676B]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* CREATOR MARKETING HUB (image_49656210.png) */
    if (activeView === 'creator_hub') {
      return (
        <div className="flex flex-1 overflow-y-auto bg-white text-[#1C1E21]">
          <div className="hidden w-52 shrink-0 border-r border-[#E4E6EB] p-3 md:block">
            <div className="mb-2 px-2 text-sm font-bold text-[#050505]">Creator Marketing Hub</div>
            <div className="space-y-0.5 text-xs">
              <div className="rounded-lg px-2.5 py-2 text-[#65676B]">Home</div>
              <div className="mt-2 px-2 text-[10px] font-bold uppercase text-[#65676B]">Creators</div>
              <div className="rounded-lg bg-[#1E293B] px-2.5 py-2 font-semibold text-white">
                Discover creators
              </div>
              {[
                'View saved creators',
                'Manage permissions',
                'Manage campaigns',
                'Messages',
              ].map((lbl) => (
                <div key={lbl} className="rounded-lg px-2.5 py-2 text-[#334155]">
                  {lbl}
                </div>
              ))}
              <div className="mt-2 px-2 text-[10px] font-bold uppercase text-[#65676B]">Content</div>
              <div className="rounded-lg px-2.5 py-2 text-[#334155]">Browse content</div>
              <div className="rounded-lg px-2.5 py-2 text-[#334155]">Content lists</div>
            </div>
          </div>

          <div className="flex-1 p-6 sm:p-10">
            <div className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <h2 className="text-xl font-bold text-[#050505]">Explore Creator Marketing Hub</h2>
                <p className="mt-1 text-sm text-[#65676B]">
                  Grow your brand by partnering with Instagram creators.
                </p>

                <div className="mt-6 space-y-4">
                  {[
                    {
                      icon: Search,
                      title: 'Discover creators personalised to your brand',
                      desc: 'Get recommendations made from real-time Instagram data and search with filters and keywords.',
                    },
                    {
                      icon: Users,
                      title: 'Evaluate creators with trusted data',
                      desc: 'View authenticated creator demographics, audience data and engagement insights.',
                    },
                    {
                      icon: BarChart3,
                      title: 'Drive performance with partnership ads',
                      desc: 'Prioritise creators who will perform well in your ads and reels.',
                    },
                    {
                      icon: MessageSquare,
                      title: 'No platform fees',
                      desc: 'Find the right creator for your brand and campaign needs, and pay them directly.',
                    },
                  ].map((b) => {
                    const Icon = b.icon;
                    return (
                      <div key={b.title} className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F2F5] text-[#050505]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#050505]">{b.title}</div>
                          <p className="mt-0.5 text-xs text-[#65676B]">{b.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs text-[#1E3A8A]">
                  <strong>Strategy note:</strong>{' '}
                  {toolActivations.find((t) => t.toolId === 'creator_hub')?.reason}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      L(
                        'Meta Business Suite → Creator Marketing → Discover creators থেকে লোকাল ক্রিয়েটর খুঁজুন।',
                        'Discover creators से लोकल क्रिएटर चुनें।',
                        'Open Creator Marketing Hub in real Meta Business Suite to shortlist 2–3 niche creators.'
                      )
                    )
                  }
                  className="mt-5 rounded-lg bg-[#1877F2] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  Get started
                </button>
              </div>

              <div className="hidden lg:col-span-5 lg:block">
                <div className="rounded-2xl border border-[#E4E6EB] bg-gradient-to-br from-[#EFF6FF] via-white to-[#ECFDF5] p-6 text-center shadow-sm">
                  <Users className="mx-auto h-12 w-12 text-[#1877F2]" />
                  <div className="mt-3 text-sm font-bold text-[#050505]">
                    Partnership Ads Ready
                  </div>
                  <p className="mt-1 text-xs text-[#65676B]">
                    Run winning creator Reels as paid ads under both handles to cut cold-audience CPL.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* PLANNER CALENDAR */
    if (activeView === 'planner') {
      const days = Array.from({ length: 7 }, (_, i) => getTodayIsoOffset(i));
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-5xl rounded-xl border border-[#CED0D4] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#050505]">Planner (7-Day Synced Calendar)</h2>
                <p className="text-xs text-[#65676B]">
                  Organic Posts, Reels &amp; Stories aligned alongside your active paid campaign.
                </p>
              </div>
              <button
                type="button"
                onClick={openBulkUploadModal}
                className="rounded-lg bg-[#1877F2] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
              >
                + Bulk schedule reels
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
              {days.map((iso) => {
                const dayPosts = posts.filter((p) => p.scheduledDate === iso);
                return (
                  <div
                    key={iso}
                    className="flex min-h-[160px] flex-col rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-2.5"
                  >
                    <div className="border-b border-[#E4E6EB] pb-1.5 font-mono text-[11px] font-bold text-[#050505]">
                      {iso.slice(5)}
                    </div>
                    <div className="mt-2 flex-1 space-y-1.5">
                      {dayPosts.length === 0 ? (
                        <div className="text-[10px] text-[#94A3B8]">No post yet</div>
                      ) : (
                        dayPosts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setEditingPostId(p.id);
                              setActiveView('reel_editor');
                            }}
                            className="w-full rounded-md border border-[#BFDBFE] bg-white p-1.5 text-left text-[10px] shadow-xs hover:border-[#1877F2]"
                          >
                            <div className="font-bold uppercase text-[#1877F2]">
                              {p.type} · {p.scheduledTime}
                            </div>
                            <div className="line-clamp-2 font-medium text-[#050505]">{p.title}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    /* INBOX & AUTOMATIONS */
    if (activeView === 'inbox') {
      const rules = activeSuitePlan?.inboxAutomations || [];
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-4xl rounded-xl border border-[#CED0D4] bg-white p-5 shadow-xs">
            <h2 className="text-lg font-bold text-[#050505]">Inbox &amp; Automations</h2>
            <p className="mt-1 text-xs text-[#65676B]">
              Copy these ready-made Instant Replies &amp; FAQs into Meta Business Suite → Inbox → Automations.
            </p>
            {rules.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-[#CED0D4] bg-[#F7F8FA] p-6 text-center text-xs text-[#65676B]">
                Click <strong>Auto-Plan with Campaign</strong> above to generate tailored auto-replies.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {rules.map((rule, idx) => (
                  <div key={idx} className="rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[#E7F3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#1877F2]">
                        {rule.trigger}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`inbox_${idx}`, rule.reply)}
                        className="inline-flex items-center gap-1 rounded border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]"
                      >
                        {copiedId === `inbox_${idx}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                        <span>{copiedId === `inbox_${idx}` ? 'Copied' : 'Copy reply'}</span>
                      </button>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-xs text-[#050505]">{rule.reply}</p>
                    <p className="mt-1.5 text-[11px] text-[#65676B]">Goal: {rule.goal}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    /* INSIGHTS (Viewers vs Reach 2026 shift) */
    if (activeView === 'insights') {
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Facebook reach will no longer be available starting on 31 October 2026</span>
              </div>
              <p className="mt-1">
                <strong>Viewers</strong> is now the primary metric for understanding how many accounts viewed your Facebook content. Track <strong>Viewers + Watch time</strong> in Business Dashboard Content Library.
              </p>
            </div>
            <div className="rounded-xl border border-[#CED0D4] bg-white p-5 shadow-xs">
              <h2 className="text-lg font-bold text-[#050505]">Insights Checklist</h2>
              <ul className="mt-3 space-y-2 text-xs text-[#334155]">
                <li>• Check which Reels hit the highest 3-second &amp; 15-second hold rate.</li>
                <li>• Feed top organic Reels into a <strong>Video Viewers (50%) Custom Audience</strong> for cheap retargeting.</li>
                <li>• Compare organic Viewers weekly inside Business Dashboard → Content Library.</li>
              </ul>
            </div>
          </div>
        </div>
      );
    }

    /* ADS SYNC / USE EXISTING POST VS UPLOAD NEW AD */
    if (activeView === 'ads') {
      const adReady = posts.filter((p) => p.useAsAd || p.status === 'ad_post');
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="rounded-xl border border-[#BFDBFE] bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#050505]">
                  Ads Sync: Use Existing Post vs Upload New Ad
                </h2>
                <button
                  type="button"
                  onClick={onOpenAdsManager}
                  className="rounded-lg bg-[#1877F2] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  Open Ads Manager →
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                {activeSuitePlan?.existingPostVsUploadNewGuide ||
                  'Start cold tests inside Ads Manager with fresh uploads. Once a Page Post or Reel gathers strong organic likes, comments, and Watch time, select "Use Existing Post" at the Ad level to preserve all social proof.'}
              </p>
              <div className="mt-4 space-y-2">
                {adReady.length === 0 ? (
                  <div className="rounded-lg bg-[#F7F8FA] p-4 text-xs text-[#65676B]">
                    Toggle &quot;Use in Ad&quot; on any post inside Content or Reel Editor to queue it here.
                  </div>
                ) : (
                  adReady.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#050505]">{p.title}</div>
                        <div className="text-[11px] text-[#65676B]">
                          {p.type.toUpperCase()} · CTA: {p.ctaType}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(`ad_${p.id}`, p.caption)}
                        className="rounded border border-[#93C5FD] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]"
                      >
                        {copiedId === `ad_${p.id}` ? 'Copied ✓' : 'Copy Ad Caption'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    /* SETTINGS / MONETISATION / PLAYLISTS / NOTIFICATIONS */
    if (
      activeView === 'settings' ||
      activeView === 'monetisation' ||
      activeView === 'playlists' ||
      activeView === 'notifications'
    ) {
      return (
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 text-[#1C1E21] sm:p-6">
          <div className="mx-auto max-w-3xl rounded-xl border border-[#CED0D4] bg-white p-5 shadow-xs">
            <h2 className="text-lg font-bold capitalize text-[#050505]">{activeView}</h2>
            {activeView === 'playlists' && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-[#65676B]">
                  Assign your Reels to these playlists inside Bulk Upload → &quot;Add to playlist&quot;:
                </p>
                {playlists.map((pl) => (
                  <div
                    key={pl}
                    className="flex items-center justify-between rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] px-3.5 py-2.5 text-xs font-semibold text-[#050505]"
                  >
                    <span>{pl}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`pl_${pl}`, pl)}
                      className="text-[11px] text-[#1877F2] hover:underline"
                    >
                      {copiedId === `pl_${pl}` ? 'Copied' : 'Copy name'}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {activeView === 'settings' && (
              <div className="mt-3 space-y-3 text-xs text-[#334155]">
                <p>{activeSuitePlan?.instagramConnectTip || 'Connect your Instagram Professional account and WhatsApp Business number so Reels, Stories, and Content Library sync seamlessly.'}</p>
                <div className="flex items-center justify-between rounded-lg border border-[#E4E6EB] bg-[#F7F8FA] p-3">
                  <div>
                    <div className="font-bold text-[#050505]">Instagram Account Sync</div>
                    <div className="text-[11px] text-[#65676B]">Unlocks Reels &amp; Story placements in Ads &amp; Content Library</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIgConnected((p) => !p)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      igConnected ? 'bg-emerald-600 text-white' : 'bg-[#1877F2] text-white'
                    }`}
                  >
                    {igConnected ? 'Connected ✓' : 'Connect'}
                  </button>
                </div>
              </div>
            )}
            {activeView === 'monetisation' && (
              <p className="mt-3 text-xs text-[#475569]">
                For lead/sales businesses, keep Monetisation secondary. Always ensure every uploaded Reel passes Meta&apos;s copyright check (&quot;Your reel is safe to publish!&quot;) so account health remains protected.
              </p>
            )}
            {activeView === 'notifications' && (
              <p className="mt-3 text-xs text-[#475569]">
                Check daily notifications for comments on boosted posts, ad approvals, and copyright checks.
              </p>
            )}
          </div>
        </div>
      );
    }

    /* DEFAULT: META BUSINESS SUITE -> CONTENT (image_e6fbcedd.png & image_7bc249cf.png) */
    return (
      <div className="flex min-h-0 flex-1 overflow-hidden bg-white text-[#1C1E21]">
        {/* Content Sub-Sidebar matching image_e6fbcedd.png */}
        <div className="hidden w-48 shrink-0 border-r border-[#E4E6EB] bg-white p-3 md:block">
          <div className="px-2 text-[11px] font-semibold text-[#65676B]">Content</div>
          <div className="mt-1 space-y-0.5 text-xs">
            {[
              { id: 'content' as const, label: 'Posts and reels', icon: FileText },
              { id: 'content_stories' as const, label: 'Stories', icon: Layers },
              { id: 'content_ab_tests' as const, label: 'A/B tests', icon: FlaskConical },
              { id: 'content_feed' as const, label: 'Feed and grid', icon: Grid },
              { id: 'content_mentions' as const, label: 'Mentions and tags', icon: Tag },
              { id: 'content_clips' as const, label: 'Clips', icon: Video },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition-colors ${
                    active ? 'bg-[#1E293B] text-white' : 'text-[#334155] hover:bg-[#F0F2F5]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 px-2 text-[11px] font-semibold text-[#65676B]">Collections</div>
          <button
            type="button"
            onClick={() => setActiveView('playlists')}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#334155] hover:bg-[#F0F2F5]"
          >
            <ListVideo className="h-3.5 w-3.5" />
            <span>Playlists</span>
          </button>
          <div className="mt-4 px-2 text-[11px] font-semibold text-[#65676B]">Creative assets</div>
          <button
            type="button"
            onClick={() => setActiveView('crosspost')}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#334155] hover:bg-[#F0F2F5]"
          >
            <Play className="h-3.5 w-3.5" />
            <span className="truncate">Videos you can crosspost</span>
          </button>
        </div>

        {/* Content Main Panel */}
        <div className="flex-1 overflow-y-auto bg-[#F0F2F5] p-4 sm:p-5">
          {/* Top Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#050505]">Content</h2>
              <p className="text-xs text-[#65676B]">
                Schedule, publish and manage posts, reels and stories, and more.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSyncedReelsIntoBulk}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CED0D4] bg-white px-3 py-2 text-xs font-semibold text-[#050505] hover:bg-[#F7F8FA]"
              >
                <Film className="h-3.5 w-3.5" />
                <span>Create reel</span>
              </button>

              {/* Create post ▾ split dropdown matching image_7bc249cf.png */}
              <div className="relative flex">
                <button
                  type="button"
                  onClick={() => setCreateDropdownOpen((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-l-lg bg-[#1877F2] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create post</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateDropdownOpen((p) => !p)}
                  aria-label="More create options"
                  className="meta-blink-target rounded-r-lg border-l border-white/25 bg-[#1877F2] px-2 py-2 text-white hover:bg-[#166FE5]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                {createDropdownOpen && (
                  <div className="absolute top-full right-0 z-30 mt-1.5 w-56 rounded-xl border border-[#CED0D4] bg-white p-1.5 shadow-2xl">
                    <button
                      type="button"
                      onClick={() => {
                        setCreateDropdownOpen(false);
                        setActiveView('content_stories');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                    >
                      <Layers className="h-4 w-4 text-[#65676B]" />
                      <span>Create Story</span>
                    </button>
                    <button
                      type="button"
                      onClick={openBulkUploadModal}
                      className="flex w-full items-center gap-2.5 rounded-lg bg-[#E7F3FF] px-3 py-2 text-xs font-bold text-[#1877F2] hover:bg-[#DBEAFE]"
                    >
                      <Upload className="h-4 w-4" />
                      <span>Bulk upload reels</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateDropdownOpen(false);
                        showToast('Multi-page crosspost is available for Pages you admin.');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[#050505] hover:bg-[#F0F2F5]"
                    >
                      <Users className="h-4 w-4 text-[#65676B]" />
                      <span>Post reel across Pages</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Exact Meta Notice Banners from image_e6fbcedd.png */}
          <div className="mt-3 space-y-2 text-xs">
            <div className="rounded-lg border border-[#CED0D4] bg-white px-4 py-2.5">
              <strong className="text-[#050505]">All videos that you post on Facebook are now reels</strong>
              <span className="ml-1.5 text-[#65676B]">We&apos;re simplifying the way you create.</span>
            </div>
            <div className="rounded-lg border border-amber-300 bg-white px-4 py-2.5">
              <strong className="text-amber-800">
                Facebook reach will no longer be available starting on 31 October 2026
              </strong>
              <span className="ml-1.5 text-[#65676B]">
                Viewers is the primary metric for understanding how many accounts viewed your Facebook content.
              </span>
            </div>
          </div>

          {/* Main Table Card */}
          <div className="mt-3 rounded-xl border border-[#CED0D4] bg-white p-4 shadow-xs">
            {renderPostStatusTabs(false)}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#65676B]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by ID or caption"
                  className="h-9 w-full rounded-lg border border-[#CED0D4] bg-white pr-3 pl-9 text-xs text-[#050505] focus:border-[#1877F2] focus:outline-none"
                />
              </div>
              <span className="rounded-lg border border-[#CED0D4] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#050505]">
                Last 90 days
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-y border-[#E4E6EB] text-[11px] font-semibold text-[#65676B]">
                  <tr>
                    <th className="py-2.5 pr-3">Title</th>
                    <th className="px-2 py-2.5">Date / Time</th>
                    <th className="px-2 py-2.5">Type</th>
                    <th className="px-2 py-2.5 text-right">Viewers</th>
                    <th className="px-2 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EB]">
                  {filteredPosts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-[#65676B]">
                        No items in <strong>{contentTab}</strong>. Click{' '}
                        <strong>Auto-Plan with Campaign</strong> or{' '}
                        <strong>Create post ▾ → Bulk upload reels</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredPosts.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7F8FA]">
                        <td className="py-3 pr-3">
                          <div className="flex items-start gap-3">
                            <div
                              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                              style={{ background: THUMB_GRADIENTS[p.thumbnailIndex % THUMB_GRADIENTS.length] }}
                            >
                              {p.type === 'reel' ? <Play className="h-4 w-4 fill-white" /> : <FileText className="h-4 w-4" />}
                            </div>
                            <div className="min-w-0 max-w-xs">
                              {p.highQualityCreative && (
                                <span className="mb-0.5 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  High-quality creative
                                </span>
                              )}
                              <div className="truncate font-semibold text-[#050505]">{p.title}</div>
                              <div className="line-clamp-1 text-[11px] text-[#65676B]">{p.caption}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3 text-[11px] text-[#334155]">
                          {p.scheduledDate} · {p.scheduledTime}
                        </td>
                        <td className="px-2 py-3">
                          <span className="rounded bg-[#E7F3FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#1877F2]">
                            {p.type}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right font-mono text-[#050505]">{p.viewersCount}</td>
                        <td className="px-2 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(`row_${p.id}`, p.caption)}
                              className="inline-flex items-center gap-1 rounded border border-[#CED0D4] bg-white px-2 py-1 text-[11px] font-semibold text-[#050505] hover:bg-[#F0F2F5]"
                            >
                              {copiedId === `row_${p.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                              <span>{copiedId === `row_${p.id}` ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                updateActivePlanPosts((prev) =>
                                  prev.map((item) =>
                                    item.id === p.id ? { ...item, useAsAd: !item.useAsAd } : item
                                  )
                                );
                              }}
                              className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                                p.useAsAd
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : 'border-[#CED0D4] bg-white text-[#050505] hover:bg-[#F0F2F5]'
                              }`}
                            >
                              {p.useAsAd ? 'Ad Synced ✓' : 'Boost'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPostId(p.id);
                                setActiveView('reel_editor');
                              }}
                              className="rounded border border-[#CED0D4] bg-white p-1.5 text-[#050505] hover:bg-[#F0F2F5]"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[#0B3C96]">
      {/* Top AdPilot Sync & Strategy Control Bar (Royal Blue) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.16] bg-[#0E3B82] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1557C4] px-2.5 py-1 text-xs font-bold text-white">
            <LayoutDashboard className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>{pageName}</span>
          </span>

          {/* Replica Shell Switcher */}
          <div className="inline-flex rounded-lg border border-white/[0.16] bg-[#0B3C96] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => switchShell('mbs')}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                shell === 'mbs' ? 'bg-[#2473EE] text-white' : 'text-blue-100/80 hover:text-white'
              }`}
            >
              Meta Business Suite
            </button>
            <button
              type="button"
              onClick={() => switchShell('dashboard')}
              className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                shell === 'dashboard' ? 'bg-[#2473EE] text-white' : 'text-blue-100/80 hover:text-white'
              }`}
            >
              Business Dashboard
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openBulkUploadModal}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#38BDF8]/50 bg-[#1557C4] px-3 text-[11px] font-bold text-white hover:bg-[#2473EE]"
          >
            <Upload className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>{L('Bulk Upload স্টেপস', 'Bulk Upload स्टेप्स', 'Bulk Upload Reels')}</span>
          </button>

          <button
            type="button"
            onClick={handleGenerateSyncedPlan}
            disabled={isGenerating}
            className="canva-wave-btn inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[11px] font-bold text-white disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{L('প্ল্যান তৈরি হচ্ছে...', 'प्लान बन रहा है...', 'Syncing Plan...')}</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {L(
                    'ক্যাম্পেইনের সাথে Auto-Plan',
                    'कैंपेन से Auto-Plan',
                    'Auto-Plan with Campaign'
                  )}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowGuideDrawer((p) => !p)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.16] bg-[#0B3C96] px-2.5 text-[11px] font-semibold text-blue-100 hover:text-white"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{showGuideDrawer ? 'Hide Guide' : 'Show Guide'}</span>
          </button>
        </div>
      </div>

      {genError && (
        <div className="border-b border-rose-400/40 bg-rose-500/20 px-4 py-2 text-xs text-rose-100">
          {genError}
        </div>
      )}

      {toastMsg && (
        <div className="fixed right-5 bottom-5 z-[80] flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-[#0E3B82] px-4 py-2.5 text-xs font-semibold text-white shadow-2xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main 3-Pane Replica Layout */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Authentic Left Sidebar (Meta Business Suite OR Business Dashboard) */}
        {shell === 'mbs' ? (
          <aside className="hidden w-56 shrink-0 flex-col border-r border-[#E4E6EB] bg-white text-[#1C1E21] sm:flex">
            <div className="border-b border-[#E4E6EB] px-4 py-3">
              <div className="text-[13px] font-extrabold tracking-tight text-[#050505]">
                Meta Business Suite
              </div>
              <div className="mt-2 truncate rounded-lg border border-[#CED0D4] bg-[#F7F8FA] px-2.5 py-1.5 text-xs font-semibold text-[#050505]">
                {pageName}
              </div>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 text-xs">
              {mbsSidebarItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                const strategyActive = item.toolKey ? activeToolSet.has(item.toolKey as never) : false;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'ads_manager') {
                        onOpenAdsManager();
                        return;
                      }
                      setActiveView(item.id);
                    }}
                    className={`mb-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 font-medium transition-colors ${
                      active
                        ? 'bg-[#1E293B] text-white'
                        : 'text-[#334155] hover:bg-[#F0F2F5]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      {strategyActive && (
                        <span
                          title="Active for your strategy"
                          className="h-2 w-2 rounded-full bg-emerald-500"
                        />
                      )}
                      {item.badge && <span className="font-bold text-rose-500">{item.badge}</span>}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>
        ) : (
          <aside className="hidden w-56 shrink-0 flex-col border-r border-[#E4E6EB] bg-white text-[#1C1E21] sm:flex">
            <div className="border-b border-[#E4E6EB] px-4 py-3">
              <div className="text-[15px] font-extrabold text-[#050505]">Business Dashboard</div>
              <div className="text-[11px] text-[#65676B]">professional_dashboard</div>
            </div>
            <nav className="flex-1 overflow-y-auto p-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShell('mbs');
                  setActiveView('home');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#334155] hover:bg-[#F0F2F5]"
              >
                <Home className="h-4 w-4" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('insights')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#334155] hover:bg-[#F0F2F5]"
              >
                <BarChart3 className="h-4 w-4" />
                <span>Insights</span>
              </button>
              <div className="mt-1 px-3 py-1 text-[11px] font-bold text-[#050505]">Content</div>
              <button
                type="button"
                onClick={() => setActiveView('dashboard_library')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 pl-6 font-semibold ${
                  activeView === 'dashboard_library'
                    ? 'bg-[#E7F3FF] text-[#1877F2]'
                    : 'text-[#334155] hover:bg-[#F0F2F5]'
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Content Library</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('planner')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 pl-6 font-medium ${
                  activeView === 'planner' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#334155] hover:bg-[#F0F2F5]'
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>Planner</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('playlists')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 pl-6 font-medium ${
                  activeView === 'playlists' ? 'bg-[#E7F3FF] text-[#1877F2]' : 'text-[#334155] hover:bg-[#F0F2F5]'
                }`}
              >
                <ListVideo className="h-4 w-4" />
                <span>Playlists</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('inbox')}
                className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#334155] hover:bg-[#F0F2F5]"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Engagement</span>
              </button>
              <button
                type="button"
                onClick={() => setShell('mbs')}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 font-medium text-[#334155] hover:bg-[#F0F2F5]"
              >
                <Wrench className="h-4 w-4" />
                <span>All tools</span>
              </button>
            </nav>
            <div className="border-t border-[#E4E6EB] p-3">
              <button
                type="button"
                onClick={openBulkUploadModal}
                className="w-full rounded-lg bg-[#1877F2] py-2 text-xs font-bold text-white hover:bg-[#166FE5]"
              >
                Create a post ▾
              </button>
            </div>
          </aside>
        )}

        {/* Center Interactive Replica Canvas */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {renderCenterSurface()}
        </div>

        {/* Right Strategy-Activated Tool Guide Drawer */}
        {showGuideDrawer && (
          <aside className="hidden w-72 shrink-0 flex-col border-l border-white/[0.16] bg-[#0E3B82] text-white xl:flex">
            <div className="border-b border-white/[0.14] px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#38BDF8]">
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {L('স্ট্র্যাটেজি টুল গাইড', 'स्ट्रैटेजी टूल गाइड', 'Strategy Tool Guide')}
                </span>
              </div>
              {currentGuideTool && (
                <div className="mt-2 rounded-xl border border-[#38BDF8]/30 bg-[#0B3C96] p-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {L(currentGuideTool.labelBn, currentGuideTool.labelHi, currentGuideTool.labelEn)}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        currentGuideTool.activeForStrategy
                          ? 'bg-emerald-400/20 text-emerald-300'
                          : 'bg-white/10 text-blue-200'
                      }`}
                    >
                      {currentGuideTool.activeForStrategy ? 'ACTIVE' : 'OPTIONAL'}
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-blue-100/90">
                    {currentGuideTool.reason}
                  </p>
                  <p className="mt-1.5 rounded-md bg-[#124899] px-2 py-1.5 text-[10px] text-sky-100">
                    <strong>How:</strong> {currentGuideTool.howToUse}
                  </p>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <div className="mb-2 px-1 text-[10px] font-bold tracking-wider uppercase text-blue-200/75">
                {L('সব টুলের স্ট্যাটাস (ক্লিক করে খুলুন)', 'सभी टूल्स का स्टेटस', 'All Tools · Strategy Status')}
              </div>
              <div className="space-y-1.5">
                {toolActivations.map((tool) => (
                  <button
                    key={tool.toolId}
                    type="button"
                    onClick={() => {
                      if (tool.targetView === 'dashboard_library') {
                        setShell('dashboard');
                      } else if (tool.targetView === 'bulk_upload_items') {
                        openBulkUploadModal();
                        return;
                      } else {
                        setShell('mbs');
                      }
                      setActiveView(tool.targetView);
                    }}
                    className={`w-full rounded-lg border px-2.5 py-2 text-left text-[11px] transition-colors ${
                      tool.activeForStrategy
                        ? 'border-emerald-400/35 bg-[#124899]/80 hover:border-emerald-300'
                        : 'border-white/[0.1] bg-[#0B3C96]/60 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-white">
                        {L(tool.labelBn, tool.labelHi, tool.labelEn)}
                      </span>
                      <span
                        className={`shrink-0 text-[9px] font-bold uppercase ${
                          tool.activeForStrategy ? 'text-emerald-300' : 'text-blue-200/65'
                        }`}
                      >
                        {tool.priority}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bulk Upload Drop Modal (matches image_bb7b42e8.png) */}
      <BulkUploadDropModal
        open={bulkModalOpen}
        guideLanguage={guideLanguage}
        syncedReelCount={syncedReels.length}
        onClose={() => setBulkModalOpen(false)}
        onFilesSelected={handleLoadFilesIntoBulk}
        onLoadSyncedReels={handleLoadSyncedReelsIntoBulk}
      />
    </div>
  );
}
