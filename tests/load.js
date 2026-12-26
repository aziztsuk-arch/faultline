const D = require('../data.js'), b = Buffer.from(D.r, 'base64'), C = D.tickers.length + 1, T = D.dates.length - 1;
const x = new Float64Array(T * (C - 1)); let k = 0;
for (let t = 0; t < T; t++) for (let i = 0; i < C - 1; i++) x[k++] = Math.expm1(b.readInt16LE((t * C + i) * 2) / 1e4);
module.exports = { D, R: { T, N: C - 1, x }, at: s => D.dates.findIndex(d => d >= Date.parse(s) / 864e5) };
