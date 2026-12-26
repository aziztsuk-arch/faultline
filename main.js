{
const $ = i => document.getElementById(i), E = Engine, M = Market, calm = matchMedia('(prefers-reduced-motion:reduce)');
const H = M.history(DATA, MACRO), N = H.t.length, COST = .001, MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const day = d => { const x = new Date(d * 864e5); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const pc = (v, k = 1) => (v < 0 && +(v * 100).toFixed(k) !== 0 ? '−' : '') + Math.abs(v * 100).toFixed(k) + '%', sg = v => (v > 0 ? '+' : '') + pc(v), at = s => { const q = Date.parse(s) / 864e5, i = H.d.findIndex(d => d >= q); return i < 0 ? H.R.T : i; };
const store = { get(k) { try { return localStorage.getItem('faultline-' + k); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('faultline-' + k) : localStorage.setItem('faultline-' + k, v); } catch { /* private mode */ } } };
const EV = [['1990-08-02','Iraq invades Kuwait'],['1997-10-27','Asian crisis hits Wall Street'],['1998-08-17','Russia defaults'],['2000-03-10','Dot-com peak'],['2001-09-17','Markets reopen after 9/11'],['2002-07-22','WorldCom goes bankrupt'],['2003-03-20','Iraq war begins'],['2007-08-09','Credit freezes'],['2008-03-17','Bear Stearns rescued'],['2008-09-15','Lehman fails'],['2009-03-09','The market bottoms'],['2010-05-06','Flash crash'],['2011-08-08','US loses AAA rating'],['2012-07-26','“Whatever it takes”'],['2014-11-28','OPEC won’t cut oil'],['2015-08-24','China scare'],['2016-06-24','Brexit vote'],['2016-11-09','Trump elected'],['2018-02-05','Volatility spike'],['2018-12-24','Christmas Eve low'],['2020-03-11','Covid named a pandemic'],['2020-03-23','Fed steps in'],['2020-11-09','Vaccine works'],['2022-02-24','Russia invades Ukraine'],['2022-03-16','Fed starts raising rates']].map(([d, t]) => ({ i: at(d), t }));
let F = M.feelings(H.mood), recent = null;                       // recent: last six years, when market.json exists
const C = { ink: '#1c1038' }, CHIPS = [['1998', '1998-07-17'], ['Dot-com', '2000-09-01'], ['2008', '2008-08-28'], ['Covid', '2020-02-19'], ['2022', '2022-01-03']];

// ---------- the books
const S = { mode: 'now', i: at('2008-08-28'), end: H.R.T, play: false, sel: 0, blind: false, money: 100000 };
const yen = v => (v < 0 ? '−' : '') + '¥' + Math.round(Math.abs(v)).toLocaleString('en-US'), cash = v => yen(v / 100 * S.money), short = v => { const m = v / 100 * S.money; return '¥' + (m >= 1e6 ? +(m / 1e6).toFixed(2) + 'm' : m >= 1e3 ? +(m / 1e3).toFixed(m < 1e4 ? 1 : 0) + 'k' : Math.round(m)); };
let you, rivals, log, start, live = {}, coin = {}, feed = { coin: 'wait', stock: 'none' };
const book = w => ({ h: Float64Array.from(w, a => a * 100), c: 0 }), val = b => b.c + b.h.reduce((a, v) => a + v, 0);
const weights = () => { const v = val(you); return you.h.map(a => a / v); };
function trade(w) {                                              // w: share of everything in each stock; the rest is cash
  const v = val(you), t = you.h.reduce((a, h, i) => a + Math.abs(w[i] * v - h), 0), left = S.mode === 'now' ? v : v - t * COST;
  you.h = Float64Array.from(w, a => a * left); you.c = Math.max(0, left - you.h.reduce((a, b) => a + b, 0));
}
const D = () => S.mode === 'now' && recent ? recent : H, pos = () => S.mode === 'now' ? D().R.T : S.i;
const past = n => E.row(D().R, Math.max(0, pos() - n), pos());
function mix(m) { const R = past(1260); return R.T < 120 ? new Float64Array(N).fill(1 / N) : E.solve(m, R, { alpha: .95, cap: .35 }); }
function restart(w) { you = book(w); start = S.i; log = [[100, 100, 100]]; rivals = S.mode === 'now' ? null : { m: book(mix('cvar')), e: book(new Float64Array(N).fill(1 / N)) }; }
function step() {
  if (S.i >= S.end) return stop();
  const r = H.R.x.subarray(S.i * N, S.i * N + N); for (const b of [you, rivals.m, rivals.e]) for (let i = 0; i < N; i++) b.h[i] *= 1 + r[i];
  S.i++; log.push([val(you), val(rivals.m), val(rivals.e)]); const mv = log.at(-1)[0] / log.at(-2)[0] - 1; if (mv < -.03) shock = Math.min(1, shock - mv * 9); hum(mv);
  if (S.i >= S.end) stop();
}
function stop() { S.play = false; hum(0); if (S.i >= S.end && S.mode !== 'now') { toldAt = -1e9; tell(); } if (S.blind && S.i >= S.end) finish(); ui(); }

// ---------- creatures
const cells = H.t.map((t, i) => ({ t, i, x: 0, y: 0, vx: 0, vy: 0, r: 20, mood: 0, jit: 0, ph: i * 1.7, awake: true }));
const coins = ['BTC', 'ETH', 'SOL'].map((t, i) => ({ t, x: 0, y: 0, r: 24, k: i, beat: 0, ph: i * 2 }));
let W = 0, HH = 0, roof = 120, tag = [...Array(20).keys()], cor = new Float64Array(N * N), fused = 0, shock = 0, corAt = '', mouse = { x: 300, y: 200 };
function sense() {
  const R = past(60), w = weights(), key = S.mode + pos() + !!recent; if (R.T < 10) return;
  if (key !== corAt && (S.mode === 'now' || !S.play || pos() % 4 === 0)) {
    corAt = key; const { S: V } = E.moments(R); let s = 0; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const c = V[a * N + b] / Math.sqrt(V[a * N + a] * V[b * N + b]) || 0; cor[a * N + b] = c; if (b < a) s += c; } fused = Math.max(0, s / (N * (N - 1) / 2));
  }
  const q = E.row(R, Math.max(0, R.T - 21), R.T), box = Math.sqrt(W * (HH - roof - 50) / N) * .4;
  cells.forEach((c, i) => {
    let g = 1, v = 0; for (let t = 0; t < q.T; t++) { const r = q.x[t * N + i]; g *= 1 + r; v += r * r / q.T; }
    const L = live[c.t]; c.awake = S.mode !== 'now' || !!L || !!recent || !!hit; c.mood = hit ? hit[i] * 2 : S.mode === 'now' && L ? L.chg * 5 : g - 1; c.jit = c.awake ? Math.sqrt(v) : 0; c.w = w[i]; c.goal = Math.max(13, Math.min(box * 1.55, box * (.34 + .72 * Math.sqrt(w[i] * N))));
  });
}
function physics() {
  const cx = W / 2 - (S.mode === 'now' && W >= 560 ? 50 : 0), cy = (roof + HH - 60) / 2, tight = .55, right = S.mode === 'now' && W >= 560 ? 112 : 6;
  for (const c of cells) { c.r += (c.goal - c.r) * .12; c.vx += (cx - c.x) * .0007; c.vy += (cy - c.y) * .0011; }
  for (let a = 0; a < N; a++) for (let b = 0; b < a; b++) {
    const p = cells[a], q = cells[b], k = Math.max(0, cor[a * N + b]); let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || .1; const want = (p.r + q.r) * (1.5 - k * .72), f = d < want ? (d - want) * .055 : d < want * 2.2 ? (d - want) * .0022 * k : 0; dx *= f / d; dy *= f / d;
    p.vx += dx * tight; p.vy += dy * tight; q.vx -= dx * tight; q.vy -= dy * tight;
  }
  for (const c of cells) {
    const j = calm.matches ? 0 : Math.min(4, c.jit * 55 + shock * 3); c.vx = c.vx * .86 + (Math.random() - .5) * j; c.vy = c.vy * .86 + (Math.random() - .5) * j; c.x += c.vx; c.y += c.vy;
    c.x = Math.max(c.r + 6, Math.min(W - c.r - right, c.x)); c.y = Math.max(roof + c.r, Math.min(HH - c.r - 70, c.y));
  }
  shock *= .95;
}
const lerp = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const tone = m => { const f = Math.max(-1, Math.min(1, m / .16)); return `rgb(${f < 0 ? lerp([246, 236, 255], [255, 62, 52], -f) : lerp([246, 236, 255], [30, 205, 172], f)})`; };
let g = $('dish').getContext('2d');
function bridge(a, b, k) {                                       // the skin between two creatures that move together
  const d = Math.hypot(b.x - a.x, b.y - a.y), reach = (a.r + b.r) * (1.02 + k * .42); if (k < .25 || d > reach || d < Math.abs(a.r - b.r)) return;
  const th = Math.atan2(b.y - a.y, b.x - a.x), s = .35 + .75 * (1 - (d - Math.abs(a.r - b.r)) / (reach - Math.abs(a.r - b.r))), pt = (c, u) => [c.x + Math.cos(u) * c.r, c.y + Math.sin(u) * c.r];
  const p1 = pt(a, th - s), p2 = pt(a, th + s), p3 = pt(b, th + Math.PI - s), p4 = pt(b, th + Math.PI + s), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, n = Math.min(a.r, b.r) * .55 * (1 - d / reach + .35), nx = Math.cos(th - Math.PI / 2) * n, ny = Math.sin(th - Math.PI / 2) * n;
  const gr = g.createLinearGradient(a.x, a.y, b.x, b.y); gr.addColorStop(.2, a.col); gr.addColorStop(.8, b.col);
  g.beginPath(); g.moveTo(...p1); g.quadraticCurveTo(mx + nx, my + ny, ...p4); g.lineTo(...p3); g.quadraticCurveTo(mx - nx, my - ny, ...p2); g.closePath(); g.fillStyle = gr; g.fill();
  g.beginPath(); g.moveTo(...p1); g.quadraticCurveTo(mx + nx, my + ny, ...p4); g.moveTo(...p3); g.quadraticCurveTo(mx - nx, my - ny, ...p2); g.strokeStyle = C.ink; g.lineWidth = 2.5; g.stroke();
}
function body(c, t) {
  const wob = calm.matches ? 0 : .025 + Math.min(.09, c.jit * 1.6), n = 22, P = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = c.r * (1 + wob * Math.sin(a * 3 + t * .0021 + c.ph) + wob * .6 * Math.sin(a * 5 - t * .0033 + c.ph)); P.push([c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.beginPath(); g.moveTo(...mid(P[n - 1], P[0])); for (let k = 0; k < n; k++) g.quadraticCurveTo(...P[k], ...mid(P[k], P[(k + 1) % n])); g.closePath();
}
function face(c, t, name, sub) {
  const r = c.r, e = r * .17 * (1 + Math.max(0, Math.min(.8, -c.mood * 4))), ey = c.y - r * .22, blink = Math.sin(t * .0011 + c.ph * 3) > .985; g.strokeStyle = g.fillStyle = C.ink; g.lineWidth = Math.max(1.5, r * .055); g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = c.x + s * r * .3; if (!c.awake || blink) { g.beginPath(); g.arc(x, ey, r * .13, .15 * Math.PI, .85 * Math.PI); g.stroke(); continue; }
    g.beginPath(); g.arc(x, ey, e, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); const a = Math.atan2(mouse.y - ey, mouse.x - x); g.beginPath(); g.arc(x + Math.cos(a) * e * .4, ey + Math.sin(a) * e * .4, e * .45, 0, 7); g.fillStyle = C.ink; g.fill();
  }
  const b = Math.max(-1, Math.min(1, c.mood / .1)) * r * .2, my = c.y + r * .16; g.beginPath(); if (!c.awake) { g.moveTo(c.x - r * .08, my); g.lineTo(c.x + r * .08, my); } else if (c.mood < -.14) g.ellipse(c.x, my + r * .04, r * .13, r * .17, 0, 0, 7); else { g.moveTo(c.x - r * .2, my - b * .3); g.quadraticCurveTo(c.x, my + b, c.x + r * .2, my - b * .3); } g.stroke();
  if (r > 21) { g.fillStyle = C.ink; g.textAlign = 'center'; g.font = `700 ${Math.max(11, Math.min(20, r * .3))}px "Hanken Grotesk",sans-serif`; g.fillText(name, c.x, c.y + r * .6); if (sub && r > 34) { g.font = `500 ${Math.max(11, Math.min(15, r * .22))}px "Hanken Grotesk",sans-serif`; g.fillText(sub, c.x, c.y + r * .84); } }
}
/* A small badge for what each company does. These are our own icons, not company logos. */
const JOB = { AAPL: 'chip', AMD: 'chip', MSFT: 'chip', BAC: 'bank', JPM: 'bank', BBY: 'bag', HD: 'bag', WMT: 'bag', CVX: 'oil', XOM: 'oil', RRC: 'oil', JNJ: 'med', LLY: 'med', MRK: 'med', PFE: 'med', UNH: 'med', KO: 'cup', PEP: 'cup', PG: 'soap', GE: 'gear' };
const ICON = { chip: 'M-6-6H6V6H-6ZM-3-10V-6M3-10V-6M-3 6V10M3 6V10M-10-3H-6M-10 3H-6M6-3H10M6 3H10', bank: 'M-9-3L0-9L9-3ZM-6-3V6M0-3V6M6-3V6M-9 8H9', bag: 'M-7-3H7L8 9H-8ZM-3-3V-6A3 3 0 0 1 3-6V-3', oil: 'M0-10C5-3 7 0 7 3A7 7 0 0 1-7 3C-7 0-5-3 0-10Z', med: 'M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z', cup: 'M-6-4H6L4 9H-4ZM0-4L3-10', soap: 'M-4 3A4 4 0 1 0-4 2.9M4-5A3 3 0 1 0 4-5.1M4 6A3 3 0 1 0 4 5.9', gear: 'M0-4A4 4 0 1 0 .1-4M0-10V-6M0 6V10M-10 0H-6M6 0H10M-7-7L-4-4M4 4L7 7M-7 7L-4 4M4-4L7-7' }, PATHS = Object.fromEntries(Object.entries(ICON).map(([k, d]) => [k, new Path2D(d)]));
function badge(c) { const s = Math.max(.62, Math.min(1.5, c.r / 42)), x = c.x + c.r * .62, y = c.y - c.r * .72; g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fillStyle = '#ffd84a'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2.5; g.stroke(); g.lineWidth = 2; g.lineJoin = 'round'; g.stroke(PATHS[JOB[c.t]]); g.restore(); }
function draw(t) {
  g.clearRect(0, 0, W, HH); const vix = S.mode === 'now' ? H.mood.v.at(-1) : H.mood.v[S.i], n = 7; g.lineWidth = 2; g.strokeStyle = '#1c103818';
  for (let k = 0; k < n; k++) { g.beginPath(); const y0 = HH * (.1 + k / n); for (let x = 0; x <= W; x += 14) g.lineTo(x, y0 + Math.sin(x * .011 + k * 2 + (calm.matches ? 0 : t * .0006)) * vix * .55 + Math.sin(x * .037 - k + (calm.matches ? 0 : t * .001)) * vix * .2); g.stroke(); }
  for (const c of cells) c.col = c.awake ? tone(c.mood) : '#e4dcfa';
  for (let a = 0; a < N; a++) for (let b = 0; b < a; b++) bridge(cells[a], cells[b], cor[a * N + b]);
  const o = [...cells].sort((a, b) => b.r - a.r); for (const c of o) { body(c, t); g.fillStyle = c.col; g.fill(); if (c.i === S.sel) { g.strokeStyle = C.ink; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#ffd84a'; g.lineWidth = 5; } else { g.strokeStyle = C.ink; g.lineWidth = 2.5; } g.stroke(); }
  for (const c of o) face(c, t, S.blind ? '#' + (tag[c.i] + 1) : c.t, hit ? sg(hit[c.i]) : S.mode === 'now' && live[c.t] ? sg(live[c.t].chg) : c.w > .001 ? pc(c.w, 0) : 'hungry');
  if (!S.blind) for (const c of o) if (c.r > 20) badge(c);
  if (S.mode === 'now') coins.forEach((c, k) => { const q = coin[c.t], small = W < 560; c.awake = !!q; c.mood = q ? q.chg * 2.5 : 0; c.jit = q ? .012 : 0; c.beat *= .9; c.r = (small ? 24 : Math.min(38, (HH - roof) / 7.4)) * (1 + c.beat * .22); const f = calm.matches ? 0 : Math.sin(t * .0008 + k * 2) * 7; c.x = small ? W - 30 - k * 54 : W - 58; c.y = small ? HH - 40 + f * .3 : roof + (k + .5) * (HH - roof - 8) / 3 + f * .6; body(c, t); g.fillStyle = q ? tone(c.mood) : '#e4dcfa'; g.fill(); g.setLineDash([7, 5]); g.strokeStyle = C.ink; g.lineWidth = 2.5; g.stroke(); g.setLineDash([]); face(c, t, c.t, q ? sg(q.chg) : ''); });
}

// ---------- sound: pitch follows your money, and more fusion means more dissonance
let au; function hum(mv) { if (!au) return; const t = au.c.currentTime, f = 150 * Math.min(2.5, Math.max(.4, val(you) / 100)); au.a.frequency.setTargetAtTime(f, t, .08); au.b.frequency.setTargetAtTime(f * (1.5 - fused * .44), t, .08); au.f.frequency.setTargetAtTime(500 + Math.abs(mv) * 40000, t, .04); au.g.gain.setTargetAtTime(S.play ? .05 + Math.min(.12, Math.abs(mv) * 2) : 0, t, .06); }
function sound() { if (au) { au.c.close(); au = null; } else { const c = new AudioContext(), a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), q = c.createGain(); a.type = 'triangle'; b.type = 'sawtooth'; f.type = 'lowpass'; q.gain.value = 0; a.connect(f); b.connect(f); f.connect(q); q.connect(c.destination); a.start(); b.start(); au = { c, a, b, f, g: q }; hum(0); } buttons(); }

// ---------- worst days: hit today's portfolio with a real one
const WORST = (() => { const a = []; for (let t = 0; t < H.R.T; t++) { let s = 0; for (let i = 0; i < N; i++) s += H.R.x[t * N + i]; a.push([s, t]); } return a.sort((p, q) => p[0] - q[0]).slice(0, 8).map(p => p[1]); })();
let hit = null, hitN = 0, hitT; function quake() { const t = WORST[hitN++ % WORST.length], w = weights(); hit = H.R.x.slice(t * N, t * N + N); let s = 0; for (let i = 0; i < N; i++) s += w[i] * hit[i]; shock = 1; say(`${day(H.d[t + 1])} ${s < 0 ? 'cost' : 'made'} you ${cash(Math.abs(s) * 100)} in one day`, `That is ${sg(s)}: what your mix would have done on that real day. Press again for another one.`); clearTimeout(hitT); hitT = setTimeout(() => { hit = null; ui(); }, 4500); ui(); }

// ---------- screen
const say = (a, b) => { if ($('t1').textContent !== a) $('t1').textContent = a; if ($('t2').textContent !== b) $('t2').textContent = b; roof = $('say').offsetHeight + 26; }, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
function mode(m, i) {
  if (hit) { clearTimeout(hitT); hit = null; }
  S.mode = m; S.play = false; hum(0); document.querySelector('aside').scrollTop = 0; S.blind = m === 'blind'; S.end = H.R.T; if ($('end').open) $('end').close(); $('cash').value = 0;
  if (m === 'blind') { tag.sort(() => Math.random() - .5); S.i = 1260 + Math.floor(Math.random() * (H.R.T - 1260 - 252)); S.end = S.i + 252; S.sel = 0; } else if (i != null) S.i = i;
  restart(S.mode === 'now' ? mix('mv') : new Float64Array(N).fill(1 / N)); corAt = '';
  for (const b of $('tabs').querySelectorAll('button')) b.setAttribute('aria-selected', b.dataset.m === m);
  $('today').hidden = $('gsec').hidden = $('wire').hidden = m !== 'now'; $('score').hidden = $('foot').hidden = m === 'now'; $('chips').hidden = $('strip').hidden = m === 'blind';
  $('who').innerHTML = cells.map((c, k) => k).sort((a, b) => m === 'blind' ? tag[a] - tag[b] : 0).map(k => `<option value="${k}">${m === 'blind' ? 'Creature #' + (tag[k] + 1) : esc(H.n[k])}</option>`).join(''); $('who').value = S.sel;
  if (m === 'now') today(); else if (m === 'blind') say('You don’t know the year. Survive it.', 'Names and dates are hidden. Feed the calm ones, starve the shaky ones or hide in cash. Beat the machine.'); else say('Travel to any day. Then press play.', 'Click the timeline at the bottom. You, the machine and “all the same” start with equal money.');
  size(); buttons(); ui();
}
let begun = false; function buttons() { $('boom').innerHTML = (!begun && S.mode === 'time' ? '<button class="go" id="begin">Start in August 2008</button>' : S.blind && S.i === start && !S.play ? '<button class="go" id="begin">Start the year</button>' : '') + (!begun && S.mode === 'time' ? '' : (S.mode !== 'now' && !(S.blind && S.i === start) ? `<button id="bf">Feed ${S.blind ? '#' + (tag[S.sel] + 1) : esc(H.n[S.sel])}</button><button id="bs">Starve</button>` : '') + (S.mode === 'now' ? '<button class="go" id="quake">Throw a real crash at it</button>' : (S.blind ? '' : '<button id="luck">Surprise me</button>') + `<button id="snd" aria-pressed="${!!au}">Sound ${au ? 'on' : 'off'}</button>`)); }
$('boom').onclick = e => { if (e.target.id === 'begin') { $('play').click(); buttons(); } if (e.target.id === 'bf') nudge(S.sel, .05); if (e.target.id === 'bs') nudge(S.sel, -.05); if (e.target.id === 'quake') quake(); if (e.target.id === 'snd') sound(); if (e.target.id === 'luck') { mode('time', 130 + Math.floor(Math.random() * (H.R.T - 400))); S.play = true; ui(); } };
let toldAt = 0; function tell() {                               // one plain line about what is going on, at most every 1.6 seconds
  const t = performance.now(); if (t - toldAt < 1600) return; toldAt = t; const o = [...cells].sort((a, b) => a.mood - b.mood), a = o[0], b = o[N - 1], nm = c => S.blind ? 'Creature #' + (tag[c.i] + 1) : H.n[c.i], gap = val(you) / log.at(-1)[1] - 1;
  say(fused > .6 && a.mood < -.12 ? 'They’ve fused. They move as one.' : a.mood < -.25 ? `${nm(a)} is screaming.` : fused > .5 ? 'They’re sticking together.' : b.mood > .25 ? `${nm(b)} is having a great month.` : 'They’re wandering on their own.', `${nm(a)} ${sg(a.mood)} this month, ${nm(b)} ${sg(b.mood)}. You’re ${Math.abs(gap) < .002 ? 'level with' : gap > 0 ? pc(gap) + ' ahead of' : pc(-gap) + ' behind'} the machine.`);
}
let uiAt = 0; function ui() {
  uiAt = performance.now(); sense(); const v = val(you), w = weights();
  $('fv').textContent = pc(fused, 0); $('fuse').firstElementChild.style.width = fused * 100 + '%'; $('ft').textContent = fused > .55 ? 'They move as one animal. Spreading your money won’t save you now.' : fused > .35 ? 'They are starting to stick. Spreading out helps less.' : 'Mostly separate. Spreading your money works.'; $('fd').textContent = S.mode === 'now' ? `Measured on closing prices up to ${day(D().d.at(-1))}.` : '';
  $('cv').textContent = pc(you.c / v, 0); const k = S.sel, L = live[H.t[k]]; $('info').textContent = hit ? `${sg(hit[k])} on that crash day.` : `${pc(w[k])} of your money${S.mode === 'now' && L ? `. $${L.p.toFixed(2)}, ${sg(L.chg)} today` : cells[k].awake ? `. ${sg(cells[k].mood)} in the last month` : '. Asleep: no recent price'}.`; $('starve').disabled = w[k] < .0005;
  if (S.mode === 'now') return;
  if (S.play) tell(); const A = log.at(-1); let pk = 0, dd = 0; for (const o of log) { pk = Math.max(pk, o[0]); dd = Math.min(dd, o[0] / pk - 1); }
  $('val').textContent = cash(v); $('val').className = 'num ' + (v >= 100 ? 'up' : 'dn'); $('vl').textContent = `${sg(v / 100 - 1)} since the start`; $('dd').textContent = v < 99.95 ? `You need ${sg(100 / v - 1)} to get back to even. Worst fall so far: ${pc(dd)}.` : `Worst fall so far: ${pc(dd)}.`;
  $('dt').textContent = S.blind ? `Day ${S.i - start} of 252` : day(H.d[S.i]); $('play').textContent = S.play ? 'Pause' : 'Play'; $('play').disabled = S.i >= S.end; if (!S.blind) strip();
}
// ---------- the graph
let q, PW = 0, PH = 0, tipX = null, near = -1; const LINE = [['You', '#ffd84a'], ['Machine', '#2fd6b5'], ['All the same', '#b9abe6']], font = (k, z = 13) => `${k} ${z}px "Hanken Grotesk",sans-serif`;
const nice = (lo, hi, n) => { const st = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(st)), k = [1, 2, 2.5, 5, 10].find(m => m * p >= st) * p, o = []; for (let v = Math.ceil(lo / k) * k; v <= hi; v += k) o.push(v); return o; };
function pill(x, y, rows, ink = '#1c1038', bg = '#f4efff') { q.font = font(700, 14); const w = Math.max(...rows.map(r => q.measureText(r).width)) + 22, h = rows.length * 19 + 12; x = Math.max(4, Math.min(PW - w - 4, x)); y = Math.max(4, Math.min(PH - h - 4, y)); q.fillStyle = bg; q.beginPath(); q.roundRect(x, y, w, h, 12); q.fill(); q.fillStyle = ink; q.textAlign = 'left'; rows.forEach((r, i) => { q.font = font(i ? 500 : 700, 14); q.fillText(r, x + 11, y + 20 + i * 19); }); }
function head(x, y, col, mood, t, name) { const was = g, c = { x, y, r: 15, mood, jit: .01, ph: name.length, awake: true }; g = q; body(c, t); q.fillStyle = col; q.fill(); q.strokeStyle = C.ink; q.lineWidth = 2; q.stroke(); face(c, t, '', ''); g = was; }
function graph(t) { if (!PW) return; q.clearRect(0, 0, PW, PH); S.mode === 'now' ? futures(t) : race(t); }
function race(t) {
  const n = log.length, span = Math.max(60, n - 1), L = PW < 560 ? 46 : 60, Rr = PW - (PW < 560 ? 96 : 150), top = 40, bot = PH - 26, X = i => L + i / span * (Rr - L);
  let lo = 96, hi = 104; for (const r of log) for (const v of r) { if (v < lo) lo = v; if (v > hi) hi = v; } const pad = (hi - lo) * .06; lo -= pad; hi += pad; const Y = v => bot - (v - lo) / (hi - lo) * (bot - top), st = Math.max(1, Math.floor(n / (Rr - L)));
  for (let x = L; x < X(n - 1); x += 3) { const v = H.mood.v[start + Math.min(n - 1, Math.round((x - L) / (Rr - L) * span))]; if (v > 22) { q.fillStyle = `rgba(255,75,62,${Math.min(.42, (v - 22) / 95)})`; q.fillRect(x, top - 8, 3, bot - top + 8); } }
  q.font = font(500); q.textAlign = 'right'; q.lineWidth = 1; for (const v of nice(lo, hi, PH < 220 ? 3 : 5)) { q.strokeStyle = '#ffffff1c'; q.beginPath(); q.moveTo(L, Y(v)); q.lineTo(Rr, Y(v)); q.stroke(); q.fillStyle = '#b9abe6'; q.fillText(short(v), L - 8, Y(v) + 4); }
  q.strokeStyle = '#ffffff88'; q.setLineDash([3, 5]); q.beginPath(); q.moveTo(L, Y(100)); q.lineTo(Rr, Y(100)); q.stroke(); q.setLineDash([]);
  const idx = []; for (let i = 0; i < n; i += st) idx.push(i); if (idx.at(-1) !== n - 1) idx.push(n - 1);
  for (let k = 1; k < idx.length; k++) { const a = idx[k - 1], b = idx[k]; q.fillStyle = log[b][0] >= log[b][1] ? 'rgba(47,214,181,.34)' : 'rgba(255,75,62,.36)'; q.beginPath(); q.moveTo(X(a), Y(log[a][0])); q.lineTo(X(b) + .4, Y(log[b][0])); q.lineTo(X(b) + .4, Y(log[b][1])); q.lineTo(X(a), Y(log[a][1])); q.fill(); }
  q.lineJoin = q.lineCap = 'round'; for (const k of [2, 1, 0]) { q.beginPath(); idx.forEach((i, j) => q[j ? 'lineTo' : 'moveTo'](X(i), Y(log[i][k]))); q.strokeStyle = LINE[k][1]; q.lineWidth = k ? 2.5 : 5; q.stroke(); }
  if (!S.blind) { let lx = -1e9, lane = 0; q.textAlign = 'left'; q.font = font(500); for (const e of EV) { const i = e.i - start; if (i < 0 || i > n - 1) continue; const x = X(i), w = q.measureText(e.t).width; q.strokeStyle = '#ffffff66'; q.lineWidth = 1; q.beginPath(); q.moveTo(x, top - 8); q.lineTo(x, bot); q.stroke(); if (x > lx) { q.fillStyle = '#f4efff'; q.fillText(e.t, Math.min(x, PW - w - 4), 20); lx = Math.min(x, PW - w - 4) + w + 14; } } }
  q.fillStyle = '#b9abe6'; q.textAlign = 'left'; q.fillText(S.blind ? 'Day 0' : day(H.d[start]), L, PH - 7); if (X(n - 1) > L + 210) { q.textAlign = 'right'; q.fillText(S.blind ? 'Day ' + (n - 1) : day(H.d[S.i]), X(n - 1), PH - 7); }
  const x = X(n - 1), ys = [0, 1, 2].map(k => ({ k, v: log[n - 1][k], y: Y(log[n - 1][k]) })).filter(o => o.k !== 2 || Math.abs(log[n - 1][2] - log[n - 1][0]) > .05).sort((a, b) => a.y - b.y); for (let p = 1; p < ys.length; p++) ys[p].y = Math.max(ys[p].y, ys[p - 1].y + 36); const over = ys.at(-1).y - (bot - 6); if (over > 0) for (const o of ys) o.y -= over;
  for (const o of ys) { const m = n > 22 ? log[n - 1][o.k] / log[n - 22][o.k] - 1 : 0; head(x + 14, o.y, LINE[o.k][1], m, t, LINE[o.k][0]); q.textAlign = 'left'; q.fillStyle = LINE[o.k][1]; q.font = font(700, o.k ? 13 : 16); q.fillText(PW < 560 ? short(o.v) : LINE[o.k][0], x + 34, o.y + (PW < 560 ? 5 : -2)); if (PW >= 560) { q.font = font(500, 13); q.fillText(cash(o.v), x + 34, o.y + 14); } }
  if (tipX != null && n > 1) { const i = Math.max(0, Math.min(n - 1, Math.round((tipX - L) / (Rr - L) * span))), u = X(i), v = log[i]; q.strokeStyle = '#fff'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(u, top - 8); q.lineTo(u, bot); q.stroke(); for (const k of [2, 1, 0]) { q.beginPath(); q.arc(u, Y(v[k]), 5, 0, 7); q.fillStyle = LINE[k][1]; q.fill(); } pill(u + (u > PW / 2 ? -190 : 14), top, [S.blind ? 'Day ' + i : day(H.d[start + i]), 'You ' + cash(v[0]), 'Machine ' + cash(v[1]), 'All the same ' + cash(v[2]), 'Fear (VIX) ' + H.mood.v[start + i].toFixed(0)]); }
}
let FQ = null; function fan() {                                  // your mix, carried through the 63 days after each look-alike
  const w = weights(), inv = w.reduce((a, b) => a + b, 0), u = w.map(v => v / (inv || 1));
  FQ = gs.map(o => { let v = 1; const p = inv < 1e-6 ? new Float64Array(63) : E.hold(E.row(H.R, o.t, o.t + 63), u).p; return { t: o.t, p: [1, ...Array.from(p, r => { v *= 1 + r; return 1 - inv + inv * v; })] }; });
  const e = FQ.map(o => o.p[63] - 1).sort((a, b) => a - b), bad = e.filter(v => v < -1e-9).length; $('gt').textContent = `Your mix lost money after ${bad} of ${e.length}. Worst ${sg(e[0])}, middle ${sg(e[12])}, best ${sg(e.at(-1))}.`;
}
function futures(t) {
  if (!FQ) return; const L = PW < 560 ? 46 : 60, Rr = PW - (PW < 560 ? 60 : 130), top = 46, bot = PH - 26, all = FQ.flatMap(o => o.p); let lo = Math.min(.98, ...all), hi = Math.max(1.02, ...all); const pad = (hi - lo) * .05; lo -= pad; hi += pad; const X = i => L + i / 63 * (Rr - L), Y = v => bot - (v - lo) / (hi - lo) * (bot - top), at63 = p => Array.from({ length: 64 }, (_, i) => FQ.map(o => o.p[i]).sort((a, b) => a - b)[p]);
  q.fillStyle = '#f4efff'; q.textAlign = 'left'; q.font = font(700, PW < 560 ? 14 : 17); q.fillText(PW < 740 ? '25 days that felt like today, and what came next' : 'The 25 days that felt most like today, and what your mix did in the 3 months after', L, 24);
  q.font = font(500); q.textAlign = 'right'; for (const v of nice(lo, hi, PH < 220 ? 3 : 5)) { q.strokeStyle = '#ffffff1c'; q.lineWidth = 1; q.beginPath(); q.moveTo(L, Y(v)); q.lineTo(Rr, Y(v)); q.stroke(); q.fillStyle = '#b9abe6'; q.fillText(short(v * 100), L - 8, Y(v) + 4); }
  const a = at63(2), b = at63(22), m = at63(12); q.beginPath(); a.forEach((v, i) => q[i ? 'lineTo' : 'moveTo'](X(i), Y(v))); for (let i = 63; i >= 0; i--) q.lineTo(X(i), Y(b[i])); q.closePath(); q.fillStyle = 'rgba(185,171,230,.2)'; q.fill();
  near = -1; if (tipX != null) { const i = Math.max(1, Math.min(63, Math.round((tipX - L) / (Rr - L) * 63))); let bd = 26; FQ.forEach((o, k) => { const d = Math.abs(Y(o.p[i]) - tipY); if (d < bd) { bd = d; near = k; } }); }
  FQ.forEach((o, k) => { q.beginPath(); o.p.forEach((v, i) => q[i ? 'lineTo' : 'moveTo'](X(i), Y(v))); q.strokeStyle = o.p[63] < 1 ? '#ff7a6f' : '#2fd6b5'; q.globalAlpha = near < 0 ? .62 : k === near ? 1 : .16; q.lineWidth = k === near ? 5 : 1.8; q.stroke(); q.beginPath(); q.arc(X(63) + 7, Y(o.p[63]), k === near ? 7 : 4, 0, 7); q.fillStyle = q.strokeStyle; q.fill(); q.globalAlpha = 1; });
  q.beginPath(); m.forEach((v, i) => q[i ? 'lineTo' : 'moveTo'](X(i), Y(v))); q.strokeStyle = '#ffd84a'; q.lineWidth = near < 0 ? 4.5 : 1.5; q.stroke(); if (near < 0) { head(X(63) + 26, Y(m[63]), '#ffd84a', m[63] - 1, t, 'mid'); if (PW >= 560) { q.fillStyle = '#ffd84a'; q.textAlign = 'left'; q.font = font(700, 14); q.fillText('Middle', X(63) + 46, Y(m[63]) - 1); q.font = font(500, 13); q.fillText(short(m[63] * 100), X(63) + 46, Y(m[63]) + 15); } }
  q.fillStyle = '#b9abe6'; q.font = font(500); q.textAlign = 'left'; q.fillText('That day', L, PH - 7); q.textAlign = 'right'; q.fillText('3 months later', X(63), PH - 7);
  if (near >= 0) { const o = FQ[near]; pill(tipX + (tipX > PW / 2 ? -220 : 16), tipY - 30, ['From ' + day(H.d[o.t]), `${sg(o.p[63] - 1)}, so ${cash(o.p[63] * 100)}`, 'Click to live it']); }
}
let tipY = 0; $('plot').onpointermove = e => { const b = $('plot').getBoundingClientRect(); tipX = e.clientX - b.left; tipY = e.clientY - b.top; }; $('plot').onpointerleave = () => { tipX = null; }; $('plot').onclick = () => { if (S.mode === 'now' && near >= 0) { const o = FQ[near].t; tipX = null; mode('time', o); S.play = true; ui(); } };
let base; function strip() { $('strip').setAttribute('aria-valuenow', S.i); $('strip').setAttribute('aria-valuetext', day(H.d[S.i]));
  const c = $('strip'), w = c.clientWidth, h = 58, r = devicePixelRatio || 1; if (!w) return; const X = i => i / H.R.T * w;
  if (!base || base.width !== Math.round(w * r)) { base = document.createElement('canvas'); base.width = Math.round(w * r); base.height = h * r; const q = base.getContext('2d'); q.scale(r, r); q.fillStyle = '#8f7be0'; for (let x = 0; x < w; x += 2) { const i = Math.min(H.d.length - 1, Math.round(x / w * H.R.T)); const v = H.mood.v[i]; q.fillStyle = v > 35 ? '#ff4b3e' : v > 25 ? '#ffd84a' : '#8f7be0'; const y = Math.min(38, v * .55); q.fillRect(x, 42 - y, 1.6, y); } q.fillStyle = '#cfc4f5'; q.font = '13px "Hanken Grotesk",sans-serif'; for (let y = 1990; y <= 2020; y += w < 600 ? 10 : 5) q.fillText(y, Math.min(X(at(y + '-01-02')), w - 30), 56); }
  c.width = base.width; c.height = base.height; const q = c.getContext('2d'); q.drawImage(base, 0, 0); q.scale(r, r); q.fillStyle = '#fff'; q.fillRect(X(S.i) - 1.5, 0, 3, 44); q.beginPath(); q.arc(X(S.i), 5, 5, 0, 7); q.fill();
}

// ---------- today
let gs = []; function today() {
  const m = H.mood, L = m.d.length - 1, v = m.v[L], age = Math.floor(Date.now() / 864e5) - m.d[L]; gs = M.ghosts(F, L, H.R.T - 63);
  say(`The market is ${v < 15 ? 'sleepy' : v < 20 ? 'calm' : v < 28 ? 'nervous' : v < 40 ? 'scared' : 'screaming'}. It feels like ${MON[new Date(H.d[gs[0].t] * 864e5).getUTCMonth()]} ${new Date(H.d[gs[0].t] * 864e5).getUTCFullYear()}.`, Object.keys(live).length ? 'The creatures show today’s live prices. Click one to feed it.' : recent ? `Creatures use closing prices up to ${day(recent.d.at(-1))}. Click one to feed it.` : 'The stocks sleep until you connect live prices, at the bottom of the panel. You can still feed them.');
  $('tiles').innerHTML = `<div><small>Fear (VIX)</small><b>${v.toFixed(1)}</b></div><div><small>Oil (Brent)</small><b>$${m.o[L].toFixed(0)}</b></div><div><small>Bitcoin</small><b id="btc">…</b></div><small style="grid-column:1/-1">VIX and oil as of ${day(m.d[L])}${age > 6 ? ', which is old' : ''}.</small>`;
  $('gl').innerHTML = gs.slice(0, 5).map(g => `<button data-t="${g.t}"><span>${day(H.d[g.t])}</span><span>Go there →</span></button>`).join(''); fan(); status();
}
function status() {
  const b = coin.BTC; if ($('btc')) $('btc').textContent = b ? '$' + (b.p / 1000).toFixed(1) + 'k' : feed.coin === 'off' ? 'Offline' : '…';
  $('feeds').innerHTML = ['BTC', 'ETH', 'SOL'].filter(k => coin[k]).map(k => `<span>${k} <b>$${coin[k].p.toLocaleString('en-US', { maximumFractionDigits: 2 })}</b> ${sg(coin[k].chg)}</span>`).join('') || `<span>${feed.coin === 'off' ? 'Live crypto can’t connect here' : 'Connecting to live crypto'}</span>`;
}

// ---------- blind year
function finish() {
  const [a, b, c] = log.at(-1), lazy = Math.abs(a - c) < .15, won = !lazy && a > b && a > c, n = +(store.get('n') || 0) + 1, k = +(store.get('w') || 0) + won; store.set('n', n); store.set('w', k);
  $('eh').textContent = won ? 'You beat them both' : lazy ? 'You did nothing' : a > b ? 'You beat the machine, but not laziness' : 'The machine beat you';
  $('ep').textContent = `It was ${day(H.d[start])} to ${day(H.d[S.end])}. You finished with ${cash(a)}, the crash-shy machine with ${cash(b)}, and feeding all the same with ${cash(c)}. A win means beating both. Your record: ${k} of ${n}.`; $('end').showModal(); $('again').focus();
}

// ---------- hands
const changed = () => { if (log && S.mode !== 'now') log.at(-1)[0] = val(you); sense(); ui(); if (S.mode === 'now') fan(); };
function nudge(i, by) { const w = weights(), a = Math.max(0, Math.min(1, w[i] + by)), cash = you.c / val(you), pool = 1 - w[i]; if (pool < 1e-9 && by > 0) return; if (by > 0) { const f = (1 - a) / pool; trade(w.map((v, k) => k === i ? a : v * f)); } else { const rest = pool - cash, f = rest > 1e-9 ? (1 - a - cash) / rest : 0; trade(w.map((v, k) => k === i ? a : v * f)); } $('cash').value = Math.round(you.c / val(you) * 20) * 5; S.sel = i; $('who').value = i; changed(); buttons(); }
$('feed').onclick = () => nudge(S.sel, .05); $('starve').onclick = () => nudge(S.sel, -.05); $('who').onchange = e => { S.sel = +e.target.value; ui(); buttons(); };
$('dish').onpointermove = e => { const b = $('dish').getBoundingClientRect(); mouse = { x: e.clientX - b.left, y: e.clientY - b.top }; };
$('dish').onclick = e => { const b = $('dish').getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, c = cells.filter(c => Math.hypot(c.x - x, c.y - y) < c.r).sort((p, q) => p.r - q.r)[0]; if (c) nudge(c.i, .05); };
$('bots').onclick = e => { const m = e.target.dataset.b; if (!m) return; let inv = 1 - you.c / val(you); if (inv < .001) { inv = 1; $('cash').value = 0; } trade(mix(m).map(v => v * inv)); changed(); };
$('cash').oninput = e => { const w = weights(), s = w.reduce((a, b) => a + b, 0), k = 1 - e.target.value / 100; trade(s > 1e-6 ? w.map(v => v / s * k) : new Float64Array(N).fill(k / N)); changed(); };
$('amt').value = S.money; $('amt').oninput = e => { const v = Math.round(+e.target.value); if (v >= 1000 && v <= 1e9) { S.money = v; store.set('yen', v); ui(); } };
$('play').onclick = () => { S.play = !S.play; if (!begun) { begun = true; buttons(); } last = 0; au?.c.resume(); hum(0); ui(); };
$('tabs').onclick = e => { if (e.target.dataset.m) mode(e.target.dataset.m); };
$('chips').innerHTML = CHIPS.map(c => `<button data-d="${c[1]}">${c[0]}</button>`).join(''); $('chips').onclick = e => { if (e.target.dataset.d) { begun = true; mode('time', at(e.target.dataset.d)); S.play = true; ui(); } };
$('gl').onclick = e => { const b = e.target.closest('button'); if (b) mode('time', +b.dataset.t); };
let drag = false; const jump = e => { const b = $('strip').getBoundingClientRect(); go(Math.round((e.clientX - b.left) / b.width * H.R.T)); }, go = i => { if (!begun) { begun = true; buttons(); } S.end = H.R.T; S.i = Math.max(130, Math.min(H.R.T - 5, i)); S.play = false; hum(0); const w = weights(); restart(w); const s = w.reduce((a, v) => a + v, 0); you.c = 100 * (1 - s); ui(); };
$('strip').onpointerdown = e => { drag = true; $('strip').setPointerCapture(e.pointerId); jump(e); }; $('strip').onpointermove = e => { if (drag) jump(e); }; $('strip').onpointerup = $('strip').onpointercancel = () => { drag = false; };
const up = () => scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); $('again').onclick = () => { mode('blind'); up(); }; $('look').onclick = () => { const s = start; mode('time', s); S.end = Math.min(H.R.T, s + 252); S.play = true; begun = true; buttons(); ui(); up(); };
$('strip').onkeydown = e => { const d = { ArrowLeft: -21, ArrowRight: 21, PageUp: -252, PageDown: 252 }[e.key]; if (d) { e.preventDefault(); go(S.i + d); } };
addEventListener('keydown', e => { if (e.key === ' ' && S.mode !== 'now' && e.target === $('dish')) { e.preventDefault(); $('play').click(); } });

// ---------- live wires
{ const v = +store.get('yen'); if (v >= 1000 && v <= 1e9) { S.money = v; $('amt').value = v; } }
let hang, tryNo = 0; async function connect(key) {
  const me = ++tryNo;
  $('ws').textContent = 'Connecting…'; try { hang?.(); live = {}; const off = await M.stocks(key, H.t, (s, p, chg, trade) => { if (me !== tryNo) return; fresh = true; live[s] = { p, chg }; if (trade && S.mode === 'now') { const c = cells[H.t.indexOf(s)]; c.vx += (Math.random() - .5) * 3; c.vy -= 1.5; } }, st => { if (me === tryNo) $('ws').textContent = st === 'open' ? 'Live. Stocks twitch on every trade while US markets are open (23:30 to 6:00 in Japan during winter).' : 'The live link dropped. Trying again.'; }); if (me !== tryNo) { off(); return false; } hang = off; if (S.mode === 'now') { today(); ui(); } return true; }
  catch (x) { if (me !== tryNo) return false; $('ws').textContent = x.message.startsWith('Finnhub') ? x.message : 'Can’t reach Finnhub from this page.'; return false; }
}
$('kf').onsubmit = async e => { e.preventDefault(); const k = $('key').value.trim(); if (!k) return; if (await connect(k)) { if ($('keep').checked) store.set('key', k); $('key').value = ''; } };
$('forget').onclick = () => { tryNo++; store.set('key', null); hang?.(); hang = null; live = {}; $('key').value = ''; $('ws').textContent = 'Key forgotten.'; if (S.mode === 'now') { today(); ui(); } };
M.crypto((k, p, chg) => { coin[k] = { p, chg }; const c = coins.find(c => c.t === k); if (c) c.beat = 1; dirty = true; }, s => { feed.coin = s; dirty = true; });
M.refreshMood(H.mood).then(() => { F = M.feelings(H.mood); if (S.mode === 'now') today(); }, () => {});
M.recent(H).then(r => { recent = r; corAt = ''; if (S.mode === 'now') { restart(mix('mv')); today(); ui(); } }, () => {});

// ---------- heartbeat
function size() { roof = $('say').offsetHeight + 26; { const c = $('plot'), r = devicePixelRatio || 1, w = c.parentElement.clientWidth, h = c.parentElement.clientHeight; if (w && (w !== PW || h !== PH)) { c.width = Math.round(w * r); c.height = Math.round(h * r); q = c.getContext('2d'); q.setTransform(r, 0, 0, r, 0, 0); PW = w; PH = h; } } const c = $('dish'), r = devicePixelRatio || 1, w = c.parentElement.clientWidth, h = c.parentElement.clientHeight; if (!w || (w === W && h === HH && c.width === Math.round(w * r))) return; const f = !W; c.width = Math.round(w * r); c.height = Math.round(h * r); g.setTransform(r, 0, 0, r, 0, 0); cells.forEach((q, i) => { if (f) { const a = i * 2.4, d = Math.sqrt(i / N); q.x = w / 2 + Math.cos(a) * d * w * .36; q.y = h * .55 + Math.sin(a) * d * h * .3; } else { q.x *= w / W; q.y *= h / HH; } }); W = w; HH = h; }
let last = 0, dirty = false, fresh = false, owed = 0; function frame(t) {
  const dtm = last ? Math.min(100, t - last) : 16; last = t; if (S.play) { owed += dtm / 1000 * +$('speed').value; while (owed >= 1 && S.play) { owed--; step(); } if (t - uiAt > 110) ui(); } else owed = 0;
  if (fresh && S.mode === 'now' && t - uiAt > 500) { fresh = false; ui(); }
  if (dirty) { dirty = false; status(); }
  sense(); physics(); draw(t); graph(t); requestAnimationFrame(frame);
}
const ro = new ResizeObserver(() => { size(); if (S.mode === 'now') fan(); else ui(); }); ro.observe($('tank')); ro.observe($('plotbox')); addEventListener('visibilitychange', () => { if (document.hidden) { au?.g.gain.setTargetAtTime(0, au.c.currentTime, .05); } last = 0; });
mode('time', at('2008-08-28')); say('Twenty real companies, weeks before the 2008 crash', 'Each creature is one company. Bigger means it holds more of your money. Press start, then feed the ones you like and starve the rest.'); ui(); for (let k = 0; k < 160; k++) { sense(); for (const c of cells) c.r = c.goal; physics(); } requestAnimationFrame(frame);
const k = store.get('key'); if (k) { $('keep').checked = true; connect(k); }
}
