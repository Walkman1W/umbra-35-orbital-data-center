"""Set render options without mutating the editable project.
Run after loading UMBRA-35-Orbit.blend in Blender's background mode.
The cycles device can be overridden after -- with --cycles-device OPTIX.
"""
import bpy, os
from pathlib import Path
scene=bpy.context.scene
s=scene.cycles
s.samples=int(os.getenv("UMBRA_SPP","20"))
s.use_adaptive_sampling=True
s.adaptive_threshold=.022
s.adaptive_min_samples=5
s.use_denoising=True
# A 3840 × 1728 frame fits a single dispatch on this GPU. Avoid disk-backed tiles.
s.tile_size=4096
s.use_auto_tile = os.getenv('UMBRA_TILED','0')=='1'
if os.getenv("UMBRA_OPTIX","")=="1":
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for dev in prefs.devices: dev.use=dev.type=='OPTIX'
    s.device='GPU'
    s.denoiser='OPTIX'
scene.render.resolution_percentage=int(os.getenv("UMBRA_SCALE","100"))
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.quality=98
scene.render.image_settings.color_mode='RGB'
scene.render.use_persistent_data=True
scene.render.use_overwrite=True
scene.render.use_placeholder=False
scene.render.filepath=str(Path(__file__).resolve().parent.parent/'work'/'film'/'F####')
print('FRAME settings',s.samples,s.device,s.denoiser,scene.render.resolution_percentage,flush=True)
