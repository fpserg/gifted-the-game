# Screening analysis: paired comparison with #113 stage A. Reads <variant>.ndjson.gz next to this file.
import gzip,json,os,random,collections
H=os.path.dirname(os.path.abspath(__file__))
def load(p): return [json.loads(l) for l in gzip.open(p,'rt').read().splitlines()[2:]]
base={r['job']:r for r in load(H+'/../67/games.ndjson.gz')}
V=[v for v in ['e2','e4','e6','e2e6','pack','packR3','packR23'] if os.path.exists(f'{H}/{v}.ndjson.gz')]
data={v:{r['job']:r for r in load(f'{H}/{v}.ndjson.gz')} for v in V}
data['base']=base
for v in V:
    assert sorted(data[v])==list(range(2016)),v
    assert all(data[v][j][k]==base[j][k] for j in range(2016) for k in ('pair','t','pSide','seed','locs','fac')),v
pts=lambda r:1 if r['winner']=='eng' else .5 if r['winner'] is None else 0
def wr(rs):
    W=sum(r['winner']=='eng' for r in rs);D=sum(r['winner'] is None for r in rs);return 100*W/(len(rs)-D),W,len(rs)-W-D,D
def ci(a,b,jobs,B=4000):
    bl=collections.defaultdict(list)
    for j in jobs: bl[(data[a][j]['pair'],data[a][j]['t'])].append(100*(pts(data[a][j])-pts(data[b][j])))
    v=[(sum(x),len(x)) for x in bl.values()];rnd=random.Random(67);xs=[]
    for _ in range(B):
        s=rnd.choices(v,k=len(v));xs.append(sum(p for p,_ in s)/sum(n for _,n in s))
    xs.sort();return sum(p for p,_ in v)/sum(n for _,n in v),xs[int(B*.025)],xs[int(B*.975)]
J={p:[j for j in range(2016) if base[j]['pair']==p] for p in ('eng-ast','eng-kee')}
def delta(a,b,p):
    m,l,h=ci(a,b,J[p]);return f'{m:+.1f} [{l:+.1f}; {h:+.1f}]'
print('## Результат Инженера: W/(W+L), %  ·  Δ доли очков к базе, п.п. [95% CI, парно]')
print('| Вариант | vs Астро | Δ | vs Хранитель | Δ | Астро: W-L-D | Хранитель: W-L-D |\n|---|---|---|---|---|---|---|')
for v in ['base']+V:
    a=wr([data[v][j] for j in J['eng-ast']]);k=wr([data[v][j] for j in J['eng-kee']])
    print(f"| {v} | {a[0]:.1f} | {'—' if v=='base' else delta(v,'base','eng-ast')} | {k[0]:.1f} | {'—' if v=='base' else delta(v,'base','eng-kee')} | {a[1]}-{a[2]}-{a[3]} | {k[1]}-{k[2]}-{k[3]} |")
print('\n## Машина: к пакету (pack)')
for v in [v for v in ('packR3','packR23') if v in V]:
    for p in J: print(f'- {v} {p}: {delta(v,"pack",p)}')
print('\n## Сыграна / была в руке, % (обе пары)')
cards=['e1','e2','e3','e4','e6','e12','e11','e5','e10']
print('| Вариант | '+' | '.join(cards)+' |\n|'+'---|'*(len(cards)+1))
T=lambda r:[t for t in r['eng'] if t]
for v in ['base']+V:
    row=[]
    for k in cards:
        held=[r for r in data[v].values() if any(k in t['hand'] for t in T(r))]
        row.append(f"{100*sum(any(x[0]==k for t in T(r) for x in t['played']) for r in held)/len(held):.1f}")
    print(f'| {v} | '+' | '.join(row)+' |')
print('\n## Ход 1, когда по энергии доступны e1 и e2: что выбрано')
for v in ['base']+V:
    c=collections.Counter()
    for r in data[v].values():
        t=next((t for t in T(r) if t['t']==1),None)
        if t and 'e1' in t['afford'] and 'e2' in t['afford']: c[t['played'][0][0] if t['played'] else 'пропуск']+=1
    print(f'- {v}: N={sum(c.values())} {dict(c)}')
print('\n## Великая машина при раскрытии (реальные партии)')
for v in [v for v in ('packR3','packR23') if v in V]:
    for p in J:
        m=[x for j in J[p] for x in data[v][j]['m12']];n=len(m)
        print(f"- {v} {p}: раскрытий {n}, средняя прибавка {sum(x[2] for x in m)/max(n,1):.2f}, с уничтоженными здесь {sum(x[1]>0 for x in m)}, упёрлись в +9: {sum(x[2]==9 for x in m)}")
print('\n## С активной картой Арены в тройке / без неё: W/(W+L), %')
for v in ['base']+[v for v in V if v.startswith('pack')]:
    for p in J:
        a=wr([data[v][j] for j in J[p] if 'arena' in base[j]['locs']])[0];b=wr([data[v][j] for j in J[p] if 'arena' not in base[j]['locs']])[0]
        print(f'- {v} {p}: {a:.1f} / {b:.1f}')
