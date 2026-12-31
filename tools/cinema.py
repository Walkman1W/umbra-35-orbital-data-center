"""Create an editable Cycles interpretation of the First Light game rail.
Use a new process. This file never operates on an artist's open project.
blender -b --factory-startup --python-exit-code 1 --python tools/cinema.py
"""
import bpy, json, math, sys, os
import numpy as np
from mathutils import Vector as V, Matrix as M, Quaternion as Q
from math import sin, cos, pi, tau, tan, radians, acos
from pathlib import Path
R=Path(__file__).resolve().parents[1]
OUT=R/'outputs'/'Studio'
CACHE=R/'work'/'cinema'
if bpy.data.filepath:raise RuntimeError('Use --factory-startup')
bpy.ops.wm.open_mainfile(filepath=str(OUT/'UMBRA-35-FirstLight.blend'))
s=bpy.context.scene
patrol='--patrol' in sys.argv
if patrol:
    sys.path.insert(0,str(R/'tools'))
    import patrol as mechanics
s.name='UMBRA 35   /   '+('Dawn Patrol' if patrol else 'First Light')
s.unit_settings.system='METRIC'
guide=json.loads((CACHE/('patrol.json' if patrol else 'guide.json')).read_text('utf8'))
take=guide['frames']
ctx=guide['halo']
assert len(take)==(1440 if patrol else 720)
shots=[row[:3] for row in guide['cuts']] if patrol else [('Airlock',1,138),('Processing cassettes',139,294),('First light',295,720)]
frame_keys={n for k,a,b in shots for n in (a,b)} if patrol else {1,720}
up,north,east=map(V,(ctx['up'],ctx['north'],ctx['east']))
origin=V((0,ctx['nose'],0))
def collect(k):
    c=bpy.data.collections.new(k)
    s.collection.children.link(c)
    return c
def make(k,d,c,p=(0,0,0)):
    o=bpy.data.objects.new(k,d)
    c.objects.link(o)
    o.location=p
    if not d:o.empty_display_size=.167
    return o
def assoc(o,c):
    for col in list(o.users_collection):col.objects.unlink(o)
    c.objects.link(o)
def key(o,f,*fields):
    for k in fields:o.keyframe_insert(data_path=k,frame=f)
def point(o,p):
    o.rotation_mode='QUATERNION'
    o.rotation_quaternion=(V(p)-o.location).to_track_quat('-Z','Y')
def anim(seq):
    for f,v in enumerate(seq):yield f+1,v
def image(file,name):
    im=bpy.data.images.load(str(file))
    im.name=name
    im.pack()
    im.filepath='//media/'+file.name
    return im
def N(g,kind,x,y,label=''):
    n=g.nodes.new(kind)
    n.location=(x,y)
    if label:
        n.name=label;n.label=label
    return n
def connect(g,value,socket):
    if isinstance(value,bpy.types.NodeSocket):g.links.new(value,socket)
    else:socket.default_value=value
def material(name):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    g=mat.node_tree;g.nodes.clear()
    out=N(g,'ShaderNodeOutputMaterial',750,0)
    return mat,g,out.inputs['Surface']
def shader(name,add=False):
    mat,g,surf=material(name)
    mat.cycles.emission_sampling='NONE'
    em=N(g,'ShaderNodeEmission',228,31,'Radiance')
    if add:
        other=N(g,'ShaderNodeBsdfTransparent',211,-138)
        plus=N(g,'ShaderNodeAddShader',467,44)
        connect(g,other.outputs[0],plus.inputs[0])
        connect(g,em.outputs[0],plus.inputs[1])
        connect(g,plus.outputs[0],surf)
    else:connect(g,em.outputs[0],surf)
    return mat,g,em
def calc(g,op,a,b,x,y,limit=False):
    v=N(g,'ShaderNodeMath',x,y);v.operation=op;v.use_clamp=limit
    connect(g,a,v.inputs[0]);connect(g,b,v.inputs[1])
    return v.outputs[0]
def dot(g,a,b,x,y):
    n=N(g,'ShaderNodeVectorMath',x,y);n.operation='DOT_PRODUCT'
    connect(g,a,n.inputs[0]);connect(g,b,n.inputs[1])
    return n.outputs['Value']
def blend(g,op,a,b,t,x,y):
    n=N(g,'ShaderNodeMixRGB',x,y);n.blend_type=op
    for q,v in enumerate((t,a,b)):connect(g,v,n.inputs[q])
    return n.outputs[0]
def grad(g,v,stops,x,y,label=''):
    n=N(g,'ShaderNodeValToRGB',x,y,label);connect(g,v,n.inputs[0])
    cr=n.color_ramp
    for i,(u,color) in enumerate(stops):
        e=cr.elements[i] if i<2 else cr.elements.new(u)
        e.position=u;e.color=(*color,1)
    return n.outputs[0]
def textured(g,im,x,y,mapping=None,extend='EXTEND'):
    n=N(g,'ShaderNodeTexImage',x,y,im.name);n.image=im;n.extension=extend
    if mapping:connect(g,mapping,n.inputs[0])
    return n.outputs['Color']
def animated(socket,fn,step=8):
    for f,v in anim(take):
        if f in frame_keys or f%step==0:
            socket.default_value=fn(v)
            key(socket,f,'default_value')
def stage_light(name,p,c,energy,type='SUN',size=.025):
    data=bpy.data.lights.new(name,type)
    data.color=c;data.energy=energy
    o=make(name,data,illum,p)
    if type=='SUN':data.angle=size;point(o,(0,0,0))
    if type=='POINT':data.shadow_soft_size=size
    return o

body=s.collection.children[0];body.name='01   /   Dock and pressure spine'
sunw=collect('02   /   Solar blankets and drums')
fins=collect('03   /   Radiators and hinges')
comms=collect('04   /   Optical terminals')
earth=collect('05   /   Planet and atmosphere')
illum=collect('06   /   Lighting')
cameras=collect('07   /   First Light tracking shots')
stills=collect('08   /   Seven inspection cameras')
for o in list(s.objects):
    if o.type in ('LIGHT','CAMERA'):bpy.data.objects.remove(o,do_unlink=True)
    elif o.name.startswith(('Array','Drum','Radiator')):
        o.animation_data_clear()
        if patrol and o.name.startswith('Array'):o.hide_render=True;o.hide_viewport=True
        assoc(o,fins if 'Radiator' in o.name else sunw)
        index=int(o.name[-2:])-1
        field='shade' if 'Radiator' in o.name else 'port' if index%2==1 else 'tilt'
        o['hinge']=field
        o.rotation_mode='QUATERNION'
        for f,pose in anim(take):
            if not patrol and f not in frame_keys and f%18:continue
            tilt=pose[field]*(-1 if field=='shade' and index%2 else 1)
            o.rotation_quaternion=Q((0,1,0),-tilt)@Q((0,0,1),pi if field=='port' else 0)
            key(o,f,'rotation_quaternion')
    elif o.name.startswith('FinTip'):assoc(o,fins)
assert len(sunw.objects)==28 and len(fins.objects)==24
# Sculpted flight hardware uses the original positions and millimetre
# details. Import mesh datablocks only, completely independent of the bench.
with bpy.data.libraries.load(str(OUT/'UMBRA-35-Flight.blend'),link=False) as (available,local):
    local.meshes=[name for name in available.meshes if name in ('OpticBody | geometry','OpticFork | geometry')]
meshset={m.name.split(' |')[0]:m for m in local.meshes}
for k,loc in enumerate(guide['bearings']):
    i='AB'[k]
    base=make(i+' | Azimuth',None,comms,loc)
    fork=make(i+' | Azimuth bearing',meshset['OpticFork'],comms);fork.parent=base
    pitch=make(i+' | Elevation',None,comms,(0,.063,0));pitch.parent=base
    lens=make(i+' | Multicoated objective',meshset['OpticBody'],comms,(0,-.063,0));lens.parent=pitch
    for f,t in anim(take):
        if f not in frame_keys and f%(1 if patrol else 4):continue
        yaw,angle=t['heads'][k]
        base.rotation_euler.z=yaw;pitch.rotation_euler.x=angle
        key(base,f,'rotation_euler');key(pitch,f,'rotation_euler')

# Atlas geometry is identical to the web app, including all sixteen radial labels.
A=guide['shape']
faces=np.array(A['indices']).reshape(-1,3)
mk=bpy.data.meshes.new('Transfer stencils')
mk.from_pydata(A['pos'],[],faces.tolist());mk.update()
mark=make('U35 | Stencils, bay names and access codes',mk,body)
mark.visible_shadow=False
mk.uv_layers.new(name='Flight deck').data.foreach_set('uv',np.array(A['uv'],dtype=np.float32).reshape(-1,2)[faces].ravel())
decal,g,out=material('Decal | screen print')
tex=N(g,'ShaderNodeTexImage',-676,24,'Original deck index')
tex.image=image(CACHE/'stencils.png','U35 | Marking atlas')
ink=N(g,'ShaderNodeBsdfPrincipled',-273,181)
ink.inputs['Roughness'].default_value=.59
connect(g,tex.outputs[0],ink.inputs[0])
cut=N(g,'ShaderNodeBsdfTransparent',-185,371)
mix=N(g,'ShaderNodeMixShader',267,0)
connect(g,tex.outputs[1],mix.inputs[0]);connect(g,cut.outputs[0],mix.inputs[1])
connect(g,ink.outputs[0],mix.inputs[2]);connect(g,mix.outputs[0],out)
mk.materials.append(decal)

# Grid pitch is fixed to the physical 18.2 m by 6 m leaf.
wafer=image(CACHE/'wafer.png','U35 | 72 by 24 bifacial cells')
m=bpy.data.materials['Helios silicon']
g=m.node_tree
bs=g.nodes.get('Principled BSDF')
coord=N(g,'ShaderNodeTexCoord',-1270,31,'Local strip frame')
scale=N(g,'ShaderNodeVectorMath',-1032,21,'Fixed cell spacing');scale.operation='MULTIPLY_ADD'
connect(g,coord.outputs['Object'],scale.inputs[0])
scale.inputs[1].default_value=(1/18.2,1/6,0)
scale.inputs[2].default_value=(0,.5,0)
cell=textured(g,wafer,-799,6,scale.outputs[0])
connect(g,cell,bs.inputs[0])
bs.inputs['Metallic'].default_value=.336
bs.inputs['Roughness'].default_value=.376
bs.inputs['Coat Weight'].default_value=.049
bs.inputs['Coat Roughness'].default_value=.272
connect(g,cell,bs.inputs['Emission Color'])
bs.inputs['Emission Strength'].default_value=.168
bs.inputs['Specular IOR Level'].default_value=.147
bump=N(g,'ShaderNodeBump',-392,-337,'Protective coverglass')
bump.inputs['Strength'].default_value=.105;bump.inputs['Distance'].default_value=.0024
connect(g,cell,bump.inputs['Height']);connect(g,bump.outputs[0],bs.inputs['Normal'])
# Grazing-angle reflections from the large blue return light used to
# make the whole port array white. Use a low-reflection coverglass over
# textured diffuse silicon with a narrow articulated glint.
silicon=N(g,'ShaderNodeBsdfDiffuse',-89,-641,'Silicon under AR coating')
connect(g,cell,silicon.inputs[0])
silicon.inputs['Roughness'].default_value=.46
connect(g,bump.outputs[0],silicon.inputs['Normal'])
coated=N(g,'ShaderNodeMixShader',236,96,'Multiple layer composite')
coated.inputs[0].default_value=.087
connect(g,silicon.outputs[0],coated.inputs[1])
connect(g,bs.outputs[0],coated.inputs[2])
# The broad light is polarised and only the glass grid catches the
# sharp solar streak near the forward direction.
def planar(g,v,x,y):
    mask=N(g,'ShaderNodeVectorMath',x,y);mask.operation='MULTIPLY'
    mask.inputs[1].default_value=(1.,1.,0.)
    connect(g,v,mask.inputs[0])
    normal=N(g,'ShaderNodeVectorMath',x+203,y);normal.operation='NORMALIZE'
    connect(g,mask.outputs[0],normal.inputs[0])
    return normal.outputs[0]
view=N(g,'ShaderNodeNewGeometry',-1619,-1056,'Eye direction')
axis=N(g,'ShaderNodeCombineXYZ',-1613,-1387,'Sun direction')
for j in range(3):animated(axis.inputs[j],lambda t:-t['sun'][j],24)
track=dot(g,planar(g,view.outputs['Incoming'],-1399,-1050),planar(g,axis.outputs[0],-1399,-1371),-938,-1104)
strip=grad(g,track,[(.989,(0.,0.,0.)),(.997,(.006,.002,.001)),(.9992,(.055,.021,.005)),(.9998,(.132,.049,.006)),(1.,(.244,.09,.01))],-724,-1115,'Forward glimmer')
streak=blend(g,'MULTIPLY',cell,(5.8,3.1,1.8,1),1,-505,-894)
streak=blend(g,'MULTIPLY',strip,streak,1,-296,-961)
wash=blend(g,'ADD',streak, (.003,.005,.029,1),1,-72,-1011)
composite=blend(g,'ADD',wash,cell,.317,145,-907)
light=N(g,'ShaderNodeEmission',389,-331,'Cell response')
connect(g,composite,light.inputs[0])
animated(light.inputs[1],lambda t:.247+.753*t['lit'])
finish=N(g,'ShaderNodeAddShader',662,46,'Coverglass, silicon and grid')
connect(g,coated.outputs[0],finish.inputs[0]);connect(g,light.outputs[0],finish.inputs[1])
sink=next(n for n in g.nodes if n.type=='OUTPUT_MATERIAL')
sink.location=(930,74)
connect(g,finish.outputs[0],sink.inputs['Surface'])
m.cycles.emission_sampling='NONE'
for m in bpy.data.materials:
    if not m.use_nodes:continue
    g=m.node_tree;b=g.nodes.get('Principled BSDF')
    if not b:continue
    if m.name.startswith('Objective'):
        b.inputs['Metallic'].default_value=.71;b.inputs['Roughness'].default_value=.042
        b.inputs['Coat Weight'].default_value=.644;b.inputs['Coat Roughness'].default_value=.019
    if m.name.startswith(('Marker','Dock amber','Work light')):
        b.inputs['Emission Strength'].default_value={'Marker':4,'Work light':5,'Dock amber':6.9}.get(m.name.split('.')[0],4.)
        m.cycles.emission_sampling='NONE'
    if m.name.startswith(('Ti |','Steel |','Kapton','Ceramic |','Pearl','Frost','Lock jaw','Anodized','Harness')):
        uv=N(g,'ShaderNodeTexCoord',-1080,72)
        noise=N(g,'ShaderNodeTexNoise',-831,57,'Brushed, machined surface')
        noise.inputs['Scale'].default_value=63 if 'Kapton' in m.name else 142
        noise.inputs['Detail'].default_value=2.4
        connect(g,uv.outputs['Object'],noise.inputs[0])
        bump=N(g,'ShaderNodeBump',-376,-197)
        bump.inputs['Strength'].default_value=.29 if 'Kapton' in m.name else .142
        bump.inputs['Distance'].default_value=.0055 if 'Kapton' in m.name else .00084
        connect(g,noise.outputs['Fac'],bump.inputs['Height']);connect(g,bump.outputs[0],b.inputs['Normal'])
        rough=b.inputs['Roughness'].default_value
        gloss=calc(g,'MULTIPLY',noise.outputs['Fac'],.235,-573,185)
        connect(g,calc(g,'ADD',gloss,rough-.107,-324,178),b.inputs['Roughness'])
if patrol:mechanics.build(globals())
print('Flight rig ready',len(s.objects),flush=True)

# 1:10 scale background. Keep the actual 1.067 radius ratio and the local
# east, north and zenith frame of the game on a single geographic grid.
radius=637100.
lat0,lon0=radians(15.25),radians(117.72)
def planet_mesh():
    L=720;K=360
    u,v=np.meshgrid(np.linspace(0.,1.,L+1),np.linspace(0.,1.,K+1))
    u=u.ravel();v=v.ravel()
    uv=np.stack((u,v),-1).astype('f4')
    phi=(v-.5)*pi;theta=(u-.5)*tau-lon0
    xyz=np.stack((np.sin(theta)*np.cos(phi),np.cos(theta)*np.cos(phi),np.sin(phi)),-1)
    basis=np.array([tuple(east),tuple(up*cos(lat0)-north*sin(lat0)),tuple(north*cos(lat0)+up*sin(lat0))])
    pts=(xyz@basis).astype('f4')
    base=np.arange((L+1)*(K+1),dtype='i4').reshape(K+1,L+1)[:-1,:-1].ravel()
    face=np.stack((base,base+1,base+L+2,base+L+1),-1)
    mesh=bpy.data.meshes.new('Geographic grid | 0.5 degree')
    mesh.vertices.add(len(pts))
    mesh.vertices.foreach_set('co',pts.ravel())
    mesh.loops.add(face.size)
    mesh.loops.foreach_set('vertex_index',face.ravel())
    mesh.polygons.add(len(face))
    mesh.polygons.foreach_set('loop_start',np.arange(0,face.size,4,dtype='i4'))
    mesh.polygons.foreach_set('use_smooth',np.ones(len(face),dtype='bool'))
    mesh.update(calc_edges=True)
    mesh.uv_layers.new(name='EPSG4326').data.foreach_set('uv',uv[face].ravel())
    return mesh
sphere=planet_mesh()
images={k:image(R/'public'/'earth'/(k+'.jpg'),'GIBS | '+k) for k in ['world','lights','day','night','weather']}
def shell(name,length,mat):
    o=make(name,sphere,earth,origin-up*(radius*ctx['orbitRadius']))
    o.scale=(length,)*3
    if not sphere.materials:sphere.materials.append(mat)
    o.material_slots[0].link='OBJECT'
    o.material_slots[0].material=mat
    o.visible_shadow=False
    o.visible_diffuse=False
    o.display_type='WIRE'
    o.rotation_mode='QUATERNION'
    for f,fr in anim(take):
        if patrol:
            if f not in frame_keys and f%3:continue
            ref=M((east,up*cos(lat0)-north*sin(lat0),north*cos(lat0)+up*sin(lat0))).transposed()
            loc,rot=mechanics.bearing(fr,origin,radius,ctx['orbitRadius'],ref,lat0,lon0)
            if o.rotation_quaternion.dot(rot)<0:rot.negate()
            o.location,o.rotation_quaternion=loc,rot
            key(o,f,'location','rotation_quaternion')
            continue
        if f not in [1,720] and f%30:continue
        secs=(fr['phase']-.56)*30
        o.rotation_quaternion=Q(east,secs*radians(.034))@Q(north*cos(lat0)+up*sin(lat0),-secs*radians(.058))
        key(o,f,'rotation_quaternion')
    return o
def sun_dir(g,x,y):
    node=N(g,'ShaderNodeCombineXYZ',x,y,'Moving solar vector')
    for i in range(3):animated(node.inputs[i],lambda v:v['sun'][i],4 if patrol else 24)
    return node.outputs[0]
def angle(g,x,y):
    geom=N(g,'ShaderNodeNewGeometry',x,y,'View and normal')
    mu=dot(g,geom.outputs['Normal'],geom.outputs['Incoming'],x+209,y)
    return mu,geom
def local_uv(g,x,y):
    uv=N(g,'ShaderNodeTexCoord',x,y,'Equirectangular')
    zone=N(g,'ShaderNodeVectorMath',x+196,y,'Pacific window')
    zone.operation='MULTIPLY_ADD'
    connect(g,uv.outputs['UV'],zone.inputs[0])
    zone.inputs[1].default_value=(360/56,180/35,0)
    zone.inputs[2].default_value=(-279/56,-102/35,0)
    return zone.outputs[0]
def regional(g,vec,x,y):
    shift=N(g,'ShaderNodeVectorMath',x,y);shift.operation='SUBTRACT'
    connect(g,vec,shift.inputs[0]);shift.inputs[1].default_value=(.5,.5,0)
    absolute=N(g,'ShaderNodeVectorMath',x+194,y);absolute.operation='ABSOLUTE'
    connect(g,shift.outputs[0],absolute.inputs[0])
    axes=N(g,'ShaderNodeSeparateXYZ',x+390,y)
    connect(g,absolute.outputs[0],axes.inputs[0])
    extent=calc(g,'MAXIMUM',axes.outputs[0],axes.outputs[1],x+566,y)
    return grad(g,extent,[(.412,(1,1,1)),(.493,(0,0,0))],x+763,y,'Feather coast')
def value_track(g,func,x,y,label):
    n=N(g,'ShaderNodeValue',x,y,label)
    animated(n.outputs[0],func)
    return n.outputs[0]
def glint_path(g,geo,x,y):
    # Forward reflection near the warm limb. Geometric azimuth falls off
    # faster than elevation. A cloudy surface scatters a broader path.
    ray=geo.outputs['Incoming']
    axis=V(take[403]['sun']).cross(up).normalized()
    if patrol:
        node=N(g,'ShaderNodeCombineXYZ',x,y-415,'Specular azimuth')
        for i in range(3):animated(node.inputs[i],lambda v:V(v['sun']).cross(V(v['up'])).normalized()[i],4)
        axis=node.outputs[0]
    else:axis=tuple(axis)
    along=calc(g,'MULTIPLY',dot(g,ray,sun_dir(g,x,y),x+184,y),-1,x+383,y)
    spot=grad(g,along,[(.89,(0,0,0)),(.943,(.074,.074,.074)),(.982,(.298,.298,.298)),(1,(1,1,1))],x+598,y)
    cross=calc(g,'ABSOLUTE',dot(g,ray,axis,x+184,y-255),0,x+384,y-255)
    beam=grad(g,cross,[(.0,(1,1,1)),(.013,(.843,.843,.843)),(.042,(.335,.335,.335)),(.121,(.055,.055,.055)),(.26,(0,0,0))],x+598,y-255)
    prism=calc(g,'MULTIPLY',spot,beam,x+920,y)
    gain=value_track(g,lambda t:.037+.963*t['lit'],x+912,y-250,'Solar emergence')
    return calc(g,'MULTIPLY',prism,gain,x+1150,y)
def solar_zone(g,geo,x,y):
    light=sun_dir(g,x,y)
    z=dot(g,geo.outputs['Normal'],light,x+209,y)
    return calc(g,'ADD',z,.5,x+414,y)
def facing(g,geo,x,y):
    return calc(g,'SUBTRACT',1.,geo.outputs['Backfacing'],x,y)
land,g,lamp=shader('Earth | blue and black marble')
mu,geo=angle(g,-2420,-710)
uv=local_uv(g,-2980,872)
mask=regional(g,uv,-2564,1103)
world=textured(g,images['world'],-2267,594)
map1=textured(g,images['day'],-2250,882,uv)
ground=blend(g,'MIX',world,map1,mask,-1551,729)
glow=textured(g,images['lights'],-2240,82)
cities=textured(g,images['night'],-2240,355,uv)
lights=blend(g,'MIX',glow,cities,mask,-1551,333)
z=solar_zone(g,geo,-2311,-299)
daylight=grad(g,z,[(.32,(0.,0.,0.)),(.445,(.26,.26,.26)),(.529,(1.,1.,1.))],-1690,-268,'Twilight band')
grazing=grad(g,mu,[(.0,(.45,1.4,2.1)),(.009,(.158,.411,.83)),(.041,(.018,.078,.19)),(.144,(.003,.017,.046)),(.33,(.001,.004,.011))],-1454,-659,'Dense horizon')
road=grad(g,lights,[(0,(0,0,0)),(.024,(.007,.002,.0004)),(.112,(.279,.133,.025)),(.515,(1.05,.418,.076)),(1.,(4.81,2.64,.811))],-1293,275,'Local light sources')
sea=blend(g,'MULTIPLY',ground,(.079,.187,.351,1),1,-1230,724)
sea=blend(g,'ADD',sea,(.004,.033,.083,1),1,-990,708)
dark=blend(g,'ADD',road,(.0008,.0034,.0102,1),1,-933,344)
basecol=blend(g,'MIX',dark,sea,daylight,-693,495)
surface=blend(g,'ADD',basecol,grazing,1,-282,287)
sun_glint=glint_path(g,geo,-2154,-1135)
# Broken reflection, with finer wind-driven ripples beneath swells.
seas=N(g,'ShaderNodeTexNoise',-1211,-1574,'Sea state | long swell')
seas.inputs['Scale'].default_value=283.
seas.inputs['Detail'].default_value=5.4;seas.inputs['Roughness'].default_value=.69
connect(g,uv,seas.inputs[0])
foam=N(g,'ShaderNodeTexNoise',-1211,-1984,'Short wind waves')
foam.inputs['Scale'].default_value=2516.
foam.inputs['Detail'].default_value=2.2
connect(g,uv,foam.inputs[0])
grade=calc(g,'ADD',calc(g,'MULTIPLY',seas.outputs[0],.682,-954,-1574),calc(g,'MULTIPLY',foam.outputs[0],.318,-954,-1977),-739,-1673)
ocean=grad(g,grade,[(.25,(.014,.006,.002)),(.417,(.059,.029,.012)),(.495,(.175,.07,.014)),(.558,(.429,.156,.019)),(.617,(1.736,.714,.096)),(.721,(5.27,2.88,.54)),(.84,(9.68,5.1,1.45))],-485,-1575,'Dawn on moving water')
sheen=blend(g,'ADD',surface,ocean,sun_glint,24,284)
connect(g,sheen,lamp.inputs[0])
animated(lamp.inputs['Strength'],lambda t:.717+.339*t['phase'])
terra=shell('Earth surface | NASA GIBS',radius,land)
# Cloud tops are on their own sphere. Contrast against a shifted luminance
# sample and procedural details create relief on the side facing the light.
clouds,g,lamp=shader('Troposphere | 7 km')
out=next(n for n in g.nodes if n.type=='OUTPUT_MATERIAL')
mu,geo=angle(g,-2810,-521)
z=solar_zone(g,geo,-2678,-962)
uv=local_uv(g,-3160,835)
bank=textured(g,images['weather'],-2440,836,uv,'MIRROR')
uplight=N(g,'ShaderNodeVectorMath',-2676,510,'Sunward offset');uplight.operation='ADD'
connect(g,uv,uplight.inputs[0]);uplight.inputs[1].default_value=(.0011,.00236,0)
tower=textured(g,images['weather'],-2440,493,uplight.outputs[0],'MIRROR')
if patrol:
    cloudy=image(R/'public'/'earth'/'clouds.jpg','Blue Marble | Global cloud and ice')
    global_uv=N(g,'ShaderNodeTexCoord',-3298,2021,'Global weather').outputs['UV']
    full=textured(g,cloudy,-2680,2077,global_uv,'REPEAT')
    shifted=N(g,'ShaderNodeVectorMath',-2942,1617,'Cloud / incidence');shifted.operation='ADD'
    connect(g,global_uv,shifted.inputs[0]);shifted.inputs[1].default_value=(.000176,.000441,0)
    other=textured(g,cloudy,-2680,1564,shifted.outputs[0],'REPEAT')
    cov=regional(g,uv,-3639,2733)
    bank=blend(g,'MIX',calc(g,'ADD',calc(g,'MULTIPLY',full,.89,-2413,2076),.13,-2209,2076),bank,cov,-2053,2011)
    tower=blend(g,'MIX',calc(g,'ADD',calc(g,'MULTIPLY',other,.89,-2413,1684),.13,-2209,1684),tower,cov,-2053,1570)
noise=N(g,'ShaderNodeTexNoise',-2400,63,'Cloud wisps')
noise.inputs['Scale'].default_value=688
noise.inputs['Detail'].default_value=3.3;noise.inputs['Roughness'].default_value=.69
connect(g,uv,noise.inputs[0])
variation=calc(g,'SUBTRACT',noise.outputs['Fac'],.5,-2170,-56)
shadow=calc(g,'SUBTRACT',bank,tower,-2120,465)
detail=calc(g,'MULTIPLY',shadow,1.59,-1880,492)
roughness=calc(g,'MULTIPLY',variation,1.1,-1872,56)
height=calc(g,'ADD',detail,roughness,-1660,274)
h=calc(g,'ADD',height,.6,-1450,266)
h=calc(g,'MAXIMUM',.22,h,-1210,267)
amount=grad(g,bank,[(0.,(0,0,0)),(.013,(0,0,0)),(.067,(.149,.149,.149)),(.317,(.657,.657,.657)),(.77,(.949,.949,.949))],-1841,827,'Cloud cover')
cloudtone=grad(g,z,[(.18,(.036,.078,.137)),(.35,(.065,.127,.217)),(.413,(.126,.21,.32)),(.476,(.448,.395,.396)),(.508,(.923,.627,.371)),(.54,(.814,.853,.899))],-1702,-837,'Dawn on cloud tops')
air=grad(g,mu,[(.0,(.093,.41,1.1)),(.031,(.043,.117,.242)),(.189,(0,0,0))],-1544,-467,'Aerial perspective')
tone=blend(g,'MULTIPLY',cloudtone,h,1,-891,106)
tone=blend(g,'ADD',tone,air,1,-477,112)
sun_glint=glint_path(g,geo,-2678,-1404)
lit_tops=calc(g,'MULTIPLY',sun_glint,calc(g,'MAXIMUM',height,0,-970,-501),-695,-438)
flash=blend(g,'ADD',tone,(9.01,3.167,.41,1),lit_tops,-216,216)
connect(g,flash,lamp.inputs[0])
animated(lamp.inputs['Strength'],lambda t:.482+.29*t['phase']+.424*t['lit'])
mask=calc(g,'MULTIPLY',amount,facing(g,geo,-1415,-194),-531,766)
clear=N(g,'ShaderNodeBsdfTransparent',103,508)
combine=N(g,'ShaderNodeMixShader',488,166)
connect(g,mask,combine.inputs[0]);connect(g,clear.outputs[0],combine.inputs[1])
connect(g,lamp.outputs[0],combine.inputs[2]);connect(g,combine.outputs[0],out.inputs['Surface'])
shell('Cloud deck | historical VIIRS',radius+700.,clouds)
# The tangent is sqrt(1 - (R/Ra)^2). All heights use the same scale.
sky,g,lamp=shader('Atmosphere | outer 100 km',True)
mu,geo=angle(g,-2264,131)
tangent=math.sqrt(1-(radius/(radius+10000.))**2)
def limb(h):return math.sqrt(1-((radius+100*h)/(radius+10000.))**2)
tone=grad(g,mu,[(.0,(0,0,0)),(limb(84),(.00037,.004,.009)),(limb(57),(.0013,.008,.032)),
 (limb(29),(.003,.053,.188)),(limb(14),(.024,.192,.626)),(limb(5),(.19,.56,1.158)),(tangent,(1.13,1.753,2.45)),
 (tangent+.003,(.214,.51,1.06)),(tangent+.017,(.012,.041,.113)),(tangent+.054,(0,0,0))],-1426,278,'Rayleigh limb')
neg=calc(g,'MULTIPLY',dot(g,geo.outputs['Incoming'],sun_dir(g,-2244,-444),-1984,-441),-1,-1682,-404)
heat=grad(g,neg,[(.937,(0,0,0)),(.984,(.091,.041,.004)),(.997,(.42,.112,.014)),(.9995,(1.83,.554,.079)),(1,(3.82,1.93,.62))],-1445,-433,'Forward scattering')
swath=grad(g,mu,[(limb(54),(0,0,0)),(limb(18),(.227,.227,.227)),(tangent,(1,1,1)),(tangent+.012,(.143,.143,.143)),(tangent+.041,(0,0,0))],-888,-229)
warm=value_track(g,lambda t:.14+.376*t['phase']+.49*t['lit'],-797,-666,'First contact')
sunward=calc(g,'MULTIPLY',warm,swath,-604,-432)
light=blend(g,'ADD',tone,heat,sunward,-321,-32)
connect(g,light,lamp.inputs[0])
outer=calc(g,'MULTIPLY',facing(g,geo,-323,-536),value_track(g,lambda t:.453+.24*t['phase']+.146*t['lit'],-539,-793,'Edge strength'),-103,-436)
connect(g,outer,lamp.inputs[1])
shell('Atmosphere | 100 km',radius+10000.,sky)
print('Spherical Earth, cloud deck and atmosphere ready',len(sphere.polygons),flush=True)

# Directional background, solar disc hidden behind the planet at eclipse.
world=bpy.data.worlds.new('Near space | stellar field')
world.use_nodes=True
s.world=world
g=world.node_tree;g.nodes.clear()
out=N(g,'ShaderNodeOutputWorld',824,0)
dome=N(g,'ShaderNodeBackground',560,0)
connect(g,dome.outputs[0],out.inputs[0])
coords=N(g,'ShaderNodeTexCoord',-1270,355)
vor=N(g,'ShaderNodeTexVoronoi',-923,350,'Pin stars')
vor.inputs['Scale'].default_value=161
connect(g,coords.outputs['Normal'],vor.inputs[0])
stars=grad(g,vor.outputs['Distance'],[(0,(4.93,5.14,6.45)),(.016,(1.21,1.47,1.95)),(.029,(.106,.16,.272)),(.056,(.00033,.00073,.00162)),(1,(.00033,.00073,.00162))],-616,385)
ray=N(g,'ShaderNodeLightPath',-609,37)
space=blend(g,'MIX',(.028,.051,.106,1),stars,ray.outputs['Is Camera Ray'],-48,0)
connect(g,space,dome.inputs[0])
sunMat,g,em=shader('Sol | 0.532 degree disc',True)
uv=N(g,'ShaderNodeTexCoord',-949,449)
r=N(g,'ShaderNodeVectorMath',-687,325,'Disc radius')
r.operation='DISTANCE';r.inputs[1].default_value=(.5,.5,0)
connect(g,uv.outputs['UV'],r.inputs[0])
spread=grad(g,r.outputs['Value'],[(0.,(187.,132.,66.)),(.0111,(103.,61.,33.)),(.01164,(28.,13.,3.42)),(.01176,(4.9,1.67,.429)),(.021,(1.54,.454,.072)),(.034,(.635,.172,.032)),(.057,(.297,.066,.009)),(.083,(.142,.032,.006)),(.121,(.062,.014,.004)),(.21,(.021,.004,.002)),(.29,(.007,.002,.001)),(.5,(0.,0.,0.))],-323,252,'Solar limb and halo')
# A slight anamorphic streak from the objective runs along the plane
# normal to the projected zenith. It is on the emissive card so railings,
# solar blankets and the solid Earth all occlude it.
uv.location.x=-1820;r.location.x=-1450;spread.node.location.x=-611
components=N(g,'ShaderNodeSeparateXYZ',-1607,-168,'Objective axes')
connect(g,uv.outputs['UV'],components.inputs[0])
dx=calc(g,'ABSOLUTE',calc(g,'SUBTRACT',components.outputs[0],.5,-1379,-159),0,-1169,-159)
dy=calc(g,'ABSOLUTE',calc(g,'SUBTRACT',components.outputs[1],.5,-1379,-386),0,-1169,-386)
tip=grad(g,dx,[(.0,(.64,.264,.044)),(.041,(.421,.158,.011)),(.093,(.089,.037,.005)),(.173,(.028,.008,.002)),(.41,(0.,0.,0.))],-918,-102)
thin=grad(g,dy,[(0.,(1.,1.,1.)),(.0015,(.54,.54,.54)),(.007,(.075,.075,.075)),(.024,(0.,0.,0.))],-918,-418)
spoke=blend(g,'MULTIPLY',tip,thin,1,-538,-252)
beam=blend(g,'ADD',spread,spoke,1,-174,112)
connect(g,beam,em.inputs[0])
animated(em.inputs['Strength'],lambda t:.091+.908*t['lit'])
disc_mesh=bpy.data.meshes.new('Angular disc')
size=220000.
disc_mesh.from_pydata([(-size,-size,0),(size,-size,0),(size,size,0),(-size,size,0)],[],[(0,1,2,3)])
disc_mesh.update()
disc_mesh.uv_layers.new().data.foreach_set('uv',[0,0,1,0,1,1,0,1])
disc_mesh.materials.append(sunMat)
sun_disc=make('Solar image | geometric occultation',disc_mesh,earth)
sun_disc.visible_shadow=sun_disc.visible_diffuse=False
sun_disc.display_type='WIRE'
sun_disc.rotation_mode='QUATERNION'
sun=stage_light('Sol | directional',V(take[-1]['sun'])*80,(1,.716,.365),8.917,'SUN',2*ctx['sunRadius'])
rim=stage_light('Fresnel | return',(44,-16,23),(1,.57,.236),1.536,'SUN',.084)
ice=stage_light('Earth albedo',-up*14+V((0,-8,0)),(.329,.579,1),.942,'SUN',.489)
glint=stage_light('Gloss | upper edge',(-37,29,16),(.39,.594,1),1.019,'SUN',.239)
for f,v in anim(take):
    if f not in frame_keys and f%(1 if patrol else 4):continue
    vec=V(v['sun']);a=v['lit']
    sun_disc.location=origin+vec*1100000.
    right=vec.cross(V(v['up']) if patrol else up).normalized()
    high=right.cross(vec).normalized()
    sun_disc.rotation_quaternion=M((right,high,-vec)).transposed().to_quaternion()
    key(sun_disc,f,'location','rotation_quaternion')
    sun.location=vec*80
    point(sun,(0,0,0))
    sun.data.energy=a*8.917
    sun.data.color=(1,.351+.365*a,.104+.261*a)
    key(sun,f,'location','rotation_quaternion')
    key(sun.data,f,'energy','color')
    rim.data.energy=.24+a*2.041;key(rim.data,f,'energy')
    ice.data.energy=.394+a*.404;key(ice.data,f,'energy')
    glint.data.energy=.61+.646*a;key(glint.data,f,'energy')
for j in range(8):
    a=(j+.5)*pi/4
    stage_light('Berth lamp %02d'%(j+1),(2.46*cos(a),.279,2.46*sin(a)),(1,.423,.119),28.,'POINT',.298)
stage_light('Amber | hatch',(1.556,-.842,.741),(1,.584,.286),96.,'POINT',1.1)
stage_light('Ramp | safety',(-1.062,3.54,.419),(.619,.814,1),49.,'POINT',.71)
for j in range(7):
    stage_light('Spine lamp %02d'%(j+1),(3.937,7.01+7.48*j,1.8),(1,.701,.462),18.82,'POINT',.32)
for x in (-1.317,1.317):stage_light('Terminal | soft spot',(x,60.234,.973),(1,.815,.598),9.35,'POINT',.24)

# Broad, cool grazing fill on the nightward spine from the sunlit
# limb. Keep the tight orbital rim when the Sun comes into frame.
shoulder=stage_light('Limb | grazing fill',(17.21,18,9.61),(.544,.69,1.),1671.,'AREA')
shoulder.data.shape='RECTANGLE';shoulder.data.size=8.;shoulder.data.size_y=29.
point(shoulder,(3.,18.,0))
for f,w in ([(1,480.),(120,884.),(121,84.),(480,267.),(481,97.),(660,81.),(661,244.),(840,368.),(841,344.),(1260,336.),(1261,864.),(1440,364.)] if patrol else [(1,480.),(139,1810.),(294,1664.),(404,636.),(720,231.)]):
    shoulder.data.energy=w;key(shoulder.data,f,'energy')
# Native editable cameras with fixed cuts, matching the game look direction
# and vertical FOV. The remaining cameras are presets for manual inspection.
def camera(k,col):
    data=bpy.data.cameras.new(k)
    data.clip_start=.009 if patrol else .131;data.clip_end=2110000.
    data.sensor_fit='VERTICAL';data.sensor_height=24.
    data.passepartout_alpha=1.
    data.display_size=1.21
    o=make(k,data,col)
    o.rotation_mode='QUATERNION'
    return o
def position(cam,fr):
    cam.location=fr['at'];point(cam,fr['look'])
    cam.data.lens=12./tan(radians(fr['fov'])*.5)
    cam.data.dof.focus_distance=(V(fr['look'])-cam.location).length
    cam.data.dof.aperture_fstop=7.1
for fr in guide['preset']:
    o=camera('Still | '+fr['key'].title(),stills)
    position(o,fr)
    o['suggested_exposure_adjustment']=math.log2(fr['exposure'])
for i,(name,a,b) in enumerate(shots):
    title='%02d   /   '%(i+1)+name
    o=camera(title,cameras)
    s.timeline_markers.new(title,frame=a).camera=o
    for f in range(a,b+1):
        fr=take[f-1]
        position(o,fr)
        key(o,f,'location','rotation_quaternion')
        key(o.data,f,'lens')
        if patrol:key(o.data,f,'dof.focus_distance')
    s.camera=o
for k,f in ([] if patrol else [('First contact',308),('Half sun',404),('Clear limb',500)]):
    s.timeline_markers.new(k,frame=f)
s.frame_start=1;s.frame_end=len(take);s.render.fps=24
s.render.fps_base=1.
s.render.engine='CYCLES'
s.cycles.samples=48
s.cycles.use_denoising=True
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.023
s.cycles.adaptive_min_samples=6
s.cycles.max_bounces=6
s.cycles.glossy_bounces=3
s.cycles.transparent_max_bounces=9
s.cycles.diffuse_bounces=2
s.cycles.sample_clamp_indirect=4.
s.cycles.blur_glossy=1.3
s.render.resolution_x=3840
s.render.resolution_y=2160
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.filepath='//renders/Patrol_####' if patrol else '//renders/FirstLight_####'
s.render.film_transparent=False
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.52
s.view_settings.gamma=1.
s.render.use_persistent_data=True
print('Motion, cameras and sun ready',flush=True)

comp=bpy.data.node_groups.new('U35 | Sensor response','CompositorNodeTree')
comp.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
source=N(comp,'CompositorNodeRLayers',-685,0)
imageSocket=source.outputs['Image']
for name,kind,threshold,strength,size,x in [('Local radiance','Fog Glow',1.42,.168,.37,-413),('Solar optics','Streaks',7.01,.087,.28,-116)]:
    flare=N(comp,'CompositorNodeGlare',x,0,name)
    flare.inputs['Type'].default_value=kind
    flare.inputs['Quality'].default_value='High'
    flare.inputs['Threshold'].default_value=threshold
    flare.inputs['Strength'].default_value=strength
    flare.inputs['Size'].default_value=size
    if kind=='Streaks':
        flare.inputs['Streaks'].default_value=6
        flare.inputs['Iterations'].default_value=4
        flare.inputs['Fade'].default_value=.89
    connect(comp,imageSocket,flare.inputs[0])
    imageSocket=flare.outputs['Image']
out=N(comp,'NodeGroupOutput',236,0)
connect(comp,imageSocket,out.inputs[0])
s.compositing_node_group=comp
s.render.use_compositing=True
bpy.context.preferences.filepaths.save_version=0
# Linear interpolation for clock-driven actuators prevents endpoint ease
# from decoupling a root plate from the game at intermediate times.
for action in bpy.data.actions:
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fcurve in bag.fcurves:
                    for pt in fcurve.keyframe_points:pt.interpolation='LINEAR'
                    fcurve.update()
s.frame_set(1388 if patrol else 580)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.region_3d.view_perspective='CAMERA'
            v.region_3d.view_camera_zoom=1
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.clip_start=.02;v.clip_end=2300000.
notes=bpy.data.texts.new('READ ME | First Light')
notes.write("""UMBRA 35   /   地影 35   /   First Light
自制低轨计算站。场景按米建模，背景球体同比例缩到十分之一以减少精度损失。
第 1、139、295 帧切换摄影机。第 404 帧日面过半，第 580 帧是日出全景。
系统集合 02、03、04 分别控制太阳翼、散热片、两台双轴光学终端。
F12 可渲染当前帧。以 24 帧每秒重放。选择 08 集合的检查机位后，时间轴切镜仍优先。
工程已内嵌全部贴图。游戏实时着色器与本工程的 Cycles 渲染分别实现。

An original space-engineering study. Metric craft, planet and atmosphere at 1:10 scale.
Use the timeline markers for all three game shots. Frame 580 is the inspection view.
The seven optional still cameras live in collection 08. Camera markers override a manual selection.
Image layers from NASA GIBS, Blue Marble and Suomi NPP VIIRS. Independent project, no sponsorship.
""")
if patrol:
    notes.name='READ ME | Dawn Patrol'
    notes.clear();notes.write(mechanics.notes(guide))
packed=[im for im in bpy.data.images if im.packed_file]
assert len(packed)>=7
print('EDITABLE',len(s.objects),'objects',len(packed),'packed maps',s.camera.name,flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/('UMBRA-35-Patrol.blend' if patrol else 'UMBRA-35-Sunrise.blend')),compress=True)
