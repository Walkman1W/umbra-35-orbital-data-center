"""Blender exact-triangle audit on the shipping GLBs.
Read exported accessors rather than the modelling code. Build transformed
triangle trees, including separate seals, pistons and latch hooks. Contact
only permitted at identified joints, two seal planes and the two pawl seats.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_audit import *
tilted=os.getenv('UMBRA_TRIM','0')=='1'
P=json.loads((path/('trimTake.json' if tilted else 'limenTake.json')).read_text())
load('limen')
useTern=tilted or os.getenv('UMBRA_TERN','')=='1'
if useTern:
    deck=json.loads((path/'ternTake.json').read_text())
    load('tern')
else:load('aurora',['Cargo'])
load('sunrise',['Port','Crown01','Armor01','Airlock','Lamp01'])
count=Counter();exception=Counter();fail=Counter();samples={}
def pair(A,B,key,seat):
    count['pairs']+=1
    if np.any(A.lo>B.hi+.0001) or np.any(B.lo>A.hi+.0001):return
    count['narrow']+=1
    hits=A.get().overlap(B.get())
    if not hits:return
    count['crossingPairs']+=1
    f,g=zip(*hits)
    site=A.k+' / '+B.k
    pa=A.xyz[A.f[list(f)]].mean(axis=1)
    pb=B.xyz[B.f[list(g)]].mean(axis=1)
    ok=np.zeros(len(f),bool)
    if site=='Base / Head' and seat:ok|=(np.min(B.xyz[B.f[list(g)],2],axis=1)>.8779)
    if site=='Head / Saddle':
        # Test contact against the actual local planes including pitch and yaw.
        at=B.m[:3,3];axis=B.m[:3,2]
        sb=(B.xyz[B.f[list(g)]]-at)@axis
        sa=(A.xyz[A.f[list(f)]]-at)@axis
        ok|=(np.min(sb,axis=1)<.0002)&(np.max(sa,axis=1)>-.0002)
    if site=='Hook / Blade':
        # Inner and outer edges of the trunnion bearing.
        ok|=(dist(pa,A.m[:3,3])<.214)
    if site=='Bore / Blade':ok|=dist(pa,A.m[:3,3])<.197
    if site=='Ram / Base':ok|=dist(pa,A.m[:3,3])<.203
    if ok.any():exception[site]+=int(ok.sum())
    if ok.all():return
    fail[site]+=1
    bad=np.flatnonzero(~ok)
    if site not in samples or len(bad)>samples[site]['faces']:
        j=bad[len(bad)//2]
        samples[site]={'at':key,'instances':[A.i,B.i],'faces':len(bad),
            'materials':[A.mat[f[j]],B.mat[g[j]]],'centre':pa[j].round(4).tolist(),
            'aLocal':(np.linalg.inv(A.m)@np.r_[pa[j],1])[:3].round(4).tolist(),
            'bLocal':(np.linalg.inv(B.m)@np.r_[pb[j],1])[:3].round(4).tolist()}
        print('HIT',site,samples[site],flush=True)
def petals(n):return [R(i*math.tau/n) for i in range(n)]
base=[Tree('Base')]+[Tree('Spoke',r,i) for i,r in enumerate(petals(6))]
cover=[Tree('Port'),Tree('Airlock')]
for k,n,offset in [('Crown01',16,0),('Armor01',16,0),('Lamp01',8,math.pi/8)]:
    cover.extend(Tree(k,R(offset)@r,i) for i,r in enumerate(petals(n)))
fold=[*base,*cover]
def examine(p,key):
    count['poses']+=1
    h=tf(p['head'])
    cargo=T(*p['cargo'])
    u=p['command'];contact=abs(u['z']-1.585)<1e-6
    fore=[]
    if p['frame']==0 or p['frame']>=340:
        seal=tf(p['seal']) if tilted else cargo@T(0,0,-.635)
        fore=[Tree('Saddle',seal)]
        if not useTern:fore.append(Tree('Cargo',cargo@ship))
        else:
            for part,poses in deck['places'].items():
                for j,w in enumerate(poses):
                    m=seal@tf(w)
                    if part=='Glass':m=m@T(0,0,.043)
                    fore.append(Tree('Tern'+part,m,j))
    head=[Tree('Head',h)]+[Tree('Blade',h@r,i) for i,r in enumerate(petals(3))]
    hooks=[Tree('Hook',h@tf(m),i) for i,m in enumerate(p['paws'])]
    legs=[Tree(k,tf(m),i) for k,a in [('Bore','bores'),('Ram','rams')] for i,m in enumerate(p[a])]
    for a,b in combinations(legs,2):pair(a,b,key,contact)
    for a in legs:
        for b in [*fold,*head,*hooks,*fore]:pair(a,b,key,contact)
    for a in hooks:
        for b in [*head,*fore]:pair(a,b,key,contact)
    for a in head:
        for b in fore:pair(a,b,key,contact)
        for b in fold:pair(b,a,key,contact)
    for a in fore:
        for b in fold:pair(b,a,key,contact)
    if count['poses']%10==0:print('POSES',count,flush=True)
quick=os.getenv('UMBRA_DETAIL','0')=='0'
frames=[72,143,314,535,594,636,655,711]
if not quick:
    frames=sorted(set(frames+list(range(1,334,31))+list(range(438,721,7))+list(range(596,670,3))))
for f in ([] if tilted else frames):examine(P['plan'][f-1],str(f))
for i,p in enumerate(P['extras']):
    if not quick or i in ([0,8,18,27,35,44,55,60,69,92,107,119] if tilted else [0,6,11,27,39]):examine(p,'limit-'+str(i))
result=dict(count=count,exception=exception,failure=fail,examples=samples)
print('OVERLAP',count,exception,fail,flush=True)
(path/'experiments'/os.getenv('UMBRA_AUDIT','limen-clear.json')).write_text(json.dumps(result,indent=2)+'\n')

if os.getenv('UMBRA_STRICT')=='1':assert not fail and count['poses']
