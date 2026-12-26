/* Faultline engine: portfolio optimisers with no dependencies.
   R is always {T, N, x: Float64Array(T*N)} of simple daily returns, row per day. */
(function (root) {
'use strict';
const DAYS = 252;

const row = (R, a, b) => ({ T: b - a, N: R.N, x: R.x.subarray(a * R.N, b * R.N) });
function pick(R, cols) {
  const x = new Float64Array(R.T * cols.length);
  for (let t = 0, k = 0; t < R.T; t++) for (const c of cols) x[k++] = R.x[t * R.N + c];
  return { T: R.T, N: cols.length, x };
}
function moments(R) {
  const { T, N, x } = R, mu = new Float64Array(N), S = new Float64Array(N * N);
  for (let t = 0; t < T; t++) for (let i = 0; i < N; i++) mu[i] += x[t * N + i] / T;
  for (let t = 0; t < T; t++) for (let i = 0; i < N; i++) {
    const a = x[t * N + i] - mu[i];
    for (let j = 0; j <= i; j++) S[i * N + j] += a * (x[t * N + j] - mu[j]);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) S[j * N + i] = S[i * N + j] /= T - 1;
  return { mu, S };
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
function series(R, w) {
  const p = new Float64Array(R.T);
  for (let t = 0; t < R.T; t++) { let s = 0; for (let i = 0; i < R.N; i++) s += w[i] * R.x[t * R.N + i]; p[t] = s; }
  return p;
}

/* Weights q_t on the worst days so that CVaR = -sum(q_t * p_t). The day on the boundary is counted in part. */
function tail(p, alpha) {
  const T = p.length, k = Math.max(1, (1 - alpha) * T), n = Math.min(T, Math.ceil(k - 1e-9));
  const s = Float64Array.from(p).sort(), v = s[n - 1], idx = [], q = [];
  let below = 0;
  for (let t = 0; t < T; t++) if (p[t] < v) { idx.push(t); q.push(1 / k); below++; }
  let left = k - below;
  for (let t = 0; t < T && left > 1e-12; t++) if (p[t] === v) { const u = Math.min(1, left); idx.push(t); q.push(u / k); left -= u; }
  let c = 0; for (let j = 0; j < idx.length; j++) c -= q[j] * p[idx[j]];
  return { cvar: c, var: -v, idx, q };
}
const cvar = (p, a) => tail(p, a).cvar;

/* Projection on {sum w = 1, 0 <= w <= cap} by bisection on the shift. */
function project(v, cap) {
  let lo = Infinity, hi = -Infinity;
  for (const a of v) { if (a < lo) lo = a; if (a > hi) hi = a; }
  lo -= 1.0001 + cap;
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2; let s = 0;
    for (const a of v) s += Math.min(cap, Math.max(0, a - m));
    if (s > 1) lo = m; else hi = m;
  }
  const m = (lo + hi) / 2;
  return Float64Array.from(v, a => Math.min(cap, Math.max(0, a - m)));
}

/* min 1/2 w'Sw - lam*mu'w on the capped simplex: accelerated projected gradient with restarts. */
function meanVar(M, lam, cap, start) {
  const N = M.mu.length, S = M.S;
  let b = Float64Array.from({ length: N }, () => 1), L = 0;
  for (let k = 0; k < 40; k++) {
    const c = new Float64Array(N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) c[i] += S[i * N + j] * b[j];
    L = Math.sqrt(dot(c, c)); for (let i = 0; i < N; i++) b[i] = c[i] / L;
  }
  L *= 1.05;
  let w = start ? Float64Array.from(start) : new Float64Array(N).fill(1 / N), y = w, t = 1;
  for (let k = 0; k < 6000; k++) {
    const v = new Float64Array(N);
    for (let i = 0; i < N; i++) { let g = -lam * M.mu[i]; for (let j = 0; j < N; j++) g += S[i * N + j] * y[j]; v[i] = y[i] - g / L; }
    const z = project(v, cap);
    let move = 0, up = 0;
    for (let i = 0; i < N; i++) { move = Math.max(move, Math.abs(z[i] - w[i])); up += (y[i] - z[i]) * (z[i] - w[i]); }
    if (up > 0) t = 1;
    const t2 = (1 + Math.sqrt(1 + 4 * t * t)) / 2, m = (t - 1) / t2, n = new Float64Array(N);
    for (let i = 0; i < N; i++) n[i] = z[i] + m * (z[i] - w[i]);
    y = n; w = z; t = t2;
    if (move < 1e-9 && k > 5) break;
  }
  return w;
}
function maxReturn(mu, cap) {
  const w = new Float64Array(mu.length); let left = 1;
  for (const i of [...mu.keys()].sort((a, b) => mu[b] - mu[a])) { w[i] = Math.min(cap, left); left -= w[i]; if (left < 1e-12) break; }
  return w;
}
function minVarAt(M, target, cap) {
  let w = meanVar(M, 0, cap);
  if (target == null || dot(M.mu, w) >= target) return w;
  let lo = 0, hi = 1e-3;
  while (dot(M.mu, (w = meanVar(M, hi, cap, w))) < target && hi < 1e6) { lo = hi; hi *= 4; }
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, z = meanVar(M, m, cap, w); if (dot(M.mu, z) < target) lo = m; else { hi = m; w = z; } }
  return w;
}
function maxSharpe(M, cap) {
  const sr = w => { let v = 0; const N = w.length; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) v += w[i] * w[j] * M.S[i * N + j]; return dot(M.mu, w) / Math.sqrt(v); };
  let best = meanVar(M, 0, cap), s = sr(best);
  if (Math.max(...M.mu) <= 0) return best;
  let bl = -3;
  const go = l => { const w = meanVar(M, 10 ** l, cap, best), v = sr(w); if (v > s) { s = v; best = w; bl = l; } };
  for (let l = -3; l <= 2; l += .25) go(l);
  for (let h = .125; h > .003; h /= 2) { const c = bl; go(c - h); go(c + h); }
  return best;
}
/* Equal risk contribution by cyclical coordinate descent (no cap). */
function riskParity(M) {
  const N = M.mu.length, S = M.S, w = new Float64Array(N);
  for (let i = 0; i < N; i++) w[i] = 1 / Math.sqrt(S[i * N + i]);
  for (let k = 0; k < 500; k++) {
    let move = 0;
    for (let i = 0; i < N; i++) {
      let a = 0; for (let j = 0; j < N; j++) if (j !== i) a += S[i * N + j] * w[j];
      const z = (-a + Math.sqrt(a * a + 4 * S[i * N + i] / N)) / (2 * S[i * N + i]);
      move = Math.max(move, Math.abs(z / w[i] - 1)); w[i] = z;
    }
    if (move < 1e-11) break;
  }
  let s = 0; for (const a of w) s += a;
  return w.map(a => a / s);
}

/* Exact minimum-CVaR portfolio (Rockafellar and Uryasev 2000).
   CVaR(w) is the largest of many linear functions c'w, one for each way to weight the bad days.
   So: solve with a few of them, find the one most violated, add it, repeat. Each small problem is
   solved through its dual with a revised simplex, where a new c is just a new column. */
function minCVaR(R, alpha, cap, target, mu) {
  const N = R.N, m = N + 1, K = 100, U = cap;
  if (cap * N < 1 - 1e-9) return null;
  const cols = [], cost = [], free = [];
  const add = (a, c, f) => { cols.push(a); cost.push(c); free.push(!!f); return cols.length - 1; };
  const cut = w => {
    const t = tail(series(R, w), alpha), c = new Float64Array(m);
    t.idx.forEach((d, j) => { for (let i = 0; i < N; i++) c[i] -= K * t.q[j] * R.x[d * N + i]; });
    c[N] = 1; return { c, v: K * t.cvar };
  };
  const unit = (i, s) => { const a = new Float64Array(m); a[i] = s; return a; };
  const y = add(Float64Array.from({ length: m }, (_, i) => i < N ? -1 : 0), 1, true);
  for (let i = 0; i < N; i++) add(unit(i, -1), 0);                 // slack i  -> column 1+i
  for (let i = 0; i < N; i++) add(unit(i, 1), -U);                 // cap i
  if (target != null) add(Float64Array.from({ length: m }, (_, i) => i < N ? -K * mu[i] : 0), K * target);
  let w = new Float64Array(N).fill(1 / N), best = { v: Infinity, w };
  const first = cut(w), k0 = add(first.c, 0);
  let lo = 0; for (let i = 1; i < N; i++) if (first.c[i] < first.c[lo]) lo = i;
  const B = []; for (let i = 0; i < N; i++) B.push(i === lo ? y : 1 + i); B.push(k0);
  let I, xb;
  const invert = () => {
    const A = []; for (let i = 0; i < m; i++) { A.push(new Float64Array(2 * m)); for (let j = 0; j < m; j++) A[i][j] = cols[B[j]][i]; A[i][m + i] = 1; }
    for (let c = 0; c < m; c++) {
      let p = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c];
      for (let j = 0; j < 2 * m; j++) A[c][j] /= d;
      for (let i = 0; i < m; i++) if (i !== c && A[i][c]) { const f = A[i][c]; for (let j = c; j < 2 * m; j++) A[i][j] -= f * A[c][j]; }
    }
    I = A.map(r => r.slice(m)); xb = Float64Array.from({ length: m }, (_, i) => I[i][N]);
  };
  invert();
  let gap = Infinity, cuts = 1, piv = 0;
  for (let it = 0; it < 600; it++) {
    let pi, stall = 0;
    for (;;) {
      pi = new Float64Array(m);
      for (let i = 0; i < m; i++) { const c = cost[B[i]]; if (c) for (let j = 0; j < m; j++) pi[j] += c * I[i][j]; }
      let e = -1, bd = 1e-9;
      for (let j = 0; j < cols.length; j++) {
        if (B.includes(j)) continue;
        const d = cost[j] - dot(pi, cols[j]);
        if (d > bd) { e = j; if (stall > 60) break; bd = d; }       // Bland's rule once progress stalls
      }
      if (e < 0) break;
      const a = I.map(r => dot(r, cols[e])); let r = -1, th = Infinity;
      for (let i = 0; i < m; i++) if (!free[B[i]] && a[i] > 1e-10) {
        const q = Math.max(0, xb[i]) / a[i];
        if (q < th - 1e-13 || (q < th + 1e-13 && r >= 0 && B[i] < B[r])) { th = q; r = i; }
      }
      if (r < 0) return null;                                       // the return target cannot be met
      stall = th < 1e-12 ? stall + 1 : 0; B[r] = e; piv++;
      if (piv % 40 === 0) invert();
      else {
        const p = I[r].map(v => v / a[r]);
        for (let i = 0; i < m; i++) if (i !== r) { const f = a[i]; if (f) for (let j = 0; j < m; j++) I[i][j] -= f * p[j]; xb[i] -= f * th; }
        I[r] = p; xb[r] = th;
      }
      if (piv > 20000) break;
    }
    w = new Float64Array(N); let s = 0;
    for (let i = 0; i < N; i++) { w[i] = Math.min(U, Math.max(0, -pi[i])); s += w[i]; }
    for (let i = 0; i < N; i++) w[i] /= s;
    const c = cut(w); if (c.v < best.v) best = { v: c.v, w };
    gap = best.v - pi[N];
    if (gap < 1e-6 * Math.max(1, Math.abs(best.v))) break;
    add(c.c, 0); cuts++;
  }
  return { w: best.w, cvar: best.v / K, gap: gap / K, cuts };
}

const METHODS = ['ew', 'mv', 'cvar', 'rp', 'ms'];
function solve(method, R, o) {
  const N = R.N, cap = Math.max(o.cap, 1 / N + 1e-9);
  if (method === 'ew') return new Float64Array(N).fill(1 / N);
  if (method === 'cvar') return minCVaR(R, o.alpha, cap).w;
  const M = moments(R);
  return method === 'mv' ? meanVar(M, 0, cap) : method === 'rp' ? riskParity(M) : maxSharpe(M, cap);
}
/* Both frontiers on the same return targets. */
function frontiers(R, o, n = 21) {
  const cap = Math.max(o.cap, 1 / R.N + 1e-9), M = moments(R), top = dot(M.mu, maxReturn(M.mu, cap));
  const line = (w0, at) => {
    const r0 = dot(M.mu, w0), out = [];
    for (let k = 0; k < n; k++) {
      const r = r0 + (top - r0) * k / (n - 1), w = k === 0 ? w0 : k === n - 1 ? maxReturn(M.mu, cap) : at(r);
      if (w) { const p = series(R, w); out.push({ w, ret: dot(M.mu, w), cvar: cvar(p, o.alpha), vol: stats(p, o.alpha).vol }); }
    }
    return out;
  };
  return {
    mv: line(meanVar(M, 0, cap), r => minVarAt(M, r, cap)),
    cvar: line(minCVaR(R, o.alpha, cap).w, r => minCVaR(R, o.alpha, cap, r, M.mu)?.w)
  };
}
function stats(p, alpha) {
  const T = p.length; let m = 0, v = 0, W = 1, pk = 1, dd = 0;
  for (const r of p) m += r / T;
  for (const r of p) { v += (r - m) ** 2 / (T - 1); W *= 1 + r; if (W > pk) pk = W; dd = Math.min(dd, W / pk - 1); }
  const vol = Math.sqrt(v * DAYS);
  return { ann: W ** (DAYS / T) - 1, total: W - 1, vol, sharpe: m * DAYS / vol, cvar: cvar(p, alpha), dd };
}
/* Buy and hold from weights w: weights drift with prices. Returns daily returns and the end weights. */
function hold(R, w) {
  const h = Float64Array.from(w), p = new Float64Array(R.T); let V = 1;
  for (let t = 0; t < R.T; t++) {
    let n = 0; for (let i = 0; i < R.N; i++) { h[i] *= 1 + R.x[t * R.N + i]; n += h[i]; }
    p[t] = n / V - 1; V = n;
  }
  return { p, w: h.map(a => a / V) };
}
/* Walk forward: fit on the past `look` days only, hold `step` days, pay `bps` on what is traded. */
function* walk(R, o) {
  const out = {}; for (const m of o.methods || METHODS) out[m] = { p: new Float64Array(R.T - o.look), turn: 0, w: null, hist: [] };
  const total = Math.ceil((R.T - o.look) / o.step); let k = 0;
  for (let t = o.look; t < R.T; t += o.step) {
    const fit = row(R, t - o.look, t), next = row(R, t, Math.min(R.T, t + o.step));
    for (const m in out) {
      const s = out[m], w = solve(m, fit, o); let tr = 0;
      for (let i = 0; i < R.N; i++) tr += Math.abs(w[i] - (s.w ? s.w[i] : 0));
      const h = hold(next, w); h.p[0] = (1 + h.p[0]) * (1 - tr * o.bps / 1e4) - 1;
      s.p.set(h.p, t - o.look); if (s.w) s.turn += tr / 2; s.w = h.w; s.hist.push(w);
    }
    yield ++k / total;
  }
  const years = (R.T - o.look) / DAYS; for (const m in out) out[m].turn /= years;
  return out;
}
/* Paired circular block bootstrap for CVaR(a) - CVaR(b), so both series see the same resampled days. */
function bootstrap(a, b, alpha, reps = 500, block = 21, seed = 7) {
  let s = seed; const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const T = a.length, x = new Float64Array(T), y = new Float64Array(T), d = [];
  for (let r = 0; r < reps; r++) {
    for (let t = 0; t < T;) { let j = Math.floor(rnd() * T); for (let k = 0; k < block && t < T; k++, t++, j = (j + 1) % T) { x[t] = a[j]; y[t] = b[j]; } }
    d.push(cvar(x, alpha) - cvar(y, alpha));
  }
  d.sort((u, v) => u - v);
  return { est: cvar(a, alpha) - cvar(b, alpha), lo: d[Math.floor(.025 * reps)], hi: d[Math.ceil(.975 * reps) - 1] };
}
/* Share of the portfolio's CVaR that each holding causes; the shares add up to 1. */
function blame(R, w, alpha) {
  const t = tail(series(R, w), alpha), c = new Float64Array(R.N);
  t.idx.forEach((d, j) => { for (let i = 0; i < R.N; i++) c[i] -= t.q[j] * w[i] * R.x[d * R.N + i]; });
  return c.map(v => v / t.cvar);
}
const api = { DAYS, METHODS, row, pick, moments, series, tail, cvar, dot, project, meanVar, minVarAt, maxSharpe, riskParity, minCVaR, solve, frontiers, stats, hold, walk, bootstrap, blame };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
