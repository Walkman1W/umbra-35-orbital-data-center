"""As-built service deck. Compare loaded GLB triangles against the actual
arrival-end meshes. Motion comes from the control rig, never the drawing.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_audit import *
P=json.loads((path/'palisadeTake.json').read_text())
load('palisade')
load('sunrise',['Port','Crown01','Lamp01','Armor01','Airlock'])
counts=Counter()
fail=Counter();example={};contact=Counter()
nose=T(0,0,31.26)
module=tf(P['mount'])
host=[Tree(k,nose) for k in ('Port','Airlock')]
for k,num,a in [('Crown01',16,0),('Lamp01',8,math.pi/8),('Armor01',16,0)]:
    for j in range(num):host.append(Tree(k,nose@R(a+2*math.pi*j/num),j))
def mesh(k,p=I,i=0):return Tree('Palisade'+k,module@p,i)
shoes=mesh('Feet');tray=mesh('Case');lines=mesh('Jacket')
bases=[mesh('Core',tf(p['core']),i) for i,p in enumerate(P['plan'][0]['parts'])]
ind=[mesh('Signal',tf(p),i) for i,p in enumerate(P['indicators'])]
fixed=[shoes,tray,lines,*bases,*ind]
def check(x,y,at=0,allowed=False):
    counts['pairs']+=1
    if np.any(x.lo>y.hi+.00001) or np.any(y.lo>x.hi+.00001):return
    counts['tested']+=1
    hits=x.get().overlap(y.get())
    if not hits:return
    key=(x.k+str(x.i)+' / '+y.k+str(y.i)).replace('Palisade','')
    if allowed:
        contact[key]+=1
    else:
        fail[key]+=1
        if key not in example:
            a,b=hits[0]
            example[key]={'at':at,'materials':[x.mat[a],y.mat[b]],
                          'points':[cloud([x.f[a]],x.xyz),cloud([y.f[b]],y.xyz)]}
for x in fixed:
    for h in host:
        check(x,h,allowed=x is shoes and h.k=='Armor01' and h.i==1)
for i,a in enumerate(bases):
    check(a,bases[1-i])
    for g in ind:check(a,g)
    check(a,shoes)
    check(a,tray,allowed=True)
    check(a,lines,allowed=True)
check(tray,shoes,allowed=True)
check(lines,shoes)
check(lines,tray,allowed=True)
legs=module.copy()
sockets=[]
for x,y in P['seats']:
    v=y/5.86
    n=module[:3,:3]@np.array([0,math.sin(v),math.cos(v)])
    pt=module[:3,3]-5.86*module[:3,2]+x*module[:3,0]+6.161*n
    points=[]
    for ob in [shoes,*[h for h in host if h.k=='Armor01' and h.i==1]]:
        b,normal,idx,dis=ob.get().ray_cast(pt,-n)
        assert b,(x,y,ob.k)
        points.append(float(dis))
    sockets.append(points)
for j,p in enumerate(P['travel']):
    counts['poses']+=1
    arms=[]
    for i,item in enumerate(p['parts']):
        lock=mesh('Lock',tf(item['collar']),i)
        tab=mesh('Hot' if not i else 'Cold',tf(item['button']),i)
        arms.extend([lock,tab])
    for x in arms:
        for y in [*fixed,*host]:check(x,y,j)
    for x,y in combinations(arms,2):check(x,y,j,x.i==y.i)
    if j%25==0:print(j,dict(counts),dict(fail),flush=True)
def distance(t,p):
    if np.any(p<t.lo-1) or np.any(p>t.hi+1):return 1.
    return t.get().find_nearest(p)[3]
nearest,minframe=1,None
for p in P['plan']:
    xyz=np.array(p['pos'])
    arms=[t for i,item in enumerate(p['parts']) for t in [mesh('Lock',tf(item['collar']),i),mesh('Cold' if i else 'Hot',tf(item['button']),i)]] if p['camera'] in (2,3,4,5,6) else []
    d=min(distance(x,xyz) for x in fixed+host+arms)
    if d<nearest:nearest=d;minframe=p['frame']
report={'count':dict(counts),'feet':sockets,'contact':dict(contact),'failure':dict(fail),'example':example,'lowerClip':nearest,'frame':minframe}
(path/'experiments'/'palisade-check.json').write_text(json.dumps(report,indent=2))
print('REPORT',report,flush=True)
if os.getenv('UMBRA_STRICT')=='1':
    assert not fail and nearest>.08 and len(contact)>0
