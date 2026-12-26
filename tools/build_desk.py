"""Turn data/desk_raw.json into desk-data.js, which the portfolio desk loads.   python3 tools/build_desk.py"""
import csv, datetime, json, re, statistics
R = json.load(open('data/desk_raw.json')); C, A, Q, I = R['ch'], R['acc'], R['q'], R['info']
U = [r['symbol'] for r in csv.DictReader(open('data/universe.csv'))]
PER = {'BRK-B': 1500}
SECT = {'Information Technology': 'Technology', 'Communication Services': 'Media and telecom', 'Health Care': 'Healthcare', 'Financials': 'Finance', 'Consumer Discretionary': 'Shops, cars and travel', 'Consumer Staples': 'Everyday goods', 'Energy': 'Energy', 'Industrials': 'Industry', 'Materials': 'Materials', 'Utilities': 'Power and water', 'Real Estate': 'Property'}
JP = {'7203': ('Toyota', 'Shops, cars and travel', 'トヨタ自動車'), '8306': ('Mitsubishi UFJ (MUFG)', 'Finance', '三菱UFJ'), '6758': ('Sony', 'Shops, cars and travel', 'ソニー'), '6501': ('Hitachi', 'Industry', '日立製作所'), '7974': ('Nintendo', 'Media and telecom', '任天堂'), '6861': ('Keyence', 'Technology', 'キーエンス'), '8316': ('Sumitomo Mitsui (SMFG)', 'Finance', '三井住友'), '8035': ('Tokyo Electron', 'Technology', '東京エレクトロン'), '6098': ('Recruit', 'Industry', 'リクルート'), '8058': ('Mitsubishi Corporation', 'Industry', '三菱商事'), '9983': ('Fast Retailing (Uniqlo)', 'Shops, cars and travel', 'ファーストリテイリング ユニクロ'), '9984': ('SoftBank Group', 'Media and telecom', 'ソフトバンクグループ'), '8001': ('Itochu', 'Industry', '伊藤忠商事'), '8031': ('Mitsui & Co', 'Industry', '三井物産'), '9432': ('NTT', 'Media and telecom', '日本電信電話'), '9433': ('KDDI', 'Media and telecom', 'au'), '4063': ('Shin-Etsu Chemical', 'Materials', '信越化学'), '7267': ('Honda', 'Shops, cars and travel', '本田技研 ホンダ'), '4502': ('Takeda', 'Healthcare', '武田薬品'), '7011': ('Mitsubishi Heavy Industries', 'Industry', '三菱重工')}
NAME = {'GOOGL': 'Alphabet (Google)', 'META': 'Meta (Facebook)', 'BRK-B': 'Berkshire Hathaway', 'GE': 'GE Aerospace', 'JPM': 'JPMorgan Chase', 'AMD': 'AMD', 'XOM': 'ExxonMobil', 'UNH': 'UnitedHealth', 'KO': 'Coca-Cola', 'LLY': 'Eli Lilly', 'HD': 'Home Depot', 'PG': 'Procter & Gamble', 'IBM': 'IBM'}
FUND = {'SPY': 'S&P 500 fund', 'VT': 'World stocks fund', 'EWJ': 'Japan stocks fund', 'BND': 'US bonds fund', 'GLD': 'Gold fund'}
NOEV = re.compile('Bank|Insurance|Brokerage|Consumer Finance|Asset Management|Multi-Sector Holdings')
def nice(s, n):
    if s in NAME: return NAME[s]
    n = re.sub(r'\s*\((The|Class [A-C])\)|^The ', '', n); n = re.sub(r'(,? (Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.|plc|N\.V\.|Ltd\.?|Holdings|Limited))+$', '', n).strip() or n; return re.sub(r'\s*&$', '', n)
now = max(C['SPY']['p']); months = []; y, m = 2022, 1
while f'{y}-{m:02d}' <= now: months.append(f'{y}-{m:02d}'); m += 1; y, m = (y + 1, 1) if m > 12 else (y, m)
def series(c, last=True):
    v, prev = [], None
    for k in months: prev = c['p'].get(k, prev); v.append(prev)      # a missing month keeps the month before
    if last and c.get('last'): v[-1] = c['last']
    return [None if x is None else float(f'{x:.6g}') for x in v]
fxm = series(C['JPY=X']); FX = fxm[-1]
def after(s, day):                                                         # shares multiplied by splits since that day
    m = 1
    for d, x in (C[s]['x'] if s in C else R['spl'].get(s, {})).items(): m *= x if d > day else 1
    return m
def days(a, b): return abs((datetime.date.fromisoformat(a) - datetime.date.fromisoformat(b)).days)
def val(a, *keys):
    for k in keys:
        if a.get(k): return a[k][-1]
    return None
def facts(s, unit=1e9):
    a = A.get(s, {}); jp = s.endswith('.T'); u = unit * (FX if jp else 1); g = lambda *k: (lambda x: None if x is None else float(f'{x[1] / u:.6g}'))(val(a, *k))
    ni = val(a, 'trailingNetIncomeCommonStockholders', 'annualNetIncomeCommonStockholders'); sh = val(a, 'quarterlyOrdinarySharesNumber'); q = a.get('quarterlyOperatingRevenue') or []
    gr = None
    if len(q) > 1:
        yr = [x for x in q if x[0][:4] == str(int(q[-1][0][:4]) - 1) and x[0][5:7] == q[-1][0][5:7]]
        if yr and yr[0][1] > 0: gr = round(q[-1][1] / yr[0][1] - 1, 4)
    old = lambda *k: (lambda x: bool(x and ni and days(x[0], ni[0]) > 100))(val(a, *k)); shares = sh and sh[1] * PER.get(s, 1) * after(s, sh[0])
    eb = None if old('trailingNormalizedEBITDA', 'annualNormalizedEBITDA') else g('trailingNormalizedEBITDA', 'annualNormalizedEBITDA'); n1 = g('trailingNetIncomeCommonStockholders', 'annualNetIncomeCommonStockholders')
    if eb is not None and n1 is not None and 0 <= eb < n1: eb = None                                                  # smaller than profit: not a usable figure
    tr = val(a, 'trailingOperatingRevenue'); odd = bool(tr and len(q) >= 4 and days(q[-1][0], tr[0]) < 20 and abs(sum(x[1] for x in q[-4:]) / tr[1] - 1) > .12) or bool(ni and sh and days(ni[0], sh[0]) > 100)
    cash = g('quarterlyCashCashEquivalentsAndShortTermInvestments'); debt = g('quarterlyTotalDebt')
    return dict(d=ni and ni[0], rev=g('trailingOperatingRevenue', 'annualOperatingRevenue'), ni=g('trailingNetIncomeCommonStockholders', 'annualNetIncomeCommonStockholders'), eb=eb, fcf=None if old('trailingFreeCashFlow', 'annualFreeCashFlow') else g('trailingFreeCashFlow', 'annualFreeCashFlow'),
        debt=0 if debt is None and cash is not None else debt, cash=cash, sh=shares and float(f'{shares / 1e9:.7g}'), eq=g('quarterlyStockholdersEquity'), g=None if odd else gr, **({'w': 1} if odd else {}))
def divs(c):
    o = {}
    for d, v in c['d'].items():
        if d[:7] in months: k = months.index(d[:7]); o[k] = round(o.get(k, 0) + v, 5)
    return o
def regular(c):
    """Dividends with an ex-date in the last 365 days, split into regular ones and one-offs (over 2.5 times the usual payment)."""
    end = datetime.date.fromisoformat(R['date']); L = [v for d, v in c['d'].items() if 0 <= (end - datetime.date.fromisoformat(d)).days < 365]
    if len(L) < 3: return sum(L), 0
    m = statistics.median(L); return sum(v for v in L if v <= 2.5 * m), sum(v for v in L if v > 2.5 * m)
D = {}
for s in U + list(FUND):
    c = C[s]; jp = s.endswith('.T'); p = series(c)
    if s in FUND: a = dict(n=FUND[s], k='Funds')
    elif jp: a = dict(n=JP[s[:4]][0], k=JP[s[:4]][1], j=JP[s[:4]][2], c=1)
    else: a = dict(n=nice(s, I[s][0]), k=SECT[I[s][1]])
    if s not in FUND:
        a['f'] = facts(s)
        if jp and JP[s[:4]][1] == 'Finance' or not jp and NOEV.search(I[s][2]): a['b'] = 1
    a['p'] = p; a['v'] = divs(c); reg, one = regular(c); a['y'] = round(reg / p[-1], 5)
    if one: a['o'] = round(one / p[-1], 5)
    x = {d: r for d, r in c['x'].items() if d > '2026-12-24'}
    if x: a['x'] = x                                                         # later splits, to correct saved trades
    D[s] = a
OTH = []
for s in sorted(I):
    if s in D or s not in Q: continue
    f = facts(s); OTH.append([s, nice(s, I[s][0]), SECT[I[s][1]], f['ni'], None if NOEV.search(I[s][2]) else f['fcf'], f['sh'], Q[s], f['d']])
tb = [round(x, 3) for x in series(C['^IRX'])]
low = [s for s in D if D[s].get('f') and (D[s]['f']['ni'] or 0) > 0 and D[s]['p'][-1] / (FX if D[s].get('c') else 1) * D[s]['f']['sh'] / D[s]['f']['ni'] < 3] + [o[0] for o in OTH if (o[3] or 0) > 0 and o[5] and o[6] * o[5] / o[3] < 3]
if low: print('CHECK, P/E under 3:', low)
for s in low:
    if s in D: D[s]['f']['ni'] = None
OTH = [o for o in OTH if o[0] not in low]
out = dict(date=R['date'], acc=R['accdate'], first=months[0], fx=FX, fxm=fxm, tbill=tb, y10=C['^TNX']['last'], jgb=R['jgb'], a=D)
j = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False)
open('desk-data.js', 'w').write('const DESK=' + j(out) + ';\nconst OTHERS=' + j(OTH) + ';\nif(typeof module!=="undefined")module.exports={DESK,OTHERS};\n')
print(len(D), 'on the desk,', len(OTH), 'others,', len(months), 'months to', R['date'])
