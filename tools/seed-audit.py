"""Compare an independently re-opened SEED animation with the exported game command sequence."""
import bpy,math,json,os
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V,Matrix as M
work=Path(os.environ['UMBRA_WORK'])
doc=json.loads((work/'seed.json').read_text('utf8'))
s=bpy.context.scene
B=M.Rotation(math.pi*.5,4,'X')
origin=s.objects['Seed · frame']
parts=list(doc['instances'].keys())
slot={n:s.objects[n] for n in parts}
images={q.name:len(q.packed_file.data) if q.packed_file else 0 for q in bpy.data.images if q.source=='FILE' and q.users}
assert all(images.values())
skip=int(os.getenv('UMBRA_SKIP','1'))
eye=axis=delta=solar=0
marker=list(s.timeline_markers)
def compare(d,A):
    return max(abs(v-A[i%4][i//4]) for i,v in enumerate(d))
inspect=bool(int(os.getenv('UMBRA_TRACE','0')))
for q in ([] if inspect else doc['plan'][::skip]):
    f=q['frame']
    s.frame_set(f)
    c=s.camera
    assert c.name.startswith('%02d '%(q['camera']+1)),(f,c.name,q['camera'])
    p=c.matrix_basis
    eye=max(eye,(p.translation-B@V(q['pos'])).length)
    aim=(B.to_3x3()@(V(q['look'])-V(q['pos']))).normalized()
    axis=max(axis,(aim-p.to_3x3()@V((0,0,-1))).length)
    mat=origin.matrix_world
    au=(s.objects['Solar image | geometric occultation'].location-mat.translation).normalized()
    solar=max(solar,(au-mat.to_3x3()@B.to_3x3()@V(q['sun'])).length)
    for name,a in (dict(q['transforms'],**doc['staticParts']) if f==1 else q['transforms']).items():
        delta=max(delta,compare(a,B.transposed()@slot[name].matrix_basis@B))
    if f%120==1:print('CHECK',f,delta,axis,flush=True)
from itertools import combinations
pts={}
shape={}
for n,o in slot.items():
    k=o.data.name
    if k in shape:continue
    v=[p.co.copy() for p in o.data.vertices]
    faces=[tuple(f.vertices) for f in o.data.polygons]
    shape[k]=(v,faces)
def labels(n):return n.split(" · ")[0][4:]
def single(f,full):
    s.frame_set(f)
    acc={}
    box={}
    def get(n):
        if n in acc:return acc[n]
        p=slot[n];v,faces=shape[p.data.name];mat=p.matrix_basis
        g=BVHTree.FromPolygons([mat@v0 for v0 in v],faces)
        acc[n]=g
        return g
    for n,ob in slot.items():
        verts=[ob.matrix_basis@V(v) for v in ob.bound_box]
        box[n]=[(min(row),max(row)) for row in zip(*verts)]
    hits={}
    for a,b in combinations(parts,2):
        x=labels(a);y=labels(b)
        if any(i[0]>j[1] or j[0]>i[1] for i,j in zip(box[a],box[b])):continue
        if not full and x not in ('Rad','Leaf','Tongue','Link','Lens','Barrel') and y not in ('Rad','Leaf','Tongue','Link','Lens','Barrel'):continue
        if {x,y}<={'Cab','Mask','Foil'}:continue
        if x==y and x not in ('Leaf','Rad','Tongue','Link','Yoke'):continue
        hits0=get(a).overlap(get(b))
        if not hits0:continue
        name=x+a[-1]+'-'+y+b[-1]
        hits[name]=len(hits0)
        if inspect and ('Rad0' in name or 'Post0' in name or 'Yoke0' in name):
            def ranges(o,j):
                obj=slot[o];d=obj.data
                # Positions of the intersecting face centres in the local
                # right hand frame of the rotating radiator yoke.
                yoke=slot['SeedYoke · 0']
                m=B.transposed()@yoke.matrix_basis.inverted()@obj.matrix_basis
                xx=list(zip(*(m@d.polygons[k[j]].center for k in hits0)))
                return tuple((round(min(r),4),round(max(r),4)) for r in xx)
            print('PAIR',f,name,ranges(a,0),ranges(b,1),flush=True)
    return hits
marks=[1,28,37,48,57,64,72,80,86,92,101,109,115,125,133,139,147,151,158,166,179,
        195,211,227,239,252,268,281,291,298,316,349,362,367,376,389,401,423,438,588,621,654,676,702,720]
if skip>1:marks=marks[::min(skip,4)]+[720]
if inspect:marks=[1,143,588]
poses={}
for i,f in enumerate(marks):
    raw=single(f,(i%3==0))
    poses[f]=raw
    if i%7==0:print('POSE',f,list(raw.keys())[:16],flush=True)
out={'instances':len(parts),'cuts':len(marker),'frames':len(doc['plan']),'stride':skip,'images':images,
    'linkedObjects':[o.name for o in s.objects if o.library],'maxTransform':delta,
    'maxEye':eye,'maxAim':axis,'maxSun':solar,'contacts':poses}
if not inspect:(work/'seed-audit.json').write_text(json.dumps(out,indent=2),'utf8')
print('MAX ERRORS',eye,axis,delta,solar,'IMAGES',len(images),'LINKS',out['linkedObjects'],flush=True)
