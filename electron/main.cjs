const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron');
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

// Force Chromium's software compositor on machines where the GPU utility process
// cannot load its driver/runtime. The UI itself is still rendered normally.
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('disable-gpu-cache');

const secretFile = (name) => path.join(app.getPath('userData'), name);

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

function choosePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const selected = probe.address().port;
      probe.close((err) => (err ? reject(err) : resolve(selected)));
    });
  });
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

function createSetupWindow() {
  const win = new BrowserWindow({
    width: 560,
    height: 510,
    resizable: false,
    title: 'Set up Meta AdPilot',
    backgroundColor: '#070520',
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  const html = `<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Set up Meta AdPilot</title>
  <style>*{box-sizing:border-box}body{margin:0;background:#070520;color:#f1f5f9;font:15px 'Segoe UI',sans-serif;padding:40px}h1{font-size:27px;margin:0 0 12px}p{color:#b8bfd2;line-height:1.65}label{display:block;margin:25px 0 8px;font-weight:600}input{width:100%;padding:14px;border:1px solid #403d67;border-radius:10px;background:#12102f;color:white;font:inherit;outline:none}input:focus{border-color:#818cf8}button{margin-top:18px;width:100%;padding:14px;border:0;border-radius:10px;background:#6366f1;color:white;font:600 15px 'Segoe UI';cursor:pointer}small{display:block;color:#919ab2;line-height:1.6;margin-top:16px}#error{color:#fca5a5;min-height:20px}</style>
  <style>textarea{width:100%;min-height:92px;padding:14px;border:1px solid #403d67;border-radius:10px;background:#12102f;color:white;font:inherit;outline:none;resize:vertical;-webkit-text-security:disc}textarea:focus{border-color:#818cf8}</style>
  <h1>Welcome to Meta AdPilot</h1><p>Your campaign workspace is ready. Add one or more Gemini API keys to enable AI campaign planning, copy suggestions, and voice features. Keys are stored encrypted in your Windows user profile.</p>
  <form id="form"><label for="keys">Gemini API keys (one per line)</label><textarea id="keys" required autocomplete="off" placeholder="Paste one or more API keys" autofocus></textarea><label for="meta">Meta Page access token (optional)</label><input id="meta" type="password" autocomplete="off" placeholder="For Meta Page conversation audit"><div id="error"></div><button>Save and open AdPilot</button></form>
  <small>Create Gemini keys in Google AI Studio. AI requests go to Google Gemini. The optional Meta token enables connected Page conversation features. Values are encrypted with Windows secure storage.</small>
  <script>document.querySelector('#form').addEventListener('submit',async e=>{e.preventDefault();const b=document.querySelector('button'),err=document.querySelector('#error');b.disabled=true;b.textContent='Starting…';try{await window.adpilot.saveSecrets({geminiKeys:document.querySelector('#keys').value,pageToken:document.querySelector('#meta').value})}catch(x){err.textContent=x.message;b.disabled=false;b.textContent='Save and open AdPilot'}})</script></html>`;
  win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  return win;
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 1100,
    minHeight: 720,
    title: 'Meta AdPilot',
    backgroundColor: '#070520',
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  mainWindow.loadURL(`http://127.0.0.1:${port}`).catch((error) => {
    console.error('Meta AdPilot window failed to load:', error);
    dialog.showErrorBox('Meta AdPilot could not open the workspace', error.message);
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

async function launch() {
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
  console.info('AdPilot saved AI key available:', Boolean(apiKey));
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
  console.info('Starting the local AdsPilot service on port', port);
  await startBackend();
  console.info('Local AdPilot service is ready. Opening the workspace.');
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
    serverModule.then((server) => server.stopServer()).catch(() => undefined).finally(() => app.exit(0));
  }
});
app.on('window-all-closed', () => app.quit());
