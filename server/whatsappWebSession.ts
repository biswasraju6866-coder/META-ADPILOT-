import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';

export interface WaChatMessage {
  id: string;
  fromMe: boolean;
  sender: string;
  text: string;
  time: string;
  ts: number;
  source?: string;
}

export interface WaPendingDraft {
  id: string;
  jid: string;
  phone: string;
  name: string;
  customerMessage: string;
  draftReply: string;
  source: string;
  createdAt: string;
}

export interface WaChatThread {
  jid: string;
  phone: string;
  name: string;
  lastText: string;
  lastTime: string;
  lastTs: number;
  fromMe: boolean;
  isGroup: boolean;
  unread: number;
  intentTag?: string;
  messages: WaChatMessage[];
}

export interface WaSessionStatus {
  accountId: string;
  status: 'disconnected' | 'qr_pending' | 'connecting' | 'connected';
  qrDataUrl?: string;
  pairingCode?: string;
  connectedPhone?: string;
  connectedName?: string;
  hasSavedSession: boolean;
  note: string;
  autoReplyEnabled: boolean;
  aiAutoReplyEnabled: boolean;
  replyMode: 'auto' | 'draft';
  smartFollowUpEnabled: boolean;
  followUpDelayMin: number;
  maxFollowUpNudges: number;
  replyLanguage: 'auto' | 'bn' | 'en' | 'hi';
  autoRepliedCount: number;
  followUpsSentCount: number;
  pendingDrafts: WaPendingDraft[];
  recentLogs: Array<{
    id: string;
    time: string;
    direction: 'in' | 'out' | 'sys';
    peer: string;
    text: string;
    source?: string;
  }>;
  recentChats: WaChatThread[];
}

export interface WaAutomationConfig {
  rules: Array<{ keyword: string; matchType: 'contains' | 'exact'; reply: string; enabled: boolean }>;
  knowledgeBase: Array<{ title: string; content: string }>;
  businessName: string;
  aiBrainPrompt?: string;
  guideLanguage?: string;
}

type AiReplyFn = (incomingText: string, config: WaAutomationConfig) => Promise<string | null>;

const WA_ROOT_DIR = process.env.WA_AUTH_DIR
  ? path.resolve(process.env.WA_AUTH_DIR)
  : path.resolve(os.homedir(), '.adpilot-pro-wa-auth');

const logger = pino({ level: 'silent' });
let aiReplyHandler: AiReplyFn | null = null;
let autoBootTriggered = false;

export function sanitizeAccountId(raw?: string): string {
  const clean = String(raw || 'biswaz_modular')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || 'biswaz_modular';
}

interface SessionContext {
  accountId: string;
  authDir: string;
  configFile: string;
  chatStoreFile: string;
  activeSocket: WASocket | null;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  reconnectAttempt: number;
  pendingCredsSave: Promise<void>;
  socketGeneration: number;
  manualDisconnect: boolean;
  loggedOutFromPhone: boolean;
  lastDisconnectCode?: number;
  lastConnectStartTs: number;
  inFlightConnect: Promise<WaSessionStatus> | null;
  lastRepliedIds: Set<string>;
  automationConfig: WaAutomationConfig;
  autoReplyEnabled: boolean;
  aiAutoReplyEnabled: boolean;
  replyMode: 'auto' | 'draft';
  smartFollowUpEnabled: boolean;
  followUpDelayMin: number;
  maxFollowUpNudges: number;
  replyLanguage: 'auto' | 'bn' | 'en' | 'hi';
  autoRepliedCount: number;
  followUpsSentCount: number;
  pendingDrafts: WaPendingDraft[];
  sessionState: {
    status: 'disconnected' | 'qr_pending' | 'connecting' | 'connected';
    qrDataUrl?: string;
    pairingCode?: string;
    connectedPhone?: string;
    connectedName?: string;
    note: string;
  };
  recentLogs: WaSessionStatus['recentLogs'];
  recentChatsMap: Map<string, WaChatThread>;
}

const sessionRegistry = new Map<string, SessionContext>();

function readValidCreds(credsPath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(credsPath)) return null;
    const raw = fs.readFileSync(credsPath, 'utf8').trim();
    if (!raw || raw.length < 20) return null;
    const parsed = JSON.parse(raw) as { registered?: boolean; me?: { id?: string } };
    if (parsed && (parsed.registered || parsed.me?.id)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function restoreCredsFromBackupIfNeeded(authDir: string): boolean {
  const credsPath = path.join(authDir, 'creds.json');
  const backupPath = path.join(authDir, 'creds.backup.json');
  if (readValidCreds(credsPath)) return true;
  if (readValidCreds(backupPath)) {
    try {
      fs.copyFileSync(backupPath, credsPath);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function backupValidCreds(authDir: string): void {
  const credsPath = path.join(authDir, 'creds.json');
  const backupPath = path.join(authDir, 'creds.backup.json');
  if (readValidCreds(credsPath)) {
    try {
      const tmpPath = `${backupPath}.tmp`;
      fs.copyFileSync(credsPath, tmpPath);
      fs.renameSync(tmpPath, backupPath);
    } catch {
      // ignore non-critical backup error
    }
  }
}

function hasSavedAuth(authDir: string): boolean {
  return restoreCredsFromBackupIfNeeded(authDir);
}

function detectIntentTag(text: string): string | undefined {
  const t = text.toLowerCase();
  if (/(price|cost|rate|budget|quote|quotation|emi|দাম|কত|খরচ|बजट|कीमत)/.test(t)) return 'Serious Requirement';
  if (/(meet|call|demo|visit|schedule|মিটিং|কল|ভিজিট)/.test(t)) return 'Meeting Request';
  if (/(photo|image|design|3d|kitchen|ছবি|ডিজাইন|কিচেন)/.test(t)) return 'Design Enquiry';
  if (/(hi|hello|hey|namaskar|নমস্কার|হ্যালো)/.test(t)) return 'New Enquiry';
  return undefined;
}

function getOrCreateContext(rawAccountId?: string): SessionContext {
  const accountId = sanitizeAccountId(rawAccountId);
  const existing = sessionRegistry.get(accountId);
  if (existing) return existing;

  const authDir = path.resolve(WA_ROOT_DIR, accountId);
  const configFile = path.resolve(authDir, '..', `automation-config-${accountId}.json`);
  const chatStoreFile = path.resolve(authDir, '..', `chat-store-${accountId}.json`);

  if (accountId === 'biswaz_modular' && !hasSavedAuth(authDir)) {
    const legacyDir = path.resolve(WA_ROOT_DIR, 'default');
    if (hasSavedAuth(legacyDir)) {
      try {
        fs.mkdirSync(authDir, { recursive: true });
        for (const entry of fs.readdirSync(legacyDir)) {
          fs.copyFileSync(path.join(legacyDir, entry), path.join(authDir, entry));
        }
      } catch {
        // ignore migration failure
      }
    }
  }

  const ctx: SessionContext = {
    accountId,
    authDir,
    configFile,
    chatStoreFile,
    activeSocket: null,
    reconnectTimer: null,
    reconnectAttempt: 0,
    pendingCredsSave: Promise.resolve(),
    socketGeneration: 0,
    manualDisconnect: false,
    loggedOutFromPhone: false,
    lastConnectStartTs: 0,
    inFlightConnect: null,
    lastRepliedIds: new Set<string>(),
    automationConfig: {
      rules: [],
      knowledgeBase: [],
      businessName: accountId === 'biswaz_modular' ? 'BISWAZ Modular' : 'Our Business',
      aiBrainPrompt: '',
      guideLanguage: 'bn',
    },
    autoReplyEnabled: true,
    aiAutoReplyEnabled: true,
    replyMode: 'draft',
    smartFollowUpEnabled: true,
    followUpDelayMin: 15,
    maxFollowUpNudges: 1,
    replyLanguage: 'auto',
    autoRepliedCount: 0,
    followUpsSentCount: 0,
    pendingDrafts: [],
    sessionState: {
      status: hasSavedAuth(authDir) ? 'connecting' : 'disconnected',
      note: hasSavedAuth(authDir)
        ? 'Saved session detected — auto-restoring in background.'
        : 'Click "Generate Live QR Code" and scan from WhatsApp → Linked Devices.',
    },
    recentLogs: [],
    recentChatsMap: new Map(),
  };

  try {
    const legacyConfig = path.resolve(WA_ROOT_DIR, 'automation-config.json');
    const sourceFile = fs.existsSync(configFile)
      ? configFile
      : accountId === 'biswaz_modular' && fs.existsSync(legacyConfig)
        ? legacyConfig
        : null;
    if (sourceFile) {
      const saved = JSON.parse(fs.readFileSync(sourceFile, 'utf8')) as Partial<{
        automationConfig: WaAutomationConfig;
        autoReplyEnabled: boolean;
        aiAutoReplyEnabled: boolean;
        replyMode: 'auto' | 'draft';
        smartFollowUpEnabled: boolean;
        followUpDelayMin: number;
        maxFollowUpNudges: number;
        replyLanguage: 'auto' | 'bn' | 'en' | 'hi';
        autoRepliedCount: number;
        followUpsSentCount: number;
      }>;
      if (saved.automationConfig) ctx.automationConfig = saved.automationConfig;
      if (typeof saved.autoReplyEnabled === 'boolean') ctx.autoReplyEnabled = saved.autoReplyEnabled;
      if (typeof saved.aiAutoReplyEnabled === 'boolean') ctx.aiAutoReplyEnabled = saved.aiAutoReplyEnabled;
      if (saved.replyMode === 'auto' || saved.replyMode === 'draft') ctx.replyMode = saved.replyMode;
      if (typeof saved.smartFollowUpEnabled === 'boolean') ctx.smartFollowUpEnabled = saved.smartFollowUpEnabled;
      if (typeof saved.followUpDelayMin === 'number') ctx.followUpDelayMin = saved.followUpDelayMin;
      if (typeof saved.maxFollowUpNudges === 'number') ctx.maxFollowUpNudges = saved.maxFollowUpNudges;
      if (saved.replyLanguage && ['auto', 'bn', 'en', 'hi'].includes(saved.replyLanguage)) {
        ctx.replyLanguage = saved.replyLanguage;
      }
      if (typeof saved.autoRepliedCount === 'number') ctx.autoRepliedCount = saved.autoRepliedCount;
      if (typeof saved.followUpsSentCount === 'number') ctx.followUpsSentCount = saved.followUpsSentCount;
    }
  } catch {
    // Ignore corrupted config file
  }

  // Restore saved chat threads & drafts
  try {
    if (fs.existsSync(chatStoreFile)) {
      const stored = JSON.parse(fs.readFileSync(chatStoreFile, 'utf8')) as {
        chats?: WaChatThread[];
        pendingDrafts?: WaPendingDraft[];
        recentLogs?: WaSessionStatus['recentLogs'];
      };
      if (Array.isArray(stored.chats)) {
        for (const c of stored.chats) {
          if (c?.jid) ctx.recentChatsMap.set(c.jid, c);
        }
      }
      if (Array.isArray(stored.pendingDrafts)) ctx.pendingDrafts = stored.pendingDrafts.slice(0, 60);
      if (Array.isArray(stored.recentLogs)) ctx.recentLogs = stored.recentLogs.slice(0, 60);
    }
  } catch {
    // ignore corrupt chat store
  }

  sessionRegistry.set(accountId, ctx);
  return ctx;
}

function saveConfigToDisk(ctx: SessionContext) {
  try {
    fs.mkdirSync(path.dirname(ctx.configFile), { recursive: true });
    const tmp = `${ctx.configFile}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify(
        {
          automationConfig: ctx.automationConfig,
          autoReplyEnabled: ctx.autoReplyEnabled,
          aiAutoReplyEnabled: ctx.aiAutoReplyEnabled,
          replyMode: ctx.replyMode,
          smartFollowUpEnabled: ctx.smartFollowUpEnabled,
          followUpDelayMin: ctx.followUpDelayMin,
          maxFollowUpNudges: ctx.maxFollowUpNudges,
          replyLanguage: ctx.replyLanguage,
          autoRepliedCount: ctx.autoRepliedCount,
          followUpsSentCount: ctx.followUpsSentCount,
        },
        null,
        2
      ),
      'utf8'
    );
    fs.renameSync(tmp, ctx.configFile);
  } catch {
    // ignore write failure
  }
}

let chatSaveTimers = new Map<string, ReturnType<typeof setTimeout>>();
function scheduleSaveChats(ctx: SessionContext) {
  const existing = chatSaveTimers.get(ctx.accountId);
  if (existing) clearTimeout(existing);
  const timer = setTimeout(() => {
    chatSaveTimers.delete(ctx.accountId);
    try {
      fs.mkdirSync(path.dirname(ctx.chatStoreFile), { recursive: true });
      const chats = Array.from(ctx.recentChatsMap.values())
        .sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0))
        .slice(0, 200);
      const tmp = `${ctx.chatStoreFile}.tmp`;
      fs.writeFileSync(
        tmp,
        JSON.stringify(
          {
            chats,
            pendingDrafts: ctx.pendingDrafts.slice(0, 60),
            recentLogs: ctx.recentLogs.slice(0, 60),
          },
          null,
          2
        ),
        'utf8'
      );
      fs.renameSync(tmp, ctx.chatStoreFile);
    } catch {
      // ignore
    }
  }, 400);
  chatSaveTimers.set(ctx.accountId, timer);
}

function pushLog(ctx: SessionContext, direction: 'in' | 'out' | 'sys', peer: string, text: string, source?: string) {
  ctx.recentLogs.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    direction,
    peer,
    text: text.slice(0, 320),
    source,
  });
  if (ctx.recentLogs.length > 80) ctx.recentLogs.length = 80;
  scheduleSaveChats(ctx);
}

function recordMessageInThread(
  ctx: SessionContext,
  params: {
    jid: string;
    phone: string;
    name: string;
    text: string;
    fromMe: boolean;
    isGroup: boolean;
    source?: string;
    msgId?: string;
  }
): WaChatThread {
  const nowTs = Date.now();
  const timeStr = new Date(nowTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const prev = ctx.recentChatsMap.get(params.jid);
  const messages = prev?.messages ? [...prev.messages] : [];
  const nextMsg: WaChatMessage = {
    id: params.msgId || `m_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
    fromMe: params.fromMe,
    sender: params.fromMe ? ctx.automationConfig.businessName : params.name,
    text: params.text,
    time: timeStr,
    ts: nowTs,
    source: params.source,
  };
  if (!messages.some((m) => m.id === nextMsg.id)) {
    messages.push(nextMsg);
  }
  if (messages.length > 80) messages.splice(0, messages.length - 80);

  const intentTag = !params.fromMe ? detectIntentTag(params.text) || prev?.intentTag : prev?.intentTag;
  const thread: WaChatThread = {
    jid: params.jid,
    phone: params.phone,
    name: params.name || prev?.name || params.phone,
    lastText: params.text,
    lastTime: timeStr,
    lastTs: nowTs,
    fromMe: params.fromMe,
    isGroup: params.isGroup,
    unread: params.fromMe ? 0 : (prev?.unread || 0) + 1,
    intentTag,
    messages,
  };
  ctx.recentChatsMap.set(params.jid, thread);
  scheduleSaveChats(ctx);
  return thread;
}

function toStatus(ctx: SessionContext): WaSessionStatus {
  const sortedChats = Array.from(ctx.recentChatsMap.values())
    .sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0))
    .slice(0, 150);
  return {
    accountId: ctx.accountId,
    ...ctx.sessionState,
    hasSavedSession: hasSavedAuth(ctx.authDir),
    autoReplyEnabled: ctx.autoReplyEnabled,
    aiAutoReplyEnabled: ctx.aiAutoReplyEnabled,
    replyMode: ctx.replyMode,
    smartFollowUpEnabled: ctx.smartFollowUpEnabled,
    followUpDelayMin: ctx.followUpDelayMin,
    maxFollowUpNudges: ctx.maxFollowUpNudges,
    replyLanguage: ctx.replyLanguage,
    autoRepliedCount: ctx.autoRepliedCount,
    followUpsSentCount: ctx.followUpsSentCount,
    pendingDrafts: ctx.pendingDrafts.slice(0, 50),
    recentLogs: ctx.recentLogs.slice(0, 60),
    recentChats: sortedChats,
  };
}

function jidToPhone(jid: string): string {
  const digits = (jid.split('@')[0]?.split(':')[0] || '').replace(/\D/g, '');
  return digits ? `+${digits}` : jid;
}

function extractTextMessage(msg: {
  conversation?: string | null;
  extendedTextMessage?: { text?: string | null } | null;
  imageMessage?: { caption?: string | null } | null;
  videoMessage?: { caption?: string | null } | null;
}): string {
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    ''
  ).trim();
}

let watchdogTimer: ReturnType<typeof setInterval> | null = null;

function ensureWatchdogRunning(): void {
  if (watchdogTimer) return;
  watchdogTimer = setInterval(() => {
    const now = Date.now();
    for (const ctx of sessionRegistry.values()) {
      if (ctx.manualDisconnect || ctx.loggedOutFromPhone) continue;
      if (!hasSavedAuth(ctx.authDir)) continue;

      // 1) Saved session somehow ended up disconnected without a timer → heal immediately
      if (
        ctx.sessionState.status === 'disconnected' &&
        !ctx.reconnectTimer &&
        !ctx.inFlightConnect
      ) {
        scheduleReconnect(ctx, 'auto-healing saved session', 1200);
        continue;
      }

      // 2) Connected socket silently closed underneath (sleep/wake/Wi-Fi drop) → reconnect
      if (ctx.sessionState.status === 'connected' && ctx.activeSocket) {
        const ws = (ctx.activeSocket as unknown as { ws?: { readyState?: number; isClosed?: boolean } }).ws;
        const closed = Boolean(ws?.isClosed) || (typeof ws?.readyState === 'number' && ws.readyState >= 2);
        if (closed) {
          ctx.activeSocket = null;
          scheduleReconnect(ctx, 'socket went stale (network/sleep)', 1200);
        }
        continue;
      }

      // 3) Stuck in "connecting" for >70s with no active connect promise → retry cleanly
      if (
        ctx.sessionState.status === 'connecting' &&
        !ctx.inFlightConnect &&
        !ctx.reconnectTimer &&
        now - ctx.lastConnectStartTs > 70_000
      ) {
        scheduleReconnect(ctx, 'refreshing stalled connection', 1500);
      }
    }
  }, 25_000);
  if (typeof watchdogTimer.unref === 'function') watchdogTimer.unref();
}

export function registerAiAutoReplyHandler(fn: AiReplyFn): void {
  aiReplyHandler = fn;
  ensureWatchdogRunning();
  if (!autoBootTriggered) {
    autoBootTriggered = true;
    setTimeout(() => {
      void autoRestoreAllSavedSessions();
    }, 800);
  }
}

export async function autoRestoreAllSavedSessions(): Promise<void> {
  ensureWatchdogRunning();
  try {
    if (!fs.existsSync(WA_ROOT_DIR)) return;
    const entries = fs.readdirSync(WA_ROOT_DIR, { withFileTypes: true });
    let delay = 0;
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === 'default') continue;
      const folder = path.join(WA_ROOT_DIR, entry.name);
      if (!hasSavedAuth(folder)) continue;
      const accountId = sanitizeAccountId(entry.name);
      setTimeout(() => {
        void connectWhatsAppQr({ accountId, forceReset: false }).catch(() => undefined);
      }, delay);
      delay += 1800;
    }
  } catch {
    // ignore scan errors
  }
}

export function updateWaAutomationConfig(
  next: Partial<WaAutomationConfig> & {
    accountId?: string;
    autoReplyEnabled?: boolean;
    aiAutoReplyEnabled?: boolean;
    replyMode?: 'auto' | 'draft';
    smartFollowUpEnabled?: boolean;
    followUpDelayMin?: number;
    maxFollowUpNudges?: number;
    replyLanguage?: 'auto' | 'bn' | 'en' | 'hi';
  }
): WaSessionStatus {
  const ctx = getOrCreateContext(next.accountId);
  if (Array.isArray(next.rules)) ctx.automationConfig.rules = next.rules;
  if (Array.isArray(next.knowledgeBase)) ctx.automationConfig.knowledgeBase = next.knowledgeBase;
  if (typeof next.businessName === 'string' && next.businessName.trim()) {
    ctx.automationConfig.businessName = next.businessName.trim();
  }
  if (typeof next.aiBrainPrompt === 'string') ctx.automationConfig.aiBrainPrompt = next.aiBrainPrompt;
  if (typeof next.guideLanguage === 'string') ctx.automationConfig.guideLanguage = next.guideLanguage;
  if (typeof next.autoReplyEnabled === 'boolean') ctx.autoReplyEnabled = next.autoReplyEnabled;
  if (typeof next.aiAutoReplyEnabled === 'boolean') ctx.aiAutoReplyEnabled = next.aiAutoReplyEnabled;
  if (next.replyMode === 'auto' || next.replyMode === 'draft') ctx.replyMode = next.replyMode;
  if (typeof next.smartFollowUpEnabled === 'boolean') ctx.smartFollowUpEnabled = next.smartFollowUpEnabled;
  if (typeof next.followUpDelayMin === 'number') ctx.followUpDelayMin = next.followUpDelayMin;
  if (typeof next.maxFollowUpNudges === 'number') ctx.maxFollowUpNudges = next.maxFollowUpNudges;
  if (next.replyLanguage && ['auto', 'bn', 'en', 'hi'].includes(next.replyLanguage)) {
    ctx.replyLanguage = next.replyLanguage;
    ctx.automationConfig.guideLanguage = next.replyLanguage === 'auto' ? 'bn' : next.replyLanguage;
  }
  saveConfigToDisk(ctx);
  return toStatus(ctx);
}

export function getWaSessionStatus(accountId?: string): WaSessionStatus {
  return toStatus(getOrCreateContext(accountId));
}

export function listAllWaSessionStatuses(): WaSessionStatus[] {
  if (fs.existsSync(WA_ROOT_DIR)) {
    try {
      for (const entry of fs.readdirSync(WA_ROOT_DIR, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === 'default') continue;
        getOrCreateContext(entry.name);
      }
    } catch {
      // ignore
    }
  }
  return Array.from(sessionRegistry.values()).map(toStatus);
}

function scheduleReconnect(ctx: SessionContext, reason: string, explicitDelayMs?: number) {
  if (ctx.manualDisconnect || ctx.loggedOutFromPhone) return;
  if (ctx.reconnectTimer) {
    clearTimeout(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }
  const delayMs =
    typeof explicitDelayMs === 'number'
      ? explicitDelayMs
      : Math.min(15_000, Math.round(1500 * Math.pow(1.45, Math.min(ctx.reconnectAttempt, 6))));
  ctx.reconnectAttempt += 1;
  ctx.sessionState = {
    ...ctx.sessionState,
    status: 'connecting',
    note: `Session safe — ${reason}. Auto-reconnecting in ${Math.max(1, Math.round(delayMs / 1000))}s...`,
  };
  pushLog(ctx, 'sys', 'Keep-Alive', ctx.sessionState.note);
  ctx.reconnectTimer = setTimeout(() => {
    ctx.reconnectTimer = null;
    void connectWhatsAppQr({ accountId: ctx.accountId, forceReset: false });
  }, delayMs);
}

export async function connectWhatsAppQr(options?: {
  accountId?: string;
  forceReset?: boolean;
}): Promise<WaSessionStatus> {
  ensureWatchdogRunning();
  const ctx = getOrCreateContext(options?.accountId);
  if (options?.forceReset) {
    await disconnectWhatsAppSession({ accountId: ctx.accountId, wipeAuth: true });
  } else {
    // Never kill a healthy connected, connecting, or QR-ready socket
    if (ctx.inFlightConnect) {
      return ctx.inFlightConnect;
    }
    if (ctx.activeSocket && (ctx.sessionState.status === 'connected' || ctx.sessionState.status === 'qr_pending')) {
      return toStatus(ctx);
    }
  }

  if (ctx.reconnectTimer) {
    clearTimeout(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }

  const run = async (): Promise<WaSessionStatus> => {
    ctx.manualDisconnect = false;
    ctx.loggedOutFromPhone = false;
    ctx.lastConnectStartTs = Date.now();
    fs.mkdirSync(ctx.authDir, { recursive: true });
    await ctx.pendingCredsSave.catch(() => undefined);
    const hadSaved = restoreCredsFromBackupIfNeeded(ctx.authDir);

    const myGen = ++ctx.socketGeneration;
    if (ctx.activeSocket) {
      try {
        ctx.activeSocket.end(undefined);
      } catch {
        // ignore
      }
      ctx.activeSocket = null;
    }

    const { state, saveCreds } = await useMultiFileAuthState(ctx.authDir);
    let version: [number, number, number] | undefined;
    try {
      const fetched = await Promise.race([
        fetchLatestBaileysVersion(),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
      ]);
      if (Array.isArray(fetched?.version) && fetched.version.length === 3) {
        version = fetched.version;
      }
    } catch {
      // Use built-in version fallback
    }

    ctx.sessionState = {
      status: hadSaved ? 'connecting' : 'qr_pending',
      qrDataUrl: undefined,
      pairingCode: undefined,
      note: hadSaved
        ? 'Restoring saved persistent WhatsApp session (no re-scan needed)...'
        : 'Connecting to WhatsApp servers to generate live QR code...',
    };

  const sock = makeWASocket({
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    ...(version ? { version } : {}),
    logger,
    browser: Browsers.macOS('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    connectTimeoutMs: 60_000,
    defaultQueryTimeoutMs: 60_000,
    keepAliveIntervalMs: 20_000,
    retryRequestDelayMs: 300,
    generateHighQualityLinkPreview: false,
  });

  ctx.activeSocket = sock;

  let resolveWait: (() => void) | null = null;
  const initialWait = new Promise<void>((resolve) => {
    resolveWait = resolve;
    setTimeout(resolve, 10_000);
  });

  sock.ev.on('creds.update', () => {
    ctx.pendingCredsSave = ctx.pendingCredsSave
      .then(async () => {
        await Promise.resolve(saveCreds());
        backupValidCreds(ctx.authDir);
      })
      .catch(() => undefined);
  });

  sock.ev.on('connection.update', async (update) => {
    if (myGen !== ctx.socketGeneration) return;
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        const dataUrl = await QRCode.toDataURL(qr, {
          width: 300,
          margin: 2,
          color: { dark: '#04332a', light: '#FFFFFF' },
        });
        ctx.sessionState = {
          status: 'qr_pending',
          qrDataUrl: dataUrl,
          note: 'Open WhatsApp on your phone → Linked Devices → Link a device → Scan this QR code.',
        };
        pushLog(ctx, 'sys', ctx.automationConfig.businessName, 'Live QR ready — scan once and session stays logged in forever.');
      } catch (err) {
        ctx.sessionState = {
          status: 'disconnected',
          note: `QR render error: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
      resolveWait?.();
    }

    if (connection === 'open') {
      ctx.reconnectAttempt = 0;
      ctx.loggedOutFromPhone = false;
      ctx.lastDisconnectCode = undefined;
      const userId = sock.user?.id || '';
      const phone = jidToPhone(userId);
      const name = sock.user?.name || ctx.automationConfig.businessName || 'WhatsApp Business';
      backupValidCreds(ctx.authDir);
      ctx.sessionState = {
        status: 'connected',
        qrDataUrl: undefined,
        pairingCode: undefined,
        connectedPhone: phone,
        connectedName: name,
        note: `Connected as ${name} (${phone}). Persistent anti-logout & Inbox Watcher are ACTIVE!`,
      };
      pushLog(ctx, 'sys', phone, `Connected live as ${name} (session auto-backed up).`);
      resolveWait?.();
    }

    if (connection === 'close') {
      if (ctx.activeSocket === sock) ctx.activeSocket = null;
      if (ctx.manualDisconnect) {
        resolveWait?.();
        return;
      }
      const statusCode = (
        lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
      )?.output?.statusCode;
      ctx.lastDisconnectCode = statusCode;

      if (statusCode === DisconnectReason.loggedOut) {
        backupValidCreds(ctx.authDir);
        ctx.loggedOutFromPhone = true;
        ctx.sessionState = {
          status: 'disconnected',
          qrDataUrl: undefined,
          note: 'Device was unlinked from your phone (WhatsApp → Linked Devices). Click "Generate Live QR Code" to link again. Your AI Brain & chats are safe.',
        };
        pushLog(ctx, 'sys', 'WhatsApp', 'Unlinked from phone (code 401) — AI Brain & chats preserved.');
      } else if (statusCode === DisconnectReason.restartRequired) {
        ctx.reconnectAttempt = 0;
        scheduleReconnect(ctx, 'WhatsApp restart requested (515)', 1000);
      } else if (statusCode === DisconnectReason.connectionReplaced) {
        scheduleReconnect(ctx, 'connection replaced (440) — reclaiming safely', 5000);
      } else {
        scheduleReconnect(ctx, `network/code ${statusCode ?? 'drop'}`);
      }
      resolveWait?.();
    }
  });

  sock.ev.on('messages.upsert', async (event) => {
    if (myGen !== ctx.socketGeneration || event.type !== 'notify') return;
    for (const m of event.messages) {
      const jid = m.key?.remoteJid || '';
      if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) continue;
      const isGroup = jid.endsWith('@g.us');
      const msgId = m.key?.id || '';
      if (msgId && ctx.lastRepliedIds.has(msgId)) continue;
      const content = m.message ? extractTextMessage(m.message) : '';
      if (!content) continue;
      const phone = jidToPhone(jid);
      const fromMe = Boolean(m.key?.fromMe);
      const name = m.pushName || phone;

      recordMessageInThread(ctx, { jid, phone, name, text: content, fromMe, isGroup, msgId });

      if (fromMe || isGroup) continue;
      pushLog(ctx, 'in', name, content);

      if (!ctx.autoReplyEnabled) continue;
      if (msgId) {
        ctx.lastRepliedIds.add(msgId);
        if (ctx.lastRepliedIds.size > 400) {
          const first = ctx.lastRepliedIds.values().next().value;
          if (first) ctx.lastRepliedIds.delete(first);
        }
      }

      const lower = content.toLowerCase();
      const matchedRule = ctx.automationConfig.rules.find((r) => {
        if (!r.enabled || !r.keyword.trim()) return false;
        const kw = r.keyword.trim().toLowerCase();
        return r.matchType === 'exact' ? lower === kw : lower.includes(kw);
      });

      let replyText: string | null = null;
      let replySource = '';

      if (matchedRule) {
        replyText = matchedRule.reply;
        replySource = `Rule: "${matchedRule.keyword}"`;
      } else if (ctx.aiAutoReplyEnabled && aiReplyHandler) {
        try {
          replyText = await aiReplyHandler(content, ctx.automationConfig);
          replySource = `${ctx.automationConfig.businessName} AI Brain`;
        } catch {
          replyText = null;
        }
      }

      if (!replyText) continue;

      if (ctx.replyMode === 'draft') {
        const draft: WaPendingDraft = {
          id: `dr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          jid,
          phone,
          name,
          customerMessage: content,
          draftReply: replyText,
          source: replySource,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        ctx.pendingDrafts.unshift(draft);
        if (ctx.pendingDrafts.length > 50) ctx.pendingDrafts.length = 50;
        pushLog(ctx, 'sys', name, `AI Draft ready for approval (${replySource})`, 'Draft Mode');
        scheduleSaveChats(ctx);
      } else if (ctx.activeSocket && ctx.sessionState.status === 'connected') {
        try {
          const sent = await ctx.activeSocket.sendMessage(jid, { text: replyText });
          ctx.autoRepliedCount += 1;
          saveConfigToDisk(ctx);
          recordMessageInThread(ctx, {
            jid,
            phone,
            name,
            text: replyText,
            fromMe: true,
            isGroup: false,
            source: replySource,
            msgId: sent?.key?.id || undefined,
          });
          pushLog(ctx, 'out', name, replyText, replySource);
        } catch (sendErr) {
          pushLog(ctx, 'sys', name, `Auto-reply send failed: ${sendErr instanceof Error ? sendErr.message : String(sendErr)}`);
        }
      }
    }
  });

    await initialWait;
    return toStatus(ctx);
  };

  const promise = run().finally(() => {
    if (ctx.inFlightConnect === promise) ctx.inFlightConnect = null;
  });
  ctx.inFlightConnect = promise;
  return promise;
}

export async function approveWaDraft(
  accountId: string | undefined,
  draftId: string,
  overrideText?: string
): Promise<WaSessionStatus> {
  const ctx = getOrCreateContext(accountId);
  const idx = ctx.pendingDrafts.findIndex((d) => d.id === draftId);
  if (idx === -1) throw new Error('Draft not found.');
  const draft = ctx.pendingDrafts[idx];
  const textToSend = String(overrideText || draft.draftReply || '').trim();
  if (!textToSend) throw new Error('Reply text cannot be empty.');
  if (!ctx.activeSocket || ctx.sessionState.status !== 'connected') {
    throw new Error(`${ctx.automationConfig.businessName} WhatsApp is not connected yet.`);
  }
  const sent = await ctx.activeSocket.sendMessage(draft.jid, { text: textToSend });
  ctx.pendingDrafts.splice(idx, 1);
  ctx.autoRepliedCount += 1;
  saveConfigToDisk(ctx);
  recordMessageInThread(ctx, {
    jid: draft.jid,
    phone: draft.phone,
    name: draft.name,
    text: textToSend,
    fromMe: true,
    isGroup: false,
    source: draft.source,
    msgId: sent?.key?.id || undefined,
  });
  pushLog(ctx, 'out', draft.name, textToSend, `Approved · ${draft.source}`);
  scheduleSaveChats(ctx);
  return toStatus(ctx);
}

export function dismissWaDraft(accountId: string | undefined, draftId: string): WaSessionStatus {
  const ctx = getOrCreateContext(accountId);
  ctx.pendingDrafts = ctx.pendingDrafts.filter((d) => d.id !== draftId);
  scheduleSaveChats(ctx);
  return toStatus(ctx);
}

export async function requestWhatsAppPairingCode(
  rawPhone: string,
  accountId?: string
): Promise<{ pairingCode: string; status: WaSessionStatus }> {
  const ctx = getOrCreateContext(accountId);
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new Error('Enter your full WhatsApp number with country code (e.g. 919876543210).');
  }
  await connectWhatsAppQr({ accountId: ctx.accountId, forceReset: false });
  if (!ctx.activeSocket) throw new Error('WhatsApp socket failed to initialize. Please try again.');
  if (ctx.sessionState.status === 'connected') {
    throw new Error('This company WhatsApp is already connected!');
  }
  const code = await ctx.activeSocket.requestPairingCode(digits);
  const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
  ctx.sessionState = {
    ...ctx.sessionState,
    status: 'qr_pending',
    pairingCode: formatted,
    note: `On your phone open WhatsApp → Linked Devices → Link with phone number instead → Enter code: ${formatted}`,
  };
  pushLog(ctx, 'sys', `+${digits}`, `Pairing code ready: ${formatted}`);
  return { pairingCode: formatted, status: toStatus(ctx) };
}

export async function sendViaConnectedWhatsApp(
  rawPhone: string,
  text: string,
  accountId?: string
): Promise<{ messageId?: string; status: WaSessionStatus }> {
  const ctx = getOrCreateContext(accountId);
  if (!ctx.activeSocket || ctx.sessionState.status !== 'connected') {
    throw new Error(`${ctx.automationConfig.businessName} WhatsApp is not connected yet. Scan its QR code first!`);
  }
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length === 10) digits = `91${digits}`;
  if (digits.length < 10) throw new Error('Invalid recipient phone number.');
  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('Message text is empty.');

  const jid = `${digits}@s.whatsapp.net`;
  const sent = await ctx.activeSocket.sendMessage(jid, { text: cleanText });
  recordMessageInThread(ctx, {
    jid,
    phone: `+${digits}`,
    name: ctx.recentChatsMap.get(jid)?.name || `+${digits}`,
    text: cleanText,
    fromMe: true,
    isGroup: false,
    source: 'Live Send',
    msgId: sent?.key?.id || undefined,
  });
  pushLog(ctx, 'out', `+${digits}`, cleanText, 'Live Send');
  return { messageId: sent?.key?.id || undefined, status: toStatus(ctx) };
}

export async function disconnectWhatsAppSession(options?: {
  accountId?: string;
  wipeAuth?: boolean;
}): Promise<WaSessionStatus> {
  const ctx = getOrCreateContext(options?.accountId);
  ctx.manualDisconnect = true;
  ctx.loggedOutFromPhone = Boolean(options?.wipeAuth);
  ctx.inFlightConnect = null;
  if (ctx.reconnectTimer) {
    clearTimeout(ctx.reconnectTimer);
    ctx.reconnectTimer = null;
  }
  ctx.socketGeneration += 1;
  const sock = ctx.activeSocket;
  ctx.activeSocket = null;
  if (sock) {
    try {
      if (options?.wipeAuth) await sock.logout().catch(() => undefined);
      sock.end(undefined);
    } catch {
      // ignore
    }
  }
  if (options?.wipeAuth) {
    try {
      fs.rmSync(ctx.authDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
  ctx.sessionState = {
    status: 'disconnected',
    qrDataUrl: undefined,
    pairingCode: undefined,
    connectedPhone: undefined,
    connectedName: undefined,
    note: options?.wipeAuth
      ? 'Logged out manually. Scan a new QR code whenever you want to reconnect.'
      : 'Paused (session credentials safely preserved!). Click Reconnect to resume without scanning QR.',
  };
  return toStatus(ctx);
}
