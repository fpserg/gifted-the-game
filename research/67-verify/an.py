import json,math
def load(v):
    d={}
    for i in (0,1):
        for l in open(f'{v}-{i}.ndjson').read().splitlines()[1:]:
            r=json.loads(l); d[r['job']]=r
    return d
m,t=load('main'),load('test'); assert len(m)==3024 and len(t)==2016,(len(m),len(t))
F={'eng-ast':'eng','eng-kee':'eng','ast-kee':'ast'}
for name,d in (('main',m),('test',t)):
    for p,f in F.items():
        rs=[r for r in d.values() if r['pair']==p]
        if not rs: continue
        w=sum(r['winner']==f for r in rs); dr=sum(r['winner'] is None for r in rs)
        # cluster by location triple
        by={}
        for r in rs:
            if r['winner'] is not None: by.setdefault(r['t'],[]).append(r['winner']==f)
        W=w/(len(rs)-dr); n=len(by); N=sum(map(len,by.values()))
        se=math.sqrt(sum((sum(v)-W*len(v))**2 for v in by.values())*n/(n-1))/N
        print(name,p,'n=%d W/(W+L)=%.1f [%.1f; %.1f] draws=%d fallbacks=%d'%(len(rs),100*W,100*(W-1.96*se),100*(W+1.96*se),dr,sum(sum(r['fallbacks']) for r in rs)))
