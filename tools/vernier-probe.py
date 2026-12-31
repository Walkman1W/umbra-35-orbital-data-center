"""Probe optical centres for obstacles, independent of WebGL face culling."""
import bpy,json,math,os
from pathlib import Path
from mathutils import Vector as V
s=bpy.context.scene
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'work'/'vernierTake.json').read_text('utf8'))
n=int(os.environ.get('UMBRA_PROBE','0'))
samples=[int(f) for f in os.environ.get('UMBRA_FRAMES','488 440 522 588 47 309').split()]
indices=list(range(1,721,max(n,1))) if n else samples
for o in list(s.objects):
    if o.hide_render:o.hide_viewport=True
targets={}
for i in indices:
    row=plan[i-1]
    s.frame_set(i)
    dg=bpy.context.evaluated_depsgraph_get()
    m=s.camera.matrix_world
    eye=m.translation
    centre=s.objects['V · Deck frame'].matrix_world.inverted()@eye
    ray=m.to_3x3()@V((0,0,-1))
    ok,point,normal,face,ob,_=s.ray_cast(dg,eye,ray,distance=80)
    hit=ob.name if ok else 'MISS'
    targets.setdefault(row['camera'],{}).setdefault(hit,[]).append(i)
    if n==0:
        print(i,s.camera.name,tuple(round(q,4) for q in centre),hit,round((point-eye).length,5),round(ray.dot(normal),6),flush=True)
print({k:{a:[min(b),max(b),len(b)] for a,b in v.items()} for k,v in targets.items()},flush=True)
