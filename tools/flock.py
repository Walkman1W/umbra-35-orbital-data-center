"""Export a single-call distant KITE captured from the full frame 588 rig."""
from pathlib import Path
import os, sys, math, json, bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_lod import components,batch
ROOT=Path(__file__).resolve().parents[1]
bpy.context.scene.frame_set(588)
bpy.context.view_layer.update()
root=bpy.data.objects['Kite reference plane']
tol=int(os.getenv('UMBRA_BUDGET','29600'))
variant=os.getenv('UMBRA_SAMPLER','features')
assert variant in ('area','features')
def collect(o):
    m=o.data
    t=root.matrix_world.inverted()@o.matrix_world
    for chunk in components(m):
        count=sum(len(f.vertices)-2 for f in chunk)
        vs=sorted({i for f in chunk for i in f.vertices})
        pts=[t@m.vertices[j].co for j in vs]
        mid=sum(pts,Vector((0,0,0)))/len(vs)
        area=sum(f.area for f in chunk)
        dims=sorted([max(v[i] for v in pts)-min(v[i] for v in pts) for i in range(3)])
        score=(.46*area+.51*dims[1]*dims[2]+.03*dims[2]**2)/math.sqrt(count)
        if variant=='features':
            name=m.materials[chunk[0].material_index].name
            r=math.hypot(mid.x,mid.z)
            if name.startswith(('Dock amber','Marker')):score*=92
            if 'Scope' in o.name and dims[2]>.478 and dims[0]>.056:score*=23
            if 'Hinge' in o.name and dims[2]>.46:score*=19
            if 'Blade' in o.name and count>900:score*=.015
            if 'Drive' in o.name and dims[2]>.64:score*=2.57
            if name.startswith(('silicon','Filter','Lens')):score*=6
            if name.startswith('Kapton'):score*=2.1
            if name.startswith('Solar'):score*=.36
            if 'Fork' in o.name or 'Scope' in o.name:score*=4
            if o.name=='KiteCore':
                if r<.64 and abs(mid.y)<8.1:score*=.53
                if abs(mid.y)>8:score*=1.6
                if dims[0]<.21 and dims[1]<.21:score*=.29
            if 'Blade' in o.name and dims[1]<.18:score*=.38
        yield (score,count,o,chunk,vs,pts)
parts=[]
for o in sorted(root.children_recursive,key=lambda a:a.name):
    if o.type!='MESH' or 'Glass' in o.name:continue
    options=sorted(collect(o),key=lambda c:-c[0])
    if variant=='area':
        parts.extend(options)
        continue
    # Each pair receives the same allowance. Keep feet and supports even
    # where a broad, intact sheet would earn more projected area.
    allowance=(14200 if o.name=='KiteCore' else 880 if 'Fork' in o.name else
               2080 if 'Scope' in o.name else 550 if 'Drive' in o.name else
               480 if 'Hinge' in o.name else 576 if 'Blade' in o.name else 487)
    for chunk in options:
        if allowance>=chunk[1]:
            parts.append(chunk)
            allowance-=chunk[1]
ob,tri,counts=batch(parts,tol,'Flock')
bpy.context.scene.collection.objects.link(ob)
bpy.ops.object.select_all(action='DESELECT')
ob.select_set(True)
bpy.context.view_layer.objects.active=ob
file=Path(os.getenv('UMBRA_FLOCK',str(ROOT/'public'/'models'/'flock.glb')))
bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,
    export_animations=False,export_cameras=False,export_lights=False,export_yup=True,
    export_texcoords=False,export_tangents=False,export_normals=True,
    export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
print('FLOCK',json.dumps({'variant':variant,'triangles':tri,'bytes':file.stat().st_size,'parts':counts,
       'vertices':len(ob.data.vertices),'inspected':len(parts),'bounds':[min(v.co[i] for v in ob.data.vertices) for i in range(3)]+[max(v.co[i] for v in ob.data.vertices) for i in range(3)]}),flush=True)
assert tri<=30000 and file.stat().st_size<2000000
