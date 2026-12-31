"""Eight camera moves around the LIMEN receiver. Run after
node tools/limen-study.mjs to share engineering poses with the game.
The source remains standalone after all linked data are appended.
"""
import sys,math,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_parts import *
from vernier_take import orth,specular

def curves(o):
    ad=o.animation_data
    if ad and ad.action and ad.action_slot:
        for layer in ad.action.layers:
            for strip in layer.strips:
                bag=strip.channelbag(ad.action_slot)
                if bag:
                    for curve in bag.fcurves:yield curve
def sample(o,path):
    # A different clock from the wide-shot film. Evaluate every original
    # channel before remapping it. Never edit the donor .blend.
    for curve in curves(o):
        values=[(p['frame'],curve.evaluate(1+719*p['phase'])) for p in path]
        keys=curve.keyframe_points
        keys.clear()
        keys.add(len(values))
        for k,v in zip(keys,values):
            k.co=v;k.interpolation='LINEAR'
        curve.update()
def linear(o):
    for curve in curves(o):
        for k in curve.keyframe_points:k.interpolation='LINEAR'
        curve.update()
def retime(s,plan):
    animated=set()
    def apply(o):
        if o and o not in animated and o.animation_data is not None:
            animated.add(o)
            sample(o,plan)
    for o in s.objects:
        apply(o);apply(o.data)
        if o.type=='MESH':
            for m in o.data.materials:
                if m:apply(m);apply(m.node_tree)
    apply(s.world);apply(s.world.node_tree)
    print('RETIME',len(animated),flush=True)
def tr(o,p,frame):
    o.rotation_mode='QUATERNION'
    c=M([p[i:i+4] for i in range(0,16,4)]).transposed()
    q=cq(c.to_3x3())
    if o.rotation_quaternion.dot(q)<0:q.negate()
    o.location=cv(c.translation)
    o.rotation_quaternion=q
    for key in ('location','rotation_quaternion'):o.keyframe_insert(key,frame=frame)
def wingRig(studio,basis):
    # Mission 02 precedes wing deployment. The mandrels have been fitted
    # but the blankets have yet to be unfurled.
    collection('02  /  Receiving ship')
    with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,d):
        d.objects=[k for k in src.objects if k not in ('Sol','Inspection','Fill','Earth') and not k.startswith('Array')]
    for o in d.objects:
        if o.type!='MESH':continue
        groups['02  /  Receiving ship'].objects.link(o)
        if not o.parent:o.parent=basis
        o.animation_data_clear()
        if o.name.startswith('Drum'):
            port=int(o.name[-2:])%2==0
            q=math.radians(-11.13 if port else 10.3)
            o.rotation_mode='QUATERNION'
            o.rotation_quaternion=(ry(-q)@rz(pi if port else 0)).to_quaternion()
        if o.name.startswith('Radiator'):
            port=int(o.name[-2:])%2==0
            o.rotation_quaternion=(ry(pi/2 if port else -pi/2)).to_quaternion()
        if o.name.startswith('FinTip'):
            a=math.radians((-1 if int(o.name[-2:])%2==0 else 1)*178.)
            o.rotation_mode='QUATERNION'
            o.rotation_quaternion=ry(-a).to_quaternion()
            o.location=cv((.136,0,0))+ry(-a)@cv((-.136,0,0))+cv((0,-2.5,0))
def install(root,studio,parts,basis,plan):
    base,bay,ring,blade,finger,body,rod,visitor=parts
    for o in parts:o.hide_render=o.hide_viewport=True
    wingRig(studio,basis)
    collection('03  /  Active receiver')
    obj('Berthing plate',base.data,basis)
    for i in range(6):
        s=obj('Station brace %d'%(i+1),bay.data,basis)
        s.rotation_euler.y=-tau*i/6.
    head=obj('Floating head · seal plane',ring.data,basis)
    head['stroke_m']=.690
    for i in range(3):
        b=obj('Guide %d'%(i+1),blade.data,head)
        b.rotation_euler.y=-tau*i/3.
    fingers=[obj('Pawl %d'%(i+1),finger.data,head) for i in range(3)]
    collection('04  /  Variable-length legs')
    bores=[obj('Cylinder %d'%(i+1),body.data,basis) for i in range(6)]
    rods=[obj('Sliding rod %d'%(i+1),rod.data,basis) for i in range(6)]
    collection('07  /  Cargo ship')
    craft=obj('Visiting ship · cargo datum',None,basis)
    obj('Three keepers',visitor.data,craft,cv((0,0,-.635)))
    if (studio/'UMBRA-35-Tern.blend').exists() and (root/'work/ternTake.json').exists():
        from visitor import flight
        flight(root,craft,groups['07  /  Cargo ship'])
    else:
        with bpy.data.libraries.load(str(studio/'UMBRA-35-Flight.blend'),link=False) as (src,d):
            d.objects=['Cargo']
        cargo=obj('Flight 02',d.objects[0].data,craft,cv((0,0,60)))
        cargo.rotation_euler.x=-pi/2
    for p in plan:
        f=p['frame']
        tr(head,p['head'],f)
        for i,m in enumerate(p['paws']):tr(fingers[i],m,f)
        for i,m in enumerate(p['bores']):tr(bores[i],m,f)
        for i,m in enumerate(p['rams']):tr(rods[i],m,f)
        craft.location=cv(p['cargo'])
        craft.keyframe_insert('location',frame=f)
    for ob in [head,craft,*bores,*rods,*fingers]:linear(ob)
    return head
def light(tag,basis,at,aim,color,power,size,es=None,shape='RECTANGLE'):
    light=bpy.data.lights.new(tag,'AREA')
    o=obj(tag,light,basis,cv(at))
    light.energy=power;light.color=color
    light.shape=shape
    light.size=size
    if es:light.size_y=es
    o.rotation_euler=(cv(aim)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
def lenses(s,basis,plan,names=None,fstops=None,offsets=None,hero=3):
    collection('09  /  Camera rails')
    names=names or ['Vestibule','Accumulator','Index','Limen','Approach','Triple key','Keeper','Hard seat']
    fstops=fstops or [8,6.3,8,9.1,6.3,9,14,7.1]
    offsets=offsets or [.28,0,-.018,-1.937,-1,-.193,-.072,-1.02]
    cameras={}
    for p in plan:
        j=p['camera']
        if j not in cameras:
            title='%02d · '%(j+1)+names[j]
            cam=cameras[j]=obj(title,bpy.data.cameras.new(title),basis)
            cam.rotation_mode='QUATERNION'
            cam.data.lens=10.125/math.tan(math.radians(p['fov']/2))
            cam.data.clip_start=.008;cam.data.clip_end=2200000.
            cam.data.dof.use_dof=True
            cam.data.dof.aperture_fstop=fstops[j]
            cam.data.dof.aperture_blades=9
            s.timeline_markers.new(title,frame=p['frame']).camera=cam
        cam=cameras[j];f=p['frame']
        eye,target=map(cv,(p['pos'],p['look']))
        delta=target-eye
        right=delta.cross(cv(Y)).normalized()
        cam.location=eye
        orient=M((right,right.cross(delta).normalized(),-delta.normalized())).transposed().to_quaternion()
        if orient.dot(cam.rotation_quaternion)<0:orient.negate()
        cam.rotation_quaternion=orient
        for k in ('location','rotation_quaternion'):cam.keyframe_insert(k,frame=f)
        cam.data.dof.focus_distance=delta.length+offsets[j]
        cam.data.keyframe_insert('dof.focus_distance',frame=f)
    for cam in cameras.values():linear(cam);linear(cam.data)
    s.camera=cameras[hero]
def planet(root,plan,name,datum,hero):
    studio=root/'outputs/Studio'
    s=scene
    s.name='UMBRA 35  /  '+name
    s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=True
    s.frame_start=1;s.frame_end=720;s.render.fps=24
    s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    for m in bpy.data.materials:
        if m.name.startswith('Metal line |'):specular(m,.2 if 'polished' not in m.name else .044)
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Sunrise.blend'),link=False) as (src,d):
        d.collections=[name for name in src.collections if name[:2] in ('05','06')]
        d.worlds=[name for name in src.worlds if name.startswith('Near space')]
    for group in d.collections:s.collection.children.link(group)
    s.world=d.worlds[0]
    for o in s.objects:
        if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
    retime(s,plan[::3]+[plan[-1]])
    s.frame_set(hero)
    origin=V((0,31.26,0))
    az=(s.objects['Solar image | geometric occultation'].location-origin).normalized()
    zen=(origin-s.objects['Earth surface | NASA GIBS'].location).normalized()
    ref=plan[hero-1]
    align=orth(az,zen)@orth(cv(ref['sun']),cv(ref['sky'])).transposed()
    collection('00  /  Orbital frame')
    basis=obj(name+' · '+datum,None,None,origin)
    basis.rotation_mode='QUATERNION';basis.rotation_quaternion=align.to_quaternion()
    return s,basis,studio
def publish(s,studio,name,hero,notes):
    s.frame_set(hero)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.region_3d.view_perspective='CAMERA';v.shading.color_type='MATERIAL'
                v.overlay.show_overlays=False;v.clip_start=.005;v.clip_end=2300000.
    text=bpy.data.texts.new('Read me · '+name)
    text.write(notes)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(studio/('UMBRA-35-'+name+'.blend')),compress=True)
    print('SAVED',len(s.objects),len(s.timeline_markers),s.camera.name,flush=True)
def shoot(root,parts):
    plan=json.loads((root/'work/limenTake.json').read_text('utf8'))['plan']
    assert len(plan)==720
    s,basis,studio=planet(root,plan,'Limen','nose datum',314)
    head=install(root,studio,parts,basis,plan)
    collection('08  /  Apron lights')
    for name,at,power,tint,w,h in [
        ('White reflector',(-4,.7,7.37),296,(.72,.813,1.),1.161,7.218),
        ('Amber strip',(6.93,3.861,5.422),404,(1.,.612,.298),4.65,1.335),
        ('Earthshine',(-1.23,-7.39,3.73),188,(.434,.689,1.),5.13,3.419)]:
        light(name,basis,at,(0,0,1.76),tint,power,w,h)
    for i in range(8):
        a=pi/8+tau*i/8
        o=obj('Service lamp %02d'%(i+1),bpy.data.lights.new('Amber','POINT'),basis,cv((2.496*cos(a),2.496*sin(a),-.713)))
        o.data.color=(1,.336,.055);o.data.energy=13.86;o.data.shadow_soft_size=.157
    # Service strips mounted in the same travelling frame as the hook.
    light('Keeper inspection',head,(-2.71,2.102,.294),(-2.042,1.168,.091),(.77,.875,1.),3.96,.291,.624)
    light('Seal reflection',head,(-2.89,.116,.213),(-2.01,1.159,.06),(1.,.701,.394),3.03,.183,.674)
    light('Guide reflection',head,(2.954,-1.847,.422),(1.753,-1.059,.108),(1.,.76,.512),6.6,.341,.81)
    light('Airlock',basis,(.86,.528,-2.46),(-.353,-.17,-5.646),(1,.626,.32),19,.69,1.13)
    lenses(s,basis,plan)
    publish(s,studio,'Limen',314,'地影 35 / 昼门 · 软捕获环。第 314 帧为日出机位。第 530 帧进入捕获门，第 696 帧拉紧。\n'
        'Metres, 24 fps. Nose datum in collection 00, seal plane in 03.\n'
        'Six hydraulic cylinders and six sliding rods, each with independent spherical joints.\n'
        'Use the timeline markers to inspect a shot. Geometry comes from tools/limen.py.\n'
        'The camera rails and mechanism follow the shared game trajectory.\n'
        'Kinematics are for the educational game. They do not qualify flight hardware.\n')

