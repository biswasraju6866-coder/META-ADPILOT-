import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Minimal scopes requested for Google Calendar reminders and Google Meet room creation
export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.created',
] as const;

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_WORKSPACE_SCOPES) {
  provider.addScope(scope);
}

let isSigningIn = false;
// In-memory ONLY access token cache — never written to localStorage or sessionStorage.
let cachedAccessToken: string | null = null;

export function initGoogleWorkspaceAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google did not return an access token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGoogleWorkspaceToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleWorkspaceToken(): void {
  cachedAccessToken = null;
}

export async function signOutGoogleWorkspace(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  hangoutLink?: string;
  htmlLink?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
  reminders?: {
    useDefault?: boolean;
    overrides?: Array<{ method: string; minutes: number }>;
  };
}

export class WorkspaceUnauthorizedError extends Error {
  constructor(message = 'Your Google session expired. Please sign in again.') {
    super(message);
    this.name = 'WorkspaceUnauthorizedError';
  }
}

async function handleApiError(res: Response, fallback: string): Promise<never> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new WorkspaceUnauthorizedError();
  }
  let detail = '';
  try {
    const errJson = (await res.json()) as { error?: { message?: string } };
    detail = errJson?.error?.message || '';
  } catch {
    // ignore parse failure
  }
  throw new Error(detail || `${fallback} (HTTP ${res.status})`);
}

export async function createGoogleMeetSpace(token: string): Promise<{
  meetingUri: string;
  meetingCode?: string;
  name?: string;
}> {
  const res = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
  });
  if (!res.ok) await handleApiError(res, 'Could not create Google Meet room');
  const data = (await res.json()) as {
    meetingUri?: string;
    meetingCode?: string;
    name?: string;
  };
  if (!data.meetingUri) {
    throw new Error('Google Meet did not return a meeting link.');
  }
  return {
    meetingUri: data.meetingUri,
    meetingCode: data.meetingCode,
    name: data.name,
  };
}

export async function listUpcomingCalendarEvents(
  token: string,
  maxResults = 15
): Promise<GoogleCalendarEventItem[]> {
  const now = new Date().toISOString();
  const params = new URLSearchParams({
    timeMin: now,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(maxResults),
  });
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) await handleApiError(res, 'Could not load Google Calendar events');
  const data = (await res.json()) as { items?: GoogleCalendarEventItem[] };
  return Array.isArray(data.items) ? data.items : [];
}

export async function createCalendarEventWithMeet(
  token: string,
  payload: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    timeZone: string;
    attendeeEmail?: string;
    reminderMinutes: number;
    includeMeetLink: boolean;
    existingMeetUri?: string;
  }
): Promise<GoogleCalendarEventItem> {
  const requestBody: Record<string, unknown> = {
    summary: payload.summary,
    description: payload.existingMeetUri
      ? `${payload.description}\n\nGoogle Meet Link: ${payload.existingMeetUri}`.trim()
      : payload.description,
    start: { dateTime: payload.startIso, timeZone: payload.timeZone },
    end: { dateTime: payload.endIso, timeZone: payload.timeZone },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: payload.reminderMinutes },
        { method: 'email', minutes: payload.reminderMinutes },
      ],
    },
  };

  if (payload.attendeeEmail && payload.attendeeEmail.includes('@')) {
    requestBody.attendees = [{ email: payload.attendeeEmail.trim() }];
  }

  if (payload.includeMeetLink && !payload.existingMeetUri) {
    requestBody.conferenceData = {
      createRequest: {
        requestId: `adpilot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  const url = payload.includeMeetLink && !payload.existingMeetUri
    ? 'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1'
    : 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });
  if (!res.ok) await handleApiError(res, 'Could not schedule Google Calendar event');
  return (await res.json()) as GoogleCalendarEventItem;
}

export async function deleteCalendarEvent(token: string, eventId: string): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok && res.status !== 204) {
    await handleApiError(res, 'Could not delete Google Calendar event');
  }
}
