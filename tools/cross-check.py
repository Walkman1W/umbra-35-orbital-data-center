"""Check the A/B upper stage against the actual deck, and each other,
in the Blender geometry. All tests use triangles, including bolt heads.
Tests exploit azimuth symmetry for elevation-only bearing interference.
"""
import bpy,numpy as np,math,os,json
from mathutils import Matrix as M,Vector as V
from mathutils.bvhtree import BVHTree
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[1]
s=bpy.context.scene
objects=s.objects
if 'Aft' not in objects:
    with bpy.data.libraries.load(str(root/'outputs'/'Studio'/'UMBRA-35-FirstLight.blend'),link=False) as (lib,take):
        take.objects=['Aft']
    s.collection.objects.link(take.objects[0])
bpy.context.view_layer.update()
parts=['TangentFoot','TangentFork','TangentScope','TangentGlass']
def cache(key):
    o=objects[key]
    m=o.data;m.calc_loop_triangles()
    v=np.array([tuple(p.co) for p in m.vertices],dtype=np.float64)
    triangles=[tuple(p.vertices) for p in m.loop_triangles]
    return v,triangles,BVHTree.FromPolygons(v.tolist(),triangles,all_triangles=True)
vol={k:cache(k) for k in [*parts,*[p+'Low' for p in parts[:3]],'Aft']}
def transformed(k,mat):
    r=np.array(mat,dtype=np.float64)
    v,t,tree=vol[k]
    return v@r[:3,:3].T+r[:3,3]
def bounding(v):return v.min(axis=0),v.max(axis=0)
def build(k,v):return BVHTree.FromPolygons(v.tolist(),vol[k][1],all_triangles=True)
def report(k,ids):
    m=objects[k].data
    return [[m.materials[m.loop_triangles[j].material_index].name,np.round(vol[k][0][list(vol[k][1][j])].mean(axis=0),6).tolist()] for j in sorted(ids)[:3]]
clashes={};tested=Counter();details=Counter();blocked={};rays=0;poses=0
def test(k,other,tx,when):
    key=k+' / '+other;tested[key]+=1
    left=bounding(vol[k][0])
    v=transformed(other,tx)
    right=bounding(v)
    if np.any(left[1]<right[0]) or np.any(right[1]<left[0]):return
    details[key]+=1
    hit=vol[k][2].overlap(build(other,v))
    if not hit:return
    if key not in clashes:
        examples=[report(k,set(i for i,_ in hit)),report(other,set(i for _,i in hit))]
        print('CONTACT',key,when,len(hit),examples,flush=True)
        clashes[key]={'first':when,'samples':examples,'count':0,'maxPairs':0}
    row=clashes[key];row['count']+=1;row['last']=when
    row['maxPairs']=max(row['maxPairs'],len(hit))
# Entire vertical sweeps on each axis in the hardware frame. Short-range
# hull tests include the Aft harness and the original two mounting feet.
m=M.Identity(4)
decks=[objects['Aft'].matrix_world.inverted()@M.Translation((4.41*x,60.54,.437))@M.Rotation(math.pi,4,'Z') for x in (-1,1)]
t=vol['Aft'][2]
print('DECK',len(vol['Aft'][1]),flush=True)
scant=os.getenv('UMBRA_FAST')
pitchAngles=[-10,0,10] if scant else [j*.25 for j in range(-40,41)]
yaws=[-38,-14,0,18,37,50] if scant else list(range(-38,51,2))
# Vary pitch inside the range independently of yaw. Low-detail hardware
# is also tested. Coarse/fine never coexist at the same position.
for lod in [False,True]:
    foot,fork,scope,glass=[k+('Low' if lod and k!=parts[-1] else '') for k in parts]
    for j,deck in enumerate(decks):test('Aft',foot,deck,[j])
    for pitch in pitchAngles:
        q=M.Rotation(math.radians(pitch),4,'X')
        test(fork,scope,q,pitch)
        test(fork,glass,q,pitch)
        for phi in [0,1]:
            r=M.Rotation(phi*math.pi/6,4,'Z')@q
            test(foot,scope,r,[pitch,phi])
            test(foot,glass,r,[pitch,phi])
        for i in range(24):
            a=i*math.pi/12
            ray=V((.607*math.cos(a),-1.053,.607*math.sin(a)))
            for key,rot in [(scope,m),(fork,q)]:
                rays+=1
                if vol[key][2].ray_cast(rot@ray,rot.to_3x3()@V((0,-1,0)),7.)[0] is not None:
                    blocked.setdefault(key,[pitch,i])
    for u,yaw in enumerate(yaws):
        r=M.Rotation(math.radians(yaw),4,'Z')
        test(fork,foot,r.inverted(),yaw)
        for j,deck in enumerate(decks):
            test('Aft',fork,deck@r,[j,yaw])
            for pitch in (pitchAngles if scant else range(-10,11,2)):
                poses+=1;when=[j,yaw,pitch]
                p=deck@r@M.Rotation(math.radians(pitch),4,'X')
                for k in [scope,glass]:test('Aft',k,p,when)
                n=p.to_3x3()@V((0,-1,0))
                for i in range(12):
                    a=i*math.pi/6
                    ray=p@V((.61*math.cos(a),-1.108,.61*math.sin(a)))
                    rays+=1
                    if t.ray_cast(ray,n,8.)[0] is not None:blocked.setdefault('aft',[j,yaw,pitch,i])
        if u%9==0:print('CHECK',lod,yaw,poses,dict(blocked),flush=True)
results=dict(poses=poses,tests=sum(tested.values()),detailed=sum(details.values()),pupilRays=rays,
             clashes=clashes,blocked=blocked,counts=tested,bvh=details)
print('RESULT',poses,sum(tested.values()),sum(details.values()),rays,len(clashes),blocked,flush=True)
if 'UMBRA_REPORT' in os.environ:Path(os.environ['UMBRA_REPORT']).write_text(json.dumps(results,indent=2))
assert not blocked
assert not clashes
