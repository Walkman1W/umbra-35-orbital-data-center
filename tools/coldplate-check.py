"""Independent read-only sample of the animated workstation on the real carrier."""
import bpy,math,json
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
scene=bpy.context.scene
o=bpy.data.objects
scene.frame_set(1)
data={}
def mesh(ob):
    if ob in data:return data[ob]
    ob.data.calc_loop_triangles()
    data[ob]=[v.co.copy() for v in ob.data.vertices],[tuple(p.vertices) for p in ob.data.loop_triangles]
    return data[ob]
def tree(ob,pose=None):
    pose=ob.matrix_world.copy() if pose is None else pose
    v,f=mesh(ob)
    return BVHTree.FromPolygons([pose@p for p in v],f,all_triangles=True)
cab=o['Bay 03 | CHX']
box=o['Cupboard']
fixed=tree(box)
shelf=o['Cassette03']
assert abs(shelf.location.y-22)<.0001
rack=tree(shelf)
faces=0
checks=0
def noContact(a,b,key):
    global faces,checks
    hits=a.overlap(b)
    faces+=len(hits)
    checks+=1
    if hits and faces<50:print('CONTACT',key,len(hits),hits[0])
noContact(fixed,rack,'walls')
# The rig is 2.4 m across and mounted to one side of the third
# 7.48 m rack. Test the actual inboard wing and drive.
wing=o['Array05'];rotor=o['Drum05']
print('Solar root',wing.location[:],rotor.location[:])
for item in [wing,rotor]:
    for angle in (7.18,8.74,10.47,11.26):
        device=tree(item,M.Translation(item.location)@M.Rotation(-math.radians(angle),4,'Y'))
        noContact(fixed,device,'wing housing')
        for ob in [o['Drawer4'],o['Way4'],o['Interlock4']]:
            for dx in [0,.34,.682]:
                noContact(tree(ob,M.Translation((dx,0,0))@ob.matrix_world),device,ob.name)
for item in [o['Drawer'],o['Drawer2'],o['Drawer3'],o['Drawer4']]:
    seating=tree(item)
    for child in item.children:
        if child.name.startswith('Shoe'):
            noContact(seating,tree(child),'cold shoe to drawer')
# Hold-out samples at the actual lever angles and the 54 discrete
# intervals of travel, in world coordinates from the baked .blend.
sled=o['Drawer3'];guide=o['Way3'];lever=o['Interlock3']
upper=tree(o['Drawer2']);lower=tree(o['Drawer4'])
tips=0;maximum=0;gap=0;cam=0
for f in range(1,301):
    scene.frame_set(f)
    assert scene.camera and scene.camera.type=='CAMERA'
    d=-sled.location.y
    gap=max(gap,abs(sled.location.y-2*guide.location.y))
    maximum=max(maximum,d)
    if d>.00001:
        tips+=1
        assert abs(lever.rotation_euler.y-1.57)<.0001
    if 119<=f<=163:
        cover=tree(o['Shoe11'])
        noContact(upper,cover,'upper to shoe')
        noContact(cover,tree(sled),'seat to shoe')
        assert -.00001<=o['Shoe11'].location.z<=.032001
    if f<35 or f>273 or 120<f<189:continue
    a=tree(sled);b=tree(guide);c=tree(lever)
    for t,other,key in [(a,fixed,'frame'),(b,fixed,'fixed rail'),(c,fixed,'lock to frame'),
             (a,b,'guide'),(a,c,'handle'),(a,rack,'module'),(a,upper,'neighbor above'),(a,lower,'neighbor below')]:
        noContact(t,other,key)
    # Camera location, not the near plane. The aim point may intentionally be on metal.
    pos=scene.camera.matrix_world.translation
    for item in [a,c,fixed,upper,lower,rack]:
        hit=item.find_nearest(pos)
        if hit[3] is not None and hit[3]<.012:cam+=1
bounds=[(box.matrix_world@v.co).x for v in box.data.vertices]
print('COLD_CHECK',json.dumps(dict(tests=checks,overlapping_faces=faces,near_cameras=cam,frames=300,
    sliding_frames=tips,rail_error=gap,stroke=maximum,outer_bound=max(bounds))))
assert abs(maximum-.682)<.00001 and gap<.00001 and cam==0 and faces==0
