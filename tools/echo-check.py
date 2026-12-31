"""Triangular contact tests for the two axes and external light paths.
Run with the authoring .blend. Includes a mechanically wider test track
than any scripted camera shot. Does not change the file on disk.
"""
import os,math,json,bpy
import numpy as np
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
from pathlib import Path
from collections import Counter
s=bpy.context.scene
keys=['EchoFoundation','EchoYoke','EchoTube','EchoPupil','EchoPad','EchoRidge']
objects=[s.objects[k] for k in keys]
s.frame_set(1)
body=[]
for o in objects:
    mesh=o.data;mesh.calc_loop_triangles()
    points=np.array([tuple(v.co) for v in mesh.vertices],dtype=np.float64)
    tris=[tuple(f.vertices) for f in mesh.loop_triangles]
    body.append((points,tris,BVHTree.FromPolygons(points.tolist(),tris,all_triangles=True)))
def coords(i,m):
    r=np.asarray(m,dtype=np.float64)
    return body[i][0]@r[:3,:3].T+r[:3,3]
def emit(m):return [*m.translation,*m.to_quaternion()]
def local(i,m):return BVHTree.FromPolygons(coords(i,m).tolist(),body[i][1],all_triangles=True)
def tag(i,a):
    ob=objects[i];f=ob.data.loop_triangles[a]
    pos=sum((ob.data.vertices[x].co for x in f.vertices),V((0,0,0)))/3
    return [ob.data.materials[f.material_index].name,[round(k,4) for k in pos]]
count=Counter();hits={};trace=[];rays=0;occ={};samples=0;aperture=0
cases=[(0,1),(0,2),(1,2),(1,3),(4,2),(4,1),(5,2),(5,1),(0,3),(4,3),(5,3)]
tests=0;minY=1e9
def measure(key,mats):
    global rays,samples,tests,minY,aperture
    edges=[]
    for i,t in enumerate(mats):
        pts=coords(i,t)
        a,b=pts.min(axis=0),pts.max(axis=0)
        edges.append((a,b))
        if i==2:minY=min(minY,a[2])
    assert (mats[3].translation-mats[2].translation).length<1e-5
    assert (mats[2].translation-V((0,0,3.382))).length<1e-5
    for a,b in cases:
        tests+=1
        u,v=edges[a],edges[b]
        pair=keys[a]+'/'+keys[b]
        if np.any(u[0]>v[1]) or np.any(v[0]>u[1]):continue
        ids=body[a][2].overlap(local(b,mats[a].inverted()@mats[b]))
        count[pair]+=1
        if ids:
            if pair not in hits:
                hits[pair]={'first':key,'a':tag(a,ids[0][0]),'b':tag(b,ids[0][1]),'poses':0,'max':0}
                print('CONTACT',pair,hits[pair],flush=True)
            h=hits[pair];h['max']=max(h['max'],len(ids));h['last']=key;h['poses']+=1
    # The four narrow secondary supports intentionally intercept the pupil.
    # Stagger probes between the vanes. Test converging to a small guide cone.
    for i in [0,1,2,4,5]:
        x=mats[i].inverted()@mats[3]
        a=x.to_3x3()
        for j in range(32):
            q=.113+math.tau*(j+.5)/32
            r=.432 if j%2 else .759
            centre=V((r*math.cos(q),-2.784,r*math.sin(q)))
            direction=V((.003*math.cos(q),-1,.003*math.sin(q))).normalized()
            rays+=1
            r0=body[i][2].ray_cast(x@centre,a@direction,45)
            if r0[0] is not None:
                aperture+=1
                occ.setdefault(keys[i],[key,j,tag(i,r0[2])])
    samples+=1
stride=int(os.environ.get('UMBRA_STEP','1'))
if 'UMBRA_Q' in os.environ:
    rows=json.loads(Path(os.environ['UMBRA_Q']).read_bytes())
    for yaw,alt,t,source,locked,mode in rows[::stride]:
        az=M.Rotation(yaw,4,'Z')
        barrel=az@M.Translation((0,0,3.382))@M.Rotation(-alt,4,'X')
        measure([mode,t,source,locked],[M.Identity(4),az,barrel,barrel,M.Identity(4),M.Identity(4)])
        if samples%200==0:print('TAPE',samples,len(hits),len(occ),flush=True)
else:
    for f in range(1,961,stride):
        s.frame_set(f)
        mats=[o.matrix_world.copy() for o in objects]
        trace.append([f,*[emit(q) for q in mats]])
        measure(f,mats)
        if samples%40==0:print('POSE',f,len(hits),len(occ),flush=True)
    for f in range(0,341,max(1,stride//4)):
        # 0 to 85 degrees inclusive. Spin the cradle through four turns to
        # vary the spatial relationship to the static cabinets and rails.
        az=M.Rotation(f*math.pi/42.5,4,'Z')
        barrel=az@M.Translation((0,0,3.382))@M.Rotation(-math.radians(f/4),4,'X')
        measure('sweep_'+str(f),[M.Identity(4),az,barrel,barrel,M.Identity(4),M.Identity(4)])
data=dict(frames=len(trace),samples=samples,nodes=keys,checks=tests,bvh=sum(count.values()),bvhByGroup=count,
    contacts=hits,minimumTubeZ=minY,rays=rays,obstructions=occ,occluded=aperture)
if 'UMBRA_REPORT' in os.environ:Path(os.environ['UMBRA_REPORT']).write_text(json.dumps(data,indent=2))
if 'UMBRA_TRACE' in os.environ:Path(os.environ['UMBRA_TRACE']).write_text(json.dumps(trace,separators=(',',':')))
print('RESULT',samples,len(hits),minY,occ,flush=True)
assert not hits
assert not occ
