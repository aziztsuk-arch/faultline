"""Repeat the default walk-forward test in Python with CVXPY and compare it with walk.js, which the page opens with."""
import json, base64, sys, numpy as np, cvxpy as cp
from skfolio.datasets import load_sp500_dataset
P=load_sp500_dataset(); X=np.expm1(np.diff(np.rint(np.log(P.values)*1e4),axis=0)/1e4); T,N=X.shape
W=json.loads(open('walk.js').read().split('const WALK=')[1].split(';if(')[0]); k=W['o']; L=k['look']
def cvar(p,a=.95):
    m=(1-a)*len(p); s=np.sort(-p)[::-1]; n=int(m); return (s[:n].sum()+(m-n)*s[n])/m
w=cp.Variable(N); v=cp.Variable(); z=cp.Variable(L); R=cp.Parameter((L,N)); H=cp.Parameter((N,N))
base=[cp.sum(w)==1,w>=0]
pc=cp.Problem(cp.Minimize(100*(v+cp.sum(z)/(.05*L))),base+[z>=0,z>=-R@w-v]); pv=cp.Problem(cp.Minimize(cp.sum_squares(H@w)),base)
def go(kind):
    out=[]; old=np.zeros(N)
    for t in range(L,T,k['step']):
        F=X[t-L:t]
        if kind=='cvar': R.value=F; pc.solve(solver='CLARABEL')
        else: H.value=100*np.linalg.cholesky(np.cov(F.T)).T; pv.solve(solver='CLARABEL')
        q=np.maximum(w.value,0); q/=q.sum(); G=np.cumprod(1+X[t:t+k['step']],axis=0)*q; V=G.sum(1); r=V/np.r_[1,V[:-1]]-1
        r[0]=(1+r[0])*(1-abs(q-old).sum()*k['bps']/1e4)-1; out.append(r); old=G[-1]/V[-1]
    return np.concatenate(out)
bad=0
for m in('mv','cvar'):
    a=go(m); b=np.expm1(np.frombuffer(base64.b64decode(W['r'][m]),'<i2')/1e4)
    print(m,'CVaR python %.6f page %.6f | growth python %.3f page %.3f | largest daily gap %.6f'%(cvar(a),cvar(b),np.prod(1+a),np.prod(1+b),abs(a-b).max())); bad+=abs(cvar(a)-cvar(b))>1e-5
sys.exit(int(bad))
