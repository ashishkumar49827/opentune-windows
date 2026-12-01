// Moxilist (OpenTune Windows) renderer: Material 3 style UI, player, settings. GPL-3.0-or-later.
import qrcode from './qr.js';
const UPI_ID = 'ashishbaxb576@upi', UPI_URL = 'upi://pay?pa=ashishbaxb576@upi&pn=Ashish%20Kumar';
const $ = (id) => document.getElementById(id);
const audio = $('audio');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// ---------- icons (inline SVG, no emoji) ----------
const IC = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 5.2v13.6a.8.8 0 0 1-1.25.66L8 12.66v6.14a1 1 0 0 1-2 0V5.2a1 1 0 0 1 2 0v6.14l8.75-6.8A.8.8 0 0 1 18 5.2z"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5.2v13.6a.8.8 0 0 0 1.25.66L16 12.66v6.14a1 1 0 0 0 2 0V5.2a1 1 0 0 0-2 0v6.14L7.25 4.54A.8.8 0 0 0 6 5.2z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  repeat1: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><text x="12" y="15" font-size="8" fill="currentColor" stroke="none" text-anchor="middle" font-family="sans-serif">1</text></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  heartOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="9" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
  expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7.5"/><line x1="21" y1="21" x2="16.7" y2="16.7"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8 2.5 10.6a1 1 0 0 0 .65 1.77H5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-7.63h1.85a1 1 0 0 0 .65-1.77z"/></svg>',
  library: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="8" y1="4" x2="8" y2="20"/><line x1="3" y1="9" x2="8" y2="9"/><line x1="3" y1="14" x2="8" y2="14"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="9" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="5" y2="6"/><line x1="3" y1="12" x2="5" y2="12"/><line x1="3" y1="18" x2="5" y2="18"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><polygon points="16 8 14 14 8 16 10 10 16 8"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  eq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="5" y1="4" x2="5" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="19" y1="4" x2="19" y2="20"/><circle cx="5" cy="14" r="2.2" fill="currentColor"/><circle cx="12" cy="8" r="2.2" fill="currentColor"/><circle cx="19" cy="15" r="2.2" fill="currentColor"/></svg>',
  crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 5 8 12 15 19"/></svg>',
};
const ic = (n) => IC[n] || '';
const setIc = (el, n) => { el.innerHTML = ic(n); };
document.querySelectorAll('[data-ic]').forEach((el) => setIc(el, el.dataset.ic));
const status = (m) => { $('status').textContent = m || ''; };

// ---------- persistent data + settings ----------
const DEFAULTS = {
  theme: 'dark', accent: '#e5383b', dynamicColor: false, fontSize: 14, showQueue: false,
  normalize: false, skipSilence: false, tempo: 1, pitchLock: true, autoRelated: true,
  rememberQueue: true, volume: 1, audioQuality: 'high', eqOn: false, eq: [0, 0, 0, 0, 0], fade: 0, discordOn: false, discordId: '', lang: 'en', region: 'IN', saveHistory: true, mediaKeys: true, lyricsAuto: true,
};
let data = { settings: { ...DEFAULTS }, liked: [], history: [], playlists: {}, downloads: {}, stats: { plays: {}, seconds: 0, artists: {} }, queue: [], idx: -1 };
async function load() {
  const r = await window.api.storeGet();
  if (r.ok && r.data && r.data.settings) data = { ...data, ...r.data, settings: { ...DEFAULTS, ...r.data.settings } };
  if (!data.settings.uiv2) { data.settings.uiv2 = true; data.settings.accent = '#ef4f4f'; if (data.settings.theme === 'black') data.settings.theme = 'dark'; }
  // v0.9 Sonic-style red theme: fixed red accent (dynamic cover color stays available in Settings)
  if (!data.settings.uiv3) { data.settings.uiv3 = true; data.settings.accent = '#e5383b'; data.settings.dynamicColor = false; }
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => window.api.storeSet(data), 400); if (typeof renderSide === 'function' && document.getElementById('sidepl')) renderSide(); }
function saveNow() { clearTimeout(saveT); window.api.storeSet(data); if (typeof renderSide === 'function' && document.getElementById('sidepl')) renderSide(); }
window.addEventListener('pagehide', () => window.api.storeSet(data));
document.addEventListener('visibilitychange', () => { if (document.hidden) window.api.storeSet(data); });
const S = () => data.settings;

function applyTheme(accentOverride) {
  document.body.className = (S().theme === 'system'
    ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : S().theme) + (S().showQueue ? ' showq' : '');
  const a = accentOverride || S().accent;
  document.documentElement.style.setProperty('--accent', a);
  document.documentElement.style.setProperty('--fs', S().fontSize + 'px');
  document.documentElement.style.setProperty('--onacc', document.body.classList.contains('light') ? '#fff' : '#1c1b1f');
}

// ---------- audio graph (normalize / skip silence) ----------
let ctx, gain, comp, analyser, eqNodes = [], graphReady = false;
function ensureGraph() {
  if (graphReady) return;
  ctx = new AudioContext();
  const src = ctx.createMediaElementSource(audio);
  comp = ctx.createDynamicsCompressor(); gain = ctx.createGain(); analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  eqNodes = [60, 230, 910, 3600, 14000].map((f) => { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = 1; return b; });
  src.connect(eqNodes[0]); eqNodes.reduce((p, n) => { p.connect(n); return n; }); eqNodes[4].connect(comp); comp.connect(gain); gain.connect(analyser); analyser.connect(ctx.destination);
  graphReady = true; applyAudio();
}
function applyAudio() {
  audio.playbackRate = S().tempo; audio.preservesPitch = S().pitchLock;
  audio.volume = S().volume; $('vol').value = S().volume;
  if (!graphReady) return;
  eqNodes.forEach((n, i) => (n.gain.value = S().eqOn ? S().eq[i] : 0));
  if (S().normalize) { comp.threshold.value = -30; comp.ratio.value = 6; gain.gain.value = 1.4; }
  else { comp.threshold.value = 0; comp.ratio.value = 1; gain.gain.value = 1; }
}
let silentFor = 0;
setInterval(() => {
  if (!S().skipSilence || !graphReady || audio.paused || !audio.duration) return;
  const buf = new Uint8Array(analyser.fftSize); analyser.getByteTimeDomainData(buf);
  let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
  silentFor = peak < 2 ? silentFor + 0.1 : 0;
  if (silentFor > 0.6 && audio.duration - audio.currentTime > 1) { audio.currentTime += 0.5; }
}, 100);

// ---------- queue + playback ----------
let queue = [], idx = -1, lrc = [], shuffle = false, repeat = 'off';
const liked = () => new Set(data.liked.map((s) => s.id));

function qrow(s, i) {
  const d = document.createElement('div'); d.className = 'qr' + (i === idx ? ' now' : '');
  d.innerHTML = `<img src="${esc(s.thumb || '')}"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span>${i === idx ? '<span class="np">Now playing</span>' : ''}</div><small>${s.duration ? fmt(s.duration) : ''}</small>`;
  d.onclick = () => playAt(i); return d;
}
function renderQueue() {
  $('queue').innerHTML = ''; $('fq').innerHTML = '';
  const up = Math.max(0, queue.length - idx - 1);
  
  queue.forEach((s, i) => { $('queue').appendChild(qrow(s, i)); if (i > idx || idx < 0) $('fq').appendChild(qrow(s, i)); });
  if (S().rememberQueue) { data.queue = queue; data.idx = idx; save(); }
}

let playToken = 0;
let crossToken = -1, loadingFlow = false, useDirect = false;
// loading state: a spinning ring around the play/pause buttons instead of a text message
function setLoading(on) { loadingFlow = on; ['play', 'fplay'].forEach((id) => $(id).classList.toggle('loading', on)); }
function ghostOut(secs) {
  if (audio.paused || !audio.src || !audio.currentTime) return;
  const g = new Audio(audio.src); g.currentTime = audio.currentTime; g.volume = audio.volume;
  const v0 = audio.volume, t0 = Date.now();
  g.play().catch(() => {});
  const iv = setInterval(() => { const k = (Date.now() - t0) / (secs * 1000); if (k >= 1) { clearInterval(iv); g.pause(); g.src = ''; } else g.volume = Math.max(0, v0 * (1 - k)); }, 80);
}
function discordUpdate(s) {
  if (!S().discordOn || !S().discordId) return;
  window.api.discord(S().discordId, s ? { title: s.title, artist: s.artist, startedAt: Date.now() - Math.floor(audio.currentTime * 1000) } : null);
}
async function playAt(i, cross) {
  if (i < 0 || i >= queue.length) return;
  if (cross && S().fade) ghostOut(Math.min(S().fade, 12));
  const token = ++playToken; setLoading(true);
  idx = i; const s = queue[i]; renderQueue(); updateMeta(s);
  // history is written right away (not after playback starts) and saved without the usual delay, so closing the app never loses it
  if (S().saveHistory) { data.history = [s, ...data.history.filter((x) => x.id !== s.id)].slice(0, 200); saveNow(); }
  let url = data.downloads[s.id];
  if (!url) {
    const r = useDirect ? await window.api.streamDirect(s.id, S().audioQuality === 'low' ? 'low' : 'best') : await window.api.stream(s.id, S().audioQuality === 'low' ? 'low' : 'best');
    if (token !== playToken) return;
    if (!r.ok) { setLoading(false); status(r.error.slice(0, 200)); return; }
    url = r.data.url;
  }
  ensureGraph(); if (ctx.state === 'suspended') ctx.resume();
  audio.src = url; applyAudio();
  let ok = false, perr = '';
  const tryPlay = async () => { for (let k = 0; k < 3; k++) { try { await audio.play(); return ''; } catch (e) { if (e.name !== 'AbortError' || token !== playToken) return e.message; await new Promise((r) => setTimeout(r, 300)); } } return 'interrupted 3x'; };
  { const e1 = await tryPlay(); if (token !== playToken) return; if (!e1) { ok = true; status(''); } else perr = 'proxy play: ' + e1; }
  if (!ok && token === playToken) {
    const d = await window.api.streamDirect(s.id, QUAL());
    if (token === playToken && d.ok) {
      audio.src = d.data.url;
      { const e2 = await tryPlay(); if (token !== playToken) return; if (!e2) { ok = true; useDirect = true; status(''); } else perr += ' | direct(' + d.data.via + ') play: ' + e2; }
    } else if (!d.ok) perr += ' | direct: ' + d.error;
  }
  if (token === playToken) setLoading(false);
  if (!ok && token === playToken) { status('Could not play this song. See details.'); diagnose(perr); }
  data.stats.plays[s.id] = (data.stats.plays[s.id] || 0) + 1;
  { const days = (data.stats.days = data.stats.days || []); const t = new Date().toDateString(); if (!days.includes(t)) { days.push(t); if (days.length > 400) days.shift(); } }
  s.artist.split(', ').filter(Boolean).forEach((n) => (data.stats.artists[n] = (data.stats.artists[n] || 0) + 1));
  fadeIn(); discordUpdate(s);
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, artwork: s.thumb ? [{ src: s.thumb }] : [] });
  if (S().lyricsAuto) loadLyrics(s);
  if (S().dynamicColor) dynColor(s.thumb);
  // warm up the next song so it starts instantly
  if (queue[i + 1]) window.api.prefetch(queue[i + 1].id, S().audioQuality === 'low' ? 'low' : 'best');
  if (i >= queue.length - 1 && S().autoRelated) autoQueue(s);
}
function updateMeta(s) {
  $('ptitle').textContent = s.title; $('partist').textContent = s.artist; $('cover').src = s.thumb || ''; $('bigcover').src = s.thumb || ''; $('full').style.setProperty('--art', s.thumb ? `url("${s.thumb}")` : 'none');
  { const m = s.title.match(/^(.*?)\s*([(\[].*|\s-\s.*)$/); const main = m && m[1] ? m[1] : s.title, sfx = m && m[1] ? m[2].replace(/^\s-\s/, '(').replace(/^\(?(.*?)\)?$/, '($1)') : '';
    $('ftitle').textContent = main; $('fartist').innerHTML = (sfx ? `<span class="sfx">${esc(sfx)}</span><span class="dot"> • </span>` : '') + `<span class="art">${esc(s.artist)}</span>`; } $('qual').textContent = S().audioQuality === 'low' ? 'DATA SAVER' : 'HD • HIGH QUALITY'; setIc($('flike'), liked().has(s.id) ? 'heartOn' : 'heart'); $('flike').className = liked().has(s.id) ? 'on' : '';
  setIc($('like'), liked().has(s.id) ? 'heartOn' : 'heart'); $('like').className = liked().has(s.id) ? 'on' : '';
}
async function autoQueue(s) {
  const r = await window.api.related(s.id);
  if (r.ok) { const have = new Set(queue.map((x) => x.id)); queue.push(...r.data.filter((x) => !have.has(x.id)).slice(0, 12)); renderQueue(); }
}
function playList(list, start = 0) { queue = [...list]; idx = -1; playAt(start); }
function nextIndex() {
  if (repeat === 'one') return idx;
  if (shuffle && queue.length > 1) { let n; do { n = Math.floor(Math.random() * queue.length); } while (n === idx); return n; }
  if (idx + 1 >= queue.length) return repeat === 'all' ? 0 : idx + 1;
  return idx + 1;
}

// Dynamic color from artwork
function dynColor(url) {
  if (!url) return;
  const img = new Image(); img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 16, 16);
      const d = g.getImageData(0, 0, 16, 16).data; let best = null, bs = -1;
      for (let i = 0; i < d.length; i += 4) {
        const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
        const sat = (mx - mn) / (mx || 1), l = mx / 255; const sc = sat * (l > 0.4 ? 1 : 0.3);
        if (sc > bs) { bs = sc; best = [r, gg, b]; }
      }
      if (best) { const mix = best.map((v) => Math.round(v * 0.6 + 255 * 0.4)); applyTheme(`rgb(${mix})`); }
    } catch { /* tainted canvas: keep accent */ }
  };
  img.src = url;
}

function parseLrc(t) { return t.split('\n').map((l) => { const m = l.match(/^\[(\d+):(\d+\.?\d*)\](.*)/); return m ? { t: +m[1] * 60 + +m[2], x: m[3].trim() } : null; }).filter(Boolean); }
async function loadLyrics(s) {
  lrc = []; $('lyrics').textContent = 'Loading lyrics...';
  const r = await window.api.lyrics(s.title, s.artist);
  if (!r.ok || !r.data) { $('lyl').textContent = 'LYRICS'; $('lyrics').textContent = 'No lyrics found for this song'; return; }
  $('lyl').textContent = r.data.synced ? 'LYRICS • SYNCED' : 'LYRICS';
  if (r.data.synced) { lrc = parseLrc(r.data.synced); $('lyrics').innerHTML = lrc.map((l, i) => `<div data-i="${i}">${esc(l.x) || '&nbsp;'}</div>`).join(''); }
  else $('lyrics').textContent = (r.data.plain || 'No lyrics found for this song').split('\n').slice(0, 40).join('\n');
}

// ---------- UI pieces ----------
const QUAL = () => (S().audioQuality === 'low' ? 'low' : 'best');
const toast = (m) => { status(m); setTimeout(() => status(''), 2500); };

function modal(html, onMount) {
  const m = document.createElement('div');
  m.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:50;display:flex;align-items:center;justify-content:center';
  m.innerHTML = `<div style="background:var(--surf);border-radius:24px;padding:20px;min-width:300px;max-width:420px;max-height:70vh;overflow:auto">${html}</div>`;
  m.onclick = (e) => { if (e.target === m) m.remove(); };
  document.body.appendChild(m); onMount(m.firstChild, () => m.remove()); return m;
}

function songMenu(s) {
  const dl = !!data.downloads[s.id];
  modal(`<b>${esc(s.title)}</b><div class="hint" style="margin-bottom:10px">${esc(s.artist)}</div>
    <div class="row" data-m="next" style="cursor:pointer">Play next</div>
    <div class="row" data-m="queue" style="cursor:pointer">Add to queue</div>
    <div class="row" data-m="pl" style="cursor:pointer">Add to playlist</div>
    <div class="row" data-m="dl" style="cursor:pointer">${dl ? 'Remove download' : 'Download for offline'}</div>
    <div class="row" data-m="radio" style="cursor:pointer">Start radio</div>`, (box, close) => {
    box.querySelectorAll('[data-m]').forEach((el) => (el.onclick = async () => {
      const k = el.dataset.m; close();
      if (k === 'next') { queue.splice(idx + 1, 0, s); renderQueue(); toast('Will play next'); }
      else if (k === 'queue') { queue.push(s); renderQueue(); toast('Added to queue'); }
      else if (k === 'pl') addToPlaylistDialog(s);
      else if (k === 'dl') toggleDownload(s);
      else if (k === 'radio') { playList([s], 0); autoQueue(s); }
    }));
  });
}
async function toggleDownload(s) {
  if (data.downloads[s.id]) { await window.api.undownload(s.id); delete data.downloads[s.id]; save(); toast('Download removed'); if (current === 'library') go('library'); return; }
  status('Downloading: ' + s.title);
  const r = await window.api.download(s.id, QUAL());
  if (!r.ok) { status(r.error.slice(0, 150)); return; }
  data.downloads[s.id] = r.data; data.downloadMeta = data.downloadMeta || {}; data.downloadMeta[s.id] = s; save(); toast('Downloaded, plays offline now');
}
function addToPlaylistDialog(s) {
  const names = Object.keys(data.playlists);
  modal(`<b>Add to playlist</b>${names.map((n) => `<div class="row" data-n="${esc(n)}" style="cursor:pointer">${esc(n)} <small>${data.playlists[n].length}</small></div>`).join('')}
    <div class="row"><input type="text" id="npl" placeholder="New playlist name"><button class="chip" id="mk">Create</button></div>`, (box, close) => {
    box.querySelectorAll('[data-n]').forEach((el) => (el.onclick = () => { const n = el.dataset.n; if (!data.playlists[n].some((x) => x.id === s.id)) data.playlists[n].push(s); save(); close(); toast('Added to ' + n); }));
    box.querySelector('#mk').onclick = () => { const n = box.querySelector('#npl').value.trim(); if (!n) return; data.playlists[n] = data.playlists[n] || []; data.playlists[n].push(s); save(); close(); toast('Playlist created: ' + n); };
  });
}

function songRow(s, list, i, opts = {}) {
  const d = document.createElement('div'); d.className = 'song' + (queue[idx]?.id === s.id ? ' playing' : '');
  d.innerHTML = `<img src="${esc(s.thumb)}"><div class="t"><b>${esc(s.title)}</b><span>${data.downloads[s.id] ? '⬇ ' : ''}${esc(s.artist)}${s.album ? ' • ' + esc(s.album) : ''}</span></div><small>${s.duration ? fmt(s.duration) : ''}</small><button class="act" data-a="l" title="Like">${liked().has(s.id) ? '♥' : '♡'}</button><button class="act" data-a="m" title="More">⋯</button>${opts.remove ? '<button class="act" data-a="x" title="Hatao">✕</button>' : ''}`;
  d.onmouseenter = () => window.api.prefetch(s.id, QUAL());
  d.onclick = (e) => {
    const a = e.target.dataset.a;
    if (a === 'm') songMenu(s);
    else if (a === 'l') { toggleLike(s); e.target.textContent = liked().has(s.id) ? '♥' : '♡'; }
    else if (a === 'x') { opts.remove(s); }
    else { playList(list, i); if (!opts.noAuto) autoQueue(s); }
  };
  return d;
}
function toggleLike(s) {
  if (liked().has(s.id)) data.liked = data.liked.filter((x) => x.id !== s.id); else data.liked.unshift(s);
  save(); if (queue[idx]?.id === s.id) updateMeta(s);
}
function list(el, items, opts) { items.forEach((s, i) => el.appendChild(songRow(s, items, i, opts))); if (!items.length) el.innerHTML = '<p class="hint">Nothing here yet.</p>'; }

function card(x) {
  const c = document.createElement('div'); c.className = 'card';
  c.innerHTML = x.kind === 'mood' ? `<div style="aspect-ratio:2;border-radius:16px;background:var(--surf2);display:flex;align-items:center;justify-content:center;font-weight:700;padding:8px;text-align:center">${esc(x.title)}</div>` : `<img src="${esc(x.thumb)}" style="${x.kind === 'artist' ? 'border-radius:50%' : ''}">${x.kind === 'mood' ? '' : `<b>${esc(x.title)}</b><span>${esc(x.sub || x.artist || '')}</span>`}`;
  c.onclick = () => { if (x.kind === 'mood') openMood(x); else if (x.kind === 'song') { playList([x], 0); autoQueue(x); } else openDetail(x.kind, x.id); };
  return c;
}
function grid(items) { const g = document.createElement('div'); g.className = 'grid'; items.forEach((x) => g.appendChild(card(x))); return g; }

async function openDetail(kind, id) {
  current = 'detail'; const el = $('page'); el.innerHTML = '<p class="hint">Loading...</p>';
  const back = '<button class="chip" id="back">← Back</button>';
  if (kind === 'artist') {
    const r = await window.api.artist(id);
    if (!r.ok) { el.innerHTML = back + `<p class="hint">Error: ${esc(r.error)}</p>`; $('back').onclick = () => go(lastPage); return; }
    el.innerHTML = back + `<h2>${esc(r.data.title)}</h2>`; $('back').onclick = () => go(lastPage);
    r.data.sections.forEach((s) => { el.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`);
      if (s.items.every((x) => x.kind === 'song')) { const box = document.createElement('div'); el.appendChild(box); list(box, s.items); } else el.appendChild(grid(s.items)); });
  } else {
    const r = await (kind === 'album' ? window.api.album(id) : window.api.playlist(id));
    if (!r.ok) { el.innerHTML = back + `<p class="hint">Error: ${esc(r.error)}</p>`; $('back').onclick = () => go(lastPage); return; }
    const d = r.data;
    el.innerHTML = back + `<div style="display:flex;gap:20px;margin:16px 0"><img src="${esc(d.thumb)}" style="width:160px;height:160px;border-radius:16px"><div><h2 style="margin:0">${esc(d.title)}</h2><div class="hint">${esc(d.sub)}</div><div class="chips" style="margin-top:14px"><button class="chip on" id="pa">▶ Play all</button><button class="chip" id="ps">🔀 Shuffle</button><button class="chip" id="pq">＋ Queue</button><button class="chip" id="pd">⬇ Download all</button></div></div></div><div id="dl"></div>`;
    $('back').onclick = () => go(lastPage); list($('dl'), d.songs, { noAuto: true });
    $('pa').onclick = () => playList(d.songs, 0);
    $('ps').onclick = () => { shuffle = true; $('shuffle').className = 'on'; playList(d.songs, Math.floor(Math.random() * d.songs.length)); };
    $('pq').onclick = () => { queue.push(...d.songs); renderQueue(); toast('Added to queue'); };
    $('pd').onclick = async () => { for (const s of d.songs) { if (!data.downloads[s.id]) await toggleDownload(s); } };
  }
}

async function openMood(x) {
  current = 'detail'; const el = $('page'); el.innerHTML = '<p class="hint">Loading...</p>';
  const r = await window.api.mood(x.id);
  el.innerHTML = '<button class="chip" id="back">← Back</button><h2>' + esc(x.title) + '</h2>'; $('back').onclick = () => go(lastPage);
  if (!r.ok) { el.insertAdjacentHTML('beforeend', `<p class="hint">Error: ${esc(r.error)}</p>`); return; }
  r.data.forEach((s) => { el.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`); el.appendChild(grid(s.items)); });
}

// ---------- pages ----------
let lastPage = 'home';
const pages = {
  async explore(el) {
    el.innerHTML = '<h2>Explore</h2><p class="hint">Loading...</p>';
    const r = await window.api.explore(); if (current !== 'explore') return;
    el.innerHTML = '<h2>Explore</h2>';
    if (!r.ok) { el.insertAdjacentHTML('beforeend', `<p class="hint">Error: ${esc(r.error)}</p>`); return; }
    r.data.forEach((s) => {
      el.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`);
      if (s.items.every((x) => x.kind === 'song')) { const box = document.createElement('div'); el.appendChild(box); list(box, s.items); }
      else if (s.items[0].kind === 'mood') { const g = grid(s.items); g.style.gridTemplateColumns = 'repeat(auto-fill,minmax(150px,1fr))'; el.appendChild(g); }
      else el.appendChild(grid(s.items));
    });
  },
  async home(el) {
    const hr = new Date().getHours(); const greet = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
    el.innerHTML = `<div class="hdr"><h1>${greet}</h1><div class="btns"><div class="sp">${ic('search')}<input id="hsearch" placeholder="Search songs, artists, albums..." autocomplete="off"></div><button class="rb" id="hbell" title="Notifications">${ic('bell')}</button><button class="rb av" id="hprof" title="Account">${ic('user')}</button></div></div>`;
    const hh = el.querySelector('.hdr h1'); const gt = setInterval(() => { if (current !== 'home' || !hh.isConnected) return clearInterval(gt); const h = new Date().getHours(); hh.textContent = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'; }, 60000);
    $('hsearch').onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const q = e.target.value; go('search'); $('q').value = q; doSearch(q); } };
    $('hbell').onclick = () => toast('No new notifications');
    $('hprof').onclick = () => modal(`<b>Account</b><div class="row" data-m="in" style="cursor:pointer">Sign in (YouTube Music, beta)</div><div class="row" data-m="set" style="cursor:pointer">Settings</div>`, (b, close) => { b.querySelectorAll('[data-m]').forEach((r) => (r.onclick = () => { close(); go('settings'); })); });
    const known = new Map(); [...data.history, ...data.liked, ...Object.values(data.playlists).flat()].forEach((s) => known.set(s.id, s));
    const top = Object.entries(data.stats.plays).sort((a, b) => b[1] - a[1]).map(([id]) => known.get(id)).filter(Boolean);
    const pool = [...top, ...data.history.filter((s) => !top.includes(s))];
    const plays = (s) => (data.stats.plays[s.id] ? data.stats.plays[s.id] + ' plays' : '');
    const sub = (s) => esc([s.artist, plays(s)].filter(Boolean).join(' • '));
    if (pool.length) {
      const f = pool[0];
      const tags = [f.artist, data.stats.plays[f.id] ? data.stats.plays[f.id] + ' plays' : '', f.album].filter(Boolean).join(' • ').toUpperCase();
      el.insertAdjacentHTML('beforeend', `<div class="hero"><img class="heroimg" src="${esc(f.thumb)}"><div class="herotxt"><h2>${esc(f.title.replace(/\s*[(\[].*$/, '') || f.title)}</h2><div class="herotags">${esc(tags)}</div><div class="bb"><button class="pbtn" id="fpl">${ic('play')}Play</button><button class="sbtn" id="fsh">${ic('shuffle')}Shuffle</button></div></div></div>
        <div class="sec"><h2>Speed Dial</h2><button class="seeall" id="sdall">See all →</button></div><div class="sdial" id="sdl"></div>
        <div class="hcols"><div><div class="sec"><h2>Quick Picks</h2><button class="seeall" id="qpall">More →</button></div><div id="qp"></div></div>
        <div><div class="sec"><h2>Recently Played</h2><button class="seeall" id="rpall">See all →</button></div><div class="rp" id="rp"></div>
        <div class="sec"><h2>Your Genres</h2></div><div class="gen" id="gen"></div></div></div>`);
      $('fpl').onclick = () => playList(pool, 0);
      $('fsh').onclick = () => { shuffle = true; $('shuffle').className = 'on'; playList(pool, Math.floor(Math.random() * pool.length)); };
      $('sdall').onclick = $('rpall').onclick = $('qpall').onclick = () => openLib('history');
      pool.slice(0, 5).forEach((s, i) => { const d = document.createElement('div'); d.innerHTML = `<img src="${esc(s.thumb)}"><b>${esc(s.title)}</b><small>${esc(plays(s) || s.artist)}</small>`; d.onclick = () => playList(pool, i); $('sdl').appendChild(d); });
      const qs = data.history.slice(0, 5);
      qs.forEach((s, i) => { const d = document.createElement('div'); d.className = 'qpr'; d.innerHTML = `<span class="rk">${String(i + 1).padStart(2, '0')}</span><img src="${esc(s.thumb)}"><div class="t"><b>${esc(s.title)}</b><span>${sub(s)}</span></div>`; d.onclick = () => { playList(qs, i); autoQueue(s); }; $('qp').appendChild(d); });
      const rec = data.history.slice(0, 5);
      rec.forEach((s, i) => { const d = document.createElement('div'); d.innerHTML = `<img src="${esc(s.thumb)}"><b>${esc(s.title)}</b>`; d.onclick = () => playList(rec, i); $('rp').appendChild(d); });
    } else el.insertAdjacentHTML('beforeend', `<div class="hero"><div class="herotxt"><h2>Moxilist</h2><div class="herotags">PLAY SOME SONGS TO FILL YOUR HOME</div><div class="bb"><button class="pbtn" id="fpl">${ic('search')}Search music</button></div></div></div><div class="sec"><h2>Your Genres</h2></div><div class="gen" id="gen"></div>`), ($('fpl').onclick = () => go('search'));
    $('gen').innerHTML = ['Phonk', 'Baile Funk', 'Slowed', 'Trap', 'Drill', 'Ambient', 'Bollywood', 'Punjabi'].map((q) => `<button class="pill" data-q="${esc(q)}">${esc(q)}</button>`).join('');
    $('gen').querySelectorAll('.pill').forEach((b) => (b.onclick = () => { go('search'); $('q').value = b.dataset.q + ' songs'; doSearch(b.dataset.q + ' songs'); }));
    el.insertAdjacentHTML('beforeend', '<div id="feed"><p class="hint">Loading music for you...</p></div>');
    const r = await window.api.home(); if (current !== 'home') return;
    const feed = $('feed'); feed.innerHTML = '';
    if (!r.ok || !r.data.length) { feed.innerHTML = '<p class="hint">Could not load the home feed. Try Search.</p>'; return; }
    r.data.forEach((s) => { feed.insertAdjacentHTML('beforeend', `<div class="sec"><h2>${esc(s.title)}</h2></div>${s.kicker ? `<div class="kick">${esc(s.kicker)}</div>` : ''}`); const sh = grid(s.items); sh.className = 'shelf'; feed.appendChild(sh); });
  },
  search(el) {
    el.innerHTML = '<div class="searchbar"><input id="q" placeholder="Search songs, artists, albums or playlists..." autocomplete="off"><div id="sugg"></div></div><div class="chips" id="stabs" style="margin-top:12px">' + ['song:Songs', 'album:Albums', 'artist:Artists', 'playlist:Playlists'].map((t) => { const [k, n] = t.split(':'); return `<button class="chip ${lastSearch.type === k ? 'on' : ''}" data-t="${k}">${n}</button>`; }).join('') + '</div><div id="results"></div>';
    const q = $('q'); let t; q.focus();
    q.onkeydown = (e) => { if (e.key === 'Enter') { $('sugg').innerHTML = ''; doSearch(q.value); } };
    $('stabs').querySelectorAll('.chip').forEach((c) => (c.onclick = () => { lastSearch.type = c.dataset.t; $('stabs').querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); if (q.value.trim()) doSearch(q.value); }));
    q.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
      if (q.value.length < 2) { $('sugg').innerHTML = ''; return; }
      const r = await window.api.suggest(q.value); if (!r.ok) return;
      $('sugg').innerHTML = r.data.map((x) => `<div>${esc(x)}</div>`).join('');
      $('sugg').querySelectorAll('div').forEach((d) => (d.onclick = () => { q.value = d.textContent; $('sugg').innerHTML = ''; doSearch(q.value); }));
    }, 150); };
    if (lastSearch.q) { q.value = lastSearch.q; renderResults(); }
  },
  library(el) {
    el.innerHTML = '<h2>Library</h2><div class="chips"><button class="chip on" data-t="liked">Liked</button><button class="chip" data-t="playlists">Playlists</button><button class="chip" data-t="downloads">Downloads</button><button class="chip" data-t="history">History</button><button class="chip" data-t="queue">Queue</button><button class="chip" data-t="stats">Stats</button><button class="chip" data-t="yt">YouTube (beta)</button></div><div id="lib"></div>';
    const show = (t) => { el.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.t === t));
      const box = $('lib'); box.innerHTML = '';
      if (t === 'liked') list(box, data.liked);
      else if (t === 'history') list(box, data.history);
      else if (t === 'queue') list(box, queue);
      else if (t === 'stats') statsView(box);
      else if (t === 'yt') { box.innerHTML = '<p class="hint">Loading...</p>'; window.api.library().then((r) => { box.innerHTML = ''; if (!r.ok) { box.innerHTML = `<p class="hint">${esc(r.error)}</p>`; return; } r.data.forEach((s) => { box.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`); box.appendChild(s.items.length ? grid(s.items) : Object.assign(document.createElement('p'), { className: 'hint', textContent: 'Your library is empty.' })); }); }); }
      else if (t === 'downloads') list(box, Object.keys(data.downloads).map((id) => (data.downloadMeta || {})[id]).filter(Boolean));
      else playlistsView(box); };
    el.querySelectorAll('.chip').forEach((c) => (c.onclick = () => show(c.dataset.t))); show(libTab);
  },
  settings: renderSettings,
};
let libTab = 'liked';
function statsView(box) {
  const st = data.stats; const plays = Object.entries(st.plays).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const meta = {}; [...data.history, ...data.liked, ...queue].forEach((s) => (meta[s.id] = s));
  const artists = Object.entries(st.artists).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const mins = Math.round(st.seconds / 60);
  box.innerHTML = `<div class="setgroup"><div class="row"><div>Total listening<small>in this app</small></div><div><b>${mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min'}</b></div></div>
    <div class="row"><div>Songs played<small>unique</small></div><div><b>${Object.keys(st.plays).length}</b></div></div>
    <div class="row"><div>Liked songs</div><div><b>${data.liked.length}</b></div></div></div><h2 style="font-size:17px">Top songs</h2><div id="topl"></div><h2 style="font-size:17px">Top artists</h2>${artists.map(([n, c]) => `<div class="row"><div>${esc(n)}</div><div>${c} plays</div></div>`).join('') || '<p class="hint">No data yet.</p>'}`;
  const tl = plays.map(([id]) => meta[id]).filter(Boolean); list($('topl'), tl);
  if (!tl.length) $('topl').innerHTML = '<p class="hint">Play some songs and they will show up here.</p>';
}
function playlistsView(box) {
  const names = Object.keys(data.playlists);
  box.innerHTML = `<div class="row"><input type="text" id="npl2" placeholder="New playlist name"><button class="chip on" id="mk2">＋ Create</button></div>
  <div class="row"><input type="text" id="ytpl" placeholder="YouTube / YouTube Music playlist link or ID"><button class="chip on" id="ytimp">Import</button><button class="chip" id="fimp">Import from file</button></div>`;
  box.querySelector('#ytimp').onclick = async () => {
    const raw = box.querySelector('#ytpl').value.trim(); if (!raw) return toast('Enter a playlist link');
    const m = raw.match(/[?&]list=([\w-]+)/); const id = m ? m[1] : raw;
    if (!/^[\w-]{10,}$/.test(id)) return toast('This link does not look valid');
    toast('Importing...');
    const r = await window.api.playlist(id); if (!r.ok) return toast('Import failed: ' + r.error.slice(0, 80));
    if (!r.data.songs.length) return toast('No songs found in this playlist (it may be private)');
    let name = r.data.title || 'Imported'; while (data.playlists[name]) name += ' (2)';
    data.playlists[name] = r.data.songs; save(); toast(r.data.songs.length + ' songs imported'); playlistsView(box);
  };
  box.querySelector('#fimp').onclick = async () => {
    const r = await window.api.restore(); if (!r.ok || !r.data) return;
    try { const d = JSON.parse(r.data); if (!d.opentunePlaylist || !Array.isArray(d.songs)) throw 0; let name = d.name || 'Imported'; while (data.playlists[name]) name += ' (2)';
      data.playlists[name] = d.songs.filter((s) => s && s.id && s.title).map((s) => ({ id: s.id, title: s.title, artist: s.artist || '', thumb: s.thumb || '', duration: s.duration })); save(); toast('Playlist imported'); playlistsView(box); }
    catch { toast('This playlist file is not valid'); }
  };
  box.querySelector('#mk2').onclick = () => { const n = box.querySelector('#npl2').value.trim(); if (n && !data.playlists[n]) { data.playlists[n] = []; save(); playlistsView(box); } };
  names.forEach((n) => {
    const d = document.createElement('div'); d.innerHTML = `<h2 style="font-size:17px">${esc(n)} <small class="hint">${data.playlists[n].length} songs</small> <button class="chip" data-a="p">▶</button> <button class="chip" data-a="x">Export</button> <button class="chip" data-a="r">Rename</button> <button class="chip" data-a="d">Delete</button></h2>`;
    const inner = document.createElement('div'); list(inner, data.playlists[n], { remove: (s) => { data.playlists[n] = data.playlists[n].filter((x) => x.id !== s.id); save(); playlistsView(box); } });
    d.appendChild(inner); box.appendChild(d);
    d.querySelector('[data-a=p]').onclick = () => data.playlists[n].length && playList(data.playlists[n], 0);
    d.querySelector('[data-a=x]').onclick = async () => {
      const r = await window.api.saveFile(n.replace(/[^\w -]/g, '_') + '.opentune-playlist.json', JSON.stringify({ opentunePlaylist: 1, name: n, songs: data.playlists[n], links: data.playlists[n].map((s) => 'https://music.youtube.com/watch?v=' + s.id) }, null, 1));
      toast(r.ok && r.data ? 'Playlist exported' : 'Export canceled');
    };
    d.querySelector('[data-a=d]').onclick = () => { delete data.playlists[n]; save(); playlistsView(box); };
    d.querySelector('[data-a=r]').onclick = () => modal(`<b>New name</b><div class="row"><input type="text" id="rn" value="${esc(n)}"><button class="chip on" id="rk">OK</button></div>`, (b, close) => {
      b.querySelector('#rk').onclick = () => { const nn = b.querySelector('#rn').value.trim(); if (nn && !data.playlists[nn]) { data.playlists[nn] = data.playlists[n]; delete data.playlists[n]; save(); close(); playlistsView(box); } }; });
  });
}
let lastSearch = { q: '', type: 'song', items: [] };
function renderResults() {
  const box = $('results'); if (!box) return; box.innerHTML = '';
  if (lastSearch.type === 'song') list(box, lastSearch.items); else box.appendChild(grid(lastSearch.items));
  if (!lastSearch.items.length) box.innerHTML = '<p class="hint">Nothing found.</p>';
}
async function doSearch(q) {
  q = q.trim(); if (!q) return; const box = $('results'); box.innerHTML = '<p class="hint">Searching...</p>';
  const r = lastSearch.type === 'song' ? await window.api.search(q) : await window.api.searchType(q, lastSearch.type);
  if (!r.ok) { box.innerHTML = `<p class="hint">Error: ${esc(r.error)}</p>`; return; }
  lastSearch.q = q; lastSearch.items = r.data; renderResults();
  if (lastSearch.type === 'song') r.data.slice(0, 3).forEach((s) => window.api.prefetch(s.id, QUAL()));
}
let current = 'home';
function go(p) { current = p; if (p !== 'detail') lastPage = p; document.querySelectorAll('#side [data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === p)); pages[p]($('page')); $('content').scrollTop = 0; }

// ---------- sleep timer ----------
let sleepT = null, sleepEnd = 0;
function setSleep(min) {
  clearTimeout(sleepT); sleepT = null; sleepEnd = 0;
  if (!min) { toast('Sleep timer off'); return; }
  sleepEnd = Date.now() + min * 60000;
  sleepT = setTimeout(() => { audio.pause(); sleepEnd = 0; toast('Sleep timer: music stopped'); }, min * 60000);
  toast(`Music will stop in ${min} minutes`);
}

// ---------- settings page ----------
function renderSettings(el) {
  const row = (title, sub, control) => `<div class="row"><div>${title}<small>${sub || ''}</small></div><div>${control}</div></div>`;
  const sw = (k) => `<input type="checkbox" class="sw" data-k="${k}" ${S()[k] ? 'checked' : ''}>`;
  const colors = ['#d0bcff', '#9ccc65', '#ffb4ab', '#80cbc4', '#ffcc80', '#90caf9', '#f48fb1', '#ffffff'];
  const bands = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
  el.innerHTML = `<h2>Settings</h2>
  <div class="setgroup"><h4>Appearance</h4>
    ${row('Theme', 'Dark, Light, Pure black or System', `<select data-k="theme">${['dark', 'light', 'black', 'system'].map((t) => `<option ${S().theme === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${row('Dynamic color', 'App colors follow the song cover', sw('dynamicColor'))}
    ${row('Accent color', 'Used when Dynamic color is off', `<div class="swatches">${colors.map((c) => `<span data-c="${c}" style="background:${c}" class="${S().accent === c ? 'on' : ''}"></span>`).join('')}</div>`)}
    ${row('Font size', S().fontSize + ' px', `<input type="range" min="12" max="20" data-k="fontSize" value="${S().fontSize}">`)}
    ${row('Queue panel', 'Show the queue panel on the side', sw('showQueue'))}
  </div>
  <div class="setgroup"><h4>Player and audio</h4>
    ${row('Audio quality', 'High: best quality. Low: uses less data', `<select data-k="audioQuality">${['high', 'low'].map((t) => `<option ${S().audioQuality === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${row('Volume normalization', 'Keep the volume level the same across songs', sw('normalize'))}
    ${row('Skip silence', 'Skip silent parts in songs', sw('skipSilence'))}
    ${row('Tempo', S().tempo + 'x', `<input type="range" min="0.5" max="2" step="0.05" data-k="tempo" value="${S().tempo}">`)}
    ${row('Keep pitch when changing tempo', '', sw('pitchLock'))}
    ${row('Equalizer', 'Turn on to set 5 bands', sw('eqOn'))}
    ${bands.map((b, i) => row(b, S().eq[i] + ' dB', `<input type="range" min="-12" max="12" step="1" data-eq="${i}" value="${S().eq[i]}">`)).join('')}
    ${row('Crossfade', S().fade ? S().fade + ' sec: old song fades out while the next fades in' : 'Off', `<input type="range" min="0" max="12" step="1" data-k="fade" value="${S().fade}">`)}
    ${row('Auto queue', 'Add similar songs when the queue ends', sw('autoRelated'))}
    ${row('Lyrics', 'Find lyrics when a song starts', sw('lyricsAuto'))}
    ${row('Media keys', 'Keyboard play/next/previous keys (after restart)', sw('mediaKeys'))}
    ${row('Sleep timer', sleepEnd ? 'On' : 'Off', `<select id="sleepsel">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '60 min'], [120, '2 hours']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>`)}
  </div>
  <div class="setgroup"><h4>Account (beta)</h4>
    <div class="row"><div>YouTube Music account<small id="acctxt">Checking...</small></div><div><button class="chip" id="acbtn">...</button></div></div>
    <div class="row" id="acrow" style="display:none"><div id="accode"></div></div>
  </div>
  <div class="setgroup"><h4>Content</h4>
    ${row('Language', 'Language for search and home (no restart needed)', `<select data-k="lang">${[['en', 'English'], ['hi', 'Hindi'], ['pa', 'Punjabi'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['te', 'Telugu']].map(([v, n]) => `<option value="${v}" ${S().lang === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
    ${row('Region', 'Country for trending and charts', `<select data-k="region">${[['IN', 'India'], ['US', 'USA'], ['GB', 'UK'], ['PK', 'Pakistan'], ['BD', 'Bangladesh'], ['NP', 'Nepal'], ['AE', 'UAE']].map(([v, n]) => `<option value="${v}" ${S().region === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
  </div>
  <div class="setgroup"><h4>Privacy and storage</h4>
    ${row('Save listening history', '', sw('saveHistory'))}
    ${row('Remember queue', 'Keep the same queue after closing the app', sw('rememberQueue'))}
    ${row('Discord Rich Presence', 'Show what you are listening to on Discord. The Discord app must be open.', '<input type="checkbox" data-k="discordOn"' + (S().discordOn ? ' checked' : '') + '>')}
    ${row('Discord Application ID', 'Create a free app at discord.com/developers/applications (name it Moxilist) and paste its Application ID here', `<input type="text" data-k="discordId" value="${esc(S().discordId)}" placeholder="Application ID">`)}
    ${row('Clear history', data.history.length + ' songs', '<button class="chip" id="clrh">Clear</button>')}
    ${row('Clear cache', 'Clear stream links and image cache', '<button class="chip" id="clrc">Clear</button>')}
    ${row('Backup', 'Save likes, playlists, history and settings to one file', '<button class="chip" id="bk">Backup</button>')}
    ${row('Restore', 'Restore from a backup file', '<button class="chip" id="rs">Restore</button>')}
  </div>
  <div class="setgroup"><h4>Developers</h4>
    ${row('Ashish Kumar', 'Developer of Moxilist', '<button class="chip" id="gh">GitHub</button><button class="chip" id="ig" style="margin-left:8px">Instagram</button>')}
    ${row('Based on OpenTune by Arturo254', 'Free, open-source Android app (GPL-3.0). Not affiliated with YouTube or Google.', '<button class="chip" id="gh2">OpenTune</button>')}
  </div>
  <div class="setgroup"><h4>Community</h4>
    ${row('Support Moxilist', 'Enjoying Moxilist? Support the developer. Click the UPI ID to copy it or scan the QR code.', '')}
    <div class="row" id="upirow" style="cursor:pointer"><div>UPI ID<small>${UPI_ID} (tap to copy)</small></div><button class="chip" id="upicopy">Copy</button></div>
    <div class="row" style="justify-content:center"><canvas id="upiqr" width="220" height="220" style="background:#fff;border-radius:14px"></canvas></div>
    <div class="row" style="justify-content:center"><small>Scan with any UPI app to pay Ashish Kumar</small></div>
  </div>
  <div class="setgroup"><h4>About</h4>
    <div class="row"><div>Moxilist 0.8.2<small>GNU GPL v3 · Lyrics from LRCLIB</small></div></div>
  </div>`;
  el.querySelectorAll('[data-k]').forEach((c) => (c.onchange = c.oninput = () => {
    const k = c.dataset.k; S()[k] = c.type === 'checkbox' ? c.checked : c.type === 'range' ? +c.value : c.value;
    if (k === 'discordOn' || k === 'discordId') { if (S().discordOn && S().discordId && queue[idx] && !audio.paused) discordUpdate(queue[idx]); else window.api.discord(S().discordId, null); }
    if (k === 'lang' || k === 'region') window.api.setLocale(S().lang, S().region);
    save(); applyTheme(); applyAudio(); if (k === 'fontSize' || k === 'tempo' || k === 'fade') renderSettingsKeepScroll();
  }));
  el.querySelectorAll('[data-eq]').forEach((c) => (c.oninput = () => { S().eq[+c.dataset.eq] = +c.value; save(); applyAudio(); c.closest('.row').querySelector('small').textContent = c.value + ' dB'; }));
  el.querySelectorAll('[data-c]').forEach((s) => (s.onclick = () => { S().accent = s.dataset.c; save(); applyTheme(); renderSettings(el); }));
  const refreshAcct = async () => {
    const r = await window.api.authInfo(); const si = r.ok && r.data.signedIn;
    $('acctxt').textContent = si ? 'Signed in: ' + r.data.name : 'Not signed in. Your YouTube playlists will show in the Library tab after you sign in.';
    $('acbtn').textContent = si ? 'Sign out' : 'Sign in';
    $('acbtn').onclick = async () => {
      if (si) { await window.api.authOut(); toast('Signed out'); refreshAcct(); return; }
      $('acbtn').disabled = true; await window.api.authStart();
    };
  };
  refreshAcct();
  window.api.onAuthCode((c) => { const row = $('acrow'); if (!row) return; row.style.display = ''; $('accode').innerHTML = `Open <b>${esc(c.url)}</b> in your browser and enter this code: <b style="font-size:22px;letter-spacing:2px">${esc(c.code)}</b> <button class="chip" id="opg">Open page</button><small>Allow access with your Google account. This app never sees your password.</small>`; $('opg').onclick = () => window.api.openExternal(c.url); });
  window.api.onAuthDone((ok, err) => { toast(ok ? 'Signed in' : 'Sign in failed: ' + String(err || '').slice(0, 80)); if ($('acrow')) { $('acrow').style.display = 'none'; } refreshAcct(); if ($('acbtn')) $('acbtn').disabled = false; });
  $('sleepsel').onchange = (e) => setSleep(+e.target.value);
  $('clrh').onclick = () => { data.history = []; save(); renderSettings(el); };
  $('clrc').onclick = async () => { await window.api.clearCache(); toast('Cache cleared'); };
  $('bk').onclick = async () => { const r = await window.api.backup(JSON.stringify({ ...data, queue: [], downloads: {}, downloadMeta: {} }, null, 1)); toast(r.ok && r.data ? 'Backup saved' : 'Backup canceled'); };
  $('rs').onclick = async () => { const r = await window.api.restore(); if (!r.ok || !r.data) return; try { const d = JSON.parse(r.data); data = { ...data, ...d, settings: { ...DEFAULTS, ...d.settings }, downloads: data.downloads, downloadMeta: data.downloadMeta }; save(); applyTheme(); applyAudio(); toast('Restore complete'); renderSettings(el); } catch { toast('This backup file is not valid'); } };
  { const q = qrcode(0, 'M'); q.addData(UPI_URL); q.make(); const n = q.getModuleCount(), cv = $('upiqr'), c = cv.getContext('2d'), m = 4, cs = Math.floor(cv.width / (n + 2 * m)), off = Math.floor((cv.width - cs * n) / 2);
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(off + k * cs, off + r * cs, cs, cs); }
  $('upirow').onclick = async () => { try { await navigator.clipboard.writeText(UPI_ID); toast('UPI ID copied'); } catch { toast(UPI_ID); } };
  $('gh').onclick = () => window.api.openExternal('https://github.com/ashishkumar49827/opentune-windows');
  $('ig').onclick = () => window.api.openExternal('https://www.instagram.com/the_ashish0998');
  $('gh2').onclick = () => window.api.openExternal('https://github.com/Arturo254/OpenTune');
}
function renderSettingsKeepScroll() { const c = $('content'), y = c.scrollTop; renderSettings($('page')); c.scrollTop = y; }

// ---------- equalizer panel (player, right side) ----------
const EQ_BANDS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
function renderEq() {
  const p = $('eqpanel');
  p.innerHTML = `<div class="eqhead"><b>Equalizer</b><label class="eqsw"><input type="checkbox" id="eqon" ${S().eqOn ? 'checked' : ''}><span></span></label></div>
    <div class="eqbands ${S().eqOn ? '' : 'off'}">${EQ_BANDS.map((b, i) => `<div class="eqb"><small id="eqv${i}">${S().eq[i] > 0 ? '+' : ''}${S().eq[i]}</small><input type="range" orient="vertical" min="-12" max="12" step="1" data-b="${i}" value="${S().eq[i]}"><span>${b}</span></div>`).join('')}</div>
    <div class="eqfoot"><button id="eqreset">Reset</button></div>`;
  $('eqon').onchange = (e) => { S().eqOn = e.target.checked; save(); applyAudio(); p.querySelector('.eqbands').classList.toggle('off', !S().eqOn); };
  p.querySelectorAll('[data-b]').forEach((r) => (r.oninput = () => { const i = +r.dataset.b; S().eq[i] = +r.value; $('eqv' + i).textContent = (r.value > 0 ? '+' : '') + r.value; save(); applyAudio(); }));
  $('eqreset').onclick = () => { S().eq = [0, 0, 0, 0, 0]; save(); applyAudio(); renderEq(); };
}
$('eqbtn').onclick = (e) => { e.stopPropagation(); const p = $('eqpanel'); if (p.classList.toggle('hidden') === false) renderEq(); };
document.addEventListener('click', (e) => { const p = $('eqpanel'); if (!p.classList.contains('hidden') && !p.contains(e.target)) p.classList.add('hidden'); });

// ---------- wiring ----------
document.querySelectorAll('#side [data-page]').forEach((b) => (b.onclick = () => go(b.dataset.page)));
$('play').onclick = () => { if (loadingFlow) return; if (idx < 0 && queue.length) playAt(0); else (audio.paused ? audio.play() : audio.pause()); };
$('next').onclick = () => playAt(nextIndex());
$('prev').onclick = () => (audio.currentTime > 3 ? (audio.currentTime = 0) : playAt(idx - 1));
function openLib(tab) { go('library'); setTimeout(() => { const b = document.querySelector('#content .chips [data-t=' + tab + ']'); if (b) b.click(); }, 50); }
function renderSide() {
  const b = $('sidepl'); if (!b) return; b.innerHTML = '';
  const add = (icon, label, fn, sub) => { const x = document.createElement('button'); x.className = sub ? 'sub' : ''; x.innerHTML = (icon ? `<i>${ic(icon)}</i>` : '') + esc(label); x.onclick = fn; b.appendChild(x); };
  add('heart', 'Liked Songs', () => openLib('liked'));
  add('list', 'Playlists', () => openLib('playlists'));
  Object.keys(data.playlists).slice(0, 6).forEach((n) => add('', n, () => openLib('playlists'), true));
}
$('newpl').onclick = () => modal(`<b>New playlist</b><input id="npn" placeholder="Name" style="width:100%;margin:10px 0;padding:10px;border-radius:10px;border:0;background:var(--surf2);color:var(--text)"><button class="chip on" id="npk">Create</button>`, (b, close) => { b.querySelector('#npn').focus(); b.querySelector('#npk').onclick = () => { const n = b.querySelector('#npn').value.trim(); if (!n) return; data.playlists[n] = data.playlists[n] || []; save(); close(); toast('Playlist created: ' + n); openLib('playlists'); }; });
$('qbtn').onclick = () => { S().showQueue = !S().showQueue; save(); applyTheme(); };
$('mute').onclick = () => { audio.muted = !audio.muted; setIc($('mute'), audio.muted ? 'mute' : 'vol'); };
function syncFull() {
  setIc($('fplay'), audio.paused ? 'play' : 'pause'); $('fshuffle').className = shuffle ? 'on' : ''; $('frepeat').className = repeat === 'off' ? 'on0' : 'on'; setIc($('frepeat'), repeat === 'one' ? 'repeat1' : 'repeat');
  $('fvol').value = audio.volume; $('fvp').textContent = Math.round(audio.volume * 100) + '%';
  const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0; $('fseek').value = pct * 10; $('fseek').style.setProperty('--p', pct + '%'); $('fcur').textContent = fmt(audio.currentTime); $('fdur').textContent = fmt(audio.duration || 0);
}
$('fplay').onclick = () => $('play').click(); $('fprev').onclick = () => $('prev').click(); $('fnext').onclick = () => $('next').click();
$('fshuffle').onclick = () => { $('shuffle').click(); syncFull(); }; $('frepeat').onclick = () => { $('repeat').click(); syncFull(); };
$('flike').onclick = () => $('like').click(); $('fadd').onclick = () => { if (queue[idx]) addToPlaylistDialog(queue[idx]); };
$('fseek').oninput = (e) => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; };
$('fvol').oninput = (e) => { $('vol').value = e.target.value; $('vol').oninput({ target: $('vol') }); syncFull(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('full').classList.add('hidden'); });
$('shuffle').onclick = () => { shuffle = !shuffle; $('shuffle').className = shuffle ? 'on' : ''; };
$('repeat').onclick = () => { repeat = { off: 'all', all: 'one', one: 'off' }[repeat]; $('repeat').className = repeat === 'off' ? '' : 'on'; setIc($('repeat'), repeat === 'one' ? 'repeat1' : 'repeat'); };
$('like').onclick = () => { if (queue[idx]) toggleLike(queue[idx]); };
$('lyricsbtn').onclick = () => $('full').classList.toggle('hidden');
$('closefull').onclick = () => $('full').classList.add('hidden');
$('cover').onclick = $('ptitle').onclick = () => $('full').classList.toggle('hidden');
audio.onplay = () => { setIc($('play'), 'pause'); syncFull(); if (queue[idx]) discordUpdate(queue[idx]); };
audio.onpause = () => { setIc($('play'), 'play'); syncFull(); if (S().discordOn && S().discordId) window.api.discord(S().discordId, null); };
audio.onended = () => { const n = nextIndex(); if (n >= queue.length) return; playAt(n); };
let diagBusy = false;
function diagnose(extra) {
  if (diagBusy) return; diagBusy = true;
  (async () => {
    const song = queue[idx] ? queue[idx].title + ' (' + queue[idx].id + ')' : '';
    const pd = queue[idx] ? await window.api.proxyDiag(queue[idx].id) : null;
    const full = `Moxilist 0.9.1 | ${song}\n${pd && pd.ok ? pd.data : 'no proxy info'}\n${extra || ''}`;
    modal(`<b>Playback error</b><pre style="white-space:pre-wrap;user-select:text;font-size:12px;max-width:380px">${esc(full)}</pre><button class="chip on" id="cpy">Copy</button>`, (b) => { b.querySelector('#cpy').onclick = () => { navigator.clipboard.writeText(full); toast('Copied'); }; });
    diagBusy = false;
  })();
}
audio.onwaiting = () => { if (!audio.paused || loadingFlow) ['play', 'fplay'].forEach((id) => $(id).classList.add('loading')); };
audio.onplaying = () => { if (!loadingFlow) ['play', 'fplay'].forEach((id) => $(id).classList.remove('loading')); };
audio.onerror = () => { if (!loadingFlow) status('Audio error. Try the next song.'); };
let lastT = 0;
function fadeIn() { if (!graphReady || !S().fade) return; gain.gain.cancelScheduledValues(0); gain.gain.setValueAtTime(0.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(S().normalize ? 1.4 : 1, ctx.currentTime + Math.min(S().fade, 6)); }
audio.ontimeupdate = () => {
  if (audio.currentTime > lastT && audio.currentTime - lastT < 2) data.stats.seconds += audio.currentTime - lastT;
  lastT = audio.currentTime;
  if (S().fade && audio.duration && repeat !== 'one' && crossToken !== playToken && audio.duration - audio.currentTime <= S().fade && audio.duration - audio.currentTime > 0.3) {
    const n = nextIndex(); if (n < queue.length) { crossToken = playToken; playAt(n, true); }
  }
  $('cur').textContent = fmt(audio.currentTime); $('dur').textContent = fmt(audio.duration || 0);
  $('seek').value = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0; if (!$('full').classList.contains('hidden')) syncFull(); $('seek').style.setProperty('--p', (audio.duration ? (audio.currentTime / audio.duration) * 100 : 0) + '%');
  if (lrc.length) { let k = -1; lrc.forEach((l, i) => { if (l.t <= audio.currentTime) k = i; });
    document.querySelectorAll('#lyrics div').forEach((d, i) => { const on = i === k; if (on !== d.classList.contains('on')) { d.classList.toggle('on', on); if (on) d.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); }
};
$('seek').oninput = (e) => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; };
$('vol').oninput = (e) => { S().volume = +e.target.value; audio.volume = S().volume; save(); };
window.api.onMedia((c) => { if (!S().mediaKeys) return; if (c === 'toggle') $('play').click(); else if (c === 'next') $('next').click(); else if (c === 'prev') $('prev').click(); });
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('nexttrack', () => $('next').click());
  navigator.mediaSession.setActionHandler('previoustrack', () => $('prev').click());
}
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.code === 'Space') { e.preventDefault(); $('play').click(); }
  else if (e.code === 'ArrowRight' && e.ctrlKey) $('next').click(); else if (e.code === 'ArrowLeft' && e.ctrlKey) $('prev').click();
});

(async function init() {
  await load(); applyTheme(); applyAudio(); renderSide();
  if (S().rememberQueue && data.queue.length) { queue = data.queue; idx = data.idx; renderQueue(); if (queue[idx]) { updateMeta(queue[idx]); window.api.prefetch(queue[idx].id); } }
  go('home');
})();
