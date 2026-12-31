"""Verify the scene authored by mandrel.py without changing the saved file."""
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
tests=0;collisions={};seams={};closest=99
def check(a,b,tag,contact=False):
    global tests
    tests+=1
    hits=a.overlap(b)
    if hits:
        counts=seams if contact else collisions
        if tag not in counts:print('SEAM' if contact else 'TOUCH',tag,len(hits),hits[0],flush=True)
        counts[tag]=counts.get(tag,0)+1
    return hits
T=M.Translation
Y=lambda deg:M.Rotation(math.radians(deg),4,'Y')
S=lambda x,y,z:M.Diagonal((x,y,z,1))
def arc(f):
    dx=f*18.2
    radius=math.sqrt(.188**2+(1-f)*18.2*.00443/math.pi)
    phase=2*dx/(radius+math.sqrt(.188**2+18.2*.00443/math.pi))
    return dx,radius,phase
def step(x):return max(0,min(1,x))**2*(3-2*max(0,min(1,x)))
maxes=[0,0,0,0,0]
sc.frame_set(1)
caps=o['Carrier'],o['Carrier aft'],o['Carrier port'],o['Carrier port aft']
assert all(c.type=='MESH' for c in caps)
frameGraph={}
for f in range(1,481):
    sc.frame_set(f)
    assert sc.camera and sc.camera.data.clip_start<.005
    if f in [1,83,135,201,250,307,382,480]:print('SHOT',f,sc.camera.name)
    for j in range(7):
        q=step((f-1)/479*1.56-j*.092)
        dx,r,angle=arc(q)
        for n in [j*2+1,j*2+2]:
            shaft=o['Axis %02d'%n]
            name=lambda k:k if n==1 else k+' / %02d'%n
            packet=o[name('Packet')]
            sheet=o[name('Blanket')]
            for k,err in enumerate([shaft.location.x-.94-dx,shaft.location.z+r,packet.scale.x-r,sheet.scale.x-max(.000001,q)]):
                maxes[k]=max(maxes[k],abs(err))
            if n<=2:
                for aft in [False,True]:
                    rotor=o['Rotor'+(' port' if n==2 else '')+(' aft' if aft else '')]
                    maxes[4]=max(maxes[4],abs(rotor.rotation_euler.y-(-1,1)[aft]*angle))
    if f%8==1 or f in [83,135,201,250,307,382,480]:
        c=sc.camera.matrix_world.translation
        for name in ['Carrier port','Carrier port aft','Rotor port aft','Yoke / 02','Packet / 02','Blanket / 02','Cassette01','Drum02','Packet / 04','Blanket / 04','Radiator02']:
            nearest=tree(name).find_nearest(c)[3]
            if nearest<closest:closest=nearest
    if f%48==0:print('FRAME',f,closest,flush=True)
fixed=tree('Carrier',M.Identity(4))
for j in range(124):
    check(tree('Rotor',Y(j*360/124)),fixed,'winding vs rotor')
for n in [1,2]:
    sc.frame_set(1)
    cassette=tree('Cassette01');neighbor=tree('Cassette02')
    root=o['Trim %02d'%n]
    zero=T(root.location)
    flip=M.Identity(4) if n==1 else M.Rotation(math.pi,4,'Z')
    fin=tree('Radiator%02d'%n)
    for angle in [-30,-16,-9.37,0,7.18,11.26,18,30]:
        base=zero@Y(-angle)@flip
        yoke=tree('Yoke',base)
        drum=tree('Drum01',base)
        check(yoke,drum,'root bracket',True)
        check(yoke,cassette,'bracket vs hull')
        check(yoke,fin,'root vs radiator')
        for f in [0,.0005,.01,.043,.129,.499,.735,.912,1]:
            dist,r,phase=arc(f)
            axis=base@T((.94+dist,0,-r))
            sheet=tree('Blanket',base@T((.94,0,0))@S(max(.000001,f),1,1))
            pack=tree('Packet',axis@S(r,1,r))
            for sign in [-1,1]:
                cap=tree('Carrier',axis@T((0,sign*3.185,0))@(M.Identity(4) if sign<0 else M.Rotation(math.pi,4,'Z')))
                for k,other in [('yoke',yoke),('drum',drum),('bay',cassette),('next',neighbor),('radiator',fin),('tape',sheet),('roll',pack)]:
                    check(cap,other,'bearing vs '+k)
            for k,other in [('yoke',yoke),('drum',drum),('bay',cassette),('next',neighbor),('radiator',fin)]:
                check(pack,other,'packet vs '+k)
                check(sheet,other,'flat vs '+k,k=='yoke')
            check(sheet,pack,'moving tangent',True)
            # Adjacent pitch is 7.48 m. The farthest possible end fitting
            # reaches at most 3.35 m, independent of rotation and payout.
            assert 7.48>2*(3.185+.153)
print('MANDREL_CHECK',json.dumps(dict(checks=tests,contacts=collisions,nearest=closest,seams=seams,pose_error=maxes)))
assert not collisions and closest>.005 and max(maxes)<1e-5
