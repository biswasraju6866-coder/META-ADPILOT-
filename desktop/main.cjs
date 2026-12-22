const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const { fork } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

let mainWindow = null;
let serverProcess = null;
let serverLogs = [];

function logLine(text) {
  const line = `[${new Date().toISOString()}] ${text}`;
  serverLogs.push(line);
  if (serverLogs.length > 120) serverLogs.shift();
  console.log(line);
}

function getResourcePath(...parts) {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, ...parts);
  }
  return path.join(__dirname, ...parts);
}

function findEnvFilePath() {
  const candidates = [];
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    candidates.push(path.join(process.env.PORTABLE_EXECUTABLE_DIR, '.env'));
  }
  if (app.isPackaged) {
    candidates.push(path.join(path.dirname(app.getPath('exe')), '.env'));
  }
  candidates.push(path.join(app.getPath('userData'), '.env'));
  candidates.push(path.join(__dirname, '..', '.env'));
  candidates.push(path.join(__dirname, '.env'));

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore unreadable path
    }
  }
  return '';
}

function ensureUserEnvTemplate() {
  try {
    const userEnv = path.join(app.getPath('userData'), '.env');
    if (!fs.existsSync(userEnv)) {
      const examplePath = getResourcePath('.env.example');
      if (fs.existsSync(examplePath)) {
        fs.mkdirSync(app.getPath('userData'), { recursive: true });
        fs.copyFileSync(examplePath, userEnv);
      }
    }
  } catch {
    // Non-fatal
  }
}

function findFreePort(preferredPort = 3000) {
  return new Promise((resolve, reject) => {
    const tester = net.createServer();
    tester.once('error', () => {
      const fallback = net.createServer();
      fallback.once('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const addr = fallback.address();
        const port = addr && typeof addr === 'object' ? addr.port : 3000;
        fallback.close(() => resolve(port));
      });
    });
    tester.listen(preferredPort, '127.0.0.1', () => {
      tester.close(() => resolve(preferredPort));
    });
  });
}

function waitForServer(url, timeoutMs = 20000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - started >= timeoutMs) {
          reject(new Error(`Embedded server did not respond within ${timeoutMs}ms`));
          return;
        }
        setTimeout(check, 250);
      });
      req.setTimeout(1500, () => {
        req.destroy();
      });
    };
    check();
  });
}

function startEmbeddedBackend(port) {
  const serverEntry = getResourcePath('dist-server', 'server.cjs');
  const distDir = getResourcePath('app-dist');
  const envFilePath = findEnvFilePath();

  if (!fs.existsSync(serverEntry)) {
    throw new Error(`Missing bundled server file: ${serverEntry}`);
  }
  if (!fs.existsSync(distDir)) {
    throw new Error(`Missing bundled frontend files: ${distDir}`);
  }

  logLine(`Starting backend: ${serverEntry}`);
  logLine(`Frontend dist: ${distDir}`);
  logLine(`Env file: ${envFilePath || '(none found — place .env beside exe or in %APPDATA%\\AdPilot)'}`);

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: String(port),
    ADP_DIST_PATH: distDir,
    ADP_ENV_PATH: envFilePath,
    ELECTRON_RUN_AS_NODE: '1',
  };

  serverProcess = fork(serverEntry, [], {
    env,
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });

  if (serverProcess.stdout) {
    serverProcess.stdout.on('data', (chunk) => logLine(`[server] ${String(chunk).trim()}`));
  }
  if (serverProcess.stderr) {
    serverProcess.stderr.on('data', (chunk) => logLine(`[server:err] ${String(chunk).trim()}`));
  }
  serverProcess.on('exit', (code, signal) => {
    logLine(`Backend exited (code=${code}, signal=${signal})`);
    serverProcess = null;
  });
}

function stopEmbeddedBackend() {
  if (!serverProcess) return;
  try {
    serverProcess.kill('SIGTERM');
  } catch {
    // ignore
  }
  serverProcess = null;
}

function buildErrorHtml(title, details) {
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>AdPilot Startup Error</title>
  <style>
    body { margin: 0; font-family: Segoe UI, sans-serif; background: #070520; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 24px; box-sizing: border-box; }
    .card { max-width: 680px; width: 100%; background: #120f3a; border: 1px solid #f87171; border-radius: 16px; padding: 24px; }
    h1 { margin: 0 0 8px; font-size: 18px; color: #fca5a5; }
    p { margin: 0 0 12px; font-size: 13px; line-height: 1.5; color: #cbd5e1; }
    pre { background: #090722; border: 1px solid rgba(129,140,248,.3); border-radius: 10px; padding: 12px; font-size: 11px; overflow: auto; max-height: 280px; white-space: pre-wrap; color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${esc(title)}</h1>
    <p>AdPilot could not finish starting its embedded server. Verify that your .env file (with GEMINI_API_KEY) is placed next to the .exe or inside %APPDATA%\\AdPilot\\.env, then restart the app.</p>
    <pre>${esc(details)}</pre>
  </div>
</body>
</html>`)}`;
}

function buildAppMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open API Key (.env) Folder',
          click: () => {
            const targetDir = process.env.PORTABLE_EXECUTABLE_DIR || app.getPath('userData');
            void shell.openPath(targetDir);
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
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  ensureUserEnvTemplate();
  buildAppMenu();

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1024,
    minHeight: 680,
    title: 'AdPilot — Meta Ads Guided Agent',
    backgroundColor: '#070520',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith('http://127.0.0.1')) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  try {
    const port = await findFreePort(3000);
    const appUrl = `http://127.0.0.1:${port}`;
    startEmbeddedBackend(port);
    await waitForServer(appUrl, 25000);
    await mainWindow.loadURL(appUrl);
  } catch (err) {
    const message = `${err instanceof Error ? err.message : String(err)}\n\n${serverLogs.slice(-25).join('\n')}`;
    logLine(`Startup failed: ${message}`);
    await mainWindow.loadURL(buildErrorHtml('AdPilot Desktop Failed to Start', message));
    mainWindow.show();
  }
}

app.whenReady().then(() => {
  void createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on('before-quit', () => {
  stopEmbeddedBackend();
});

app.on('window-all-closed', () => {
  stopEmbeddedBackend();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

process.on('uncaughtException', (err) => {
  logLine(`Uncaught exception: ${err.message}`);
  dialog.showErrorBox('AdPilot Error', err.message);
});
