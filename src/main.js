// Prolog Studio — Electron main process
const { app, BrowserWindow, ipcMain, dialog, Menu, nativeTheme, shell, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { spawn, execFileSync } = require('child_process');

let win = null;
let forceClose = false;
const pendingOpenFiles = [];   // files opened from Finder before the window is ready

// ---------------------------------------------------------------- settings
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { swiplPath: '', theme: 'system', fontSize: 14, lastFolder: '' };
function loadSettings() {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { /* first run */ }
}
function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) { console.error('settings', e); }
}

// ---------------------------------------------------------------- find swipl
// SWI-Prolog ships inside the app (vendor/swipl → Resources/swipl), laid out
// like the official installer: Applications/swipl-win.app + Library/Frameworks.
function bundledSwipl() {
  const root = app.isPackaged
    ? path.join(process.resourcesPath, 'swipl')
    : path.join(__dirname, '..', 'vendor', 'swipl');
  const exe = path.join(root, 'Applications', 'swipl-win.app', 'Contents', 'MacOS', 'swipl');
  const home = path.join(root, 'Library', 'Frameworks', 'swipl.framework', 'Versions', 'A', 'Resources', 'swipl');
  if (fs.existsSync(exe) && fs.existsSync(home)) return { exe, home, bundled: true };
  return null;
}

function systemSwipl() {
  const candidates = [
    '/opt/homebrew/bin/swipl',
    '/usr/local/bin/swipl',
    '/Applications/SWI-Prolog.app/Contents/MacOS/swipl',
    '/Applications/swipl-win.app/Contents/MacOS/swipl',
    path.join(os.homedir(), 'Applications/SWI-Prolog.app/Contents/MacOS/swipl'),
    '/opt/local/bin/swipl',
    '/usr/bin/swipl',
  ];
  for (const c of candidates) if (fs.existsSync(c)) return { exe: c };
  // Apps started from Finder don't get the shell PATH, so ask a login shell.
  for (const sh of [process.env.SHELL, '/bin/zsh', '/bin/bash']) {
    if (!sh || !fs.existsSync(sh)) continue;
    try {
      const out = execFileSync(sh, ['-lc', 'command -v swipl'], { encoding: 'utf8', timeout: 4000 }).trim();
      if (out && fs.existsSync(out)) return { exe: out };
    } catch { /* try next */ }
  }
  return null;
}

// Order: a swipl the user picked by hand, then the built-in one, then any
// SWI-Prolog installed on the Mac.
function findSwipl() {
  if (settings.swiplPath && fs.existsSync(settings.swiplPath)) return { exe: settings.swiplPath };
  return bundledSwipl() || systemSwipl();
}

const bridgePath = () => app.isPackaged
  ? path.join(process.resourcesPath, 'prolog', 'bridge.pl')
  : path.join(__dirname, '..', 'prolog', 'bridge.pl');

// ---------------------------------------------------------------- Prolog process
class PrologBridge {
  constructor() {
    this.proc = null;
    this.buf = '';
    this.nextId = 1;
    this.pending = new Map();
    this.version = null;
    this.swipl = null;
  }

  send(channel, payload) {
    if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  }

  get busy() { return this.pending.size > 0; }

  start() {
    this.stop();
    const found = findSwipl();
    if (!found) {
      this.swipl = null;
      this.send('prolog:status', { state: 'missing' });
      return false;
    }
    this.swipl = found.exe;
    this.bundled = !!found.bundled;
    const env = { ...process.env, LANG: process.env.LANG || 'en_US.UTF-8', LC_ALL: process.env.LC_ALL || 'en_US.UTF-8' };
    // Make sure a Homebrew swipl can find its own helpers.
    env.PATH = ['/opt/homebrew/bin', '/usr/local/bin', env.PATH || ''].join(':');
    if (found.home) env.SWI_HOME_DIR = found.home;
    else delete env.SWI_HOME_DIR;
    const cwd = settings.lastFolder && fs.existsSync(settings.lastFolder) ? settings.lastFolder : os.homedir();
    const proc = spawn(this.swipl, ['-q', bridgePath()], { env, cwd });
    this.proc = proc;
    this.buf = '';
    this.version = null;
    this.send('prolog:status', { state: 'starting', swipl: this.swipl });

    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');
    proc.stdout.on('data', (d) => this.onStdout(d));
    proc.stderr.on('data', (d) => this.send('prolog:output', { stream: 'stderr', text: d }));
    proc.on('error', (err) => {
      this.send('prolog:output', { stream: 'stderr', text: `Could not start swipl: ${err.message}\n` });
    });
    proc.on('exit', (code, signal) => {
      if (this.proc !== proc) return;       // an old process we replaced
      this.proc = null;
      for (const { reject } of this.pending.values()) reject(new Error('Prolog stopped'));
      this.pending.clear();
      this.send('prolog:status', { state: 'stopped', code, signal });
    });
    return true;
  }

  stop() {
    if (this.proc) {
      const p = this.proc;
      this.proc = null;
      try { p.kill('SIGKILL'); } catch { /* already gone */ }
    }
    for (const { reject } of this.pending.values()) reject(new Error('Prolog restarted'));
    this.pending.clear();
  }

  onStdout(chunk) {
    this.buf += chunk;
    for (;;) {
      const i = this.buf.indexOf('\x01');
      if (i < 0) {
        if (this.buf) this.send('prolog:output', { stream: 'stdout', text: this.buf });
        this.buf = '';
        return;
      }
      if (i > 0) this.send('prolog:output', { stream: 'stdout', text: this.buf.slice(0, i) });
      const nl = this.buf.indexOf('\n', i);
      if (nl < 0) { this.buf = this.buf.slice(i); return; }  // wait for the rest
      const line = this.buf.slice(i + 1, nl);
      this.buf = this.buf.slice(nl + 1);
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.event === 'ready') {
        this.version = msg.version;
        this.send('prolog:status', { state: 'ready', version: formatVersion(msg.version), swipl: this.bundled ? 'built-in' : this.swipl, bundled: this.bundled });
      } else if (msg.id && this.pending.has(msg.id)) {
        const { resolve } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        resolve(msg);
        if (!this.busy) this.send('prolog:busy', false);
      }
    }
  }

  request(cmd, args = {}) {
    if (!this.proc) return Promise.reject(new Error('Prolog is not running'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      if (cmd === 'query' || cmd === 'next' || cmd === 'consult') this.send('prolog:busy', true);
      this.proc.stdin.write(JSON.stringify({ id, cmd, ...args }) + '\n');
    });
  }

  input(text) {
    if (this.proc) this.proc.stdin.write(text.endsWith('\n') ? text : text + '\n');
  }
}

function formatVersion(v) {
  if (typeof v !== 'number') return String(v);
  return `${Math.floor(v / 10000)}.${Math.floor(v / 100) % 100}.${v % 100}`;
}

const prolog = new PrologBridge();

// ---------------------------------------------------------------- window
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 720,
    minHeight: 480,
    title: 'Prolog Studio',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 12 },
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1e1f22' : '#ffffff',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());

  win.on('close', (e) => {
    if (forceClose) return;
    e.preventDefault();
    win.webContents.send('app:request-close');
  });
  win.on('closed', () => { win = null; });

  // Links in docs open in the browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function menuSend(action, arg) {
  if (win) win.webContents.send('menu', action, arg);
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Settings…', accelerator: 'Cmd+,', click: () => menuSend('settings') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New File', accelerator: 'CmdOrCtrl+N', click: () => menuSend('new') },
        { label: 'Open File…', accelerator: 'CmdOrCtrl+O', click: () => menuSend('open') },
        { label: 'Open Folder…', accelerator: 'CmdOrCtrl+Shift+O', click: () => menuSend('openFolder') },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => menuSend('save') },
        { label: 'Save As…', accelerator: 'CmdOrCtrl+Shift+S', click: () => menuSend('saveAs') },
        { type: 'separator' },
        { label: 'Close Tab', accelerator: 'CmdOrCtrl+W', click: () => menuSend('closeTab') },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find', accelerator: 'CmdOrCtrl+F', click: () => menuSend('find') },
        { label: 'Replace', accelerator: 'CmdOrCtrl+Alt+F', click: () => menuSend('replace') },
        { label: 'Toggle Comment', accelerator: 'CmdOrCtrl+/', click: () => menuSend('comment') },
        { label: 'Format Document', accelerator: 'Shift+Alt+F', click: () => menuSend('format') },
      ],
    },
    {
      label: 'Run',
      submenu: [
        { label: 'Consult File', accelerator: 'CmdOrCtrl+R', click: () => menuSend('run') },
        { label: 'Run Selection as Query', accelerator: 'CmdOrCtrl+Enter', click: () => menuSend('runSelection') },
        { type: 'separator' },
        { label: 'Next Answer  ( ; )', accelerator: 'CmdOrCtrl+;', click: () => menuSend('next') },
        { label: 'Stop', accelerator: 'CmdOrCtrl+.', click: () => menuSend('stop') },
        { label: 'Restart Prolog', accelerator: 'CmdOrCtrl+Shift+R', click: () => menuSend('restart') },
        { type: 'separator' },
        { label: 'Choose swipl Executable…', click: () => chooseSwipl() },
        { label: 'Use Built-in SWI-Prolog', click: () => { settings.swiplPath = ''; saveSettings(); prolog.start(); } },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Toggle Sidebar', accelerator: 'CmdOrCtrl+B', click: () => menuSend('toggleSidebar') },
        { label: 'Toggle Console', accelerator: 'CmdOrCtrl+J', click: () => menuSend('toggleConsole') },
        { label: 'Focus Console', accelerator: 'CmdOrCtrl+`', click: () => menuSend('focusConsole') },
        { label: 'Clear Console', accelerator: 'CmdOrCtrl+K', click: () => menuSend('clearConsole') },
        { type: 'separator' },
        { label: 'Bigger Font', accelerator: 'CmdOrCtrl+=', click: () => menuSend('fontBigger') },
        { label: 'Smaller Font', accelerator: 'CmdOrCtrl+-', click: () => menuSend('fontSmaller') },
        { label: 'Reset Font', accelerator: 'CmdOrCtrl+0', click: () => menuSend('fontReset') },
        { type: 'separator' },
        {
          label: 'Theme',
          submenu: ['system', 'dark', 'light'].map((t) => ({
            label: t[0].toUpperCase() + t.slice(1),
            type: 'radio',
            checked: settings.theme === t,
            click: () => { settings.theme = t; saveSettings(); menuSend('theme', t); },
          })),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { role: 'toggleDevTools' },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: 'SWI-Prolog Manual', click: () => shell.openExternal('https://www.swi-prolog.org/pldoc/doc_for?object=manual') },
        { label: 'Learn Prolog Now!', click: () => shell.openExternal('https://lpn.swi-prolog.org/') },
        { label: 'Keyboard Shortcuts', click: () => menuSend('welcome') },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function chooseSwipl() {
  if (!win) return false;
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose the swipl executable',
    defaultPath: fs.existsSync('/opt/homebrew/bin') ? '/opt/homebrew/bin' : '/Applications',
    properties: ['openFile', 'treatPackageAsDirectory', 'showHiddenFiles'],
  });
  if (r.canceled || !r.filePaths[0]) return false;
  let p = r.filePaths[0];
  // picking SWI-Prolog.app itself is fine too
  if (p.endsWith('.app')) p = path.join(p, 'Contents', 'MacOS', 'swipl');
  if (!fs.existsSync(p)) {
    dialog.showMessageBox(win, { type: 'warning', message: 'That is not the swipl program.', detail: 'Choose SWI-Prolog.app or the swipl file (usually /opt/homebrew/bin/swipl).' });
    return false;
  }
  settings.swiplPath = p;
  saveSettings();
  prolog.start();
  return true;
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('settings:get', () => ({ ...settings, platform: process.platform, home: os.homedir() }));
ipcMain.handle('settings:set', (_e, patch) => { settings = { ...settings, ...patch }; saveSettings(); return settings; });

ipcMain.handle('dialog:openFile', async (_e, defaultPath) => {
  const r = await dialog.showOpenDialog(win, {
    defaultPath: defaultPath || settings.lastFolder || os.homedir(),
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'Prolog', extensions: ['pl', 'pro', 'prolog', 'P', 'plt'] }, { name: 'All Files', extensions: ['*'] }],
  });
  return r.canceled ? [] : r.filePaths;
});
ipcMain.handle('dialog:openFolder', async () => {
  const r = await dialog.showOpenDialog(win, {
    defaultPath: settings.lastFolder || os.homedir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.lastFolder = r.filePaths[0];
  saveSettings();
  return r.filePaths[0];
});
ipcMain.handle('dialog:save', async (_e, defaultPath) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: defaultPath || path.join(settings.lastFolder || os.homedir(), 'untitled.pl'),
    filters: [{ name: 'Prolog', extensions: ['pl'] }, { name: 'All Files', extensions: ['*'] }],
  });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('dialog:confirm', async (_e, { message, detail, buttons }) => {
  const r = await dialog.showMessageBox(win, { type: 'question', message, detail, buttons, defaultId: 0, cancelId: buttons.length - 1 });
  return r.response;
});

ipcMain.handle('fs:read', (_e, p) => fsp.readFile(p, 'utf8'));
ipcMain.handle('fs:write', async (_e, p, text) => { await fsp.writeFile(p, text, 'utf8'); return true; });
ipcMain.handle('fs:list', async (_e, dir) => {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  return entries
    .filter((d) => !d.name.startsWith('.') && d.name !== 'node_modules')
    .map((d) => ({ name: d.name, path: path.join(dir, d.name), dir: d.isDirectory() }))
    .sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
});
ipcMain.handle('fs:create', async (_e, p, isDir) => {
  if (fs.existsSync(p)) throw new Error('Already exists');
  if (isDir) await fsp.mkdir(p); else await fsp.writeFile(p, '', 'utf8');
  return true;
});
ipcMain.handle('fs:reveal', (_e, p) => shell.showItemInFolder(p));

ipcMain.handle('prolog:start', () => prolog.start());
ipcMain.handle('prolog:choose', () => chooseSwipl());
ipcMain.handle('shell:open', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(String(text)); return true; });
ipcMain.handle('prolog:request', async (_e, cmd, args) => {
  try { return await prolog.request(cmd, args); } catch (e) { return { ok: false, error: e.message, status: 'error', dead: true }; }
});
ipcMain.handle('prolog:busy', () => prolog.busy);
ipcMain.on('prolog:input', (_e, text) => prolog.input(text));
ipcMain.handle('prolog:kill', () => { prolog.start(); return true; });

ipcMain.on('app:close-confirmed', () => { forceClose = true; if (win) win.close(); });
ipcMain.on('app:ready', () => {
  for (const f of pendingOpenFiles.splice(0)) menuSend('openPath', f);
});

// ---------------------------------------------------------------- app lifecycle
app.on('open-file', (e, file) => {          // double-click a .pl in Finder
  e.preventDefault();
  if (win && win.webContents && !win.webContents.isLoading()) menuSend('openPath', file);
  else pendingOpenFiles.push(file);
  if (!win && app.isReady()) createWindow();
});

app.whenReady().then(() => {
  app.setName('Prolog Studio');
  app.setAboutPanelOptions({
    applicationName: 'Prolog Studio',
    applicationVersion: app.getVersion(),
    copyright: 'Copyright © 2026 Erkin Azizi',
    credits: 'A small IDE for SWI-Prolog. Editor: Monaco (MIT).',
  });
  loadSettings();
  buildMenu();
  createWindow();
  app.on('activate', () => { if (!win) { forceClose = false; createWindow(); } });
});

app.on('window-all-closed', () => {
  prolog.stop();
  app.quit();
});
app.on('before-quit', () => { /* let the close handler ask about unsaved files */ });
app.on('will-quit', () => prolog.stop());
