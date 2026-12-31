"""CUPOLA / Blender source. Every exposure, camera and rotating knob is
driven by the real flight simulation. Render without a Python driver."""
from limen_take import *
from palisade_take import station,surfacing
import os

def surface():
    # Object-space machining texture stays put on independently moving controls.
    for m in bpy.data.materials:
        if not m.name.startswith('Skiff |') or not m.use_nodes:continue
        if 'telltale' in m.name or 'scale' in m.name:continue
        g=m.node_tree
        bs=g.nodes.get('Principled BSDF')
        if not bs:continue
        uv=g.nodes.new('ShaderNodeTexCoord');uv.location=(-1360,75)
        brushed=any(x in m.name for x in ('handrail','nickel','fastener'))
        weave=any(x in m.name for x in ('woven','fabric'))
        stretch=g.nodes.new('ShaderNodeVectorMath');stretch.location=(-1110,75)
        stretch.operation='MULTIPLY'
        stretch.inputs[1].default_value=(.073,1,1) if brushed else (1.,1.,1.)
        g.links.new(uv.outputs['Object'],stretch.inputs[0])
        noise=g.nodes.new('ShaderNodeTexNoise');noise.location=(-839,63)
        noise.inputs['Scale'].default_value=1200 if brushed else 804
        noise.inputs['Detail'].default_value=1.6
        g.links.new(stretch.outputs[0],noise.inputs['Vector'])
        nr=noise.outputs['Fac']
        if weave:
            comb=g.nodes.new('ShaderNodeTexChecker');comb.location=(-845,-268)
            comb.inputs['Scale'].default_value=410
            g.links.new(uv.outputs['Object'],comb.inputs['Vector'])
            nr=comb.outputs['Fac']
        adj=g.nodes.new('ShaderNodeMath');adj.location=(-482,204);adj.operation='MULTIPLY_ADD'
        adj.inputs[1].default_value=.17
        adj.inputs[2].default_value=max(0,bs.inputs['Roughness'].default_value-.074)
        g.links.new(noise.outputs['Fac'],adj.inputs[0])
        g.links.new(adj.outputs[0],bs.inputs['Roughness'])
        bump=g.nodes.new('ShaderNodeBump');bump.location=(-461,-101)
        bump.inputs['Distance'].default_value=.00018 if weave else .000065
        bump.inputs['Strength'].default_value=.352 if not brushed else .166
        g.links.new(nr,bump.inputs['Height']);g.links.new(bump.outputs['Normal'],bs.inputs['Normal'])

def mfd(work,part,index,d):
    # An atlas is self-contained after packing and supports arbitrary seeks.
    cols,rows=d['columns'],d['rows']
    image=bpy.data.images.load(str(work/('mfd-%d.png'%index)))
    image.name='CUPOLA · %s  /  6 Hz'%part.name[6:];image.pack()
    m=mat('CRT | '+part.name[6:],'11161b',.06,.211)
    g=m.node_tree;bs=g.nodes.get('Principled BSDF')
    uv=g.nodes.new('ShaderNodeTexCoord');uv.location=(-1152,80)
    tile=g.nodes.new('ShaderNodeVectorMath');tile.operation='MULTIPLY_ADD';tile.location=(-921,87)
    tile.inputs[1].default_value=(1/cols,1/rows,1)
    g.links.new(uv.outputs['UV'],tile.inputs[0])
    tex=g.nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-565,125)
    tex.interpolation='Linear';tex.extension='EXTEND'
    g.links.new(tile.outputs[0],tex.inputs['Vector'])
    g.links.new(tex.outputs['Color'],bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value=2.1
    bs.inputs['Specular IOR Level'].default_value=.189
    for j in range(cols*rows):
        tile.inputs[2].default_value=((j%cols)/cols,1-(j//cols+1)/rows,0)
        tile.inputs[2].keyframe_insert('default_value',frame=j*4+1)
    for c in curves(g):
        for p in c.keyframe_points:p.interpolation='CONSTANT'
        c.update()
    part.data.materials[0]=m

def shade(body,seat):
    p=Geo('Smoked visor')
    p.p.v=[cv(a) for a in [(-1.125,-1,0),(1.125,-1,0),(1.125,0,0),(-1.125,0,0)]]
    m=bpy.data.materials.new('UV filter | 14% transmission')
    m.use_nodes=True;g=m.node_tree
    g.nodes.remove(g.nodes.get('Principled BSDF'))
    panel=g.nodes.new('ShaderNodeBsdfTransparent')
    panel.inputs[0].default_value=(.126,.163,.177,1)
    g.links.new(panel.outputs[0],g.nodes.get('Material Output').inputs['Surface'])
    p.p.face((0,1,2,3),m)
    lens=p.end();lens.parent=body;lens.location=cv((0,seat['centres']['CupolaBeam'][1],seat['glass']))
    return lens

def rail(s,basis,plan):
    collection('09  /  Pilot lenses')
    cams={}
    for v in plan:
        key=v['camera'];f=v['frame']
        if key not in cams:
            name='%02d · %s'%(key+1,v['title'])
            cam=obj(name,bpy.data.cameras.new(name),basis)
            cam.rotation_mode='QUATERNION'
            cam.data.clip_start=.006;cam.data.clip_end=2300000.
            cam.data.lens=10.125/math.tan(math.radians(v['fov']/2))
            cam.data.dof.use_dof=key in (1,2,3)
            cam.data.dof.aperture_fstop=9 if key>1 else 7.1
            cam.data.dof.aperture_blades=9
            cams[key]=cam
            s.timeline_markers.new(name,frame=f).camera=cam
        cam=cams[key]
        pt,aim,up=map(cv,(v['pos'],v['look'],v['up']))
        delta=(aim-pt).normalized()
        right=delta.cross(up).normalized()
        rot=M((right,right.cross(delta).normalized(),-delta)).transposed().to_quaternion()
        if rot.dot(cam.rotation_quaternion)<0:rot.negate()
        cam.rotation_quaternion=rot;cam.location=pt
        for attr in ('location','rotation_quaternion'):cam.keyframe_insert(attr,frame=f)
        cam.data.dof.focus_distance={1:.47,2:.345,3:.407}.get(key,45.)
    for c in cams.values():linear(c)
    s.camera=cams[6]
def make(root,decks,seat):
    work=Path(os.getenv('UMBRA_WORK',str(root/'work/cupola')))
    out=Path(os.getenv('UMBRA_STUDIO',str(root/'outputs/Studio')))
    out.mkdir(parents=True,exist_ok=True)
    d=json.loads((work/'seat.json').read_text('utf8'))
    assert d['seat']==json.loads(json.dumps(seat)),'Update the native seat trajectory'
    plan=d['plan'];assert len(plan)==720
    s,basis,studio=planet(root,plan,'Cupola','orbit datum',580)
    station(root,studio,basis,plan)
    surfacing(root);surface()
    collection('07  /  Skiff')
    body=obj('Skiff · pressure port',None,basis)
    stand={p.name:p for p in decks}
    for o in decks:o.parent=body
    for name,at in seat['centres'].items():stand[name].location=cv(at)
    roller=stand['CupolaRoller'];beam=stand['CupolaBeam']
    visor=shade(body,seat)
    for v in plan:
        f=v['frame'];k=v['filter']
        tr(body,v['body'],f)
        beam.location=cv(seat['centres']['CupolaBeam'])-V((0,0,seat['travel']*k))
        beam.keyframe_insert('location',frame=f)
        roller.rotation_euler.x=k*seat['travel']/.029
        roller.keyframe_insert('rotation_euler',frame=f)
        visor.scale.z=max(.00005,seat['travel']*k)
        visor.keyframe_insert('scale',frame=f)
    for o in [body,beam,roller,visor]:linear(o)
    axis=rx(seat['pitch'])
    def panel(x,y,z):return cv(V(seat['panel'])+axis@V((x,y,z)))
    for j,n in enumerate(['Energy','Orbit','Flight']):
        face=stand['Cupola'+n]
        x,y,w,h=seat['screens'][j]
        face.location=panel(x,y,seat['face'])
        face.rotation_mode='QUATERNION';face.rotation_quaternion=cq(axis)
        mfd(work,face,j,d)
    for j,(name,(x,y,z)) in enumerate(seat['knobs'].items()):
        for a,side in enumerate(sides):
            k=stand[name] if not a else obj(name+'_R',stand[name].data,body)
            k.location=panel(side*x,y,z)
            k.rotation_mode='QUATERNION'
            for v in plan:
                val=v['knobs'][2*j+a]
                q=cq(axis@rz(2.15-4.3*val))
                if q.dot(k.rotation_quaternion)<0:q.negate()
                k.rotation_quaternion=q;k.keyframe_insert('rotation_quaternion',frame=v['frame'])
            linear(k)
    collection('08  /  On-board lighting')
    for args in [
      ('Overhead',(-.12,.482,.876),(0,-.156,.056),(1.,.852,.749),7.68,1.08,.193),
      ('Starboard',(.934,-.087,.521),(.128,.101,.08),(.96,.611,.422),3.93,.066,.741),
      ('Port',(-.934,.071,.553),(-.164,-.068,.077),(.434,.675,.963),4.52,.067,.771),
      ('Deck return',(.08,-.459,.841),(.0,.203,.061),(.566,.714,.942),2.38,1.255,.178)
    ]:light(args[0],body,*args[1:])
    lamp=light('Solar return',basis,(24,17,48),(0,0,15),(1,.822,.684),1.5,12,16)
    lamp.data.type='SUN';lamp.data.angle=.124
    for p in plan[::4]+[plan[-1]]:
        lamp.data.energy=.325+p['disc']*1.51;lamp.data.keyframe_insert('energy',frame=p['frame'])
    linear(lamp.data)
    rail(s,basis,plan)
    publish(s,out,'Cupola',580,
      '地影 35 · 观测舱。第 580 帧为主机位，1–720 帧，24 fps。三块液晶屏使用嵌入式 6 Hz 遥测图集。\n'
      'Flight deck · CUPOLA. Local pressure port datum, 1.20 m nominal eye distance.\n'
      'The three emissive glass textures are frames of the replayed restart exercise.\n'
      'Camera, control knobs, roller and shade follow the 24 Hz game track. No external files required.\n')
