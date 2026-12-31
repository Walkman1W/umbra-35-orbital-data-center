"""Independent triangle clearance of the articulated KITE mesh.
Run against a saved 720-frame production Blender scene. Set UMBRA_STEP for
a coarse diagnostic before the complete whole- and half-frame passes.
"""
import os,json,math,bpy
from mathutils import Vector as V, Quaternion, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path
from itertools import combinations
from collections import Counter
import numpy as np
s=bpy.context.scene
cam=s.objects
s.frame_set(1)
nodes=['KiteCore']
for k in 'PS':
    nodes.extend(k+v for v in ['Fork','Scope','Glass','Drive','0','1','2','Hinge0','Blade0','Hinge1','Blade1'])
assert all(k in cam for k in nodes)
obj={}
for name in nodes:
    o=cam[name]
    key=o.data.name
    if key not in obj:
        m=o.data;m.calc_loop_triangles()
        v=np.array([tuple(p.co) for p in m.vertices],dtype=np.float64)
        idx=[tuple(p.vertices) for p in m.loop_triangles]
        obj[key]=(v,idx,BVHTree.FromPolygons(v.tolist(),idx,all_triangles=True))
    obj[name]=obj[key]
eye=V((0,0,0))
normal=V((0,-1,0))
def world(m,v):
    r=np.asarray(m,dtype=np.float64)
    return v@r[:3,:3].T+r[:3,3]
def bounds(v):return v.min(axis=0),v.max(axis=0)
def leaf(k,m):
    v,idx,_=obj[k]
    pts=world(m,v)
    return BVHTree.FromPolygons(pts.tolist(),idx,all_triangles=True)
def report(k,ids):
    v,idx,_=obj[k];m=cam[k].data
    return [[m.materials[m.loop_triangles[i].material_index].name,
             np.round(v[list(idx[i])].mean(axis=0),5).tolist()] for i in sorted(ids)[:3]]
def emit(k,m):return [round(x,9) for x in (*m[k].translation,*m[k].to_quaternion())]
excluded={tuple([side+'Scope',side+'Glass']) for side in 'PS'}
pairs=[(a,b) for a,b in combinations(nodes,2) if (a,b) not in excluded]
# Use the more complex static hierarchy as local coordinates. This skips
# rebuilding the large 3D tree without skipping layers in its collision test.
pairs=[(a,b) if len(obj[a][1])>len(obj[b][1]) else (b,a) for a,b in pairs]
def name(a,b):return a+' / '+b
attempts=Counter();detail=Counter()
clashes={};trace=[];faults={};worst={}
def measure(k,t):
    worst[k]=max(worst.get(k,0),abs(t))
rayCount=0
pupil=[V((.158*math.cos(k*math.pi/8),-.512,.158*math.sin(k*math.pi/8))) for k in range(16)]
def check(f,m=None):
    global rayCount
    if m is None:
        s.frame_set(int(f),subframe=f-int(f))
        toBody=cam['Kite reference plane'].matrix_world.inverted()
        m={k:toBody@cam[k].matrix_world for k in nodes}
    boxes={k:bounds(world(m[k],obj[k][0])) for k in nodes}
    if 'UMBRA_TRACE' in os.environ and f==int(f):trace.append([f,*[emit(k,m) for k in nodes]])
    for side in 'PS':
        measure('focal plate',(m[side+'Glass'].translation-m[side+'Scope'].translation).length)
        measure('shaft',(m[side+'Drive'].translation-m[side+'0'].translation).length)
        for i in [0,1]:
            gap=-.0595 if i==0 else .0595
            for z in (-.875,.875):
                t=m[side+str(i)]@V((2.136,z,gap))
                x=m[side+str(i+1)]@V((0,z,gap))
                measure('hinge',(t-x).length)
        for k in nodes:
            if k[1:] in ['Scope','Glass'] and k[0]==side:continue
            mat=m[k].inverted()@m[side+'Scope']
            direction=mat.to_3x3()@normal
            for j,v in enumerate(pupil):
                rayCount+=1
                if obj[k][2].ray_cast(mat@v,direction,24)[0] is not None:
                    faults.setdefault(side+' / '+k,[f,j])
    for a,b in pairs:
        left,right=boxes[a],boxes[b]
        key=name(a,b);attempts[key]+=1
        if np.any(left[1]<right[0]) or np.any(right[1]<left[0]):continue
        detail[key]+=1
        ids=obj[a][2].overlap(leaf(b,m[a].inverted()@m[b]))
        if ids:
            if key not in clashes:
                l=report(a,set(x for x,_ in ids));r=report(b,set(y for _,y in ids))
                clashes[key]={'first':f,'examples':[l,r],'maxTriangles':0,'frames':0}
                print('CONTACT',key,f,len(ids),l,r,flush=True)
            row=clashes[key]
            row['maxTriangles']=max(row['maxTriangles'],len(ids))
            row['frames']+=1;row['last']=f
stride=int(os.environ.get('UMBRA_STEP','1'))
paths=os.environ.get('UMBRA_Q')
if paths:
    samples=json.loads(Path(paths).read_bytes())
    frames=list(range(0,len(samples),stride))
else:
    frames=[*range(1,721,stride)]
    if stride==1:frames+=[f+.5 for f in range(39,287)]
for i,f in enumerate(frames):
    m=None
    if paths:
        data=samples[f]
        assert len(data)==len(nodes)
        m={name:Matrix.Translation(V(row[:3]))@Quaternion(row[3:]).to_matrix().to_4x4() for name,row in zip(nodes,data)}
    check(f,m)
    if i%24==0:print('POSE',i,f,'overlap',len(clashes),'rays',len(faults),flush=True)
reportData=dict(samples=len(frames),nodes=nodes,pairs=len(pairs),attempts=sum(attempts.values()),bvh=sum(detail.values()),apertureRays=rayCount,occluded=faults,
                errors=worst,contacts=clashes,testCount=attempts,intersectCount=detail)
print('RESULT',len(frames),len(clashes),worst,faults,flush=True)
if 'UMBRA_REPORT' in os.environ:Path(os.environ['UMBRA_REPORT']).write_text(json.dumps(reportData,indent=2))
if 'UMBRA_TRACE' in os.environ:Path(os.environ['UMBRA_TRACE']).write_text(json.dumps(trace,separators=(',',':')))
assert not clashes
assert not faults
assert max(worst.values())<.0001
