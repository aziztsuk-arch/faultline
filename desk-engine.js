/* Portfolio desk calculations. Company totals are in billions of dollars. A portfolio is kept in its own currency, yen or dollars. */
(function (root) {
'use strict';
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => sum(a) / a.length, M12 = Math.sqrt(12);
const sd = a => { const m = mean(a); return Math.sqrt(sum(a.map(v => (v - m) ** 2)) / (a.length - 1)); };
const cov = (a, b) => { const x = mean(a), y = mean(b); return sum(a.map((v, i) => (v - x) * (b[i] - y))) / (a.length - 1); };

/* Run once after loading. u: price in dollars, uv: dividends in dollars. a.y, from the data file: regular dividends of the last 365 days / price. */
function ready(D) {
  const N = D.tbill.length; for (const s in D.a) { const a = D.a[s], fx = k => a.c ? D.fxm[k] : 1; a.u = a.p.map((v, k) => v == null ? null : v / fx(k)); a.uv = a.p.map((_, k) => (a.v[k] || 0) / fx(k)); } return D;
}
const Y0 = D => +D.first.slice(0, 4), two = n => String(n).padStart(2, '0'), start = (D, k) => `${Y0(D) + Math.floor(k / 12)}-${two(k % 12 + 1)}-01`, end = (D, k) => new Date(Date.UTC(Y0(D), k + 1, 0)).toISOString().slice(0, 10);
/* Dollars (or yen, for a Japanese share) into the portfolio's own currency h in month k. */
const conv = (D, s, k, h) => D.a[s].c ? (h === '¥' ? 1 : 1 / D.fxm[k]) : (h === '¥' ? D.fxm[k] : 1), at = (D, s, k, h) => D.a[s].p[k] == null ? null : D.a[s].p[k] * conv(D, s, k, h);
const order = tx => tx.map((t, i) => [t, i]).sort((a, b) => a[0].d < b[0].d ? -1 : a[0].d > b[0].d ? 1 : a[1] - b[1]).map(a => a[0]);
/* The trades plus every dividend they earned, in date order. A share earns the dividend of a month if you held it when the month began. */
function flow(D, tx, h) {
  const o = order(tx), N = D.tbill.length, q = {}, out = []; let j = 0;
  for (let k = 1; k < N; k++) { const e = end(D, k - 1); for (; j < o.length && o[j].d <= e; j++) { const t = o[j]; if (t.s) q[t.s] = (q[t.s] || 0) + (t.t === 'buy' ? t.q : -t.q); } for (const s in q) { const v = D.a[s].v[k]; if (v && q[s] > 1e-9) out.push({ t: 'div', s, v: q[s] * v * conv(D, s, k, h), d: start(D, k) }); } }
  return order([...out, ...o]);
}
/* Replay a list from flow(). Average cost method: a sale uses the average price paid so far, costs included. */
function book(L) {
  let cash = 0, paidIn = 0, put = 0, real = 0, fees = 0, div = 0; const pos = {};
  for (const t of L) {
    if (t.t === 'cash') { cash += t.v; paidIn += t.v; if (t.v > 0) put += t.v; continue; }
    const p = pos[t.s] ??= { q: 0, cost: 0, real: 0, div: 0, since: null }; if (t.t === 'div') { cash += t.v; div += t.v; p.div += t.v; continue; } fees += t.f || 0;
    if (t.t === 'buy') { if (!p.q) p.since = t.d; p.q += t.q; p.cost += t.q * t.p + (t.f || 0); cash -= t.q * t.p + (t.f || 0); }
    else { const c = p.q > 0 ? p.cost * Math.min(1, t.q / p.q) : 0, gain = t.q * t.p - (t.f || 0) - c; p.q -= t.q; p.cost -= c; p.real += gain; real += gain; cash += t.q * t.p - (t.f || 0); if (p.q < 1e-9) { p.q = 0; p.cost = 0; } }
  }
  return { cash: Math.abs(cash) < 1e-7 ? 0 : cash, paidIn, put, real, fees, div, pos };
}
/* The first impossible step, or null. `slack` is how far cash may go below zero. */
function audit(D, tx, h, slack = .005) {
  let cash = 0; const q = {};
  for (const t of flow(D, tx, h)) { if (t.t === 'cash' || t.t === 'div') cash += t.v; else if (t.t === 'buy') { cash -= t.q * t.p + (t.f || 0); q[t.s] = (q[t.s] || 0) + t.q; } else { cash += t.q * t.p - (t.f || 0); q[t.s] = (q[t.s] || 0) - t.q; if (q[t.s] < -1e-6) return { why: 'shares', t }; } if (cash < -slack) return { why: 'cash', t }; }
  return null;
}
/* Japanese tax for a resident, in yen: 20.315% on each year's net gain and on dividends, after 10% US tax on US dividends. NISA removes the Japanese part only. */
const JT = .20315, UT = .1;
function taxes(D, tx, h) {
  const N = D.tbill.length, y0 = +D.first.slice(0, 4), yen = d => h === '¥' ? 1 : D.fxm[Math.min(N - 1, (+d.slice(0, 4) - y0) * 12 + +d.slice(5, 7) - 1)], Y = {}, pos = {}, yr = d => Y[d.slice(0, 4)] ??= { gain: 0, us: 0, jp: 0, bought: 0 };
  for (const t of flow(D, tx, h)) {
    if (t.t === 'cash') continue; const r = yen(t.d), y = yr(t.d), p = pos[t.s] ??= { q: 0, c: 0 };
    if (t.t === 'div') y[D.a[t.s].c ? 'jp' : 'us'] += t.v * r; else if (t.t === 'buy') { const c = (t.q * t.p + (t.f || 0)) * r; p.q += t.q; p.c += c; y.bought += c; } else { const c = p.q > 0 ? p.c * Math.min(1, t.q / p.q) : 0; y.gain += (t.q * t.p - (t.f || 0)) * r - c; p.c -= c; p.q -= t.q; if (p.q < 1e-9) p.q = p.c = 0; }
  }
  const last = yr(D.date), open = Object.keys(pos).reduce((a, s) => a + (pos[s].q ? pos[s].q * at(D, s, N - 1, '¥') - pos[s].c : 0), 0), held = Object.values(pos).reduce((a, p) => a + p.c, 0), g = v => Math.max(0, v) * JT; let normal = 0, nisa = 0;
  for (const k in Y) { const y = Y[k]; y.normal = g(y.gain) + y.jp * JT + y.us * (UT + (1 - UT) * JT); y.nisa = y.us * UT; normal += y.normal; nisa += y.nisa; }
  return { years: Y, open, held, normal, nisa, sell: g(last.gain + open) - g(last.gain) };                       // sell: extra tax in a normal account if everything went today
}
/* The lowest the cash ever got. Below zero only if the data was revised after the trades were made. */
const lowest = (D, tx, h) => { let c = 0, m = 0; for (const t of flow(D, tx, h)) { c += t.t === 'cash' || t.t === 'div' ? t.v : t.t === 'buy' ? -t.q * t.p - (t.f || 0) : t.q * t.p - (t.f || 0); m = Math.min(m, c); } return m; };
/* Account value at each month end, next to the same deposits in the S&P 500 fund. A withdrawal takes the same share out of both. */
function history(D, tx, h) {
  const o = flow(D, tx, h), N = D.tbill.length; if (!o.length) return null; let k0 = 0; while (k0 < N - 1 && end(D, k0) < o[0].d) k0++; if (k0 >= N - 1) return null;
  const a = [], b = []; let j = 0, bq = 0, bi = 0;
  for (let k = k0; k < N; k++) {
    if (k > k0) bi += bq * (D.a.SPY.v[k] || 0) * conv(D, 'SPY', k, h);
    const val = () => { const c = book(o.slice(0, j)); return c.cash + Object.keys(c.pos).reduce((s, y) => s + (c.pos[y].q ? c.pos[y].q * at(D, y, k, h) : 0), 0); };
    for (; j < o.length && (o[j].d <= end(D, k) || k === N - 1); j++) { const t = o[j]; if (t.t !== 'cash') continue; if (t.v > 0) bq += t.v / at(D, 'SPY', k, h); else { const v = val(), f = v > 0 ? Math.max(0, 1 + t.v / v) : 0; bq *= f; bi *= f; } }
    a.push(val()); b.push(bq * at(D, 'SPY', k, h) + bi);
  }
  return { k0, a, b };
}
/* Monthly return in dollars, dividends included. Null before the company was listed. */
const rets = a => a.u.slice(1).map((v, i) => a.u[i] == null ? null : (v + a.uv[i + 1]) / a.u[i] - 1);

/* w: {symbol: share of the portfolio}; what is left is cash earning the T-bill rate. The mix is reset every month.
   If something was listed late, everything starts when the last one was listed. */
function risk(D, w, bench = 'SPY') {
  const S = Object.keys(w).filter(s => w[s] > 1e-9), T = D.tbill.length, from = Math.max(0, ...S.map(s => D.a[s].u.findIndex(v => v != null))), n = T - 1 - from, cut = a => a.slice(from), rf = cut(D.tbill.slice(0, T - 1).map(v => v / 1200)), R = Object.fromEntries(S.map(s => [s, cut(rets(D.a[s]))])), c = 1 - sum(S.map(s => w[s])), B = cut(rets(D.a[bench]));
  const r = rf.map((f, t) => sum(S.map(s => w[s] * R[s][t])) + c * f), x = r.map((v, t) => v - rf[t]), bx = B.map((v, t) => v - rf[t]), vol = sd(r) * M12, still = vol < 1e-3 || !S.length;
  const line = a => { const g = [1]; for (const v of a) g.push(g.at(-1) * (1 + v)); return g; }, G = line(r), H = line(B), dd = g => { let k = g[0], d = 0; for (const v of g) { k = Math.max(k, v); d = Math.min(d, v / k - 1); } return d; };
  const beta = cov(x, bx) / cov(bx, bx), sharpe = still ? null : mean(x) / sd(x) * M12, m = still ? 0 : mean(x) / sd(x), down = Math.sqrt(mean(x.map(v => Math.min(0, v) ** 2))) * M12, act = r.map((v, t) => v - B[t]), te = sd(act) * M12, a0 = mean(x) - beta * mean(bx), res = x.map((v, t) => v - a0 - beta * bx[t]), aSE = Math.sqrt(sum(res.map(v => v * v)) / (n - 2) * (1 / n + mean(bx) ** 2 / (cov(bx, bx) * (n - 1)))) * 12;
  const k = Math.max(1, Math.round(n * .05)), worst = [...r].sort((a, b) => a - b), cagr = g => g.at(-1) ** (12 / n) - 1, cr = still ? null : cov(x, bx) / sd(x) / sd(bx);
  const share = still ? {} : Object.fromEntries(S.map(s => [s, w[s] * cov(R[s], r) / cov(r, r)]));
  return { n, from, r, G, H, rf: mean(rf) * 12, cagr: cagr(G), bcagr: cagr(H), vol, bvol: sd(B) * M12, sharpe, sharpeSE: Math.sqrt((1 + m * m / 2) / n) * M12, gapSE: (() => { if (still) return null; const s = mean(bx) / sd(bx), c = Math.min(1, cov(x, bx) / sd(x) / sd(bx)); return Math.sqrt(Math.max(0, 2 - 2 * c + (m * m + s * s - 2 * m * s * c * c) / 2) / n) * M12; })(), bsharpe: mean(bx) / sd(bx) * M12, sortino: still || down < 1e-9 ? null : mean(x) * 12 / down, beta, alpha: a0 * 12, alphaSE: aSE, r2: cr === null ? null : cr * cr, treynor: Math.abs(beta) < .05 ? null : mean(x) * 12 / beta, te, info: te < 1e-6 ? null : mean(act) * 12 / te, dd: dd(G), bdd: dd(H), bworst: Math.min(...B), btail: -mean([...B].sort((a, b) => a - b).slice(0, k)), bsortino: mean(bx) * 12 / (Math.sqrt(mean(bx.map(v => Math.min(0, v) ** 2))) * M12), worst: worst[0], best: worst.at(-1), tail: -mean(worst.slice(0, k)), k, q5: -worst[k - 1], bq5: -[...B].sort((a, b) => a - b)[k - 1], share, n1: 1 / sum(S.map(s => (w[s] / (1 - c || 1)) ** 2)) };
}
function correl(D, S) { const from = Math.max(0, ...S.map(s => D.a[s].u.findIndex(v => v != null))), R = S.map(s => rets(D.a[s]).slice(from)); return R.map(a => R.map(b => cov(a, b) / sd(a) / sd(b))); }

/* Company ratios at a price in dollars. Banks and insurers get no EV: debt and cash are part of their business. */
function ratios(a, price) {
  const f = a.f, cap = price * f.sh, ev = a.b || f.debt == null || f.cash == null ? null : cap + f.debt - f.cash, d = (x, y) => x == null || y == null || y <= 0 ? null : x / y;
  return { cap, ev, pe: d(cap, f.ni), ps: d(cap, f.rev), pb: d(cap, f.eq), evs: d(ev, f.rev), eve: d(ev, f.eb), fcfy: a.b || f.fcf == null ? null : f.fcf / cap, margin: f.ni == null ? null : d(f.ni, f.rev), roe: f.ni == null ? null : d(f.ni, f.eq), g: f.g ?? null };
}
/* Whole portfolio, by adding up its slice of every company. Funds and cash are left out. value: {symbol: money}, any currency. */
function look(D, value) {
  let v = 0, ni = 0, rev = 0, ev = 0, evr = 0, eve = 0, eb = 0, div = 0, all = 0, eq = 0, fv = 0, fcf = 0, vm = 0, nm = 0, vq = 0, nq = 0;
  for (const s in value) { const a = D.a[s], f = a.f, m = value[s]; all += m; div += m * a.y; if (!f) continue; const q = ratios(a, a.u.at(-1)), k = m / q.cap; v += m; if (f.ni != null) ni += k * f.ni; if (f.rev > 0) { vm += m; rev += k * f.rev; nm += k * (f.ni || 0); } if (f.eq > 0) { vq += m; eq += k * f.eq; nq += k * (f.ni || 0); } if (q.fcfy != null) { fv += m; fcf += k * f.fcf; } if (q.ev != null) { ev += k * q.ev; evr += k * f.rev; if (f.eb != null) { eve += k * q.ev; eb += k * f.eb; } } }
  return { covered: all ? v / all : 0, pe: ni > 0 ? v / ni : null, ps: rev > 0 ? vm / rev : null, evs: evr > 0 ? ev / evr : null, eve: eb > 0 ? eve / eb : null, pb: eq > 0 ? vq / eq : null, fcfy: fv ? fcf / fv : null, margin: rev > 0 ? nm / rev : null, roe: eq > 0 ? nq / eq : null, yield: all ? div / all : 0 };
}
/* Value of one share: cash flow grows at g for `years`, then at gt for ever, discounted at r. */
function worth(cf, g, gt, r, years) {
  if (!(r > gt)) return null; let v = 0, c = cf; for (let t = 1; t <= years; t++) { c *= 1 + g; v += c / (1 + r) ** t; }
  const end = c * (1 + gt) / (r - gt) / (1 + r) ** years; return { value: v + end, near: v, end };
}
/* The growth rate that makes worth() equal to the price. */
function implied(price, cf, gt, r, years) {
  if (!(cf > 0) || !(r > gt)) return null; let lo = -.9, hi = 2; if (worth(cf, hi, gt, r, years).value < price || worth(cf, lo, gt, r, years).value > price) return null;
  for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (worth(cf, m, gt, r, years).value < price) lo = m; else hi = m; } return (lo + hi) / 2;
}
const api = { ready, start, end, conv, at, order, flow, book, audit, lowest, taxes, history, rets, risk, correl, ratios, look, worth, implied }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Desk = api;
})(typeof self !== 'undefined' ? self : this);
