"""Build money.js: monthly returns in yen for US stocks, US government bonds, gold and US dollars, from 1973.
    python tools/build_money.py RAWDIR     (four CSV files from github.com/datasets, names below)"""
import sys, csv, json, os
D = sys.argv[1]; rd = lambda f: list(csv.DictReader(open(os.path.join(D, f))))
sp, dv, y = {}, {}, {}
for r in rd('s-and-p-500_main_data_data.csv'):
    m = r['Date'][:7]; sp[m] = float(r['SP500'])
    if r['Dividend'] and float(r['Dividend']) > 0: dv[m] = float(r['Dividend'])
for r in rd('bond-yields-us-10y_main_data_monthly.csv'): y[r['Date'][:7]] = float(r['Rate']) / 100
gold = {r['Date'][:7]: float(r['Price']) for r in rd('gold-prices_main_data_monthly.csv')}
fx = {r['Date'][:7]: float(r['Exchange rate']) for r in rd('exchange-rates_main_data_monthly.csv') if r['Country'] == 'Japan'}
M = sorted(m for m in set(sp) & set(y) & set(gold) & set(fx) if m >= '1972-12')
yr = lambda a: int(a[:4]) * 12 + int(a[5:]); assert all(yr(b) - yr(a) == 1 for a, b in zip(M, M[1:])), 'missing month'
def bond(a, b):                                # buy a 10-year bond at par, sell it a month later at the new yield
    c = a / 2; q = 1 + b / 2; return (c * (1 - q ** -20) / (b / 2) + q ** -20) * q ** (1 / 6) - 1
yld, last, out = [], None, []
for m in M: last = dv[m] / sp[m] if m in dv else last; yld.append(last)
for k in range(1, len(M)):
    a, b = M[k - 1], M[k]; j = fx[b] / fx[a]
    out.append([round((g * j - 1) * 1e5) for g in (sp[b] / sp[a] + yld[k - 1] / 12, 1 + bond(y[a], y[b]), gold[b] / gold[a], 1)])
open('money.js', 'w').write('const MONEY=' + json.dumps(dict(first=M[1], last=M[-1], divs=max(dv), fx=[round(fx[m], 2) for m in M], r=out), separators=(',', ':')) + ';if(typeof module!=="undefined")module.exports=MONEY;\n')
print(M[1], M[-1], len(out), 'last real dividend', max(dv))
