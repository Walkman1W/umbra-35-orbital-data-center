"""Check static clearance on the modular station using authored mesh triangles.
Launch with the generated Shipyard .blend in background mode. No writes.
"""
import bpy
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
import json
def geometry(name,off=(0,0,0),roll=0):
    mesh=bpy.data.meshes[name+' | geometry']
    mesh.calc_loop_triangles()
    m=Matrix.Translation(off)@Matrix.Rotation(roll,4,'Z')
    points=[m@v.co for v in mesh.vertices]
    tris=[tuple(t.vertices) for t in mesh.loop_triangles]
    return BVHTree.FromPolygons(points,tris,all_triangles=True),points,tris
def check(a,b,tag):
    x=a[0].overlap(b[0])
    if x:
        ids=[j for pair in x for j in a[2][pair[0]]]
        print('CONTACT',tag,len(x),[(round(min(a[1][i][d] for i in ids),3),round(max(a[1][i][d] for i in ids),3)) for d in range(3)],flush=True)
        return len(x)
    return 0

parts=['Habitat','Stack','Vault']
caps=[geometry(p) for p in parts]
invalid=0
for i,q in enumerate(caps):
    for k in parts:
        invalid+=check(q,geometry(k,(0,7,0)),parts[i]+' / '+k+' adjacent')
offset=Vector((0,-.54,4.228))
tug=geometry('Tug',offset)
for i,q in enumerate(caps):
    invalid+=check(tug,q,'Tug / '+parts[i])
for step in range(13):
    lock=geometry('Grapple',offset,.303*step/12)
    for i,q in enumerate(caps):
        invalid+=check(lock,q,'Latch %02d / '%step+parts[i])
for slot in [0,6]:
    for p in parts:
        placed=geometry(p,(0,10.09+slot*7,0))
        invalid+=check(placed,geometry('Stern'),p+' / Stern')
        invalid+=check(placed,geometry('Receiver'),p+' / Receiver')
for p in ['Habitat','Stack','Vault','Tug','Grapple']:
    ob=geometry(p,offset if p in ['Tug','Grapple'] else (0,0,0))
    print('SPAN',p,[(round(min(pt[d] for pt in ob[1]),5),round(max(pt[d] for pt in ob[1]),5)) for d in range(3)],flush=True)
print('FLOATING CONTACTS',invalid)
assert invalid==0,'Static placement has interpenetrating faces.'
