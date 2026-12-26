"""Save the last six years of daily prices for the 20 stocks to market.json. Run by .github/workflows/market.yml.
Uses only the standard library. If any stock fails, the old file is kept."""
import json, sys, time, urllib.request
T = 'AAPL AMD BAC BBY CVX GE HD JNJ JPM KO LLY MRK MSFT PEP PFE PG RRC UNH WMT XOM'.split()

def parse(js):
    r = js['chart']['result'][0]; off = r['meta'].get('gmtoffset', 0)
    return {(t + off) // 86400: round(c, 4) for t, c in zip(r['timestamp'], r['indicators']['adjclose'][0]['adjclose']) if c}

def get(sym):
    for host in ('query1', 'query2') * 2:
        try:
            q = urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/{sym}?range=10y&interval=1d', headers={'User-Agent': 'Mozilla/5.0'})
            return parse(json.load(urllib.request.urlopen(q, timeout=30)))
        except Exception as e: err = e; time.sleep(4)
    sys.exit(f'{sym} failed: {err}')

def merge(P):
    d = sorted(set.intersection(*[set(p) for p in P.values()]))[-1520:]
    if len(d) < 600: sys.exit(f'only {len(d)} shared days')
    return {'d': d, 'p': {s: [P[s][x] for x in d] for s in P}}

if __name__ == '__main__':
    P = {}
    for s in T: P[s] = get(s); time.sleep(.5)
    out = merge(P); json.dump(out, open('market.json', 'w'), separators=(',', ':')); print(len(out['d']), 'days saved')
