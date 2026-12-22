const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('adpilot', {
  saveSecrets: (values) => ipcRenderer.invoke('save-key', values),
});
