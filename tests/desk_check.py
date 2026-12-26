"""Recompute the desk's numbers from data/desk_raw.json with pandas, without using its code.   python tests/desk_check.py"""
import json, subprocess, numpy as np, pandas as pd
o = json.loads(subprocess.check_output(['node', 'tests/desk_dump.js'])); R = json.load(open('data/desk_raw.json')); C = R['ch']; bad = 0
M = pd.period_range('2022-01', max(C['SPY']['p']), freq='M').astype(str)
def px(s): x = pd.Series(C[s]['p']).reindex(M).ffill(); x.iloc[-1] = C[s]['last']; return x.reset_index(drop=True)
def dv(s): d = pd.Series(C[s]['d'], dtype=float); return d.groupby([str(i)[:7] for i in d.index]).sum().reindex(M).fillna(0).reset_index(drop=True)
FX = px('JPY=X'); jp = lambda s: s.endswith('.T'); usd = lambda s: px(s) / (FX if jp(s) else 1); du = lambda s: dv(s) / (FX if jp(s) else 1)
ret = lambda s: ((usd(s) + du(s)) / usd(s).shift() - 1).iloc[1:].reset_index(drop=True); rf = (px('^IRX') / 1200).iloc[:-1].reset_index(drop=True)
def ok(n, a, b, tol=2e-4):
    global bad; f = not abs(a - b) <= tol * max(1, abs(b)); bad += f; print('FAIL' if f else 'ok  ', n, round(a, 6), round(b, 6))
def fund(s, *K):
    for k in K:
        if k in R['acc'][s]: return R['acc'][s][k][-1][1] / 1e9 / (FX.iloc[-1] if jp(s) else 1)
for k, e in o['risk'].items():
    w = pd.Series(e['w']); X = pd.DataFrame({s: ret(s) for s in w.index}).dropna(); i = X.index; f = rf[i]; r = X @ w + (1 - w.sum()) * f; b = ret('SPY')[i] - f; x = r - f; q = e['r']; G = np.r_[1, (1 + r).cumprod()]
    s, a = np.polyfit(b, x, 1); ok(k + ' months', q['n'], len(i)); ok(k + ' beta', q['beta'], s); ok(k + ' alpha', q['alpha'], a * 12); ok(k + ' sharpe', q['sharpe'], x.mean() / x.std() * 12 ** .5); ok(k + ' sortino', q['sortino'], x.mean() * 12 / ((np.minimum(x, 0) ** 2).mean() ** .5 * 12 ** .5)); ok(k + ' vol', q['vol'], r.std() * 12 ** .5); ok(k + ' max fall', q['dd'], (G / np.maximum.accumulate(G) - 1).min()); ok(k + ' return', q['cagr'], G[-1] ** (12 / len(i)) - 1)
    A = np.c_[np.ones(len(i)), b]; u = x - A @ np.linalg.lstsq(A, x, rcond=None)[0]; ok(k + ' alpha error', q['alphaSE'], 12 * (u @ u / (len(i) - 2) * np.linalg.inv(A.T @ A)[0, 0]) ** .5)
    s1, s2, c = x.mean() / x.std(), b.mean() / b.std(), np.corrcoef(x, b)[0, 1]; ok(k + ' gap error', q['gapSE'], ((2 - 2 * c + (s1 ** 2 + s2 ** 2 - 2 * s1 * s2 * c ** 2) / 2) / len(i)) ** .5 * 12 ** .5)
    c = [s for s in w.index if s in R['acc']]; cap = pd.Series({s: px(s).iloc[-1] / (FX.iloc[-1] if jp(s) else 1) * R['acc'][s]['quarterlyOrdinarySharesNumber'][-1][1] / 1e9 for s in c}); ni = pd.Series({s: fund(s, 'trailingNetIncomeCommonStockholders') for s in c}); ok(k + ' P/E', e['look']['pe'], w[c].sum() / (w[c] / cap * ni).sum())
    v = [s for s in c if s != '8306.T']; ev = pd.Series({s: cap[s] + (fund(s, 'quarterlyTotalDebt') or 0) - fund(s, 'quarterlyCashCashEquivalentsAndShortTermInvestments') for s in v}); rv = pd.Series({s: fund(s, 'trailingOperatingRevenue') for s in v}); ok(k + ' EV/Sales', e['look']['evs'], (w[v] / cap[v] * ev).sum() / (w[v] / cap[v] * rv).sum())
for h, e in o['acc'].items():
    cv = lambda s, k: (1 if h == '¥' else 1 / FX[k]) if jp(s) else (FX[k] if h == '¥' else 1); q = {}; cash = bq = bi = div = real = 0.0; cost = {}; A = []; S = []
    for k in range(e['k0'], len(M)):
        for s in q: g = q[s] * dv(s)[k] * cv(s, k) if k > e['k0'] else 0; cash += g; div += g
        bi += bq * dv('SPY')[k] * cv('SPY', k); val = lambda: cash + sum(q[s] * px(s)[k] * cv(s, k) for s in q)
        for t in [t for t in e['tx'] if t['k'] == k]:
            if t['t'] == 'cash':
                if t['v'] > 0: bq += t['v'] / (px('SPY')[k] * cv('SPY', k))
                else: f = 1 + t['v'] / val(); bq *= f; bi *= f
                cash += t['v']
            elif t['t'] == 'buy': q[t['s']] = q.get(t['s'], 0) + t['q']; cost[t['s']] = cost.get(t['s'], 0) + t['q'] * t['p'] + t['f']; cash -= t['q'] * t['p'] + t['f']
            else: c = cost[t['s']] * t['q'] / q[t['s']]; real += t['q'] * t['p'] - t['f'] - c; cost[t['s']] -= c; q[t['s']] -= t['q']; cash += t['q'] * t['p'] - t['f']
        A.append(val()); S.append(bq * px('SPY')[k] * cv('SPY', k) + bi)
    ok(h + ' account, worst month', np.abs(np.array(e['a']) / A - 1).max() + 1, 1); ok(h + ' same money in SPY', np.abs(np.array(e['b']) / S - 1).max() + 1, 1); ok(h + ' dividends', e['book']['div'], div); ok(h + ' gain from sales', e['book']['real'], real); ok(h + ' cash', e['book']['cash'], cash)
for h, e in o['acc'].items():
    fy = lambda k: 1 if h == '¥' else FX[k]; q = {}; c = {}; Y = {}; y = lambda k: Y.setdefault(M[k][:4], dict(g=0, us=0, jp=0, b=0))
    for k in range(len(M)):
        for s in q: y(k)['jp' if jp(s) else 'us'] += q[s] * dv(s)[k] * (1 if jp(s) else FX[k])
        for t in [t for t in e['tx'] if t['k'] == k and t['t'] != 'cash']:
            s = t['s']
            if t['t'] == 'buy': v = (t['q'] * t['p'] + t['f']) * fy(k); q[s] = q.get(s, 0) + t['q']; c[s] = c.get(s, 0) + v; y(k)['b'] += v
            else: v = c[s] * t['q'] / q[s]; y(k)['g'] += (t['q'] * t['p'] - t['f']) * fy(k) - v; c[s] -= v; q[s] -= t['q']
    J = .20315; ok(h + ' tax, normal', e['tax']['normal'], sum(max(0, z['g']) * J + z['jp'] * J + z['us'] * (1 - .9 * (1 - J)) for z in Y.values())); ok(h + ' tax, NISA', e['tax']['nisa'], sum(z['us'] * .1 for z in Y.values()))
    op = sum(q[s] * px(s).iloc[-1] * (1 if jp(s) else FX.iloc[-1]) - c[s] for s in q); lg = Y.get(M[-1][:4], dict(g=0))['g']; ok(h + ' tax if sold today', e['tax']['sell'], (max(0, lg + op) - max(0, lg)) * J)
cf = 9 * 1.08 ** np.arange(1, 11); ok('two-stage value', o['val']['v'], (cf / 1.095 ** np.arange(1, 11)).sum() + cf[-1] * 1.025 / .07 / 1.095 ** 10); print('ALL PASS' if not bad else f'{bad} FAILED'); raise SystemExit(int(bad > 0))
