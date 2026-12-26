"""Compare the JavaScript optimisers with CVXPY on the same real data. pip install cvxpy pandas skfolio"""
import json, subprocess, sys, numpy as np, cvxpy as cp
from skfolio.datasets import load_sp500_dataset
P = load_sp500_dataset(); L = np.rint(np.log(P.values)*1e4); X = np.expm1(np.diff(L, axis=0)/1e4)
def cv(p, a): 
    k=(1-a)*len(p); s=np.sort(-p)[::-1]; n=int(np.floor(k+1e-9)); return (s[:n].sum()+(k-n)*(s[n] if n<len(s) else 0))/k
bad=0
def ok(name, mine, ref, tol):
    global bad; f = mine-ref > tol*max(abs(ref),1e-12); bad += f; print(f"{'FAIL' if f else 'ok  '} {name:28s} engine {mine:.9f}  cvxpy {ref:.9f}")
for c in json.loads(subprocess.check_output(['node','tests/dump.js'])):
    R=X[c['a']:c['a']+c['n'],:c['cols']]; N=c['cols']; T=len(R); mu=R.mean(0); S=np.cov(R.T); print({k:c[k] for k in('a','n','cols','alpha','cap','ms','cuts')})
    w=cp.Variable(N); z=cp.Variable(T); v=cp.Variable(); base=[cp.sum(w)==1,w>=0,w<=c['cap']]
    obj=v+cp.sum(z)/((1-c['alpha'])*T); con=base+[z>=0,z>=-R@w-v]
    for key,extra in(('cvar',[]),('cvarT',[mu@w>=c['target']])):
        pr=cp.Problem(cp.Minimize(obj*100),con+extra); pr.solve(solver='CLARABEL')
        if c[key] is None: ok(key+' infeasible', 0.0 if pr.status!='optimal' else 1.0, 0, 1e-9); continue
        m=np.array(c[key]); assert abs(m.sum()-1)<1e-7 and m.min()>=0 and m.max()<=c['cap']+1e-7; ok('min CVaR'+(' at target' if extra else ''), cv(R@m,c['alpha']), pr.value/100, 1e-5)
        if extra: assert mu@m>=c['target']-1e-9
    for key,extra in(('mv',[]),('mvT',[mu@w>=c['target']])):
        pr=cp.Problem(cp.Minimize(cp.quad_form(w,cp.psd_wrap(S*1e4))),base+extra); pr.solve(solver='CLARABEL')
        if pr.status!='optimal': continue
        m=np.array(c[key]); ok('min variance'+(' at target' if extra else ''), m@S@m*1e4, pr.value, 1e-5)
    y=cp.Variable(N); kk=cp.sum(y); pr=cp.Problem(cp.Minimize(cp.quad_form(y,cp.psd_wrap(S*1e4))),[mu@y*1e3==1,y>=0,y<=c['cap']*kk]); pr.solve(solver='CLARABEL')
    q=y.value/y.value.sum(); m=np.array(c['ms_']); ok('max Sharpe (negated)', -(mu@m)/np.sqrt(m@S@m), -(mu@q)/np.sqrt(q@S@q), 1e-4)
    m=np.array(c['rp']); rc=m*(S@m); ok('risk parity spread', rc.max()/rc.min()-1, 0, 1e6) if rc.max()/rc.min()-1<1e-8 else ok('risk parity spread',1,0,1e-9)
print('ALL PASS' if not bad else f'{bad} FAILED'); sys.exit(bool(bad))
