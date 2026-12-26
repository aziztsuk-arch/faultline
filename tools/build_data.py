"""Build data.js. Stock prices: the S&P 500 sample shipped with skfolio (adjusted closes, 20 stocks).
Oil: Brent spot from github.com/datasets/oil-prices (source: US EIA).
    pip install skfolio && python tools/build_data.py brent-daily.csv"""
import sys, json, base64, numpy as np, pandas as pd
from skfolio.datasets import load_sp500_dataset
P = load_sp500_dataset()
oil = pd.read_csv(sys.argv[1], index_col=0, parse_dates=True).iloc[:, 0]
P['BRENT'] = oil.reindex(P.index.union(oil.index)).ffill().reindex(P.index)
L = np.rint(np.log(P.values) * 1e4).astype(np.int64)      # rounding the level keeps the error from adding up
D = np.diff(L, axis=0); assert abs(D).max() < 32767
names = dict(AAPL='Apple',AMD='AMD',BAC='Bank of America',BBY='Best Buy',CVX='Chevron',GE='General Electric',HD='Home Depot',JNJ='Johnson & Johnson',JPM='JPMorgan',KO='Coca-Cola',LLY='Eli Lilly',MRK='Merck',MSFT='Microsoft',PEP='PepsiCo',PFE='Pfizer',PG='Procter & Gamble',RRC='Range Resources',UNH='UnitedHealth',WMT='Walmart',XOM='ExxonMobil')
t = [c for c in P.columns if c != 'BRENT']
json.dump(dict(tickers=t, names=[names[c] for c in t], dates=[int(d) for d in (P.index - pd.Timestamp('1970-01-01')).days],
  oil0=float(P['BRENT'].iloc[0]), r=base64.b64encode(D.astype('<i2').tobytes()).decode()), open('/tmp/d.json','w'), separators=(',',':'))
open('data.js','w').write('const DATA=' + open('/tmp/d.json').read() + ';if(typeof module!=="undefined")module.exports=DATA;\n')
P.to_csv('/tmp/prices.csv')
