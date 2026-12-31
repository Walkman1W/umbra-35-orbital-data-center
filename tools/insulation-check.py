"""Study contact between the MLI blanket, compression studs and service cables.
Reads outputs/Studio/UMBRA-35-FirstLight.blend only. Mesh-space units in m.
"""
from pathlib import Path
import bpy,sys,json
from collections import Counter,defaultdict
from mathutils import Vector
from mathutils.bvhtree import BVHTree
path=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(path/'tools'))
from insulation import point,PINS,V,U
cas=bpy.data.objects['Cassette01']
mesh=cas.data
members=[o for o in bpy.context.scene.objects if o.data==mesh]
assert len(members)==7
parts=defaultdict(list)
for face in mesh.polygons:parts[mesh.materials[face.material_index].name].append(face)
xyz=[v.co.copy() for v in mesh.vertices]
def tree(faces):return BVHTree.FromPolygons(xyz,[f.vertices[:] for f in faces])
film=parts['MLI | aluminised polyimide']
wire=parts['Sleeved electrical harness']
surface=tree(film)
sleeve=tree(wire)
wide=parts['MLI | seam tape']
titanium=parts['Metal line | spun titanium']
body=parts['Carbon composite']
coupling=parts['Carbon | inset']
assert len(film)==4*U*V
def edges(faces):
    return Counter(e for f in faces for e in f.edge_keys)
def rings(faces):
    boundary=[e for e,n in edges(faces).items() if n==1]
    adjacency=defaultdict(set)
    for a,b in boundary:
        adjacency[a].add(b);adjacency[b].add(a)
    assert all(len(v)==2 for v in adjacency.values())
    groups=[]
    while adjacency:
        p=next(iter(adjacency))
        q=[p];vs=set()
        while q:
            a=q.pop()
            if a in vs:continue
            vs.add(a)
            q.extend(adjacency.pop(a))
        groups.append(vs)
    return groups
shells=rings(film)
harness=rings(wire)
assert sorted(map(len,shells))==[4*V]*2
assert max(edges(film).values())==2
assert len(harness)==24 and all(len(g)==8 for g in harness)
outward=min(f.normal.dot(Vector((f.center.x,0,f.center.z)).normalized()) for f in film)
report=dict(count=len(members),sheetFaces=len(film),sheetMinRadialCos=outward,edgeLoops=len(shells))
assert outward>.18
before=[]
for i in range(U+1):
    for k in range(4):
        for j in range(V):
            q=Vector(point(i,k,j))
            before.append(surface.find_nearest(q)[3])
report.update(vertexChecks=len(before),maxError=max(before))
# Verify each end is enclosed by a mating body. Components are independent
# solids. Parity is counted per component so overlapping parts never cancel.
def boxes(faces):
    groups={}
    vertices={}
    for f in faces:
        found={vertices[i] for i in f.vertices if i in vertices}
        if not found:
            tag=f.index
            groups[tag]=[]
        else:
            tag=min(found)
            for k in found-{tag}:
                for g in groups.pop(k):
                    groups[tag].append(g)
                    for i in g.vertices:vertices[i]=tag
        groups[tag].append(f)
        for i in f.vertices:vertices[i]=tag
    for fs in groups.values():
        pts=[xyz[i] for f in fs for i in f.vertices]
        yield [min(v[k] for v in pts) for k in range(3)],[max(v[k] for v in pts) for k in range(3)],tree(fs)
sockets=list(boxes(coupling+titanium))
def encloses(solid,p):
    a,b,block=solid
    if any(p[j]<a[j] or p[j]>b[j] for j in range(3)):return False
    d=Vector((.891,.418,.229)).normalized()
    origin=p.copy()
    hits=0
    for _ in range(8):
        v,_,_,_=block.ray_cast(origin,d,1.5)
        if v is None:break
        hits+=1;origin=v+d*.000001
    return hits%2==1
openEnds=[]
for ring in harness:
    p=sum((xyz[i] for i in ring),Vector())/len(ring)
    if not any(encloses(o,p) for o in sockets):
        openEnds.append([round(f,7) for f in p])
report.update(endpoints=len(harness),uncapped=openEnds)
# Metal fastener stems pass into the rigid deck. Cross-check the exact
# marker, the outward normal and the circumferential seam.
fasteners=list(boxes(coupling))
missing=[]
for k in range(4):
    for i,j in PINS:
        p=Vector(point(i,k,j))
        if not any(encloses(o,p) for o in fasteners):missing.append([k,i,j])
report.update(studs=len(PINS)*4,missingStud=missing)
for label,ob in [('wires',wire),('guide',parts['Metal line | Inconel']),('pressure',body)]:
    report[label+'Overlap']=len(surface.overlap(tree(ob)))
report.update(localTests=len(before)+len(harness)+4*len(PINS),hinges=len([o for o in bpy.data.objects if o.name.startswith(('Drum','Radiator','Array','FinTip'))]))
print('JACKET',json.dumps(report),flush=True)
(path/'work'/'experiments'/'foilAssembly.json').write_text(json.dumps(report,indent=2))
assert not openEnds and not missing and max(before)<1e-5
assert report['wiresOverlap']==report['guideOverlap']==report['pressureOverlap']==0
