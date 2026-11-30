// YouTube Music backend: search, stream URL, lyrics. Uses youtubei.js (InnerTube).
// Same idea as the Android OpenTune app, which also talks to YouTube Music InnerTube.
import { Innertube, UniversalCache } from 'youtubei.js';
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
    thumb: thumbs.length ? thumbs[thumbs.length - 1].url : '',
  };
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
export async function streamUrl(videoId) {
  const y = await yt();
  const errors = [];
  for (const client of ['ANDROID_VR', 'IOS', 'TV', 'ANDROID', 'YTMUSIC', 'WEB']) {
    try {
      const info = await y.getBasicInfo(videoId, { client });
      const f = info.chooseFormat({ type: 'audio', quality: 'best' });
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
