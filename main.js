// Electron main process (CommonJS entry; backend is ESM and loaded dynamically).
const { app, BrowserWindow, ipcMain, session, globalShortcut, Menu, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Stream URL cache: songs start fast because the URL is usually resolved before you press play.
const urlCache = new Map();
const TTL = 5 * 3600 * 1000;
function cachedStream(id, quality = 'best') {
  if (process.env.OT_TEST_URL) return Promise.resolve({ url: process.env.OT_TEST_URL, via: 'WEB', mime: 'audio/mp4' });
  const key = id + quality;
  const hit = urlCache.get(key);
  if (hit && Date.now() - hit.t < TTL) return hit.p;
  const p = backend().then((b) => b.streamUrl(id, quality));
  urlCache.set(key, { t: Date.now(), p });
  p.catch(() => urlCache.delete(key));
  return p;
}
// Local stream proxy: the player loads http://127.0.0.1:PORT/s?id=..., and this fetches the real
// googlevideo URL with the right headers (User-Agent, Range) and adds CORS. This is what makes playback work
// from a home connection, where a direct <audio src> load of a googlevideo link often fails (403 / CORS).
const http = require('node:http');
const { Readable } = require('node:stream');
let proxyPort = 0;
const proxyLog = new Map();
const WEB_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const UAS = {
  ANDROID_VR: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
  IOS: 'com.google.ios.youtube/19.45.4 (iPhone16,2; U; CPU iOS 18_1_0 like Mac OS X;)',
  ANDROID: 'com.google.android.youtube/19.44.38 (Linux; U; Android 11) gzip',
};
async function openUpstream(id, q, range) {
  const excl = [];
  const errs = [];
  for (let n = 0; n < 5; n++) {
    let info;
    try { info = n === 0 ? await cachedStream(id, q) : await (await backend()).streamUrl(id, q, excl); }
    catch (e) { errs.push(e.message); break; }
    try {
      const r = await fetch(info.url, { headers: { 'User-Agent': UAS[info.via] || WEB_UA, Range: range || 'bytes=0-', Origin: 'https://music.youtube.com', Referer: 'https://music.youtube.com/' } });
      if (r.ok || r.status === 206) { if (n > 0) urlCache.set(id + q, { t: Date.now(), p: Promise.resolve(info) }); backend().then((b) => b.setPreferred && b.setPreferred(info.via)).catch(() => {}); return { r, info }; }
      errs.push(info.via + ' HTTP ' + r.status);
    } catch (e) { errs.push(info.via + ' ' + e.message); }
    excl.push(info.via); urlCache.delete(id + q);
  }
  throw new Error(errs.join(' | ') || 'no source');
}
function startProxy() {
  return new Promise((resolve) => {
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://x');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Range'); res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
      if (u.pathname !== '/s') { res.writeHead(404); return res.end(); }
      const pid = u.searchParams.get('id');
      try {
        proxyLog.set(pid, 'proxy reached, fetching sources...');
        const { r, info } = await openUpstream(pid, u.searchParams.get('q') || 'best', req.headers.range);
        proxyLog.set(pid, 'proxy ok via ' + info.via + ' HTTP ' + r.status + ' ' + (r.headers.get('content-type') || ''));
        const h = { 'Accept-Ranges': 'bytes', 'Content-Type': (r.headers.get('content-type') || 'audio/mp4') };
        for (const k of ['content-length', 'content-range']) if (r.headers.get(k)) h[k] = r.headers.get(k);
        res.writeHead(r.status, h);
        const body = Readable.fromWeb(r.body);
        res.on('close', () => body.destroy());
        body.on('error', () => res.destroy());
        body.pipe(res);
      } catch (e) { proxyLog.set(pid, 'ERROR: ' + e.message); res.writeHead(502); res.end(String(e.message)); }
    });
    srv.listen(0, '127.0.0.1', () => { proxyPort = srv.address().port; resolve(); });
  });
}
try { app.setPath('userData', path.join(app.getPath('appData'), 'OpenTune Windows')); } catch {}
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
    backgroundColor: '#121212', title: 'Moxilist',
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

app.whenReady().then(async () => {
  await startProxy();
  patchHeaders();
  allowCors();
  ipcMain.handle('search', wrap(async (q) => (await backend()).search(q)));
  ipcMain.handle('suggest', wrap(async (q) => (await backend()).suggestions(q)));
  ipcMain.handle('stream', wrap(async (id, q) => { const info = await cachedStream(id, q); return { url: `http://127.0.0.1:${proxyPort}/s?id=${encodeURIComponent(id)}&q=${q === 'low' ? 'low' : 'best'}`, via: info.via, mime: info.mime }; }));
  ipcMain.handle('stream-direct', wrap(async (id, q) => { const i = await cachedStream(id, q); return { url: i.url, via: i.via, mime: i.mime }; }));
  ipcMain.handle('proxy-diag', wrap(async (id) => `proxy port ${proxyPort}; ${proxyLog.get(id) || 'proxy was never called for this song'}`));
  ipcMain.handle('prefetch', wrap(async (id, q) => { (async () => { try { const { r } = await openUpstream(id, q || 'best', 'bytes=0-1'); try { await r.body?.cancel(); } catch {} } catch {} })(); return true; }));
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
    const { r } = await openUpstream(id, q || 'best', 'bytes=0-');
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
