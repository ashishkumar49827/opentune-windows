// YouTube Music backend: search, stream URL, lyrics. Uses youtubei.js (InnerTube).
// Same idea as the Android OpenTune app, which also talks to YouTube Music InnerTube.
import { Innertube, UniversalCache, Parser, YTNodes } from 'youtubei.js';
import { execFile } from 'node:child_process';

let ytPromise = null;
let credsPath = null;
let locale = { lang: 'en', location: 'IN' };
let accountName = '';
import fs from 'node:fs';
import path from 'node:path';

export function configure(opts) {
  if (opts.credsPath) credsPath = opts.credsPath;
  if (opts.lang) locale = { lang: opts.lang, location: opts.location || locale.location };
  ytPromise = null;
}

function yt() {
  if (!ytPromise) {
    ytPromise = (async () => {
      const y = await Innertube.create({ cache: new UniversalCache(false), generate_session_locally: true, lang: locale.lang, location: locale.location });
      y.session.on('update-credentials', ({ credentials }) => { try { if (credsPath) fs.writeFileSync(credsPath, JSON.stringify(credentials)); } catch { /* ignore */ } });
      if (credsPath && fs.existsSync(credsPath)) {
        try { await y.session.signIn(JSON.parse(fs.readFileSync(credsPath, 'utf8'))); } catch { /* signed out, ignore */ }
      }
      return y;
    })();
  }
  return ytPromise;
}

// ---- Google account sign-in (device code flow, BETA) ----
export async function signInStart(onCode) {
  const y = await yt();
  return new Promise((resolve, reject) => {
    y.session.once('auth-pending', (d) => onCode({ url: d.verification_url, code: d.user_code, expires: d.expires_in }));
    y.session.once('auth-error', (e) => reject(e));
    y.session.once('auth', () => resolve(true));
    y.session.signIn().catch(reject);
  });
}
export async function accountInfo() {
  const y = await yt();
  if (!y.session.logged_in) return { signedIn: false };
  try { const i = await y.account.getInfo(); const a = i.contents?.contents?.[0]; return { signedIn: true, name: a?.account_name?.text || a?.account_name || 'Signed in' }; }
  catch { return { signedIn: true, name: 'Signed in' }; }
}
export async function signOut() {
  const y = await yt();
  try { await y.session.signOut(); } catch { /* ignore */ }
  try { if (credsPath) fs.unlinkSync(credsPath); } catch { /* ignore */ }
  ytPromise = null; return true;
}
export async function library() {
  const y = await yt();
  if (!y.session.logged_in) throw new Error('Sign in first in Settings > Account.');
  const lib = await y.music.getLibrary();
  const items = (lib.contents || []).map(mapAny).filter((x) => x.id);
  return [{ title: 'Your YouTube Music library', items }];
}

const txt = (x) => (x && (x.text ?? (typeof x === 'string' ? x : ''))) || '';

function mapSong(s) {
  const thumbs = s.thumbnail?.contents || s.thumbnails || [];
  return {
    id: s.id || s.video_id,
    title: txt(s.title) || s.name || '',
    artist: (s.artists || s.authors || []).map((a) => a.name).filter(Boolean).join(', ') || txt(s.author) || '',
    album: s.album?.name || '',
    duration: s.duration?.seconds || 0,
    thumb: thumbs.length ? thumbs[thumbs.length - 1].url.replace(/=w\d+-h\d+/, '=w400-h400') : '',
  };
}

function thumbOf(x) {
  const t = x.thumbnail?.contents || x.thumbnail || x.thumbnails || [];
  const a = Array.isArray(t) ? t : [];
  const u = a.length ? a[a.length - 1].url : '';
  return u.replace(/=w\d+-h\d+/, '=w400-h400');
}
// Generic card for albums, artists, playlists, songs (works for search rows and home cards).
function mapAny(it) {
  const type = it.item_type || (it.type === 'MusicTwoRowItem' ? (it.endpoint?.payload?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType || '') : '');
  const id = it.id || it.video_id || it.endpoint?.payload?.browseId || it.endpoint?.payload?.videoId || '';
  let kind = String(type).toLowerCase();
  if (/album/.test(kind)) kind = 'album'; else if (/artist/.test(kind)) kind = 'artist'; else if (/playlist/.test(kind)) kind = 'playlist';
  else if (/song|video/.test(kind) || it.video_id) kind = 'song';
  else if (/^MPRE/.test(id)) kind = 'album'; else if (/^UC/.test(id)) kind = 'artist'; else if (/^(VL|PL|RDCLAK|OLAK)/.test(id)) kind = 'playlist'; else kind = 'song';
  return {
    kind, id,
    title: txt(it.title) || it.name || '',
    sub: txt(it.subtitle) || (it.artists || it.authors || []).map((a) => a.name).filter(Boolean).join(', ') || it.year || '',
    artist: (it.artists || it.authors || []).map((a) => a.name).filter(Boolean).join(', ') || txt(it.author) || '',
    duration: it.duration?.seconds || 0, album: it.album?.name || '', thumb: thumbOf(it),
  };
}

export async function searchType(query, type) {
  const y = await yt();
  const res = await y.music.search(query, { type });
  const list = res[type + 's']?.contents || res.contents?.[0]?.contents || [];
  return list.map(mapAny).filter((x) => x.id);
}

export async function home() {
  const y = await yt();
  const h = await y.music.getHomeFeed();
  return (h.sections || []).filter((s) => s.contents?.length).map((s) => ({
    title: txt(s.header?.title) || 'For you',
    kicker: txt(s.header?.strapline) || '',
    items: s.contents.map(mapAny).filter((x) => x.id).slice(0, 20),
  }));
}

function shelves(parsed) {
  const secs = parsed.contents_memo?.getType(YTNodes.MusicCarouselShelf) || [];
  return secs.filter((s) => s.contents?.length).map((s) => ({
    title: txt(s.header?.title) || '',
    items: s.contents.map((it) => (it.button_text ? { kind: 'mood', id: JSON.stringify(it.endpoint?.payload || {}), title: it.button_text, sub: '', thumb: '' } : mapAny(it))).filter((x) => x.id).slice(0, 40),
  })).filter((s) => s.items.length && !/episodes/i.test(s.title));
}

export async function explore() {
  const y = await yt();
  const r = await y.actions.execute('/browse', { browseId: 'FEmusic_explore', client: 'YTMUSIC' });
  return shelves(Parser.parseResponse(r.data));
}

export async function mood(payloadJson) {
  const y = await yt();
  const ep = JSON.parse(payloadJson);
  const r = await y.actions.execute('/browse', { browseId: ep.browseId, params: ep.params, client: 'YTMUSIC' });
  return shelves(Parser.parseResponse(r.data));
}

export async function album(id) {
  const y = await yt();
  const a = await y.music.getAlbum(id);
  const thumb = thumbOf(a.header || {});
  const songs = (a.contents || []).filter((s) => s.id).map((s) => ({ ...mapSong(s), thumb: mapSong(s).thumb || thumb, album: txt(a.header?.title) }));
  return { title: txt(a.header?.title), sub: txt(a.header?.subtitle), thumb, songs };
}

export async function playlist(id) {
  const y = await yt();
  const pl = await y.music.getPlaylist(id);
  const songs = (pl.items || []).filter((s) => s.id).map(mapSong);
  return { title: txt(pl.header?.title), sub: txt(pl.header?.subtitle), thumb: thumbOf(pl.header || {}), songs };
}

export async function artist(id) {
  const y = await yt();
  const a = await y.music.getArtist(id);
  const sections = (a.sections || []).filter((s) => s.contents?.length).map((s) => ({
    title: txt(s.header?.title) || txt(s.title) || '',
    items: s.contents.map(mapAny).filter((x) => x.id).slice(0, 20),
  }));
  return { title: txt(a.header?.title) || a.header?.name || '', thumb: thumbOf(a.header || {}), sections };
}

export async function search(query) {
  const y = await yt();
  const res = await y.music.search(query, { type: 'song' });
  const list = res.songs?.contents || res.contents?.[0]?.contents || [];
  return list.filter((s) => s.id || s.video_id).map(mapSong);
}

export async function suggestions(query) {
  const y = await yt();
  const res = await y.music.getSearchSuggestions(query);
  const out = [];
  for (const sec of res) for (const it of sec.contents || []) {
    const t = it.suggestion?.text || it.text;
    if (t) out.push(t);
  }
  return out.slice(0, 8);
}

export async function related(videoId) {
  const y = await yt();
  const up = await y.music.getUpNext(videoId);
  return (up.contents || []).filter((s) => s.video_id).map((s) => ({
    id: s.video_id, title: txt(s.title), artist: txt(s.artists?.map?.((a) => a.name).join(', ')) || txt(s.author) || '',
    album: '', duration: s.duration?.seconds || 0, thumb: s.thumbnail?.[s.thumbnail.length - 1]?.url || '',
  }));
}

function ytdlpUrl(videoId) {
  return new Promise((resolve, reject) => {
    const bundled = process.resourcesPath ? path.join(process.resourcesPath, 'yt-dlp.exe') : '';
    const bin = bundled && fs.existsSync(bundled) ? bundled : 'yt-dlp';
    execFile(bin, ['--no-warnings', '--no-playlist', '-f', 'bestaudio[ext=m4a]/bestaudio', '-g', `https://music.youtube.com/watch?v=${videoId}`],
      { timeout: 30000 }, (err, stdout) => {
        if (err) return reject(err);
        const u = stdout.trim().split('\n')[0];
        u ? resolve(u) : reject(new Error('yt-dlp returned nothing'));
      });
  });
}

// Try several InnerTube clients, then fall back to yt-dlp if the user has it installed.
let preferred = '';
export function setPreferred(v) { preferred = v || ''; }
export async function streamUrl(videoId, quality = 'best', exclude = []) {
  const y = await yt();
  const errors = [];
  if (preferred === 'yt-dlp' && !exclude.includes('yt-dlp')) {
    try { return { url: await ytdlpUrl(videoId), via: 'yt-dlp', mime: 'audio/mp4' }; } catch (e) { errors.push('yt-dlp: ' + String(e.message).slice(0, 80)); }
  }
  const order = ['ANDROID_VR', 'IOS', 'TV', 'ANDROID', 'YTMUSIC', 'WEB'];
  if (order.includes(preferred)) order.unshift(...order.splice(order.indexOf(preferred), 1));
  for (const client of order) {
    if (exclude.includes(client)) continue;
    try {
      const info = await y.getBasicInfo(videoId, { client });
      const f = info.chooseFormat({ type: 'audio', quality: quality === 'low' ? 'bestefficiency' : 'best' });
      const url = f.url || (await f.decipher(y.session.player));
      if (url) return { url, via: client, mime: f.mime_type };
    } catch (e) { errors.push(`${client}: ${e.message}`); }
  }
  if (!exclude.includes('yt-dlp')) {
    try { return { url: await ytdlpUrl(videoId), via: 'yt-dlp', mime: 'audio/mp4' }; }
    catch (e) { errors.push(`yt-dlp: ${String(e.message).replace(/\s+/g, ' ').slice(0, 120)}`); }
  }
  if (!exclude.includes('piped')) {
    for (const base of ['https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.private.coffee']) {
      try {
        const r = await fetch(`${base}/streams/${videoId}`, { signal: AbortSignal.timeout(8000) });
        if (!r.ok) { errors.push(`piped ${new URL(base).host}: HTTP ${r.status}`); continue; }
        const j = await r.json();
        const a = (j.audioStreams || []).filter((s) => s.url && !/webm/.test(s.mimeType || '')).sort((x, z) => z.bitrate - x.bitrate)[0] || (j.audioStreams || [])[0];
        if (a) return { url: a.url, via: 'piped', mime: a.mimeType || 'audio/mp4' };
      } catch (e) { errors.push(`piped: ${String(e.message).slice(0, 40)}`); }
    }
  }
  throw new Error('Could not get a stream. ' + errors.join(' | '));
}

// Lyrics: lrclib (synced) first, then a looser lrclib search, then lyrics.ovh (plain text).
export async function lyrics(title, artist) {
  const UA = { 'User-Agent': 'opentune-windows/0.4 (github.com/ashishkumar49827)' };
  const clean = title.replace(/\(.*?\)|\[.*?\]/g, '').trim();
  const a1 = artist.split(',')[0].trim();
  const tries = [
    `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`,
    `https://lrclib.net/api/search?track_name=${encodeURIComponent(clean)}&artist_name=${encodeURIComponent(a1)}`,
    `https://lrclib.net/api/search?q=${encodeURIComponent(clean + ' ' + a1)}`,
  ];
  for (const u of tries) {
    try {
      const r = await fetch(u, { headers: UA }); if (!r.ok) continue;
      const arr = await r.json();
      const hit = arr.find((x) => x.syncedLyrics) || arr.find((x) => x.plainLyrics);
      if (hit) return { synced: hit.syncedLyrics || '', plain: hit.plainLyrics || '', source: 'lrclib' };
    } catch { /* next */ }
  }
  try {
    const r = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(a1)}/${encodeURIComponent(clean)}`, { headers: UA });
    if (r.ok) { const d = await r.json(); if (d.lyrics) return { synced: '', plain: d.lyrics, source: 'lyrics.ovh' }; }
  } catch { /* none */ }
  return null;
}
