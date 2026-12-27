import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Columns3,
  Copy,
  Edit3,
  Folder,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Sparkles,
  SquarePlay,
} from 'lucide-react';
import type { BusinessProfile, CampaignPlan, GuideLanguage, SavedCampaignRecord } from '../types/campaign';
import { UI_COPY, tr } from '../data/presets';

interface MetaAdsDashboardViewProps {
  business: BusinessProfile;
  plan: CampaignPlan;
  guideLanguage: GuideLanguage;
  savedCampaigns: SavedCampaignRecord[];
  onClickCreate: () => void;
  onEditCampaign: () => void;
  onSelectSaved: (record: SavedCampaignRecord) => void;
  onOpenPublishSheet?: (record?: SavedCampaignRecord) => void;
  onOpenReportToNext?: () => void;
  onOpenSetupGuides?: (tab?: 'reporting' | 'audiences' | 'settings' | 'billing') => void;
}

export function MetaAdsDashboardView({
  business,
  plan,
  guideLanguage,
  savedCampaigns,
  onClickCreate,
  onEditCampaign,
  onSelectSaved,
  onOpenPublishSheet,
  onOpenReportToNext,
  onOpenSetupGuides,
}: MetaAdsDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'campaigns' | 'adsets' | 'ads'>('campaigns');
  const [searchQuery, setSearchQuery] = useState('');
  const [campaignEnabled, setCampaignEnabled] = useState(true);

  const t = UI_COPY[guideLanguage] ?? UI_COPY.en;
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const rows = savedCampaigns.filter((rec) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (rec?.plan?.campaignStep?.campaignName || '').toLowerCase().includes(q) ||
      (rec?.business?.companyName || '').toLowerCase().includes(q) ||
      (rec?.plan?.objectiveStep?.recommendedObjective || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-full flex-col bg-transparent">
      {/* Meta Ads Manager Top Bar inside Canvas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#818CF8]/20 bg-[#0B3C96]/85 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <h2 className="text-base font-bold text-[#F8FAFC]">Campaigns</h2>
          <div className="flex items-center gap-2 rounded-md border border-[#818CF8]/25 bg-[#124899] px-2.5 py-1 text-xs font-medium text-[#E2E8F0]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#6366F1] text-[10px] font-bold text-white">
              {(business.companyName || 'A').slice(0, 1).toUpperCase()}
            </span>
            <span className="max-w-[180px] truncate">{business.facebookPageName || business.companyName}</span>
            <span className="font-mono-num text-[11px] text-[#94A3B8]">(Ad Account)</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-[#818CF8]/22 bg-[#124899]/80 px-3 py-1.5 text-xs text-[#CBD5E1] sm:inline-flex">
            <Calendar className="h-3.5 w-3.5 text-[#A5B4FC]" />
            <span>Last 30 days</span>
          </span>
          <a
            href="https://adsmanager.facebook.com/adsmanager/manage/campaigns"
            target="_blank"
            rel="noopener noreferrer"
            data-voice-zone="dashboard-open-meta"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/30 bg-[#185AC0] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] transition-colors hover:border-[#818CF8] hover:bg-[#1D6CE0] hover:text-white whitespace-nowrap shrink-0"
          >
            <span>{t.openRealMeta}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Search Bar */}
      <div className="border-b border-[#818CF8]/18 bg-[#0B3C96]/75 px-4 py-2.5">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search and filter campaigns by name or objective..."
            className="w-full rounded-md border border-[#818CF8]/25 bg-[#0B3C96] py-1.5 pr-3 pl-9 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#818CF8] focus:outline-none"
          />
        </div>
      </div>

      {/* Meta Level Tabs: Campaigns | Ad sets | Ads */}
      <div className="px-4 pt-3" data-voice-zone="dashboard-tabs">
        <div className="flex items-end gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`inline-flex items-center gap-2 rounded-t-lg border-x border-t px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'campaigns'
                ? 'border-[#818CF8]/28 bg-[#0E3B82] text-[#C7D2FE]'
                : 'border-transparent bg-[#0B3C96]/70 text-[#94A3B8] hover:bg-[#1D6CE0] hover:text-white'
            }`}
          >
            <Folder className="h-3.5 w-3.5" />
            <span>Campaigns</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('adsets')}
            className={`inline-flex items-center gap-2 rounded-t-lg border-x border-t px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'adsets'
                ? 'border-[#818CF8]/28 bg-[#0E3B82] text-[#C7D2FE]'
                : 'border-transparent bg-[#0B3C96]/70 text-[#94A3B8] hover:bg-[#1D6CE0] hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Ad sets</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ads')}
            className={`inline-flex items-center gap-2 rounded-t-lg border-x border-t px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'ads'
                ? 'border-[#818CF8]/28 bg-[#0E3B82] text-[#C7D2FE]'
                : 'border-transparent bg-[#0B3C96]/70 text-[#94A3B8] hover:bg-[#1D6CE0] hover:text-white'
            }`}
          >
            <SquarePlay className="h-3.5 w-3.5" />
            <span>Ads</span>
          </button>
        </div>
      </div>

      {/* Main Table Panel */}
      <div className="mx-4 mb-4 flex flex-1 flex-col rounded-b-xl rounded-tr-xl border border-[#818CF8]/25 bg-[#0E3B82]/90 backdrop-blur-md">
        {/* Guided Banner directly above Toolbar */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#818CF8]/22 bg-[#6366F1]/18 px-4 py-3 sm:flex-row sm:items-center">
          <div>
            <div className="text-xs font-bold text-[#C7D2FE]">{t.clickCreateHintTitle}</div>
            <p className="mt-0.5 text-xs text-[#E2E8F0]">{t.clickCreateHintDesc}</p>
          </div>
          <button
            type="button"
            data-voice-zone="dashboard-create-btn"
            onClick={onClickCreate}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(22,163,74,0.4)] transition-colors hover:bg-[#15803D] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{L('+ Create ক্লিক করুন', '+ Create क्लिक करें', 'Click + Create')}</span>
          </button>
        </div>

        {/* Iconic Meta Ads Manager Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#818CF8]/18 px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Highlighted + Create Button */}
            <button
              type="button"
              data-voice-zone="dashboard-create-btn"
              onClick={onClickCreate}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white ring-4 ring-[#22C55E]/25 transition-colors hover:bg-[#15803D] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Create</span>
            </button>

            <button
              type="button"
              onClick={onEditCampaign}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/25 bg-[#185AC0] px-3 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#818CF8]/50 hover:bg-[#185AC0] whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Edit Draft</span>
            </button>

            <button
              type="button"
              onClick={onClickCreate}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/20 bg-[#0E3B82] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-[#1D6CE0] whitespace-nowrap shrink-0"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Duplicate</span>
            </button>

            {onOpenPublishSheet && (
              <button
                type="button"
                onClick={() => onOpenPublishSheet()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#34D399]/40 bg-[#10B981]/18 px-3 py-2 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981] hover:text-[#0B3C96] whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{L('পাবলিশ শিট খুলুন', 'पब्लिश शीट खोलें', 'Open Publish Sheet')}</span>
              </button>
            )}

            {onOpenReportToNext && (
              <button
                type="button"
                onClick={onOpenReportToNext}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/45 bg-[#6366F1]/22 px-3 py-2 text-xs font-semibold text-[#E0E7FF] transition-colors hover:bg-[#6366F1] hover:text-white whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {L(
                    'রিপোর্ট পেস্ট → পরের ক্যাম্পেইন',
                    'रिपोर्ट पेस्ट → अगला कैंपेन',
                    'Paste Report → Next Campaign'
                  )}
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onOpenSetupGuides && (
              <button
                type="button"
                onClick={() => onOpenSetupGuides('reporting')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#818CF8]/28 bg-[#124899] px-3 py-1.5 text-xs font-semibold text-[#C7D2FE] transition-colors hover:border-[#818CF8] hover:text-white whitespace-nowrap shrink-0"
              >
                <Settings className="h-3.5 w-3.5 text-[#A5B4FC]" />
                <span>
                  {L(
                    'রিপোর্ট, অডিয়েন্স ও বিলিং গাইড',
                    'रिपोर्ट, ऑडियंस व बिलिंग गाइड',
                    'Setup & Guides'
                  )}
                </span>
              </button>
            )}
            <span className="hidden items-center gap-1.5 rounded-md border border-[#818CF8]/22 bg-[#124899] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] xl:inline-flex">
              <Columns3 className="h-3.5 w-3.5 text-[#A5B4FC]" />
              <span>Columns: Performance</span>
            </span>
          </div>
        </div>

        {/* Campaigns Data Table */}
        <div className="flex-1 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#818CF8]/20 bg-[#0B3C96]/90 text-[#94A3B8]">
                <th className="w-16 px-3 py-2.5 font-semibold">Off / On</th>
                <th className="min-w-[240px] px-3 py-2.5 font-semibold">
                  {activeTab === 'campaigns' ? 'Campaign' : activeTab === 'adsets' ? 'Ad set' : 'Ad'}
                </th>
                <th className="px-3 py-2.5 font-semibold">Delivery</th>
                <th className="px-3 py-2.5 font-semibold">Objective</th>
                <th className="px-3 py-2.5 text-right font-semibold">Daily Budget</th>
                <th className="px-3 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#818CF8]/15">
              {rows.length > 0 ? (
                rows.map((rec) => {
                  const isCurrent = rec.plan.campaignStep.campaignName === plan.campaignStep.campaignName;
                  const rowName =
                    activeTab === 'campaigns'
                      ? rec.plan.campaignStep.campaignName
                      : activeTab === 'adsets'
                        ? rec.plan.adSetStep.adSetName
                        : rec.plan.adStep.adName;
                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors hover:bg-[#1D6CE0]/80 ${isCurrent ? 'bg-[#6366F1]/12' : ''}`}
                    >
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={campaignEnabled}
                          aria-label="Toggle campaign status"
                          onClick={() => setCampaignEnabled((prev) => !prev)}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            campaignEnabled ? 'bg-[#6366F1]' : 'bg-[#334155]'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              campaignEnabled ? 'translate-x-4.5' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSaved(rec);
                            onEditCampaign();
                          }}
                          className="text-left font-semibold text-[#A5B4FC] hover:text-white hover:underline"
                        >
                          {rowName}
                        </button>
                        <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                          {rec.business.companyName} · {rec.business.targetLocation}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[#E2E8F0]">
                        {L('ড্রাফট প্রস্তুত (কপি-রেডি)', 'ड्राफ्ट तैयार (कॉपी-रेडी)', 'In Draft (Ready to Copy)')}
                      </td>
                      <td className="px-3 py-3 font-medium text-[#F8FAFC]">
                        {rec.plan.objectiveStep.recommendedObjective}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right font-medium text-[#F8FAFC]">
                        {rec.plan.campaignStep.recommendedDailyBudget}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onOpenPublishSheet && (
                            <button
                              type="button"
                              onClick={() => onOpenPublishSheet(rec)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#34D399]/40 bg-[#10B981]/18 px-2.5 py-1 text-xs font-semibold text-[#6EE7B7] transition-colors hover:bg-[#10B981] hover:text-[#0B3C96] whitespace-nowrap"
                            >
                              <BookOpen className="h-3 w-3" />
                              <span>{L('পাবলিশ শিট', 'पब्लिश शीट', 'Publish Sheet')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectSaved(rec);
                              onClickCreate();
                            }}
                            className="rounded-md border border-[#818CF8]/40 bg-[#6366F1]/20 px-2.5 py-1 text-xs font-semibold text-[#E0E7FF] transition-colors hover:bg-[#6366F1] hover:text-white whitespace-nowrap"
                          >
                            {L('গাইড শুরু করুন', 'गाइड शुरू करें', 'Start Walkthrough')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center">
                    <Search className="mx-auto h-9 w-9 text-[#818CF8]/60" />
                    <p className="mt-3 text-sm font-bold text-[#F8FAFC]">Get set up to run ads</p>
                    <p className="mt-1 text-xs text-[#94A3B8]">
                      {L(
                        'উপরের সবুজ "+ Create" বাটনে ক্লিক করে আপনার প্রথম ক্যাম্পেইন সেটআপ শিখুন।',
                        'ऊपर हरे "+ Create" बटन पर क्लिक करके अपना पहला कैंपेन सेटअप सीखें।',
                        'Click the green "+ Create" button above to walk through your first campaign.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={onClickCreate}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Create Campaign</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
