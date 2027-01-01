# Stage C analysis, paired with #113 stage A (base) and the #67 screening (packR3).
import gzip,json,os,random,collections
H=os.path.dirname(os.path.abspath(__file__))
load=lambda p:{r['job']:r for r in map(json.loads,gzip.open(p,'rt').read().splitlines()[2:])}
D={'base':load(H+'/../113/games.ndjson.gz'),'packR3':load(H+'/../67-screen/packR3.ndjson.gz')}
for v in ['H1','H1packR3','k8off','k8offpackR3','e2R3','e2e4R3']:
    p=f'{H}/{v}.ndjson.gz'
    if os.path.exists(p): D[v]=load(p)
B0=D['base']
for v,d in D.items():
    assert all(d[j][k]==B0[j][k] for j in d for k in ('pair','t','pSide','seed','locs','fac')),v
# A–K has no Engineer cards: packR3 variants share it with the matching base.
for v,src in (('packR3','base'),('H1packR3','H1'),('k8offpackR3','k8off'),('e2R3','base'),('e2e4R3','base')):
    if v in D: D[v]={**{j:D[src][j] for j in range(2016,3024) if src in D and j in D[src]},**D[v]}
PAIRS={'eng-ast':range(0,1008),'eng-kee':range(1008,2016),'ast-kee':range(2016,3024)}
first={'eng-ast':'eng','eng-kee':'eng','ast-kee':'ast'}
pts=lambda r,f:1 if r['winner']==f else .5 if r['winner'] is None else 0
def wr(d,p,jobs=None):
    rs=[d[j] for j in (jobs or PAIRS[p]) if j in d]
    if not rs: return None
    W=sum(r['winner']==first[p] for r in rs);T=sum(r['winner'] is None for r in rs);return 100*W/(len(rs)-T)
def delta(a,b,p,B=4000):
    bl=collections.defaultdict(list)
    for j in PAIRS[p]:
        if j in D[a] and j in D[b]: bl[D[a][j]['t']].append(100*(pts(D[a][j],first[p])-pts(D[b][j],first[p])))
    if not bl: return '—'
    v=[(sum(x),len(x)) for x in bl.values()];rnd=random.Random(67);xs=[]
    for _ in range(B):
        s=rnd.choices(v,k=len(v));xs.append(sum(a for a,_ in s)/sum(n for _,n in s))
    xs.sort();return f'{sum(a for a,_ in v)/sum(n for _,n in v):+.1f} [{xs[int(B*.025)]:+.1f}; {xs[int(B*.975)]:+.1f}]'
f=lambda x:'—' if x is None else f'{x:.1f}'
print('## W/(W+L) первой фракции пары, %\n| Вариант | Инженер–Астро | Инженер–Хранитель | Астро–Хранитель |\n|---|---|---|---|')
for v in D: print(f'| {v} | '+' | '.join(f(wr(D[v],p)) for p in PAIRS)+' |')
print('\n## Δ доли очков первой фракции, п.п. [95% CI, парно по тройкам]\n| Сравнение | И–А | И–Х | А–Х |\n|---|---|---|---|')
for a,b in [('H1','base'),('H1packR3','packR3'),('H1packR3','H1'),('k8off','base'),('k8offpackR3','packR3'),('e2R3','base'),('e2R3','packR3'),('e2e4R3','packR3'),('e2e4R3','e2R3')]:
    if a in D and b in D: print(f'| {a} − {b} | '+' | '.join(delta(a,b,p) for p in PAIRS)+' |')
print('\n## С Ареной в тройке / без неё: W/(W+L), %\n| Вариант | И–А | И–Х | А–Х |\n|---|---|---|---|')
for v in D:
    print(f'| {v} | '+' | '.join(f(wr(D[v],p,[j for j in PAIRS[p] if 'arena' in B0[j]['locs']]))+' / '+f(wr(D[v],p,[j for j in PAIRS[p] if 'arena' not in B0[j]['locs']])) for p in PAIRS)+' |')
print('\n## Сама Арена (по финальному полю; правило могло быть отключено Галактикой)')
for v in ('H1','H1packR3'):
    if v not in D: continue
    rs=[r for j,r in D[v].items() if 'arena' in r['locs'] and 'lanes' in r]
    A=[(x,r) for r in rs for x in r['lanes'] if x[0]=='arena' and not x[6]]
    n=len(A);empty=sum(x[3]==0 and x[4]==0 for x,_ in A);one=sum((x[3]==0)!=(x[4]==0) for x,_ in A);tie=sum(x[5] is None for x,_ in A)
    print(f'- {v}: Арен с действующим правилом {n}; пустых с обеих сторон {100*empty/n:.1f}%, занята одной стороной {100*one/n:.1f}%, ничьих всего {100*tie/n:.1f}% (из них при картах {tie-empty}), карт на локацию {sum(x[3]+x[4] for x,_ in A)/n:.2f}')
def arena_base(d):
    A=[]
    for r in d.values():
        if 'arena' not in r['locs'] or 'final' not in r: continue
        l=r['locs'].index('arena');A.append([sum(c[1]==l for c in r['final'][s]) for s in 'pe'] if isinstance(r['final'],dict) else None)
    return A
