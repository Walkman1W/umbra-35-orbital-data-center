"""MERIDIAN. Editable Cycles Earth, radiosity field and three orbital cameras.
Use a clean process. See tools/meridian-stage.mjs and docs/EARTH.md.
Coordinates are in kilometres, X goes through longitude zero, Z north.
"""
import bpy, os, sys, json, math, hashlib
from pathlib import Path
import numpy as np
from math import pi,cos,sin,atan,sqrt,radians
from mathutils import Vector, Matrix
if bpy.data.filepath:raise RuntimeError('Launch from factory settings')
bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[1]
work=Path(os.getenv('UMBRA_WORK',root/'work'/'meridian'))
output=Path(os.getenv('UMBRA_STUDIO',root/'outputs'/'Studio'))
output.mkdir(parents=True,exist_ok=True)
flight=json.loads((work/'meridian-camera.json').read_text(encoding='utf-8'))
R=flight['r']; RC=flight['rc']
s=bpy.context.scene
s.name='MERIDIAN     /     Orbital dawn'
s.unit_settings.system='METRIC'
s.unit_settings.scale_length=1000.
s.unit_settings.length_unit='KILOMETERS'
s.render.fps=24
s.frame_start=1
s.frame_end=len(flight['rows'])*flight['frames']
s.render.engine='CYCLES'
s.render.resolution_x=3840
s.render.resolution_y=2160
s.render.resolution_percentage=100
s.cycles.samples=32
s.cycles.use_denoising=True
s.cycles.max_bounces=3
s.cycles.diffuse_bounces=0
s.cycles.transparent_max_bounces=12
s.cycles.use_adaptive_sampling=True
s.cycles.adaptive_threshold=.012
s.cycles.adaptive_min_samples=4
s.render.image_settings.file_format='PNG'
s.render.film_transparent=False
s.render.use_motion_blur=True
s.render.motion_blur_shutter=.43
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.45
s.render.filepath='//renders/Meridian_####'
def collection(name):
    c=bpy.data.collections.new(name);s.collection.children.link(c);return c
def add(c,name,data):
    o=bpy.data.objects.new(name,data);c.objects.link(o);return o
def node(g,kind,label=''):
    n=g.nodes.new(kind)
    if label:n.label=label
    return n
def link(g,q,target):
    if isinstance(q,bpy.types.NodeSocket):g.links.new(q,target)
    else:target.default_value=q
def tidy(g,last):
    # Keep every node in a non-overlapping causal column. No add-ons.
    before={x:[] for x in g.nodes}
    for edge in g.links:before[edge.to_node].append(edge.from_node)
    depth={last:0}
    def visit(n):
        for u in before[n]:
            level=depth[n]+1
            if level>depth.get(u,-1):depth[u]=level;visit(u)
    visit(last)
    slots={}
    for n,d in sorted(depth.items(),key=lambda q:q[1]):
        step=560 if n.type in ['NEW_GEOMETRY','TEX_NOISE','TEX_IMAGE','TEX_VORONOI','TEX_COORD','MAPPING'] else 357
        y=slots.get(d,0)
        n.location=(700-330*d,y)
        n.width=max(n.width,210)
        slots[d]=y-step
    for n in g.nodes:
        if n not in depth:g.nodes.remove(n)
def put(obj,f):
    obj.keyframe_insert(data_path='location',frame=f)
    obj.keyframe_insert(data_path='rotation_quaternion',frame=f)
shells=collection('01  •  Spherical shells  /  km')
sky=collection('02  •  Solar field')
track=collection('03  •  Cameras  /  24 fps')
def load(k):
    a=bpy.data.images.load(str(root/'public'/'earth'/(k+'.jpg')),check_existing=False)
    a.colorspace_settings.name='Non-Color'
    a.name=('U35 | ' if k=='strata' else 'NASA GIBS | ')+k
    a.pack()
    a.filepath='//textures/'+k+'.jpg'
    return a
photos={k:load(k) for k in ['day','night','world','lights','strata']}
# A shared, inspectable time source for surface, haze and clouds.
ephem=bpy.data.node_groups.new('U35 | Sun ephemeris in ECEF','ShaderNodeTree')
ephem.interface.new_socket(name='Direction',in_out='OUTPUT',socket_type='NodeSocketVector')
ephem.interface.new_socket(name='Visibility',in_out='OUTPUT',socket_type='NodeSocketFloat')
axis=node(ephem,'ShaderNodeCombineXYZ','To the centre of the Sun')
illum=node(ephem,'ShaderNodeValue','Visible fraction')
linkout=node(ephem,'NodeGroupOutput')
link(ephem,axis.outputs[0],linkout.inputs[0]);link(ephem,illum.outputs[0],linkout.inputs[1]);tidy(ephem,linkout)
class Graph:
    def __init__(self,name,world=False):
        self.mat=(bpy.data.worlds if world else bpy.data.materials).new(name)
        self.mat.use_nodes=True
        self.g=self.mat.node_tree;self.g.nodes.clear()
        self.end=node(self.g,'ShaderNodeOutputWorld' if world else 'ShaderNodeOutputMaterial')
        n=self.new('ShaderNodeGroup','Orbital clock')
        n.node_tree=ephem
        self.sun,self.day=n.outputs[0],n.outputs[1]
        self.geo=self.new('ShaderNodeNewGeometry')
        self.p=self.geo.outputs['Position']
        self.uv=self.new('ShaderNodeTexCoord')
        self.ray=self.geo.outputs['Incoming']
    def new(self,k,label=''):return node(self.g,k,label)
    def send(self,value,socket):link(self.g,value,socket)
    def calc(self,op,a,b=0.,clamp=False,title=''):
        n=self.new('ShaderNodeMath',title);n.operation=op;n.use_clamp=clamp
        self.send(a,n.inputs[0]);self.send(b,n.inputs[1])
        return n.outputs[0]
    def mul(self,a,b,title=''):return self.calc('MULTIPLY',a,b,False,title)
    def add(self,a,b,title=''):return self.calc('ADD',a,b,False,title)
    def interp(self,a,lo,hi,title=''):
        n=self.new('ShaderNodeMapRange',title)
        n.interpolation_type='SMOOTHSTEP';n.clamp=True
        for i,x in enumerate([a,lo,hi,0.,1.]):self.send(x,n.inputs[i])
        return n.outputs[0]
    def vector(self,op,a,b=None,title=''):
        n=self.new('ShaderNodeVectorMath',title);n.operation=op
        self.send(a,n.inputs[0])
        if b is not None:self.send(b,n.inputs[1])
        return n.outputs['Value' if op in ('DISTANCE','DOT_PRODUCT','LENGTH') else 'Vector']
    def dot(self,a,b,title=''):return self.vector('DOT_PRODUCT',a,b,title)
    def tex(self,k,uv=None,world=False):
        n=self.new('ShaderNodeTexImage',photos[k].name);n.image=photos[k]
        n.interpolation='Linear';n.extension='REPEAT' if world else 'EXTEND'
        self.send(self.uv.outputs['UV'] if uv is None else uv,n.inputs[0])
        return n.outputs['Color']
    def channel(self,data,i):
        n=self.new('ShaderNodeSeparateColor')
        self.send(data,n.inputs[0]);return n.outputs[i]
    def mix(self,a,b,t=1.,op='MIX',title=''):
        n=self.new('ShaderNodeMixRGB',title);n.blend_type=op
        for i,x in enumerate([t,a,b]):self.send(x,n.inputs[i])
        return n.outputs[0]
    def times(self,a,b,title=''):return self.mix(a,b,1.,'MULTIPLY',title)
    def plus(self,a,b,t=1.,title=''):return self.mix(a,b,t,'ADD',title)
    def light(self,v,points,title=''):
        q=self.new('ShaderNodeValToRGB',title);self.send(v,q.inputs[0])
        cr=q.color_ramp
        for i,(x,c) in enumerate(sorted(points)):
            a=cr.elements[i] if i<2 else cr.elements.new(x)
            a.position=x;a.color=(*c,1.)
        return q.outputs[0]
    def noise(self,scale,detail=3.1,title=''):
        n=self.new('ShaderNodeTexNoise',title)
        self.send(self.p,n.inputs[0])
        n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail
        return n.outputs['Fac']
    def finish(self,col,opacity=None,world=False):
        e=self.new('ShaderNodeBackground' if world else 'ShaderNodeEmission')
        self.send(col,e.inputs[0]);surface=e.outputs[0]
        if opacity is not None:
            a=self.new('ShaderNodeBsdfTransparent')
            n=self.new('ShaderNodeMixShader')
            for i,value in enumerate([opacity,a.outputs[0],surface]):self.send(value,n.inputs[i])
            surface=n.outputs[0]
        self.send(surface,self.end.inputs['Surface'])
        tidy(self.g,self.end);return self.mat
    def sunlit(self):
        self.n=self.vector('NORMALIZE',self.p)
        self.height=self.dot(self.n,self.sun,'Sine of solar altitude')
        self.mu=self.dot(self.n,self.ray,'Cosine of zenith angle')
        self.arc=self.vector('DISTANCE',self.ray,self.vector('MULTIPLY',self.sun,(-1,-1,-1)),'Solar separation')
        self.eve=self.interp(self.height,-.193,.014,'Twilight')
        self.edge=self.interp(self.mu,.29,0.,'Tangent air mass')
        self.bearing=self.interp(self.arc,.52,.025)
        self.fade=self.interp(self.height,-.12,-.026)
        self.sunHalo=self.calc('POWER',self.bearing,3.4)
    def geoMap(self):
        t=self.vector('SUBTRACT',self.uv.outputs['UV'],(279/360,102/180,0))
        self.local=self.vector('MULTIPLY',t,(360/56,180/35,1),'GIBS / East Asia')
        off=self.vector('ABSOLUTE',self.vector('SUBTRACT',self.local,(.5,.5,0)))
        n=self.new('ShaderNodeSeparateXYZ')
        self.send(off,n.inputs[0])
        edge=self.calc('MAXIMUM',n.outputs[0],n.outputs[1])
        self.reg=self.interp(edge,.498,.422)
    def vcolor(self,a,b,c):return (a,b,c,1)
def col(a,b,c):return (a,b,c,1.)
def sphere(name,radius,material,m,n,domain=None,values=None):
    u,v=np.meshgrid(np.linspace(0,1,m+1),np.linspace(0,1,n+1))
    a,b,c,d=domain or [-180.,180.,-90.,90.]
    u=u.ravel();v=v.ravel()
    phi=np.deg2rad(c+(d-c)*v)
    theta=np.deg2rad(a+(b-a)*u)
    uv=np.stack((u,v),axis=-1).astype('f4')
    p=np.stack((np.cos(theta)*np.cos(phi),np.sin(theta)*np.cos(phi),np.sin(phi)),axis=-1)
    if values is None:
        p*=radius
    else:
        p*=(radius+values.ravel())[:,None]
    base=np.arange((m+1)*(n+1),dtype='i4').reshape(n+1,m+1)[:-1,:-1].ravel()
    face=np.stack((base,base+1,base+m+2,base+m+1),-1)
    if values is not None:
        keep=(np.max(values.ravel()[face],axis=1)>.083)
        face=face[keep]
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(p));mesh.vertices.foreach_set('co',p.astype('f4').ravel())
    mesh.loops.add(face.size);mesh.loops.foreach_set('vertex_index',face.ravel())
    mesh.polygons.add(len(face))
    mesh.polygons.foreach_set('loop_start',np.arange(0,face.size,4,dtype='i4'))
    mesh.polygons.foreach_set('use_smooth',np.ones(len(face),dtype='bool'))
    mesh.uv_layers.new(name='LongitudeLatitude').data.foreach_set('uv',uv[face].ravel())
    mesh.update(calc_edges=True)
    obj=add(shells,name,mesh)
    mesh.materials.append(material)
    obj['base_radius_km']=radius
    print('MESH',name,len(mesh.vertices),len(mesh.polygons),flush=True)
    return obj
# Surface radiance beneath the clouds.
g=Graph('Ground | Blue Marble × Black Marble')
g.geoMap();g.sunlit()
albedo=g.mix(g.tex('world',world=True),g.tex('day',g.local),g.reg)
city=g.channel(g.mix(g.tex('lights',world=True),g.tex('night',g.local),g.reg),0)
land=g.interp(g.add(g.channel(albedo,1),g.mul(g.channel(albedo,2),-.46)),.058,.175,'Estimated land mask')
water=g.mix(col(.00052,.003,.0087),col(.006,.046,.106),g.eve)
shore=g.times(albedo,g.mix(col(.01,.035,.071),col(.115,.193,.252),g.eve))
base=g.mix(water,shore,land)
grid=g.new('ShaderNodeTexVoronoi','Urban nuclei')
grid.voronoi_dimensions='3D';grid.distance='EUCLIDEAN'
g.send(g.p,grid.inputs[0]);grid.inputs['Scale'].default_value=.256
centres=g.interp(grid.outputs['Distance'],.432,.088)
pin=g.calc('POWER',g.noise(.134,2.63,'District lights'),4.63)
routes=g.add(.13,g.mul(g.interp(g.noise(.068,4.1,'Road density'),.344,.679),1.14))
hubs=g.calc('POWER',g.interp(city,.127,.978),2.47)
lamp=g.mul(hubs,g.add(.014,g.mul(g.add(g.mul(centres,.76),g.mul(pin,3.62)),routes)))
lamp=g.mul(lamp,g.interp(g.height,-.022,-.124))
ground=g.plus(base,g.times(col(1.54,.544,.083),lamp))
# The glint follows the surface normal, the Sun and the actual camera.
# At grazing incidence the broad lobe is forward-scattered light.
perp=g.vector('CROSS_PRODUCT',g.n,g.sun)
off=g.calc('ABSOLUTE',g.dot(perp,g.ray))
ribbon=g.mul(g.interp(off,.089,.0),g.interp(g.height,-.233,-.065))
ribbon=g.mul(ribbon,g.mul(g.day,g.interp(land,.91,.12)))
shimmer=g.mul(g.calc('POWER',g.noise(.045,4.2),3.71),11.78)
ground=g.plus(ground,g.times(col(1.23,.489,.096),g.mul(shimmer,ribbon)))
air=g.mix(col(.0024,.018,.043),col(.032,.118,.25),g.eve)
wash=g.mix(ground,air,g.mul(g.edge,.65))
wash=g.plus(wash,g.times(col(.839,.294,.053),g.mul(g.sunHalo,g.mul(g.fade,g.day))))
terrain=sphere('01  /  Surface | 6371 km',R,g.finish(wash),1024,512)
# Displace geodetic vertices in their true local radial direction.
a=photos['strata'];W,H=a.size
data=np.empty((H,W,4),dtype='f4')
a.pixels.foreach_get(data.reshape(-1))
down=int(os.getenv('UMBRA_STRIDE','2'))
nx,ny=W//down,H//down
h0=data[:,:,1].reshape(ny,down,nx,down).mean(axis=(1,3))
alt=np.pad(h0,((0,1),(0,1)),mode='edge')
alt=np.minimum(alt*18.,17.7)
del data,h0
g=Graph('Clouds | Regional height and self-shadow')
g.sunlit()
sheet=g.tex('strata')
density=g.channel(sheet,0);height=g.channel(sheet,1);source=g.channel(sheet,2)
flow=g.interp(g.dot(g.geo.outputs['Normal'],g.sun),-.12,.68)
scatter=g.add(g.mul(flow,.51),g.mul(source,.74))
ridge=g.interp(scatter,.257,.995)
night=g.mix(col(.0018,.005,.014),col(.048,.087,.16),g.add(.082,g.mul(scatter,.898)))
iso=g.mul(g.eve,g.add(.26,g.mul(.91,ridge)))
morning=g.plus(night,g.times(col(.49,.53,.677),iso))
sunlit=g.mul(g.interp(g.height,-.233,-.028),g.add(.19,g.mul(1.28,g.day)))
warm=g.mul(g.add(.245,g.mul(g.sunHalo,1.179)),g.mul(sunlit,g.add(.16,g.mul(ridge,1.43))))
ambient=g.mul(g.calc('POWER',g.interp(scatter,.315,1.01),1.97),g.add(.12,g.mul(.88,g.day)))
silver=g.plus(morning,g.times(col(.169,.148,.147),ambient))
cloud=g.plus(silver,g.times(col(1.15,.42,.092),warm))
cloud=g.times(cloud,g.add(.52,g.noise(.196,4.6,'Sub-grid vapour')))
cloud=g.plus(cloud,g.times(col(.018,.054,.119),g.mul(g.edge,.744)))
cover=g.mul(g.interp(density,.104,.847),g.add(.89,g.mul(g.edge,.11)))
deck=sphere('02  /  Cloud relief | East Asia',R,g.finish(cloud,cover),nx,ny,[99.,155.,12.,47.],alt)
deck['height_source']='Procedural field from local VIIRS. For illustration only.'
deck['peak_km']=float(alt.max())
# The two sides of a thin atmospheric shell are seen at the limb.
g=Graph('Air | Tangent transmittance')
g.sunlit()
ra=R+116.
def tangent(km):return sqrt(max(0.,1-((R+km)/ra)**2))
mass=g.calc('ABSOLUTE',g.mu)
air=g.light(mass,[(0,(0,0,0)),(tangent(94),(.00038,.0023,.008)),(tangent(62),(.002,.009,.026)),
 (tangent(38),(.002,.022,.096)),(tangent(21),(.004,.061,.311)),(tangent(11),(.015,.176,.571)),
 (tangent(4),(.126,.396,.726)),(tangent(0),(.207,.467,.723)),(tangent(-9),(.041,.187,.296)),
 (tangent(-34),(.014,.062,.167)),(tangent(-110),(.002,.013,.048)),(1.,(.002,.004,.014))],'Shell altitude')
tint=g.mul(g.interp(mass,tangent(29),tangent(2)),g.interp(mass,tangent(-79),tangent(-4)))
gold=g.mul(g.calc('POWER',g.bearing,4.2),g.mul(tint,g.add(.057,g.day)))
bias=g.plus(g.times(air,g.add(.22,g.mul(.782,g.day))),g.times(col(1.877,.553,.057),gold))
opacity=g.light(mass,[(0.,(0.,0.,0.)),(tangent(29),(.236,)*3),(tangent(0),(.76,)*3),(tangent(-15),(.388,)*3),
    (tangent(-45),(.192,)*3),(.42,(.083,)*3),(1,(.022,)*3)],'Optical thickness')
haze=sphere('03  /  Tangent glow | 116 km',ra,g.finish(bias,opacity),1152,576)
haze.display_type='WIRE'
# Solar plate with a finite angular diameter. All other shells are
# closer than this emissive card, so the horizon occults it geometrically.
g=Graph('Sol | 0.532°')
uv=g.uv.outputs['UV']
sep=g.vector('DISTANCE',uv,(.5,.5,0))
disc=g.light(sep,[(0.,(251.,177.,91.)),(.01128,(167.,98.,43.)),(.01164,(18.,9.6,1.79)),(.0119,(0.,0.,0.))])
sundisk=g.times(disc,g.add(.48,g.mul(g.day,.56)))
near=g.calc('POWER',math.e,g.mul(sep,-65.))
far=g.calc('POWER',math.e,g.mul(sep,-16.3))
glory=g.plus(g.times(col(4.1,1.728,.476),near),g.times(col(.912,.209,.032),far))
em=g.plus(sundisk,g.times(glory,g.add(.047,g.mul(g.day,.84))))
xy=g.new('ShaderNodeSeparateXYZ','Aperture plane');g.send(uv,xy.inputs[0])
ax=g.calc('ABSOLUTE',g.add(xy.outputs[0],-.5));ay=g.calc('ABSOLUTE',g.add(xy.outputs[1],-.5))
bar=g.calc('POWER',math.e,g.add(g.mul(ax,-15.88),g.mul(ay,-355.)))
em=g.plus(em,g.times(col(1.163,.399,.064),g.mul(bar,g.day)))
sunM=g.finish(em,g.interp(sep,.5,.32))
mesh=bpy.data.meshes.new('Solar angular field')
mesh.from_pydata([(-1,-1,0),(1,-1,0),(1,1,0),(-1,1,0)],[],[(0,1,2,3)])
mesh.uv_layers.new(name='Solar').data.foreach_set('uv',np.array([0,0,1,0,1,1,0,1],dtype='f4'))
mesh.materials.append(sunM)
card=add(sky,'Sol | Photosphere and halo',mesh)
card.rotation_mode='QUATERNION'
sunDistance=18640.
card.scale=(.2*sunDistance,.2*sunDistance,1.)
g=Graph('Star field | Inertial',True)
v=g.new('ShaderNodeTexVoronoi','Pinhole stars')
v.inputs['Scale'].default_value=127.
g.send(g.uv.outputs['Normal'],v.inputs[0])
stars=g.light(v.outputs['Distance'],[(0,(1.9,2.4,3.1)),(.012,(.477,.516,.73)),
 (.027,(.016,.031,.049)),(.04,(.00032,.00048,.0011)),(1.,(.00032,.00048,.0011))])
s.world=g.finish(stars,world=True)
# Moving geographic cameras. No parent scale or nonphysical 2-D warp.
for i,line in enumerate(flight['rows']):
    data=bpy.data.cameras.new(line['name'][1])
    data.sensor_fit='VERTICAL';data.sensor_height=24
    data.lens=12/math.tan(radians(flight['fov'])/2)
    data.clip_start=1.;data.clip_end=50000.
    o=add(track,str(i+1).zfill(2)+'  /  '+line['name'][1],data)
    o.rotation_mode='QUATERNION'
    o['at_zero_lon']=line['lon'];o['at_zero_lat']=line['lat']
    mark=s.timeline_markers.new(o.name,frame=1+720*i)
    mark.camera=o
    if i==0:s.camera=o
    prev=None
    for q in line['path']:
        k=q['f'];f=k+i*720
        if k not in (1,719,720) and k%4:continue
        p=q['matrix']
        pose=Matrix([[p[a*4+b] for a in range(4)] for b in range(4)])
        o.location=pose.translation
        quat=pose.to_quaternion()
        if prev is not None and quat.dot(prev)<0:quat.negate()
        prev=quat.copy()
        o.rotation_quaternion=quat
        put(o,f)
        sun=Vector(q['sun'])
        card.location=o.location+sun*sunDistance
        ey=pose.to_3x3().col[1]
        sx=sun.cross(ey).normalized()
        sy=sx.cross(sun).normalized()
        card.rotation_quaternion=Matrix([sx,sy,-sun]).transposed().to_quaternion()
        put(card,f)
        for j in range(3):
            v=axis.inputs[j]
            v.default_value=q['sun'][j];v.keyframe_insert(data_path='default_value',frame=f)
        v=illum.outputs[0]
        v.default_value=q['ratio'];v.keyframe_insert(data_path='default_value',frame=f)
    s.timeline_markers.new('Half disc '+str(i+1),frame=404+i*720)
for act in bpy.data.actions:
    for layer in act.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:k.interpolation='LINEAR'
# Optical response. Separable fog glow and a dim six-blade starburst.
comp=bpy.data.node_groups.new('MERIDIAN | sensor','CompositorNodeTree')
comp.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
source=node(comp,'CompositorNodeRLayers');socket=source.outputs['Image']
for label,kind,gate,strength,span in [('Corona','Fog Glow',1.26,.256,.394),('Six blades','Streaks',6.57,.043,.27)]:
    n=node(comp,'CompositorNodeGlare',label)
    for a,b in [('Type',kind),('Quality','High'),('Threshold',gate),('Strength',strength),('Size',span)]:
        n.inputs[a].default_value=b
    if kind=='Streaks':
        n.inputs['Streaks'].default_value=6
        n.inputs['Iterations'].default_value=4
        n.inputs['Fade'].default_value=.889
    link(comp,socket,n.inputs[0]);socket=n.outputs['Image']
last=node(comp,'NodeGroupOutput');link(comp,socket,last.inputs[0]);tidy(comp,last)
s.compositing_node_group=comp;s.render.use_compositing=True
readme=bpy.data.texts.new('READ FIRST • MERIDIAN')
readme.write('''UMBRA 35   /   MERIDIAN
Three original 30-second passes. Frames 1, 721 and 1441 select different tracks.
24 fps. Earth-centred coordinates in kilometres. The Sun moves over the spherical
limb. Cloud heights and directional lighting are for illustration. The cloud mesh
is independent of the ground and atmospheric shell. The geographic domain of
the relief is 99 to 155 degrees east and 12 to 47 degrees north.
NASA GIBS day and city mosaics, procedural strata based on a historical
Suomi NPP VIIRS plate. No endorsement. Full source notes in docs/EARTH.md.
''')
s.frame_set(532)
for screen in bpy.data.screens:
    for region in screen.areas:
        if region.type=='VIEW_3D':
            v=region.spaces.active;v.clip_start=.5;v.clip_end=50000.
            v.region_3d.view_perspective='CAMERA'
            v.overlay.show_overlays=False
            v.shading.type='SOLID'
            v.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
dest=output/'UMBRA-35-Meridian.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False)
print('MASTER',dest,flush=True)
