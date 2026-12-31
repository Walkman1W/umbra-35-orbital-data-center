"""Render a list of frames of a local authored scene, in an isolated background Blender."""
from pathlib import Path
import bpy,os
s=bpy.context.scene
c=s.cycles
if 'UMBRA_NPROC' in os.environ:
    s.render.threads_mode='FIXED'
    s.render.threads=max(1,min(32,int(os.environ['UMBRA_NPROC'])))
c.samples=int(os.getenv('UMBRA_SPP','32'))
c.use_adaptive_sampling=True
c.adaptive_threshold=.019
c.adaptive_min_samples=4
c.use_denoising=True
c.tile_size=4096
c.use_auto_tile=False
if os.getenv('UMBRA_OPTIX','0')=='1':
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:device.use=device.type=='OPTIX'
    if any(d.use for d in prefs.devices):c.device='GPU';c.denoiser='OPTIX'
s.render.resolution_percentage=int(os.getenv('UMBRA_SCALE','50'))
s.render.use_persistent_data=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
folder=Path(os.getenv('UMBRA_OUT','work/service'))
folder.mkdir(exist_ok=True,parents=True)
for f in os.getenv('UMBRA_FRAMES','1 88 152 199 266 333').split():
    s.frame_set(int(f))
    s.render.filepath=str(folder/(f+'.png'))
    print('FRAME',f,s.camera.name,flush=True)
    bpy.ops.render.render(write_still=True)
print('FINISHED',flush=True)
