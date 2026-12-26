// Saves the default walk-forward test so the page opens with it. Run: node tools/precompute.js
const fs = require('fs'), E = require('../engine.js'), { R } = require('../tests/load.js');
const o = { alpha: .95, cap: 1, look: 1260, step: 63, bps: 10 }, g = E.walk(R, o); let z; while (!(z = g.next()).done);
const out = { o, turn: {}, r: {}, boot: E.bootstrap(z.value.cvar.p, z.value.mv.p, .95, 5000) };
for (const m of E.METHODS) { out.turn[m] = +z.value[m].turn.toFixed(4); let L = 0, l = 0; const d = new Int16Array(z.value[m].p.length);
  z.value[m].p.forEach((v, t) => { L += Math.log1p(v); const q = Math.round(L * 1e4); d[t] = q - l; l = q; }); out.r[m] = Buffer.from(d.buffer).toString('base64'); }
fs.writeFileSync('walk.js', 'const WALK=' + JSON.stringify(out) + ';if(typeof module!=="undefined")module.exports=WALK;\n');
for (const m of E.METHODS) console.log(m, E.stats(z.value[m].p, .95)); console.log(out.boot);
