"""Build macro.js: VIX and Brent on every trading day since 1990, up to the newest row in the two CSV files.
    python tools/build_macro.py vix-daily.csv brent-daily.csv"""
import sys, json, base64, pandas as pd
from skfolio.datasets import load_sp500_dataset
v = pd.read_csv(sys.argv[1], parse_dates=['DATE'], index_col=0).CLOSE; o = pd.read_csv(sys.argv[2], parse_dates=['Date'], index_col=0).Price
d = load_sp500_dataset().index; n = len(d); d = d.union(v.index[v.index > d[-1]])
fill = lambda s: s.reindex(d.union(s.index)).ffill().bfill().reindex(d)
b = lambda s: base64.b64encode((fill(s) * 100).round().astype('<u2').values.tobytes()).decode()
new = [int(x) for x in (d[n:] - pd.Timestamp('1970-01-01')).days]
open('macro.js', 'w').write('const MACRO=' + json.dumps(dict(n=n, d=new, v=b(v), o=b(o)), separators=(',', ':')) + ';if(typeof module!=="undefined")module.exports=MACRO;\n')
