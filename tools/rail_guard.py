"""Independent Blender mesh checks. Rigid hard points and visible optics.
Exclude mating surfaces from interference counts. Validate rolling faces
and boresight separately. Raw local coordinates are Blender Z-up.
"""
import os,json,math,bpy
from pathlib import Path
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
from collections import Counter

def inspect(root,parts):
    wd=Path(os.environ['UMBRA_WORK'])
    data=json.loads((wd/'clearance.json').read_text('utf8'))
    meshes={o.name:o.data for o in parts}
    B=M.Rotation(math.pi/2,4,'X')
    def move(a):
        return B@M([a[i:i+4] for i in range(0,16,4)]).transposed()@B.transposed()
    with bpy.data.libraries.load(str(root/'outputs/Studio/UMBRA-35-FirstLight.blend')) as (a,b):
        b.objects=[k for k in a.objects if k in ('Port','Airlock','Masts','Cassette01','Aft')]
    for ob in b.objects:meshes[ob.name]=ob.data
    atlas={}
    for key,m in meshes.items():
        vertices=[v.co.copy() for v in m.vertices]
        m.calc_loop_triangles()
        faces=[tuple(f.vertices) for f in m.loop_triangles]
        limits=[(min(q[i] for q in vertices),max(q[i] for q in vertices)) for i in range(3)]
        corners=[V((x,y,z)) for x in limits[0] for y in limits[1] for z in limits[2]]
        atlas[key]=(vertices,faces,corners)
    class Part:
        def __init__(self,name,a,which=0):
            self.key=name;self.n=which;self.m=a
            self.v,self.faces,box=atlas[name]
            self.bound=[a@c for c in box]
            self.lo=[min(p[k] for p in self.bound) for k in range(3)]
            self.hi=[max(p[k] for p in self.bound) for k in range(3)]
            self.tree=None
        def surface(self):
            if self.tree is None:self.tree=BVHTree.FromPolygons([self.m@v for v in self.v],self.faces,all_triangles=True)
            return self.tree
        def count(self,o):
            if any(self.lo[i]>o.hi[i] or o.lo[i]>self.hi[i] for i in range(3)):return 0
            return len(self.surface().overlap(o.surface()))
    fixed=[Part(k,move(v),i) for k,ms in data['fixtures'].items() for i,v in enumerate(ms)]
    for o in b.objects:
        if o.name=='Cassette01':
            for i in range(7):fixed.append(Part(o.name,M.Translation(V((0,7.04+7.48*i-31.26,0))),i))
        else:fixed.append(Part(o.name,M.Translation(V((0,-31.26,0)))))
    assert {'Masts','Port','Airlock','Cassette01','Aft'}<=set(atlas),list(atlas)
    print('HULL',list(atlas),flush=True)
    exc={frozenset(a.split()) for a in (
      'RailClaw RailBody','RailClaw RailTread','RailClaw RailFollower',
      'RailTurret RailBody','RailTurret RailBoom','RailFore RailBoom','RailWrist RailFore',
      'RailWrist RailHead','RailGlass RailHead','RailTread RailSection','RailFollower RailSection')}
    violations=Counter();first={};tests=0
    ray_errors=[];optical=[]
    margin={'low':10,'high':10,'antenna':10,'cradle':10}
    radii={}
    for part,expected in [('RailFollower',.041),('RailTread',.117)]:
        v=atlas[part][0]
        radii[part]=max(math.hypot(p.y,p.z) for p in v)
        # Sub-millimetre paint and relief details are below the tread.
        assert abs(radii[part]-expected)<1e-5,(part,radii[part])
    def compare(p,A,C):
        nonlocal tests
        pair=frozenset((A.key,C.key))
        if pair in exc:return
        tests+=1
        count=A.count(C)
        if count:
            key=' + '.join(sorted(pair))
            if key not in first:
                first[key]=[p['s'],p['i'],p['x'],p['daz'],p['del'],count,A.n,C.n]
                print('CONTACT',key,first[key],flush=True)
            violations[key]+=1
    for row,p in enumerate(data['plan']):
        moving=[Part(k,move(v),j) for k,ms in p['tx'].items() for j,v in enumerate(ms)]
        for i,A in enumerate(moving):
            for C in fixed:compare(p,A,C)
            for C in moving[:i]:compare(p,A,C)
            margin['low']=min(margin['low'],A.lo[1]+31.26-6.87-.184)
            margin['high']=min(margin['high'],55.49-31.26-A.hi[1]-.184)
            margin['antenna']=min(margin['antenna'],A.lo[0]-.866)
            if A.key in ['RailBody','RailClaw']:margin['cradle']=min(margin['cradle'],A.lo[2]-3.92+.152)
        if p['x']==1 and p['daz']==0 and p['del']==0:
            eye=next(a for a in moving if a.key=='RailGlass')
            origin=eye.m@V((0,-.0124,0));ray=eye.m.to_3x3()@V((0,-1,0))
            target=B@V(p['target'])
            ray_errors.append(((target-origin).cross(ray)).length)
            hit=[]
            for A in fixed+moving:
                if A.key=='RailGlass':continue
                v,N,j,d=A.surface().ray_cast(origin+ray*.001,ray)
                if v is not None:hit.append((d,A.key,A.n,(target-v).length))
            lead=min(hit)
            optical.append([p['i'],p['s'],list(lead)])
            if lead[1]!='RailReader' or lead[2]!=p['i'] or lead[3]>.002:
                print('OCCLUDED',optical[-1],flush=True)
        if row%32==0:print('SAMPLE',row,tests,flush=True)
    report={'tests':tests,'poses':len(data['plan']),'contacts':dict(violations),'first':first,'boundingMarginM':margin,'radiiM':radii,'rays':optical,'maxAimErrorM':max(ray_errors)}
    (wd/('guard-'+os.getenv('UMBRA_TRIAL','0')+'.json')).write_text(json.dumps(report,indent=2),'utf8')
    print('RESULT',tests,dict(violations),margin,len(optical),max(ray_errors),flush=True)
    assert not violations and min(margin.values())>0
    assert all(lead[1]=='RailReader' and lead[2]==i and lead[3]<.002 for i,s,lead in optical)
