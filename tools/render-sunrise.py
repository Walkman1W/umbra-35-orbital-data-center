"""Check the packed Sunrise reel and render selected shots from a fresh process."""
from pathlib import Path
import os,sys,json,math,bpy,shutil
from mathutils import Vector as V
root=Path(__file__).resolve().parents[1]
s=bpy.context.scene
assert Path(bpy.data.filepath).name=='UMBRA-35-Sunrise.blend'
c=s.cycles
c.samples=int(os.getenv('UMBRA_SPP',16))
c.use_adaptive_sampling=True
c.adaptive_threshold=.02
c.adaptive_min_samples=5
c.use_denoising=True
c.tile_size=4096;c.use_auto_tile=False
if os.getenv('UMBRA_OPTIX','0')=='1':
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:device.use=device.type=='OPTIX'
    if any(d.use for d in prefs.devices):c.device='GPU';c.denoiser='OPTIX'
s.render.resolution_percentage=int(os.getenv('UMBRA_SCALE','33'))
s.render.use_persistent_data=True
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
folder=root/os.getenv('UMBRA_OUT','work/cinema/test')
folder.mkdir(exist_ok=True,parents=True)
print('Workspace',folder,flush=True)
for im in bpy.data.images:
    if im.type=='IMAGE' and im.source=='FILE':
        assert im.packed_file and im.size[0]>0,im.name
for i,total in [('Array',14),('Drum',14),('FinTip',12),('Radiator',12),('Cassette',7),('Still |',7)]:
    assert len([o for o in s.objects if o.name.startswith(i)])==total,i
frames=list(os.getenv('UMBRA_FRAMES','580 404 304 188 6').split())
print('Render',c.device,c.denoiser,c.samples,s.render.resolution_percentage,frames,flush=True)
guide=json.loads((root/'work'/'cinema'/'guide.json').read_text('utf8'))
if os.getenv('UMBRA_CHECK')=='1':
    for i,fr in enumerate(guide['frames']):
        s.frame_set(i+1)
        cam=s.camera
        forward=cam.rotation_quaternion@V((0,0,-1))
        assert (cam.location-V(fr['at'])).length<.001,i
        assert (forward-(V(fr['look'])-cam.location).normalized()).length<.0001,i
        assert abs(2*math.atan(12/cam.data.lens)-math.radians(fr['fov']))<.0001,i
        for name,field,sign in [('Array01','tilt',-1),('Drum02','port',-1),('Radiator01','shade',-1),('Radiator02','shade',1)]:
            d=s.objects[name].rotation_quaternion@V((0,0,1))
            assert abs(math.atan2(d.x,d.z)-fr[field]*sign)<.00018,(i,name,math.atan2(d.x,d.z),fr[field])
        for n,k in enumerate('AB'):
            a,b=fr['heads'][n]
            assert abs(s.objects[k+' | Azimuth'].rotation_euler.z-a)<.001
            assert abs(s.objects[k+' | Elevation'].rotation_euler.x-b)<.001
    print('720 camera and hinge samples match the game rail',flush=True)
for name in sorted(frames,key=lambda j:int(not j.isnumeric())):
    if shutil.disk_usage(folder).free<2250000000:raise RuntimeError('Storage reserve')
    if name.isnumeric():
        s.frame_set(int(name))
    else:
        for marker in s.timeline_markers:marker.camera=None
        s.frame_set(580)
        s.camera=s.objects['Still | '+name.title()]
        s.view_settings.exposure=.52+float(s.camera.get('suggested_exposure_adjustment',0))
    s.render.filepath=str(folder/(name+'.png'))
    print('FRAME',name,s.camera.name,flush=True)
    bpy.ops.render.render(write_still=True)
print('Finished',len(frames),'frames',flush=True)
