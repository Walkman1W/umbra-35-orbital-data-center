"""Read-only verification of Mote in the authored station reference frame."""
import bpy,json,math
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
objs=bpy.data.objects
pose=Matrix.Rotation(-math.pi/2,4,'Z')
def mesh(ob,transform):
    data=ob.data
    data.calc_loop_triangles()
    pts=[transform@v.co for v in data.vertices]
    idx=[tuple(f.vertices) for f in data.loop_triangles]
    return pts,idx
def union(items):
    vi=[];ii=[]
    for pts,faces in items:
        j=len(vi)
        ii.extend((a+j,b+j,c+j) for a,b,c in faces)
        vi.extend(pts)
    return vi,ii
def tree(model):
    return BVHTree.FromPolygons(*model,all_triangles=True)
def drone(opening=1.):
    parts=[mesh(objs[k],pose) for k in ('Mote','EOS | objective')]
    for k,s in [('ClawL',-1),('ClawR',1)]:
        parts.append(mesh(objs[k],pose@Matrix.Translation(objs[k].location)@Matrix.Rotation(s*.412*opening,4,'Z')))
    return union(parts)

pod=drone()
# A bound for all rail and vertical coordinates at once. Throughout the
# commanded sweep, increasing right-hand tilt reduces clearance. Taking
# the maxima for every blade feature also includes the outboard lamps.
geometry=[objs[k] for k in ['Array01','Drum01']]
sweeps=[]
for angle in (7.18,11.26):
    a=math.radians(angle)
    lower=min((.879+v.z+.816)*math.cos(a)-(8.156+v.x-4.97)*math.sin(a) for v in pod[0])
    upper=max(v.co.z for ob in geometry for v in ob.data.vertices)
    sweeps.append(round(lower-upper,7))
assert min(sweeps)>0,'Solar wing enters the free-flight corridor'
# Verify the innermost x of the swept hull against every fixed part that
# extends above the lower bound of the service corridor.
fixed=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name.startswith(('Cassette','Armor','Crown','Port','Lamp','Airlock','Aft','Socket','Service point'))]
outer=max((o.matrix_world@v.co).x for o in fixed for v in o.data.vertices)
rail_clearance=8.156+min(v.x for v in pod[0])-outer
assert rail_clearance>0,'Station geometry enters the corridor'
collisions=0
# The serviced cassettes share the same local section. Sample the entire
# approach including the flat window while hard capture takes place.
rack=tree(mesh(objs['Cassette01'],Matrix.Identity(4)))
n=0
for j,z in [(1,1.498),(3,1.184),(5,1.401)]:
    plate=objs['Socket' if j==3 else 'Service point %02d'%(j+1)]
    assert abs(plate.location.z-z)<1.e-5
    for frame in range(9):
        q=frame/8
        position=Vector((5.077+q*q*(8.156-5.077),0.,z))
        moving=tree(([v+position for v in pod[0]],pod[1]))
        hits=moving.overlap(rack);collisions+=len(hits);n+=1
        if hits:print('OVERLAP',j,frame,len(hits))
    shut=drone(0)
    collisions+=len(tree(([v+Vector((5.077,0,z)) for v in shut[0]],shut[1])).overlap(rack));n+=1
# Measure real animated end points for closure, release and departure.
scene=bpy.context.scene
checks=0;error=0.
for f in range(1,342):
    scene.frame_set(f)
    p=objs['Mote / attitude hold']
    pos=p.location
    l,r=objs['ClawL'].rotation_euler.z,objs['ClawR'].rotation_euler.z
    assert abs(l+r)<1.e-6 and -.00001<=r<=.41201
    if r<.4119:
        v=(pos-Vector((5.077,29.48,1.184))).length
        error=max(error,v)
        checks+=1
print('MOTE_CLEARANCE',json.dumps({'rail_margin':rail_clearance,'solar_margin':sweeps,'rack_checks':n,'collisions':collisions,
    'hold_frames':checks,'max_movement_while_loaded':error,'frames':341}),flush=True)
assert checks and error<=.001,'Latch moved under load'
assert collisions==0,'Mote contacts adjacent hardware'
