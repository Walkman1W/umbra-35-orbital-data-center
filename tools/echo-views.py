"""Camera clearance and central ray tests against authored triangle BVHs."""
import os,math,json,bpy
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
from pathlib import Path
from collections import Counter
s=bpy.context.scene
keys=['EchoFoundation','EchoYoke','EchoTube','EchoPupil','EchoPad','EchoRidge']
s.frame_set(1)
body=[]
for k in keys:
    mesh=s.objects[k].data;mesh.calc_loop_triangles()
    body.append(BVHTree.FromPolygons([v.co for v in mesh.vertices],
        [f.vertices[:] for f in mesh.loop_triangles],all_triangles=True))
counts=Counter();film=Counter();misses={};clash={};minimum=1e9;minZ=1e9;queries=0
rows=json.loads(Path(os.environ['UMBRA_CAMERAS']).read_bytes())
for w,f,cam,track,az,alt,pos,look in rows:
    pos=V(pos);ray=(V(look)-pos).normalized()
    inv=M.Rotation(-az,4,'Z')
    tube=M.Rotation(alt,4,'X')@M.Translation((0,0,-3.382))@inv
    I=M.Identity(4)
    first=1e9;hit=-1
    minZ=min(minZ,pos.z)
    for i,t in enumerate([I,inv,tube,tube,I,I]):
        p=t@pos
        m=body[i].find_nearest(p,max(minimum,.048))[3];queries+=1
        if m is not None:
            if m<minimum:minimum=m;worst=[w,f,cam,track,keys[i]]
            if m<.048:
                badge=str(cam)+'/'+keys[i]
                clash.setdefault(badge,[f,0]);clash[badge][1]+=1
        d=body[i].ray_cast(p,t.to_3x3()@ray,first)[3]
        if d!=None and d<first:first=d;hit=i
    if hit<0 or hit>3:
        counts[cam]+=1
        if track>=10:
            film[cam]+=1
            misses.setdefault(cam,[w,f,track,hit])
result=dict(cameras=len(rows),queries=queries,minimum=minimum,minimumHeight=minZ,worst=worst,collisions=clash,
            offStation=dict(counts),filmMiss=dict(film),firstMiss=misses)
print('CHECK',result)
Path(os.environ['UMBRA_REPORT']).write_text(json.dumps(result,indent=2))
assert minimum>=.048 and minZ>.19 and not film and not clash
