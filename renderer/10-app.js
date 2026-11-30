// OpenTune Windows renderer: Material 3 style UI, player, settings. GPL-3.0-or-later.
const $ = (id) => document.getElementById(id);
const audio = $('audio');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const status = (m) => { $('status').textContent = m || ''; };

// ---------- persistent data + settings ----------
const DEFAULTS = {
  theme: 'dark', accent: '#d0bcff', dynamicColor: true, fontSize: 14, showQueue: false,
  normalize: false, skipSilence: false, tempo: 1, pitchLock: true, autoRelated: true,
  rememberQueue: true, volume: 1, saveHistory: true, mediaKeys: true, lyricsAuto: true,
};
let data = { settings: { ...DEFAULTS }, liked: [], history: [], playlists: {}, queue: [], idx: -1 };
async function load() {
  const r = await window.api.storeGet();
  if (r.ok && r.data && r.data.settings) data = { ...data, ...r.data, settings: { ...DEFAULTS, ...r.data.settings } };
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => window.api.storeSet(data), 400); }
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
let ctx, gain, comp, analyser, graphReady = false;
function ensureGraph() {
  if (graphReady) return;
  ctx = new AudioContext();
  const src = ctx.createMediaElementSource(audio);
  comp = ctx.createDynamicsCompressor(); gain = ctx.createGain(); analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  src.connect(comp); comp.connect(gain); gain.connect(analyser); analyser.connect(ctx.destination);
  graphReady = true; applyAudio();
}
function applyAudio() {
  audio.playbackRate = S().tempo; audio.preservesPitch = S().pitchLock;
  audio.volume = S().volume; $('vol').value = S().volume;
  if (!graphReady) return;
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

function renderQueue() {
  $('queue').innerHTML = '';
  queue.forEach((s, i) => {
    const li = document.createElement('li'); li.textContent = `${s.title} - ${s.artist}`;
    if (i === idx) li.className = 'now'; li.onclick = () => playAt(i); $('queue').appendChild(li);
  });
  if (S().rememberQueue) { data.queue = queue; data.idx = idx; save(); }
}

let playToken = 0;
async function playAt(i) {
  if (i < 0 || i >= queue.length) return;
  const token = ++playToken;
  idx = i; const s = queue[i]; renderQueue(); updateMeta(s);
  status('Load ho raha hai...');
  const r = await window.api.stream(s.id);
  if (token !== playToken) return;
  if (!r.ok) { status(r.error.slice(0, 200)); return; }
  ensureGraph(); if (ctx.state === 'suspended') ctx.resume();
  audio.src = r.data.url; applyAudio();
  try { await audio.play(); status(''); } catch (e) { status('Play error: ' + e.message); }
  if (S().saveHistory) { data.history = [s, ...data.history.filter((x) => x.id !== s.id)].slice(0, 200); save(); }
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, artwork: s.thumb ? [{ src: s.thumb }] : [] });
  if (S().lyricsAuto) loadLyrics(s);
  if (S().dynamicColor) dynColor(s.thumb);
  // warm up the next song so it starts instantly
  if (queue[i + 1]) window.api.prefetch(queue[i + 1].id);
  if (i >= queue.length - 1 && S().autoRelated) autoQueue(s);
}
function updateMeta(s) {
  $('ptitle').textContent = s.title; $('partist').textContent = s.artist; $('cover').src = s.thumb || ''; $('bigcover').src = s.thumb || '';
  $('bigmeta').innerHTML = `<h2>${esc(s.title)}</h2><div class="hint">${esc(s.artist)}</div>`;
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
  if (r.data.synced) { lrc = parseLrc(r.data.synced); $('lyrics').innerHTML = lrc.map((l, i) => `<div data-i="${i}">${esc(l.x) || '&nbsp;'}</div>`).join(''); }
  else $('lyrics').textContent = r.data.plain || 'Lyrics nahi mile';
}

// ---------- UI pieces ----------
function songRow(s, list, i) {
  const d = document.createElement('div'); d.className = 'song' + (queue[idx]?.id === s.id ? ' playing' : '');
  d.innerHTML = `<img src="${esc(s.thumb)}"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.artist)}${s.album ? ' • ' + esc(s.album) : ''}</span></div><small>${s.duration ? fmt(s.duration) : ''}</small><button class="act" data-a="q" title="Queue me jodo">＋</button><button class="act" data-a="l" title="Like">${liked().has(s.id) ? '♥' : '♡'}</button>`;
  d.onmouseenter = () => window.api.prefetch(s.id);
  d.onclick = (e) => {
    const a = e.target.dataset.a;
    if (a === 'q') { queue.push(s); renderQueue(); }
    else if (a === 'l') { toggleLike(s); e.target.textContent = liked().has(s.id) ? '♥' : '♡'; }
    else { playList(list, i); autoQueue(s); }
  };
  return d;
}
function toggleLike(s) {
  if (liked().has(s.id)) data.liked = data.liked.filter((x) => x.id !== s.id); else data.liked.unshift(s);
  save(); if (queue[idx]?.id === s.id) updateMeta(s);
}
function list(el, items) { items.forEach((s, i) => el.appendChild(songRow(s, items, i))); if (!items.length) el.innerHTML = '<p class="hint">Yaha abhi kuch nahi hai.</p>'; }

// ---------- pages ----------
const pages = {
  home(el) {
    el.innerHTML = '<h2>Home</h2>';
    const quick = ['Arijit Singh', 'Punjabi hits', 'Bhojpuri songs', 'Lofi hindi', 'Old Bollywood', 'Trending India'];
    el.innerHTML += '<div class="chips">' + quick.map((q) => `<button class="chip" data-q="${esc(q)}">${esc(q)}</button>`).join('') + '</div>';
    el.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { go('search'); $('q').value = b.dataset.q; doSearch(b.dataset.q); }));
    if (data.history.length) { el.insertAdjacentHTML('beforeend', '<h2>Phir se suno</h2><div class="grid" id="hg"></div>');
      data.history.slice(0, 12).forEach((s, i) => { const c = document.createElement('div'); c.className = 'card';
        c.innerHTML = `<img src="${esc(s.thumb)}"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span>`; c.onclick = () => playList(data.history.slice(0, 12), i); $('hg').appendChild(c); }); }
    else el.insertAdjacentHTML('beforeend', '<p class="hint">Search karke gaana chalao, history yaha dikhegi.</p>');
  },
  search(el) {
    el.innerHTML = '<div class="searchbar"><input id="q" placeholder="Gaana, artist ya album search karo..." autocomplete="off"><div id="sugg"></div></div><div id="results"></div>';
    const q = $('q'); let t;
    q.focus();
    q.onkeydown = (e) => { if (e.key === 'Enter') { $('sugg').innerHTML = ''; doSearch(q.value); } };
    q.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
      if (q.value.length < 2) { $('sugg').innerHTML = ''; return; }
      const r = await window.api.suggest(q.value); if (!r.ok) return;
      $('sugg').innerHTML = r.data.map((x) => `<div>${esc(x)}</div>`).join('');
      $('sugg').querySelectorAll('div').forEach((d) => (d.onclick = () => { q.value = d.textContent; $('sugg').innerHTML = ''; doSearch(q.value); }));
    }, 150); };
    if (lastSearch.q) { q.value = lastSearch.q; list($('results'), lastSearch.items); }
  },
  library(el) {
    el.innerHTML = '<h2>Library</h2><div class="chips"><button class="chip on" data-t="liked">Liked</button><button class="chip" data-t="history">History</button><button class="chip" data-t="queue">Queue</button></div><div id="lib"></div>';
    const show = (t) => { el.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.t === t));
      const box = $('lib'); box.innerHTML = ''; list(box, t === 'liked' ? data.liked : t === 'history' ? data.history : queue); };
    el.querySelectorAll('.chip').forEach((c) => (c.onclick = () => show(c.dataset.t))); show('liked');
  },
  settings: renderSettings,
};
let lastSearch = { q: '', items: [] };
async function doSearch(q) {
  q = q.trim(); if (!q) return; const box = $('results'); box.innerHTML = '<p class="hint">Dhoondh raha hoon...</p>';
  const r = await window.api.search(q); box.innerHTML = '';
  if (!r.ok) { box.innerHTML = `<p class="hint">Error: ${esc(r.error)}</p>`; return; }
  lastSearch = { q, items: r.data }; list(box, r.data);
  r.data.slice(0, 3).forEach((s) => window.api.prefetch(s.id)); // top results start instantly
}
let current = 'home';
function go(p) { current = p; document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.page === p)); pages[p]($('page')); }

// ---------- settings page ----------
function renderSettings(el) {
  const row = (title, sub, control) => `<div class="row"><div>${title}<small>${sub || ''}</small></div><div>${control}</div></div>`;
  const sw = (k) => `<input type="checkbox" class="sw" data-k="${k}" ${S()[k] ? 'checked' : ''}>`;
  const colors = ['#d0bcff', '#9ccc65', '#ffb4ab', '#80cbc4', '#ffcc80', '#90caf9', '#f48fb1', '#ffffff'];
  el.innerHTML = `<h2>Settings</h2>
  <div class="setgroup"><h4>Appearance</h4>
    ${row('Theme', 'Dark, Light, Pure black ya system', `<select data-k="theme">${['dark', 'light', 'black', 'system'].map((t) => `<option ${S().theme === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    ${row('Dynamic color', 'Gaane ke cover se app ka rang badle', sw('dynamicColor'))}
    ${row('Accent color', 'Dynamic color band ho to ye rang use hoga', `<div class="swatches">${colors.map((c) => `<span data-c="${c}" style="background:${c}" class="${S().accent === c ? 'on' : ''}"></span>`).join('')}</div>`)}
    ${row('Font size', S().fontSize + ' px', `<input type="range" min="12" max="20" data-k="fontSize" value="${S().fontSize}">`)}
    ${row('Queue panel', 'Side me queue dikhao', sw('showQueue'))}
  </div>
  <div class="setgroup"><h4>Player and audio</h4>
    ${row('Volume normalization', 'Alag gaano ki awaaz barabar rakhe', sw('normalize'))}
    ${row('Skip silence', 'Gaane ke beech ki khaali jagah chhod de', sw('skipSilence'))}
    ${row('Tempo', S().tempo + 'x', `<input type="range" min="0.5" max="2" step="0.05" data-k="tempo" value="${S().tempo}">`)}
    ${row('Keep pitch when changing tempo', '', sw('pitchLock'))}
    ${row('Auto queue', 'Queue khatam hone par milte-julte gaane jode', sw('autoRelated'))}
    ${row('Lyrics', 'Gaana chalte hi lyrics dhoondhe', sw('lyricsAuto'))}
    ${row('Media keys', 'Keyboard ke play/next/prev keys (restart ke baad)', sw('mediaKeys'))}
  </div>
  <div class="setgroup"><h4>Privacy and storage</h4>
    ${row('Save listening history', '', sw('saveHistory'))}
    ${row('Remember queue', 'App band karke kholo to queue wahi mile', sw('rememberQueue'))}
    ${row('Clear history', data.history.length + ' gaane', '<button class="chip" id="clrh">Clear</button>')}
    ${row('Clear cache', 'Stream links aur image cache hataye', '<button class="chip" id="clrc">Clear</button>')}
  </div>
  <div class="setgroup"><h4>About</h4>
    ${row('OpenTune Windows 0.1.0', 'Free, open-source (GPL-3.0). Inspired by OpenTune by Arturo254 (github.com/Arturo254/OpenTune). Not affiliated with YouTube or Google.', '')}
  </div>`;
  el.querySelectorAll('[data-k]').forEach((c) => (c.onchange = c.oninput = () => {
    const k = c.dataset.k; S()[k] = c.type === 'checkbox' ? c.checked : c.type === 'range' ? +c.value : c.value;
    save(); applyTheme(); applyAudio(); if (k === 'fontSize' || k === 'tempo') renderSettingsKeepScroll();
  }));
  el.querySelectorAll('[data-c]').forEach((s) => (s.onclick = () => { S().accent = s.dataset.c; save(); applyTheme(); renderSettings(el); }));
  $('clrh').onclick = () => { data.history = []; save(); renderSettings(el); };
  $('clrc').onclick = async () => { await window.api.clearCache(); status('Cache clear ho gaya'); setTimeout(status, 2000); };
}
function renderSettingsKeepScroll() { const c = $('content'), y = c.scrollTop; renderSettings($('page')); c.scrollTop = y; }

// ---------- wiring ----------
document.querySelectorAll('#nav button').forEach((b) => (b.onclick = () => go(b.dataset.page)));
$('play').onclick = () => { if (idx < 0 && queue.length) playAt(0); else (audio.paused ? audio.play() : audio.pause()); };
$('next').onclick = () => playAt(nextIndex());
$('prev').onclick = () => (audio.currentTime > 3 ? (audio.currentTime = 0) : playAt(idx - 1));
$('shuffle').onclick = () => { shuffle = !shuffle; $('shuffle').className = shuffle ? 'on' : ''; };
$('repeat').onclick = () => { repeat = { off: 'all', all: 'one', one: 'off' }[repeat]; $('repeat').className = repeat === 'off' ? '' : 'on'; $('repeat').textContent = repeat === 'one' ? '🔂' : '🔁'; };
$('like').onclick = () => { if (queue[idx]) toggleLike(queue[idx]); };
$('lyricsbtn').onclick = () => $('full').classList.toggle('hidden');
$('closefull').onclick = () => $('full').classList.add('hidden');
$('cover').onclick = $('ptitle').onclick = () => $('full').classList.toggle('hidden');
audio.onplay = () => ($('play').textContent = '⏸');
audio.onpause = () => ($('play').textContent = '▶');
audio.onended = () => { const n = nextIndex(); if (n >= queue.length) return; playAt(n); };
audio.onerror = () => status('Audio chal nahi paya. Next try karo.');
audio.ontimeupdate = () => {
  $('cur').textContent = fmt(audio.currentTime); $('dur').textContent = fmt(audio.duration || 0);
  $('seek').value = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0;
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
  await load(); applyTheme(); applyAudio();
  if (S().rememberQueue && data.queue.length) { queue = data.queue; idx = data.idx; renderQueue(); if (queue[idx]) { updateMeta(queue[idx]); window.api.prefetch(queue[idx].id); } }
  go('home');
})();
