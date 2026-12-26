/* What a savings plan would have done from every past start month. Yen or dollars, depending on the returns it is given. */
(function (root) {
'use strict';
const TAX = .20315;
/* mix: shares of stocks, bonds, gold, yen cash. The mix is reset once a year. */
function lives(M, p) {
  const n = p.years * 12, T = M.r.length, S = T - n + 1, fee = (1 - p.fee) ** (1 / 12), out = [];
  for (let s = 0; s < S; s++) {
    const h = p.mix.map(w => w * p.start), path = new Float64Array(n + 1); path[0] = p.start; let paid = p.start, low = 0, peak = p.start;
    for (let t = 0; t < n; t++) {
      if (t && t % 12 === 0) { const v = h[0] + h[1] + h[2] + h[3]; for (let i = 0; i < 4; i++) h[i] = v * p.mix[i]; }
      const r = M.r[s + t]; for (let i = 0; i < 3; i++) h[i] *= (1 + r[i] / 1e5) * fee;
      for (let i = 0; i < 4; i++) h[i] += p.add * p.mix[i]; paid += p.add;
      const v = h[0] + h[1] + h[2] + h[3]; path[t + 1] = p.nisa ? v : v - Math.max(0, v - paid) * TAX; low = Math.min(low, path[t + 1] - paid);
    }
    out.push({ s, path, end: path[n], low });
  }
  return out;
}
const quant = (a, q) => { const s = Float64Array.from(a).sort(), k = (s.length - 1) * q, i = Math.floor(k); return s[i] + (k - i) * ((s[i + 1] ?? s[i]) - s[i]); };
/* Growth of 1 yen in the mix with no saving, reset each January. */
function growth(M, mix, fee) {
  const f = (1 - fee) ** (1 / 12), g = [1]; let h = [...mix]; for (let t = 0; t < M.r.length; t++) { if (t % 12 === 0) { const v = h.reduce((a, b) => a + b); h = mix.map(w => w * v); } for (let i = 0; i < 3; i++) h[i] *= (1 + M.r[t][i] / 1e5) * f; g.push(h.reduce((a, b) => a + b)); } return g;
}
/* The biggest fall inside a window, and the months from its peak until the money was back. */
function fall(g, a, b) {
  let pk = a, best = { d: 0, from: a, to: a }; for (let t = a; t <= b; t++) { if (g[t] >= g[pk]) pk = t; const d = g[t] / g[pk] - 1; if (d < best.d) best = { d, from: pk, to: t }; }
  let k = best.to; if (best.d < 0) while (k < g.length && g[k] < g[best.from]) { if (g[k] < g[best.to]) best.to = k; k++; } best.d = g[best.to] / g[best.from] - 1; return { ...best, back: best.d === 0 ? 0 : k < g.length ? k - best.from : null };
}
const api = { TAX, lives, quant, growth, fall }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Plan = api;
})(typeof self !== 'undefined' ? self : this);
