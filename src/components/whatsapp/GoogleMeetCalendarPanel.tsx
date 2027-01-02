import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { GuideLanguage } from '../../types/campaign';
import { tr } from '../../data/presets';
import { buildWaMeUrl } from '../../types/whatsappSuite';
import {
  WorkspaceUnauthorizedError,
  createCalendarEventWithMeet,
  createGoogleMeetSpace,
  deleteCalendarEvent,
  initGoogleWorkspaceAuth,
  listUpcomingCalendarEvents,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
  type GoogleCalendarEventItem,
} from '../../utils/googleWorkspaceAuth';

interface GoogleMeetCalendarPanelProps {
  guideLanguage: GuideLanguage;
  companyName: string;
}

interface PendingConfirm {
  kind: 'create' | 'delete';
  title: string;
  description: string;
  eventId?: string;
}

function defaultStartLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function GoogleMeetCalendarPanel({ guideLanguage, companyName }: GoogleMeetCalendarPanelProps) {
  const L = (bn: string, hi: string, en: string) => tr(guideLanguage, bn, hi, en);

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [events, setEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [instantMeetUri, setInstantMeetUri] = useState<string | null>(null);
  const [creatingMeet, setCreatingMeet] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Schedule form
  const [meetingTitle, setMeetingTitle] = useState(`Client Demo — ${companyName || 'Consultation'}`);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState('');
  const [startLocal, setStartLocal] = useState(defaultStartLocal);
  const [durationMin, setDurationMin] = useState(30);
  const [reminderMinutes, setReminderMinutes] = useState(30);
  const [includeMeetLink, setIncludeMeetLink] = useState(true);
  const [meetingNotes, setMeetingNotes] = useState('');

  // Mandatory explicit confirmation dialog before any Calendar mutation
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3600);
  };

  const fetchEvents = async (accessToken: string) => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const list = await listUpcomingCalendarEvents(accessToken, 15);
      setEvents(list);
    } catch (err) {
      if (err instanceof WorkspaceUnauthorizedError) {
        setNeedsAuth(true);
        setToken(null);
        setAuthNotice(err.message);
      } else {
        setEventsError(err instanceof Error ? err.message : 'Failed to load Calendar events.');
      }
    } finally {
      setLoadingEvents(false);
    }
  };

  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void fetchEvents(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, []);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setUser(res.user);
      setToken(res.accessToken);
      setNeedsAuth(false);
      await fetchEvents(res.accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.';
      setAuthNotice(`${msg} Please allow pop-ups and try again.`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleWorkspace();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setEvents([]);
    setInstantMeetUri(null);
  };

  const handleCreateInstantMeet = async () => {
    if (!token) return;
    setCreatingMeet(true);
    setEventsError(null);
    try {
      const space = await createGoogleMeetSpace(token);
      setInstantMeetUri(space.meetingUri);
      showToast(L('Google Meet রুম তৈরি হয়েছে!', 'Google Meet रूम बन गया!', 'Google Meet room created!'));
    } catch (err) {
      if (err instanceof WorkspaceUnauthorizedError) {
        setNeedsAuth(true);
        setToken(null);
        setAuthNotice(err.message);
      } else {
        setEventsError(err instanceof Error ? err.message : 'Could not create Google Meet room.');
      }
    } finally {
      setCreatingMeet(false);
    }
  };

  const requestScheduleConfirm = () => {
    if (!meetingTitle.trim() || !startLocal) {
      setEventsError('Please enter a meeting title and start date/time.');
      return;
    }
    setPendingConfirm({
      kind: 'create',
      title: L('Google Calendar-এ ইভেন্ট যোগ করবেন?', 'Google Calendar में मीटिंग जोड़ें?', 'Create Google Calendar Event & Reminder?'),
      description: `Add "${meetingTitle.trim()}" on ${new Date(startLocal).toLocaleString()} (${durationMin} min)${includeMeetLink ? ' with a Google Meet link' : ''} and ${reminderMinutes}-minute popup + email reminders${attendeeEmail.trim() ? `, inviting ${attendeeEmail.trim()}` : ''}?`,
    });
  };

  const requestDeleteConfirm = (ev: GoogleCalendarEventItem) => {
    setPendingConfirm({
      kind: 'delete',
      eventId: ev.id,
      title: L('এই Calendar ইভেন্টটি মুছে ফেলবেন?', 'यह Calendar इवेंट हटाएँ?', 'Delete Calendar Event?'),
      description: `Are you sure you want to permanently remove "${ev.summary || 'Untitled event'}" from your primary Google Calendar?`,
    });
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || !token) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setBusyAction(true);
    setEventsError(null);
    try {
      if (action.kind === 'create') {
        const startDate = new Date(startLocal);
        const endDate = new Date(startDate.getTime() + durationMin * 60 * 1000);
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
        const desc = [
          customerName ? `Client: ${customerName}` : '',
          customerPhone ? `WhatsApp: ${customerPhone}` : '',
          meetingNotes.trim(),
        ]
          .filter(Boolean)
          .join('\n');
        const created = await createCalendarEventWithMeet(token, {
          summary: meetingTitle.trim(),
          description: desc,
          startIso: startDate.toISOString(),
          endIso: endDate.toISOString(),
          timeZone,
          attendeeEmail: attendeeEmail.trim() || undefined,
          reminderMinutes,
          includeMeetLink,
          existingMeetUri: instantMeetUri || undefined,
        });
        if (created.hangoutLink) setInstantMeetUri(created.hangoutLink);
        showToast(L('মিটিং ও রিমাইন্ডার সেভ হয়েছে!', 'मीटिंग और रिमाइंडर सेव हो गए!', 'Meeting & Calendar reminder scheduled!'));
        await fetchEvents(token);
      } else if (action.kind === 'delete' && action.eventId) {
        await deleteCalendarEvent(token, action.eventId);
        setEvents((prev) => prev.filter((item) => item.id !== action.eventId));
        showToast(L('ইভেন্ট মুছে ফেলা হয়েছে।', 'इवेंट हटा दिया गया।', 'Calendar event deleted.'));
      }
    } catch (err) {
      if (err instanceof WorkspaceUnauthorizedError) {
        setNeedsAuth(true);
        setToken(null);
        setAuthNotice(err.message);
      } else {
        setEventsError(err instanceof Error ? err.message : 'Calendar action failed.');
      }
    } finally {
      setBusyAction(false);
    }
  };

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const shareMeetOnWhatsApp = (evTitle: string, link: string, startText?: string, phone?: string) => {
    const msg = [
      `*Google Meet Invitation — ${companyName || 'Our Team'}*`,
      `📌 *Topic:* ${evTitle}`,
      startText ? `🕒 *When:* ${startText}` : '',
      `🔗 *Join Link:* ${link}`,
      '',
      'Please join on time. Reply here if you want to reschedule!',
    ]
      .filter(Boolean)
      .join('\n');
    const url = buildWaMeUrl(phone || customerPhone, msg);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[#00A884]/30 bg-[#111B21] p-8 text-[#E9EDEF]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#25D366]" />
        <span className="text-sm font-medium">Checking Google connection...</span>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="wa-glass-card mx-auto max-w-2xl rounded-2xl p-6 text-center text-[#ECFDF5] sm:p-8">
        <div className="wa-icon-badge mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl">
          <Calendar className="h-7 w-7" />
        </div>
        <h3 className="wa-text-gradient text-xl font-extrabold">
          {L(
            'Google Meet ও Calendar রিমাইন্ডার কানেক্ট করুন',
            'Google Meet और Calendar रिमाइंडर जोड़ें',
            'Connect Google Meet & Google Calendar'
          )}
        </h3>
        <p className="mx-auto mt-2 max-w-lg text-sm text-[#8696A0]">
          {L(
            'আপনার Google অ্যাকাউন্ট কানেক্ট করলে রিয়েল Google Meet লিংক তৈরি, ক্লায়েন্ট মিটিং শিডিউল, অটো রিমাইন্ডার সেট এবং ১-ক্লিকে WhatsApp-এ লিংক শেয়ার করতে পারবেন।',
            'Google अकाउंट जोड़कर असली Meet लिंक बनाएँ, मीटिंग शेड्यूल करें और सीधे WhatsApp पर भेजें।',
            'Sign in with Google to create real Google Meet rooms, schedule Calendar events with popup/email reminders, view upcoming meetings, and share invites straight on WhatsApp.'
          )}
        </p>

        <div className="mx-auto mt-5 grid max-w-md grid-cols-1 gap-2 text-left text-xs text-[#D1FAE5] sm:grid-cols-2">
          <div className="flex items-center gap-2 rounded-lg border border-[#00A884]/25 bg-[#0B141A] px-3 py-2">
            <Video className="h-4 w-4 shrink-0 text-[#25D366]" />
            <span>Instant Google Meet rooms</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-[#00A884]/25 bg-[#0B141A] px-3 py-2">
            <Bell className="h-4 w-4 shrink-0 text-[#25D366]" />
            <span>Calendar popup & email alerts</span>
          </div>
        </div>

        {authNotice && (
          <div className="mx-auto mt-4 max-w-md rounded-lg border border-[#25D366]/40 bg-[#075E54]/40 px-3 py-2 text-xs text-[#DCF8C6]">
            {authNotice}
          </div>
        )}

        {/* Official-style Sign in with Google button */}
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={isLoggingIn}
            onClick={handleGoogleSignIn}
            className="inline-flex items-center gap-3 rounded-lg border border-[#DADCE0] bg-white px-5 py-2.5 text-sm font-semibold text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F8F9FA] disabled:opacity-60"
          >
            {isLoggingIn ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#075E54]" />
            ) : (
              <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
            )}
            <span>{isLoggingIn ? 'Connecting Google...' : 'Sign in with Google'}</span>
          </button>
        </div>
        <p className="mt-3 text-[11px] text-[#8696A0]">
          Permissions requested: Google Calendar events &amp; Google Meet room creation only. Tokens stay in memory and are never saved to disk.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Connected Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00A884]/35 bg-[#111B21] px-4 py-2.5 text-xs text-[#E9EDEF]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#25D366]" />
          <span className="font-semibold text-white">Connected:</span>
          <span className="text-[#DCF8C6]">{user?.email || user?.displayName || 'Google Account'}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => token && void fetchEvents(token)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#00A884]/40 bg-[#202C33] px-2.5 py-1 text-[11px] font-semibold text-[#DCF8C6] hover:bg-[#075E54]"
          >
            <RefreshCw className={`h-3 w-3 ${loadingEvents ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 rounded-lg border border-[#2A3942] bg-[#0B141A] px-2.5 py-1 text-[11px] font-semibold text-[#8696A0] hover:text-white"
          >
            <LogOut className="h-3 w-3" />
            Disconnect
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-[#25D366]/50 bg-[#075E54] px-3.5 py-2 text-xs font-semibold text-[#DCF8C6]">
          <CheckCircle2 className="h-4 w-4 text-[#25D366]" />
          <span>{toast}</span>
        </div>
      )}
      {eventsError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#25D366]/40 bg-[#182229] px-3.5 py-2 text-xs text-[#E9EDEF]">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#25D366]" />
            {eventsError}
          </span>
          <button type="button" onClick={() => setEventsError(null)} className="text-[#8696A0] hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Schedule Form & Instant Meet */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-sm font-bold text-white">
                  <Video className="h-4 w-4 text-[#25D366]" />
                  <span>Instant Google Meet Room</span>
                </h4>
                <p className="mt-0.5 text-[11px] text-[#8696A0]">
                  Create a real Meet link right now and share it directly on WhatsApp.
                </p>
              </div>
              <button
                type="button"
                disabled={creatingMeet}
                onClick={handleCreateInstantMeet}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A884] px-3 py-1.5 text-xs font-bold text-[#0B141A] hover:bg-[#25D366] disabled:opacity-60"
              >
                {creatingMeet ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Create Meet Link
              </button>
            </div>
            {instantMeetUri && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#25D366]/40 bg-[#0B141A] px-3 py-2 text-xs">
                <a
                  href={instantMeetUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate font-mono text-[#25D366] hover:underline"
                >
                  {instantMeetUri}
                </a>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText('instant', instantMeetUri)}
                    className="inline-flex items-center gap-1 rounded bg-[#202C33] px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-[#075E54]"
                  >
                    {copiedKey === 'instant' ? <Check className="h-3 w-3 text-[#25D366]" /> : <Copy className="h-3 w-3" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => shareMeetOnWhatsApp(meetingTitle, instantMeetUri)}
                    className="inline-flex items-center gap-1 rounded bg-[#25D366] px-2 py-1 text-[10.5px] font-bold text-[#0B141A] hover:bg-[#20bd5a]"
                  >
                    <Send className="h-3 w-3" />
                    WhatsApp
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <Calendar className="h-4 w-4 text-[#25D366]" />
              <span>Schedule Meeting + Calendar Reminder</span>
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Meeting Title</label>
                <input
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Customer Name</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Customer WhatsApp Phone</label>
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 919876543210"
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Attendee Email (optional invite)</label>
                <input
                  type="email"
                  value={attendeeEmail}
                  onChange={(e) => setAttendeeEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Date &amp; Time</label>
                <input
                  type="datetime-local"
                  value={startLocal}
                  onChange={(e) => setStartLocal(e.target.value)}
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Duration</label>
                  <select
                    value={durationMin}
                    onChange={(e) => setDurationMin(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-2 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>60 min</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Reminder</label>
                  <select
                    value={reminderMinutes}
                    onChange={(e) => setReminderMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-2 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                  >
                    <option value={10}>10m before</option>
                    <option value={15}>15m before</option>
                    <option value={30}>30m before</option>
                    <option value={60}>1h before</option>
                    <option value={1440}>1d before</option>
                  </select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-[#8696A0]">Agenda / Notes</label>
                <textarea
                  rows={2}
                  value={meetingNotes}
                  onChange={(e) => setMeetingNotes(e.target.value)}
                  placeholder="Demo walkthrough, pricing discussion, agreement signing..."
                  className="w-full rounded-lg border border-[#2A3942] bg-[#0B141A] px-3 py-2 text-xs text-white focus:border-[#00A884] focus:outline-none"
                />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[#DCF8C6]">
              <input
                type="checkbox"
                checked={includeMeetLink}
                onChange={(e) => setIncludeMeetLink(e.target.checked)}
                className="accent-[#25D366]"
              />
              <span>Auto-attach Google Meet video link</span>
            </label>
            <button
              type="button"
              disabled={busyAction}
              onClick={requestScheduleConfirm}
              className="wa-wave-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold disabled:opacity-60"
            >
              {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Calendar className="h-4 w-4" />}
              Schedule in Google Calendar &amp; Set Reminder
            </button>
          </div>
        </div>

        {/* Right: Real Upcoming Calendar Events */}
        <div className="rounded-xl border border-[#00A884]/35 bg-[#111B21] p-4 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <Bell className="h-4 w-4 text-[#25D366]" />
              <span>Upcoming Google Calendar Events</span>
            </h4>
            <span className="rounded-full bg-[#075E54] px-2.5 py-0.5 text-[10.5px] font-bold text-[#DCF8C6]">
              {events.length} upcoming
            </span>
          </div>

          {loadingEvents ? (
            <div className="flex min-h-[180px] items-center justify-center text-xs text-[#8696A0]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#25D366]" />
              Loading your live Google Calendar...
            </div>
          ) : events.length === 0 ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-[#2A3942] bg-[#0B141A] p-6 text-center">
              <Calendar className="h-7 w-7 text-[#00A884]" />
              <p className="mt-2 text-xs font-semibold text-[#E9EDEF]">No upcoming events on your calendar yet.</p>
              <p className="mt-1 text-[11px] text-[#8696A0]">
                Use the form on the left to schedule a Google Meet call with popup &amp; email reminders.
              </p>
            </div>
          ) : (
            <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
              {events.map((ev) => {
                const startVal = ev.start?.dateTime || ev.start?.date;
                const formattedStart = startVal ? new Date(startVal).toLocaleString() : 'Scheduled';
                const meetLink = ev.hangoutLink || '';
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[#2A3942] bg-[#0B141A] p-3 transition-colors hover:border-[#00A884]/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{ev.summary || 'Untitled Event'}</div>
                        <div className="mt-0.5 text-[11px] text-[#25D366]">{formattedStart}</div>
                      </div>
                      <button
                        type="button"
                        title="Delete event"
                        onClick={() => requestDeleteConfirm(ev)}
                        className="rounded p-1 text-[#8696A0] hover:bg-[#202C33] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {ev.description && (
                      <p className="mt-1.5 line-clamp-2 text-[11px] text-[#8696A0]">{ev.description}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {meetLink && (
                        <>
                          <a
                            href={meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-[#075E54] px-2 py-1 text-[10.5px] font-bold text-[#DCF8C6] hover:bg-[#128C7E]"
                          >
                            <Video className="h-3 w-3" />
                            Join Meet
                          </a>
                          <button
                            type="button"
                            onClick={() => shareMeetOnWhatsApp(ev.summary || 'Meeting', meetLink, formattedStart)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#25D366] px-2 py-1 text-[10.5px] font-bold text-[#0B141A] hover:bg-[#20bd5a]"
                          >
                            <Send className="h-3 w-3" />
                            Share on WhatsApp
                          </button>
                        </>
                      )}
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#2A3942] bg-[#202C33] px-2 py-1 text-[10.5px] font-semibold text-[#E9EDEF] hover:border-[#00A884]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open Calendar
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Confirmation Modal before Creating/Deleting Calendar Events */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#00A884]/50 bg-[#111B21] p-5 text-[#E9EDEF] shadow-2xl">
            <h4 className="flex items-center gap-2 text-base font-bold text-white">
              <AlertTriangle className="h-5 w-5 text-[#25D366]" />
              {pendingConfirm.title}
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-[#8696A0]">{pendingConfirm.description}</p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="rounded-lg border border-[#2A3942] bg-[#202C33] px-4 py-2 text-xs font-semibold text-[#E9EDEF] hover:bg-[#2A3942]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedAction()}
                className="rounded-lg bg-[#00A884] px-4 py-2 text-xs font-bold text-[#0B141A] hover:bg-[#25D366]"
              >
                {pendingConfirm.kind === 'delete' ? 'Confirm Delete' : 'Confirm & Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
