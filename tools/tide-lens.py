"""Low resolution camera and glass tests on the packaged observatory."""
import os,bpy,pathlib,runpy
from mathutils import Vector as V
s=bpy.context.scene
o=next(o for o in s.objects if o.name.startswith('05 · Estuary'))
out=pathlib.Path(os.environ.get('UMBRA_OUT','work/tideLens'))
out.mkdir(exist_ok=True,parents=True)
for light in s.objects:
    if light.type=='LIGHT' and light.data.type=='AREA':light.visible_glossy=False
s.view_settings.exposure=.729
s.render.use_motion_blur=False
s.render.threads_mode='FIXED'
s.render.threads=4
s.cycles.samples=6
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_min_samples=4
s.cycles.use_denoising=True
s.render.resolution_percentage=17
s.render.use_persistent_data=True
s.frame_set(638)
s.camera=o
for name,p,q,lens in [('fore',(-.601,-2.864,-.397),(.395,-.081,-.068),16.31),
     ('forward',(.114,-2.949,-.059),(.543,-.081,-.178),16.87),
     ('flood',(.875,-3.17,-.294),(.614,-.316,-.019),19.4),
     ('hold',(.036,-4.558,-1.589),(.47,-.31,.217),33.4),
     ('silhouette',(-2.086,-4.33,-.836),(.228,.18,.259),34.83),
     ('reflect',(.035,-2.994,-.466),(.057,-.426,-.321),41.2)]:
    o.location=p
    d=V(q)-V(p)
    o.rotation_quaternion=d.to_track_quat('-Z','Y')
    o.data.lens=lens
    o.data.dof.focus_distance=d.length-.415
    s.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
    print(name,flush=True)
