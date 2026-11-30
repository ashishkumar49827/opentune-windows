// Minimal Discord Rich Presence client (talks to the local Discord app over its IPC pipe).
const net = require('node:net');
const path = require('node:path');
let sock = null, ready = false, clientId = '', queued = null, nonce = 0, buf = Buffer.alloc(0), connecting = false;

function pipePath(n) {
  if (process.platform === 'win32') return `\\\\?\\pipe\\discord-ipc-${n}`;
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || '/tmp';
  return path.join(base, `discord-ipc-${n}`);
}
function frame(op, obj) {
  const j = Buffer.from(JSON.stringify(obj)); const h = Buffer.alloc(8);
  h.writeInt32LE(op, 0); h.writeInt32LE(j.length, 4); return Buffer.concat([h, j]);
}
function tryConnect(n, done) {
  if (n > 9) return done(null);
  const s = net.connect(pipePath(n));
  s.once('connect', () => done(s));
  s.once('error', () => tryConnect(n + 1, done));
}
function drop() { try { sock && sock.destroy(); } catch {} sock = null; ready = false; connecting = false; buf = Buffer.alloc(0); }
function onData(d) {
  buf = Buffer.concat([buf, d]);
  while (buf.length >= 8) {
    const op = buf.readInt32LE(0), len = buf.readInt32LE(4);
    if (buf.length < 8 + len) break;
    let msg = {}; try { msg = JSON.parse(buf.slice(8, 8 + len).toString()); } catch {}
    buf = buf.slice(8 + len);
    if (op === 3) sock && sock.write(frame(4, msg)); // ping -> pong
    if (op === 2) { drop(); return; }
    if (msg.evt === 'READY') { ready = true; flush(); }
  }
}
function flush() {
  if (!ready || !sock) return;
  const a = queued; queued = null; if (a === undefined) return;
  sock.write(frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: a || undefined }, nonce: String(++nonce) }));
}
function connect() {
  if (sock || connecting || !clientId) return;
  connecting = true;
  tryConnect(0, (s) => {
    if (!s) { connecting = false; return; }
    sock = s; connecting = false;
    s.on('data', onData); s.on('close', drop); s.on('error', drop);
    s.write(frame(0, { v: 1, client_id: clientId }));
  });
}
// track: { title, artist, startedAt (ms) } or null to clear
function setPresence(id, track) {
  if (id !== clientId) { drop(); clientId = id; }
  if (!clientId) return false;
  queued = track ? { details: String(track.title).slice(0, 120), state: ('by ' + track.artist).slice(0, 120), timestamps: { start: Math.floor((track.startedAt || Date.now()) / 1000) }, assets: { large_text: 'OpenTune Windows' } } : null;
  if (ready) flush(); else connect();
  return true;
}
function shutdown() { queued = null; if (ready) flush(); setTimeout(drop, 100); }
module.exports = { setPresence, shutdown };
