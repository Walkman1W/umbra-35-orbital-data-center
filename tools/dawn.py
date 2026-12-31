"""UMBRA 35 game assets. Run from a clean Blender --background --factory-startup.
No open document is edited. GLB exports are in metres, +Y up after conversion.
Individual hinge pivots are animated in the WebGL scene.
"""
import bpy, math, random, os, sys
from pathlib import Path
from mathutils import Vector as V, Matrix as M
from math import sin, cos, pi, sqrt, tau
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
import insulation
OUT = ROOT / 'outputs' / 'Studio'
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
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'public'/'models'/(name+'.glb')),export_format='GLB',use_selection=True,
        export_animations=False,export_cameras=False,export_lights=False,export_yup=True,export_apply=False,
        export_texcoords=True,export_tangents=False,export_normals=True,
        export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
    print(name,len(tray.objects),'nodes')



collection('U35 | First Light')
blue=mat('Helios silicon','193465',.48,.25)
glow=mat('Dock amber','ff911d',.14,.22,8)
shell=mat('Frost','b1bcc4',.46,.42)
stripe=mat('Thermal enamel','d4d1bf',.22,.36)

# Ring and truss are built as serviceable sectors. Metres. The camera looks
# towards +Y. A positive X wing tips upwards when its barrel turns about -Y.
oxide=mat("Anodized titanium","4b5158",.79,.29)
nickel=mat("Lock jaw","969083",.82,.32)
cable=mat("Ribbed sleeve","121316",.16,.6)
rubber=mat("Gasket","201f1c",.08,.76)
yellow=mat("Lock safety","ff9f11",.41,.34)
door=mat("Pressure enclosure","736f61",.44,.41)
enamel=mat("Pearl ceramic","eee6d6",.23,.42)
lightcoat=mat("Titania enamel","c5cac7",.32,.47)
red=mat("Port","ff380d",.25,.32,3.7)
teal=mat("Starboard","3accca",.25,.32,3.1)
wire=mat("Umbilical braid","665233",.62,.36)
foil=mat("MLI | aluminised polyimide","d9902c",.959,.146)
binding=mat("MLI | woven edge","2f2522",.225,.61)
tape=mat("MLI | seam tape","e6a951",.873,.376)
braid=mat("Sleeved electrical harness","131416",.224,.421)
spun=mat("Metal line | Inconel","8a8490",.823,.219)
bright_ti=mat("Metal line | spun titanium","c5c4c2",.871,.217)
def polar(r,a,y):
    return V((r*cos(a),y,r*sin(a)))
def rot(a):return M.Rotation(-a,3,'Y')
def rb(r,a,y,d,m,b=0):p.box(polar(r,a,y),d,m,b,rot(a))
def annulus(r1,r2,y0,y1,m,n=112):
    p.lathe((0,0,0),[(y0,r2),(y1,r2),(y1,r1),(y0,r1),(y0,r2)],m,n,(0,1,0),False)
def arc(r1,r2,y0,y1,a,span,m,k=6,bevel=0):
    s=min(bevel,(r2-r1)*.4,(y1-y0)*.4)
    pts=[(r1,y0),(r2,y0),(r2,y1),(r1,y1)] if not s else [
      (r1+s,y0),(r2-s,y0),(r2,y0+s),(r2,y1-s),(r2-s,y1),(r1+s,y1),(r1,y1-s),(r1,y0+s)]
    rings=[]
    for i in range(k+1):
        t=a+span*(i/k-.5)
        rings.append([polar(r,t,y) for r,y in pts])
    p.skin(rings,m)
def repeat(ob,prefix,n,period=tau,offset=0):
    for i in range(n):
        angle=i*period/n+offset
        child=ob if not i else obj(prefix+('%02d'%(i+1)),ob.data)
        child.rotation_euler.y=-angle
    return ob
def recess(r,a,y,w,h,metal,light):
    # Front-facing inspection cover. A dark return seam remains behind the slab.
    rb(r,a,y,(w,.034,h),rubber,.014)
    rb(r,a,y-.014,(w-.031,.047,h-.031),metal,.018)
    for x in [-1,1]:
        for z in [-1,1]:
            pt=polar(r,a,y-.044)+rot(a)@V((x*(w/2-.056),0,z*(h/2-.055)))
            p.bolt(pt,.019,oxide)
    if light:rb(r+w*.28,a,y-.044,(.043,.019,h*.57),steel,.005)
def lampbox(r,a,y,n=5):
    rb(r,a,y,(.142,.4,max(.51,n*.081)),steel,.02)
    rb(r-.022,a,y,(.152,.36,max(.44,n*.079)),night,.014)
    for j in range(n):rb(r-.105,a+(j-(n-1)*.5)*.026,y,(.052,.286,.049),glow,.008)
p=Part('Port')
annulus(3.38,5.23,.27,3.52,graph)
annulus(3.326,4.14,-.189,.45,oxide)
annulus(3.08,3.58,.35,3.11,night)
annulus(2.54,3.36,3.12,6.53,rubber)
p.drum((0,6.58,0),2.61,.23,graph,72,front)
for r0,r1,y0,y1,m in [
    (3.49,3.58,-.25,-.15,night),(3.65,3.82,-.213,-.169,cable),(3.99,4.04,-.285,.29,night),
    (3.045,3.11,.431,.91,graph),(3.011,3.14,.94,1.19,steel),(3.03,3.16,1.32,2.31,graph),
    (2.96,3.16,2.53,2.87,oxide),(2.61,3.28,2.922,3.39,steel),(2.683,3.17,2.87,2.95,graph),
    (2.38,2.66,4.95,5.28,steel),(2.33,2.52,5.31,6.02,graph),
    (1.95,2.68,6.01,6.34,oxide),(1.89,2.16,5.93,6.21,night)]:
    annulus(r0,r1,y0,y1,m)
for y,r,t,m in [(-.29,3.37,.063,silver),(-.258,3.47,.046,graph),(-.27,3.57,.04,copper),(-.22,3.86,.045,silver),(-.238,4.06,.038,nickel),(.17,3.28,.048,gold),(.43,3.09,.038,steel),(.94,3.03,.066,oxide),(1.28,3.01,.062,copper),(2.36,3.01,.024,silver),(2.62,2.997,.064,steel),(2.982,2.76,.05,night),(3.04,2.65,.07,nickel),(3.94,2.55,.04,steel),(4.97,2.38,.066,copper),(5.24,2.36,.03,night),(5.78,2.33,.045,silver),(5.97,1.96,.025,copper)]:
    p.ring(0,y,0,r,t,m,112,front)
for k in range(12):
    y=.692+k*.186
    annulus(5.203,5.29+(k%2)*.08,y,y+.092,[steel,night,oxide,graph][k%4])
for i in range(5):
    p.ring(0,1.282+.186*i,0,5.419+[.012,.027,0,.006,.04][i],.078,[cable,silver,night,copper,steel][i],128,front)
p.finish()

# Repeated outer ceramic cassettes, quick disconnects, primary and secondary rails.
p=Part('Armor01')
arc(4.038,5.57,.013,.806,0,.37,steel,8,.036)
arc(4.064,5.56,-.174,.69,0,.347,night,8,.037)
arc(4.124,5.688,-.291,.622,0,.327,enamel,8,.054)
arc(4.128,5.576,-.302,-.244,0,.32,stripe,8,.023)
arc(5.33,5.76,.639,1.21,0,.319,white,8,.031)
arc(5.604,5.75,.599,.642,0,.311,night)
arc(5.38,5.70,2.49,3.71,0,.295,enamel,8,.06)
arc(5.634,5.717,2.664,3.523,0,.223,graph)
arc(5.65,5.743,2.69,3.496,0,.216,stripe,6,.019)
arc(4.13,5.63,-.31,-.278,.046,.0032,rubber,1)
arc(4.14,4.38,-.317,-.293,-.049,.164,graph,4)
for a in [-.122,.129]:
    for r in [4.37,5.213,5.47]:
        p.drum(polar(r,a,-.311),.034,.021,night,9,front)
        p.bolt(polar(r,a,-.334),.019,silver)
for j in range(12):
    a=-.12+j*.013
    rb(4.27,a,-.323,(.163,.012,.018),steel)
recess(4.773,-.028,-.303,.54,.47,enamel,True)
recess(5.339,.11,-.301,.351,.28,lightcoat,False)
for a in [.113,-.116]:
    rb(5.295,a,-.317,(.306,.052,.119),graph,.017)
    rb(5.295,a,-.346,(.228,.024,.059),oxide,.009)
    for r in [5.19,5.4]:
        p.bolt(polar(r,a,-.37),.019,nickel)
    p.tube(polar(5.207,a,-.381),polar(5.39,a,-.381),.012,silver)
rb(4.688,-.143,-.336,(.347,.04,.094),cable,.008)
for i in range(4):
    p.box(polar(4.57+i*.079,-.143,-.361),(.044,.014,.089),yellow,0,rot(.392))
# Inter-panel pressure locks, guards and wiring
b=pi/16
rb(4.72,b,.013,(1.417,.46,.351),night,.038)
rb(4.744,b,-.21,(1.096,.105,.234),steel,.036)
rb(4.744,b,-.263,(.72,.077,.197),oxide,.018)
rb(4.744,b,-.308,(.382,.033,.037),lamp)
for r in [4.32,5.147]:
    rb(r,b,-.272,(.152,.113,.241),nickel,.027)
    p.bolt(polar(r,b,-.34),.044,night)
for y in [.28,1.08,2.42,3.25]:
    rb(5.51,b,y,(.338,.251,.201),oxide,.021)
    rb(5.676,b,y,(.121,.149,.118),silver,.019)
for k in sides:
    a=b+k*.021
    p.tube(polar(5.561,a,.37),polar(5.561,a,3.201),.036,silver)
    p.tube(polar(5.56,a,.431),polar(5.56,a,1.17),.057,oxide)
    p.tube(polar(5.56,a,2.354),polar(5.56,a,3.17),.066,night)
for a in [-.111,-.068,.093,.117]:
    p.line([polar(5.491,a,.93),polar(5.534,a,1.26),polar(5.61,a+.019,1.54),polar(5.592,a+.021,1.95),polar(5.561,a,2.42),polar(5.435,a,2.68)],.046,cable)
    for y in [1.239,1.934,2.37]:
        p.drum(polar(5.55 if y!=1.934 else 5.6,a if y!=1.934 else a+.019,y),.063,.044,nickel,8,front)
for j in [0,.08,.16,.24]:
    arc(5.5,5.554,2.157+j,2.201+j,.011,.347,graph if j else copper)
for a in [.068,-.09]:
    rb(5.492,a,1.88,(.22,.571,.231),oxide,.032)
    rb(5.632,a,1.89,(.097,.362,.183),steel,.018)
    p.bolt(polar(5.702,a,1.92),.041,cable,polar(1,a,0))
repeat(p.finish(),'Armor',16)

p=Part('Crown01')
# Twin pairs of hook brackets over fine split rings.
for a in [-.158,.087,.152]:
    rb(3.172,a,1.981,(.12,1.774,.047),steel)
    rb(2.509,a,4.178,(.072,1.838,.054),oxide)
    rb(2.522,a,4.711,(.045,.582,.078),copper)
arc(2.958,3.047,1.344,2.328,0,.369,oxide)
arc(2.934,3.001,1.429,2.238,0,.264,graph)
arc(2.469,2.643,3.617,4.88,0,.343,graph)
arc(2.463,2.517,3.638,4.86,0,.322,oxide)
arc(2.469,2.581,3.827,4.242,.122,.041,graph)
arc(3.018,3.211,.388,.85,0,.365,oxide)
arc(3.004,3.064,.409,.843,0,.312,cable)
for i in range(9):
    a=-.14+i*.035
    rb(3.729,a,-.234,(.139,.044,.046),steel)
    for r in [3.608,3.959]:
        rb(r,a,-.24,(.098,.082,.021),graph)
    rb(3.164,a,.32,(.219,.256,.044),night)
    if i%2==0:
        p.bolt(polar(3.918,a,-.239),.018,steel)
for j in range(6):
    rb(2.934,-.078+j*.031,1.842,(.057,.38,.048),night)
for k in sides:
    a=.028*k
    rb(3.693,a,-.277,(.694,.233,.098),oxide,.021)
    rb(3.634,a,-.442,(.498,.203,.102),nickel,.022)
    rb(3.37,a,-.377,(.231,.31,.12),silver,.041)
    rb(3.235,a,-.256,(.179,.179,.141),nickel,.025)
    p.drum(polar(3.424,a,-.528),.078,.129,oxide,12,rot(a)@V((0,0,1)))
    p.bolt(polar(3.703,a,-.546),.031,graph)
for r in [3.385,3.941]:
    rb(r,0,-.258,(.23,.272,.338),graph,.044)
rb(3.654,0,-.349,(.194,.136,.142),copper,.02)
for j in range(3):
    rb(3.064,.141,1.43+.159*j,(.056,.105,.138),steel)
rb(2.931,.137,1.724,(.112,.55,.041),nickel)
rb(2.521,.023,4.365,(.157,.368,.293),graph,.018)
repeat(p.finish(),'Crown',16)
p=Part('Lamp01')
for j in range(6):
    a=-.081+j*.033
    rb(3.206,a,.046,(.058,.28,.063),glow,.008)
    rb(2.665,a,2.904,(.105,.063,.055),glow,.01)
    rb(3.123,a,1.02,(.055,.097,.059),steel,.009)
arc(3.228,3.362,-.027,.254,0,.215,graph)
arc(2.657,2.799,2.949,3.07,0,.215,rubber)
for j in sides:
    rb(3.213,.113*j,.066,(.184,.193,.038),nickel,.016)
lampbox(2.976,0,.62,9)
lampbox(2.469,0,3.375,4)
lampbox(2.244,0,5.776,3)
rb(2.68,0,3.03,(.221,.173,.243),graph,.034)
for i in sides:
    p.line([polar(5.46,.013*i,1.217),polar(5.663,.026*i,1.339),polar(5.739,.041*i,1.554),polar(5.755,.043*i,1.994),polar(5.658,.076*i,2.358),polar(5.35,.086*i,2.637)],.064,gold)
    for j in range(6):
        p.drum(polar(5.748,.042*i,1.624+.065*j),.074,.016,wire,9,front)
    p.drum(polar(5.748,.042*i,1.755),.076,.056,steel,9,front)
for k in range(7):
    rb(2.776,-.175+k*.055,2.889,(.126,.061,.037),nickel)
repeat(p.finish(),'Lamp',8,offset=pi/8)

# Recessed cargo access vestibule with double doors, service platform,
# side access rungs and a port/starboard pair of lined windows.
p=Part('Airlock')
p.drum((0,6.319,0),2.213,.296,oxide,40,front)
p.drum((0,6.136,0),1.84,.18,steel,16,front,.052)
p.ring(0,6.04,0,1.761,.056,graph,64,front)
p.box((0,5.981,.016),(2.13,.34,2.482),night,.13)
for s in sides:
    p.box((s*.493,5.792,.003),(.957,.18,2.262),door,.079)
    p.box((s*.496,5.698,.271),(.652,.037,.897),steel,.014)
    p.box((s*.496,5.667,.282),(.41,.059,.68),rubber,.021)
    p.box((s*.496,5.626,.287),(.322,.052,.607),night,.02)
    for z in [-.769,.797]:
        p.box((s*.866,5.637,z),(.242,.147,.09),nickel,.025)
        p.bolt((s*.829,5.554,z),.026,graph)
    p.box((s*.504,5.659,-.651),(.665,.049,.529),oxide,.018)
    p.box((s*.493,5.628,-.65),(.587,.036,.446),door,.015)
    p.line([(s*.13,5.631,.02),(s*.13,5.477,.02),(s*.13,5.477,-.27),(s*.13,5.632,-.27)],.027,steel)
    p.box((s*1.068,5.762,0),(.087,.103,.566),night)
    for j in range(5):
        p.box((s*1.073,5.689,.18-.09*j),(.036,.039,.062),lamp)
    p.box((s*2.48,1.403,-.656),(.69,2.56,.108),steel,.024)
    for j in range(16):p.box((s*2.509,.203+.149*j,-.588),(.522,.039,.036),graph)
    for y in [.18,1.356,2.414]:
        p.tube((s*2.17,y,-.62),(s*2.17,y,.092),.019,yellow)
        p.tube((s*2.17,y,-.62),(s*2.78,y,-1.262),.028,graph)
    for z in [-.277,.084]:
        p.line([(s*2.183,2.58,z),(s*2.183,.16,z),(s*2.718,.16,z)],.018,yellow)
    # The guide rails turn back into the frame. Return brackets and
    # intermediate landings lead to the impassable pressure hatch.
    for y in [.16,1.356,2.55]:
        p.drum((s*2.172,y,-.563),.044,.08,steel,10)
        for z in [-.277,.084]:
            p.drum((s*2.178,y,z),.026,.063,graph,10,(0,1,0))
    p.tube((s*2.179,2.567,.089),(s*2.179,2.567,-.627),.022,yellow)
    # Four 155 mm descending guide steps. The non-slip treads span the
    # seam between the side platforms and the central cargo deck.
    incline=R(s*.703)
    for j in range(5):
        x=s*(2.275-j*.241)
        y=2.592+j*.274
        z=-.618-j*.155
        p.box((x,y,z),(.614,.392,.074),steel,.021,incline)
        p.box((x,y,z+.034),(.59,.36,.038),graph,.012,incline)
        for a in range(4):
            pp=V((x,y,z+.057))+incline@V((0,-.147+a*.088,0))
            p.box(pp,(.548,.023,.013),yellow if a==0 else oxide,0,incline)
        for side in [-1,1]:
            pt=V((x,y,z))+incline@V((side*.286,-.016,0))
            p.bolt(pt+V((0,0,.059)),.014,nickel,up)
    for k in [-1,1]:
        a=V((2.326*s,2.53,-.674))+incline@V((k*.25,0,0))
        b=V((1.236*s,3.797,-1.329))+incline@V((k*.25,0,0))
        p.tube(a,b,.053,graph)
        p.drum(a,.068,.197,steel,8,front)
        p.drum(b,.068,.22,steel,8,front)
        if k==s:
            upper=a+V((0,0,.766))
            lower=b+V((0,0,.766))
            p.line([a,upper,lower,b],.021,yellow)
            p.tube(a+V((0,0,.399)),b+V((0,0,.399)),.018,yellow)
            p.line([(s*2.714,.166,.082),(s*2.732,1.382,.082),upper],.018,yellow)
            p.tube((s*2.732,1.382,.082),(s*2.732,1.382,-.66),.019,yellow)
    for j in range(2):
        x=s*(.76+.397*j)
        p.tube((x,3.63,-1.28),(x,5.688,-1.28),.043,graph)
for i in range(9):
    p.box((0,3.778+.249*i,-1.264),(2.509,.233,.073),oxide,.017)
    # Individually recessed grips on the cargo transfer deck.
    for k in [-1,1]:
        p.box((k*.398,3.778+.249*i,-1.227),(.676,.096,.006),graph)
        p.box((k*.398,3.778+.249*i,-1.223),(.595,.054,.006),steel)
        p.bolt((k*.846,3.778+.249*i,-1.222),.023,silver,up)
p.box((0,3.632,-1.288),(2.537,.096,.144),graph,.015)
for i in range(19):
    p.box((-1.139+i*.126,3.579,-1.279),(.061,.016,.056),yellow,0,rot(.27))
for s in sides:
    # Threshold rails, hydraulic interlocks and manual release guides.
    p.box((s*1.31,4.843,-1.325),(.115,1.873,.223),steel,.027)
    p.box((s*1.262,4.88,-1.214),(.073,1.774,.059),nickel,.009)
    p.box((s*1.239,4.843,-1.16),(.057,1.797,.057),yellow,.012)
    p.box((s*1.035,5.748,.071),(.111,.171,2.042),oxide,.026)
    p.box((s*.07,5.674,.42),(.033,.055,1.28),steel,.011)
    p.box((s*.047,5.659,-.611),(.03,.047,.783),rubber)
    for z in [-.733,-.26,.264,.747]:
        p.box((s*1.012,5.62,z),(.122,.181,.127),graph,.018)
        p.drum((s*1.011,5.51,z),.039,.07,steel,10,front)
        p.bolt((s*1.011,5.468,z),.021,nickel)
        p.tube((s*1.013,5.658,z),(s*1.289,5.814,z),.034,oxide)
    for j in [-1,1]:
        for k in [-1,1]:
            x=s*(.496+.265*j)
            p.bolt((x,5.663,.276+.38*k),.023,night)
            p.bolt((x,5.588,-.647+.175*k),.014,steel)
    p.box((s*.485,5.66,.932),(.51,.06,.122),rubber,.018)
    p.box((s*.485,5.613,.935),(.445,.043,.075),steel,.009)
    p.box((s*.608,5.586,.935),(.122,.026,.035),led,.006)
    for j in range(5):
        p.box((s*(.304+.049*j),5.584,.933),(.022,.024,.041),graph)
    for z in [-.28,.019]:
        p.drum((s*.13,5.641,z),.064,.152,graph,12,front)
        p.drum((s*.13,5.56,z),.045,.041,steel,10,front)
    p.tube((s*.13,5.477,-.244),(s*.13,5.477,-.015),.033,yellow)
    p.box((s*.505,5.701,-1.048),(.502,.035,.057),graph)
    for j in range(5):
        p.box((s*(.32+.089*j),5.676,-1.048),(.044,.035,.034),steel)
    for y in [.3,1.19,2.242]:
        p.box((s*2.54,y,-.758),(.666,.122,.172),oxide,.012)
        p.tube((s*2.177,y,-.788),(s*2.698,y,-1.28),.04,steel)
        p.box((s*2.578,y,-.563),(.257,.047,.032),lamp)
p.box((0,5.898,1.251),(1.788,.1,.144),graph,.025)
p.box((0,5.837,1.248),(1.54,.036,.056),lamp)
# Interlocked pressure seals, blue-lit viewports, grooves in a cargo deck
# and a second line of light at the far end of the vestibule.
for s in sides:
    for j in range(8):
        p.box((s*.989,3.725+j*.253,-1.219),(.059,.131,.017),lamp if j in [0,3,6] else yellow)
    p.box((s*.496,5.59,.55),(.287,.035,.023),led)
    p.tube((s*1.317,5.847,-.98),(s*1.317,5.847,.967),.053,steel)
    for z in [-.866,-.344,.297,.855]:
        p.drum((s*1.317,5.847,z),.073,.11,copper,10)
    p.box((s*.897,5.605,-.251),(.104,.046,.462),steel,.013)
    for j in range(4):
        p.box((s*.892,5.557,-.113-.086*j),(.069,.044,.041),yellow)
    for j in range(8):
        p.tube((s*1.72,3.59+j*.249,-1.515),(s*2.131,3.59+j*.249,-.926),.037,silver)
    for z in [.326,.437,.544]:
        p.tube((s*2.386,3.527,z),(s*2.386,5.055,z),.042,graph if z<.5 else copper)
    for k in [-1,1]:
        a=(k*.31)+(pi if s==-1 else 0.)
        rb(2.191,a,5.22,(.15,.32,.254),oxide,.029)
        rb(2.187,a,5.037,(.076,.054,.168),lamp,.012)
for i in range(12):
    a=tau*i/12
    rb(1.738,a,6.006,(.153,.083,.144),graph,.016)
    p.bolt(polar(1.744,a,5.949),.038,silver)
for k in range(4):
    a=k*pi/2
    rb(5.786,a,1.105,(.12,.22,.139),graph,.015)
    rb(5.86,a,1.105,(.071,.116,.09),led,.011)
    rb(4.024,a,-.39,(.182,.243,.236),oxide,.031)
    rb(4.024,a,-.523,(.117,.033,.051),led if k%2 else lamp)
p.finish()
# Shared mesh for seven independent pairs of server racks and power wings.
def barrel_shell(y,width,length,height,b,m):
    # Hollow octagonal pressure decks keep the approach path to the inner
    # pressure hatch free of cross-members and the facing faces of the racks.
    X=width/2;Z=height/2
    border=[(-X,-Z+b),(-X,Z-b),(-X+b,Z),(X-b,Z),(X,Z-b),(X,-Z+b),(X-b,-Z),(-X+b,-Z)]
    line=[]
    for i,(x,z) in enumerate(border):
        x1,z1=border[(i+1)%8]
        for j in range(10 if i%2==0 else 2):
            u=j/(10. if i%2==0 else 2.)
            line.append(V((x*(1-u)+x1*u,0,z*(1-u)+z1*u)))
    inner=[v.normalized()*2.664 for v in line]
    cuff=[]
    for h,pts in [(-1,line),(1,line),(1,inner),(-1,inner),(-1,line)]:
        cuff.append([v+V((0,y+h*length/2,0)) for v in pts])
    p.skin(cuff,m,False)
p=Part('Cassette01',None,(0,7.04,0))
barrel_shell(0,6.64,7.44,6.14,.62,graph)
barrel_shell(.15,6.96,3.89,6.47,.61,white)
barrel_shell(1.989,7.028,.253,6.54,.105,steel)
barrel_shell(-2.03,7.08,.177,6.48,.064,copper)
for s in sides:
    p.box((s*3.48,.0,.54),(.235,2.05,3.53),shell,.104)
    p.box((s*3.61,.0,.54),(.15,1.774,3.19),graph,.068)
    for j in range(5):
        p.box((s*3.705,-.626+j*.308,.532),(.106,.245,2.89),steel,.041)
        for h in [1.56,1.74]:p.box((s*3.769,-.626+j*.308,h),(.04,.12,.058),lamp)
    for j in range(18):
        p.box((s*3.383,2.791,(j-8)*.255),(.341,1.103,.105),steel,.023)
    for z,m in [(-1.87,copper),(-2.14,bright_ti),(-2.46,copper)]:
        p.tube((s*3.547,-3.74,z),(s*3.547,3.74,z),.105,m,12)
        for y in [-2.31,2.22]:p.drum((s*3.547,y,z),.139,.179,steel,12,front)
    for z in [-1.32,-.545]:
        p.tube((s*4.03,-3.74,z),(s*4.03,3.74,z),.103,bright_ti,12)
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

    # Exposed thermal runs, support bearings and primary rack door seams.
    for z in [-2.418,2.415]:
        p.box((s*3.487,-.041,z),(.064,3.36,.026),oxide)
        p.box((s*3.523,-.07,z-.053),(.063,1.44,.037),steel)
        for j in [-1.52,-.96,.972,1.524]:
            p.bolt((s*3.534,j,z),.043,graph,(s,0,0))
    for t in sides:
        p.box((s*3.502,1.484*t,.41),(.044,.027,3.57),graph)
        p.box((s*3.557,1.389*t,1.769),(.132,.132,.441),silver,.031)
        p.box((s*3.727,t*.786,.119),(.119,.099,1.362),oxide,.021)
    for j in range(4):
        p.box((s*3.77,-.42+j*.274,-.223),(.058,.083,.279),night)
    p.box((s*3.513,.038,2.523),(.131,1.279,.189),rubber,.023)
    for j in range(10):
        p.box((s*3.589,-.517+j*.114,2.527),(.027,.071,.097),orange if j==0 else steel)
    insulation.harness(p,s,braid,oxide,bright_ti,night,nickel,enamel)
    # Stand off the pipe so the inboard sockets remain accessible.
    p.tube((s*3.711,-3.739,2.813),(s*3.711,3.739,2.813),.1,spun,20)
    for j in [-3.648,-2.012,1.561,3.541]:
        p.drum((s*3.711,j,2.813),.132,.13,bright_ti,16,front,.012)
        p.drum((s*3.711,j-.082,2.813),.111,.026,rubber,12,front)
        p.box((s*3.397,j,2.813),(.619,.094,.183),oxide,.023)
    # Raised label. Keep the plate and lettering above the status lamps,
    # even viewed obliquely from the neighbouring bay.
    p.box((s*3.651,.018,2.219),(.248,1.647,.383),graph,.045)
    p.box((s*3.78,.018,2.219),(.049,1.627,.353),enamel,.023)
    for end in [-1,1]:
        for z in [2.116,2.319]:
            p.bolt((s*3.812,.018+end*.743,z),.025,oxide,(s,0,0))
    p.box((s*4.094,.006,-.016),(.804,1.319,.14),oxide,.047)
    p.box((s*4.29,.013,.177),(.482,.847,.119),graph,.035)
    for j in range(6):
        p.box((s*4.29,-.306+j*.126,.25),(.417,.05,.021),steel)
    for y in [-.766,.764]:
        p.drum((s*4.513,y,-.818),.311,.446,oxide,16,front)
        p.drum((s*4.513,y*1.23,-.818),.261,.238,steel,12,front)
        p.drum((s*4.513,y*1.371,-.818),.173,.099,cable,12,front)
    for j in range(5):
        p.drum((s*(4.637+j*.078),0,-.816),.516-j*.036,.047,steel if j%2==0 else copper,20,ax)
    p.box((s*4.72,0,-.175),(.206,1.363,.203),graph,.022)
    p.tube((s*4.176,-3.74,-.287),(s*4.176,3.74,-.287),.066,bright_ti,12)
    for z,m in [(-1.647,copper),(-1.386,oxide)]:
        p.tube((s*4.07,-3.732,z),(s*4.07,3.74,z),.119,m,12)
        for y in [-3.254,-1.11,1.099,3.257]:
            p.drum((s*4.07,y,z),.151,.147,nickel,10,front)
    p.box((s*2.649,0,-3.276),(.547,4.093,.233),graph,.033)
    for j in sides:
        p.drum((s*2.649,1.976*j,-3.326),.252,.412,steel,12,front)
        p.box((s*2.643,j*1.062,-3.307),(.44,.188,.35),oxide,.037)
    for j in [0,.128,.25]:
        p.line([(s*2.538,2.368,-3.269-j*.56),(s*2.33,2.368,-3.436-j*.56),(s*1.64,2.368,-3.357-j*.56),(s*1.53,2.368,-3.103)],.034,copper if j else ice)
    p.box((s*1.075,0,-3.06),(1.732,3.991,.211),shell,.066)
    p.box((s*1.075,0,-3.177),(1.382,3.659,.064),steel)
    p.box((s*1.075,0,-3.219),(1.332,3.583,.06),lightcoat)
    for j in range(8):
        p.box((s*.953,.21+j*.166,-3.266),(.82,.109,.092),graph)
    for j in [-2.998,-2.727,-2.494]:
        p.drum((s*2.919,j,3.082),.055,.052,steel,8)
    # Hinged corners on the far side of the multilayer thermal blanket.
    for t in sides:
        p.tube((s*3.366,-3.651,t*2.616),(s*3.366,-2.079,t*2.616),.068,steel)
        p.box((s*3.497,-2.165,t*2.222),(.083,.19,.471),oxide,.017)
    for j in range(8):
        p.box((s*3.596,2.834,(j-3)*.528),(.119,1.267,.032),nickel)
    for y in [2.187,3.485]:
        p.box((s*3.374,y,.278),(.447,.124,4.977),oxide,.04)
    for y in [-1.462,1.48]:
        p.box((s*3.558,y,.094),(.14,.325,2.74),shell,.03)
        p.box((s*3.645,y,1.037),(.052,.266,.374),steel,.018)
        for z in [.969,1.112]:
            p.box((s*3.677,y,z),(.018,.171,.063),night)
        p.box((s*3.64,y,-.025),(.07,.19,1.29),enamel,.026)
        for z in [-.772,-.922,-1.08]:
            p.bolt((s*3.641,y,z),.043,nickel,ax)
    p.box((s*3.497,-.262,2.137),(.132,1.678,.508),shell,.041)
    p.box((s*3.583,-.262,2.137),(.073,1.606,.456),enamel,.023)
    p.box((s*3.581,.973,2.137),(.116,.639,.456),white,.031)
    for j in range(4):
        p.box((s*3.648,.781+j*.123,2.137),(.031,.052,.241),orange,0,M.Rotation(.44,3,'X'))
    for j in range(6):
        p.drum((s*3.747,-.62+j*.24,-.72),.049,.078,lamp if j in [0,5] else nickel,6,ax)
# Tailored insulating gores and continuous binding. Reuse a single shared
# geometry and chart for all seven modules of the pressure spine.
charts=insulation.sheet(p,foil,oxide,tape,binding,nickel,night)
bay=p.finish()
insulation.unfold(bay.data,charts)
# The photovoltaic strips are separate from the 6.05 m drum. Array extension
# keeps the blanket cell pitch fixed. Hinge transforms are independent.
p=Part('Array01',None,(4.97,7.04,-.816))
p.box((9.1,0,0),(18.2,6,.067),blue)
for j in range(9):p.box((.04+2.265*j,0,0),(.039,6.046,.084),graph)
for s in sides:
    p.tube((0,3*s,0),(18.2,3*s,0),.039,silver)
    for j in range(9):
        p.box((.1+2.25*j,3.003*s,0),(.086,.121,.109),copper)
        p.box((.1+2.25*j,3.003*s,.06),(.046,.051,.032),silver)
    p.drum((18.2,2.83*s,0),.099,.226,steel,12,front)
    p.box((18.293,2.812*s,0),(.116,.124,.092),led)
    p.tube((0,2.984*s,-.086),(.889,2.457*s,-.084),.044,oxide)
    # Connector box, braided signal harness and dual pad on the tip rail.
    p.box((18.207,2.69*s,0),(.268,.29,.201),nickel,.041)
    p.box((18.192,2.561*s,.048),(.243,.16,.173),steel,.033)
    p.box((18.367,2.667*s,.012),(.099,.11,.145),lamp,.015)
    p.box((18.16,2.664*s,.117),(.125,.196,.043),shell,.011)
    p.box((.859,2.98*s,.009),(.48,.116,.148),nickel,.017)
    for j in [.62,1.1]:
        p.box((j,2.978*s,.007),(.064,.137,.155),graph)
    for j in range(8):
        p.box((1.18+2.25*j,3.004*s,.034),(.057,.086,.079),gold)
p.drum((.07,0,0),.144,6.023,steel,16,front)
p.tube((18.217,-2.91,0),(18.217,2.91,0),.064,oxide)
wing=p.finish()
p=Part('Drum01',None,(4.97,7.04,-.816))
p.drum((.181,0,0),.22,6.119,steel,20,front)
for j in range(8):p.drum((.181,-2.99+j*.854,0),.25,.062,oxide,12,front)
for s in sides:
    p.drum((.181,2.999*s,0),.326,.241,cable,16,front)
    p.drum((.181,3.114*s,0),.242,.118,steel,16,front)
    p.drum((.181,3.172*s,0),.173,.093,copper,16,front)
drum=p.finish()
def leaf(name,tip):
    p=Part(name+'01',None,(2.65,7.04,-3.341-(2.5 if tip else 0)))
    p.box((0,0,-1.25),(.152,4,2.454),enamel,.056)
    for i in range(14):p.box((0,0,-.127-i*.169),(.177,3.931,.021),oxide if i in [0,13] else shell)
    for s in sides:
        p.tube((0,1.967*s,-.057),(0,1.967*s,-2.444),.082,steel)
        p.drum((0,1.967*s,-.407),.102,.48,copper,10)
        p.box((0,s*1.818,-1.249),(.21,.078,2.432),stripe)
        for z in [-.661,-1.798]:
            p.box((0,1.787*s,z),(.227,.226,.112),steel)
            p.bolt((.127,1.787*s,z),.037,graph,ax)
        p.box((0,.017*s,-1.274),(.197,.039,2.341),stripe)
        for j in range(2):
            p.drum((0,1.967*s,-.793-j*1.212),.101,.137,oxide,10)
        p.box((0,s*1.424,-.069 if tip else -2.434),(.262,.283,.141),oxide,.027)
    if not tip:p.drum((0,0,0),.176,4.22,steel,12,front)
    else:p.drum((0,0,-2.452),.098,4.02,oxide,12,front)
    for i in range(int(tip),11,2):
        p.drum((0,-1.753+i*.347,0 if tip else -2.5),.079,.304,nickel,10,front)
    return p.finish()
blade=leaf('Radiator',False)
blade_tip=leaf('FinTip',True)
for i in range(7):
    y=7.04+i*7.48
    if i:obj('Cassette%02d'%(i+1),bay.data,None,(0,y,0))
    for j,s in enumerate((1,-1)):
        n=2*i+j
        panel=wing if not n else obj('Array%02d'%(n+1),wing.data,None,(4.97*s,y,-.816))
        roller=drum if not n else obj('Drum%02d'%(n+1),drum.data,None,(4.97*s,y,-.816))
        panel.rotation_euler.z=roller.rotation_euler.z=pi*j
        if n<12:
            fin=blade if not n else obj('Radiator%02d'%(n+1),blade.data,None,(s*2.65,y,-3.341))
            tip=blade_tip if not n else obj('FinTip%02d'%(n+1),blade_tip.data)
            tip.parent=fin
            tip.location=(0,0,-2.5)
p=Part('Aft')
# Aft twin optical relay. Its matching pair of gimbals is loaded from the
# service pack by the game. Dimensions are in metres, local +Y points aft.
back=(0,1,0)
p.drum((0,57.705,0),2.93,3.44,graph,64,front)
for i in range(7):p.drum((0,57+i*.392,0),3.08,.124,steel,64,front,.029)
for r0,r1,y0,y1,m in [
   (2.18,2.93,59.387,59.695,oxide),(2.883,2.96,59.524,59.703,night),
   (2.32,2.44,59.642,59.752,steel),(2.391,2.415,59.746,59.786,nickel),
   (1.985,2.139,59.434,59.662,night),(2.027,2.08,59.662,59.723,steel),
   (2.013,2.025,59.664,59.718,nickel)]:
    annulus(r0,r1,y0,y1,m,80)
p.drum((0,59.481,0),2.056,.097,oxide,80,back)
for r,t,y,m in [(2.89,.031,59.716,silver),(2.321,.027,59.74,graph),(2.063,.031,59.728,nickel),(1.951,.028,59.676,wire),(1.92,.013,59.691,copper)]:
    p.ring(0,y,0,r,t,m,80,back)
for n in range(24):
    a=n*tau/24
    arc(2.413,2.859,59.682,59.817,a,tau/24-.0038,enamel,5,.024)
    p.bolt(polar(2.929,a,59.716),.027,steel,back)
    p.bolt(polar(2.929,a,59.731),.015,graph,back)
    for v in [-1,1]:
        p.bolt(polar(2.49,a+.106*v,59.823),.014,nickel,back)
    if n%6==0:
        rb(2.633,a,59.819,(.39,.026,.282),graph,.011)
        rb(2.633,a,59.848,(.359,.043,.254),steel,.016)
        p.drum(polar(2.633,a,59.883),.073,.038,night,16,back)
        p.ring(*polar(2.633,a,59.899),.083,.012,silver,16,back)
        for v in [-1,1]:
            for w in [-1,1]:p.bolt(polar(2.633+.122*v,a+.032*w,59.874),.018,graph,back)
    if n%3==0:
        rb(2.184,a,59.638,(.294,.187,.134),oxide,.025)
        p.bolt(polar(2.221,a,59.756),.029,nickel,back)
    else:
        rb(2.124,a,59.524,(.217,.109,.191),cable,.018)
        if n%6 in [1,2,4,5]:
            arc(2.132,2.286,59.499,59.617,a,.239,gold,4,.027)
            for j in range(4):
                rb(2.211,a-.086+.058*j,59.627,(.126,.031,.043),gold,.011)
    if n%3==1:
        rb(1.981,a,59.715,(.164,.091,.094),steel,.019)
        p.bolt(polar(1.989,a,59.765),.026,silver,back)
for a in [pi*.208,pi*.792]:
    center=polar(2.676,a,59.931)
    p.drum(center,.124,.256,oxide,16,back,.019)
    p.drum(polar(2.676,a,60.063),.091,.072,teal if a<pi/2 else red,16,back,.018)
    p.ring(*polar(2.676,a,60.066),.106,.012,steel,24,back)
for a in [-pi*.281,-pi*.719]:
    rb(2.651,a,59.862,(.353,.086,.223),orange,.032)
    rb(2.651,a,59.922,(.213,.063,.135),graph,.017)
    rb(2.651,a,59.956,(.16,.049,.084),nickel,.012)
for k in range(4):
    a=(k+.5)*pi/2
    rb(1.845,a,59.626,(.186,.134,.262),steel,.022)
    rb(1.78,a,59.697,(.194,.109,.219),nickel,.019)
    rb(1.695,a,59.725,(.054,.049,.182),lamp,.017)
    rb(1.742,a,59.769,(.111,.053,.242),graph,.016)
# Insulated service ports. The black recess is modelled as stepped rings.
for s in sides:
    x=s*1.244
    def flange(prof,m):
        p.lathe((x,59.517,0),prof,m,48,back,False)
    flange([(0,.688),(.109,.681),(.178,.651),(.178,.52),(.028,.52)],graph)
    flange([(.147,.628),(.19,.621),(.208,.6),(.208,.527),(.186,.502),(.166,.51)],steel)
    flange([(.198,.535),(.235,.557),(.288,.551),(.307,.523),(.307,.492),(.266,.474),(.196,.469)],gold)
    flange([(.293,.499),(.304,.489),(.304,.448),(.056,.422),(.029,.406)],rubber)
    p.drum((x,59.554,0),.426,.028,night,48,back)
    for t,r in enumerate([.421,.432,.439,.449]):
        p.ring(x,59.603+t*.061,0,r,.016,cable,40,back)
    for j in range(10):
        a=j*tau/10
        p.bolt((x+.591*cos(a),59.731,.591*sin(a)),.024,night,back)
    for z in [-.755,.755]:
        p.box((x,59.581,z),(.767,.081,.057),nickel,.019)
        for i in [-1,1]:p.bolt((x+.29*i,59.634,z),.019,graph,back)
    for offs,m in [(0,copper),(.061,wire)]:
        path=[(s*x0,59.657,z) for x0,z in [(.039,1.802+offs),(.283,1.792+offs),(.512,1.69+offs),(.658,1.49+offs),(.684,1.33+offs)]]
        path+=[(s*(.66+offs),59.657,z) for z in [1.168,.436,-.772,-1.316]]
        path+=[(s*x0,59.657,-z) for x0,z in [(.655+offs,1.559),(.547+offs,1.689),(.417,1.768+offs),(.282,1.796+offs),(.039,1.802+offs)]]
        p.line(path,.023,m,10)
    for z in [-1.095,.0,1.095]:
        p.box((s*.686,59.668,z),(.242,.103,.158),steel,.021)
        p.box((s*.686,59.742,z),(.136,.064,.148),nickel,.012)
        p.bolt((s*.691,59.789,z),.026,graph,back)
    for k in range(3):
        x0=s*(.049+.087*k)
        p.line([(x0,59.596,-2.16),(x0,59.83,-1.963),(x0,59.873,-1.828),(x0,59.855,-1.549)],.032,cable)
        p.drum((x0,59.856,-1.531),.044,.143,steel,10)
    for j in range(3):
        z=[1.15,.06,-1.05][j]
        p.box((s*.472,59.831,z),(.143,.122,.167),orange if j==1 else oxide,.023)
        for off in [-.043,.043]:p.bolt((s*.46,59.898,z+off),.017,nickel,back)
p.box((0,59.618,0),(1.11,.176,3.267),night,.081)
p.box((0,59.733,0),(1.062,.188,3.189),stripe,.079)
p.box((0,59.816,0),(.914,.083,2.998),lightcoat,.04)
for s in sides:
    for j in range(7):
        for k in range(9):
            x=(j-3)*.088+(.022 if k%2==0 else -.022)
            p.drum((x,59.86,s*(.365+k*.085)),.045,.012,night,6,back)
    for x in [-.33,.33]:p.bolt((x,59.871,s*1.407),.021,graph,back)
    p.box((0,59.869,s*.115),(.591,.064,.124),oxide,.021)
    p.box((0,59.908,s*.115),(.54,.022,.094),night,.008)
    for j in range(7):p.box(((j-3)*.065,59.932,s*.113),(.033,.034,.029),glow,.005)
# Low-profile trussed azimuth bearing beds, carrying the moving telescopes.
for s in sides:
    x=s*4.41
    # Bearing centre clears the base of the telescope even at full travel.
    y=60.54
    p.box((x,y,-1.716),(1.74,1.526,.236),oxide,.078)
    p.drum((x,y,-1.683),1.038,.202,graph,56,up,.032)
    p.drum((x,y,-1.586),1.073,.11,steel,56,up,.022)
    p.drum((x,y,-1.533),1.042,.098,graph,56,up,.028)
    p.box((s*3.431,58.034,-1.221),(1.648,1.847,1.33),steel,.091)
    for dx in [-.722,0,.722]:
        p.tube((s*3.012,57.646,-1.43),(x+dx,y-.511,-1.805),.109,steel)
        p.tube((s*2.67,59.34,-1.656),(x+dx,y+.474,-1.729),.118,graph)
        p.tube((s*3.458,58.724,-.762),(x+dx,y-.633,-1.793),.098,graph)
    for i in range(12):
        a=tau*i/12
        p.bolt((x+1.071*cos(a),y+1.071*sin(a),-1.58),.026,night,(cos(a),sin(a),0))
for s in sides:
    p.box((s*3.23,57.589,.26),(2.46,2.472,2.04),graph,.187)
    p.box((s*3.545,58.704,.382),(1.721,.364,1.776),oxide,.114)
    p.box((s*3.553,58.941,.46),(1.404,.213,1.43),silver,.037)
    for y in [56.941,57.702,58.34]:
        p.box((s*4.471,y,.156),(.116,.265,1.438),steel,.04)
    for j in range(12):
        p.box((s*3.362,56.70+j*.126,1.285),(1.497,.064,.079),steel,.015)
p.finish()
# The four mast fairings, including the last one on bay 07, belong to
# the power trunk. None of them is rigidly attached to the optical deck.
p=Part('Masts')
for y in [6.95,14.52,44.44,54.70]:
    p.drum((0,y,3.55),.736,.74,graph)
    p.drum((0,y,4),.556,.21,white)
    p.drum((0,y,5.06),.051,2.19,silver,10)
    p.drum((0,y,6.19),.084,.15,led,12)
    for s in sides:p.tube((s*.826,y,3.27),(0,y,4.52),.047,steel)
p.finish()

def occlusion():
    # Vertex occlusion is computed against the built station, not baked shadows.
    # Hinges move, so moving leaves are excluded from the occlusion structure.
    from mathutils.bvhtree import BVHTree
    from array import array
    bpy.context.view_layer.update()
    coords=[];faces=[];done=set()
    for ob in tray.objects:
        if ob.name.startswith(('Array','Drum','Radiator','FinTip')):continue
        mat=ob.matrix_world
        j=len(coords)
        coords.extend([mat@v.co for v in ob.data.vertices])
        for poly in ob.data.polygons:
            faces.append(tuple(j+x for x in poly.vertices))
    tree=BVHTree.FromPolygons(coords,faces)
    del faces,coords
    golden=pi*(3-sqrt(5))
    sample=14
    hemi=[]
    for i in range(sample):
        r=sqrt((i+.37)/sample)
        hemi.append(V((r*cos(i*golden),r*sin(i*golden),sqrt(max(0,1-r*r)))))
    for ob in tray.objects:
        m=ob.data
        if m in done:continue
        done.add(m)
        attr=m.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
        m.color_attributes.active_color=attr
        mat=ob.matrix_world
        basis=mat.to_3x3()
        vals=array('f')
        for vert in m.vertices:
            if ob.name.startswith(('Array','Drum','Radiator','FinTip')):
                vals.extend((1,1,1,1));continue
            n=basis@vert.normal
            if n.length<.01:n=V(up)
            q=V(up).rotation_difference(n)
            start=mat@vert.co+n*.009
            hit=0
            for d in hemi:
                _,_,_,dist=tree.ray_cast(start,q@d,1.03)
                if dist is not None:hit+=1-dist*.79
            light=max(.12,1-hit/sample*.94)
            vals.extend((light,light,light,1))
        attr.data.foreach_set('color',vals)
        m.update()
        print('AO',m.name,len(m.vertices),'vertices',flush=True)
occlusion()
export('sunrise')
insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png')

# Editable craft rig for desktop inspection. The runtime uses the same pivots.
for ob in list(tray.objects):
    if ob.type!='MESH':continue
    if ob.name.startswith(('Array','Drum','Radiator')):
        i=(int(ob.name[-2:])-1)
        side=1 if i%2==0 else -1
        is_fin=ob.name.startswith('Radiator')
        for f,value in [(1,-4),(116,-2),(237,2.1),(361,3),(480,4.4),(590,2.2),(720,0)]:
            angle=side*(28-(f-1)*28/719) if is_fin else value
            ob.rotation_mode='QUATERNION'
            ob.rotation_quaternion=(M.Rotation(-angle*pi/180,3,'Y')@R(pi if side<0 and not is_fin else 0)).to_quaternion()
            ob.keyframe_insert('rotation_quaternion',frame=f)
scene.frame_start=1;scene.frame_end=720
scene.render.fps=24
for k,d,energy,col in [('Sol',(19,48,2),7.22,(1,.57,.24)),('Earth',(-34,-22,-26),1.21,(.32,.49,1)),('Fill',(24,-31,38),1.07,(.63,.79,1))]:
    data=bpy.data.lights.new(k,'SUN')
    data.energy=energy;data.color=col;data.angle=.013
    o=obj(k,data,None,d);o.rotation_euler=(-V(d)).to_track_quat('-Z','Y').to_euler()
    if k=='Sol':
        for f,v in [(1,0),(315,.27),(411,4.81),(518,7.21),(720,8.32)]:
            data.energy=v;data.keyframe_insert('energy',frame=f)
cam=obj('Inspection',bpy.data.cameras.new('Lens'),None)
cam.rotation_mode='QUATERNION'
for f,at,target,lens in [(1,(4.9,-7,2.16),(0,1.2,0),41),(238,(8.71,-9.2,3.181),(.13,2.11,-.55),36),(474,(15,-15.7,6.11),(1.77,10.8,-1.34),31),(720,(17.92,-18.62,7.3),(2.12,12.12,-1.61),30)]:
    cam.location=at
    cam.rotation_quaternion=(V(target)-cam.location).to_track_quat('-Z','Y')
    cam.data.lens=lens
    cam.keyframe_insert('location',frame=f)
    cam.keyframe_insert('rotation_quaternion',frame=f)
    cam.data.keyframe_insert('lens',frame=f)
scene.camera=cam
scene.world=bpy.data.worlds.new('Sky')
scene.world.color=(.019,.028,.047)
scene.render.engine='CYCLES';scene.cycles.samples=24
scene.render.resolution_x=1920;scene.render.resolution_y=1080
scene.render.resolution_percentage=100
scene.frame_set(606)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'UMBRA-35-FirstLight.blend'),compress=True)
