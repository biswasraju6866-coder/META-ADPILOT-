const { app, BrowserWindow, Menu, dialog, ipcMain, safeStorage, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { pathToFileURL } = require('node:url');

let mainWindow;
let apiKey = '';
let apiKeys = [];
let metaPageToken = '';
let port;
let serverModule;
let isQuitting = false;

// Give this build its own isolated Windows userData folder so its encrypted
// API keys, drafts, and local cache NEVER collide with any other AdPilot app.
app.setName('AdPilot Pro Studio');
app.setPath('userData', path.join(app.getPath('appData'), 'AdPilotProStudio'));

// Force Chromium's software compositor on machines where the GPU utility process
// cannot load its driver/runtime. The UI itself is still rendered normally.
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('disable-gpu-cache');

const secretFile = (name) => path.join(app.getPath('userData'), name);
const memoryFile = () => path.join(app.getPath('userData'), 'adpilot-memory.json');
const memoryBackupFile = () => path.join(app.getPath('userData'), 'adpilot-memory.bak.json');
const PREFERRED_PORT = 41729;

function readPersistentMemory() {
  for (const file of [memoryFile(), memoryBackupFile()]) {
    try {
      if (!fs.existsSync(file)) continue;
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch (error) {
      console.error(`Could not read persistent memory file ${file}:`, error);
    }
  }
  return {};
}

function writePersistentMemory(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    const target = memoryFile();
    const tmp = `${target}.tmp`;
    const serialized = JSON.stringify(data);
    fs.writeFileSync(tmp, serialized, 'utf8');
    if (fs.existsSync(target)) {
      try {
        fs.copyFileSync(target, memoryBackupFile());
      } catch {
        // Ignore backup copy failure
      }
    }
    fs.renameSync(tmp, target);
    return true;
  } catch (error) {
    console.error('Could not write persistent memory file:', error);
    return false;
  }
}

function registerMemoryIpc() {
  ipcMain.removeHandler('memory:save');
  ipcMain.removeAllListeners('memory:load-sync');
  ipcMain.on('memory:load-sync', (event) => {
    event.returnValue = readPersistentMemory();
  });
  ipcMain.handle('memory:save', (_event, snapshot) => {
    return writePersistentMemory(snapshot);
  });
}

function readSecret(name) {
  try {
    const file = secretFile(name);
    if (!fs.existsSync(file)) return '';
    if (!safeStorage.isEncryptionAvailable()) {
      console.error(`Windows secure storage is not available while reading ${name}.`);
      return '';
    }
    const value = safeStorage.decryptString(fs.readFileSync(file));
    console.info(`Loaded encrypted ${name} from the Windows user profile.`);
    return value;
  } catch (error) {
    console.error(`Could not read encrypted ${name}:`, error);
    return '';
  }
}

function saveSecrets({ geminiKeys, geminiKey, pageToken }) {
  const candidates = Array.isArray(geminiKeys)
    ? geminiKeys
    : String(geminiKeys || geminiKey || '').split(/[\n,;]+/);
  const keys = [...new Set(candidates.map((key) => String(key).trim()).filter(Boolean))].slice(0, 20);
  if (keys.length === 0) throw new Error('Enter at least one Gemini API key to continue.');
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows secure storage is unavailable.');
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(secretFile('gemini-key.enc'), safeStorage.encryptString(keys[0]));
  for (let i = 1; i < 20; i += 1) {
    const backupFile = secretFile(`gemini-key-${i}.enc`);
    if (keys[i]) fs.writeFileSync(backupFile, safeStorage.encryptString(keys[i]));
    else fs.rmSync(backupFile, { force: true });
  }
  fs.writeFileSync(secretFile('gemini-key-pool-v1.enc'), safeStorage.encryptString('configured'));
  if (String(pageToken || '').trim()) {
    fs.writeFileSync(secretFile('meta-page-token.enc'), safeStorage.encryptString(String(pageToken).trim()));
  }
  apiKeys = keys;
  apiKey = keys[0];
  metaPageToken = String(pageToken || '').trim();
}

function tryBindPort(candidate) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(null));
    probe.listen(candidate, '127.0.0.1', () => {
      const selected = probe.address().port;
      probe.close(() => resolve(selected));
    });
  });
}

async function choosePort() {
  // Always prefer a deterministic localhost port so Chromium localStorage origin stays
  // identical across restarts & updates (in addition to disk-backed adpilot-memory.json).
  for (let p = PREFERRED_PORT; p < PREFERRED_PORT + 16; p += 1) {
    const bound = await tryBindPort(p);
    if (bound !== null) return bound;
  }
  const fallback = await tryBindPort(0);
  if (fallback === null) throw new Error('Could not bind a local port for AdPilot Pro Studio.');
  return fallback;
}

function startBackend() {
  const appRoot = app.getAppPath();
  const entry = path.join(appRoot, 'server.bundle.mjs');
  process.env.NODE_ENV = 'production';
  process.env.HOST = '127.0.0.1';
  process.env.PORT = String(port);
  process.env.GEMINI_API_KEY = apiKey;
  for (let i = 1; i <= 20; i += 1) {
    process.env[`GEMINI_API_KEY_${i}`] = apiKeys[i] || '';
  }
  process.env.META_PAGE_ACCESS_TOKEN = metaPageToken;
  process.env.APP_URL = `http://127.0.0.1:${port}`;
  process.env.WA_AUTH_DIR = path.join(app.getPath('userData'), 'wa_sessions');
  serverModule = import(pathToFileURL(entry).href);
  return serverModule.then(waitForBackend);
}

async function waitForBackend() {
  const healthUrl = `http://127.0.0.1:${port}/api/health`;
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    if (isQuitting) throw new Error('The app is closing.');
    try {
      const response = await fetch(healthUrl);
      if (response.ok) return;
    } catch {
      // The local service is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('The local API service did not start in time.');
}

function buildAppMenu() {
  const menu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        {
          label: 'Update API Keys (Reset & Restart)',
          click: () => {
            try {
              fs.rmSync(secretFile('gemini-key-pool-v1.enc'), { force: true });
            } catch {
              // ignore
            }
            app.relaunch();
            app.exit(0);
          },
        },
        {
          label: 'Open App Data Folder',
          click: () => {
            void shell.openPath(app.getPath('userData'));
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ]);
  Menu.setApplicationMenu(menu);
}

function buildFallbackErrorPage(title, message) {
  const esc = (v) =>
    String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html><meta charset="utf-8"><title>${esc(title)}</title>
  <body style="margin:0;background:#070520;color:#f8fafc;font:14px 'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;box-sizing:border-box;">
    <div style="max-width:600px;width:100%;background:#120f3a;border:1px solid #f87171;border-radius:14px;padding:24px;">
      <h1 style="margin:0 0 8px;font-size:18px;color:#fca5a5;">${esc(title)}</h1>
      <p style="margin:0 0 12px;color:#cbd5e1;line-height:1.6;">${esc(message)}</p>
      <p style="margin:0;color:#94a3b8;font-size:12px;">Use View → Reload to retry, or press Ctrl+Shift+I to inspect details.</p>
    </div>
  </body></html>`)}`;
}

function createSetupWindow() {
  const win = new BrowserWindow({
    width: 560,
    height: 510,
    resizable: false,
    title: 'Set up AdPilot Pro Studio',
    backgroundColor: '#070520',
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  const html = `<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Set up AdPilot Pro Studio</title>
  <style>*{box-sizing:border-box}body{margin:0;background:#070520;color:#f1f5f9;font:15px 'Segoe UI',sans-serif;padding:40px}h1{font-size:27px;margin:0 0 12px}p{color:#b8bfd2;line-height:1.65}label{display:block;margin:25px 0 8px;font-weight:600}input{width:100%;padding:14px;border:1px solid #403d67;border-radius:10px;background:#12102f;color:white;font:inherit;outline:none}input:focus{border-color:#818cf8}button{margin-top:18px;width:100%;padding:14px;border:0;border-radius:10px;background:#6366f1;color:white;font:600 15px 'Segoe UI';cursor:pointer}small{display:block;color:#919ab2;line-height:1.6;margin-top:16px}#error{color:#fca5a5;min-height:20px}</style>
  <style>textarea{width:100%;min-height:92px;padding:14px;border:1px solid #403d67;border-radius:10px;background:#12102f;color:white;font:inherit;outline:none;resize:vertical;-webkit-text-security:disc}textarea:focus{border-color:#818cf8}</style>
  <h1>Welcome to AdPilot Pro Studio</h1><p>Your isolated campaign workspace is ready. Add one or more Gemini API keys to enable AI campaign planning, copy suggestions, and voice features. Keys are stored encrypted in your Windows user profile (AdPilotProStudio).</p>
  <form id="form"><label for="keys">Gemini API keys (one per line)</label><textarea id="keys" required autocomplete="off" placeholder="Paste one or more API keys" autofocus></textarea><label for="meta">Meta Page access token (optional)</label><input id="meta" type="password" autocomplete="off" placeholder="For Meta Page conversation audit"><div id="error"></div><button>Save and open AdPilot Pro Studio</button></form>
  <small>Create Gemini keys in Google AI Studio. AI requests go to Google Gemini. The optional Meta token enables connected Page conversation features. Values are encrypted with Windows secure storage.</small>
  <script>document.querySelector('#form').addEventListener('submit',async e=>{e.preventDefault();const b=document.querySelector('button'),err=document.querySelector('#error');b.disabled=true;b.textContent='Starting…';try{await window.adpilot.saveSecrets({geminiKeys:document.querySelector('#keys').value,pageToken:document.querySelector('#meta').value})}catch(x){err.textContent=x.message;b.disabled=false;b.textContent='Save and open AdPilot Pro Studio'}})</script></html>`;
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return win;
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 1100,
    minHeight: 720,
    title: 'AdPilot Pro Studio',
    backgroundColor: '#070520',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      partition: 'persist:adpilot-studio',
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    if (errorCode === -3) return; // Aborted navigation
    console.error('AdPilot Pro Studio page failed to load:', errorCode, errorDescription);
    mainWindow?.loadURL(
      buildFallbackErrorPage(
        'AdPilot Pro Studio failed to load',
        `Error ${errorCode}: ${errorDescription}`
      )
    );
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('AdPilot Pro Studio renderer exited:', details);
    mainWindow?.loadURL(
      buildFallbackErrorPage(
        'AdPilot Pro Studio encountered a display crash',
        `Reason: ${details?.reason || 'unknown'}`
      )
    );
  });
  mainWindow.loadURL(`http://127.0.0.1:${port}`).catch((error) => {
    console.error('AdPilot Pro Studio window failed to load:', error);
    dialog.showErrorBox('AdPilot Pro Studio could not open the workspace', error.message);
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

async function launch() {
  buildAppMenu();
  registerMemoryIpc();
  apiKey = readSecret('gemini-key.enc');
  apiKeys = apiKey ? [apiKey] : [];
  if (apiKey) {
    for (let i = 1; i < 20; i += 1) {
      const backup = readSecret(`gemini-key-${i}.enc`);
      if (backup) apiKeys.push(backup);
    }
  }
  metaPageToken = readSecret('meta-page-token.enc');
  const keyPoolConfigured = readSecret('gemini-key-pool-v1.enc') === 'configured';
  console.info('AdPilot Pro Studio saved AI key available:', Boolean(apiKey));
  if (!apiKey || !keyPoolConfigured) {
    const setup = createSetupWindow();
    ipcMain.handle('save-key', async (_event, value) => {
      saveSecrets(value);
      ipcMain.removeHandler('save-key');
      port = await choosePort();
      await startBackend();
      setup.close();
      createMainWindow();
    });
    return;
  }
  port = await choosePort();
  console.info('Starting the local AdPilot Pro Studio service on port', port);
  await startBackend();
  console.info('Local AdPilot Pro Studio service is ready. Opening the workspace.');
  createMainWindow();
}

app.whenReady().then(launch).catch((error) => {
  console.error('Meta AdPilot startup failed:', error);
  dialog.showErrorBox('Meta AdPilot could not start', error.message);
  app.quit();
});

app.on('before-quit', (event) => {
  if (serverModule && !isQuitting) {
    event.preventDefault();
    isQuitting = true;
    const flushMemory =
      mainWindow && !mainWindow.isDestroyed()
        ? mainWindow.webContents
            .executeJavaScript(
              `(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== null) o[k] = localStorage.getItem(k); } return o; })()`,
              true
            )
            .then((snap) => {
              if (snap && typeof snap === 'object' && Object.keys(snap).length > 0) {
                writePersistentMemory(snap);
              }
            })
            .catch(() => undefined)
        : Promise.resolve();
    flushMemory
      .then(() => serverModule)
      .then((server) => server.stopServer())
      .catch(() => undefined)
      .finally(() => app.exit(0));
  }
});
app.on('window-all-closed', () => app.quit());
