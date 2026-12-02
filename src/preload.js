// Prolog Studio — safe bridge between the window and the main process
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('studio', {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (patch) => ipcRenderer.invoke('settings:set', patch),
  },
  dialog: {
    openFile: (p) => ipcRenderer.invoke('dialog:openFile', p),
    openFolder: () => ipcRenderer.invoke('dialog:openFolder'),
    save: (p) => ipcRenderer.invoke('dialog:save', p),
    confirm: (opts) => ipcRenderer.invoke('dialog:confirm', opts),
  },
  fs: {
    read: (p) => ipcRenderer.invoke('fs:read', p),
    write: (p, text) => ipcRenderer.invoke('fs:write', p, text),
    list: (dir) => ipcRenderer.invoke('fs:list', dir),
    create: (p, isDir) => ipcRenderer.invoke('fs:create', p, isDir),
    reveal: (p) => ipcRenderer.invoke('fs:reveal', p),
  },
  prolog: {
    start: () => ipcRenderer.invoke('prolog:start'),
    request: (cmd, args) => ipcRenderer.invoke('prolog:request', cmd, args),
    busy: () => ipcRenderer.invoke('prolog:busy'),
    input: (text) => ipcRenderer.send('prolog:input', text),
    kill: () => ipcRenderer.invoke('prolog:kill'),
    choose: () => ipcRenderer.invoke('prolog:choose'),
    onOutput: (fn) => ipcRenderer.on('prolog:output', (_e, m) => fn(m)),
    onStatus: (fn) => ipcRenderer.on('prolog:status', (_e, m) => fn(m)),
    onBusy: (fn) => ipcRenderer.on('prolog:busy', (_e, b) => fn(b)),
  },
  onMenu: (fn) => ipcRenderer.on('menu', (_e, action, arg) => fn(action, arg)),
  onRequestClose: (fn) => ipcRenderer.on('app:request-close', () => fn()),
  confirmClose: () => ipcRenderer.send('app:close-confirmed'),
  ready: () => ipcRenderer.send('app:ready'),
  openExternal: (url) => ipcRenderer.invoke('shell:open', url),
  copy: (text) => ipcRenderer.invoke('clipboard:write', text),
  pathUtil: {
    basename: (p) => p.split('/').pop(),
    dirname: (p) => p.split('/').slice(0, -1).join('/') || '/',
    join: (...parts) => parts.join('/').replace(/\/+/g, '/'),
  },
});
