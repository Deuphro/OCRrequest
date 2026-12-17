'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Réglages
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (payload) => ipcRenderer.invoke('settings:save', payload),
  browseResultsDir: () => ipcRenderer.invoke('settings:browse'),

  // Fichiers
  selectFiles: () => ipcRenderer.invoke('dialog:selectFiles'),
  scan: (paths) => ipcRenderer.invoke('scan:files', paths),
  onScanProgress: (cb) => ipcRenderer.on('scan:progress', (_e, item) => cb(item)),

  // Résultats
  listResults: () => ipcRenderer.invoke('results:list'),
  getResult: (id) => ipcRenderer.invoke('result:get', id),
  downloadMd: (id) => ipcRenderer.invoke('result:download', id),
  deleteResult: (id) => ipcRenderer.invoke('result:delete', id),
  revealFile: (filePath) => ipcRenderer.invoke('shell:reveal', filePath),

  // Divers
  getPathForFile: (file) => webUtils.getPathForFile(file),
});
