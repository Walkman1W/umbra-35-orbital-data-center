"""Read-only clearance study on the actual starboard radiant bank in Blender."""
import bpy,math,json
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
sc=bpy.context.scene
o=bpy.data.objects
sc.frame_set(1)
data={}
def tree(item,pose=None):
    ob=o[item] if isinstance(item,str) else item
    if ob.data not in data:
        ob.data.calc_loop_triangles()
        data[ob.data]=[v.co.copy() for v in ob.data.vertices],[tuple(p.vertices) for p in ob.data.loop_triangles]
    v,f=data[ob.data]
    pose=ob.matrix_world.copy() if pose is None else pose
    return BVHTree.FromPolygons([pose@p for p in v],f,all_triangles=True)
tests=0;collisions={};joints={};minimum=99
def check(a,b,tag,contact=False):
    global tests
    tests+=1
    hits=a.overlap(b)
    if hits:
        counts=joints if contact else collisions
        if tag not in counts:print('JOIN' if contact else 'TOUCH',tag,len(hits),hits[0],flush=True)
        counts[tag]=counts.get(tag,0)+1
    return hits
T=M.Translation
Y=lambda deg:M.Rotation(math.radians(deg),4,'Y')
hub=o['03 | Rotary union'].matrix_world.copy()
axle=hub@T((0,0,.81))
ro=tree('Spindle')
rack=tree('Cassette03')
neighbor=tree('Cassette02')
fixed={k:tree(k) for k in ['Junction','Lines','Couplers']}
for name,m in fixed.items():
    check(m,neighbor,name+' bay 02')
    hits=check(m,rack,name+' bay 03',name=='Couplers')
    if name=='Couplers':
        plate=o['Cassette03']
        interfaces={plate.material_slots[plate.data.polygons[plate.data.loop_triangles[j].polygon_index].material_index].name.split('.')[0] for i,j in hits}
        print('FLUID',sorted(interfaces))
        assert interfaces=={'Harness | bronze','Ti | bare'}
for a in fixed:
    for b in fixed:
        if a<b:check(fixed[a],fixed[b],a+' '+b,'Lines' in [a,b])
for j in range(81):
    dial=tree('Bypass',hub@Y(-120+3*j))
    for name,g in fixed.items():check(g,dial,name+' dial')
    check(rack,dial,'rack dial')
    check(dial,ro,'dial shaft')
t=lambda x:max(0,min(1,x))
ease=lambda x: t(x)**2*(3-2*t(x))
def test(index,u,range_):
    root=o['Radiator'+index]
    theta=range_*ease((u-.6)/.4)
    a=T(root.location)@Y(-theta)
    fold=178*(1-ease(u/.805))
    b=a@T((.136,0,-2.5))@Y(-fold)@T((-.136,0,0))
    rotor=tree('Spindle',axle@Y(-theta))
    for k,g in fixed.items():check(g,rotor,k+' shaft')
    check(rotor,rack,'shaft to bearing',True)
    for p,mat in [('Radiator',a),('FinTip',b)]:
        g=tree(p+index,mat)
        for k,item in fixed.items():check(g,item,k+' '+p+index)
        check(g,rotor,'shaft '+p+index,p=='Radiator' and index=='05')
        check(g,tree('Bypass'),'dial '+p+index)
for index in ['03','05']:
    for j in range(39):test(index,j/38,55)
    for j in range(36):test(index,(j+.5)/36,42)
    for j in range(24):test(index,1,j*90/23)
for f in range(1,361):
    sc.frame_set(f)
    assert abs(o['Radiator05'].rotation_euler.y-o['Spindle'].rotation_euler.y)<.00002
    pos=sc.camera.matrix_world.translation
    assert sc.camera.type=='CAMERA' and sc.camera.data.clip_start<.006
    if f%6==1 or f in {1,57,109,179,230,294,360}:
        for shape in [*fixed.values(),rack,neighbor]+[tree(a) for a in ['Radiator05','FinTip05','Bypass','Spindle','Radiator03','FinTip03']]:
            minimum=min(minimum,shape.find_nearest(pos)[3])
print('PUMP_CHECK',json.dumps(dict(tests=tests,contacts=collisions,camera=minimum,assemblies=joints)))
assert not collisions and minimum>.005

