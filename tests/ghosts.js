// Do look-alike days tell you anything? Each month since 1998, use only look-alikes whose next 63 days had already ended.
const M = require('../market.js'), H = M.history(require('../data.js'), require('../macro.js')), F = M.feelings(H.mood), { T, N, x } = H.R, D = 63;
const r = [0]; for (let t = 0; t < T; t++) { let s = 0; for (let i = 0; i < N; i++) s += x[t * N + i] / N; r.push(s); }
const sd = a => { const m = a.reduce((p, q) => p + q, 0) / a.length; return Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length); }, next = i => r.slice(i + 1, i + 1 + D), tot = a => a.reduce((p, q) => p * (1 + q), 1) - 1;
const rank = a => { const o = [...a.keys()].sort((i, j) => a[i] - a[j]), k = []; o.forEach((i, n) => k[i] = n); return k; }, cor = (a, b) => { a = rank(a); b = rank(b); const m = (a.length - 1) / 2; let p = 0, q = 0; a.forEach((v, i) => { p += (v - m) * (b[i] - m); q += (v - m) ** 2; }); return p / q; };
const G = [], U = [], V = [], P = [], md = [], re = [];
for (let i = 2000; i < T + 1 - D - 1; i += 21) { const f = M.ghosts(F, i, i - D - 1).map(g => next(g.t)); G.push(sd(f.flat())); U.push(sd(r.slice(70, i - D))); V.push(sd(next(i))); P.push(sd(r.slice(i - 20, i + 1))); md.push(f.map(tot).sort((a, b) => a - b)[12]); re.push(tot(next(i))); }
const err = a => a.reduce((s, v, i) => s + Math.abs(v - V[i]), 0) / a.length;
console.log(`${G.length} months. Storminess error: look-alikes ${(err(G) * 1e4).toFixed(1)}bp, average ${(err(U) * 1e4).toFixed(1)}bp (${((1 - err(G) / err(U)) * 100).toFixed(0)}% better), just using the last 21 days ${(err(P) * 1e4).toFixed(1)}bp. Rank correlation: storminess ${cor(G, V).toFixed(2)}, direction ${cor(md, re).toFixed(2)}`);
const L = H.mood.d.length - 1; console.log(new Date(H.mood.d[L] * 864e5).toISOString().slice(0, 10), H.mood.v[L], H.mood.o[L], M.ghosts(F, L, T - D).slice(0, 5).map(g => new Date(H.d[g.t] * 864e5).toISOString().slice(0, 10) + ' ' + g.d.toFixed(2)));
