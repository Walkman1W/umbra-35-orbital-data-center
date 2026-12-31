"""VERNIER | explicit keyframes for the 24 Hz service take.
Run vernier.py to build all assets. Use --reuse as a camera-only iteration.
The on-axis joints use Blender -Y (runtime +Z), distances in metres.
"""
import sys,json,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_parts import *

def orth(view,up):
    right=view.cross(up).normalized()
    return M((right.cross(view).normalized(),right,view.normalized())).transposed()

def drive(o,plan,ratio=1):
    # Unwrapped Euler channel preserves all turns of a roller.
    o.rotation_mode='XYZ'
    for p in plan:
        o.rotation_euler.y=-math.radians(p['roll'])*ratio
        o.keyframe_insert('rotation_euler',index=1,frame=p['frame'])

def coax(parts,plan,basis):
    fixed,rotor,cage,pin,shell,reader,foil,far=parts
    for ob in parts:ob.hide_render=ob.hide_viewport=True
    collection('02  /  Vernier · downlink carrier')
    dock=obj('D · Deck zero',None,basis,(0,24.75,0))
    obj('D · Outer race',fixed.data,dock)
    for i,k in enumerate('ABCD'):
        shoe=obj(k+' · Shroud',shell.data,dock)
        shoe.rotation_euler.y=-i*pi/2
        obj(k+' · Inductive reader',reader.data,shoe)
    collection('03  /  Vernier · inner race')
    spin=obj('R · Rotary land',rotor.data,dock)
    for i in range(2):
        obj(('I' if not i else 'II')+' · MLI',foil.data,spin).rotation_euler.y=i*pi
    drive(spin,plan)
    spin['encoder_counts']=2048
    collection('04  /  Vernier · 192 rollers')
    ring=obj('C · Retainer',cage.data,dock)
    r=3.2;a=.044;ratio=(r-a)/(2*r)
    ring['pitch_diameter_m']=2*r
    ring['cage_ratio']=ratio
    drive(ring,plan,ratio)
    for i in range(192):
        theta=math.radians(49)+tau*i/192
        roller=obj('R%03d · Pocket'%(i+1),None,ring,(r*cos(theta),.0695,r*sin(theta)))
        roller.rotation_euler.y=-theta
        cylinder=obj('R%03d · Roller'%(i+1),pin.data,roller)
        if not i:
            master=cylinder
            drive(cylinder,plan,(-r/a-1)*ratio)
        else:
            ad=cylinder.animation_data_create()
            ad.action=master.animation_data.action
            ad.action_slot=master.animation_data.action_slot
    return dock

def vessel(studio,plan,basis):
    collection('08  /  Pressure spine')
    with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,d):
        d.objects=[name for name in src.objects if name not in ('Inspection','Sol','Earth','Fill')]
    roll=obj('P · Trunk roll',None,basis)
    drive(roll,plan)
    trunk=obj('P · Keel datum',None,roll,(0,-31.26,0))
    aft=obj('P · Aft datum',None,basis,(0,-31.26,0))
    for o in d.objects:
        if o.type!='MESH':continue
        groups['08  /  Pressure spine'].objects.link(o)
        if not o.parent:o.parent=aft if o.name=='Aft' else trunk
        o.animation_data_clear()
        if not o.name.startswith(('Array','Drum','Radiator')):continue
        n=int(o.name[-2:])-1
        key='shade' if 'Radiator' in o.name else 'port' if n%2 else 'tilt'
        o.rotation_mode='QUATERNION'
        for p in plan[::8]+[plan[-1]]:
            v=p[key]
            ang=(-v if key=='shade' and n%2 else v)
            o.rotation_quaternion=(ry(-math.radians(ang))@rz(pi if key=='port' else 0)).to_quaternion()
            o.keyframe_insert('rotation_quaternion',frame=p['frame'])
        for fcurve in o.animation_data.action.layers[0].strips[0].channelbag(o.animation_data.action_slot).fcurves:
            for pt in fcurve.keyframe_points:pt.interpolation='LINEAR'

def optics(studio,plan,basis):
    collection('09  /  TANGENT · optical pair')
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Crosslink.blend'),link=False) as (src,d):
        d.meshes=['Tangent'+k+' | geometry' for k in ('Foot','Fork','Scope','Glass')]
    assert all(d.meshes)
    for i,mark in enumerate('AB'):
        foot=obj(mark+' · Tangent',d.meshes[0],basis,cv(((-1 if i else 1)*4.41,.437,-29.28)))
        foot.rotation_euler.z=pi
        yoke=obj(mark+' · Fork',d.meshes[1],foot)
        lens=obj(mark+' · Scope',d.meshes[2],yoke)
        obj(mark+' · Pupil',d.meshes[3],lens)
        for ob in [yoke,lens]:ob.rotation_mode='QUATERNION'
        for p in plan:
            state=p['heads'][i]
            for o,q in ((yoke,ry(state['yaw'])),(lens,rx(state['pitch']))):
                o.rotation_quaternion=cq(q)
                o.keyframe_insert('rotation_quaternion',frame=p['frame'])

def specular(m,strength=.13):
    g=m.node_tree
    bs=g.nodes.get('Principled BSDF')
    tc=g.nodes.new('ShaderNodeTexCoord');tc.location=(-1312,-122)
    mapping=g.nodes.new('ShaderNodeVectorMath');mapping.location=(-1112,-122)
    mapping.operation='MULTIPLY'
    mapping.inputs[1].default_value=(44,4757,44)
    noise=g.nodes.new('ShaderNodeTexNoise');noise.location=(-897,-122)
    noise.inputs['Scale'].default_value=1
    noise.inputs['Detail'].default_value=2
    relief=g.nodes.new('ShaderNodeBump');relief.location=(-514,-120)
    relief.inputs['Strength'].default_value=strength
    relief.inputs['Distance'].default_value=.000067
    g.links.new(tc.outputs['Object'],mapping.inputs[0])
    g.links.new(mapping.outputs[0],noise.inputs['Vector'])
    g.links.new(noise.outputs['Fac'],relief.inputs['Height'])
    g.links.new(relief.outputs['Normal'],bs.inputs['Normal'])

def shoot(root,parts):
    plan=json.loads((root/'work'/'vernierTake.json').read_text('utf8'))
    assert len(plan)==720
    studio=root/'outputs'/'Studio'
    s=scene
    s.name='UMBRA 35  /  Vernier'
    s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=True
    s.frame_start=1;s.frame_end=720;s.render.fps=24
    s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    for m in bpy.data.materials:
        if m.name.startswith('Metal line |'):specular(m)
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Sunrise.blend'),link=False) as (src,d):
        d.collections=[name for name in src.collections if name[:2] in ('05','06')]
        d.worlds=[name for name in src.worlds if name.startswith('Near space')]
    for group in d.collections:s.collection.children.link(group)
    s.world=d.worlds[0]
    for o in s.objects:
        if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
    s.frame_set(588)
    origin=V((0,31.26,0))
    az=(s.objects['Solar image | geometric occultation'].location-origin).normalized()
    zen=(origin-s.objects['Earth surface | NASA GIBS'].location).normalized()
    reference=plan[587]
    align=orth(az,zen)@orth(cv(reference['sun']),cv(reference['sky'])).transposed()
    collection('00  /  Orbital reference')
    basis=obj('V · Deck frame',None,None,origin)
    basis.rotation_mode='QUATERNION';basis.rotation_quaternion=align.to_quaternion()
    dock=coax(parts,plan,basis)
    vessel(studio,plan,basis)
    optics(studio,plan,basis)

    collection('07  /  Vernier · service cameras')
    names=['Power trunk','Latch','Enamel','Rollers','Bonding strap','Sensor','First Light','Horizon']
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
            cam.data.dof.aperture_fstop=[6.1,9.5,16,20,12,16,9.1,7][j]
            cam.data.dof.aperture_blades=9
            s.timeline_markers.new(title,frame=p['frame']).camera=cam
        cam=cameras[j];f=p['frame']
        eye,target,high=map(cv,(p['eye'],p['target'],p['up']))
        q=target-eye
        right=q.cross(high).normalized()
        cam.location=eye
        cam.rotation_quaternion=M((right,right.cross(q).normalized(),-q.normalized())).transposed().to_quaternion()
        for k in ('location','rotation_quaternion'):cam.keyframe_insert(k,frame=f)
        cam.data.dof.focus_distance=q.length+[0,0,.016,.007,-.009,-.012,-.087,0][j]
        cam.data.keyframe_insert('dof.focus_distance',frame=f)
    s.camera=cameras[6]
    a=math.radians(-41)
    normal=V((cos(a),sin(a),0))
    tangent=V((sin(a),-cos(a),0))
    centre=3.288*normal
    for tag,u,v,h,tint,w,size,reflect in [
            ('Horizon',-.85,.48,1.12,(1,.824,.666),19,.92,True),
            ('Parasol',.87,.09,1.35,(.648,.815,1),12,.74,False),
            ('Radiator',.32,-1.036,.45,(.36,.57,1),11,.68,True),
            ('Tower',1.25,.05,4.46,(.62,.779,1),104,3.23,False)]:
        at=cv(centre+u*tangent-v*Z+h*normal)
        o=obj(tag,bpy.data.lights.new(tag,'AREA'),dock,at)
        o.data.color=tint;o.data.energy=w;o.data.size=size;o.visible_glossy=reflect
        o.rotation_euler=(cv(centre)-at).to_track_quat('-Z','Y').to_euler()
    s.frame_set(588)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.region_3d.view_perspective='CAMERA';v.shading.color_type='MATERIAL'
                v.overlay.show_overlays=False
                v.clip_start=.005;v.clip_end=2300000.
    notes=bpy.data.texts.new('Read me · Vernier')
    notes.write('地影35  /  游标  /  艉部回转轴承  /  八组镜头。\n'
       'The camera cut and drive curves come from src/vernier-shots.js. Hero 588.\n'
       'The 192 roller shells share their spin curves, in unwrapped angles.\n'
       'The load deck tracks the Sun. The fixed aft carrier retains its optical horizon.\n'
       'Service motion, 24 fps. The operational relay uses a different solar roll program.\n')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Vernier.blend'),compress=True)
    print('SAVED',len(s.objects),len(s.timeline_markers),s.camera.name,flush=True)

if __name__=='__main__' and '--reuse' in sys.argv:
    with bpy.data.libraries.load(str(ROOT/'work'/'vernier-source.blend'),link=False) as (src,d):
        d.collections=[name for name in src.collections if 'Vernier' in name]
    for c in d.collections:scene.collection.children.link(c)
    shoot(ROOT,[scene.objects['Vernier'+k] for k in ('Fixed','Rotor','Cage','Roller','Shroud','Reader','Wrap','Sleeve')])
