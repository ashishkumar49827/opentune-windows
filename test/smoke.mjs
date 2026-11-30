// Smoke test: search must return songs. (Streaming depends on your network/IP, so it is reported, not required.)
import * as ytm from '../src/ytm.js';
const r = await ytm.search('arijit singh');
if (!r.length) { console.error('FAIL: search empty'); process.exit(1); }
console.log('search OK:', r[0].title, '-', r[0].artist, r[0].id);
const l = await ytm.lyrics(r[0].title, r[0].artist).catch(() => null);
console.log('lyrics:', l ? 'OK' : 'none');
try { const s = await ytm.streamUrl(r[0].id); console.log('stream OK via', s.via); }
catch (e) { console.log('stream: not available from this network -', e.message.slice(0, 120)); }
