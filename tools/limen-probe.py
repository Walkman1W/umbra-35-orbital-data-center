"""Read-only cross-check on the saved, self-contained scene.
Transform the central ray into the space of each near mesh. Exclude the
Earth, the solar billboard and off-stage prototype masters from ray tests.
"""
from pathlib import Path
import bpy,json,math
from mathutils import Matrix as M,Vector as V
from mathutils.bvhtree import BVHTree
from collections import Counter
root=Path(__file__).resolve().parents[1]
s=bpy.context.scene;O=s.objects
tern=s.name=='UMBRA 35  /  Tern'
name='tern' if tern else 'limen'
data=json.loads((root/('work/'+name+'Take.json')).read_text('utf8'))
plan=data['plan']
B=M.Rotation(math.pi/2,4,'X')
BT=B.transposed()
def xf(raw):return B@M([raw[j:j+4] for j in range(0,16,4)]).transposed()@BT
def cv(v):return V((v[0],-v[2],v[1]))
basis=O['Tern · optical axis' if tern else 'Limen · nose datum']
s.frame_set(564 if tern else 314)
origin=basis.matrix_world.inverted()
if tern:
    vessel=O['Freighter · forward seal']
    signals=sorted([o for o in s.objects if o.name.startswith('Pulse ')],key=lambda o:o.name)
    assert len(signals)==24
    for j,o in zip(data['jets'],signals):assert o.name.endswith(j['name'])
else:
    head=O['Floating head · seal plane']
    vessel=O['Visiting ship · cargo datum']
    bore=[O['Cylinder %d'%i] for i in range(1,7)]
    rams=[O['Sliding rod %d'%i] for i in range(1,7)]
    paws=[O['Pawl %d'%i] for i in range(1,4)]
ship=tern or 'TERN · forward seal' in O
if ship:
    visit=json.loads((root/'work/ternTake.json').read_text('utf8'))
    fixtures=[(O['Tern · %s %02d'%(key,j+1)],xf(v),key) for key,poses in visit['places'].items() for j,v in enumerate(poses)]
    assert len(fixtures)==42
out={}
def metric(key,val):
    out[key]=max(out.get(key,0),val)
def verify(name,a,b):
    metric(name+'Translation',(a.translation-b.translation).length)
    metric(name+'Rotation',max((a.col[j]-b.col[j]).length for j in range(3)))
    metric(name+'Rigidity',abs(a.to_3x3().determinant()-1))
def family(o):
    while o.parent:
        if o.parent==basis:return True
        o=o.parent
    return False
trees={};scene=[]
for o in s.objects:
    if not(o.type=='MESH' and family(o)) or o.hide_render:continue
    k=o.data.name
    if k not in trees:
        x=o.data;x.calc_loop_triangles()
        trees[k]=BVHTree.FromPolygons([tuple(v.co) for v in x.vertices],[tuple(p.vertices) for p in x.loop_triangles],all_triangles=True)
    scene.append((o,trees[k]))
print('MESH',len(trees),len(scene),flush=True)
counts=Counter();clear=100000.;miss=[];cuts=Counter();cams=Counter()
for p in plan:
    f=p['frame']
    s.frame_set(f)
    cam=s.camera
    cams[cam.name]+=1
    assert int(cam.name[:2])==p['camera']+1,(cam.name,f)
    if tern:
        pose=xf(data['hull'])
        verify('hull',origin@vessel.matrix_world,pose)
        burns=dict(p['burns'])
        for i,(j,lamp) in enumerate(zip(data['jets'],signals)):
            metric('burn',abs(lamp.data.energy/6.45-burns.get(i,0)))
            at=V(j['at'])+V(j['axis'])*.069
            metric('jets',((origin@lamp.matrix_world).translation-(pose@cv(at))).length)
    else:
        h=xf(p['head'])
        verify('head',origin@head.matrix_world,h)
        parent=M.Translation(cv(p['cargo']))
        verify('visitor',origin@vessel.matrix_world,parent)
        pose=parent@M.Translation(cv((0,0,-.635)))
        for tag,nodes,key in [('bore',bore,'bores'),('ram',rams,'rams'),('pawl',paws,'paws')]:
            for o,r in zip(nodes,p[key]):
                expected=xf(r)
                if tag=='pawl':expected=h@expected
                verify(tag,origin@o.matrix_world,expected)
    if ship:
        verify('saddle',origin@O['Three keepers'].matrix_world,pose)
        for o,place,kind in fixtures:
            m=place.copy()
            if kind=='Glass':m.translation.y-=p.get('focus',.043)
            verify(kind,origin@o.matrix_world,pose@m)
    solar=origin@O['Solar image | geometric occultation'].matrix_world
    metric('sunError',(solar.translation.normalized()-cv(p['sun'])).length)
    camera=origin@cam.matrix_world
    metric('eyeError',(camera.translation-cv(p['pos'])).length)
    gaze=(cv(p['look'])-cv(p['pos'])).normalized()
    metric('direction',(-camera.col[2].to_3d()-gaze).length)
    metric('fov',abs(2*math.degrees(math.atan(10.125/cam.data.lens))-p['fov']))
    eye=cam.matrix_world.translation;d=-cam.matrix_world.col[2].to_3d()
    nearest=1000.;which='sky'
    for o,b in scene:
        v=o.matrix_world.inverted()
        hit,_,_,r=b.ray_cast(v@eye,v.to_3x3()@d,nearest)
        if hit is not None and r<nearest:which=o.name;nearest=r
    if which=='sky':miss.append(f)
    counts[which]+=1
    cuts[(p['camera'],which)]+=1
    clear=min(clear,nearest)
print('ERRORS',out,flush=True)
print('CUTS',cuts,flush=True)
report={'frames':len(plan),'maxima':out,'hits':dict(counts),'minHit':clear,
        'sky':miss,'cameras':dict(cams),'cutHits':{str(k):v for k,v in cuts.items()}}
(root/('work/experiments/'+name+'-saved.json')).write_text(json.dumps(report,indent=2)+'\n','utf8')
assert max(out.values())<.00017,out
assert clear>.061
print('VERIFIED',clear,'sky',len(miss),len(cams),'cameras')
