"""UMBRA 35 game assets. Run from a clean Blender --background --factory-startup.
No open document is edited. GLB exports are in metres, +Y up after conversion.
Individual hinge pivots are animated in the WebGL scene.
"""
import bpy, math, random, os
from pathlib import Path
from mathutils import Vector as V, Matrix as M
from math import sin, cos, pi, sqrt, tau
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs' / 'Sunrise'
OUT.mkdir(exist_ok=True,parents=True)
if bpy.data.filepath: raise RuntimeError('Start a new background session with --factory-startup')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
rng=random.Random(35)
sides=(-1,1)
ax=(1,0,0)
front=(0,-1,0)
up=(0,0,1)
I=M.Identity(3)
R=lambda a:M.Rotation(a,3,'Z')
def mat(name,hex_,metal,rough,emit=0):
    col=tuple((int(hex_[i:i+2],16)/255.)**2.2 for i in (0,2,4))+(1,)
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.diffuse_color=col
    bs=m.node_tree.nodes.get("Principled BSDF")
    for k,v in [('Base Color',col),('Metallic',metal),('Roughness',rough),('Emission Color',col),('Emission Strength',emit)]:
        bs.inputs[k].default_value=v
    return m
white=mat("Ceramic | Polar","eceae0",.28,.39)
silver=mat("Ti | bare","b5bfca",.79,.28)
steel=mat("Steel | galvanized","66727c",.71,.46)
graph=mat("Carbon composite","272d36",.38,.46)
night=mat("Carbon | inset","0d121b",.29,.48)
orange=mat("Rescue | enamel","ed5c0e",.34,.32)
copper=mat("Harness | bronze","b37542",.78,.28)
gold=mat("Kapton","edab42",.82,.29)
ice=mat("Coolant","1ebad4",.44,.25,.15)
lamp=mat("Work light","ffae4b",.12,.26,5)
led=mat("Marker","87edff",.14,.24,3)
concrete=mat("Pad | basalt","505358",.05,.83)
groups={}
def collection(name):
    global tray
    tray=bpy.data.collections.new(name)
    scene.collection.children.link(tray)
    groups[name]=tray
def obj(name,d=None,parent=None,xyz=(0,0,0)):
    ob=bpy.data.objects.new(name,d)
    tray.objects.link(ob)
    ob.parent=parent
    ob.location=xyz
    if not d: ob.empty_display_size=.38
    return ob
class Part:
    def __init__(self,name,parent=None,xyz=(0,0,0)):
        self.name,self.parent,self.xyz=name,parent,xyz
        self.v=[]; self.f=[]; self.mi=[]; self.smooth=[]
        self.materials=[]
    def face(self,f,m,sm=False):
        if m not in self.materials:self.materials.append(m)
        self.mi.append(self.materials.index(m))
        self.f.append(tuple(f))
        self.smooth.append(sm)
    def skin(self,rings,m,cap=True,smooth=False,closed=True,wrinkle=False):
        N=len(rings[0]); start=len(self.v)
        for ring in rings:self.v.extend(ring)
        for k in range(len(rings)-1):
            a=start+k*N
            for j in range(N if closed else N-1):
                b=(j+1)%N
                if wrinkle:
                    self.face([a+j,a+b,a+b+N],m)
                    self.face([a+j,a+b+N,a+j+N],m)
                else:self.face([a+j,a+b,a+b+N,a+j+N],m,smooth)
        if cap:
            last=start+(len(rings)-1)*N
            self.face(range(start+N-1,start-1,-1),m)
            self.face(range(last,last+N),m)
    def box(self,p,d,m,b=0,rot=I):
        w,h,l=[v/2 for v in d]
        b=min(b,w*.96,h*.96,l*.96)
        def rect(x,y,c,z):
            pts=[(-x,-y),(x,-y),(x,y),(-x,y)] if not b else [
               (-x+c,-y),(x-c,-y),(x,-y+c),(x,y-c),(x-c,y),(-x+c,y),(-x,y-c),(-x,-y+c)]
            return [V(p)+rot@V((u,v,z)) for u,v in pts]
        rings=[rect(w,h,b,-l+b),rect(w,h,b,l-b)]
        if b:
            q=b*.54
            rings=[rect(w-q,h-q,b*.55,-l)]+rings+[rect(w-q,h-q,b*.55,l)]
        self.skin(rings,m)
    def lathe(self,p,prof,m,n=32,d=up,cap=True,start=0,arc=tau,smooth=True):
        rot=V(up).rotation_difference(V(d).normalized()).to_matrix()
        closed=arc>=tau-.0001
        angles=[start+arc*i/n for i in range(n+int(not closed))]
        rings=[[V(p)+rot@V((r*cos(a),r*sin(a),z)) for a in angles] for z,r in prof]
        self.skin(rings,m,cap,smooth,closed)
    def drum(self,p,r,h,m,n=20,d=up,b=0):
        q=min(b,h*.48)
        profile=[(-h/2,r),(h/2,r)] if not q else [(-h/2,r-q),(-h/2+q,r),(h/2-q,r),(h/2,r-q)]
        self.lathe(p,profile,m,n,d,smooth=n>8)
    def tube(self,a,b,r,m,n=8):
        delta=V(b)-V(a)
        if delta.length>.0001:self.drum((V(a)+V(b))/2,r,delta.length,m,n,delta)
    def line(self,path,r,m,n=8):
        for a,b in zip(path,path[1:]):self.tube(a,b,r,m,n)
    def ring(self,x,y,z,r,t,m,n=40,d=up):
        a=[i*tau/8 for i in range(9)]
        self.lathe((x,y,z),[(sin(u)*t,r+cos(u)*t) for u in a],m,n,d,False)
    def bolt(self,p,r=.04,m=silver,d=front):
        self.drum(p,r,r*.58,m,6,d)
    def finish(self):
        mesh=bpy.data.meshes.new(self.name+" | geometry")
        mesh.from_pydata(self.v,[],self.f)
        for m in self.materials:mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',self.mi)
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        mesh.update()
        o=obj(self.name,mesh,self.parent,self.xyz)
        return o

def export(name):
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for child in tray.objects:child.select_set(True)
    bpy.context.view_layer.objects.active=tray.objects[0]
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',use_selection=True,
        export_animations=False,export_cameras=False,export_lights=False,export_yup=True,export_apply=False,
        export_texcoords=False,export_tangents=False,export_normals=True)
    print(name,[(o.name,len(o.data.polygons)) for o in tray.objects if o.type=="MESH"])



collection('UMBRA 35 | SUNRISE')
blue=mat('Helios silicon','193465',.48,.25)
glow=mat('Dock amber','ff911d',.14,.22,8)
shell=mat('Frost','b1bcc4',.46,.42)
stripe=mat('Thermal enamel','d4d1bf',.22,.36)
p=Part('Forward collar')
def polar(r,a,y):
    return V((r*cos(a),y,r*sin(a)))
def rot(a):return M.Rotation(-a,3,'Y')
def rb(r,a,y,d,m,b=0):p.box(polar(r,a,y),d,m,b,rot(a))
def annulus(r1,r2,y0,y1,m,n=128):
    p.lathe((0,0,0),[(y0,r2),(y1,r2),(y1,r1),(y0,r1),(y0,r2)],m,n,(0,1,0),False)
def arc(r1,r2,y0,y1,a,span,m,k=6):
    rings=[]
    for i in range(k+1):
        t=a+span*(i/k-.5)
        rings.append([polar(r,t,y) for r,y in [(r1,y0),(r2,y0),(r2,y1),(r1,y1)]])
    p.skin(rings,m)
annulus(3.29,5.39,.34,3.61,graph)
annulus(3.38,4.08,-.14,.4,steel)
annulus(2.85,3.37,2.61,5.16,night)
p.drum((0,5.22,0),3.04,.24,night,64,front)
for y,r,t,m in [(-.16,3.37,.086,silver),(-.15,3.66,.053,copper),(-.16,3.87,.067,graph),(-.19,4.06,.066,silver),(.09,3.29,.06,steel),(.43,3.29,.05,copper),(.98,3.25,.107,steel),(1.28,3.24,.093,copper),(2.36,3.28,.08,silver),(2.64,3.11,.074,copper),(3.04,2.84,.068,steel),(4.03,2.84,.07,copper),(4.97,2.81,.09,steel)]:
    p.ring(0,y,0,r,t,m,96,front)
for k in range(7):
    annulus(5.34,5.52+(k%2)*.08,1.25+.275*k,1.36+.275*k,[steel,copper,graph][k%3])
for i in range(16):
    a=tau*i/16
    arc(4.06,5.42,.064,.98,a,.371,steel)
    arc(4.14,5.53,-.034,.81,a,.316,white)
    arc(4.26,5.396,-.061,.031,a,.31,stripe)
    arc(5.37,5.70,.44,1.49,a,.325,shell)
    arc(5.42,5.75,2.61,3.78,a,.308,white)
    arc(5.64,5.77,2.93,3.07,a,.307,steel)
    arc(4.14,5.52,-.069,-.03,a+.046,.004,steel,1)
    for t in [-.132,.128]:
        for r in [4.35,5.21]:p.bolt(polar(r,a+t,-.081),.039,graph)
    b=a+pi/16
    rb(4.77,b,.07,(1.36,.36,.354),graph,.043)
    rb(4.73,b,-.119,(.64,.055,.156),steel)
    rb(4.71,b,-.151,(.286,.042,.059),lamp)
    for y in [.34,2.43,3.26]:
        rb(5.5,b,y,(.293,.41,.32),steel,.035)
    for h in [0,.085,.17]:
        arc(5.53,5.567,1.63+h,1.679+h,a,.386,copper)
    for k in [-1,1]:
        p.tube(polar(5.62,b+k*.023,.45),polar(5.62,b+k*.023,3.16),.045,silver)
    rb(3.564,a,.0,(.258,.514,.262),graph,.046)
    rb(3.578,a,-.28,(.143,.08,.134),silver)
    for j in range(5):
        t=a-.14+j*.055
        rb(3.87,t,-.16,(.211,.08,.059),graph)
        if i%2==0:rb(3.196,t,.586,(.183,.291,.064),glow,.015)
        if j<3:rb(2.922,t,2.681,(.082,.111,.054),lamp)
    for t in [a+.16,a+.189]:
        rb(3.22,t,1.4,(.112,2.72,.063),steel)
        rb(2.812,t,3.96,(.079,2.17,.048),steel)
    rb(3.16,a,1.76,(.253,.412,.356),graph,.053)
    rb(3.15,a,1.51,(.111,.11,.177),copper)
    if i%4==0:rb(5.734,a,1.12,(.091,.118,.139),led)
p.finish()
# Shared mesh for seven independent pairs of server racks and power wings.
p=Part('Cassette01',None,(0,7.04,0))
p.box((0,0,0),(6.64,7.44,6.14),graph,.62)
p.box((0,.15,0),(6.96,3.89,6.47),white,.61)
p.box((0,1.989,0),(7.028,.253,6.54),steel,.105)
p.box((0,-2.03,0),(7.08,.177,6.48),copper,.064)
for s in sides:
    p.box((s*3.48,.0,.54),(.235,2.05,3.53),shell,.104)
    p.box((s*3.61,.0,.54),(.15,1.774,3.19),graph,.068)
    for j in range(5):
        p.box((s*3.705,-.626+j*.308,.532),(.106,.245,2.89),steel,.041)
        for h in [1.56,1.74]:p.box((s*3.769,-.626+j*.308,h),(.04,.12,.058),lamp)
    for j in range(18):
        p.box((s*3.383,2.791,(j-8)*.255),(.341,1.103,.105),steel,.023)
    for z,m in [(-1.87,copper),(-2.14,silver),(-2.46,copper),(2.73,graph)]:
        p.tube((s*3.547,-3.74,z),(s*3.547,3.74,z),.105,m,12)
        for y in [-2.31,2.22]:p.drum((s*3.547,y,z),.139,.179,steel,12,front)
    for z in [-1.32,-.545]:
        p.tube((s*4.03,-3.74,z),(s*4.03,3.74,z),.103,silver)
        for j in range(8):
            p.tube((s*4.03,-3.74+j*.935,z),(s*4.03,-2.805+j*.935,-1.865-z),.048,steel)
    p.box((s*4.11,.0,-.811),(1.45,1.76,1.44),graph,.108)
    p.drum((s*4.835,0,-.816),.526,.38,gold,20,ax)
    p.box((s*4.313,0,.009),(.803,1.41,.311),white,.044)
    for y in [-.47,.47]:p.box((s*4.492,y,.175),(.12,.12,.04),lamp)
    p.box((s*1.29,.068,3.266),(2.24,2.952,.236),shell,.081)
    p.box((s*1.29,.083,3.421),(1.85,2.637,.13),white,.041)
    for j in range(10):
        p.box((s*1.31,2.273+.118*j,3.055),(2.21,.053,.188),steel)
    for y in [-1.47,1.47]:
        p.box((s*2.466,y,3.243),(.261,.357,.183),graph)
    for side in sides:
        x=s*1.29+side*.768
        for y in [-1.055,1.19]:
            p.drum((x,y,3.494),.05,.025,steel,6)
        p.box((x,.08,3.494),(.034,1.86,.022),steel)
    p.box((s*1.29,.42,3.494),(1.18,.91,.04),graph,.014)
    for j in range(9):
        p.box((s*1.29,.052+j*.091,3.532),(1.074,.041,.045),silver)
    p.box((s*1.29,-.55,3.49),(.935,.31,.05),shell)
    for j in range(5):
        p.box((s*1.29-.293+j*.15,-.55,3.527),(.075,.20,.03),orange,0,R(.36))
    for z in [.26,.34,.42]:
        p.box((s*3.77,-.62,z),(.038,.17,.04),orange)
# Crumpled insulating blanket on the joint
outline=[(-3.47,-2.43),(-2.78,-3.213),(2.78,-3.213),(3.47,-2.43),(3.47,2.43),(2.78,3.213),(-2.78,3.213),(-3.47,2.43)]
rings=[]
for j in range(8):
    ring=[]
    for i,(x,z) in enumerate(outline):
        a,b=outline[(i+1)%8]
        for k in range(21):
            r=1+rng.uniform(-.009,.014)
            ring.append(((x+(a-x)*k/21)*r,-3.62+j*.209+rng.uniform(-.069,.069),(z+(b-z)*k/21)*r))
    rings.append(ring)
p.skin(rings,gold,False,wrinkle=True)
bay=p.finish()
p=Part('Array01',None,(4.97,7.04,-.816))
p.box((9.1,0,0),(18.2,6,.089),blue)
for j in range(9):p.box((.04+2.265*j,0,0),(.047,6.056,.114),graph)
for s in sides:
    p.tube((0,3*s,0),(18.2,3*s,0),.051,silver)
    for j in range(9):
        p.box((.1+2.25*j,3.003*s,0),(.11,.144,.122),copper)
    p.drum((18.2,2.83*s,0),.127,.263,steel,12,front)
    p.box((18.309,2.812*s,0),(.11,.131,.098),led)
p.drum((.07,0,0),.144,6.023,steel,16,front)
wing=p.finish()
p=Part('Radiator01',None,(2.65,7.04,-3.02))
p.box((0,0,-2.5),(.152,4,5),stripe,.067)
for i in range(13):p.box((0,0,-.15-i*.388),(.192,4.015,.042),shell)
for s in sides:
    p.tube((0,1.967*s,0),(0,1.967*s,-5),.082,steel)
    p.drum((0,1.967*s,-.46),.102,.52,copper,10)
p.drum((0,0,0),.176,4.22,steel,12,front)
blade=p.finish()
for i in range(7):
    y=7.04+i*7.48
    if i:obj('Cassette%02d'%(i+1),bay.data,None,(0,y,0))
    for j,s in enumerate((1,-1)):
        n=2*i+j
        panel=wing if not n else obj('Array%02d'%(n+1),wing.data,None,(4.97*s,y,-.816))
        panel.rotation_euler.z=pi*j
        if n<12:
            fin=blade if not n else obj('Radiator%02d'%(n+1),blade.data,None,(s*2.65,y,-3.02))
            fin.rotation_euler.y=-s*.48
p=Part('Aft service')
p.drum((0,57.51,0),2.93,3.83,white,20,front)
for i in range(7):p.drum((0,57+i*.392,0),3.08,.124,steel,20,front)
for y in [6.95,22,44,55]:
    p.drum((0,y,3.55),.736,.74,graph)
    p.drum((0,y,4),.556,.21,white)
    p.drum((0,y,5.06),.051,2.19,silver,10)
    p.drum((0,y,6.19),.084,.15,led,12)
    for s in sides:p.tube((s*.826,y,3.27),(0,y,4.52),.047,steel)
for s in sides:
    p.drum((s*1.8,59.61,0),.684,.98,graph,20,front)
    p.drum((s*1.8,60.08,0),.551,.14,gold,20,front)
p.finish()
export('umbra-dawn')
for k,d,energy,col in [('Sol',(62,32,22),7,(1,.63,.35)),('Earth',(-34,-22,-26),1.31,(.32,.49,1)),('Fill',(24,-31,38),1.42,(.6,.74,1))]:
    data=bpy.data.lights.new(k,'SUN')
    data.energy=energy;data.color=col;data.angle=.03
    o=obj(k,data,None,d);o.rotation_euler=(-V(d)).to_track_quat('-Z','Y').to_euler()
cam=obj('Inspection',bpy.data.cameras.new('Lens'),None,(14,-16,5.84))
cam.rotation_euler=(V((0,10,1.5))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=34
scene.camera=cam
scene.world=bpy.data.worlds.new('Sky')
scene.world.color=(.019,.028,.047)
scene.render.engine='CYCLES';scene.cycles.samples=8
scene.render.resolution_x=1600;scene.render.resolution_y=900
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UMBRA-Sunrise.blend'),compress=True)

