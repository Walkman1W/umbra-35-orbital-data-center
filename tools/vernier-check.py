"""Independent verification on true triangles. Load a vernier geometry file
or the production take in a clean background Blender. Uses cylindrical slabs
as a conservative test against arbitrary spin, then tests those pairs which
share an axial band on a rotating subset of the model.
"""
import bpy,math,json,os,numpy as np
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[1]
objects=bpy.data.objects
s=bpy.context.scene
T=M.Translation;Y=lambda a:M.Rotation(-a,4,'Y')
angle=math.radians(49);tau=2*math.pi
frame=T((0,56.01,0))
names=['Aft','Masts','Cassette07','Array13','Array14','Drum13','Drum14']
with bpy.data.libraries.load(str(root/'outputs/Studio/UMBRA-35-FirstLight.blend'),link=False) as (src,dst):
    dst.objects=names[:]
ship=dict(zip(names,dst.objects))
parts=['Fixed','Rotor','Reader','Shroud','Wrap','Roller','Cage']
lib={**{k:objects['Vernier'+k] for k in parts},**ship}
V0={};F={};faces={};materials={}
for k,o in lib.items():
    m=o.data;m.calc_loop_triangles()
    verts=np.array([tuple(v.co) for v in m.vertices])
    V0[k]=np.c_[verts,np.ones(len(verts))]
    F[k]=[tuple(b.vertices) for b in m.loop_triangles]
    faces[k]=np.array(F[k])
    materials[k]=[m.materials[m.polygons[b.polygon_index].material_index].name.split('.')[0] for b in m.loop_triangles]
def pose(k,a=0,i=0):
    p=V0[k]
    if k in ship:
        z=ship[k].location.copy();z.y-=56.01
        xf=Y(a)@T(z)
        if k.endswith('14'):xf=xf@M.Rotation(math.pi,4,'Z')
    elif k=='Roller':
        theta=angle+i*tau/192+a*(3.156/6.4)
        xf=Y(theta)@T((3.2,.0695,0))@Y(-a*(3.156/6.4)*(3.2/.044+1))
    else:xf=Y(a)
    return (p@np.array(xf).T)[:,:3]
def bounds(v):
    return v.min(axis=0),v.max(axis=0)
def make(x,y):
    return BVHTree.FromPolygons(x.tolist(),F[y],all_triangles=True)
def slabs(k):
    # Radial spans from vertex extrema for outer radius and convex
    # support planes for inner. A 0.25 mm outward pad covers float error.
    v=pose(k)
    q=v[faces[k]]
    r=q[:,:,[0,2]]
    centre=r.mean(axis=1)
    d=np.hypot(centre[:,0],centre[:,1])
    vec=centre/np.maximum(d,1e-14)[:,None]
    lo=(r*vec[:,None,:]).sum(axis=2).min(axis=1)
    hi=np.hypot(r[:,:,0],r[:,:,1]).max(axis=1)
    band=.0005
    j0=np.maximum(-801,np.floor((q[:,:,1].min(axis=1)-.00025)/band).astype(int))
    j1=np.minimum(802,np.ceil((q[:,:,1].max(axis=1)+.00025)/band).astype(int))
    a=np.full(1604,1000.);b=np.full(1604,-1000.)
    for L,U,l,h in zip(j0,j1,lo,hi):
        if L>U:continue
        a[L+801:U+802]=np.minimum(a[L+801:U+802],l)
        b[L+801:U+802]=np.maximum(b[L+801:U+802],h)
    return a,b
sets={k:slabs(k) for k in lib}
stats={};clash=Counter();examples={};checks=0;narrow=0
spun='Rotor Wrap Cage Roller Masts Cassette07 Array13 Array14 Drum13 Drum14'.split()
pinned='Aft Fixed Shroud Reader'.split()
trials=[(a,b) for a in spun for b in pinned]
trials+=[(k,m) for k in ['Cage','Roller'] for m in ['Rotor','Wrap']]+[('Roller','Cage')]
trials+=[('Masts','Rotor'),('Masts','Wrap'),('Cassette07','Rotor'),('Cassette07','Wrap'),('Shroud','Aft'),('Reader','Aft')]
revolutions=int(os.getenv('UMBRA_N','24'))
for x,y in trials:
    aa,ab=sets[x];ba,bb=sets[y]
    gap=np.maximum(aa-bb,ba-ab)
    gap=np.min(gap)
    name=x+' · '+y
    stats[name]=dict(minimumBound=None if gap>10 else round(float(gap),7),broad=bool(gap>.00001))
    if gap>.00001:
        checks+=1
        continue
    steps=1 if x in ('Reader','Shroud') or y=='Rotor' and x in ('Cassette07','Masts') else revolutions
    ref=pose(y)
    tree=make(ref,y)
    for i in range(steps):
        checks+=1
        a=tau*i/steps
        if x=='Roller':
            a=a*2.04/192
            test=pose(x,a,-2)
            if y=='Cage':tree=make(pose(y,a*3.156/6.4),y)
        else:test=pose(x,a)
        narrow+=1
        hits=make(test,x).overlap(tree)
        if hits:
            clash[name]+=1
            if name not in examples:
                examples[name]=[len(hits),Counter((materials[x][j],materials[y][k]) for j,k in hits).most_common(4)]
                print('HIT',name,examples[name],flush=True)
    print('SCAN',name,'bound',float(gap),'poses',steps,flush=True)
unexpected=list(clash)
dump=dict(checks=checks,narrow=narrow,trials=stats,hits=dict(clash),examples=examples,unexpected=unexpected)
target=root/'work/experiments'/os.getenv('UMBRA_AUDIT','vernierAudit.json')
target.write_text(json.dumps(dump,indent=2),'utf8')
print('CHECKS',checks,narrow,'incidental',unexpected,flush=True)
assert not unexpected
