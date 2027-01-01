# Engineer card records (#67). Reads games.ndjson.gz next to this file and checks it against #113 stage A.
import gzip,json,os,re
H=os.path.dirname(os.path.abspath(__file__))
load=lambda p:[json.loads(l) for l in gzip.open(p,'rt').read().splitlines()[2:]]
rows=load(H+'/games.ndjson.gz');base={r['job']:r for r in load(H+'/../113/games.ndjson.gz')}
assert sorted(r['job'] for r in rows)==list(range(2016))
same=lambda r:all(r[k]==base[r['job']][k] for k in ('pair','t','pSide','seed','locs','fac','winner','seat','score','power','tiebreak'))
assert all(same(r) for r in rows),'differs from #113'
print('2016 games, results identical to #113 stage A')
names=dict(re.findall(r"\{id:'(e\d+)',f:'eng',name:'([^']*)'",open(H+'/../../game.js').read()))
pts=lambda r:1 if r['winner']=='eng' else .5 if r['winner'] is None else 0
def stat(rs,k):
    held=pg=ug=0;pw=uw=0;turns=[];powers=[]
    for r in rs:
        T=[t for t in r['eng'] if t]
        h=any(k in t['hand'] for t in T);pl=[t['t'] for t in T for x in t['played'] if x[0]==k]
        held+=h;turns+=pl
        if pl: pg+=1;pw+=pts(r)
        elif h: ug+=1;uw+=pts(r)
        powers+=[p for c,l,p in r['final'] if c==k]
    return held,pg,ug,100*pg/held,sum(turns)/max(len(turns),1),100*pw/max(pg,1),100*uw/max(ug,1),sum(powers)/max(len(powers),1)
n=lambda x:f'{x:.1f}'.replace('.',',')
print('\n| Карта | В руке | Сыграна | Средний ход | Δ очков всего | Астро: выбор / Δ | Хранитель: выбор / Δ | Сила в конце |\n|---|---|---|---|---|---|---|---|')
for i in range(1,13):
    k=f'e{i}';a=stat(rows,k);x=stat([r for r in rows if r['pair']=='eng-ast'],k);y=stat([r for r in rows if r['pair']=='eng-kee'],k)
    d=lambda s:f'{s[5]-s[6]:+.1f}'.replace('.',',')
    print(f'| {k} {names[k]} | {a[0]} | {n(a[3])}% | {a[4]:.2f} | {d(a)} | {n(x[3])}% / {d(x)} | {n(y[3])}% / {d(y)} | {n(a[7])} |'.replace(f'{a[4]:.2f}',f'{a[4]:.2f}'.replace('.',',')))
c={}
for r in rows:
    t6=[t for t in r['eng'] if t and t['t']==6]
    pl=t6[0]['played'] if t6 else []
    cat='2+ карты' if len(pl)>1 else 'пропуск' if not pl else 'одна шестёрка (e11/e12)' if pl[0][0] in ('e11','e12') else 'одна другая карта'
    c.setdefault(r['pair'],{}).setdefault(cat,0);c[r['pair']][cat]+=1
print('\nХод 6 (по 1008 партий на пару):',json.dumps(c,ensure_ascii=False))
