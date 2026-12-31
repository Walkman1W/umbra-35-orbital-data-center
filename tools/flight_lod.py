"""Preserve vertex occlusion, coordinates and flat / smooth shading when batching complete components."""
from collections import defaultdict, Counter
from array import array
import bpy, math
from mathutils import Vector
cache={}
def components(m):
    if m in cache:return cache[m]
    sites=list(range(len(m.vertices)))
    def rep(j):
        while sites[j]!=j:
            sites[j]=sites[sites[j]]
            j=sites[j]
        return j
    for e in m.edges:
        a,b=(rep(i) for i in e.vertices)
        if a!=b:sites[a]=b
    groups=defaultdict(list)
    for f in m.polygons:groups[rep(f.vertices[0])].append(f)
    cache[m]=list(groups.values())
    return cache[m]

def batch(parts,tol,name):
    parts.sort(key=lambda a:-a[0])
    xyz=[];faces=[];palette=[];smooth=[];ao=array('f');paints=[]
    counts=Counter()
    tri=0
    for score,count,o,group,vertices,pts in parts:
        if tri+count>tol:continue
        tri+=count
        counts[o.name]+=count
        m=o.data
        col=m.color_attributes.active_color
        start=len(xyz)
        mapping={v:start+i for i,v in enumerate(vertices)}
        xyz.extend(pts)
        for v in vertices:ao.extend(col.data[v].color if col else (1,1,1,1))
        for f in group:
            mat=m.materials[f.material_index]
            if mat not in palette:palette.append(mat)
            faces.append(tuple(mapping[i] for i in f.vertices))
            paints.append(palette.index(mat))
            smooth.append(f.use_smooth)
    m=bpy.data.meshes.new(name+' | geometry')
    m.from_pydata(xyz,[],faces)
    for mat in palette:m.materials.append(mat)
    m.polygons.foreach_set('material_index',paints)
    m.polygons.foreach_set('use_smooth',smooth)
    col=m.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
    m.color_attributes.active_color=col
    col.data.foreach_set('color',ao)
    m.update()
    ob=bpy.data.objects.new(name,m)
    return ob,tri,counts
