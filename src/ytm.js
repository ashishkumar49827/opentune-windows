// YouTube Music backend: search, stream URL, lyrics. Uses youtubei.js (InnerTube).
// Same idea as the Android OpenTune app, which also talks to YouTube Music InnerTube.
import { Innertube, UniversalCache, Parser, YTNodes } from 'youtubei.js';
import { execFile } from 'node:child_process';

let ytPromise = null;
function yt() {
  if (!ytPromise) ytPromise = Innertube.create({ cache: new UniversalCache(false), generate_session_locally: true });
  return ytPromise;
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
    execFile('yt-dlp', ['-f', 'bestaudio[ext=m4a]/bestaudio', '-g', `https://music.youtube.com/watch?v=${videoId}`],
      { timeout: 30000 }, (err, stdout) => {
        if (err) return reject(err);
        const u = stdout.trim().split('\n')[0];
        u ? resolve(u) : reject(new Error('yt-dlp returned nothing'));
      });
  });
}

// Try several InnerTube clients, then fall back to yt-dlp if the user has it installed.
export async function streamUrl(videoId, quality = 'best') {
  const y = await yt();
  const errors = [];
  for (const client of ['ANDROID_VR', 'IOS', 'TV', 'ANDROID', 'YTMUSIC', 'WEB']) {
    try {
      const info = await y.getBasicInfo(videoId, { client });
      const f = info.chooseFormat({ type: 'audio', quality: quality === 'low' ? 'bestefficiency' : 'best' });
      const url = f.url || (await f.decipher(y.session.player));
      if (url) return { url, via: client, mime: f.mime_type };
    } catch (e) { errors.push(`${client}: ${e.message}`); }
  }
  try { return { url: await ytdlpUrl(videoId), via: 'yt-dlp', mime: 'audio/mp4' }; }
  catch (e) { errors.push(`yt-dlp: ${e.message}`); }
  throw new Error('Stream nahi mila. ' + errors.join(' | '));
}

// Synced lyrics from lrclib.net (free, no key).
export async function lyrics(title, artist) {
  const u = `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
  const r = await fetch(u, { headers: { 'User-Agent': 'opentune-windows/0.1 (github.com/ashishkumar49827)' } });
  if (!r.ok) return null;
  const arr = await r.json();
  const hit = arr.find((x) => x.syncedLyrics) || arr[0];
  return hit ? { synced: hit.syncedLyrics || '', plain: hit.plainLyrics || '' } : null;
}
