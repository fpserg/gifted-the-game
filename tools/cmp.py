import json,sys
from PIL import Image,ImageChops
P=json.load(open('run3pr/results.json'));M=json.load(open('run3main/results.json'))
out={}
for vp in ['390x844','360x740']:
    pr=[w for w in P['walks'] if w['vp']==vp and w['lang']=='ru'][0]; en=[w for w in P['walks'] if w['vp']==vp and w['lang']=='en'][0]; mn=[w for w in M['walks'] if w['vp']==vp][0]
    print('==',vp,'pr-ru',len(pr['screens']),'en',len(en['screens']),'main',len(mn['screens']),'fatal',pr.get('fatal'),en.get('fatal'),mn.get('fatal'))
    prs=[s for s in pr['screens'] if s['name']!='settings']; ens=[s for s in en['screens'] if s['name']!='settings']
    print('  sequence ru==main',[s['name'] for s in prs]==[s['name'] for s in mn['screens']],' ru==en',[s['name'] for s in prs]==[s['name'] for s in ens])
    print('  results ru/en/main',[s.get('result') for s in prs if s['name']=='result'],[s.get('result') for s in ens if s['name']=='result'],[s.get('result') for s in mn['screens'] if s['name']=='result'])
    # pixel diff RU PR vs RU main
    same=0;diff=[]
    for a,b in zip(prs,mn['screens']):
        A=Image.open('run3pr/shots/'+a['file']).convert('RGB');B=Image.open('run3main/shots/'+b['file']).convert('RGB')
        bb=ImageChops.difference(A,B).getbbox()
        if bb is None: same+=1
        else: diff.append((a['name'],bb))
    print('  RU PR vs main identical screenshots',same,'/',len(prs));[print('   differs',d) for d in diff]
    # layout EN vs RU
    for a,b in zip(prs,ens):
        la,lb=a['layout'],b['layout']
        def off(l,k): r=l.get(k); return None if r is None else r[1]>l['H']+1
        flags=[]
        for k in ['bottom','hand','info','coach','ovbox']:
            if (la.get(k) is None)!=(lb.get(k) is None): continue
            if la.get(k) and off(lb,k) and not off(la,k): flags.append(f'{k} off-screen only in EN (ru bottom {la[k][1]}, en {lb[k][1]}, H {lb["H"]})')
        if lb['scrollH']>la['scrollH']+1: flags.append(f'page taller in EN {la["scrollH"]}->{lb["scrollH"]}')
        if la.get('info') and lb.get('info') and lb['info'][2]-la['info'][2]>20: flags.append(f'info +{lb["info"][2]-la["info"][2]}px')
        if la.get('coach') and lb.get('coach') and lb['coach'][2]-la['coach'][2]>20: flags.append(f'coach +{lb["coach"][2]-la["coach"][2]}px')
        if flags: print('   EN vs RU',a['name'],'|','; '.join(flags))
