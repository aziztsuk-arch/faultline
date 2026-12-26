/* Thousands of random trades. The rules must hold after every one.   node tests/desk_fuzz.js */
const E = require('../desk-engine.js'), { DESK } = require('../desk-data.js'), D = E.ready(DESK), N = D.tbill.length, S = Object.keys(D.a); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = n => Math.floor(R() * n);
let tried = 0, taken = 0, bad = 0; const fail = (m, x) => { bad++; if (bad < 10) console.log('FAIL', m, x); }, fin = v => Number.isFinite(v);
for (let g = 0; g < 400; g++) {
  const h = R() < .5 ? '¥' : '$', m = h === '¥' ? 150 : 1; let tx = [{ t: 'cash', v: (100 + R() * 1e5) * m, d: E.end(D, ri(N)) }];
  for (let i = 0; i < 25; i++) {
    const k = ri(N), d = E.end(D, k), s = S[ri(S.length)], b = E.book(E.flow(D, tx, h)), own = Object.keys(b.pos).filter(x => b.pos[x].q > 0), u = R(); let t; tried++;
    if (u < .1) t = { t: 'cash', v: (R() - .4) * 2e4 * m, d }; else if (u < .35 && own.length) { const o = own[ri(own.length)], p = E.at(D, o, k, h); if (p == null) continue; t = { t: 'sell', s: o, q: R() < .4 ? b.pos[o].q : b.pos[o].q * R() * 1.2, p, f: R() * m, d }; } else { const p = E.at(D, s, k, h); if (p == null) continue; t = { t: 'buy', s, q: Math.max(0, b.cash) * R() * 1.1 / p, p, f: R() * m, d }; } if (t.q === 0) continue;
    const n = [...tx, t]; if (E.audit(D, n, h)) continue; tx = n; taken++;
    const L = E.flow(D, tx, h), c = E.book(L), v = Object.fromEntries(Object.keys(c.pos).filter(x => c.pos[x].q > 0).map(x => [x, c.pos[x].q * E.at(D, x, N - 1, h)])), inv = Object.values(v).reduce((a, x) => a + x, 0), tot = inv + c.cash;
    if (c.cash < -.01) fail('cash below zero', c.cash); for (const x in c.pos) if (c.pos[x].q < 0 || !fin(c.pos[x].cost) || c.pos[x].cost < -1e-6) fail('position', c.pos[x]);
    const open = Object.keys(v).reduce((a, x) => a + v[x] - c.pos[x].cost, 0); if (Math.abs((tot - c.paidIn) - (open + c.real + c.div)) > 1e-6 * Math.max(1, Math.abs(tot), c.put)) fail('profit does not add up', [tot - c.paidIn, open + c.real + c.div]);
    const H = E.history(D, tx, h); if (H) { if (![...H.a, ...H.b].every(fin) || Math.min(...H.b) < 0) fail('history', tx.length); if (Math.abs(H.a.at(-1) - tot) > 1e-6 * Math.max(1, tot)) fail('history does not end at today', [H.a.at(-1), tot]); }
    if (i % 6 === 0 && inv > 1e-3) { const w = Object.fromEntries(Object.keys(v).map(x => [x, v[x] / tot])), r = E.risk(D, w); for (const x of ['cagr', 'vol', 'beta', 'dd', 'tail']) if (!fin(r[x])) fail('risk ' + x, w); const l = E.look(D, v); for (const x in l) if (l[x] !== null && !fin(l[x])) fail('valuation ' + x, l[x]); }
  }
}
for (const s of S) { const a = D.a[s]; if (!(a.p.at(-1) > 0)) fail('price', s); if (a.f) { const q = E.ratios(a, a.u.at(-1)); for (const x in q) if (q[x] !== null && !fin(q[x])) fail(s + ' ' + x, q[x]); } }
console.log(`${tried} tries, ${taken} trades accepted`, bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
