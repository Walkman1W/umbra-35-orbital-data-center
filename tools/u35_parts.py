"""Shared metric hard-surface library. For clean Blender authoring processes only."""
import bpy, math, random, os
from pathlib import Path
from mathutils import Vector as V, Matrix as M
from math import sin, cos, pi, sqrt, tau
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'models'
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

def export(name,vertex_colors=False,texcoords=False):
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for child in tray.objects:child.select_set(True)
    bpy.context.view_layer.objects.active=tray.objects[0]
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',use_selection=True,
        export_animations=False,export_cameras=False,export_lights=False,export_yup=True,export_apply=False,
        export_texcoords=texcoords,export_tangents=False,export_normals=True,
        **({'export_vertex_color':'ACTIVE','export_active_vertex_color_when_no_material':True} if vertex_colors else {}))
    print(name,[(o.name,len(o.data.polygons)) for o in tray.objects if o.type=="MESH"])

def stencil(p,txt,xyz,s,m,angle=0):
    # split stencil numerals for curved fairings and computer packages
    codes={'0':'abcdef','3':'abcdg','5':'acdfg','7':'abc'}
    bars=[(0,1,1,.18),(.46,.51,.19,.91),(.46,-.51,.19,.91),(0,-1,1,.18),(-.46,-.51,.19,.91),(-.46,.51,.19,.91),(0,0,.94,.18)]
    for j,ch in enumerate(txt):
        for i,(x,z,w,h) in enumerate(bars):
            if 'abcdefg'[i] not in codes[ch]: continue
            center=V(xyz)+R(angle)@V((s*((j-.5)*1.46+x),0,s*z))
            p.box(center,(s*w,.038*s+.006,s*h),m,0,R(angle))

