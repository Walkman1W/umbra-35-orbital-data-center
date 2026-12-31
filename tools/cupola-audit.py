"""Open the saved Blender take and reconstruct poses in metres. Also
sample the moving parts against the unsimplified body meshes."""
from pathlib import Path
import json,os,bpy,math
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
work=Path(os.environ['UMBRA_WORK'])
d=json.loads((work/'seat.json').read_text('utf8'))
s=bpy.context.scene
basis=s.objects['Cupola · orbit datum']
body=s.objects['Skiff · pressure port']
B=M.Rotation(math.pi*.5,3,'X')
images={o.name:len(o.packed_file.data) if o.packed_file else 0 for o in bpy.data.images if o.source=='FILE' and o.users}
def tree(o,trim=None):
    m=o.matrix_basis
    v=[m@p.co for p in o.data.vertices]
    f=[tuple(k.vertices) for k in o.data.polygons if trim is None or trim(k.center)]
    return BVHTree.FromPolygons(v,f),v,f
def overlap(a,b):
    pairs=a[0].overlap(b[0])
    if not pairs:return 0
    return len(pairs)
hood=tree(s.objects['CupolaHood'])
wall=tree(s.objects['CupolaBody'])
deck=tree(s.objects['CupolaConsole'])
beam=s.objects['CupolaBeam'];roller=s.objects['CupolaRoller']
# Sliding ends under the side covers and concentric shafts within
# the bearings are designed contacts. Measure the functional spans.
sample=[]
out={'images':images,'poses':0,'maxPosition':0,'maxAim':0,'maxFilter':0,
     'maxSunError':0,'maxRig':0,'maxTurn':0,'maxFov':0,'dials':0}
for p in d['plan']:
    f=p['frame'];s.frame_set(f);out['poses']+=1
    c=s.camera
    assert c.name.endswith(p['title']),(f,c.name,p['title'])
    def check(k,x):out[k]=max(out[k],x)
    check('maxPosition',(c.location-B@V(p['pos'])).length)
    check('maxAim',(c.rotation_quaternion@V((0,0,-1))-B@(V(p['look'])-V(p['pos'])).normalized()).length)
    check('maxFov',abs(math.degrees(2*math.atan(10.125/c.data.lens))-p['fov']))
    check('maxFilter',abs(beam.location.z-d['seat']['centres']['CupolaBeam'][1]+p['filter']*d['seat']['travel']))
    check('maxTurn',abs(roller.rotation_euler.x-p['filter']*d['seat']['travel']/.029))
    l=p['body']
    check('maxRig',(body.location-B@V(l[12:15])).length)
    sun=(s.objects['Solar image | geometric occultation'].location-basis.location).normalized()
    check('maxSunError',(basis.rotation_quaternion@(B@V(p['sun']))-sun).length)
    for i,k in enumerate(['CupolaGain','CupolaGain_R','CupolaTrim','CupolaTrim_R']):
        a=2.15-4.3*p['knobs'][i]
        want=B@M.Rotation(d['seat']['pitch'],3,'X')@M.Rotation(a,3,'Z')
        check('dials',(s.objects[k].rotation_quaternion@V((1,0,0))-want@V((1,0,0))).length)
    if f<112 and f%5==1 or f in [161,222,328,417,521,604,719]:
        bar,drum=tree(beam),tree(roller,lambda c:abs(c.x)<.268)
        knobs=[tree(s.objects['Cupola'+k+side],lambda c:math.hypot(c.x,c.y)>(.0165 if k=='Gain' else .010))
               for k in ['Gain','Trim'] for side in ['','_R']]
        sample.append({'frame':f,'seal':overlap(bar,wall),'roller':overlap(drum,hood),
                       'knobs':[overlap(k,deck) for k in knobs]})
out['checks']=sample
out['external']=[lib.name for lib in bpy.data.libraries if lib.users]
out['linked']=[k.name for k in list(bpy.data.objects)+list(bpy.data.images)+list(bpy.data.materials) if k.library]
assert not out['linked']
(work/'cupola-audit.json').write_text(json.dumps(out,indent=2))
print('AUDIT',{k:v for k,v in out.items() if k not in ['checks','images']},flush=True)
print('INTERSECTION',[(a['frame'],a['seal'],a['roller'],sum(a['knobs'])) for a in sample],flush=True)
assert len(images)>=3 and all(images.values())
assert out['maxPosition']<.0001 and out['maxRig']<.0001 and out['maxAim']<.00001
assert out['maxFilter']<.000001 and out['maxTurn']<.00001 and out['dials']<.000001
