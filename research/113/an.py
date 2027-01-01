import json,sys,math,random,collections,hashlib,glob
import gzip
L=gzip.open(__file__.replace('an.py','games.ndjson.gz'),'rt').read().splitlines()
ids=[json.loads(x) for x in L[:2]];rows=[json.loads(x) for x in L[2:]]
rows.sort(key=lambda r:r['job'])
assert [r['job'] for r in rows]==list(range(3024)), 'jobs missing/duplicated'
for k in ('game','tutorial','lib','runner'): assert ids[0][k]==ids[1][k]
assert len({(r['pair'],r['t'],r['pSide']) for r in rows})==3024
for r in rows:
    p,e=r['score']['p'],r['score']['e']
    if r['seat'] is None: assert p==e and r['power']['p']==r['power']['e']
    else:
        o='e' if r['seat']=='p' else 'p'
        w,l=r['score'][r['seat']],r['score'][o]
        assert w>l or (w==l and r['power'][r['seat']]>r['power'][o]), r['job']
        assert r['winner']==r['fac'][r['seat']]
def ci(rs,f,B=4000):
    # bootstrap over blocks = ordered location triple (both seats together)
    bl=collections.defaultdict(lambda:[0,0])
    for r in rs:
        n,d=f(r);b=bl[r['t']];b[0]+=n;b[1]+=d
    v=list(bl.values());rnd=random.Random(113);xs=[]
    for _ in range(B):
        s=rnd.choices(v,k=len(v));xs.append(sum(a for a,_ in s)/sum(b for _,b in s))
    xs.sort();return (sum(a for a,_ in v)/sum(b for _,b in v),xs[int(B*.025)],xs[int(B*.975)])
fmt=lambda t:f'{100*t[0]:.1f}% [{100*t[1]:.1f}–{100*t[2]:.1f}]'
names={'eng':'Инженер','ast':'Астро','kee':'Хранитель'}
out={}
for pair in ['eng-ast','eng-kee','ast-kee']:
    A,Bf=pair.split('-');rs=[r for r in rows if r['pair']==pair]
    for label,sub in [('all',rs),('A on p',[r for r in rs if r['fac']['p']==A]),('A on e',[r for r in rs if r['fac']['e']==A])]:
        W=sum(r['winner']==A for r in sub);Lo=sum(r['winner']==Bf for r in sub);D=len(sub)-W-Lo
        dec=ci(sub,lambda r:(int(r['winner']==A),int(r['winner'] is not None)))
        pts=ci(sub,lambda r:(1 if r['winner']==A else .5 if r['winner'] is None else 0,1))
        print(f"{names[A]}–{names[Bf]} | {label} | N={len(sub)} W={W} L={Lo} D={D} | W/(W+L) {fmt(dec)} | W+0.5D {fmt(pts)}")
    for side,fac in [('first',A),('second',Bf)]:
        c=collections.Counter()
        for r in rs:
            if r['winner']!=fac: continue
            s=r['seat'];o='e' if s=='p' else 'p'
            c[f"{r['score'][s]}:{r['score'][o]}"]+=1
        n=sum(c.values());print('   scores',names[fac],'wins',n,{k:f'{v} ({100*v/n:.1f}%)' for k,v in sorted(c.items())},'of all',len(rs))
    print('   draws',sum(r['winner'] is None for r in rs),'tiebreak wins',sum(r['tiebreak'] for r in rs))
print('seat p W/L/D',sum(r['seat']=='p' for r in rows),sum(r['seat']=='e' for r in rows),sum(r['seat'] is None for r in rows))
print('fallbacks [total,own,foe]',[sum(r['fallbacks'][i] for r in rows) for i in range(3)])
# Keeper cards
kee=[r for r in rows if r['kee']]
print('Keeper games',len(kee))
for i in range(1,13):
    k=f'k{i}';g=collections.Counter();turns=[]
    res=lambda r:1 if r['winner']=='kee' else .5 if r['winner'] is None else 0
    for r in kee:
        T=[t for t in r['kee'] if t]
        held=any(k in t['hand'] for t in T);aff=[t for t in T if k in t['afford']]
        pl=[t['t'] for t in T for x in t['played'] if x[0]==k]
        g['held']+=held;g['affg']+=bool(aff);g['afft']+=len(aff);g['plays']+=len(pl);turns+=pl
        if pl: g['pg']+=1;g['pw']+=res(r)
        elif held: g['ug']+=1;g['uw']+=res(r)
    print(k,f"held {g['held']} affordable-games {g['affg']} affordable-turns {g['afft']} played {g['plays']} rate/held {100*g['pg']/max(g['held'],1):.0f}% avg-turn {sum(turns)/max(len(turns),1):.2f} pts-played {100*g['pw']/max(g['pg'],1):.1f}% pts-held-unplayed {100*g['uw']/max(g['ug'],1):.1f}% (n={g['ug']})")
