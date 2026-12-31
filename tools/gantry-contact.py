import bpy,math,json
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V,Matrix as M
from collections import Counter
s=bpy.context.scene
s.frame_set(1)
B=M.Rotation(math.pi*.5,4,'X')
def tree(n):
    o=s.objects[n]
    m=B.transposed()@o.matrix_basis
    v=[m@p.co for p in o.data.vertices]
    f=[tuple(p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f),v,f,o.data
for a,b,dh in [('FarFace · cargo','Berth · 6',.0001),('FarReturn · 0','FarRail · 6',-.0001)]:
    A,D=tree(a),tree(b)
    def mat(c,i):return c[3].materials[c[3].polygons[i].material_index].name
    def mid(c,i):
        v=[c[1][p] for p in c[2][i]]
        return [tuple(round(x,4) for x in (min(q[n] for q in v),max(q[n] for q in v))) for n in range(3)]
    small=BVHTree.FromPolygons([v+V((0,dh,0)) for v in A[1]],A[2])
    pairs=small.overlap(D[0])
    seen=set()
    print('GROUP',a,len(pairs),flush=True)
    for i,j in pairs:
        ab=(mat(A,i),mat(D,j))
        if ab not in seen:
            seen.add(ab)
            print(*ab,mid(A,i),mid(D,j),flush=True)
