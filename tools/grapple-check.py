"""Compare the moving surfaces of the original translated fingers and the new
pivoted hook system using full Blender triangles. Model origin = payload base.
Positive-pitch bearing and all hard stops are in metres.
"""
from pathlib import Path
import bpy,math,os,json
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
s=bpy.context.scene
s.frame_set(1)
def mesh(k):return bpy.data.meshes[k+' | geometry']
T=M.Translation
Y=lambda x:M.Rotation(x,4,'Y')
Z=lambda x:M.Rotation(x,4,'Z')
center=T((0,0,2.8))
cam=s.objects
cache={}
def tree(k,m=None):
    if k not in cache:
        d=mesh(k);d.calc_loop_triangles()
        cache[k]=([v.co.copy() for v in d.vertices],[tuple(t.vertices) for t in d.loop_triangles])
    p,f=cache[k]
    if m is not None:p=[m@q for q in p]
    return BVHTree.FromPolygons(p,f,all_triangles=True)
tests={};legacy={};unwanted={};seams={};samples=0
def check(a,b,name,k,kind='new',allow=False):
    group=legacy if kind=='old' else seams if allow else unwanted
    tests[kind]=tests.get(kind,0)+1
    pairs=a.overlap(b)
    if pairs:
        if name not in group:
            print('FIRST',kind,name,k,len(pairs),pairs[0],flush=True)
            group[name]=[k,k,0]
        group[name][1]=k;group[name][2]+=1
    return len(pairs)
old=tree('Crate')
items={k:tree(k) for k in ['Payload','Anvil','CellKit','PumpKit','LinkKit']}
# Items are held stationary in the load frame while the fingers open.
# Repeat the motion with an independent grid of interleaving angles.
def run(i):
    segment=i/120
    frac=min(1,segment)
    lift=max(0,segment-1)*1.75
    h=T((0,0,2.8+lift))
    for sign,letter in [(-1,'L'),(1,'R')]:
        then=tree('Jaw'+letter,h@T((sign*.244*frac,0,0)))
        check(then,old,'original carrier '+letter,i,'old')
        now=tree('Hook'+letter,h@T((sign*.644,0,-.66))@Y(-sign*.371*frac))
        for k,item in items.items():
            check(now,item,'hook '+letter+' / '+k,i)
            if k.endswith('Kit'):
                check(then,item,'original '+letter+' / '+k,i,'old')
    for k in ['Index','Drive']:
        block=tree(k,h)
        for n,item in items.items():check(block,item,k+' / '+n,i)
for i in range(0,241,2):run(i)
base={key:val[:] for key,val in unwanted.items()}
for i in range(1,240,2):run(i)
# Closing pins should run between their own guide sides without snagging
# a cooling fitting or one of the tall side options.
seat=T((0,0,-.165))
mount=tree('Socket',seat)
rails=tree('Track',seat)
for i in range(121):
    amount=i/120
    for side in (-1,1):
        for j in (-1,1):
            x=side*(2.216+.12*(1-amount))
            bolt=tree('Dog',seat@T((x,j*.524,.383))@Z(math.pi if side<0 else 0))
            check(bolt,rails,'dog / ways',i)
            check(bolt,mount,'dog / base',i)
            for k,item in items.items():check(bolt,item,'dog / '+k,i)
# With the pallet fixed, move the entire base down in its own frame.
# At the start of stroke all elevations >1.75 have cleared the jaws.
for i in range(61):
    rise=2.525*(i/60)**2
    m=seat@T((0,0,-rise))
    fixed=tree('Socket',m);plates=tree('Track',m)
    for k,item in items.items():
        check(fixed,item,'base / '+k,i)
        check(plates,item,'ways / '+k,i)
    for j in (-1,1):
        for side in (-1,1):
            block=tree('Dog',m@T((side*2.336,j*.524,.383))@Z(math.pi if side<0 else 0))
            for k,item in items.items():check(block,item,'open / '+k,i)
print('COMPLETE',tests,'PREVIOUS',legacy,'FIRST GRID',base,'NEW',unwanted,flush=True)
# Check vertical stroke, positive stops, and exact two-link closure against
# every sample. No collision test of the entire flight station is implied.
result=dict(station=0,proximal=0,distal=0,jaw=0,axis=0)
def error(k,e):result[k]=max(result[k],abs(e))
camera=999.
for f in range(1,361):
    s.frame_set(f)
    A=cam['SparA'];B=cam['SparB'];head=cam['Wrist · pitch centre']
    error('station',(cam['Pedestal'].location-A.location).length)
    error('proximal',(A.matrix_world@V((0,0,6.25))-B.location).length)
    error('distal',(B.matrix_world@V((0,0,6.2))-head.location).length)
    error('jaw',cam['HookL'].rotation_euler.y+cam['HookR'].rotation_euler.y)
    if f<=287:
        error('axis',(head.location-cam['Payload'].location-V((0,0,2.8))).length)
    camera=min(camera,(s.camera.matrix_world.translation-head.location).length)
print('POSES',result,camera)
assert max(result.values())<.0001
if os.getenv('UMBRA_REPORT'):
    Path(os.getenv('UMBRA_REPORT')).write_text(json.dumps(dict(tests=tests,baseline=legacy,primary=base,combined=unwanted,pose=result,frames=360,camera=camera),indent=2))
assert not unwanted,unwanted
