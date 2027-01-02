const { contextBridge, ipcRenderer } = require('electron');

// Hydrate & continuously mirror localStorage to %APPDATA%/AdPilotProStudio/adpilot-memory.json
// so saved campaigns, brand profiles, strategies, Creative AI packs, and history NEVER wipe on updates.
try {
  if (window.location.protocol === 'http:' && window.location.hostname === '127.0.0.1') {
    const diskData = ipcRenderer.sendSync('memory:load-sync');
    if (diskData && typeof diskData === 'object') {
      for (const [key, value] of Object.entries(diskData)) {
        if (typeof key === 'string' && typeof value === 'string') {
          if (window.localStorage.getItem(key) === null) {
            window.localStorage.setItem(key, value);
          }
        }
      }
    }

    let lastHash = '';
    const captureSnapshot = () => {
      const snapshot = {};
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k !== null) {
          const v = window.localStorage.getItem(k);
          if (v !== null) snapshot[k] = v;
        }
      }
      return snapshot;
    };

    const flushSnapshot = (force = false) => {
      try {
        const snapshot = captureSnapshot();
        const serialized = JSON.stringify(snapshot);
        if (force || (serialized !== lastHash && Object.keys(snapshot).length > 0)) {
          lastHash = serialized;
          void ipcRenderer.invoke('memory:save', snapshot);
        }
      } catch {
        // Ignore transient storage errors during unload
      }
    };

    // Prime initial hash after hydration
    lastHash = JSON.stringify(captureSnapshot());
    if (Object.keys(captureSnapshot()).length > 0 && (!diskData || Object.keys(diskData).length === 0)) {
      flushSnapshot(true);
    }

    window.setInterval(() => flushSnapshot(false), 1500);
    window.addEventListener('beforeunload', () => flushSnapshot(true));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushSnapshot(false);
    });
  }
} catch {
  // Never block app boot if memory bridge encounters an unexpected error
}

contextBridge.exposeInMainWorld('adpilot', {
  saveSecrets: (values) => ipcRenderer.invoke('save-key', values),
  saveMemory: (snapshot) => ipcRenderer.invoke('memory:save', snapshot),
});

