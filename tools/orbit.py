"""Editable 30 second orbital assembly study, with the exact game geometry.
Build with node tools/stage.mjs then blender -b --factory-startup -P tools/orbit.py
"""
import bpy, os, sys, json, math
from pathlib import Path
from mathutils import Vector as V, Matrix, Quaternion
from math import sin,cos,pi,sqrt,tau
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
IN=ROOT/'work'/'stage'
OUT=ROOT/'outputs'/'Studio'
OUT.mkdir(parents=True,exist_ok=True)
if bpy.data.filepath:raise RuntimeError('Use an independent Blender factory-startup session.')
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.name='UMBRA 35 | Integration'
s.unit_settings.system='METRIC'
doc=json.loads((IN/'station.json').read_text('utf-8'))
raw=(IN/'station.bin').read_bytes()
def group(name):
    g=bpy.data.collections.new(name)
    s.collection.children.link(g)
    return g
solar=group('01 | Photovoltaics')
thermal=group('02 | Heat rejection')
station=group('03 | Compute spine')
service=group('04 | Manipulator & optics')
stage=group('05 | Earth at dawn')
studio=group('06 | Cinematography')
def obj(name,data,dest):
    o=bpy.data.objects.new(name,data)
    dest.objects.link(o)
    return o
def link(g,v,i):
    if isinstance(v,bpy.types.NodeSocket):g.links.new(v,i)
    elif v is not None:i.default_value=v
def node(g,typ,name='',at=(0,0)):
    n=g.nodes.new(typ)
    if name:n.label=name;n.name=name
    n.location=at
    return n
def basic(name):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    g=mat.node_tree
    g.nodes.clear()
    out=node(g,'ShaderNodeOutputMaterial','Output',(680,0))
    return mat,g,out
def noiseBump(g,b,scale,distance,amount):
    n=node(g,'ShaderNodeTexNoise','Fine relief',(-490,-425))
    n.inputs['Scale'].default_value=scale
    n.inputs['Detail'].default_value=2.8
    n.inputs['Roughness'].default_value=.66
    bump=node(g,'ShaderNodeBump','Surface profile',(-190,-436))
    link(g,n.outputs[0],bump.inputs['Height'])
    bump.inputs['Strength'].default_value=amount
    bump.inputs['Distance'].default_value=distance
    link(g,bump.outputs[0],b.inputs['Normal'])
pv=bpy.data.images.new('U35 | etched 64 × 32 cell blanket',1536,512,alpha=True)
pv.pixels.foreach_set((np.frombuffer((IN/'cells.rgba').read_bytes(),dtype=np.uint8).astype(np.float32)/255).ravel())
pv.pack()
def skin(m,has_color=False):
    name=m['name']
    mat,g,out=basic('U35 | '+name)
    b=node(g,'ShaderNodeBsdfPrincipled','Physically based coating',(265,0))
    link(g,b.outputs[0],out.inputs['Surface'])
    color=m.get('color',[.009,.012,.039])
    rgb=(*color,1)
    mat.diffuse_color=rgb
    src=rgb
    if has_color:
        attr=node(g,'ShaderNodeVertexColor','Panel paint',(-415,200))
        attr.layer_name='Pigment'
        src=attr.outputs['Color']
    rough=m.get('rough',.38)
    metal=m.get('metal',.26)
    if name=='Solar glass':
        im=node(g,'ShaderNodeTexImage','Silver busbars',(-590,310))
        im.image=pv
        src=im.outputs['Color']
        rough=.295;metal=.34
        b.inputs['Coat Weight'].default_value=.34
        b.inputs['Coat Roughness'].default_value=.24
    if name=='Objective':
        rough=.059;metal=.79
        b.inputs['Coat Weight'].default_value=.99
        b.inputs['Coat Roughness'].default_value=.012
    if name=='Optics':
        rough=.11;metal=.72
    if name in ('MLI','Kapton'):
        noiseBump(g,b,131,.081,.52)
    elif name in ('Ceramic | Polar','High gain antenna','Tension rails'):
        noiseBump(g,b,321,.007,.22)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    link(g,src,b.inputs['Base Color'])
    if m['glow'] or name=='Marker':
        link(g,src,b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value=5 if m['glow'] else 7
    elif m.get('emission'):
        b.inputs['Emission Color'].default_value=(*m['emission'],1)
        b.inputs['Emission Strength'].default_value=m['strength']
    return mat
def points(offset,n=0,d=3,typ='<f4'):
    return np.frombuffer(raw,dtype=typ,count=n*d,offset=offset).reshape(-1,d)
def orient(v):
    out=v[:,[0,2,1]].copy()
    out[:,1]*=-1
    return out
def mesh(name,info):
    m=bpy.data.meshes.new(name+' | Surface')
    n=info['count'];nf=info['indices']//3
    verts=orient(points(info['position'],n))
    faces=points(info['faces'],nf,3,'<u4')
    m.from_pydata(verts.tolist(),[],faces.tolist())
    if info['normal']!=None:
        normal=orient(points(info['normal'],n))
        m.polygons.foreach_set('use_smooth',np.ones(nf,dtype=np.bool_))
        m.normals_split_custom_set_from_vertices(normal.tolist())
    if info['color']!=None:
        c=m.color_attributes.new('Pigment','FLOAT_COLOR','POINT')
        rgba=np.ones((n,4),np.float32)
        rgba[:,:3]=points(info['color'],n)
        c.data.foreach_set('color',rgba.ravel())
    if info['uv']!=None:
        uv=m.uv_layers.new(name='UVMap')
        uv.data.foreach_set('uv',points(info['uv'],n,2)[faces.ravel()].ravel())
    m.update()
    return m
def set_key(o,row,channels):
    f,x,y,z,qx,qy,qz,qw,sx,sy,sz,visible=row
    o.location=(x,-z,y)
    o.rotation_quaternion=(qw,qx,-qz,qy)
    o.scale=(sx,sz,sy) if visible else (.000001,)*3
    o.hide_render=not visible
    for ch in channels:o.keyframe_insert(ch,frame=f)
meshes,mats,objs,groups={},{},[],[]
for part in doc['nodes']:
    name=part['name']
    geo=None
    if 'geo' in part:
        k=part['geo'],part['mat']
        if k not in meshes:
            meta=doc['meshes'][k[0]]
            geo=mesh(name,meta)
            tag=(k[1],meta['color']!=None)
            if tag not in mats:mats[tag]=skin(doc['materials'][k[1]],tag[1])
            geo.materials.append(mats[tag])
            meshes[k]=geo
        geo=meshes[k]
    i=part['parent']
    dest=groups[i] if i>=0 else station
    if i==0:
        if name=='Photovoltaic truss':dest=solar
        elif name=='Radiator carrier':dest=thermal
        elif name!='Compute bus':dest=service
    o=obj(name,geo,dest)
    groups.append(dest)
    if i>=0:o.parent=objs[i]
    o.rotation_mode='QUATERNION'
    if not geo:o.empty_display_size=.113
    keys=part['keys']
    channels=[]
    for ch,start,end in [('location',1,4),('rotation_quaternion',4,8),('scale',8,12),('hide_render',11,12)]:
        if any(row[start:end]!=keys[0][start:end] for row in keys[1:]):channels.append(ch)
    if channels:
        # Fixed 24 fps samples. Keep curves compact, retain key poses.
        for j,row in enumerate(keys):
            if j==0 or j==len(keys)-1 or j%2==0 or keys[j-1][-1]!=row[-1]:
                set_key(o,row,channels)
    else:set_key(o,keys[0],[])
    objs.append(o)
print('ASSEMBLED',len(objs),'nodes,',len(meshes),'unique geometries')

# Render a curved Earth from NASA's regional GIBS layers. Sphere vertices
# use the look-down frame of each camera. Wide motion is a change of vantage.
R=63710.
D=R*1.067
pitch=math.acos(R/D)+.012
north=V((0,math.sin(pitch),-math.cos(pitch)))
nadir=V((0,math.cos(pitch),math.sin(pitch)))
cross=V((1,0,0))
earth=obj('Orbital horizon',None,stage)
earth.rotation_mode='QUATERNION'
def geodetic(phi,lon,r):
    return -nadir*D+r*(cos(lon)*(cos(phi)*nadir+sin(phi)*north)+cross*sin(lon))
images={}
for k in ['day','weather','night']:
    im=bpy.data.images.load(str(ROOT/'public'/'earth'/(k+'.jpg')))
    im.pack()
    images[k]=im
def mathnode(g,op,a,b=0,pos=(0,0)):
    m=node(g,'ShaderNodeMath','',pos);m.operation=op
    link(g,a,m.inputs[0]);link(g,b,m.inputs[1])
    return m.outputs[0]
def grad(g,v,stops,at):
    n=node(g,'ShaderNodeValToRGB','',at)
    link(g,v,n.inputs[0])
    cr=n.color_ramp
    cr.interpolation='LINEAR'
    for i,(t,rgb) in enumerate(stops):
        o=cr.elements[i] if i<2 else cr.elements.new(t)
        o.position=t
        o.color=(*rgb,1)
    return n.outputs[0]
def blend(g,op,a,b,f=1,at=(0,0)):
    m=node(g,'ShaderNodeMixRGB','',at)
    m.blend_type=op
    link(g,f,m.inputs[0]);link(g,a,m.inputs[1]);link(g,b,m.inputs[2])
    return m.outputs[0]
def shell_shader(name,card=False):
    mat,g,out=basic(name)
    mat.cycles.emission_sampling='NONE'
    em=node(g,'ShaderNodeEmission','Radiance',(230,65))
    if card:
        tr=node(g,'ShaderNodeBsdfTransparent','', (230,-120))
        plus=node(g,'ShaderNodeAddShader','',(455,0))
        link(g,em.outputs[0],plus.inputs[0]);link(g,tr.outputs[0],plus.inputs[1])
        link(g,plus.outputs[0],out.inputs['Surface'])
    else:link(g,em.outputs[0],out.inputs['Surface'])
    return mat,g,em
def facing(g,x,y):
    geo=node(g,'ShaderNodeNewGeometry','View angle',(x,y))
    d=node(g,'ShaderNodeVectorMath','Cosine',(x+211,y))
    d.operation='DOT_PRODUCT'
    link(g,geo.outputs['Normal'],d.inputs[0])
    link(g,geo.outputs['Incoming'],d.inputs[1])
    return d.outputs['Value'],geo.outputs['Backfacing']
def tex(g,k,at):
    img=node(g,'ShaderNodeTexImage','NASA GIBS | '+k,at)
    img.image=images[k];img.extension='EXTEND'
    return img.outputs[0]
surface,g,em=shell_shader('Low Earth orbit | 427 km')
base=tex(g,'day',(-1790,718))
cloud=tex(g,'weather',(-1790,358))
night=tex(g,'night',(-1790,-50))
water=blend(g,'MULTIPLY',base,(.171,.377,.628,1),.94,(-1450,736))
water=blend(g,'ADD',water,(.0009,.009,.028,1),1,(-1202,714))
opaque=grad(g,cloud,[(.008,(0,0,0)),(.095,(.016,.016,.012)),(.19,(.105,.121,.143)),(.56,(.345,.394,.443)),(.98,(.72,.738,.758))],(-1220,422))
day=blend(g,'ADD',water,opaque,1,(-890,541))
dark=blend(g,'MULTIPLY',night,(1.73,.712,.243,1),1,(-1210,72))
dark=blend(g,'ADD',dark,(.0006,.0018,.006,1),1,(-908,109))
dark=blend(g,'ADD',dark,opaque,.043,(-697,81))
morning=node(g,'ShaderNodeValue','Illumination',(-669,465))
globe=blend(g,'MIX',dark,day,morning.outputs[0],(-450,308))
mu,bk=facing(g,-1200,-283)
haze=grad(g,mu,[(.0,(.648,1.19,2.1)),(.017,(.062,.253,.622)),(.048,(.021,.083,.174)),(.12,(.006,.024,.046)),(.28,(.0,.001,.003))],(-741,-271))
globe=blend(g,'ADD',globe,haze,1,(-141,133))
link(g,globe,em.inputs['Color'])
em.inputs['Strength'].default_value=1.38
for frame,value in [(1,.071),(130,.225),(260,.35),(421,.441),(491,.72),(552,1),(720,.925)]:
    morning.outputs[0].default_value=value
    morning.outputs[0].keyframe_insert('default_value',frame=frame)
atmos,g,em=shell_shader('Atmospheric limb',True)
mu,bk=facing(g,-1351,250)
# For a shell at 1.024 R the ground tangent has cosine 0.215235.
tint=grad(g,mu,[(.01,(0,0,0)),(.105,(.0005,.002,.006)),(.151,(.001,.007,.027)),(.194,(.002,.056,.192)),(.207,(.016,.156,.553)),(.2146,(.322,.612,1.71)),(.2153,(1.5,1.9,2.5)),(.217,(.548,.724,1.12)),(.226,(.007,.071,.219)),(.26,(0,0,0))],(-638,211))
link(g,tint,em.inputs['Color'])
link(g,mathnode(g,'SUBTRACT',1,bk,(-444,-77)),em.inputs['Strength'])
def planet(name,r,mat):
    nu,nv=176,136
    verts=[];faces=[];uv=[]
    for j in range(nv+1):
        v=j/nv
        for i in range(nu+1):
            u=i/nu
            verts.append(geodetic((v-.04)*.631,(u-.5)*.971,r))
            uv.append((u,v))
            k=j*(nu+1)+i
            if j and i:faces.append((k-nu-2,k-nu-1,k,k-1))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=np.bool_))
    uvl=mesh.uv_layers.new(name='WGS84')
    uvl.data.foreach_set('uv',np.asarray(uv,np.float32)[np.asarray(faces).ravel()].ravel())
    mesh.materials.append(mat)
    mesh.update()
    ob=obj(name,mesh,stage)
    ob.parent=earth
    ob.visible_shadow=ob.visible_diffuse=False
    return ob
planet('Western Pacific | surface',R,surface)
planet('Scattering | 153 km',1.024*R,atmos)
# The solar disk and diffuse aureole are lit separately from the directional key.
halo,g,em=shell_shader('Sunrise | low atmosphere',True)
uv=node(g,'ShaderNodeTexCoord','Image plane',(-1304,92))
dist=node(g,'ShaderNodeVectorMath','Solar radius',(-1061,92));dist.operation='DISTANCE'
link(g,uv.outputs['UV'],dist.inputs[0]);dist.inputs[1].default_value=(.5,.5,0)
bloom=grad(g,dist.outputs['Value'],[(0,(24,15,9)),(.007,(23,10,4)),(.011,(8.4,3.31,1.49)),(.02,(2.51,1.15,.46)),(.043,(.865,.334,.116)),(.065,(.441,.159,.068)),(.092,(.231,.093,.043)),(.13,(.128,.046,.022)),(.18,(.057,.023,.009)),(.211,(.037,.013,.007)),(.26,(.021,.008,.003)),(.301,(.012,.004,.001)),(.38,(.006,.002,.001)),(.5,(0,0,0))],(-731,70))
link(g,bloom,em.inputs['Color'])
for frame,value in [(1,.06),(134,.18),(310,.29),(526,.42),(556,1.76),(700,1.35)]:
    em.inputs['Strength'].default_value=value
    em.inputs['Strength'].keyframe_insert('default_value',frame=frame)
hm=bpy.data.meshes.new('Light spread')
hm.from_pydata([(-780,-780,0),(780,-780,0),(780,780,0),(-780,780,0)],[],[(0,1,2,3)])
hm.uv_layers.new().data.foreach_set('uv',[0,0,1,0,1,1,0,1])
hm.materials.append(halo)
disk=obj('Solar disc | composited bloom',hm,stage)
disk.parent=earth
disk.visible_shadow=disk.visible_diffuse=False

# The coated objective sees a second limb on its convex face. The local
# surface chart and the incident viewing vector drive the parallax.
for key_id,mat in mats.items():
    if not mat.name.startswith('U35 | Objective'):continue
    g=mat.node_tree
    b=g.nodes['Physically based coating']
    tc=node(g,'ShaderNodeTexCoord','Objective coordinates',(-2460,463))
    sp=node(g,'ShaderNodeSeparateXYZ','',(-2260,488))
    link(g,tc.outputs['Generated'],sp.inputs[0])
    x,z=sp.outputs[0],sp.outputs[2]
    off=mathnode(g,'SUBTRACT',x,.5,(-2050,777))
    slant=mathnode(g,'MULTIPLY',off,.18,(-1844,864))
    cur=mathnode(g,'MULTIPLY',off,off,(-1851,634))
    bend=mathnode(g,'MULTIPLY',cur,.419,(-1636,699))
    baseHeight=mathnode(g,'ADD',z,slant,(-1590,947))
    h=mathnode(g,'ADD',baseHeight,bend,(-1369,843))
    eye=node(g,'ShaderNodeNewGeometry','',(-2178,-122))
    v=node(g,'ShaderNodeSeparateXYZ','',(-1914,-122))
    link(g,eye.outputs['Incoming'],v.inputs[0])
    delta=mathnode(g,'MULTIPLY',v.outputs[2],-.348,(-1570,-112))
    height=mathnode(g,'ADD',h,delta,(-1130,719))
    hues=grad(g,height,[(0,(.0004,.004,.029)),(.281,(.011,.025,.059)),(.42,(.046,.086,.194)),(.454,(.48,.65,1.03)),(.466,(.09,.226,.581)),(.492,(.021,.076,.169)),(.522,(.003,.012,.048)),(.573,(.001,.002,.009)),(1,(.015,.004,.018))],(-859,698))
    xAdapt=mathnode(g,'MULTIPLY',v.outputs[0],.259,(-1580,141))
    sunX=mathnode(g,'ADD',x,xAdapt,(-1336,293))
    sunX=mathnode(g,'SUBTRACT',sunX,.72,(-1103,373))
    qx=mathnode(g,'MULTIPLY',sunX,sunX,(-861,357))
    yy=mathnode(g,'SUBTRACT',height,.455,(-1096,100))
    qy=mathnode(g,'MULTIPLY',yy,yy,(-864,97))
    radius=mathnode(g,'ADD',qx,qy,(-672,289))
    lit=grad(g,radius,[(0,(4.1,2.41,.98)),(.0009,(1.63,.686,.136)),(.003,(.609,.17,.054)),(.018,(.097,.029,.008)),(.067,(.0,.0,.0))],(-476,310))
    refl=blend(g,'ADD',hues,lit,1,(-52,516))
    link(g,refl,b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value=1.28

# Distant stars and reflected fill.
world=bpy.data.worlds.new('Low Earth | space')
world.use_nodes=True
s.world=world
g=world.node_tree
g.nodes.clear()
out=node(g,'ShaderNodeOutputWorld','Space',(640,0))
b=node(g,'ShaderNodeBackground','Background',(410,0))
link(g,b.outputs[0],out.inputs['Surface'])
coord=node(g,'ShaderNodeTexCoord','Direction',(-1420,90))
vor=node(g,'ShaderNodeTexVoronoi','Stars',(-1160,140))
vor.feature='F1'
vor.inputs['Scale'].default_value=131
link(g,coord.outputs['Generated'],vor.inputs['Vector'])
stars=grad(g,vor.outputs['Distance'],[(0,(2.3,2.5,2.74)),(.022,(.7,.836,1.18)),(.044,(.083,.122,.183)),(.069,(.0014,.0029,.0073)),(.19,(.0014,.0029,.0073))],(-872,42))
path=node(g,'ShaderNodeLightPath','Environment',(-569,287))
bg=blend(g,'MIX',(.054,.095,.179,1),stars,path.outputs['Is Camera Ray'],(-179,92))
link(g,bg,b.inputs['Color'])
def keylight(name,position,color,strength,radius):
    data=bpy.data.lights.new(name,'SUN')
    lamp=obj(name,data,studio)
    lamp.location=position
    lamp.rotation_euler=(-lamp.location).to_track_quat('-Z','Y').to_euler()
    data.color=color
    data.energy=strength
    data.angle=radius
    return data
key=keylight('Sol | direct',(19,17,18),(1,.79,.586),5.52,.031)
rim=keylight('Horizon | rim',(-18,17,3),(1,.46,.196),1.97,.062)
fill=keylight('Earth | albedo',(-7,-8,-12),(.34,.581,1),1.6,.74)
for frame,value in [(1,1.7),(117,2.65),(222,3.75),(412,4.65),(513,3.77),(551,6.34),(720,6.04)]:
    key.energy=value
    key.keyframe_insert('energy',frame=frame)
def cv(p):return V((p[0],-p[2],p[1]))
def shot(name,first,last,lens,points,aims,rolls,sunpos):
    data=bpy.data.cameras.new(name)
    data.lens=lens
    data.clip_start=.064
    data.clip_end=87000
    cam=obj(name,data,studio)
    cam.rotation_mode='QUATERNION'
    s.timeline_markers.new(name,frame=first).camera=cam
    for j in range(0,last-first+1):
        if j%8 and j!=last-first:continue
        f=first+j
        t=j/(last-first)
        # Small continuous move rather than a fixed two-pose pan.
        p=cv(points[0]).lerp(cv(points[1]),t)
        target=cv(aims[0]).lerp(cv(aims[1]),t)
        direction=(target-p).to_track_quat('-Z','Y')
        cam.location=p
        cam.rotation_quaternion=direction
        cam.keyframe_insert('location',frame=f)
        cam.keyframe_insert('rotation_quaternion',frame=f)
        earth.location=p
        earth.rotation_quaternion=direction@Quaternion((0,0,1),rolls[0]*(1-t)+rolls[1]*t)
        earth.keyframe_insert('location',frame=f)
        earth.keyframe_insert('rotation_quaternion',frame=f)
        lon=sunpos[0]*(1-t)+sunpos[1]*t
        lat=math.acos(R/(D*cos(lon)))
        v=geodetic(lat,lon,R)
        disk.location=v*(3200/(-v.z))
        disk.keyframe_insert('location',frame=f)
    return cam
first=shot('01 | Current',1,122,39,
    [(-79,37,92),(-56,54,79)],[(0,-1.3,0),(0,-1.89,.2)],[.227,.175],[.092,.076])
shot('02 | Rejection',123,220,29,
    [(18,2,45),(32,-9.1,33.5)],[(1,-2.71,20.7),(5.4,-5.11,21.1)],[.1,.027],[-.106,-.091])
shot('03 | Bay 07',221,397,34,
    [(-14.9,9.66,19.1),(-9.03,8.71,17.38)],[(-.92,6.32,9.98),(-.61,4.902,10.17)],[-.23,-.09],[.084,.092])
shot('04 | Acquisition',398,514,42,
    [(-7.86,2.02,35.72),(-.73,2.125,37.118)],[(-3.67,.491,29.36),(-2.03,.193,28.78)],[-.05,-.15],[-.087,-.068])
shot('05 | First light',515,720,39,
    [(-52.81,19.57,38.5),(-79.31,49.01,93.8)],[(7,-1.48,10.41),(4.8,-2,5.24)],[-.21,-.147],[.109,.091])
s.camera=first
s.frame_start=1;s.frame_end=doc['frames']
s.render.fps=doc['fps']
s.render.resolution_x=1920;s.render.resolution_y=864
s.render.resolution_percentage=100
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=1
s.cycles.glossy_bounces=2
s.cycles.transparent_max_bounces=6
s.cycles.sample_clamp_indirect=3
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.use_persistent_data=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.frame_set(1)
s.render.filepath='//Frames/Orbit_'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_perspective='CAMERA'
            view.overlay.show_overlays=False
            view.clip_end=125000
            view.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UMBRA-35-Orbit.blend'),compress=True)

