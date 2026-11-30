const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  search: (q) => ipcRenderer.invoke('search', q),
  suggest: (q) => ipcRenderer.invoke('suggest', q),
  prefetch: (id) => ipcRenderer.invoke('prefetch', id),
  storeGet: () => ipcRenderer.invoke('store:get'),
  storeSet: (d) => ipcRenderer.invoke('store:set', d),
  clearCache: () => ipcRenderer.invoke('clear-cache'),
  stream: (id) => ipcRenderer.invoke('stream', id),
  related: (id) => ipcRenderer.invoke('related', id),
  lyrics: (t, a) => ipcRenderer.invoke('lyrics', t, a),
  onMedia: (cb) => ipcRenderer.on('media', (_e, cmd) => cb(cmd)),
});
