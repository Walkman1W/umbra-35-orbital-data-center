"""Derive the closed, light-weight cupboard from the same Blender assembly.
Run in a clean background session on UMBRA-35-Coldplate.blend.
Only complete hardware components may enter the low-resolution hull.
"""
from pathlib import Path
import bpy, math, os, json
from array import array
from mathutils import Vector
from collections import defaultdict,Counter
ROOT=Path(__file__).resolve().parents[1]
cab=bpy.data.objects['Bay 03 | CHX']
bpy.context.scene.frame_set(1)
bpy.context.view_layer.update()
tol=int(os.getenv('UMBRA_BUDGET','11800'))
variant=os.getenv('UMBRA_SAMPLER','facing')
assert variant in ('size','facing')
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

def collect(o):
    m=o.data
    t=cab.matrix_world.inverted()@o.matrix_world
    for seq,chunk in enumerate(components(m)):
        count=sum(len(f.vertices)-2 for f in chunk)
        vertices=sorted({i for p in chunk for i in p.vertices})
        points=[t@m.vertices[i].co for i in vertices]
        center=sum(points,Vector((0,0,0)))/len(points)
        area=sum(p.area for p in chunk)
        extent=[max(v[i] for v in points)-min(v[i] for v in points) for i in range(3)]
        k=sorted(extent)
        score=(.5*area+.4*k[1]*k[2]+.1*k[2]**2)/math.sqrt(count)
        # Ignore internals beyond the drawer faces. They are behind the
        # enclosure in this pose and never used to select a servicing slot.
        if o.name.startswith('Drawer') and min(v.y for v in points)>.022:continue
        if o.name.startswith('Way') or o.name.startswith('Shoe'):continue
        if variant=='facing':
            exposure=max(0,(-center.y+.15)/.2)
            if center.y>.1 and abs(center.x)<.819 and abs(center.z)<.89:score*=.12
            score*=1.+min(exposure,1.)
            # The costly cylindrical cover can be represented by its long
            # stem and front face. Keep both coolant tabs and the latch.
            if o.name.startswith('Drawer'):
                if abs(center.x)>.345 and abs(center.x)<.4 and center.y<-.11 and center.y>-.139:
                    score*=21
                if center.y<-.1 and k[2]>.6:score*=5.1
            if o.name.startswith('Interlock'):
                score*=24. if k[2]>.087 or (abs((center.z+.22)%.44-.22)<.066 and center.y<-.134) else .21
            if abs(center.x)>.98:score*=1.67
            if o.name.startswith('Cupboard') and center.x< -1.0 and k[2]>1.13:score*=2.3
            mat=m.materials[chunk[0].material_index].name
            if 'Lacquer' in mat:score*=39.
            if o.name.startswith('Diagnostic'):score=.0028
        yield (score,count,o,chunk,vertices,points)

parts=[]
for o in sorted(cab.children_recursive,key=lambda o:o.name):
    if o.type=='MESH' and not o.name.startswith('Shoe'):parts.extend(collect(o))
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
m=bpy.data.meshes.new('Closed drawer | geometry')
m.from_pydata(xyz,[],faces)
for mat in palette:m.materials.append(mat)
m.polygons.foreach_set('material_index',paints)
m.polygons.foreach_set('use_smooth',smooth)
col=m.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
m.color_attributes.active_color=col
col.data.foreach_set('color',ao)
m.update()
ob=bpy.data.objects.new('ClosedRack',m)
bpy.context.scene.collection.objects.link(ob)
bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True)
bpy.context.view_layer.objects.active=ob
file=Path(os.getenv('UMBRA_RACK_OUT',str(ROOT/'public'/'models'/'closed.glb')))
bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,
    export_animations=False,export_cameras=False,export_lights=False,export_yup=True,
    export_texcoords=False,export_tangents=False,export_normals=True,
    export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
print('RACK',json.dumps({'variant':variant,'triangles':tri,'bytes':file.stat().st_size,
      'parts':counts,'vertices':len(xyz),'inspected':len(parts)}),flush=True)
assert tri<=12000 and file.stat().st_size<2000000
