// Writes engine answers for check.py to compare with CVXPY.
const E = require('../engine.js'), { R } = require('./load.js'), out = [];
for (const [a, n, cols, alpha, cap] of [[0,1260,20,.95,1],[2000,1260,20,.95,.2],[4300,1260,20,.99,.15],[7000,1250,8,.9,.4],[5000,504,20,.95,1],[1000,2520,5,.975,1]]) {
  const S = E.pick(E.row(R, a, a + n), [...Array(cols).keys()]), M = E.moments(S), t0 = Date.now(), c = E.minCVaR(S, alpha, cap), ms = Date.now() - t0;
  const mid = (E.dot(M.mu, c.w) + Math.max(...M.mu)) / 2.2, u = E.minCVaR(S, alpha, cap, mid, M.mu);
  out.push({ a, n, cols, alpha, cap, ms, cuts: c.cuts, cvar: [...c.w], cvarval: c.cvar, target: mid, cvarT: u && [...u.w], mv: [...E.solve('mv', S, { cap })], mvT: [...E.minVarAt(M, mid, cap)], ms_: [...E.solve('ms', S, { cap })], rp: [...E.solve('rp', S, { cap })] });
}
console.log(JSON.stringify(out));
