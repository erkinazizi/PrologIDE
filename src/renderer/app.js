// Prolog Studio — renderer (editor, tabs, explorer, console)
/* global monaco, require */
'use strict';

const S = window.studio;
const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const basename = (p) => S.pathUtil.basename(p);
const dirname = (p) => S.pathUtil.dirname(p);
const PROLOG_EXT = /\.(pl|pro|prolog|P|plt)$/;

const SAMPLE = `% Family tree — a first Prolog program.
% Press ⌘R to load it, then try these queries in the console:
%   ?- parent(ali, X).
%   ?- grandparent(ali, Who).
%   ?- ancestor(A, mina).
%   ?- siblings(reza, S).

parent(ali, reza).
parent(ali, sara).
parent(maryam, reza).
parent(maryam, sara).
parent(reza, mina).
parent(reza, omid).
parent(sara, leila).

male(ali).
male(reza).
male(omid).
female(maryam).
female(sara).
female(mina).
female(leila).

father(F, C) :- parent(F, C), male(F).
mother(M, C) :- parent(M, C), female(M).

grandparent(G, C) :-
    parent(G, P),
    parent(P, C).

siblings(A, B) :-
    parent(P, A),
    parent(P, B),
    A \\== B.

ancestor(A, D) :- parent(A, D).
ancestor(A, D) :-
    parent(A, X),
    ancestor(X, D).

% Lists and recursion
my_length([], 0).
my_length([_|T], N) :-
    my_length(T, N0),
    N is N0 + 1.

children_count(P, N) :-
    findall(C, parent(P, C), Cs),
    length(Cs, N).

hello :-
    write('Enter your name (end with a full stop): '),
    read(Name),
    format("Hello, ~w!~n", [Name]).
`;

// ------------------------------------------------------------------ state
const state = {
  settings: null,
  editor: null,
  tabs: [],
  active: null,
  untitledCounter: 1,
  folder: null,
  expanded: new Set(),
  prolog: { state: 'starting', version: '', swipl: '' },
  inflight: 0,           // query / next / consult requests in progress
  hasMore: false,        // the current query has more answers
  builtins: [],
  defs: new Map(),       // model uri -> [{name, arity, line}]
  lastConsulted: null,
  reconsultOnReady: false,
  checkTimer: null,
  history: [],
  historyIdx: -1,
  restarting: false,
};

try { state.history = JSON.parse(localStorage.getItem('queryHistory') || '[]'); } catch { state.history = []; }

// ------------------------------------------------------------------ boot Monaco
const monacoBase = new URL('../../node_modules/monaco-editor/min/', location.href).href;
self.MonacoEnvironment = {
  getWorkerUrl: () => monacoBase + 'vs/base/worker/workerMain.js',
};
require.config({ paths: { vs: monacoBase + 'vs' } });
require(['vs/editor/editor.main'], () => { init().catch((e) => { console.error(e); toast('Startup error: ' + e.message); }); });

async function init() {
  state.settings = await S.settings.get();
  window.registerProlog();
  applyLayoutSettings();

  state.editor = monaco.editor.create($('#editor'), {
    model: null,
    theme: isDark() ? 'prolog-dark' : 'prolog-light',
    fontFamily: '"SF Mono", Menlo, Monaco, monospace',
    fontSize: state.settings.fontSize || 14,
    lineHeight: 1.55,
    tabSize: 4,
    insertSpaces: true,
    automaticLayout: true,
    minimap: { enabled: true, renderCharacters: false, scale: 1 },
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    renderLineHighlight: 'all',
    bracketPairColorization: { enabled: true },
    guides: { bracketPairs: 'active', indentation: true },
    padding: { top: 10 },
    fixedOverflowWidgets: true,
    wordBasedSuggestions: 'currentDocument',
    quickSuggestions: { other: true, comments: false, strings: false },
    suggest: { showWords: true, preview: true },
    stickyScroll: { enabled: false },
    unicodeHighlight: { ambiguousCharacters: false },
  });

  registerProviders();
  wireEditor();
  wireUI();
  wireProlog();
  applyTheme();
  updateWelcome();
  updateCursorStatus();

  // reopen last folder
  if (state.settings.lastFolder) openFolder(state.settings.lastFolder, true);

  S.prolog.start();
  S.ready();
}

// ------------------------------------------------------------------ theme & layout
function isDark() {
  const t = state.settings.theme || 'system';
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
function applyTheme() {
  const dark = isDark();
  document.body.classList.toggle('light', !dark);
  monaco.editor.setTheme(dark ? 'prolog-dark' : 'prolog-light');
}
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.editor) applyTheme(); });

function applyLayoutSettings() {
  const s = state.settings;
  if (s.sideWidth) document.documentElement.style.setProperty('--side-w', s.sideWidth + 'px');
  if (s.consoleHeight) document.documentElement.style.setProperty('--console-h', s.consoleHeight + 'px');
  document.body.classList.toggle('no-sidebar', !!s.hideSidebar);
  document.body.classList.toggle('no-console', !!s.hideConsole);
}
function saveSetting(patch) {
  Object.assign(state.settings, patch);
  S.settings.set(patch);
}

function makeResizer(handle, onMove, onDone) {
  handle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    handle.classList.add('dragging');
    const move = (ev) => onMove(ev);
    const up = () => {
      handle.classList.remove('dragging');
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      onDone && onDone();
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
}

// ------------------------------------------------------------------ toast
let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ------------------------------------------------------------------ tabs
function languageFor(path) {
  if (!path || PROLOG_EXT.test(path)) return 'prolog';
  const ext = '.' + path.split('.').pop().toLowerCase();
  const lang = monaco.languages.getLanguages().find((l) => (l.extensions || []).includes(ext));
  return lang ? lang.id : 'plaintext';
}

function openTab({ path = null, content = '', name = null }) {
  const uri = path
    ? monaco.Uri.file(path)
    : monaco.Uri.parse(`untitled:Untitled-${state.untitledCounter}.pl`);
  const tabName = path ? basename(path) : (name || `Untitled-${state.untitledCounter++}.pl`);
  const model = monaco.editor.getModel(uri) || monaco.editor.createModel(content, languageFor(path || tabName), uri);
  const tab = { id: Math.random().toString(36).slice(2), path, name: tabName, model, viewState: null, savedVersion: model.getAlternativeVersionId() };
  if (!path && content) tab.savedVersion = -1;  // unsaved example counts as dirty
  model.onDidChangeContent(() => {
    renderTabs();
    if (tab === state.active) scheduleCheck();
  });
  state.tabs.push(tab);
  activate(tab);
  return tab;
}

const isDirty = (tab) => tab.model.getAlternativeVersionId() !== tab.savedVersion;

function activate(tab) {
  const ed = state.editor;
  if (state.active && state.active !== tab && !state.active.model.isDisposed()) state.active.viewState = ed.saveViewState();
  state.active = tab;
  ed.setModel(tab ? tab.model : null);
  if (tab && tab.viewState) ed.restoreViewState(tab.viewState);
  if (tab) ed.focus();
  renderTabs();
  updateWelcome();
  updateTitle();
  renderOutline();
  highlightTreeActive();
  if (tab) scheduleCheck(50);
  updateCursorStatus();
}

function updateWelcome() {
  document.body.classList.toggle('no-tabs', state.tabs.length === 0);
}

function updateTitle() {
  const t = state.active;
  $('#title').textContent = t ? `${t.name}${t.path ? ' — ' + dirname(t.path).replace(state.settings.home, '~') : ''}` : 'Prolog Studio';
  document.title = t ? `${t.name} — Prolog Studio` : 'Prolog Studio';
}

function renderTabs() {
  const bar = $('#tabs');
  bar.innerHTML = '';
  for (const tab of state.tabs) {
    const t = el('div', 'tab' + (tab === state.active ? ' active' : '') + (isDirty(tab) ? ' dirty' : ''));
    t.title = tab.path || tab.name;
    t.appendChild(el('span', 'name', tab.name));
    const markers = monaco.editor.getModelMarkers({ resource: tab.model.uri });
    const errs = markers.filter((m) => m.severity === monaco.MarkerSeverity.Error).length;
    if (errs) t.appendChild(el('span', 'badge err', String(errs)));
    const close = el('span', 'close');
    close.appendChild(el('span', null, '×'));
    close.addEventListener('click', (e) => { e.stopPropagation(); closeTab(tab); });
    t.appendChild(close);
    t.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(tab); } });
    t.addEventListener('click', () => activate(tab));
    bar.appendChild(t);
  }
  const active = bar.querySelector('.tab.active');
  if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

async function closeTab(tab = state.active) {
  if (!tab) return;
  if (isDirty(tab)) {
    const r = await S.dialog.confirm({
      message: `Do you want to save the changes you made to ${tab.name}?`,
      detail: "Your changes will be lost if you don't save them.",
      buttons: ['Save', "Don't Save", 'Cancel'],
    });
    if (r === 2) return;
    if (r === 0 && !(await saveTab(tab))) return;
  }
  const i = state.tabs.indexOf(tab);
  state.tabs.splice(i, 1);
  state.defs.delete(tab.model.uri.toString());
  if (state.active === tab) {
    state.active = null;
    activate(state.tabs[Math.min(i, state.tabs.length - 1)] || null);
  } else {
    renderTabs();
  }
  tab.model.dispose();
}

async function saveTab(tab = state.active, forceDialog = false) {
  if (!tab) return false;
  let path = tab.path;
  if (!path || forceDialog) {
    const def = path || S.pathUtil.join(state.folder || state.settings.home, tab.name);
    path = await S.dialog.save(def);
    if (!path) return false;
  }
  const text = tab.model.getValue();
  try {
    await S.fs.write(path, text);
  } catch (e) {
    toast('Could not save: ' + e.message);
    return false;
  }
  if (path !== tab.path) {
    // move the content to a model that carries the real file path
    const viewState = tab === state.active ? state.editor.saveViewState() : tab.viewState;
    const old = tab.model;
    const existing = monaco.editor.getModel(monaco.Uri.file(path));
    if (existing) existing.dispose();
    tab.model = monaco.editor.createModel(text, languageFor(path), monaco.Uri.file(path));
    tab.model.onDidChangeContent(() => { renderTabs(); if (tab === state.active) scheduleCheck(); });
    tab.path = path;
    tab.name = basename(path);
    tab.viewState = viewState;
    if (tab === state.active) {
      state.editor.setModel(tab.model);
      if (viewState) state.editor.restoreViewState(viewState);
    }
    old.dispose();
    if (state.folder && path.startsWith(state.folder)) refreshTree();
  }
  tab.savedVersion = tab.model.getAlternativeVersionId();
  renderTabs();
  updateTitle();
  return true;
}

async function openPath(path, line) {
  let tab = state.tabs.find((t) => t.path === path);
  if (!tab) {
    let content;
    try { content = await S.fs.read(path); } catch (e) { toast('Could not open: ' + e.message); return null; }
    tab = openTab({ path, content });
  } else {
    activate(tab);
  }
  if (line) revealLine(line);
  return tab;
}

function revealLine(line, col = 1) {
  const ed = state.editor;
  ed.revealLineInCenter(line);
  ed.setPosition({ lineNumber: line, column: Math.max(1, col) });
  ed.focus();
}

async function openFileDialog() {
  const files = await S.dialog.openFile(state.folder);
  for (const f of files) await openPath(f);
}

// ------------------------------------------------------------------ explorer
async function openFolder(folder, quiet) {
  if (!folder) {
    folder = await S.dialog.openFolder();
    if (!folder) return;
  }
  try {
    await S.fs.list(folder);
  } catch {
    if (!quiet) toast('Could not open folder');
    return;
  }
  state.folder = folder;
  state.expanded = new Set();
  saveSetting({ lastFolder: folder });
  $('#folder-name').textContent = basename(folder).toUpperCase();
  $('#folder-name').title = folder;
  refreshTree();
}

async function refreshTree() {
  if (!state.folder) return;
  const tree = $('#tree');
  const frag = document.createDocumentFragment();
  await renderDir(state.folder, 0, frag);
  tree.innerHTML = '';
  tree.appendChild(frag);
  if (!tree.children.length) tree.appendChild(el('div', 'tree-empty', 'This folder is empty. Use ＋ to create a file.'));
  highlightTreeActive();
}

async function renderDir(dir, depth, parent) {
  let entries = [];
  try { entries = await S.fs.list(dir); } catch { return; }
  for (const ent of entries) {
    const n = el('div', 'node');
    n.style.paddingLeft = 8 + depth * 14 + 'px';
    n.dataset.path = ent.path;
    const open = state.expanded.has(ent.path);
    n.appendChild(el('span', 'twisty', ent.dir ? (open ? '▼' : '▶') : ''));
    const isPl = !ent.dir && PROLOG_EXT.test(ent.name);
    n.appendChild(el('span', 'fi' + (isPl ? ' pl' : ''), ent.dir ? (open ? '📂' : '📁') : isPl ? '?-' : '📄'));
    n.appendChild(el('span', null, ent.name));
    if (!ent.dir && !isPl) n.classList.add('dim');
    n.addEventListener('click', async () => {
      if (ent.dir) {
        if (state.expanded.has(ent.path)) state.expanded.delete(ent.path); else state.expanded.add(ent.path);
        refreshTree();
      } else {
        openPath(ent.path);
      }
    });
    n.addEventListener('dblclick', () => { if (!ent.dir) S.fs.reveal(ent.path); });
    parent.appendChild(n);
    if (ent.dir && open) await renderDir(ent.path, depth + 1, parent);
  }
}

function highlightTreeActive() {
  const p = state.active && state.active.path;
  document.querySelectorAll('#tree .node').forEach((n) => n.classList.toggle('active', n.dataset.path === p));
}

function newFileInFolder() {
  if (!state.folder) { newUntitled(); return; }
  const tree = $('#tree');
  const row = el('div', 'node');
  row.style.paddingLeft = '8px';
  row.appendChild(el('span', 'twisty', ''));
  row.appendChild(el('span', 'fi pl', '?-'));
  const input = el('input');
  input.value = 'new.pl';
  row.appendChild(input);
  tree.prepend(row);
  input.focus();
  input.setSelectionRange(0, 3);
  let done = false;
  const finish = async (ok) => {
    if (done) return;
    done = true;
    const name = input.value.trim();
    row.remove();
    if (!ok || !name) return;
    const p = S.pathUtil.join(state.folder, name.includes('.') ? name : name + '.pl');
    try {
      await S.fs.create(p, false);
      await refreshTree();
      openPath(p);
    } catch (e) { toast(e.message); }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(false));
}

function newUntitled(content = '') {
  openTab({ content });
}

// ------------------------------------------------------------------ outline
function renderOutline() {
  const box = $('#outline');
  box.innerHTML = '';
  const tab = state.active;
  const defs = tab ? state.defs.get(tab.model.uri.toString()) || [] : [];
  if (!tab) return;
  if (!defs.length) { box.appendChild(el('div', 'outline-empty', tab.model.getLanguageId() === 'prolog' ? 'No predicates yet' : '')); return; }
  for (const d of [...defs].sort((a, b) => a.line - b.line)) {
    const it = el('div', 'outline-item');
    it.appendChild(el('span', null, d.name));
    it.appendChild(el('span', 'ar', '/' + d.arity));
    it.appendChild(el('span', 'ln', String(d.line)));
    it.addEventListener('click', () => revealLine(d.line));
    box.appendChild(it);
  }
}

// ------------------------------------------------------------------ console
const output = () => $('#output');

function atBottom() {
  const o = output();
  return o.scrollHeight - o.scrollTop - o.clientHeight < 40;
}
function scrollDown(force) {
  const o = output();
  if (force || atBottom()) o.scrollTop = o.scrollHeight;
}
function print(text, cls = 'out') {
  const o = output();
  const stick = atBottom();
  const last = o.lastChild;
  if (last && last.nodeName === 'SPAN' && last.className === cls && cls === 'out') {
    last.textContent += text;
  } else {
    o.appendChild(el('span', cls, text));
  }
  while (o.childNodes.length > 4000) o.removeChild(o.firstChild);
  if (stick) scrollDown(true);
}
function ensureNewline() {
  // block rows (div) always start on a new line; drop a trailing newline from
  // the previous program output so there is no empty gap
  const last = output().lastChild;
  if (last && last.nodeName === 'SPAN' && last.textContent.endsWith('\n')) {
    last.textContent = last.textContent.slice(0, -1);
    if (!last.textContent) last.remove();
  }
}
function printEcho(q) {
  ensureNewline();
  const line = el('div', 'echo');
  line.appendChild(el('b', null, '?- '));
  line.appendChild(document.createTextNode(q));
  output().appendChild(line);
  scrollDown(true);
}
function printLine(text, cls) {
  ensureNewline();
  output().appendChild(el('div', cls, text));
  scrollDown(true);
}
function printLocation(kind, file, line, message) {
  ensureNewline();
  const row = el('div', kind === 'error' ? 'err' : 'warn');
  if (file) {
    const loc = el('span', 'loc', `${basename(file)}:${line}`);
    loc.addEventListener('click', () => openPath(file, line));
    row.appendChild(loc);
    row.appendChild(document.createTextNode(': '));
  }
  row.appendChild(document.createTextNode(cleanMessage(message)));
  output().appendChild(row);
  scrollDown(true);
}
function cleanMessage(m) {
  // drop the "file:line:col: " prefix SWI adds — we show our own clickable location
  return String(m || '').replace(/^(?:'?\/[^\s:]*'?):\d+(?::\d+)?:\s*/, '').trim();
}
function clearConsole() { output().innerHTML = ''; }

function printAnswer(r) {
  ensureNewline();
  if (!r) return;
  if (r.dead) { printLine('% Prolog stopped while running the query.', 'err'); return; }
  if (r.status === 'error' || (!r.ok && r.error)) {
    printLine(r.error || 'Error', 'err');
    setMore(false);
    return;
  }
  if (r.status === 'false') { printLine('false.', 'fail'); setMore(false); return; }
  if (r.status === 'true') {
    const box = el('div', 'binding');
    if (!r.bindings || !r.bindings.length) {
      box.appendChild(el('span', 'ok', r.more ? 'true' : 'true.'));
    } else {
      r.bindings.forEach((b, i) => {
        box.appendChild(el('span', 'var', b.name));
        box.appendChild(document.createTextNode(' = '));
        box.appendChild(el('span', 'val', b.value));
        if (i < r.bindings.length - 1) box.appendChild(document.createTextNode(',\n'));
      });
      if (!r.more) box.appendChild(document.createTextNode('.'));
    }
    if (r.more) {
      state.hintEl = el('span', 'hint', '   ; next   . done');
      box.appendChild(state.hintEl);
    }
    output().appendChild(box);
    scrollDown(true);
    setMore(!!r.more);
  }
}

function setMore(more) {
  state.hasMore = more;
  updatePromptMode();
}

function updatePromptMode() {
  const row = $('#prompt-row');
  const busy = state.inflight > 0;
  row.classList.toggle('input-mode', busy);
  row.classList.toggle('more-mode', !busy && state.hasMore);
  const label = $('#prompt-label');
  const q = $('#query');
  if (busy) {
    label.textContent = '|:';
    q.placeholder = 'Running… type input for read/1 and press Enter — ⌘. to stop';
  } else if (state.hasMore) {
    label.textContent = '?-';
    q.placeholder = 'Press ; for the next answer, . or Enter to finish — or type a new query';
  } else {
    label.textContent = '?-';
    q.placeholder = 'Type a query, e.g. member(X, [a,b,c]).';
  }
  $('#btn-next').disabled = busy || !state.hasMore;
  $('#btn-done').disabled = busy || !state.hasMore;
  updateStatus();
}

// ------------------------------------------------------------------ Prolog
function wireProlog() {
  S.prolog.onOutput(({ stream, text }) => {
    print(text, stream === 'stderr' ? 'err' : 'out');
  });
  S.prolog.onStatus(async (st) => {
    state.prolog = { ...state.prolog, ...st };
    if (st.state === 'ready') {
      showSetup(false);
      state.inflight = 0;
      setMore(false);
      if (!state.builtins.length) loadBuiltins();
      if (state.restarting) printLine(`% Prolog restarted.`, 'info');
      else printLine(`% SWI-Prolog ${st.version} ready${st.bundled ? '' : `  (${st.swipl})`}`, 'info');
      state.restarting = false;
      if (state.reconsultOnReady && state.lastConsulted) {
        state.reconsultOnReady = false;
        await consultFile(state.lastConsulted, true);
      }
      scheduleCheck(50);
    } else if (st.state === 'missing') {
      showSetup(true);
      printLine('% SWI-Prolog (swipl) was not found on this Mac.', 'err');
      printLine('%   Install it with:  brew install swi-prolog', 'info');
      printLine('%   or choose it from:  Run ▸ Choose swipl Executable…', 'info');
    } else if (st.state === 'stopped') {
      state.inflight = 0;
      setMore(false);
      if (!state.restarting) {
        printLine('% Prolog exited — restarting…', 'info');
        state.restarting = true;
        state.reconsultOnReady = true;
        setTimeout(() => S.prolog.start(), 300);
      }
    }
    updateStatus();
  });
}

async function loadBuiltins() {
  const r = await S.prolog.request('builtins');
  if (r && r.ok) state.builtins = r.predicates;
}

function updateStatus() {
  const dot = $('#st-prolog .dot');
  const txt = $('#st-prolog-text');
  const st = state.prolog.state;
  dot.className = 'dot';
  if (st === 'ready' && state.inflight > 0) { dot.classList.add('busy'); txt.textContent = 'Running…'; }
  else if (st === 'ready') { dot.classList.add('ready'); txt.textContent = `SWI-Prolog ${state.prolog.version}`; }
  else if (st === 'missing') { dot.classList.add('down'); txt.textContent = 'swipl not found — click to choose'; }
  else if (st === 'stopped') { dot.classList.add('down'); txt.textContent = 'Prolog stopped'; }
  else { txt.textContent = 'Starting Prolog…'; }
  $('#btn-stop').disabled = !(state.inflight > 0 || state.hasMore);
}

async function runRequest(cmd, args) {
  state.inflight++;
  updatePromptMode();
  try {
    return await S.prolog.request(cmd, args);
  } finally {
    state.inflight = Math.max(0, state.inflight - 1);
    updatePromptMode();
  }
}

function prologReady() {
  if (state.prolog.state !== 'ready') {
    toast(state.prolog.state === 'missing' ? 'SWI-Prolog is not installed (brew install swi-prolog)' : 'Prolog is still starting…');
    return false;
  }
  return true;
}

async function consultActive() {
  const tab = state.active;
  if (!tab) { toast('Open a Prolog file first'); return; }
  if (!tab.path || isDirty(tab)) {
    if (!(await saveTab(tab))) return;
  }
  await consultFile(tab.path);
}

async function consultFile(path, quiet) {
  if (!prologReady()) return;
  if (state.inflight > 0) { toast('A query is still running — stop it first (⌘.)'); return; }
  showConsole();
  if (!quiet) printEcho(`consult('${basename(path)}').`);
  const r = await runRequest('consult', { file: path });
  setMore(false);
  if (!r) return;
  if (r.dead) { printLine('% Prolog stopped while loading the file.', 'err'); return; }
  if (!r.ok && r.error) { printLine(r.error, 'err'); return; }
  state.lastConsulted = path;
  const msgs = r.messages || [];
  applyConsultMarkers(path, msgs);
  for (const m of msgs) printLocation(m.kind, m.file || path, m.line, m.message);
  const errs = msgs.filter((m) => m.kind === 'error').length;
  const warns = msgs.length - errs;
  if (errs) printLine(`% ${basename(path)}: ${errs} error${errs > 1 ? 's' : ''}${warns ? `, ${warns} warning${warns > 1 ? 's' : ''}` : ''}`, 'err');
  else printLine(`% ${basename(path)} loaded${warns ? ` with ${warns} warning${warns > 1 ? 's' : ''}` : ''} ✓`, warns ? 'warn' : 'ok');
  if (!quiet) $('#query').focus();
}

function applyConsultMarkers(path, msgs) {
  // clear old consult markers everywhere, then add the new ones
  for (const t of state.tabs) monaco.editor.setModelMarkers(t.model, 'consult', []);
  const byFile = new Map();
  for (const m of msgs) {
    if (/^Singleton variables/.test(m.message)) continue;   // the live check already marks each variable
    const f = m.file || path;
    if (!byFile.has(f)) byFile.set(f, []);
    byFile.get(f).push(m);
  }
  for (const [file, list] of byFile) {
    const tab = state.tabs.find((t) => t.path === file);
    if (!tab) continue;
    const model = tab.model;
    monaco.editor.setModelMarkers(model, 'consult', list.filter((m) => m.line > 0).map((m) => {
      const line = Math.min(m.line, model.getLineCount());
      const text = model.getLineContent(line);
      const startCol = m.column > 0 ? m.column : (text.search(/\S/) + 1 || 1);
      return {
        severity: m.kind === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
        message: cleanMessage(m.message),
        startLineNumber: line, startColumn: startCol,
        endLineNumber: line, endColumn: m.column > 0 ? startCol + 1 : text.length + 1,
        source: 'swipl',
      };
    }));
  }
  renderTabs();
  updateProblems();
}

async function runQuery(text) {
  let q = text.trim();
  if (!q) return;
  if (q.startsWith('?-')) q = q.slice(2).trim();
  if (!prologReady()) return;
  state.history = state.history.filter((h) => h !== q);
  state.history.push(q);
  if (state.history.length > 200) state.history.shift();
  state.historyIdx = -1;
  try { localStorage.setItem('queryHistory', JSON.stringify(state.history)); } catch { /* ignore */ }
  showConsole();
  if (state.hasMore) markHint(' .');
  printEcho(q.endsWith('.') ? q : q + '.');
  setMore(false);
  const r = await runRequest('query', { text: q });
  printAnswer(r);
}

function markHint(text) {
  if (state.hintEl) {
    state.hintEl.textContent = text;
    state.hintEl.className = 'echo';
    state.hintEl = null;
  }
}

async function nextAnswer() {
  if (!state.hasMore || state.inflight > 0) return;
  markHint(' ;');
  const r = await runRequest('next');
  printAnswer(r);
}

async function finishQuery() {
  if (!state.hasMore) return;
  markHint(' .');
  setMore(false);
  await S.prolog.request('stop');
}

async function stopEverything() {
  if (state.inflight > 0) {
    printLine('% Execution aborted.', 'err');
    state.restarting = true;
    state.reconsultOnReady = !!state.lastConsulted;
    state.inflight = 0;
    setMore(false);
    await S.prolog.kill();
  } else if (state.hasMore) {
    await finishQuery();
  }
}

async function restartProlog() {
  state.restarting = true;
  state.reconsultOnReady = !!state.lastConsulted;
  state.inflight = 0;
  setMore(false);
  await S.prolog.kill();
}

function runSelection() {
  const ed = state.editor;
  const model = ed.getModel();
  if (!model) return;
  const sel = ed.getSelection();
  let text = sel && !sel.isEmpty() ? model.getValueInRange(sel) : model.getLineContent(ed.getPosition().lineNumber);
  text = text.trim().replace(/^%\s*/, '').replace(/^\?-\s*/, '');
  if (!text) return;
  runQuery(text);
}

function showConsole() {
  if (document.body.classList.contains('no-console')) toggleConsole(true);
}
function toggleConsole(force) {
  const hidden = document.body.classList.contains('no-console');
  const show = force === true ? true : hidden;
  document.body.classList.toggle('no-console', !show);
  saveSetting({ hideConsole: !show });
  if (show) setTimeout(() => $('#query').focus(), 0);
}

// ------------------------------------------------------------------ live syntax check
function scheduleCheck(delay = 450) {
  clearTimeout(state.checkTimer);
  state.checkTimer = setTimeout(runCheck, delay);
}

async function runCheck() {
  const tab = state.active;
  if (!tab || tab.model.isDisposed() || tab.model.getLanguageId() !== 'prolog') return;
  if (state.prolog.state !== 'ready' || state.inflight > 0) { scheduleCheck(800); return; }
  const model = tab.model;
  const version = model.getVersionId();
  const r = await S.prolog.request('check', { text: model.getValue() });
  if (!r || !r.ok || model.isDisposed() || model.getVersionId() !== version) return;
  state.defs.set(model.uri.toString(), r.definitions || []);
  // the buffer changed since the last consult, so the consult markers may be stale
  const markers = [];
  for (const d of r.diagnostics || []) {
    const line = Math.max(1, Math.min(d.line, model.getLineCount()));
    if (d.variable) {
      const pos = findVariable(model, d.variable, line);
      markers.push({
        severity: monaco.MarkerSeverity.Warning,
        message: d.message,
        startLineNumber: pos.line, startColumn: pos.col,
        endLineNumber: pos.line, endColumn: pos.col + d.variable.length,
        source: 'singleton', tags: [monaco.MarkerTag.Unnecessary],
      });
    } else {
      const text = model.getLineContent(line);
      const col = Math.max(1, Math.min(d.column || 1, text.length + 1));
      markers.push({
        severity: d.kind === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
        message: d.message,
        startLineNumber: line, startColumn: Math.max(1, col - 1),
        endLineNumber: line, endColumn: Math.max(col + 1, text.length + 1),
        source: 'syntax',
      });
    }
  }
  monaco.editor.setModelMarkers(model, 'syntax', markers);
  if (state.lastConsulted === tab.path && isDirty(tab)) monaco.editor.setModelMarkers(model, 'consult', []);
  renderTabs();
  renderOutline();
  updateProblems();
}

function findVariable(model, name, fromLine) {
  const re = new RegExp(`(^|[^A-Za-z0-9_])(${name})(?![A-Za-z0-9_])`);
  const last = Math.min(model.getLineCount(), fromLine + 60);
  for (let l = fromLine; l <= last; l++) {
    const text = model.getLineContent(l).replace(/%.*$/, (m) => ' '.repeat(m.length));
    const m = re.exec(text);
    if (m) return { line: l, col: m.index + m[1].length + 1 };
  }
  return { line: fromLine, col: 1 };
}

function updateProblems() {
  const all = monaco.editor.getModelMarkers({});
  const errs = all.filter((m) => m.severity === monaco.MarkerSeverity.Error).length;
  const warns = all.filter((m) => m.severity === monaco.MarkerSeverity.Warning).length;
  const txt = errs || warns ? `⛔ ${errs}   ⚠ ${warns}` : '✓ No problems';
  $('#st-problems').textContent = txt;
  $('#problems-count').textContent = '';
}

// ------------------------------------------------------------------ language providers
function docFor(name, arity) {
  return window.PROLOG_DOCS[`${name}/${arity}`];
}

function argNames(sig, arity) {
  const m = /\((.*)\)/.exec(sig || '');
  if (m) {
    const parts = m[1].split(',').map((s) => s.trim().replace(/^[+\-?:@!]+/, '')).filter(Boolean);
    if (parts.length === arity) return parts;
  }
  return Array.from({ length: arity }, (_, i) => `Arg${i + 1}`);
}

function callSnippet(name, arity, sig) {
  if (!arity) return name;
  const args = argNames(sig, arity).map((a, i) => `\${${i + 1}:${a.replace(/[}$]/g, '')}}`);
  return `${name}(${args.join(', ')})`;
}

// count the arguments of the call that starts right after `col` on this line
function arityAt(model, lineNumber, endCol) {
  const text = model.getValueInRange({ startLineNumber: lineNumber, startColumn: endCol, endLineNumber: Math.min(model.getLineCount(), lineNumber + 20), endColumn: 1e6 });
  if (text[0] !== '(') return 0;
  let depth = 0; let args = 1; let inQ = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) { if (c === inQ) inQ = null; else if (c === '\\') i++; continue; }
    if (c === '"' || c === "'" || c === '`') { inQ = c; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { depth--; if (depth === 0) return text.slice(1, i).trim() ? args : 0; }
    else if (c === ',' && depth === 1) args++;
    else if (c === '|' && depth === 1) args++;
  }
  return args;
}

function registerProviders() {
  const kinds = monaco.languages.CompletionItemKind;

  monaco.languages.registerCompletionItemProvider('prolog', {
    triggerCharacters: [],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
      const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
      if (/%/.test(before.replace(/'[^']*'|"[^"]*"/g, ''))) return { suggestions: [] };
      if (/^[A-Z_]/.test(word.word)) return { suggestions: [] };  // variables: Monaco's word suggestions cover them
      const seen = new Set();
      const out = [];
      const nextChar = model.getValueInRange({ startLineNumber: position.lineNumber, startColumn: word.endColumn, endLineNumber: position.lineNumber, endColumn: word.endColumn + 1 });
      const plain = nextChar === '(';

      for (const d of state.defs.get(model.uri.toString()) || []) {
        const key = `${d.name}/${d.arity}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({
          label: { label: d.name, detail: `/${d.arity}`, description: 'this file' },
          kind: kinds.Function,
          insertText: plain ? d.name : callSnippet(d.name, d.arity),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: `${key} — defined on line ${d.line}`,
          sortText: '0' + d.name,
          range,
        });
      }
      const addBuiltin = (name, arity) => {
        const key = `${name}/${arity}`;
        if (seen.has(key)) return;
        seen.add(key);
        const doc = docFor(name, arity);
        out.push({
          label: { label: name, detail: `/${arity}`, description: doc ? 'built-in' : '' },
          kind: doc ? kinds.Method : kinds.Value,
          insertText: plain ? name : callSnippet(name, arity, doc && doc[0]),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: doc ? doc[0] : key,
          documentation: doc ? { value: doc[1] } : undefined,
          sortText: (doc ? '1' : '2') + name,
          range,
        });
      };
      for (const key of Object.keys(window.PROLOG_DOCS)) {
        const i = key.lastIndexOf('/');
        const name = key.slice(0, i);
        if (/^[a-z]/.test(name)) addBuiltin(name, Number(key.slice(i + 1)));
      }
      for (const p of state.builtins) addBuiltin(p.name, p.arity);

      // snippets
      const snip = (label, text, doc) => out.push({
        label, kind: kinds.Snippet, insertText: text,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
        documentation: doc, sortText: '3' + label, range,
      });
      snip('rule', '${1:head}(${2:X}) :-\n    ${3:body}(${2:X}).', 'A rule: head :- body.');
      snip('fact', '${1:name}(${2:arg}).', 'A fact.');
      snip('dcg', '${1:name} --> ${2:[word]}.', 'A grammar (DCG) rule.');
      snip('recursion', '${1:len}([], 0).\n${1:len}([_|T], N) :-\n    ${1:len}(T, N0),\n    N is N0 + 1.', 'Recursion over a list.');
      snip('initialization', ':- initialization(${1:main}).', 'Run a goal after the file is loaded.');
      snip('dynamic', ':- dynamic ${1:name}/${2:1}.', 'Declare a dynamic predicate.');
      return { suggestions: out };
    },
  });

  monaco.languages.registerHoverProvider('prolog', {
    async provideHover(model, position) {
      const w = model.getWordAtPosition(position);
      if (!w || !/^[a-z]/.test(w.word)) return null;
      const arity = arityAt(model, position.lineNumber, w.endColumn);
      const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: w.startColumn, endColumn: w.endColumn };
      const contents = [];
      const doc = docFor(w.word, arity);
      const own = (state.defs.get(model.uri.toString()) || []).filter((d) => d.name === w.word);
      if (doc) {
        contents.push({ value: '```prolog\n' + doc[0] + '\n```' });
        contents.push({ value: doc[1] + `\n\n[SWI-Prolog manual ↗](https://www.swi-prolog.org/pldoc/man?predicate=${encodeURIComponent(`${w.word}/${arity}`)})` });
      } else if (own.length) {
        contents.push({ value: '```prolog\n' + own.map((d) => `${d.name}/${d.arity}`).join(', ') + '\n```' });
        contents.push({ value: own.map((d) => `Defined on line ${d.line}`).join('  \n') });
      } else if (state.builtins.some((b) => b.name === w.word && b.arity === arity)) {
        let summary = '';
        if (state.prolog.state === 'ready' && state.inflight === 0) {
          const r = await S.prolog.request('doc', { name: w.word, arity });
          summary = (r && r.summary) || '';
        }
        contents.push({ value: '```prolog\n' + `${w.word}/${arity}` + '\n```' });
        contents.push({ value: (summary || 'Built-in predicate.') + `\n\n[SWI-Prolog manual ↗](https://www.swi-prolog.org/pldoc/man?predicate=${encodeURIComponent(`${w.word}/${arity}`)})` });
      } else {
        return null;
      }
      return { range, contents };
    },
  });

  monaco.languages.registerDefinitionProvider('prolog', {
    provideDefinition(model, position) {
      const w = model.getWordAtPosition(position);
      if (!w) return null;
      const arity = arityAt(model, position.lineNumber, w.endColumn);
      const defs = (state.defs.get(model.uri.toString()) || []).filter((d) => d.name === w.word);
      const exact = defs.filter((d) => d.arity === arity);
      return (exact.length ? exact : defs).map((d) => {
        const text = model.getLineContent(d.line);
        const col = Math.max(1, text.indexOf(d.name) + 1);
        return { uri: model.uri, range: { startLineNumber: d.line, startColumn: col, endLineNumber: d.line, endColumn: col + d.name.length } };
      });
    },
  });

  monaco.languages.registerDocumentSymbolProvider('prolog', {
    provideDocumentSymbols(model) {
      return (state.defs.get(model.uri.toString()) || []).map((d) => {
        const range = { startLineNumber: d.line, startColumn: 1, endLineNumber: d.line, endColumn: model.getLineMaxColumn(d.line) };
        return { name: `${d.name}/${d.arity}`, detail: '', kind: monaco.languages.SymbolKind.Function, range, selectionRange: range, tags: [] };
      });
    },
  });

  monaco.languages.registerDocumentFormattingEditProvider('prolog', {
    provideDocumentFormattingEdits(model) {
      // Conservative tidy-up: tabs → 4 spaces, no trailing spaces, body lines indented,
      // a single newline at the end of the file.
      const lines = model.getValue().split(/\r?\n/);
      const out = [];
      let inBody = false;
      let inBlock = false;
      for (let raw of lines) {
        let line = raw.replace(/\t/g, '    ').replace(/\s+$/, '');
        const code = line.replace(/%.*$/, '').trim();
        if (inBlock) { out.push(line); if (line.includes('*/')) inBlock = false; continue; }
        if (code.startsWith('/*') && !code.includes('*/')) { inBlock = true; out.push(line); continue; }
        if (inBody && code && !/^\s/.test(line)) line = '    ' + line;
        out.push(line);
        if (!code) continue;
        if (/(:-|-->)$/.test(code) || (/(:-|-->)/.test(code) && !/\.$/.test(code))) inBody = !/\.$/.test(code);
        else if (/\.$/.test(code)) inBody = false;
      }
      while (out.length && out[out.length - 1] === '') out.pop();
      const text = out.join('\n') + '\n';
      return [{ range: model.getFullModelRange(), text }];
    },
  });
}

// ------------------------------------------------------------------ wiring
function updateCursorStatus() {
  const ed = state.editor;
  const pos = ed && ed.getModel() ? ed.getPosition() : null;
  $('#st-pos').textContent = pos ? `Ln ${pos.lineNumber}, Col ${pos.column}` : '';
  $('#st-lang').textContent = state.active ? (state.active.model.getLanguageId() === 'prolog' ? 'Prolog' : state.active.model.getLanguageId()) : '';
}

function wireEditor() {
  const ed = state.editor;
  ed.onDidChangeCursorPosition(updateCursorStatus);
  ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, runSelection);
  ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyR, consultActive);
  ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveTab());
  monaco.editor.onDidChangeMarkers(() => { renderTabs(); updateProblems(); });
}

function setFont(size) {
  size = Math.max(9, Math.min(32, size));
  state.editor.updateOptions({ fontSize: size });
  document.documentElement.style.setProperty('--console-font', size - 1 + 'px');
  $('#output').style.fontSize = Math.max(11, size - 1) + 'px';
  saveSetting({ fontSize: size });
}

function wireUI() {
  setFont(state.settings.fontSize || 14);

  $('#btn-run').addEventListener('click', consultActive);
  $('#btn-stop').addEventListener('click', stopEverything);
  $('#btn-restart').addEventListener('click', restartProlog);
  $('#btn-open-folder').addEventListener('click', () => openFolder());
  $('#btn-open-folder-2').addEventListener('click', () => openFolder());
  $('#btn-refresh').addEventListener('click', refreshTree);
  $('#btn-new-file').addEventListener('click', newFileInFolder);
  $('#btn-next').addEventListener('click', nextAnswer);
  $('#btn-done').addEventListener('click', finishQuery);
  $('#btn-clear').addEventListener('click', clearConsole);
  $('#w-new').addEventListener('click', () => newUntitled());
  $('#w-open').addEventListener('click', openFileDialog);
  $('#w-folder').addEventListener('click', () => openFolder());
  $('#w-sample').addEventListener('click', () => openTab({ name: 'family.pl', content: SAMPLE }));
  $('#st-prolog').addEventListener('click', () => {
    if (state.prolog.state === 'missing') showSetup(true);
    else restartProlog();
  });
  $('#setup-download').addEventListener('click', () => S.openExternal('https://www.swi-prolog.org/download/stable'));
  $('#setup-copy').addEventListener('click', async () => {
    await S.copy('brew install swi-prolog');
    $('#setup-copy').textContent = 'Copied ✓';
    setTimeout(() => { $('#setup-copy').textContent = 'Copy'; }, 1500);
  });
  $('#setup-retry').addEventListener('click', async () => {
    $('#setup-note').textContent = 'Looking for swipl…';
    const ok = await S.prolog.start();
    $('#setup-note').textContent = ok ? '' : 'Still not found. If you just installed it, try “Locate swipl…”.';
  });
  $('#setup-locate').addEventListener('click', async () => {
    const ok = await S.prolog.choose();
    if (ok) $('#setup-note').textContent = '';
  });
  $('#setup-later').addEventListener('click', () => showSetup(false));
  $('#output').addEventListener('mouseup', () => {
    if (!window.getSelection().toString()) $('#query').focus();
  });

  // console input
  const q = $('#query');
  q.addEventListener('keydown', async (e) => {
    const empty = q.value.trim() === '';
    if (state.inflight > 0) {
      if (e.key === 'Enter') {
        e.preventDefault();
        const text = q.value;
        q.value = '';
        print(text + '\n', 'echo');
        S.prolog.input(text);
      }
      return;
    }
    if (state.hasMore && empty) {
      if (e.key === ';' || e.key === ' ' || e.key === 'n' || e.key === 'Tab') { e.preventDefault(); nextAnswer(); return; }
      if (e.key === '.' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); finishQuery(); return; }
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const text = q.value;
      q.value = '';
      runQuery(text);
    } else if (e.key === 'ArrowUp') {
      if (!state.history.length) return;
      e.preventDefault();
      state.historyIdx = state.historyIdx < 0 ? state.history.length - 1 : Math.max(0, state.historyIdx - 1);
      q.value = state.history[state.historyIdx];
      setTimeout(() => q.setSelectionRange(q.value.length, q.value.length), 0);
    } else if (e.key === 'ArrowDown') {
      if (state.historyIdx < 0) return;
      e.preventDefault();
      state.historyIdx++;
      if (state.historyIdx >= state.history.length) { state.historyIdx = -1; q.value = ''; } else q.value = state.history[state.historyIdx];
    } else if (e.key === 'Escape') {
      q.value = '';
      state.editor.focus();
    }
  });

  // resizers
  makeResizer($('#resize-side'), (e) => {
    const w = Math.max(160, Math.min(520, e.clientX));
    document.documentElement.style.setProperty('--side-w', w + 'px');
    state.settings.sideWidth = w;
  }, () => saveSetting({ sideWidth: state.settings.sideWidth }));
  makeResizer($('#resize-console'), (e) => {
    const h = Math.max(90, Math.min(window.innerHeight - 160, window.innerHeight - e.clientY - 24));
    document.documentElement.style.setProperty('--console-h', h + 'px');
    state.settings.consoleHeight = h;
  }, () => saveSetting({ consoleHeight: state.settings.consoleHeight }));

  // menu
  S.onMenu(async (action, arg) => {
    const ed = state.editor;
    const inConsole = document.activeElement === $('#query');
    switch (action) {
      case 'new': newUntitled(); break;
      case 'open': openFileDialog(); break;
      case 'openFolder': openFolder(); break;
      case 'openPath': openPath(arg); break;
      case 'save': saveTab(); break;
      case 'saveAs': saveTab(state.active, true); break;
      case 'closeTab': closeTab(); break;
      case 'find': ed.focus(); ed.trigger('menu', 'actions.find'); break;
      case 'replace': ed.focus(); ed.trigger('menu', 'editor.action.startFindReplaceAction'); break;
      case 'comment': if (!inConsole) ed.trigger('menu', 'editor.action.commentLine'); break;
      case 'format': ed.trigger('menu', 'editor.action.formatDocument'); break;
      case 'run': consultActive(); break;
      case 'runSelection': if (inConsole) runQuery(($('#query').value || '')); else runSelection(); break;
      case 'next': nextAnswer(); break;
      case 'stop': stopEverything(); break;
      case 'restart': restartProlog(); break;
      case 'toggleSidebar': {
        const hidden = !document.body.classList.contains('no-sidebar');
        document.body.classList.toggle('no-sidebar', hidden);
        saveSetting({ hideSidebar: hidden });
        break;
      }
      case 'toggleConsole': toggleConsole(); break;
      case 'focusConsole': showConsole(); $('#query').focus(); break;
      case 'clearConsole': clearConsole(); break;
      case 'fontBigger': setFont((state.settings.fontSize || 14) + 1); break;
      case 'fontSmaller': setFont((state.settings.fontSize || 14) - 1); break;
      case 'fontReset': setFont(14); break;
      case 'theme': state.settings.theme = arg; applyTheme(); break;
      case 'welcome': {
        if (state.active) toast('⌘R consult · Enter query · ; next · . done · ⌘. stop · ⌘Enter run selection', 5000);
        break;
      }
      case 'settings': toast('Settings: View ▸ Theme, View ▸ font size, Run ▸ Choose swipl Executable'); break;
      default: break;
    }
  });

  S.onRequestClose(async () => {
    const dirty = state.tabs.filter(isDirty);
    if (dirty.length) {
      const r = await S.dialog.confirm({
        message: `You have ${dirty.length} unsaved file${dirty.length > 1 ? 's' : ''}. Save before closing?`,
        detail: dirty.map((t) => t.name).join(', '),
        buttons: ['Save All', "Don't Save", 'Cancel'],
      });
      if (r === 2) return;
      if (r === 0) for (const t of dirty) if (!(await saveTab(t))) return;
    }
    S.confirmClose();
  });
}

function showSetup(show) {
  $('#setup').hidden = !show;
}
