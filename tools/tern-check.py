"""Check the real GLBs, including the opening halves, acoustic liner,
eight contact pads, all pressure sections, Tern cameras and Limen saddle.
Supports a preview run with UMBRA_AUDIT set to a different filename.
"""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_audit import *
load('tern')
load('limen',['Saddle'])
load('aurora',['ShroudL','ShroudR','Upper'])
deck=json.loads((path/'ternTake.json').read_text())
jets=deck['jets']
print('Prototypes',list(data),flush=True)
zero=deck['shroudZero']
clamped=T(0,zero,0)@np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0],[0,0,0,1]])
parts=[Tree('Saddle',clamped)]
for name,loc in deck['places'].items():
    for j,v in enumerate(loc):
        m=tf(v)
        if name=='Glass':m[2,3]+=.123
        parts.append(Tree('Tern'+name,clamped@m,j))
def merge(name,stock):
    points=[];faces=[];base=0
    for a in stock:
        points.append(a.xyz);faces.append(base+a.f)
        base+=len(a.xyz)
    xyz=np.concatenate(points)
    data[name]=(np.c_[xyz,np.ones(len(xyz))],np.concatenate(faces),[])
    return Tree(name)
t=merge('Sled',parts)
s=Tree('Upper')
coat=Tree('TernStern',clamped)
floor=float(s.hi[1])
landed=float(coat.lo[1])
pads=coat.xyz[coat.xyz[:,1]<=floor+.0005]
padcentres=[]
for i in range(8):
    a=i*math.pi*.25
    if len(pads):
        near=pads[((pads[:,0]-1.922*math.cos(a))**2+(pads[:,2]-1.922*math.sin(a))**2)<.21**2]
        if len(near):padcentres.append(np.round(near.mean(axis=0),5).tolist())
other=min(float(q.lo[1]-floor) for q in parts if q.k!='TernStern')
print('Uplock',floor,landed,other,'pads',len(padcentres),flush=True)
# Distance to the nearest actual facet rather than a cylinder. The opening
# sweep below also checks edge crossings between triangles in both meshes.
seated=[Tree('Shroud'+n,T(0,46.1,0)) for n in 'LR']
shell=merge('Shell',seated)
ss=shell.get()
pts=np.unique(t.xyz.round(7),axis=0)
minimum=99.
where=None
for p in pts[np.hypot(pts[:,0],pts[:,2])>3.7]:
    _,_,_,distance=ss.find_nearest(p)
    if distance<minimum:
        minimum=distance
        where=p.tolist()
print('Outer frame shell distance',minimum,where,flush=True)
# Also bound the rest of the visitor near the taper, including the cameras.
for p in pts[(np.hypot(pts[:,0],pts[:,2])<=3.7)&(pts[:,1]>=56)]:
    _,_,_,distance=ss.find_nearest(p)
    if distance<minimum:
        minimum=distance;where=p.tolist()
fail=[];stages=0;tests=0
def check(part,other,label):
    global tests
    tests+=1
    if np.any(part.lo>other.hi) or np.any(other.lo>part.hi):return
    n=len(part.get().overlap(other.get()))
    if n:fail.append([label,n])
for f in np.unique(np.r_[np.linspace(0,.64,49),np.linspace(.65,1.6,21),np.linspace(1.64,5.33,20)]):
    stages+=1
    for j,sign in enumerate([-1,1]):
        m=T(sign*f*5.82,46.1-f*f*2.27,0)@R(-sign*f*.307)
        check(t,Tree('Shroud'+'LR'[j],m),'shell %.5f %d'%(f,sign))
# A pure translation takes every point away from the final stage after the
# halves have cleared. Check the first positive distance explicitly.
check(t,Tree('Upper',T(0,-.003,0)),'adapter 3mm')
clear=0;remotes=0;jetFail=[]
for i,j in enumerate(jets):
    at=apply(np.array([[*j['at'],1]]),clamped)[0]
    axis=clamped[:3,:3]@np.array(j['axis'])
    basis=np.eye(3)[np.argmin(np.abs(axis))]
    side=np.cross(axis,basis)
    up=np.cross(axis,side)
    for k in range(9):
        off=0 if k==0 else .109
        a=k*math.pi/4
        o=at+off*(math.cos(a)*side+math.sin(a)*up)
        # A closed bore or misaligned normal would either obstruct the
        # outward ray or fail to meet the rear of its own chamber.
        fore=t.get().ray_cast(o+axis*.001,axis,5.)
        back=t.get().ray_cast(o+axis*.002,-axis,1.)
        if fore[0] is not None or back[0] is None:
            jetFail.append([i,k,fore[3],back[3]])
        else:clear+=1
r=dict(parts=len(parts),triangles=len(t.f),vertices=len(pts),minShellVertex=minimum,closest=where,
    adapter=floor,seatError=landed-floor,otherClearance=other,pads=padcentres,poses=stages,
    meshTests=tests,overlaps=fail,jetRays=clear,blocked=jetFail)
print('AUDIT',str(r)[:1375],flush=True)
(path/'experiments'/os.getenv('UMBRA_AUDIT','tern-clear.json')).write_text(json.dumps(r,indent=2)+'\n')
if os.getenv('UMBRA_STRICT','0')=='1':
    assert not fail and not jetFail
    assert abs(landed-floor)<.00001 and len(padcentres)==8 and other>.01
    assert minimum>.01
