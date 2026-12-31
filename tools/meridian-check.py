"""Read-only evaluation of a reloaded MERIDIAN blend."""
import bpy, math, os, json, numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
from bpy_extras.object_utils import world_to_camera_view
root=Path(__file__).resolve().parents[1]
work=Path(os.getenv('UMBRA_WORK',root/'work'/'meridian'))
q=json.loads((work/'meridian-camera.json').read_text('utf-8'))
s=bpy.context.scene
assert bpy.data.filepath.endswith('Meridian.blend')
assert len([x for x in bpy.data.objects if x.type=='CAMERA'])==3
images={p.name:len(p.packed_file.data) if p.packed_file else 0 for p in bpy.data.images if p.source=='FILE'}
assert len(images)==5 and min(images.values())>1000,images
geometry={}
for o in bpy.data.objects:
    if o.type!='MESH' or 'base_radius_km' not in o:continue
    a=np.empty((len(o.data.vertices),3),dtype='f4')
    o.data.vertices.foreach_get('co',a.reshape(-1))
    alt=np.linalg.norm(a.astype('f8'),axis=1)-o['base_radius_km']
    geometry[o.name]=[len(a),len(o.data.polygons),float(alt.min()),float(alt.max())]
    if 'Cloud' in o.name:
        assert alt.min()>-.001 and 14<alt.max()<18
    else:assert np.abs(alt).max()<.001
card=next(o for o in bpy.data.objects if 'Photosphere' in o.name)
largest=radial=look=0
mismatch=0
samples=[]
for i,site in enumerate(q['rows']):
    for row in site['path']:
        frame=row['f']+720*i
        s.frame_set(frame)
        cam=s.camera
        if not cam.name.endswith(site['name'][1]):mismatch+=1
        mat=row['matrix']
        expected=Matrix([[mat[a*4+b] for a in range(4)] for b in range(4)])
        pos=cam.matrix_world.translation
        radial=max(radial,abs(pos.length-q['rc']))
        largest=max(largest,(pos-expected.translation).length)
        sun=(card.matrix_world.translation-pos).normalized()
        look=max(look,(sun-Vector(row['sun'])).length)
        if row['f']==532:
            p=world_to_camera_view(s,cam,card.matrix_world.translation)
            samples.append([frame,p.x,1-p.y])
            assert abs(p.x-.793)<.001 and abs(p.y-.815)<.001
result={'images':images,'counts':geometry,'geometry_km':'R 6371 / R+116 / measured displacement',
        'frames':s.frame_end,'cameras':s.frame_end//720,'wrongCamera':mismatch,
        'radiusError_m':1000*radial,'posError_m':1000*largest,'solarChord':look,'gates':samples}
print(json.dumps(result),flush=True)
assert largest<.006 and radial<.006 and look<.00004 and mismatch==0
(work/'meridian-audit.json').write_text(json.dumps(result,indent=2),'utf-8')
