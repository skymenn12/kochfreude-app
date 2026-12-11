const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kochfreude', {
  getVersion: () => ipcRenderer.invoke('app-version'),
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (data) => ipcRenderer.invoke('save-data', data),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  onUpdateStatus: (callback) => ipcRenderer.on('update-status', (_event, data) => callback(data))
});
