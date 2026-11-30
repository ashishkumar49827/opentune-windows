// Electron main process (CommonJS entry; backend is ESM and loaded dynamically).
const { app, BrowserWindow, ipcMain, session, globalShortcut, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Stream URL cache: songs start fast because the URL is usually resolved before you press play.
const urlCache = new Map();
const TTL = 5 * 3600 * 1000;
function cachedStream(id) {
  const hit = urlCache.get(id);
  if (hit && Date.now() - hit.t < TTL) return hit.p;
  const p = backend().then((b) => b.streamUrl(id));
  urlCache.set(id, { t: Date.now(), p });
  p.catch(() => urlCache.delete(id));
  return p;
}
const storePath = () => path.join(app.getPath('userData'), 'opentune-data.json');
function readStore() { try { return JSON.parse(fs.readFileSync(storePath(), 'utf8')); } catch { return {}; } }

let ytm;
let win;

async function backend() {
  if (!ytm) ytm = await import('./src/ytm.js');
  return ytm;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1100, height: 720, minWidth: 800, minHeight: 560,
    backgroundColor: '#121212', title: 'OpenTune Windows',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

// googlevideo.com streams need a YouTube-like Origin/Referer for the <audio> tag.
function patchHeaders() {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.googlevideo.com/*'] },
    (details, cb) => {
      details.requestHeaders['Origin'] = 'https://music.youtube.com';
      details.requestHeaders['Referer'] = 'https://music.youtube.com/';
      cb({ requestHeaders: details.requestHeaders });
    });
}

function allowCors() {
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['*://*.googlevideo.com/*'] }, (d, cb) => {
    const h = d.responseHeaders; h['Access-Control-Allow-Origin'] = ['*']; cb({ responseHeaders: h });
  });
}

function wrap(fn) {
  return async (_e, ...args) => {
    try { return { ok: true, data: await fn(...args) }; }
    catch (e) { return { ok: false, error: e.message }; }
  };
}

app.whenReady().then(() => {
  patchHeaders();
  allowCors();
  ipcMain.handle('search', wrap(async (q) => (await backend()).search(q)));
  ipcMain.handle('suggest', wrap(async (q) => (await backend()).suggestions(q)));
  ipcMain.handle('stream', wrap(async (id) => cachedStream(id)));
  ipcMain.handle('prefetch', wrap(async (id) => { cachedStream(id).catch(() => {}); return true; }));
  ipcMain.handle('store:get', wrap(async () => readStore()));
  ipcMain.handle('store:set', wrap(async (data) => { fs.writeFileSync(storePath(), JSON.stringify(data)); return true; }));
  ipcMain.handle('clear-cache', wrap(async () => { urlCache.clear(); await session.defaultSession.clearCache(); return true; }));
  ipcMain.handle('related', wrap(async (id) => (await backend()).related(id)));
  ipcMain.handle('lyrics', wrap(async (t, a) => (await backend()).lyrics(t, a)));
  createWindow();
  // Media keys work even when the window is in the background.
  const send = (cmd) => win && win.webContents.send('media', cmd);
  globalShortcut.register('MediaPlayPause', () => send('toggle'));
  globalShortcut.register('MediaNextTrack', () => send('next'));
  globalShortcut.register('MediaPreviousTrack', () => send('prev'));
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
