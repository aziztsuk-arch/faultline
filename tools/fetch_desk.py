"""Fetch everything the portfolio desk needs and save it to data/desk_raw.json. Runs on GitHub every weekday (see .github/workflows/market.yml).
The company list in data/universe.csv is chosen once: the 200 largest companies in the S&P 500 by market value, plus 20 Japanese ones."""
import csv, io, json, os, sys, time, urllib.error, urllib.parse, urllib.request
JP = '7203 8306 6758 6501 7974 6861 8316 8035 6098 8058 9983 9984 8001 8031 9432 9433 4063 7267 4502 7011'.split()
OLD = 'AAPL AMD BAC BBY CVX GE HD JNJ JPM KO LLY MRK MSFT PEP PFE PG UNH WMT XOM'.split()
FUNDS = 'SPY VT EWJ BND GLD'.split()
TYPES = [t + k for t in ('trailing', 'annual') for k in ('OperatingRevenue', 'TotalRevenue', 'NetIncomeCommonStockholders', 'NormalizedEBITDA', 'FreeCashFlow')] + ['quarterly' + k for k in ('OperatingRevenue', 'TotalRevenue', 'TotalDebt', 'CashCashEquivalentsAndShortTermInvestments', 'OrdinarySharesNumber', 'StockholdersEquity')]
PER = {'BRK-B': 1500}                                                   # Berkshire counts its shares in class A units
calls = fails = 0
def get(url, tries=4):
    global calls, fails
    if fails >= 5: sys.exit('Yahoo keeps refusing, keeping the old file')
    for k in range(tries):
        try:
            calls += 1; time.sleep(.25); r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40).read(); fails = 0; return r
        except urllib.error.HTTPError as e:
            err = e
            if e.code == 404: return None
            time.sleep(5 * (k + 1))
        except Exception as e: err = e; time.sleep(4)
    fails += 'yahoo' in url; print('gave up', url[:120], err); return None
def yahoo(path):
    r = get('https://query1.finance.yahoo.com' + path) or get('https://query2.finance.yahoo.com' + path); return json.loads(r) if r else None
def chart(s, rng='10y'):
    j = yahoo(f'/v8/finance/chart/{urllib.parse.quote(s)}?range={rng}&interval=1mo&events=div,split')
    try: r = j['chart']['result'][0]
    except Exception: return None
    off, c = r['meta'].get('gmtoffset', 0), r['indicators']['quote'][0]['close']
    p = {time.strftime('%Y-%m', time.gmtime(t + off + 7200)): round(v, 4) for t, v in zip(r['timestamp'], c) if v}
    day = lambda t: time.strftime('%Y-%m-%d', time.gmtime(t + off)); ev = r.get('events', {}); d, x = {}, {}
    for e in ev.get('dividends', {}).values(): d[day(e['date'])] = round(e['amount'], 5)
    for e in ev.get('splits', {}).values(): x[day(e['date'])] = round(e['numerator'] / e['denominator'], 6)
    m = r['meta']; return dict(p=p, d=d, x=x, c=m.get('currency'), n=m.get('longName') or m.get('shortName'), last=m.get('regularMarketPrice'), t=time.strftime('%Y-%m-%d', time.gmtime(m.get('regularMarketTime', 0) + off)))
def accounts(s):
    now = int(time.time()); j = yahoo(f'/ws/fundamentals-timeseries/v1/finance/timeseries/{urllib.parse.quote(s)}?symbol={urllib.parse.quote(s)}&type={",".join(TYPES)}&period1={now - 86400 * 800}&period2={now}')
    out = {}
    for r in (j or {}).get('timeseries', {}).get('result', []):
        k = r['meta']['type'][0]; v = [(x['asOfDate'], x['reportedValue']['raw'], x.get('currencyCode')) for x in r.get(k, []) if x]
        if v: out[k] = v[-6:]
    return out
def japan10():
    """Japan's 10-year government bond yield, from the Ministry of Finance."""
    for u in ('jgbcme.csv', 'historical/jgbcme_all.csv'):
        t = get('https://www.mof.go.jp/english/policy/jgbs/reference/interest_rate/' + u)
        if not t: continue
        L = [l.split(',') for l in t.decode('shift_jis', 'replace').splitlines()]; h = next((l for l in L if '10Y' in l), None)
        if h: L = [(l[0], float(l[h.index('10Y')])) for l in L if len(l) >= len(h) and l[0][:2] == '20' and l[h.index('10Y')].replace('.', '').replace('-', '').isdigit()]
        if h and L: return L[-1]
def quotes(L):
    o = {}
    for i in range(0, len(L), 20):
        j = yahoo('/v8/finance/spark?symbols=' + ','.join(map(urllib.parse.quote, L[i:i + 20])) + '&range=5d&interval=1d') or {}
        for s, v in j.items():
            c = [x for x in (v.get('close') or []) if x]
            if c: o[s] = round(c[-1], 4)
    return o
def main():
    sp = list(csv.DictReader(io.StringIO(get('https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv').decode())))
    info = {r['Symbol'].replace('.', '-'): r for r in sp}; q = quotes(list(info)); print(len(info), 'listed,', len(q), 'prices'); uni = 'data/universe.csv'; raw = 'data/desk_raw.json'; old = json.load(open(raw)) if os.path.exists(raw) else {}
    acc = old.get('acc', {}); fresh = old.get('accdate', '')
    if not fresh or time.time() - time.mktime(time.strptime(fresh, '%Y-%m-%d')) > 86400 * 7:
        todo = list(dict.fromkeys([*info, *(s + '.T' for s in JP), *(r[0] for r in csv.reader(open(uni)) if r[0] != 'symbol')] if os.path.exists(uni) else [*info, *(s + '.T' for s in JP)])); got = 0
        for s in todo:
            a = accounts(s)
            if a: acc[s] = a; got += 1
        print('accounts for', got, 'of', len(todo))
        if got > .9 * len(todo): fresh = time.strftime('%Y-%m-%d')
    if not os.path.exists(uni):
        cap = {}
        for s in info:
            sh = acc.get(s, {}).get('quarterlyOrdinarySharesNumber')
            if sh and s in q and s not in ('GOOG', 'FOX', 'NWS'): cap[s] = sh[-1][1] * PER.get(s, 1) * q[s]
        top = sorted(cap, key=cap.get, reverse=True)[:200]; L = top + [s for s in OLD if s not in top]
        with open(uni, 'w', newline='') as f:
            w = csv.writer(f); w.writerow(['symbol', 'sector', 'industry', 'market_value_bn'])
            for s in L: w.writerow([s, info[s]['GICS Sector'], info[s]['GICS Sub-Industry'], round(cap[s] / 1e9, 1)])
            for s in JP: w.writerow([s + '.T', '', '', ''])
    U = [r[0] for r in csv.reader(open(uni))][1:]; ch, stale = {}, []
    for s in U + FUNDS + ['JPY=X', '^IRX', '^TNX']:
        ch[s] = chart(s)
        if not ch[s]: stale.append(s); ch[s] = old.get('ch', {}).get(s)                    # delisted or renamed: keeps its last known price
    rest = [s for s in info if s not in ch]; spl = old.get('spl', {})
    if fresh == time.strftime('%Y-%m-%d') or 'spl' not in old:
        for s in rest: spl[s] = (chart(s, '1y') or {}).get('x', {})
    bad = [s for s in ch if not ch[s]]; print('charts', len(ch) - len(bad), 'missing', bad, 'not refreshed', stale, 'calls', calls)
    if bad or len(stale) > 8 or any(s in stale for s in FUNDS + ['JPY=X', '^IRX', '^TNX']) or len(q) < 400: sys.exit('too much missing, keeping the old file')
    jp = japan10() or old.get('jgb'); print('Japan 10-year', jp); json.dump(dict(date=ch['SPY']['t'], accdate=fresh, jgb=jp, info={**old.get('info', {}), **{s: [r['Security'], r['GICS Sector'], r['GICS Sub-Industry']] for s, r in info.items()}}, q=q, acc=acc, spl=spl, ch=ch), open(raw, 'w'), separators=(',', ':'))
if __name__ == '__main__': main()
