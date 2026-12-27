import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  CreditCard,
  GitBranch,
  Home,
  Inbox,
  Menu,
  Megaphone,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { GuideLanguage } from '../types/campaign';
import { tr } from '../data/presets';

export type LeftMenuGuideTarget = 'automated_rules' | 'events_manager';

interface MetaLeftMenuScreenshotGuideProps {
  mode: LeftMenuGuideTarget;
  guideLanguage: GuideLanguage;
  defaultExpanded?: boolean;
  onReachedDestination?: () => void;
}

const LEFT_NAV_ITEMS = [
  { id: 'overview', label: 'Account overview', icon: Home },
  { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'reporting', label: 'Ads Reporting', icon: BarChart3 },
  { id: 'audiences', label: 'Audiences', icon: Users },
  { id: 'settings', label: 'Advertising settings', icon: Settings },
  { id: 'billing', label: 'Billing & payments', icon: CreditCard },
  { id: 'events', label: 'Events Manager', icon: Activity },
  { id: 'all_tools', label: 'All tools', icon: Menu },
] as const;

const FREQUENT_TOOLS = [
  { id: 'ads_manager', label: 'Ads Manager', icon: Megaphone },
  { id: 'automated_rules', label: 'Automated rules', icon: GitBranch },
  { id: 'billing', label: 'Billing & payments', icon: CreditCard },
  { id: 'audiences', label: 'Audiences', icon: Users },
  { id: 'business_settings', label: 'Business settings', icon: Briefcase },
  { id: 'events', label: 'Events Manager', icon: Activity },
] as const;

export function MetaLeftMenuScreenshotGuide({
  mode,
  guideLanguage,
  defaultExpanded = true,
  onReachedDestination,
}: MetaLeftMenuScreenshotGuideProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [reached, setReached] = useState(false);

  const isRulesMode = mode === 'automated_rules';
  const queryLower = searchQuery.trim().toLowerCase();
  const hasAutoSearch = isRulesMode && queryLower.includes('auto');

  // Filter drawer lists live just like real Meta Ads Manager
  const filteredFrequent = FREQUENT_TOOLS.filter((t) =>
    !queryLower ? true : t.label.toLowerCase().includes(queryLower)
  );
  const showAdvertiseRules =
    !queryLower || 'automated rules'.includes(queryLower) || 'advertise'.includes(queryLower);
  const showEngageInbox = !queryLower || 'inbox'.includes(queryLower);

  const handleCompleteNav = () => {
    setReached(true);
    onReachedDestination?.();
  };

  const resetWalkthrough = () => {
    setReached(false);
    setDrawerOpen(false);
    setSearchQuery('');
    setExpanded(true);
  };

  // Current active instruction step
  const stepBannerText = reached
    ? isRulesMode
      ? L(
          '✅ দারুণ! ঠিক এইভাবেই আসল Meta-তে "Automated rules" খুলবেন। এবার নিচের ফর্মটি সেট করুন!',
          '✅ बढ़िया! ठीक ऐसे ही असली Meta में "Automated rules" खुलता है। अब नीचे फॉर्म सेट करें!',
          '✅ Done! That is exactly how you open Automated rules in real Meta. Configure the form below!'
        )
      : L(
          '✅ দারুণ! ঠিক এইভাবেই আসল Meta-তে "Events Manager" খুলবেন। এবার নিচের CAPI + Google Sheets ফর্মটি সেট করুন!',
          '✅ बढ़िया! ठीक ऐसे ही "Events Manager" खुलता है। अब नीचे CAPI + Google Sheets फॉर्म सेट करें!',
          '✅ Done! That is exactly how you open Events Manager in real Meta. Set up CAPI + Google Sheets below!'
        )
    : isRulesMode
      ? !drawerOpen
        ? L(
            'ধাপ ১: নিচের বাম পাশের মেনুতে ব্লিংকিং "All tools (☰)" বাটনে ক্লিক করুন!',
            'कदम 1: बाईं मेनू में चमकते "All tools (☰)" पर क्लिक करें!',
            'Step 1: Click blinking "All tools (☰)" on the left sidebar below!'
          )
        : !hasAutoSearch
          ? L(
              'ধাপ ২: উপরের সার্চ বক্সে "auto" লিখুন (অথবা "Fill auto" ক্লিক করুন)!',
              'कदम 2: ऊपर सर्च बॉक्स में "auto" लिखें!',
              'Step 2: Type "auto" in the search box (or click "Fill auto")!'
            )
          : L(
              'ধাপ ৩: এবার ব্লিংকিং "Automated rules"-এ ক্লিক করুন!',
              'कदम 3: अब चमकते "Automated rules" पर क्लिक करें!',
              'Step 3: Now click blinking "Automated rules"!'
            )
      : !drawerOpen
        ? L(
            'ধাপ ১: বাঁ পাশের মেনুতে সরাসরি ব্লিংকিং "Events Manager" ক্লিক করুন (অথবা "All tools" খুলুন)!',
            'कदम 1: बाईं मेनू में सीधे चमकते "Events Manager" पर क्लिक करें!',
            'Step 1: Click blinking "Events Manager" on the left sidebar (or open "All tools")!'
          )
        : L(
            'ধাপ ২: "Frequently used" এর ডানদিকে ব্লিংকিং "Events Manager" ক্লিক করুন!',
            'कदम 2: "Frequently used" में चमकते "Events Manager" पर क्लिक करें!',
            'Step 2: Click blinking "Events Manager" inside the All tools drawer!'
          );

  if (!expanded) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/45 bg-[#1557C4] px-3.5 py-2 text-xs text-white shadow-xs">
        <span className="inline-flex items-center gap-1.5 font-bold">
          <CheckCircle2 className="h-4 w-4 text-[#7DD3FC]" />
          <span>
            {isRulesMode
              ? L('বাঁ দিকের মেনু পাথ: All tools → "auto" → Automated rules', 'All tools → "auto" → Automated rules', 'Left menu path: All tools → "auto" → Automated rules')
              : L('বাঁ দিকের মেনু পাথ: Events Manager (অথবা All tools → Events Manager)', 'Events Manager', 'Left menu path: Events Manager (or All tools → Events Manager)')}
          </span>
        </span>
        <button
          type="button"
          onClick={resetWalkthrough}
          className="rounded-full border border-[#7DD3FC]/65 bg-[#38BDF8]/25 px-3 py-0.5 text-[11px] font-bold text-white hover:bg-[#38BDF8] hover:text-[#0B3C96]"
        >
          {L('আবার প্র্যাকটিস করুন', 'फिर अभ्यास करें', 'Replay sidebar guide')}
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#38BDF8]/55 bg-gradient-to-br from-[#0E3B82] via-[#124899] to-[#1557C4] p-3 text-white shadow-md">
      {/* Top Interactive Guidance Banner */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="meta-blink-pointer shrink-0 rounded-full bg-[#F59E0B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F172A]">
            {reached ? '✓ DONE' : L('লাইভ প্র্যাকটিস', 'लाइव अभ्यास', 'Live Practice')}
          </span>
          <span className="text-xs font-extrabold text-white">{stepBannerText}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {reached && (
            <button
              type="button"
              onClick={resetWalkthrough}
              className="rounded-full border border-white/25 bg-[#1D6CE0]/65 px-2.5 py-0.5 text-[10.5px] font-bold text-white hover:bg-[#38BDF8]/40"
            >
              {L('রিসেট', 'रीसेट', 'Replay')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="rounded-full border border-white/25 bg-[#1D6CE0]/65 px-2.5 py-0.5 text-[10.5px] font-bold text-white hover:bg-[#38BDF8]/40"
          >
            {L('ছোট করুন', 'छोटा करें', 'Minimize')}
          </button>
        </div>
      </div>

      {/* Interactive 1:1 Meta Ads Manager Left Sidebar + Slide-Out All Tools Drawer */}
      <div className="relative flex min-h-[330px] overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#F0F2F5] text-[#1C1E21] shadow-inner">
        {/* REAL-STYLE FAR-LEFT META ADS MANAGER SIDEBAR */}
        <div className="flex w-[195px] shrink-0 flex-col justify-between border-r border-[#DDDFE2] bg-white py-3 sm:w-[215px]">
          <div>
            <div className="px-3.5 pb-2.5">
              <div className="text-[11px] font-semibold text-[#1877F2]">∞ Meta</div>
              <div className="text-[15px] font-extrabold leading-tight text-[#1C1E21]">
                Ads Manager
              </div>
              <div className="mt-2 flex items-center justify-between rounded-md px-1.5 py-1 text-[11.5px] text-[#4B5563]">
                <span className="inline-flex items-center gap-2">
                  <Bell className="h-3.5 w-3.5" />
                  <span>Notifications</span>
                </span>
                <span className="rounded bg-[#E41E3F] px-1.5 text-[9.5px] font-bold text-white">
                  14
                </span>
              </div>
            </div>

            <div className="mt-1 space-y-0.5 px-2">
              {LEFT_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  (item.id === 'campaigns' && !drawerOpen && !reached) ||
                  (item.id === 'all_tools' && drawerOpen) ||
                  (item.id === 'events' && !isRulesMode && reached);
                const shouldBlinkAllTools =
                  item.id === 'all_tools' && isRulesMode && !drawerOpen && !reached;
                const shouldBlinkEvents =
                  item.id === 'events' && !isRulesMode && !drawerOpen && !reached;
                const shouldBlink = shouldBlinkAllTools || shouldBlinkEvents;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'all_tools') {
                        setDrawerOpen(true);
                        setReached(false);
                      } else if (item.id === 'events' && !isRulesMode) {
                        setDrawerOpen(false);
                        handleCompleteNav();
                      } else {
                        setDrawerOpen(false);
                      }
                    }}
                    className={`relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium transition-all ${
                      shouldBlink
                        ? 'meta-blink-target border border-[#0B5BFF] bg-[#E7F3FF] font-bold text-[#0B5BFF] ring-2 ring-[#38BDF8]/60'
                        : isActive
                          ? 'bg-[#E7F3FF] font-bold text-[#1877F2]'
                          : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {shouldBlink && (
                      <span className="meta-blink-pointer ml-auto shrink-0 rounded bg-[#F59E0B] px-1.5 py-0.5 text-[8.5px] font-extrabold text-[#0F172A]">
                        {L('ক্লিক', 'क्लिक', 'CLICK')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#E4E6EB] px-3 pt-2 text-[11px] font-medium text-[#6D28D9]">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              <span className="truncate">Meta AI business assistant</span>
            </div>
          </div>
        </div>

        {/* SLIDE-OUT REAL-STYLE "ALL TOOLS" DRAWER */}
        {drawerOpen && (
          <div className="flex w-full max-w-[390px] flex-col border-r border-[#CBD5E1] bg-white p-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-[14px] font-extrabold text-[#1C1E21]">All tools</h4>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close All tools drawer"
                className="rounded-full p-1 text-[#606770] hover:bg-[#F0F2F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live Search Box */}
            <div className="mt-2.5 flex items-center gap-1.5">
              <div
                className={`flex flex-1 items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 ${
                  isRulesMode && !hasAutoSearch
                    ? 'meta-blink-target border-[#0B5BFF] ring-2 ring-[#38BDF8]/55'
                    : 'border-[#CBD5E1]'
                }`}
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-[#606770]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isRulesMode ? 'Type "auto"...' : 'Search tools...'}
                  className="w-full bg-transparent text-[12px] text-[#1C1E21] placeholder:text-[#8D949E] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[#606770] hover:text-[#1C1E21]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              {isRulesMode && !hasAutoSearch && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('auto')}
                  className="meta-blink-pointer shrink-0 rounded-md bg-[#F59E0B] px-2.5 py-1.5 text-[10px] font-extrabold text-[#0F172A]"
                >
                  Fill &quot;auto&quot;
                </button>
              )}
            </div>

            {/* Frequently Used Icons Grid */}
            <div className="mt-3">
              <div className="mb-1.5 text-[11.5px] font-bold text-[#1C1E21]">Frequently used</div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {filteredFrequent.map((tool) => {
                  const Icon = tool.icon;
                  const blinkTarget =
                    (isRulesMode && tool.id === 'automated_rules' && hasAutoSearch && !reached) ||
                    (!isRulesMode && tool.id === 'events' && !reached);

                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        if (
                          (isRulesMode && tool.id === 'automated_rules') ||
                          (!isRulesMode && tool.id === 'events')
                        ) {
                          handleCompleteNav();
                        }
                      }}
                      className={`flex flex-col items-center rounded-lg border px-1 py-2 text-center transition-all ${
                        blinkTarget
                          ? 'meta-blink-target border-[#0B5BFF] bg-[#E7F3FF] ring-2 ring-[#38BDF8]/65'
                          : 'border-transparent hover:bg-[#F2F4F7]'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                          blinkTarget ? 'bg-[#0B5BFF] text-white' : 'bg-[#F0F2F5] text-[#1C1E21]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span
                        className={`mt-1 text-[9.5px] leading-tight font-semibold ${
                          blinkTarget ? 'text-[#0B5BFF]' : 'text-[#1C1E21]'
                        }`}
                      >
                        {tool.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Advertise & Engage Audience Sections */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {showAdvertiseRules && (
                <div className="rounded-lg border border-[#E4E6EB] bg-white p-2.5">
                  <div className="mb-1.5 text-[11px] font-bold text-[#1C1E21]">Advertise</div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isRulesMode) handleCompleteNav();
                    }}
                    className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11.5px] font-semibold transition-all ${
                      isRulesMode && hasAutoSearch && !reached
                        ? 'meta-blink-target border border-[#0B5BFF] bg-[#E7F3FF] text-[#0B5BFF]'
                        : 'text-[#1C1E21] hover:bg-[#F2F4F7]'
                    }`}
                  >
                    <GitBranch className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Automated rules</span>
                  </button>
                </div>
              )}

              {showEngageInbox && (
                <div className="rounded-lg border border-[#E4E6EB] bg-white p-2.5">
                  <div className="mb-1.5 text-[11px] font-bold text-[#1C1E21]">Engage audience</div>
                  <div className="flex items-center gap-1.5 px-2 py-1.5 text-[11.5px] text-[#4B5563]">
                    <Inbox className="h-3.5 w-3.5 shrink-0" />
                    <span>Inbox</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RIGHT BACKGROUND PREVIEW (Represents the Ads Manager canvas behind the sidebar/drawer) */}
        <div className="hidden flex-1 flex-col items-center justify-center p-5 text-center sm:flex">
          {reached ? (
            <div className="max-w-xs space-y-2 rounded-xl border border-[#16A34A]/45 bg-[#F0FDF4] p-4 shadow-sm">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A]" />
              <div className="text-sm font-extrabold text-[#14532D]">
                {isRulesMode ? 'Automated rules Opened!' : 'Events Manager Opened!'}
              </div>
              <p className="text-[11px] leading-relaxed text-[#166534]">
                {isRulesMode
                  ? L(
                      'এবার নিচের Automated Rules ফর্ম দেখে একইভাবে আসল Meta-তে রুল তৈরি করুন।',
                      'अब नीचे Automated Rules फॉर्म देखकर असली Meta में रूल बनाएं।',
                      'Scroll down to copy the exact Automated Rules settings into real Meta.'
                    )
                  : L(
                      'এবার নিচের Events Manager / Google Sheets CAPI ফর্ম দেখে সেটআপ করুন।',
                      'अब नीचे Events Manager / Google Sheets CAPI सेटअप पूरा करें।',
                      'Scroll down to configure Dataset ID, CAPI & Google Sheets.'
                    )}
              </p>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-full bg-[#16A34A] px-4 py-1.5 text-[11px] font-bold text-white hover:bg-[#15803D]"
              >
                {L('নিচের ফর্মে যান ↓', 'नीचे फॉर्म देखें ↓', 'Go to Form Below ↓')}
              </button>
            </div>
          ) : (
            <div className="max-w-[240px] space-y-2 text-[#475569]">
              <SlidersHorizontal className="mx-auto h-7 w-7 text-[#1877F2]/60" />
              <div className="text-xs font-bold text-[#1C1E21]">
                {isRulesMode
                  ? L('বাঁ দিকের ব্লিংকিং "All tools (☰)" ক্লিক করুন', 'बाईं ओर "All tools (☰)" दबाएं', 'Click blinking "All tools (☰)" on the left')
                  : L('বাঁ দিকের ব্লিংকিং "Events Manager" ক্লিক করুন', 'बाईं ओर "Events Manager" दबाएं', 'Click blinking "Events Manager" on the left')}
              </div>
              <p className="text-[11px]">
                {L(
                  'ঠিক আসল Facebook Ads Manager-এর মতোই এখানে ক্লিক করে প্র্যাকটিস করুন।',
                  'असली Facebook Ads Manager जैसा ही यहाँ क्लिक करके अभ्यास करें।',
                  'Practice clicking through Meta’s exact left-hand navigation right here.'
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
