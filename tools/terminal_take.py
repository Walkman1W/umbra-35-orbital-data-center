"""Register the articulated crosslinks on the *same* aft deck as First Light.
The 24 Hz joint take is sampled by crossflight.mjs from the flight code.
The camera rig follows the design comparison at frame 588.
"""
import json,math
from u35_parts import *
from flight_parts import *
def orth(view,up):
    right=view.cross(up).normalized()
    return M((right.cross(view).normalized(),right,view.normalized())).transposed()
def shoot(root,parts,lod):
    plan=json.loads((root/'work'/'crossTravel.json').read_text('utf8'))
    studio=root/'outputs'/'Studio'
    s=scene
    s.name='UMBRA 35   /   Crosslink'
    s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=True
    s.frame_start=1;s.frame_end=720;s.render.fps=24
    s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Sunrise.blend'),link=False) as (src,dst):
        dst.collections=[k for k in src.collections if k[:2] in ('01','02','03','05','06')]
        dst.worlds=[k for k in src.worlds if k.startswith('Near space')]
    craft=[]
    for group in dst.collections:
        s.collection.children.link(group)
        if group.name[:2] in ('01','02','03'):craft.extend(group.objects)
    s.world=dst.worlds[0]
    for o in s.objects:
        if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
    s.frame_set(588)
    collection('04   /   Twin optical bench')
    origin=V((0,31.26,0))
    az=(s.objects['Solar image | geometric occultation'].location-origin).normalized()
    zen=(origin-s.objects['Earth surface | NASA GIBS'].location).normalized()
    eye,target,top=map(V,(plan['eye'],plan['target'],plan['up']))
    # The plate fit is in the joint frame. Slew toward K-09 and ease
    # the camera back to show the whole ring on its original mounting.
    target.y-=.077
    eye=target+(eye-target)*1.096
    swing=ry(math.radians(43.6))
    eye=swing@eye;target=swing@target;top=Y.copy()
    ray=(target-eye).normalized()
    top=ray.cross(top).cross(ray).normalized()
    right=ray.cross(top).normalized()
    local_sun=(ray-right*.325-top*.046).normalized()
    edge=top+right*.182
    align=orth(az,zen)@orth(cv(local_sun),cv(edge)).transposed()
    rot=align@R(pi)
    ref=obj('Tangent · station frame',None,None,origin-rot@origin)
    ref.rotation_mode='QUATERNION';ref.rotation_quaternion=rot.to_quaternion()
    for o in craft:
        if not o.parent:o.parent=ref
    bench=obj('Tangent · aft datum',None,ref,(0,60.54,.437))
    bench.rotation_euler.z=pi
    # Wire the reference and display layers in their neutral positions.
    for ob in parts+lod:ob.hide_render=True;ob.hide_viewport=True
    ink=mat('Instrument | stencil','0f1316',.17,.34)
    for i,k in enumerate('AB'):
        off=V(((-1 if i==0 else 1)*4.41,0,0))
        foot=obj(k+' | Fixed',parts[0].data,bench,cv(off))
        fork=obj(k+' | Yaw',parts[1].data,foot)
        barrel=obj(k+' | Pitch',parts[2].data,fork)
        pupil=obj(k+' | Lens',parts[3].data,barrel)
        for ob in [fork,barrel]:ob.rotation_mode='QUATERNION'
        for f,pair in enumerate(plan['frames'],1):
            for ob,q in [(fork,ry(pair[i]['yaw'])),(barrel,rx(pair[i]['pitch']))]:
                ob.rotation_quaternion=cq(q)
                ob.keyframe_insert('rotation_quaternion',frame=f)
        for side in (-1,1):
            font=bpy.data.curves.new('Terminal '+k,'FONT')
            font.size=.161;font.body=k;font.align_x='CENTER';font.align_y='CENTER'
            font.extrude=.0005;font.materials.append(ink)
            label=obj('Terminal '+k,font,fork,cv((side*1.118,-1.009,0)))
            label.rotation_mode='QUATERNION'
            label.rotation_quaternion=(B@rz(-side*.502)@ry(side*pi/2)).to_quaternion()
        foot['datum_m']='±4.41, +0.437, -29.28'
        fork['azimuth_deg']='-38 to 50'
        barrel['pitch_deg']='-10 to 10'
    # Off-axis purple response comes from the normal of the spherical cap.
    matgl=parts[3].data.materials[0]
    graph=matgl.node_tree;n=graph.nodes
    p=n.get('Principled BSDF')
    r=n.new('ShaderNodeLayerWeight');r.location=(-731,130)
    c=n.new('ShaderNodeValToRGB');c.location=(-501,220)
    c.color_ramp.elements[0].color=(.029,.011,.057,1)
    c.color_ramp.elements[1].color=(.391,.134,.472,1)
    c.color_ramp.elements.new(.149).color=(.085,.039,.201,1)
    graph.links.new(r.outputs['Facing'],c.inputs[0])
    graph.links.new(c.outputs[0],p.inputs['Base Color'])
    p.inputs['Metallic'].default_value=.976
    p.inputs['Roughness'].default_value=.025
    p.inputs['Coat Weight'].default_value=.68
    p.inputs['Coat Roughness'].default_value=.031
    # Per-shot dolly tracks are cut at the marker, always in the same
    # ship reference. All lenses preserve the focus distance to subject.
    collection('07   /   First Return')
    a=-4.41*X;b=-a
    targets=[
      ('01 · Optical deck',1,81,V((-12.62,4.61,15.77)),V((-11.72,3.85,15.64)),V((-.38,-.63,0)),31,6.,Y),
      ('02 · Cable guide',82,162,a+V((-2.851,-.27,2.341)),a+V((-2.266,-.419,2.078)),a+V((-.893,-.638,.057)),45,6.1,Y),
      ('03 · B slews',163,240,b+V((5.273,1.16,3.13)),b+V((4.834,1.633,4.976)),b+V((0,-.214,0)),48,6.6,Y),
      ('04 · Encoder',241,326,b+V((2.638,-1.257,2.511)),b+V((2.734,-.621,1.696)),b+V((.753,-1.415,.46)),67,6.8,Y),
      ('05 · A winds down',327,431,a+V((-3.356,3.345,-2.74)),a+V((-4.18,2.036,-2.54)),a+V((0,-.241,0)),43,6.1,Y),
      ('06 · Overlap',432,510,V((3.726,1.233,11.726)),V((2.218,1.719,12.535)),V((.691,-.396,-1.344)),35.,7.3,Y),
      ('07 · Tangent A',511,626,a+eye+swing@V((-.734,.265,.352))*1.096,a+eye-swing@V((.734,.265,.352))*(38/77)*1.096,a+target,10.125/math.tan(math.radians(plan['fov']/2)),6.4,top),
      ('08 · Return pilot',627,720,a+V((2.89,.248,4.889)),a+V((1.614,.292,4.031)),a+V((.491,-.038,.517)),45.,6.6,Y)]
    for name,start,end,left,right,look,lens,stop,up in targets:
        o=obj(name,bpy.data.cameras.new(name),bench)
        o.rotation_mode='QUATERNION'
        o.data.lens=lens;o.data.clip_start=.014;o.data.clip_end=2300000.
        o.data.dof.use_dof=True;o.data.dof.aperture_fstop=stop;o.data.dof.aperture_blades=9
        for j in range(start,end+1):
            t=(j-start)/(end-start);at=left.lerp(right,t)
            d=cv(look-at);x=d.cross(cv(up)).normalized();y=x.cross(d).normalized()
            o.location=cv(at);o.rotation_quaternion=M((x,y,-d.normalized())).transposed().to_quaternion()
            o.keyframe_insert('location',frame=j);o.keyframe_insert('rotation_quaternion',frame=j)
            o.data.dof.focus_distance=d.length-(.52 if start==511 else 0)
            o.data.keyframe_insert('dof.focus_distance',frame=j)
        s.timeline_markers.new(name,frame=start).camera=o
    s.camera=s.objects['07 · Tangent A']
    for name,at,dest,rgb,w,span,reflect in [
      ('Return · edge',(-9.68,1.637,1.376),a,(1,.524,.239),277,4.74,False),
      ('Return · bounce',(-6.67,-2.834,.716),a,(.243,.444,1),86,3.664,False),
      ('Return · card',(-2.041,4.34,4.63),a,(.898,.945,1),437,3.118,False),
      ('Return · blue',(6,-3.41,1.81),b,(.263,.514,1),132,5.72,False),
      ('Return · rim',(9,3.165,.431),b,(1,.774,.568),352,4.172,False),
      ('Return · deck',(0,2.413,7.612),O,(.665,.745,1),387,5.702,False)]:
        l=obj(name,bpy.data.lights.new(name,'AREA'),bench,cv(at))
        l.rotation_euler=(cv(dest)-cv(at)).to_track_quat('-Z','Y').to_euler()
        l.data.color=rgb;l.data.energy=w;l.data.size=span;l.visible_glossy=reflect
    s.frame_set(588)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active
                v.region_3d.view_perspective='CAMERA';v.shading.color_type='MATERIAL';v.overlay.show_overlays=False
                v.clip_end=2400000.
    notes=bpy.data.texts.new('Read me · crosslink')
    notes.write('地影35  /  光学接力  /  两座独立转台和同一座计算站。\n'
      'Plate 30 at frame 588. The optics copy two slots of NEAP plus partial holds.\n'
      'Earth and key lighting use the First Light stage. Times are compressed and independent of the terminal test.\n'
      'Playback source tools/crossflight.mjs. Local frame +Z aims away from the aft bay, +Y up.\n'
      'Operating envelope -38 to +50 deg yaw, ±10 deg pitch. Nominal pupil 1280 mm.\n')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Crosslink.blend'),compress=True)
    print('SAVED',len(s.objects),len(s.timeline_markers),s.camera.name,flush=True)
