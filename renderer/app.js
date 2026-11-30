// Moxilist (OpenTune Windows) renderer: Material 3 style UI, player, settings. GPL-3.0-or-later.
import qrcode from './qr.js';
const UPI_ID = 'ashishbaxb576@upi', UPI_URL = 'upi://pay?pa=ashishbaxb576@upi&pn=Ashish%20Kumar';
const $ = (id) => document.getElementById(id);
const audio = $('audio');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const status = (m) => { $('status').textContent = m || ''; };

// ---------- persistent data + settings ----------
const DEFAULTS = {
  theme: 'dark', accent: '#ef4f4f', dynamicColor: true, fontSize: 14, showQueue: false,
  normalize: false, skipSilence: false, tempo: 1, pitchLock: true, autoRelated: true,
  rememberQueue: true, volume: 1, audioQuality: 'high', eqOn: false, eq: [0, 0, 0, 0, 0], fade: 0, discordOn: false, discordId: '', lang: 'en', region: 'IN', saveHistory: true, mediaKeys: true, lyricsAuto: true,
};
let data = { settings: { ...DEFAULTS }, liked: [], history: [], playlists: {}, downloads: {}, stats: { plays: {}, seconds: 0, artists: {} }, queue: [], idx: -1 };
async function load() {
  const r = await window.api.storeGet();
  if (r.ok && r.data && r.data.settings) data = { ...data, ...r.data, settings: { ...DEFAULTS, ...r.data.settings } };
  if (!data.settings.uiv2) { data.settings.uiv2 = true; data.settings.accent = '#ef4f4f'; if (data.settings.theme === 'black') data.settings.theme = 'dark'; }
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => window.api.storeSet(data), 400); if (typeof renderSide === 'function' && document.getElementById('sidepl')) renderSide(); }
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
  const token = ++playToken; loadingFlow = true;
  idx = i; const s = queue[i]; renderQueue(); updateMeta(s);
  status('Load ho raha hai...');
  let url = data.downloads[s.id];
  if (!url) {
    const r = useDirect ? await window.api.streamDirect(s.id, S().audioQuality === 'low' ? 'low' : 'best') : await window.api.stream(s.id, S().audioQuality === 'low' ? 'low' : 'best');
    if (token !== playToken) return;
    if (!r.ok) { loadingFlow = false; status(r.error.slice(0, 200)); return; }
    url = r.data.url;
  }
  ensureGraph(); if (ctx.state === 'suspended') ctx.resume();
  audio.src = url; applyAudio();
  let ok = false, perr = '';
  const tryPlay = async () => { for (let k = 0; k < 3; k++) { try { await audio.play(); return ''; } catch (e) { if (e.name !== 'AbortError' || token !== playToken) return e.message; await new Promise((r) => setTimeout(r, 300)); } } return 'interrupted 3x'; };
  { const e1 = await tryPlay(); if (token !== playToken) return; if (!e1) { ok = true; status(''); } else perr = 'proxy play: ' + e1; }
  if (!ok && token === playToken) {
    status('Proxy se nahi chala, direct try kar raha hoon...');
    const d = await window.api.streamDirect(s.id, QUAL());
    if (token === playToken && d.ok) {
      audio.src = d.data.url;
      { const e2 = await tryPlay(); if (token !== playToken) return; if (!e2) { ok = true; useDirect = true; status(''); } else perr += ' | direct(' + d.data.via + ') play: ' + e2; }
    } else if (!d.ok) perr += ' | direct: ' + d.error;
  }
  if (token === playToken) loadingFlow = false;
  if (!ok && token === playToken) { status('Play nahi hua. Details dekho.'); diagnose(perr); }
  data.stats.plays[s.id] = (data.stats.plays[s.id] || 0) + 1;
  { const days = (data.stats.days = data.stats.days || []); const t = new Date().toDateString(); if (!days.includes(t)) { days.push(t); if (days.length > 400) days.shift(); } }
  s.artist.split(', ').filter(Boolean).forEach((n) => (data.stats.artists[n] = (data.stats.artists[n] || 0) + 1));
  fadeIn(); discordUpdate(s);
  if (S().saveHistory) { data.history = [s, ...data.history.filter((x) => x.id !== s.id)].slice(0, 200); save(); }
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, artwork: s.thumb ? [{ src: s.thumb }] : [] });
  if (S().lyricsAuto) loadLyrics(s);
  if (S().dynamicColor) dynColor(s.thumb);
  // warm up the next song so it starts instantly
  if (queue[i + 1]) window.api.prefetch(queue[i + 1].id, S().audioQuality === 'low' ? 'low' : 'best');
  if (i >= queue.length - 1 && S().autoRelated) autoQueue(s);
}
function updateMeta(s) {
  $('ptitle').textContent = s.title; $('partist').textContent = s.artist; $('cover').src = s.thumb || ''; $('bigcover').src = s.thumb || '';
  $('ftitle').textContent = s.title; $('fartist').textContent = s.artist; $('qual').textContent = S().audioQuality === 'low' ? 'Data saver' : 'HD • Good Quality 146 kbps'; $('flike').textContent = liked().has(s.id) ? '♥' : '♡';
  $('like').textContent = liked().has(s.id) ? '♥' : '♡'; $('like').className = liked().has(s.id) ? 'on' : '';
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
  lrc = []; $('lyrics').textContent = '-';
  const r = await window.api.lyrics(s.title, s.artist);
  if (!r.ok || !r.data) { $('lyrics').textContent = 'Lyrics nahi mile'; return; }
  $('lyl').textContent = r.data.synced ? 'LYRICS • SYNCED' : 'LYRICS';
  if (r.data.synced) { lrc = parseLrc(r.data.synced); $('lyrics').innerHTML = lrc.map((l, i) => `<div data-i="${i}">${esc(l.x) || '&nbsp;'}</div>`).join(''); }
  else $('lyrics').textContent = r.data.plain || 'Lyrics nahi mile';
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
      if (k === 'next') { queue.splice(idx + 1, 0, s); renderQueue(); toast('Next me jud gaya'); }
      else if (k === 'queue') { queue.push(s); renderQueue(); toast('Queue me jud gaya'); }
      else if (k === 'pl') addToPlaylistDialog(s);
      else if (k === 'dl') toggleDownload(s);
      else if (k === 'radio') { playList([s], 0); autoQueue(s); }
    }));
  });
}
async function toggleDownload(s) {
  if (data.downloads[s.id]) { await window.api.undownload(s.id); delete data.downloads[s.id]; save(); toast('Download hata diya'); if (current === 'library') go('library'); return; }
  status('Download ho raha hai: ' + s.title);
  const r = await window.api.download(s.id, QUAL());
  if (!r.ok) { status(r.error.slice(0, 150)); return; }
  data.downloads[s.id] = r.data; data.downloadMeta = data.downloadMeta || {}; data.downloadMeta[s.id] = s; save(); toast('Download ho gaya, ab offline chalega');
}
function addToPlaylistDialog(s) {
  const names = Object.keys(data.playlists);
  modal(`<b>Playlist me jodo</b>${names.map((n) => `<div class="row" data-n="${esc(n)}" style="cursor:pointer">${esc(n)} <small>${data.playlists[n].length}</small></div>`).join('')}
    <div class="row"><input type="text" id="npl" placeholder="Nayi playlist ka naam"><button class="chip" id="mk">Banao</button></div>`, (box, close) => {
    box.querySelectorAll('[data-n]').forEach((el) => (el.onclick = () => { const n = el.dataset.n; if (!data.playlists[n].some((x) => x.id === s.id)) data.playlists[n].push(s); save(); close(); toast('Jud gaya: ' + n); }));
    box.querySelector('#mk').onclick = () => { const n = box.querySelector('#npl').value.trim(); if (!n) return; data.playlists[n] = data.playlists[n] || []; data.playlists[n].push(s); save(); close(); toast('Playlist ban gayi: ' + n); };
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
function list(el, items, opts) { items.forEach((s, i) => el.appendChild(songRow(s, items, i, opts))); if (!items.length) el.innerHTML = '<p class="hint">Yaha abhi kuch nahi hai.</p>'; }

function card(x) {
  const c = document.createElement('div'); c.className = 'card';
  c.innerHTML = x.kind === 'mood' ? `<div style="aspect-ratio:2;border-radius:16px;background:var(--surf2);display:flex;align-items:center;justify-content:center;font-weight:700;padding:8px;text-align:center">${esc(x.title)}</div>` : `<img src="${esc(x.thumb)}" style="${x.kind === 'artist' ? 'border-radius:50%' : ''}">${x.kind === 'mood' ? '' : `<b>${esc(x.title)}</b><span>${esc(x.sub || x.artist || '')}</span>`}`;
  c.onclick = () => { if (x.kind === 'mood') openMood(x); else if (x.kind === 'song') { playList([x], 0); autoQueue(x); } else openDetail(x.kind, x.id); };
  return c;
}
function grid(items) { const g = document.createElement('div'); g.className = 'grid'; items.forEach((x) => g.appendChild(card(x))); return g; }

async function openDetail(kind, id) {
  current = 'detail'; const el = $('page'); el.innerHTML = '<p class="hint">Load ho raha hai...</p>';
  const back = '<button class="chip" id="back">← Wapas</button>';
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
    $('pq').onclick = () => { queue.push(...d.songs); renderQueue(); toast('Queue me jude'); };
    $('pd').onclick = async () => { for (const s of d.songs) { if (!data.downloads[s.id]) await toggleDownload(s); } };
  }
}

async function openMood(x) {
  current = 'detail'; const el = $('page'); el.innerHTML = '<p class="hint">Load ho raha hai...</p>';
  const r = await window.api.mood(x.id);
  el.innerHTML = '<button class="chip" id="back">← Wapas</button><h2>' + esc(x.title) + '</h2>'; $('back').onclick = () => go(lastPage);
  if (!r.ok) { el.insertAdjacentHTML('beforeend', `<p class="hint">Error: ${esc(r.error)}</p>`); return; }
  r.data.forEach((s) => { el.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`); el.appendChild(grid(s.items)); });
}

// ---------- pages ----------
let lastPage = 'home';
const pages = {
  async explore(el) {
    el.innerHTML = '<h2>Explore</h2><p class="hint">Load ho raha hai...</p>';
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
    const hr = new Date().getHours(); const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const days = (data.stats.days = data.stats.days || []); let streak = 0; { const d = new Date(); const has = (x) => days.includes(x.toDateString()); if (!has(d)) d.setDate(d.getDate() - 1); while (has(d)) { streak++; d.setDate(d.getDate() - 1); } }
    el.innerHTML = `<div class="hdr"><div><h1>${greet}</h1><div class="hint sub1">Let's get you back to what you were listening to ${streak ? ` · 🔥 ${streak}-day streak` : ''}</div></div><div class="btns"><div class="sp">🔍<input id="hsearch" placeholder="Search songs, artists, albums" autocomplete="off"></div><button class="rb av" id="hprof" title="Account">👤</button></div></div>`;
    $('hsearch').onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { const q = e.target.value; go('search'); $('q').value = q; doSearch(q); } };
    $('hprof').onclick = () => modal(`<b>Account</b><div class="row" data-m="in" style="cursor:pointer">👤 Sign in (YouTube Music, beta)</div><div class="row" data-m="set" style="cursor:pointer">⚙ Settings</div>`, (b, close) => { b.querySelectorAll('[data-m]').forEach((r) => (r.onclick = () => { close(); go('settings'); })); });
    const known = new Map(); [...data.history, ...data.liked, ...Object.values(data.playlists).flat()].forEach((s) => known.set(s.id, s));
    const top = Object.entries(data.stats.plays).sort((a, b) => b[1] - a[1]).map(([id]) => known.get(id)).filter(Boolean);
    const pool = [...top, ...data.history.filter((s) => !top.includes(s))];
    const pc = (s) => (data.stats.plays[s.id] ? data.stats.plays[s.id] + ' plays' : s.artist);
    if (pool.length) {
      const f = pool[0];
      el.insertAdjacentHTML('beforeend', `<div class="hgrid"><div class="hl"><img class="feat" id="feat" src="${esc(f.thumb)}"><div class="sec"><h2>Speed dial</h2><button class="seeall" id="sdall">See all</button></div><div id="sdl"></div></div>
        <div class="hr"><div class="banner"><div><div class="kk">FEATURED TRACK</div><h2>${esc(f.title)}</h2><div class="hint">${esc(f.artist)}</div></div><div class="bb"><button class="pbtn" id="fpl">▶ Play</button><button class="sbtn" id="fsv"></button></div></div>
        <div class="tl" id="tl"></div><div class="sec"><h2>Recently played</h2><button class="seeall" id="rpall">See all</button></div><div class="rp" id="rp"></div></div></div>`);
      $('feat').onclick = $('fpl').onclick = () => playList(pool, 0);
      const sv = () => ($('fsv').textContent = liked().has(f.id) ? '♥ Saved' : '🔖 Save');
      sv(); $('fsv').onclick = () => { toggleLike(f); sv(); };
      $('sdall').onclick = $('rpall').onclick = () => openLib('history');
      const sdl = pool.slice(0, 5);
      sdl.forEach((s, i) => {
        const d = document.createElement('div'); d.className = 'sdr';
        d.innerHTML = `<span class="rk">${i + 1}.</span><img src="${esc(s.thumb)}"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div><small>${esc(data.stats.plays[s.id] ? data.stats.plays[s.id] + ' plays' : '')}</small><button class="hb">${liked().has(s.id) ? '♥' : '♡'}</button>`;
        d.onclick = () => playList(pool, i);
        d.querySelector('.hb').onclick = (e) => { e.stopPropagation(); toggleLike(s); e.target.textContent = liked().has(s.id) ? '♥' : '♡'; e.target.classList.toggle('on', liked().has(s.id)); };
        $('sdl').appendChild(d);
      });
      pool.slice(1, 11).forEach((s, i) => { const d = document.createElement('div'); d.innerHTML = `<img src="${esc(s.thumb)}"><b>${esc(s.title)}</b><small>${esc(pc(s))}</small>`; d.onclick = () => playList(pool, i + 1); $('tl').appendChild(d); });
      const rec = data.history.slice(0, 8);
      rec.forEach((s, i) => { const d = document.createElement('div'); d.innerHTML = `<img src="${esc(s.thumb)}"><b>${esc(s.title)}</b><small>${esc(s.artist)}</small>`; d.onclick = () => playList(rec, i); $('rp').appendChild(d); });
    } else el.insertAdjacentHTML('beforeend', '<p class="hint">Gaane sunoge to yaha Speed dial, Featured track aur Recently played dikhenge.</p>');
    el.insertAdjacentHTML('beforeend', '<div class="sec"><h2>Your Genres</h2></div><div class="chips" id="gen">' + ['Pop', 'Hip Hop', 'Electronic', 'R&B', 'Chill', 'Indie', 'Punjabi', 'Bollywood', 'Bhojpuri'].map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('') + '</div>');
    $('gen').querySelectorAll('.chip').forEach((b) => (b.onclick = () => { go('search'); $('q').value = b.dataset.q + ' songs'; doSearch(b.dataset.q + ' songs'); }));
    if (data.history.length) {
      const qs = data.history.slice(0, 8);
      el.insertAdjacentHTML('beforeend', '<div class="sec"><h2>Quick picks</h2><button class="seeall" id="qpall" title="History">🕘</button></div><div class="qp" id="qp"></div>');
      qs.forEach((s, k) => $('qp').appendChild(songRow(s, qs, k, {})));
      $('qpall').onclick = () => openLib('history');
    }
    el.insertAdjacentHTML('beforeend', '<div id="feed"><p class="hint">Aapke liye music load ho raha hai...</p></div>');
    const r = await window.api.home(); if (current !== 'home') return;
    const feed = $('feed'); feed.innerHTML = '';
    if (!r.ok || !r.data.length) { feed.innerHTML = '<p class="hint">Home feed abhi nahi mila. Search try karo.</p>'; return; }
    r.data.forEach((s) => { feed.insertAdjacentHTML('beforeend', `<div class="sec"><h2>${esc(s.title)}</h2></div>${s.kicker ? `<div class="kick">${esc(s.kicker)}</div>` : ''}`); const sh = grid(s.items); sh.className = 'shelf'; feed.appendChild(sh); });
  },
  search(el) {
    el.innerHTML = '<div class="searchbar"><input id="q" placeholder="Gaana, artist, album ya playlist search karo..." autocomplete="off"><div id="sugg"></div></div><div class="chips" id="stabs" style="margin-top:12px">' + ['song:Songs', 'album:Albums', 'artist:Artists', 'playlist:Playlists'].map((t) => { const [k, n] = t.split(':'); return `<button class="chip ${lastSearch.type === k ? 'on' : ''}" data-t="${k}">${n}</button>`; }).join('') + '</div><div id="results"></div>';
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
      else if (t === 'yt') { box.innerHTML = '<p class="hint">Load ho raha hai...</p>'; window.api.library().then((r) => { box.innerHTML = ''; if (!r.ok) { box.innerHTML = `<p class="hint">${esc(r.error)}</p>`; return; } r.data.forEach((s) => { box.insertAdjacentHTML('beforeend', `<h2 style="font-size:17px">${esc(s.title)}</h2>`); box.appendChild(s.items.length ? grid(s.items) : Object.assign(document.createElement('p'), { className: 'hint', textContent: 'Library khaali hai.' })); }); }); }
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
  box.innerHTML = `<div class="setgroup"><div class="row"><div>Total listening<small>is app me</small></div><div><b>${mins >= 60 ? Math.floor(mins / 60) + ' ghante ' + (mins % 60) + ' min' : mins + ' min'}</b></div></div>
    <div class="row"><div>Gaane sune<small>alag-alag</small></div><div><b>${Object.keys(st.plays).length}</b></div></div>
    <div class="row"><div>Liked gaane</div><div><b>${data.liked.length}</b></div></div></div><h2 style="font-size:17px">Top gaane</h2><div id="topl"></div><h2 style="font-size:17px">Top artists</h2>${artists.map(([n, c]) => `<div class="row"><div>${esc(n)}</div><div>${c} plays</div></div>`).join('') || '<p class="hint">Abhi data nahi hai.</p>'}`;
  const tl = plays.map(([id]) => meta[id]).filter(Boolean); list($('topl'), tl);
  if (!tl.length) $('topl').innerHTML = '<p class="hint">Gaane sunoge to yaha dikhenge.</p>';
}
function playlistsView(box) {
  const names = Object.keys(data.playlists);
  box.innerHTML = `<div class="row"><input type="text" id="npl2" placeholder="Nayi playlist ka naam"><button class="chip on" id="mk2">＋ Banao</button></div>
  <div class="row"><input type="text" id="ytpl" placeholder="YouTube / YouTube Music playlist ka link ya ID"><button class="chip on" id="ytimp">Import</button><button class="chip" id="fimp">File se import</button></div>`;
  box.querySelector('#ytimp').onclick = async () => {
    const raw = box.querySelector('#ytpl').value.trim(); if (!raw) return toast('Playlist ka link daalo');
    const m = raw.match(/[?&]list=([\w-]+)/); const id = m ? m[1] : raw;
    if (!/^[\w-]{10,}$/.test(id)) return toast('Ye link sahi nahi lag raha');
    toast('Import ho raha hai...');
    const r = await window.api.playlist(id); if (!r.ok) return toast('Import fail: ' + r.error.slice(0, 80));
    if (!r.data.songs.length) return toast('Is playlist me gaane nahi mile (private ho sakti hai)');
    let name = r.data.title || 'Imported'; while (data.playlists[name]) name += ' (2)';
    data.playlists[name] = r.data.songs; save(); toast(r.data.songs.length + ' gaane import hue'); playlistsView(box);
  };
  box.querySelector('#fimp').onclick = async () => {
    const r = await window.api.restore(); if (!r.ok || !r.data) return;
    try { const d = JSON.parse(r.data); if (!d.opentunePlaylist || !Array.isArray(d.songs)) throw 0; let name = d.name || 'Imported'; while (data.playlists[name]) name += ' (2)';
      data.playlists[name] = d.songs.filter((s) => s && s.id && s.title).map((s) => ({ id: s.id, title: s.title, artist: s.artist || '', thumb: s.thumb || '', duration: s.duration })); save(); toast('Playlist import ho gayi'); playlistsView(box); }
    catch { toast('Ye playlist file sahi nahi hai'); }
  };
  box.querySelector('#mk2').onclick = () => { const n = box.querySelector('#npl2').value.trim(); if (n && !data.playlists[n]) { data.playlists[n] = []; save(); playlistsView(box); } };
  names.forEach((n) => {
    const d = document.createElement('div'); d.innerHTML = `<h2 style="font-size:17px">${esc(n)} <small class="hint">${data.playlists[n].length} gaane</small> <button class="chip" data-a="p">▶</button> <button class="chip" data-a="x">Export</button> <button class="chip" data-a="r">Rename</button> <button class="chip" data-a="d">Delete</button></h2>`;
    const inner = document.createElement('div'); list(inner, data.playlists[n], { remove: (s) => { data.playlists[n] = data.playlists[n].filter((x) => x.id !== s.id); save(); playlistsView(box); } });
    d.appendChild(inner); box.appendChild(d);
    d.querySelector('[data-a=p]').onclick = () => data.playlists[n].length && playList(data.playlists[n], 0);
    d.querySelector('[data-a=x]').onclick = async () => {
      const r = await window.api.saveFile(n.replace(/[^\w -]/g, '_') + '.opentune-playlist.json', JSON.stringify({ opentunePlaylist: 1, name: n, songs: data.playlists[n], links: data.playlists[n].map((s) => 'https://music.youtube.com/watch?v=' + s.id) }, null, 1));
      toast(r.ok && r.data ? 'Playlist export ho gayi' : 'Export cancel');
    };
    d.querySelector('[data-a=d]').onclick = () => { delete data.playlists[n]; save(); playlistsView(box); };
    d.querySelector('[data-a=r]').onclick = () => modal(`<b>Naya naam</b><div class="row"><input type="text" id="rn" value="${esc(n)}"><button class="chip on" id="rk">OK</button></div>`, (b, close) => {
      b.querySelector('#rk').onclick = () => { const nn = b.querySelector('#rn').value.trim(); if (nn && !data.playlists[nn]) { data.playlists[nn] = data.playlists[n]; delete data.playlists[n]; save(); close(); playlistsView(box); } }; });
  });
}
let lastSearch = { q: '', type: 'song', items: [] };
function renderResults() {
  const box = $('results'); if (!box) return; box.innerHTML = '';
  if (lastSearch.type === 'song') list(box, lastSearch.items); else box.appendChild(grid(lastSearch.items));
  if (!lastSearch.items.length) box.innerHTML = '<p class="hint">Kuch nahi mila.</p>';
}
async function doSearch(q) {
  q = q.trim(); if (!q) return; const box = $('results'); box.innerHTML = '<p class="hint">Dhoondh raha hoon...</p>';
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
  if (!min) { toast('Sleep timer band'); return; }
  sleepEnd = Date.now() + min * 60000;
  sleepT = setTimeout(() => { audio.pause(); sleepEnd = 0; toast('Sleep timer: music band'); }, min * 60000);
  toast(`Music ${min} minute me band hoga`);
}

// ---------- settings page ----------
function renderSettings(el) {
  const row = (title, sub, control) => `<div class="row"><div>${title}<small>${sub || ''}</small></div><div>${control}</div></div>`;
  const sw = (k) => `<input type="checkbox" class="sw" data-k="${k}" ${S()[k] ? 'checked' : ''}>`;
  const colors = ['#d0bcff', '#9ccc65', '#ffb4ab', '#80cbc4', '#ffcc80', '#90caf9', '#f48fb1', '#ffffff'];
  const bands = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'];
  el.innerHTML = `<h2>Settings</h2>
  <div class="setgroup"><h4>Appearance</h4>
    ${row('Theme', 'Dark, Light, Pure black ya system', `<select data-k="theme">${['dark', 'light', 'black', 'system'].map((t) => `<option ${S().theme === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${row('Dynamic color', 'Gaane ke cover se app ka rang badle', sw('dynamicColor'))}
    ${row('Accent color', 'Dynamic color band ho to ye rang use hoga', `<div class="swatches">${colors.map((c) => `<span data-c="${c}" style="background:${c}" class="${S().accent === c ? 'on' : ''}"></span>`).join('')}</div>`)}
    ${row('Font size', S().fontSize + ' px', `<input type="range" min="12" max="20" data-k="fontSize" value="${S().fontSize}">`)}
    ${row('Queue panel', 'Side me queue dikhao', sw('showQueue'))}
  </div>
  <div class="setgroup"><h4>Player and audio</h4>
    ${row('Audio quality', 'High: best bitrate. Low: kam data', `<select data-k="audioQuality">${['high', 'low'].map((t) => `<option ${S().audioQuality === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${row('Volume normalization', 'Alag gaano ki awaaz barabar rakhe', sw('normalize'))}
    ${row('Skip silence', 'Gaane ke beech ki khaali jagah chhod de', sw('skipSilence'))}
    ${row('Tempo', S().tempo + 'x', `<input type="range" min="0.5" max="2" step="0.05" data-k="tempo" value="${S().tempo}">`)}
    ${row('Keep pitch when changing tempo', '', sw('pitchLock'))}
    ${row('Equalizer', 'On karke 5 bands set karo', sw('eqOn'))}
    ${bands.map((b, i) => row(b, S().eq[i] + ' dB', `<input type="range" min="-12" max="12" step="1" data-eq="${i}" value="${S().eq[i]}">`)).join('')}
    ${row('Crossfade', S().fade ? S().fade + ' sec: purana gaana fade out, naya fade in, ek saath' : 'Off', `<input type="range" min="0" max="12" step="1" data-k="fade" value="${S().fade}">`)}
    ${row('Auto queue', 'Queue khatam hone par milte-julte gaane jode', sw('autoRelated'))}
    ${row('Lyrics', 'Gaana chalte hi lyrics dhoondhe', sw('lyricsAuto'))}
    ${row('Media keys', 'Keyboard ke play/next/prev keys (restart ke baad)', sw('mediaKeys'))}
    ${row('Sleep timer', sleepEnd ? 'Chalu hai' : 'Band', `<select id="sleepsel">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '60 min'], [120, '2 ghante']].map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select>`)}
  </div>
  <div class="setgroup"><h4>Account (beta)</h4>
    <div class="row"><div>YouTube Music account<small id="acctxt">Check ho raha hai...</small></div><div><button class="chip" id="acbtn">...</button></div></div>
    <div class="row" id="acrow" style="display:none"><div id="accode"></div></div>
  </div>
  <div class="setgroup"><h4>Content</h4>
    ${row('Language', 'Search aur home ki bhasha (restart ki zarurat nahi)', `<select data-k="lang">${[['en', 'English'], ['hi', 'Hindi'], ['pa', 'Punjabi'], ['bn', 'Bengali'], ['ta', 'Tamil'], ['te', 'Telugu']].map(([v, n]) => `<option value="${v}" ${S().lang === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
    ${row('Region', 'Kis desh ke trending/charts dikhen', `<select data-k="region">${[['IN', 'India'], ['US', 'USA'], ['GB', 'UK'], ['PK', 'Pakistan'], ['BD', 'Bangladesh'], ['NP', 'Nepal'], ['AE', 'UAE']].map(([v, n]) => `<option value="${v}" ${S().region === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
  </div>
  <div class="setgroup"><h4>Privacy and storage</h4>
    ${row('Save listening history', '', sw('saveHistory'))}
    ${row('Remember queue', 'App band karke kholo to queue wahi mile', sw('rememberQueue'))}
    ${row('Discord Rich Presence', 'Discord me dikhao ki kya sun rahe ho. Discord app khula hona chahiye.', '<input type="checkbox" data-k="discordOn"' + (S().discordOn ? ' checked' : '') + '>')}
    ${row('Discord Application ID', 'discord.com/developers/applications me free app banao (naam: Moxilist), uska Application ID yahan daalo', `<input type="text" data-k="discordId" value="${esc(S().discordId)}" placeholder="Application ID">`)}
    ${row('Clear history', data.history.length + ' gaane', '<button class="chip" id="clrh">Clear</button>')}
    ${row('Clear cache', 'Stream links aur image cache hataye', '<button class="chip" id="clrc">Clear</button>')}
    ${row('Backup', 'Likes, playlists, history, settings ek file me save karo', '<button class="chip" id="bk">Backup</button>')}
    ${row('Restore', 'Backup file se wapas lao', '<button class="chip" id="rs">Restore</button>')}
  </div>
  <div class="setgroup"><h4>Developers</h4>
    ${row('Ashish Kumar', 'Developer of Moxilist', '<button class="chip" id="gh">GitHub</button><button class="chip" id="ig" style="margin-left:8px">Instagram</button>')}
    ${row('Based on OpenTune by Arturo254', 'Free, open-source Android app (GPL-3.0). Not affiliated with YouTube or Google.', '<button class="chip" id="gh2">OpenTune</button>')}
  </div>
  <div class="setgroup"><h4>Community</h4>
    ${row('Support Moxilist', 'Gaana pasand aaye to developer ko support karo. UPI ID par tap karke copy karo ya QR scan karo.', '')}
    <div class="row" id="upirow" style="cursor:pointer"><div>UPI ID<small>${UPI_ID} (tap to copy)</small></div><button class="chip" id="upicopy">Copy</button></div>
    <div class="row" style="justify-content:center"><canvas id="upiqr" width="220" height="220" style="background:#fff;border-radius:14px"></canvas></div>
    <div class="row" style="justify-content:center"><small>Scan karke Ashish Kumar ko pay karo (kisi bhi UPI app se)</small></div>
  </div>
  <div class="setgroup"><h4>About</h4>
    <div class="row"><div>Moxilist 0.8.1<small>GNU GPL v3 · Lyrics from LRCLIB</small></div></div>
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
    $('acctxt').textContent = si ? 'Signed in: ' + r.data.name : 'Sign in nahi hai. Library tab me aapki YouTube playlists dikhengi.';
    $('acbtn').textContent = si ? 'Sign out' : 'Sign in';
    $('acbtn').onclick = async () => {
      if (si) { await window.api.authOut(); toast('Sign out ho gaya'); refreshAcct(); return; }
      $('acbtn').disabled = true; await window.api.authStart();
    };
  };
  refreshAcct();
  window.api.onAuthCode((c) => { const row = $('acrow'); if (!row) return; row.style.display = ''; $('accode').innerHTML = `Browser me <b>${esc(c.url)}</b> kholo, ye code daalo: <b style="font-size:22px;letter-spacing:2px">${esc(c.code)}</b> <button class="chip" id="opg">Page kholo</button><small>Google account se allow karo. Ye app aapka password kabhi nahi dekhta.</small>`; $('opg').onclick = () => window.api.openExternal(c.url); });
  window.api.onAuthDone((ok, err) => { toast(ok ? 'Sign in ho gaya' : 'Sign in fail: ' + String(err || '').slice(0, 80)); if ($('acrow')) { $('acrow').style.display = 'none'; } refreshAcct(); if ($('acbtn')) $('acbtn').disabled = false; });
  $('sleepsel').onchange = (e) => setSleep(+e.target.value);
  $('clrh').onclick = () => { data.history = []; save(); renderSettings(el); };
  $('clrc').onclick = async () => { await window.api.clearCache(); toast('Cache clear ho gaya'); };
  $('bk').onclick = async () => { const r = await window.api.backup(JSON.stringify({ ...data, queue: [], downloads: {}, downloadMeta: {} }, null, 1)); toast(r.ok && r.data ? 'Backup save ho gaya' : 'Backup cancel'); };
  $('rs').onclick = async () => { const r = await window.api.restore(); if (!r.ok || !r.data) return; try { const d = JSON.parse(r.data); data = { ...data, ...d, settings: { ...DEFAULTS, ...d.settings }, downloads: data.downloads, downloadMeta: data.downloadMeta }; save(); applyTheme(); applyAudio(); toast('Restore ho gaya'); renderSettings(el); } catch { toast('Ye backup file sahi nahi hai'); } };
  { const q = qrcode(0, 'M'); q.addData(UPI_URL); q.make(); const n = q.getModuleCount(), cv = $('upiqr'), c = cv.getContext('2d'), m = 4, cs = Math.floor(cv.width / (n + 2 * m)), off = Math.floor((cv.width - cs * n) / 2);
    c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(off + k * cs, off + r * cs, cs, cs); }
  $('upirow').onclick = async () => { try { await navigator.clipboard.writeText(UPI_ID); toast('UPI ID copy ho gayi'); } catch { toast(UPI_ID); } };
  $('gh').onclick = () => window.api.openExternal('https://github.com/ashishkumar49827/opentune-windows');
  $('ig').onclick = () => window.api.openExternal('https://www.instagram.com/the_ashish0998');
  $('gh2').onclick = () => window.api.openExternal('https://github.com/Arturo254/OpenTune');
}
function renderSettingsKeepScroll() { const c = $('content'), y = c.scrollTop; renderSettings($('page')); c.scrollTop = y; }

// ---------- wiring ----------
document.querySelectorAll('#side [data-page]').forEach((b) => (b.onclick = () => go(b.dataset.page)));
$('plbtn').onclick = () => openLib('playlists');
$('play').onclick = () => { if (loadingFlow) return; if (idx < 0 && queue.length) playAt(0); else (audio.paused ? audio.play() : audio.pause()); };
$('next').onclick = () => playAt(nextIndex());
$('prev').onclick = () => (audio.currentTime > 3 ? (audio.currentTime = 0) : playAt(idx - 1));
function openLib(tab) { go('library'); setTimeout(() => { const b = document.querySelector('#content .chips [data-t=' + tab + ']'); if (b) b.click(); }, 50); }
function renderSide() {
  const b = $('sidepl'); if (!b) return; b.innerHTML = '';
  const add = (label, fn) => { const x = document.createElement('button'); x.textContent = label; x.onclick = fn; b.appendChild(x); };
  add('♥ Liked Songs', () => openLib('liked'));
  Object.keys(data.playlists).forEach((n) => add('☰ ' + n, () => openLib('playlists')));
}
$('newpl').onclick = () => modal(`<b>Nayi playlist</b><input id="npn" placeholder="Naam" style="width:100%;margin:10px 0;padding:10px;border-radius:10px;border:0;background:var(--surf2);color:var(--text)"><button class="chip on" id="npk">Banao</button>`, (b, close) => { b.querySelector('#npn').focus(); b.querySelector('#npk').onclick = () => { const n = b.querySelector('#npn').value.trim(); if (!n) return; data.playlists[n] = data.playlists[n] || []; save(); close(); toast('Playlist ban gayi: ' + n); openLib('playlists'); }; });
$('qbtn').onclick = () => { S().showQueue = !S().showQueue; save(); applyTheme(); };
$('mute').onclick = () => { audio.muted = !audio.muted; $('mute').textContent = audio.muted ? '🔇' : '🔊'; };
function syncFull() {
  $('fplay').textContent = audio.paused ? '▶' : '⏸'; $('fshuffle').className = shuffle ? 'on' : ''; $('frepeat').className = repeat === 'off' ? 'on0' : 'on'; $('frepeat').textContent = repeat === 'one' ? '🔂' : '🔁';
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
$('repeat').onclick = () => { repeat = { off: 'all', all: 'one', one: 'off' }[repeat]; $('repeat').className = repeat === 'off' ? '' : 'on'; $('repeat').textContent = repeat === 'one' ? '🔂' : '🔁'; };
$('like').onclick = () => { if (queue[idx]) toggleLike(queue[idx]); };
$('lyricsbtn').onclick = () => $('full').classList.toggle('hidden');
$('closefull').onclick = () => $('full').classList.add('hidden');
$('cover').onclick = $('ptitle').onclick = () => $('full').classList.toggle('hidden');
audio.onplay = () => { $('play').textContent = '⏸'; syncFull(); if (queue[idx]) discordUpdate(queue[idx]); };
audio.onpause = () => { $('play').textContent = '▶'; syncFull(); if (S().discordOn && S().discordId) window.api.discord(S().discordId, null); };
audio.onended = () => { const n = nextIndex(); if (n >= queue.length) return; playAt(n); };
let diagBusy = false;
function diagnose(extra) {
  if (diagBusy) return; diagBusy = true;
  (async () => {
    const song = queue[idx] ? queue[idx].title + ' (' + queue[idx].id + ')' : '';
    const pd = queue[idx] ? await window.api.proxyDiag(queue[idx].id) : null;
    const full = `Moxilist 0.8.1 | ${song}\n${pd && pd.ok ? pd.data : 'proxy info nahi mila'}\n${extra || ''}`;
    modal(`<b>Playback error</b><pre style="white-space:pre-wrap;user-select:text;font-size:12px;max-width:380px">${esc(full)}</pre><button class="chip on" id="cpy">Copy</button>`, (b) => { b.querySelector('#cpy').onclick = () => { navigator.clipboard.writeText(full); toast('Copy ho gaya'); }; });
    diagBusy = false;
  })();
}
audio.onerror = () => { if (!loadingFlow) status('Audio me error aaya. Agla gaana try karo.'); };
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
