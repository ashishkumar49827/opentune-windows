// Electron main process (CommonJS entry; backend is ESM and loaded dynamically).
const { app, BrowserWindow, ipcMain, session, globalShortcut, Menu, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Stream URL cache: songs start fast because the URL is usually resolved before you press play.
const urlCache = new Map();
const TTL = 5 * 3600 * 1000;
function cachedStream(id, quality = 'best') {
  const key = id + quality;
  const hit = urlCache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.p;
  const p = backend().then((b) => b.streamUrl(id, quality));
  urlCache.set(key, { t: Date.now(), p });
  p.catch(() => urlCache.delete(key));
  return p;
}
const storePath = () => path.join(app.getPath('userData'), 'opentune-data.json');
function readStore() { try { return JSON.parse(fs.readFileSync(storePath(), 'utf8')); } catch { return {}; } }

let ytm;
let win;

async function backend() {
  if (!ytm) {
    ytm = await import('./src/ytm.js');
    const s = readStore().settings || {};
    ytm.configure({ credsPath: path.join(app.getPath('userData'), 'yt-credentials.json'), lang: s.lang || 'en', location: s.region || 'IN' });
  }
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
  ipcMain.handle('stream', wrap(async (id, q) => cachedStream(id, q)));
  ipcMain.handle('prefetch', wrap(async (id, q) => { cachedStream(id, q).catch(() => {}); return true; }));
  ipcMain.handle('searchType', wrap(async (q, t) => (await backend()).searchType(q, t)));
  ipcMain.handle('auth:start', wrap(async () => {
    const b = await backend();
    b.signInStart((c) => win && win.webContents.send('auth-code', c)).then(() => win && win.webContents.send('auth-done', true)).catch((e) => win && win.webContents.send('auth-done', false, String(e.message || e)));
    return true;
  }));
  ipcMain.handle('auth:info', wrap(async () => (await backend()).accountInfo()));
  ipcMain.handle('auth:out', wrap(async () => (await backend()).signOut()));
  ipcMain.handle('library', wrap(async () => (await backend()).library()));
  ipcMain.handle('locale', wrap(async (lang, loc) => { const b = await backend(); b.configure({ lang, location: loc }); urlCache.clear(); return true; }));
  ipcMain.handle('explore', wrap(async () => (await backend()).explore()));
  ipcMain.handle('mood', wrap(async (p) => (await backend()).mood(p)));
  ipcMain.handle('home', wrap(async () => (await backend()).home()));
  ipcMain.handle('album', wrap(async (id) => (await backend()).album(id)));
  ipcMain.handle('playlist', wrap(async (id) => (await backend()).playlist(id)));
  ipcMain.handle('artist', wrap(async (id) => (await backend()).artist(id)));
  ipcMain.handle('download', wrap(async (id, q) => {
    const info = await cachedStream(id, q);
    const dir = path.join(app.getPath('userData'), 'downloads'); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, id + '.m4a');
    const r = await fetch(info.url, { headers: { Origin: 'https://music.youtube.com', Referer: 'https://music.youtube.com/', 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) throw new Error('Download fail: HTTP ' + r.status);
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    return require('node:url').pathToFileURL(file).href;
  }));
  ipcMain.handle('undownload', wrap(async (id) => { try { fs.unlinkSync(path.join(app.getPath('userData'), 'downloads', id + '.m4a')); } catch {} return true; }));
  ipcMain.handle('backup', wrap(async (json) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: 'opentune-backup.json', filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (r.canceled) return false; fs.writeFileSync(r.filePath, json); return r.filePath;
  }));
  ipcMain.handle('restore', wrap(async () => {
    const r = await dialog.showOpenDialog(win, { filters: [{ name: 'JSON', extensions: ['json'] }], properties: ['openFile'] });
    if (r.canceled) return null; return fs.readFileSync(r.filePaths[0], 'utf8');
  }));
  ipcMain.handle('save-file', wrap(async (name, content) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: name });
    if (r.canceled) return false; fs.writeFileSync(r.filePath, content); return r.filePath;
  }));
  ipcMain.handle('discord', wrap(async (id, track) => require('./src/discord.cjs').setPresence(String(id || '').trim(), track)));
  ipcMain.handle('open-external', wrap(async (u) => { if (/^https:\/\//.test(u)) await shell.openExternal(u); return true; }));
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
