{
const $ = i => document.getElementById(i), E = Engine, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pc = (v, d = 1) => (v < 0 && +(v * 100).toFixed(d) !== 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%';
const NAME = { ew: 'Equal weight', mv: 'Min variance', cvar: 'Min CVaR', rp: 'Risk parity', ms: 'Max Sharpe', you: 'You' };
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), dt = d => new Date(d * 864e5);
const day = d => `${dt(d).getUTCDate()} ${MON[dt(d).getUTCMonth()]} ${dt(d).getUTCFullYear()}`, num = s => Date.parse(s) / 864e5;
const CRISES = [['Russia default', '1998-07-17', '1998-10-08'], ['Dot-com bust', '2000-09-01', '2002-10-09'], ['Financial crisis', '2007-10-09', '2009-03-09'], ['US downgrade', '2011-07-22', '2011-10-03'], ['Oil collapse', '2014-06-20', '2016-02-11'], ['Covid', '2020-02-19', '2020-03-23'], ['Inflation and Ukraine', '2022-01-03', '2022-10-12']];
const LOOK = 1260;

// ---------- data
function unpack() {
  const s = atob(DATA.r), C = DATA.tickers.length + 1, T = DATA.dates.length - 1, N = C - 1, x = new Float64Array(T * N), oil = [DATA.oil0]; let L = 0;
  for (let t = 0; t < T; t++) for (let i = 0; i < C; i++) {
    const k = (t * C + i) * 2; let v = s.charCodeAt(k) | s.charCodeAt(k + 1) << 8; if (v > 32767) v -= 65536;
    if (i < N) x[t * N + i] = Math.expm1(v / 1e4); else { L += v; oil.push(DATA.oil0 * Math.exp(L / 1e4)); }
  }
  return { t: DATA.tickers, n: DATA.names, d: DATA.dates, R: { T, N, x }, oil };
}
const HOME = unpack(); let D = HOME;
const S = { on: null, i: 0, j: 0, name: '', risk: 'cvar', app: 5, cap: 100, alpha: .95, view: 'dd' };
let months, F, fit, cols, W, you, walkRes, paths, look;
const at = d => { let i = D.d.findIndex(v => v >= d); return i < 0 ? D.d.length - 1 : i; };

function useData(d) {
  D = d; S.on = new Set(d.t.keys()); look = Math.min(LOOK, Math.floor(d.R.T / 2)); months = [];
  let a = 0; const key = i => dt(D.d[i]).getUTCFullYear() * 12 + dt(D.d[i]).getUTCMonth();
  for (let i = 1; i <= D.R.T; i++) if (i === D.R.T || key(i + 1) !== key(i)) {
    const v = []; for (let k = 0; k < D.R.N; k++) { let g = 1; for (let t = a; t < i; t++) g *= 1 + D.R.x[t * D.R.N + k]; v.push(g - 1); }
    months.push({ a, b: i, v }); a = i;
  }
  const ok = CRISES.map((c, k) => ({ c, k, i: at(num(c[1])), j: at(num(c[2])) })).filter(o => num(o.c[1]) >= D.d[0] && num(o.c[2]) <= D.d.at(-1) && o.i >= look && o.j > o.i + 5);
  $('crises').innerHTML = ok.map(o => `<button data-k="${o.k}">${o.c[0]} <span>${o.c[1].slice(0, 4)}</span></button>`).join('');
  $('oilbox').hidden = !D.oil;
  $('stocks').innerHTML = D.t.map((t, i) => `<button data-i="${i}" aria-pressed="true" title="${esc(D.n[i])}">${esc(t)}</button>`).join('');
  const f = ok.find(o => o.k === 2) || ok.at(-1); f ? crisis(f.k) : custom(months.find(m => m.a >= look)?.a ?? look);
}
function crisis(k) { const c = CRISES[k]; S.i = at(num(c[1])); S.j = at(num(c[2])); S.name = c[0]; mark(k); refit(); }
function custom(i) { S.i = Math.max(look, Math.min(i, D.R.T - 21)); S.j = Math.min(D.R.T, S.i + 252); S.name = ''; mark(-1); refit(); }
function mark(k) { for (const b of $('crises').children) b.setAttribute('aria-pressed', +b.dataset.k === k); }

// ---------- map
const STOP = [[-.02, 23, 35, 92], [.03, 59, 79, 216], [.08, 79, 193, 198], [.15, 247, 228, 99], [.25, 232, 69, 44]];
function heat(loss) {
  if (loss <= STOP[0][0]) return 'rgb(23,35,92)'; if (loss >= .25) return 'rgb(232,69,44)';
  const k = STOP.findIndex(s => s[0] > loss), a = STOP[k - 1], b = STOP[k], f = (loss - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map(c => Math.round(a[c] + (b[c] - a[c]) * f))})`;
}
const geo = { l: 52, t: 6, b: 46 };
function drawMap() {
  const c = $('map'), w = c.clientWidth, h = c.clientHeight, r = devicePixelRatio || 1; if (!w) return;
  c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.scale(r, r);
  const n = D.R.N, cw = (w - geo.l) / months.length, ch = (h - geo.t - geo.b) / n; geo.cw = cw; geo.ch = ch;
  g.font = '13px "Hanken Grotesk",sans-serif'; g.textBaseline = 'middle';
  months.forEach((m, x) => m.v.forEach((v, y) => { g.fillStyle = heat(-v); g.fillRect(geo.l + x * cw, geo.t + y * ch, cw + .4, ch - 1); }));
  g.fillStyle = '#c3b6ec'; const every = Math.ceil(14 / ch);
  D.t.forEach((t, y) => { if (y % every === 0) g.fillText(t.slice(0, 6), 0, geo.t + (y + .5) * ch); });
  const X = i => geo.l + (i / D.R.T) * (w - geo.l), base = h - geo.b + 6;
  g.fillStyle = '#8d9bff'; g.fillRect(X(S.i - look), base, X(S.i) - X(S.i - look), 5); g.fillStyle = '#fff'; g.fillRect(X(S.i), base, Math.max(3, X(S.j) - X(S.i)), 5);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(X(S.i) - 1, geo.t - 3, Math.max(4, X(S.j) - X(S.i)) + 2, h - geo.t - geo.b + 4);
  g.fillStyle = '#c3b6ec'; g.textAlign = 'center'; let last = -99;
  months.forEach((m, x) => { const d = dt(D.d[m.a + 1]), px = geo.l + x * cw; if (d.getUTCMonth() === 0 && d.getUTCFullYear() % (w < 600 ? 10 : 5) === 0 && px - last > 40 && px < w - 14) { g.fillText(d.getUTCFullYear(), px + 6, h - 14); last = px; } });
}
const cell = e => { const b = $('map').getBoundingClientRect(), x = Math.floor((e.clientX - b.left - geo.l) / geo.cw), y = Math.floor((e.clientY - b.top - geo.t) / geo.ch); return months[x] && y >= 0 && y < D.R.N ? { m: months[x], y } : null; };
const TIP = () => `Blue bar: the ${look === LOOK ? 'five years' : 'days'} you can learn from. White box: what hits you.`;

// ---------- small chart helper
const ticks = (a, b, n) => { const s = (b - a) / n, p = 10 ** Math.floor(Math.log10(s)), k = [1, 2, 2.5, 5, 10].find(m => m * p >= s) * p, o = []; for (let v = Math.ceil(a / k - 1e-9) * k; v <= b + 1e-9; v += k) o.push(Math.abs(v) < 1e-12 ? 0 : v); return o; };
const line = (pts, c, w = 2) => `<path d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="var(--${c})" stroke-width="${w}" stroke-linejoin="round"/>`;
const grid = (y, ts, l, r, f) => ts.map(v => `<line x1="${l}" x2="${r}" y1="${y(v)}" y2="${y(v)}" stroke="#5b4899"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${f(v)}</text>`).join('');
function dates(ds, x, bot, w) {
  const n = Math.max(2, Math.floor(w / 110)), span = ds.at(-1) - ds[0]; let o = '';
  for (let k = 0; k < n; k++) { const i = Math.round(k * (ds.length - 1) / (n - 1)), d = dt(ds[i]); o += `<text x="${x(i)}" y="${bot}" text-anchor="${k ? k === n - 1 ? 'end' : 'middle' : 'start'}">${span < 120 ? d.getUTCDate() + ' ' : ''}${span < 3000 ? MON[d.getUTCMonth()] + ' ' : ''}${d.getUTCFullYear()}</text>`; }
  return o;
}

// ---------- build
let timer; const soon = () => { clearTimeout(timer); timer = setTimeout(refit, 120); };
function refit() {
  cols = [...S.on].sort((a, b) => a - b); fit = E.pick(E.row(D.R, S.i - look, S.i), cols);
  const o = { alpha: S.alpha, cap: S.cap / 100 }; F = E.frontiers(fit, o); W = {}; for (const m of E.METHODS) W[m] = E.solve(m, fit, o);
  $('btitle').textContent = `It is ${day(D.d[S.i])}. Build it.`;
  $('bsub').textContent = `You can see prices from ${day(D.d[S.i - look])} to today. You don’t know what comes next.`;
  $('ftitle').textContent = `Risk and return in the ${look === LOOK ? 'five years' : look + ' days'} before`; $('tip').textContent = TIP(); drawMap(); choose();
}
function choose() {
  const L = F[S.risk], P = L[Math.min(S.app, L.length - 1)]; you = P;
  $('app').value = S.app; $('appv').textContent = pc(P.ret * 252) + ' a year'; $('cap').value = S.cap;
  $('capv').textContent = pc(Math.max(S.cap / 100, 1 / cols.length), 0); $('alpha').value = String(S.alpha).replace('0.', '.');
  for (const b of $('risk').children) b.setAttribute('aria-pressed', b.dataset.v === S.risk);
  drawFront(); drawHold(); crash();
}
function drawFront() {
  const s = $('front'), w = s.clientWidth, h = 380, l = 46, b = h - 44, r = w - 12; if (!w) return;
  const pt = Object.fromEntries(E.METHODS.map(m => { const p = E.series(fit, W[m]); return [m, { cvar: E.cvar(p, S.alpha), ret: p.reduce((a, v) => a + v, 0) / p.length }]; }));
  const all = [...F.mv, ...F.cvar, ...Object.values(pt)], xs = all.map(p => p.cvar), ys = all.map(p => p.ret * 252);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); const px = (x1 - x0) * .08 || .001, py = (y1 - y0) * .1 || .01; x0 -= px; x1 += px; y0 -= py; y1 += py;
  const X = v => l + (v - x0) / (x1 - x0) * (r - l), Y = v => b - (v - y0) / (y1 - y0) * (b - 12);
  let o = grid(Y, ticks(y0, y1, 5), l, r, v => pc(v, 0)) + ticks(x0, x1, w < 500 ? 3 : 6).map(v => `<text x="${X(v)}" y="${b + 20}" text-anchor="middle">${pc(v)}</text>`).join('') + `<text x="${r}" y="${b + 40}" text-anchor="end">Average loss on a bad day</text><text x="${l + 6}" y="10">Average return a year</text>`;
  for (const m of ['mv', 'cvar']) o += line(F[m].map(p => [X(p.cvar), Y(p.ret * 252)]), m, 3);
  const yx = X(you.cvar), yy = Y(you.ret * 252), boxes = [[yx - 14, yy - 14, 64, 28]], dots = E.METHODS.map(m => [m, X(pt[m].cvar), Y(pt[m].ret * 252)]);
  for (const [, x, y] of dots) boxes.push([x - 7, y - 7, 14, 14]);
  for (const m of ['mv', 'cvar']) F[m].forEach((p, k, a) => { if (k) for (let f = 0; f <= 1; f += .1) boxes.push([X(a[k - 1].cvar + (p.cvar - a[k - 1].cvar) * f) - 2, Y((a[k - 1].ret + (p.ret - a[k - 1].ret) * f) * 252) - 2, 4, 4]); });
  let leads = '', marks = '';
  for (const [m, x, y] of dots) {
    const tw = NAME[m].length * 7.4, hit = q => q[0] < l + 2 || q[0] + tw > r + 8 || q[1] < 24 || q[1] > b - 3 || boxes.some(z => q[0] < z[0] + z[2] && q[0] + tw > z[0] && q[1] - 12 < z[1] + z[3] && q[1] + 4 > z[1]);
    let q; for (const dx of [12, 30, 55, 85, 120, 160]) for (const dy of [4, 20, -10, 36, -26, 52]) if (!q && !hit([x + dx, y + dy])) q = [x + dx, y + dy];
    q ||= [x + 12, y + 4]; boxes.push([q[0], q[1] - 12, tw, 16]);
    if (Math.hypot(q[0] - x, q[1] - 4 - y) > 26) leads += `<line x1="${x}" y1="${y}" x2="${q[0] - 4}" y2="${q[1] - 4}" stroke="var(--${m})" stroke-opacity=".6"/>`;
    marks += `<circle cx="${x}" cy="${y}" r="6" fill="var(--${m})" stroke="#2a1a55" stroke-width="2"/><text x="${q[0]}" y="${q[1]}" style="fill:var(--${m})">${NAME[m]}</text>`;
  }
  o += leads + marks;
  s.innerHTML = o + `<circle cx="${yx}" cy="${yy}" r="11" fill="none" stroke="#fff" stroke-width="3"/><text x="${yx + 16}" y="${yy + 5}" style="fill:#fff;font-weight:600;font-size:15px">You</text>`;
}
function drawHold() {
  const bl = E.blame(fit, you.w, S.alpha), L = cols.map((c, i) => ({ c, w: you.w[i], b: bl[i] })).filter(v => v.w > .0005).sort((a, b) => b.w - a.w), m = Math.max(...L.map(v => Math.max(v.w, v.b)));
  $('hold').innerHTML = L.map(v => `<div class="h"><span>${esc(D.n[v.c])}</span><i style="width:${v.w / m * 100}%"></i><em>${pc(v.w)}</em><i class="t" style="width:${Math.max(0, v.b) / m * 100}%"></i><em>${pc(v.b)}</em></div>`).join('');
}

// ---------- crash
function crash() {
  const R = E.pick(E.row(D.R, S.i, S.j), cols); paths = [];
  for (const m of [...E.METHODS, 'you']) { const p = E.hold(R, m === 'you' ? you.w : W[m]).p, v = [100]; for (const r of p) v.push(v.at(-1) * (1 + r)); paths.push({ m, v, end: v.at(-1) / 100 - 1 }); }
  const y = paths.at(-1), rank = paths.filter(p => p.end > y.end + 1e-9).length, L = [...paths].sort((a, b) => b.end - a.end), mx = Math.max(...L.map(p => Math.abs(p.end)), .01), to = day(D.d[S.j]);
  $('htitle').textContent = `${S.name || 'One year later'}: you ${y.end < 0 ? 'lost' : 'made'} ${pc(Math.abs(y.end))}, ${rank === 0 ? 'the best result' : rank === 5 ? 'the worst result' : `and ${rank} of 5 strategies did better`}`;
  if (!S.name && S.j - S.i < 252) $('htitle').textContent = $('htitle').textContent.replace('One year later', 'By ' + to);
  $('rank').innerHTML = L.map(p => `<div class="r ${p.m}"><span>${NAME[p.m]}</span><span>${p.end > 0 ? '+' : ''}${pc(p.end)}</span><i style="width:${Math.max(1, Math.abs(p.end) / mx * 100)}%;background:var(--${p.m})"></i></div>`).join('') + `<small>${day(D.d[S.i])} to ${to}</small>`;
  drawPath(1);
}
function drawPath(f) {
  const s = $('path'), w = s.clientWidth, h = 360, l = 40, b = h - 28, r = w - 4; if (!w) return;
  const n = paths[0].v.length, k = Math.max(2, Math.round(n * f)); let a = Infinity, z = -Infinity; for (const p of paths) for (const v of p.v) { a = Math.min(a, v); z = Math.max(z, v); }
  const pad = (z - a) * .06; a -= pad; z += pad; const X = i => l + i / (n - 1) * (r - l), Y = v => b - (v - a) / (z - a) * (b - 8), ds = D.d.slice(S.i, S.j + 1);
  s.innerHTML = grid(Y, ticks(a, z, 5), l, r, v => Math.round(v * 10) / 10) + dates(ds, X, h - 6, w) + paths.map(p => line(p.v.slice(0, k).map((v, i) => [X(i), Y(v)]), p.m, p.m === 'you' ? 4 : 2)).join('');
  if (!D.oil) return;
  const o = D.oil.slice(S.i, S.j + 1), g = $('oil'), lo = Math.min(...o), hi = Math.max(...o), OY = v => 100 - (v - lo) / (hi - lo || 1) * 88;
  g.innerHTML = `<style>#oil path{stroke:#ff7a5c}</style>` + grid(OY, [lo, hi], l, r, v => Math.round(v)) + line(o.slice(0, k).map((v, i) => [X(i), OY(v)]), 'ms');
}
let anim; function play() {
  cancelAnimationFrame(anim); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return drawPath(1);
  const t0 = performance.now(), go = t => { const f = Math.min(1, Math.max(0, t - t0) / 3500); drawPath(f); if (f < 1) anim = requestAnimationFrame(go); }; anim = requestAnimationFrame(go);
}

// ---------- walk forward
function saved() {
  const res = {}; for (const m of E.METHODS) { const s = atob(WALK.r[m]), p = new Float64Array(s.length / 2); for (let t = 0; t < p.length; t++) { let v = s.charCodeAt(2 * t) | s.charCodeAt(2 * t + 1) << 8; if (v > 32767) v -= 65536; p[t] = Math.expm1(v / 1e4); } res[m] = { p, turn: WALK.turn[m] }; }
  return { res, boot: WALK.boot, o: { ...WALK.o, n: 20 }, d: D.d };
}
function drawWalk() {
  const { res, boot, o, d } = walkRes, bp = v => Math.abs(v * 100).toFixed(3) + '%', c = E.cvar(res.cvar.p, o.alpha), v = E.cvar(res.mv.p, o.alpha), sure = boot.lo > 0 || boot.hi < 0;
  $('wtitle').textContent = sure && boot.est < 0 ? 'Aiming at the crash paid off here' : sure ? 'Aiming at the crash didn’t beat plain variance' : 'Aiming at the crash made no clear difference';
  $('verdict').textContent = `On its worst days the min-CVaR portfolio lost ${pc(c, 2)} on average, against ${pc(v, 2)} for min variance. ` + (sure ? `The gap is tiny but holds up when history is resampled: 95% range ${bp(boot.est < 0 ? boot.hi : boot.lo)} to ${bp(boot.est < 0 ? boot.lo : boot.hi)} a day ${boot.est < 0 ? 'better' : 'worse'}.` : `The 95% range for the gap includes zero, so this test can’t tell them apart.`).replace('tiny but ', Math.abs(boot.est) < .001 ? 'tiny but ' : '');
  $('wset').textContent = `Tested on ${day(d[o.look])} to ${day(d.at(-1))}, with ${o.n} assets, at most ${pc(Math.max(o.cap, 1 / o.n), 0)} in one, bad days = worst ${pc(1 - o.alpha, 0)}.`;
  $('wt').innerHTML = E.METHODS.map(m => { const s = E.stats(res[m].p, o.alpha); return `<tr><td><span class="k" style="background:var(--${m})"></span>${NAME[m]}</td><td>${pc(s.ann)}</td><td>${pc(s.vol)}</td><td>${s.sharpe.toFixed(2)}</td><td>${pc(s.cvar, 2)}</td><td>${pc(s.dd)}</td><td>${pc(res[m].turn, 0)}</td></tr>`; }).join('');
  for (const b of $('view').children) b.setAttribute('aria-pressed', b.dataset.v === S.view);
  const s = $('wl'), w = s.clientWidth, h = 380, l = 52, b = h - 28, r = w - 4; if (!w) return;
  const T = res.mv.p.length, st = Math.max(1, Math.ceil(T / 700)), g = S.view === 'g', L = {}; let a = 0, z = 0;
  for (const m of E.METHODS) { let V = 1, k = 1, lo = 0; L[m] = [[0, 0]]; res[m].p.forEach((q, t) => { V *= 1 + q; k = Math.max(k, V); lo = Math.min(lo, V / k - 1); if ((t + 1) % st === 0 || t === T - 1) { const y = g ? Math.log10(V) : lo; L[m].push([t + 1, y]); a = Math.min(a, y); z = Math.max(z, y); lo = 0; } }); }
  const X = t => l + t / T * (r - l), Y = v => b - (v - a) / (z - a || 1) * (b - 12), ds = d.slice(o.look);
  const tk = g ? [.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].map(Math.log10).filter(v => v >= a && v <= z) : ticks(a, z, 5);
  s.innerHTML = grid(Y, tk, l, r, v => g ? Math.round(10 ** v * 10) / 10 + '×' : pc(v, 0)) + dates(ds, X, h - 6, w) + ['ew', 'rp', 'ms', 'mv', 'cvar'].map(m => line(L[m].map(p => [X(p[0]), Y(p[1])]), m, m === 'mv' || m === 'cvar' ? 2.2 : 1.3)).join('');
}
let job = 0; async function run() {
  const id = ++job, b = $('run'), R = E.pick(D.R, cols), d = D.d, o = { alpha: S.alpha, cap: S.cap / 100, look: +$('look').value, step: +$('step').value, bps: +$('bps').value, n: cols.length };
  if (o.look > R.T - 126) { $('wset').textContent = 'There isn’t enough history for that. Choose a shorter learning period.'; b.disabled = false; b.textContent = 'Run the test'; return; }
  b.disabled = true; const g = E.walk(R, o); let z;
  try {
    for (let t = performance.now(); ;) { z = g.next(); if (z.done) break; if (performance.now() - t > 40) { b.textContent = `Testing ${Math.round(z.value * 100)}%`; await new Promise(r => setTimeout(r)); if (id !== job) return; t = performance.now(); } }
    walkRes = { res: z.value, boot: E.bootstrap(z.value.cvar.p, z.value.mv.p, o.alpha), o, d }; drawWalk();
  } finally { if (id === job) { b.disabled = false; b.textContent = 'Run the test'; } }
}

// ---------- own prices
function parse(txt) {
  const L = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter(s => s.trim()); if (!L.length) throw Error('That file is empty.'); const sep = L[0].includes('\t') ? '\t' : L[0].includes(';') && !L[0].includes(',') ? ';' : ',', sp = s => s.split(sep).map(v => v.trim().replace(/^"|"$/g, '')), t = sp(L[0]).slice(1), rows = [];
  if (t.length < 2 || t.length > 40) throw Error(`Found ${Math.max(0, t.length)} price columns. It needs 2 to 40.`);
  let bad = 0; for (const s of L.slice(1)) { const c = sp(s), m = c[0].match(/^(\d{4})[-/]?(\d\d?)[-/]?(\d\d?)/), v = c.slice(1, t.length + 1).map(q => q === '' ? NaN : +q); if (m && v.length === t.length && v.every(q => q > 0 && isFinite(q))) rows.push([Date.UTC(m[1], m[2] - 1, m[3]) / 864e5, v]); else bad++; }
  if (rows.length < 632) throw Error(`Only ${rows.length} usable rows. It needs 632, with dates like 2024-01-31 and prices above zero.`);
  rows.sort((a, b) => a[0] - b[0]); const u = rows.filter((r, i) => !i || r[0] !== rows[i - 1][0]), T = u.length - 1, N = t.length, x = new Float64Array(T * N);
  for (let k = 0; k < T; k++) for (let i = 0; i < N; i++) x[k * N + i] = u[k + 1][1][i] / u[k][1][i] - 1;
  if ([...x.keys()].length && t.some((_, i) => { for (let k = 0; k < T; k++) if (x[k * N + i]) return false; return true; })) throw Error('One column never changes price. Remove it and try again.');
  return { d: { t, n: t, d: u.map(r => r[0]), R: { T, N, x } }, bad };
}
$('csv').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const p = parse(await f.text()); job++; useData(p.d); $('look').value = p.d.R.T > 2600 ? 1260 : 504; $('reset').hidden = false; $('csvmsg').textContent = `Loaded ${p.d.t.length} assets and ${p.d.d.length} days${p.bad ? `; ${p.bad} row${p.bad > 1 ? "s" : ""} dropped` : ''}. Everything above now uses them.`; await run(); }
  catch (x) { $('csvmsg').textContent = x.message; } e.target.value = '';
};
$('reset').onclick = () => { job++; $('run').disabled = false; $('run').textContent = 'Run the test'; useData(HOME); $('look').value = 1260; $('step').value = 63; $('bps').value = 10; walkRes = saved(); drawWalk(); $('reset').hidden = true; $('csvmsg').textContent = ''; };

// ---------- events
$('crises').onclick = e => { const b = e.target.closest('button'); if (b) crisis(+b.dataset.k); };
$('map').onclick = e => { const c = cell(e); if (c) custom(c.m.a); };
$('map').onpointermove = e => { const c = cell(e); if (!c) return; const d = dt(D.d[c.m.a + 1]), v = c.m.v[c.y]; $('tip').textContent = `${D.n[c.y]}, ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}: ${v > 0 ? '+' : ''}${pc(v)}`; };
$('map').onpointerleave = () => { $('tip').textContent = TIP(); };
$('risk').onclick = e => { if (e.target.dataset.v) { S.risk = e.target.dataset.v; choose(); } };
$('app').oninput = e => { S.app = +e.target.value; choose(); };
$('cap').oninput = e => { S.cap = +e.target.value; $('capv').textContent = S.cap + '%'; soon(); };
$('alpha').onchange = e => { S.alpha = +e.target.value; refit(); };
$('stocks').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (S.on.has(i)) { if (S.on.size < 3) return; S.on.delete(i); } else S.on.add(i); b.setAttribute('aria-pressed', S.on.has(i)); soon(); };
$('copy').onclick = async () => { const t = 'asset,weight\n' + cols.map((c, i) => `${D.t[c]},${you.w[i].toFixed(6)}`).join('\n'); try { await navigator.clipboard.writeText(t); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Copy was blocked'; } setTimeout(() => $('copy').textContent = 'Copy weights as CSV', 1500); };
$('play').onclick = play; $('run').onclick = run;
$('view').onclick = e => { if (e.target.dataset.v) { S.view = e.target.dataset.v; drawWalk(); } };

$('look').value = 1260; $('step').value = 63; $('bps').value = 10;
useData(HOME); walkRes = saved(); drawWalk();
let lw = innerWidth; const ro = new ResizeObserver(() => { if (innerWidth !== lw) { lw = innerWidth; drawMap(); drawFront(); drawPath(1); drawWalk(); } }); ro.observe(document.body);
document.fonts?.ready.then(drawMap);
}
