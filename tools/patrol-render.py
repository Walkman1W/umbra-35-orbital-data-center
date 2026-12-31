"""Re-open Patrol independently. Check native camera, gimbals and every moving
endpoint against the live application's trajectory. Render selected stills.
"""
from pathlib import Path
import os,math,bpy,sys,json,shutil
from mathutils import Vector as V, Quaternion as Q
root=Path(__file__).resolve().parents[1]
s=bpy.context.scene
assert Path(bpy.data.filepath).name=='UMBRA-35-Patrol.blend'
disk=Path(os.environ.get('UMBRA_DISK',root))
folder=disk/os.environ.get('UMBRA_OUT','work/cinema/patrol-test')
folder.mkdir(parents=True,exist_ok=True)
c=s.cycles
c.use_adaptive_sampling=True
c.adaptive_threshold=.018
c.adaptive_min_samples=6
c.use_denoising=True
c.samples=int(os.getenv('UMBRA_SPP',16))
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
guide=json.loads((root/'work'/'cinema'/'patrol.json').read_text('utf8'))
cuts=guide['cuts']
print('WORKSPACE',folder,flush=True)
for im in bpy.data.images:
    if im.type=='IMAGE' and im.source=='FILE':
        assert im.packed_file and im.size[0]>0,im.name
for i,total in [('Blanket ',14),('Drum',14),('FinTip',12),('Carrier ',28),('Rotor ',28),
                ('Radiator',12),('Cassette',7),('Still |',7),('Drawer ',4),('TileC ',4),
                ('Junction',1),('Claw',2),('Socket /',3)]:
    n=sum(ob.name.startswith(i) for ob in s.objects)
    assert n==total,(i,n,total)
assert len(cuts)==len([m for m in s.timeline_markers if m.camera])==20
assert s.frame_end==len(guide['frames'])==1440
errors={}
obj=s.objects
def delta(k,v):
    errors[k]=max(errors.get(k,0),abs(v))
def validate():
    for f,row in enumerate(guide['frames'],1):
        s.frame_set(f)
        cam=s.camera
        assert cam.name.endswith(next(n for n,a,b,_ in cuts if a<=f<=b)),(f,cam.name)
        forward=cam.rotation_quaternion@V((0,0,-1))
        delta('camera_m',(cam.location-V(row['at'])).length)
        delta('look',(forward-(V(row['look'])-cam.location).normalized()).length)
        delta('fov',2*math.atan(12/cam.data.lens)-math.radians(row['fov']))
        for name,field,sign in [('Drum01','tilt',-1),('Drum02','port',-1),('Radiator01','shade',-1),('Radiator02','shade',1)]:
            d=obj[name].rotation_quaternion@V((0,0,1))
            delta('radians',math.atan2(d.x,d.z)-row[field]*sign)
        for n,k in enumerate('AB'):
            a,b=row['heads'][n]
            delta('pan',obj[k+' | Azimuth'].rotation_euler.z-a)
            delta('tilt',obj[k+' | Elevation'].rotation_euler.x-b)
        delta('payout_m',obj['Blanket 02'].scale.x*18.2-row['payout'])
        delta('axis_m',(obj['Axis 02'].location-V(row['axle'])).length)
        delta('coil',obj['Packet 02'].scale.x-row['radius'])
        delta('rotor',obj['Rotor 02 A'].rotation_euler.y-row['rotation'])
        delta('rotor',obj['Rotor 01 F'].rotation_euler.y+row['rotation'])
        delta('dial',obj['Bypass'].rotation_euler.y+row['dial'])
        delta('spindle',obj['Spindle'].rotation_euler.y+row['shade'])
        delta('extension_m',obj['Drawer 03'].location.y+row['drawer'])
        delta('interlock',obj['Interlock 03'].rotation_euler.y-row['handle'])
        delta('travel_m',obj['TileC 03'].location.z-row['shim'])
        delta('disc',((obj['Solar image | geometric occultation'].location-V((0,guide['halo']['nose'],0))).normalized()-V(row['sun'])).length)
        delta('up',((V((0,guide['halo']['nose'],0))-obj['Earth surface | NASA GIBS'].location).normalized()-V(row['up'])).length)
        assert obj['Mote'].hide_render==(row['mote'] is None)
        if row['mote']:
            delta('mote_m',(obj['Mote | attitude frame'].location-V(row['mote']['position'])).length)
            delta('grip',obj['ClawR'].rotation_euler.z-.412*(1-row['mote']['grip']))
    (folder/'rail.json').write_text(json.dumps({'frames':s.frame_end,'maximum':errors},indent=2))
    print('MAXIMA',json.dumps(errors),flush=True)
    for k,v in errors.items():assert v<.0001,(k,v)
    print('1,440 aligned poses and 20 cuts checked',flush=True)
if os.environ.get('UMBRA_CHECK','0')=='1':validate()
frames=os.getenv('UMBRA_FRAMES',' '.join(str((a+b)//2) for name,a,b,k in cuts)).split()
print('RENDER',c.device,c.denoiser,c.samples,s.render.resolution_percentage,frames,flush=True)
for name in frames:
    if shutil.disk_usage(folder).free<2300000000:raise RuntimeError('Storage reserve')
    s.frame_set(int(name))
    s.render.filepath=str(folder/(name+'.png'))
    print('FRAME',name,s.camera.name,flush=True)
    bpy.ops.render.render(write_still=True)
print('Finished',len(frames),'frames',flush=True)
