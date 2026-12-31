"""Compare an independently re-opened EVA master with the exported game command sequence."""
import bpy,math,json,os
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V,Matrix as M
work=Path(os.environ['UMBRA_WORK'])
doc=json.loads((work/'eva.json').read_text('utf8'))
s=bpy.context.scene
B=M.Rotation(math.pi*.5,4,'X')
origin=s.objects['EVA · bay 03']
parts=list(doc['instances'].keys())
slot={n:s.objects[n] for n in parts}
images={q.name:len(q.packed_file.data) if q.packed_file else 0 for q in bpy.data.images if q.source=='FILE' and q.users}
assert all(images.values())
skip=int(os.getenv('UMBRA_SKIP','1'))
points=s.objects['Lifeline'].data.splines[0].points
eye=axis=delta=solar=fov=cord=0
marker=list(s.timeline_markers)
def compare(d,A):
    return max(abs(v-A[i%4][i//4]) for i,v in enumerate(d))
for q in doc['plan'][::skip]:
    f=q['frame']
    s.frame_set(f)
    c=s.camera
    assert c.name.startswith('%02d '%(q['camera']+1)),(f,c.name,q['camera'])
    p=c.matrix_basis
    eye=max(eye,(p.translation-B@V(q['pos'])).length)
    aim=(B.to_3x3()@(V(q['look'])-V(q['pos']))).normalized()
    axis=max(axis,(aim-p.to_3x3()@V((0,0,-1))).length)
    fov=max(fov,abs(2*math.degrees(math.atan(10.125/c.data.lens))-q['fov']))
    cord=max(cord,max((V(pt.co[:3])-B.to_3x3()@V(x)).length for pt,x in zip(points,q['line'])))
    mat=origin.matrix_world
    au=(s.objects['Solar image | geometric occultation'].location-mat.translation).normalized()
    solar=max(solar,(au-mat.to_3x3()@B.to_3x3()@V(q['sun'])).length)
    for name,a in (dict(q['transforms'],**doc['staticParts']) if f==1 else q['transforms']).items():
        delta=max(delta,compare(a,B.transposed()@slot[name].matrix_basis@B))
    if f%120==1:print('CHECK',f,delta,axis,flush=True)
out={'instances':len(parts),'cuts':len(marker),'frames':len(doc['plan']),'stride':skip,'images':images,
    'linkedObjects':[o.name for o in s.objects if o.library],'maxTransform':delta,
    'maxEye':eye,'maxCable':cord,'maxLens':fov,'maxAim':axis,'maxSun':solar}
(work/'eva-audit.json').write_text(json.dumps(out,indent=2),'utf8')
print('MASTER',out,flush=True)
assert len(parts)==52 and len(marker)==10 and len(doc['plan'])==720
assert not out['linkedObjects']
assert cord<.00001 and fov<.0001
assert delta<3.e-5 and eye<.0001 and axis<.0001 and solar<.00038
