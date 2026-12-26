/* Market data: bundled history, the free daily feeds, live crypto trades and optional live stock trades. */
(function (root) {
'use strict';
const b64 = s => { const a = atob(s), o = new Uint16Array(a.length / 2); for (let i = 0; i < o.length; i++) o[i] = a.charCodeAt(2 * i) | a.charCodeAt(2 * i + 1) << 8; return o; };
function history(DATA, MACRO) {
  const u = b64(DATA.r), C = DATA.tickers.length + 1, N = C - 1, T = DATA.dates.length - 1, x = new Float64Array(T * N);
  for (let t = 0; t < T; t++) for (let i = 0; i < N; i++) x[t * N + i] = Math.expm1((u[t * C + i] << 16 >> 16) / 1e4);
  return { t: DATA.tickers, n: DATA.names, d: DATA.dates, R: { T, N, x }, mood: { d: [...DATA.dates, ...MACRO.d], v: Array.from(b64(MACRO.v), a => a / 100), o: Array.from(b64(MACRO.o), a => a / 100) } };
}
/* What the market feels like on each day: fear, change in fear, oil trend, oil jumpiness. */
function feelings(m) {
  const L = m.v.length, lo = m.o.map(a => Math.log(Math.max(5, a))), F = [];
  for (let i = 0; i < L; i++) {
    if (i < 70) { F.push(null); continue; }
    let s = 0, q = 0; for (let k = i - 20; k <= i; k++) { const r = lo[k] - lo[k - 1]; s += r / 21; q += r * r; }
    F.push([Math.log(m.v[i]), Math.log(m.v[i] / m.v[i - 21]), lo[i] - lo[i - 63], Math.sqrt(Math.max(0, q - 21 * s * s) / 20)]);
  }
  return F;
}
/* The K past days that felt most like day i, at least 21 trading days apart, none later than `last`. */
function ghosts(F, i, last, K = 25) {
  const n = last - 69, m = [0, 0, 0, 0], s = [0, 0, 0, 0], a = [], out = [];
  for (let t = 70; t <= last; t++) for (let k = 0; k < 4; k++) m[k] += F[t][k] / n;
  for (let t = 70; t <= last; t++) for (let k = 0; k < 4; k++) s[k] += (F[t][k] - m[k]) ** 2 / n;
  for (let t = 70; t <= last; t++) { let d = 0; for (let k = 0; k < 4; k++) d += (F[t][k] - F[i][k]) ** 2 / s[k]; a.push([d, t]); }
  a.sort((p, q) => p[0] - q[0]);
  for (const [d, t] of a) { if (out.every(g => Math.abs(g.t - t) >= 21)) out.push({ t, d: Math.sqrt(d) }); if (out.length === K) break; }
  return out;
}
const csv = (s, c) => s.trim().split('\n').slice(1).map(l => l.split(',')).map(l => [Date.parse(l[0]) / 864e5, +l[c]]).filter(r => r[0] > 0 && r[1] > 0);
async function refreshMood(m) {
  const g = u => fetch('https://raw.githubusercontent.com/datasets/' + u).then(r => { if (!r.ok) throw Error(r.status); return r.text(); });
  const [v, o] = await Promise.all([g('finance-vix/main/data/vix-daily.csv').then(s => csv(s, 4)), g('oil-prices/main/data/brent-daily.csv').then(s => csv(s, 1))]);
  if (!o.length || !v.length) throw Error('empty feed'); let j = 0, last = m.d.at(-1); for (const [d, x] of v) if (d > last) { while (j < o.length - 1 && o[j + 1][0] <= d) j++; m.d.push(d); m.v.push(x); m.o.push(o[j][1]); }
}
/* market.json is written each weekday by the GitHub workflow. */
async function recent(H) {
  const r = await fetch('market.json', { cache: 'no-cache' }); if (!r.ok) throw Error(r.status);
  const j = await r.json(); if (!(j.d?.length > 300)) throw Error('too short'); const T = j.d.length - 1, N = H.t.length, x = new Float64Array(T * N);
  H.t.forEach((s, i) => { const p = j.p[s]; for (let t = 0; t < T; t++) { x[t * N + i] = p[t + 1] / p[t] - 1; if (!isFinite(x[t * N + i])) throw Error('bad price'); } });
  return { t: H.t, n: H.n, d: j.d, R: { T, N, x } };
}
function socket(url, hello, onmsg, onstate) {
  let tries = 0, ws, dead = false, got = false;
  const open = () => {
    try { ws = new WebSocket(url); } catch { return onstate('off'); }
    ws.onopen = () => { hello(ws); onstate('open'); };
    ws.onmessage = e => { let j; try { j = JSON.parse(e.data); } catch { return; } got = true; tries = 0; onmsg(j); };
    ws.onclose = () => { if (dead) return; onstate('off'); if (++tries < (got ? 8 : 3)) setTimeout(open, 1500 * 2 ** tries); };
  };
  open(); return () => { dead = true; ws?.close(); };
}
/* If the live socket is blocked, ask for prices every 15 seconds instead. */
function crypto(on, state) {
  let timer = null, alive = false;
  const poll = async () => { let ok = 0; await Promise.all(['BTC', 'ETH', 'SOL'].map(async k => { try { const r = await fetch(`https://api.exchange.coinbase.com/products/${k}-USD/stats`), j = await r.json(); if (+j.last > 0 && +j.open > 0) { ok++; if (!alive) on(k, +j.last, j.last / j.open - 1); } } catch { /* next round */ } })); if (!alive) state(ok ? 'open' : 'off'); };
  return stream((k, p, c) => { alive = true; clearInterval(timer); timer = null; on(k, p, c); }, st => { if (st === 'off') { alive = false; if (!timer) { timer = setInterval(poll, 15000); poll(); } } else state(st); });
}
const stream = (on, state) => socket('wss://ws-feed.exchange.coinbase.com', w => w.send(JSON.stringify({ type: 'subscribe', product_ids: ['BTC-USD', 'ETH-USD', 'SOL-USD'], channels: ['ticker'] })),
  j => { if (j.type === 'ticker' && +j.price > 0) on(j.product_id.split('-')[0], +j.price, +j.open_24h > 0 ? j.price / j.open_24h - 1 : 0); }, state);
/* Finnhub: today's change by REST, then trades by WebSocket. The key goes to finnhub.io and nowhere else. */
async function stocks(key, list, on, state) {
  const k = encodeURIComponent(key), prev = {}; let good = 0;
  await Promise.all(list.map(async s => { const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${s}&token=${k}`); if (r.status === 401 || r.status === 403) throw Error('Finnhub refused that key.'); if (!r.ok) return; const q = await r.json(); if (q.pc > 0 && q.c > 0) { prev[s] = q.pc; good++; on(s, q.c, q.c / q.pc - 1, false); } }));
  if (!good) throw Error('Finnhub sent no prices. Try again in a minute.');
  return socket('wss://ws.finnhub.io?token=' + k, w => list.forEach(s => w.send(JSON.stringify({ type: 'subscribe', symbol: s }))),
    j => { if (j.type === 'trade') for (const t of j.data) if (prev[t.s]) on(t.s, t.p, t.p / prev[t.s] - 1, true); }, state);
}
const api = { history, feelings, ghosts, refreshMood, recent, crypto, stocks };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Market = api;
})(typeof self !== 'undefined' ? self : this);
