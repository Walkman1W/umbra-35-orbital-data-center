"""Second-generation service wrist. Original hard surface design after
studies 12 and 23. Metres. Native Blender pivots, no baked image cards.
Run in a fresh background instance after forge.py.
"""
from pathlib import Path
import sys,os,math,bmesh
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from mathutils import Quaternion as Q
from math import radians,atan2
studio=ROOT/'outputs'/'Studio'
collection('01   /   Load path   ·   07')
need=['Pedestal','SparA','SparB','Crate','Chuck','JawL','JawR','CellKit','PumpKit','LinkKit','Socket']
with bpy.data.libraries.load(str(studio/'UMBRA-35-Flight.blend'),link=False) as (source,target):
    target.meshes=[n for n in source.meshes if n.split(' |')[0] in need]
kit={m.name.split(' |')[0]:m for m in target.meshes}
assert all(k in kit for k in need)
matte=mat('Hard anodized | jaw guide','33353a',.61,.34)
rim=mat('Titanium | brushed','bbbcbe',.88,.259)
pearl=mat('Ceramic | topcoat','f4eee3',.247,.296)
burnish=mat('Copper | mandrel','aa6029',.83,.243)
alloy=mat('Steel | socket','424954',.812,.289)
red=mat('Rescue | indicator','f66411',.539,.281)
honey=mat('Bronze braid','e4a85b',.741,.317)
rubber=mat('Cable | jacket','101726',.17,.453)
eyelid=mat('Inspection | port','172037',.46,.094)
signal=mat('Fiducial | standby','9bff63',.15,.181,2.16)
bright=mat('Pin | lock','79dfff',.12,.175,2.017)
Y=lambda angle:M.Rotation(angle,3,'Y')
D=lambda angle:M.Rotation(angle,3,'X')
def hexnut(p,where,r,normal=front):
    v=V(where);d=V(normal)
    p.drum(v,r,.36*r,night,12,d)
    p.drum(v+d*(r*.208),r*.763,r*.303,rim,12,d,r*.065)
    p.drum(v+d*(r*.395),r*.402,r*.074,night,6,d)
def ring_bolts(p,z,r,count,size,phase=0):
    for i in range(count):
        angle=(i+phase)*tau/count
        hexnut(p,(r*cos(angle),r*sin(angle),z),size,up)
def cheek(p,outline,y,depth,m):
    # Parallel profiles, oriented to present the outward normal at -Y.
    poly=outline[:]
    if sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(poly,poly[1:]+poly[:1]))<0:poly.reverse()
    p.skin([[(x,t,z) for x,z in poly] for t in (y+depth*.5,y-depth*.5)],m)
def braid(p,points,r,metal,m=8,wires=4,turns=3,steps=28):
    # A cubic centreline with twisted metallic shields, carried in a
    # slowly transported frame to prevent sudden flips at the elbows.
    a,b,c,d=map(V,points)
    rings=[];paths=[[] for j in range(wires)]
    ref=V((0,1,0))
    for i in range(steps+1):
        t=i/steps
        h=1-t
        center=a*h**3+b*3*h*h*t+c*3*h*t*t+d*t**3
        f=((b-a)*h*h+(c-b)*2*h*t+(d-c)*t*t).normalized()
        if abs(ref.dot(f))>.997:ref=V((1,0,0))
        e=f.cross(ref).normalized();q=f.cross(e).normalized()
        ref=q
        def curve(angle):return e*cos(angle)+q*sin(angle)
        rings.append([center+curve(j*tau/m)*r for j in range(m)])
        for j,path in enumerate(paths):
            n=curve((j/wires+t*turns*(1 if j%2 else -1))*tau)
            side=f.cross(n).normalized()
            path.append([center+n*(r*.986+r*.073*cos(k*tau/3))+side*r*.093*sin(k*tau/3) for k in range(3)])
    p.skin(rings,metal,True,True)
    for path in paths:p.skin(path,alloy if metal==rubber else burnish,False,True)
def annular(p,r0,r1,z,h,m,d=up,n=48):
    b=min(h*.27,(r1-r0)*.238,.005)
    p.lathe((0,0,0),[(z-h*.5,r1-b),(z-h*.5+b,r1),(z+h*.5-b,r1),(z+h*.5,r1-b),
        (z+h*.5,r0+b),(z+h*.5-b,r0),(z-h*.5+b,r0),(z-h*.5,r0+b),(z-h*.5,r1-b)],m,n,d,False)
def filter_cap(base):
    # Preserve every original foil fold, heat sink, stencil and blue
    # fitting. Replace only the ornamental non-gripping disc.
    m=base.copy();m.name='Payload | geometry'
    shell=bmesh.new()
    shell.from_mesh(m)
    left=set(shell.verts);remove=[]
    while left:
        v=left.pop()
        piece=[v]
        for q in piece:
            for edge in q.link_edges:
                other=edge.other_vert(q)
                if other in left:left.remove(other);piece.append(other)
        if all(v.co.z>1.423 and math.hypot(v.co.x,v.co.y)<.86 for v in piece):remove.extend(piece)
    assert len(remove)>150
    bmesh.ops.delete(shell,geom=remove,context='VERTS')
    for v in shell.verts:
        # Hem the blanket above the gold finger stock. One of the irregular
        # creases came down into the tray on the original loaded mesh.
        if abs(v.co.x)>1.889 and any(m.materials[f.material_index].name.startswith('Kapton') for f in v.link_faces):v.co.z=max(.083,v.co.z)
    shell.to_mesh(m);shell.free()
    print('Replaced legacy upper flange',len(remove),'vertices on legacy plate')
    return obj('Payload',m)
load=filter_cap(kit['Crate'])
# Load flange. Underside of the turned lip is at 1674 mm; top of the
# two replaceable pads is at 1673.7 mm at zero torque.
p=Part('Anvil')
p.lathe((0,0,0),[(1.478,.828),(1.487,.844),(1.519,.844),(1.527,.828)],rim,72)
p.drum((0,0,1.536),.493,.042,graph,64,b=.005)
p.lathe((0,0,0),[(1.548,.483),(1.565,.465),(1.648,.465),(1.659,.473),(1.674,.521),
                   (1.674,.655),(1.681,.664),(1.715,.664),(1.722,.655)],rim,80)
p.lathe((0,0,0),[(1.719,.646),(1.729,.627),(1.744,.538),(1.771,.459),(1.792,.399),
    (1.833,.332),(1.853,.313),(1.857,.312)],alloy,80)
p.drum((0,0,1.855),.329,.022,matte,64,b=.006)
p.drum((0,0,1.878),.295,.032,silver,60,b=.006)
p.drum((0,0,1.897),.249,.014,rubber,60)
p.drum((0,0,1.912),.194,.024,burnish,48,b=.005)
p.ring(0,0,1.706,.663,.0028,burnish,64)
ring_bolts(p,1.527,.758,12,.032,.5)
ring_bolts(p,1.894,.274,10,.013)
for i in range(4):
    a=(i+.5)*pi/2
    p.box((.788*cos(a),.788*sin(a),1.529),(.066,.041,.006),red,0,R(a))
for s in sides:
    for j in sides:
        p.box((2.036*s,.524*j,.129),(.204,.218,.109),alloy,.014)
        p.box((2.103*s,.524*j,.185),(.067,.204,.006),rim,.002)
        p.box((2.138*s,.524*j,.126),(.007,.076,.052),red,.001)
anvil=p.finish()
# Rotary drive, plain thrust race, dual witness scale. Local origin is
# the last spherical bearing, 2.800 m above the pallet datum.
p=Part('Index')
for z,r,h,m in [(-.364,.309,.206,alloy),(-.455,.294,.041,night),(-.496,.298,.067,rim),
                (-.538,.308,.021,rubber),(-.506,.305,.008,graph)]:
    p.drum((0,0,z),r,h,m,64,b=.005)
for k in range(120):
    a=tau*k/120
    major=k%5==0
    p.box((.299*cos(a),.299*sin(a),-.515+(.006 if major else 0)),(.004,.009 if major else .004,.032 if major else .018),night,0,R(a))
for k in range(12):
    a=tau*k/12
    hexnut(p,(.308*cos(a),.308*sin(a),-.416),.014,(cos(a),sin(a),0))
stationary=p.finish()
p=Part('Drive')
for z,r,h,m in [(-.546,.318,.025,rim),(-.582,.303,.056,silver),(-.63,.278,.049,matte),
                (-.675,.277,.05,rim),(-.718,.239,.046,alloy),(-.752,.235,.021,graph),
                (-.783,.222,.048,rim),(-.816,.215,.015,night),(-.844,.205,.047,silver),
                (-.868,.207,.013,rubber)]:
    p.drum((0,0,z),r,h,m,56,b=.004)
for i in range(4):
    a=i*pi/2
    p.box((.303*cos(a),.303*sin(a),-.58),(.009,.026,.052),red,0,R(a))
for sign in sides:
    p.box((0,sign*.276,-.673),(.116,.029,.067),graph,.009)
    p.box((0,sign*.291,-.673),(.082,.012,.031),eyelid,.005)
    for k in (-1,1):p.box((k*.018,sign*.299,-.673),(.021,.006,.018),signal,.002)
    p.box((sign*.436,0,-.613),(.409,.135,.15),alloy,.034)
    p.drum((sign*.644,0,-.66),.116,.222,graph,36,front,.012)
    for d in sides:
        p.drum((sign*.644,d*.114,-.66),.088,.013,silver,28,front,.004)
        p.drum((sign*.644,d*.125,-.66),.051,.014,night,20,front,.004)
    for k,m in enumerate((rubber,honey)):
        y=(k-.5)*.069
        braid(p,[(sign*x,y,z) for x,z in [(.24,-.607),(.341,-.429),(.592,-.415),(.644,-.562)]],.023,m,8,4,3)
        p.drum((sign*.644,y,-.555),.027,.048,alloy,10)
drive=p.finish()

# Independent forged hooks. Vertices are in an unrotated jaw section and
# expressed relative to the hardened pivot 644 mm from the centreline.
fingers=[]
for s,tag in zip(sides,'LR'):
    p=Part('Hook'+tag)
    def xy(x,z):return (s*(x-.644),z-2.14)
    def point(x,y,z):return (s*(x-.644),y,z-2.14)
    def form(outline,y,h,m):cheek(p,[xy(x,z) for x,z in outline],y,h,m)
    # Two outer cheeks surround the central bearing and leave its axle
    # clear. The toe projects under the load flange, with a curved throat.
    for j in sides:
        form([(.555,2.169),(.586,2.214),(.673,2.234),(.814,2.176),(.897,2.106),
              (.923,2.026),(.881,1.963),(.783,2.006),(.674,2.047),(.602,2.057),
              (.556,2.096)],j*.147,.055,pearl)
        form([(.657,2.20),(.784,2.155),(.857,2.106),(.883,2.036),
              (.832,2.031),(.707,2.10),(.663,2.105)],j*.178,.013,rim)
        form([(.735,2.17),(.766,2.158),(.748,2.11),(.718,2.122)],j*.187,.006,red)
        p.drum((0,j*.174,0),.104,.036,alloy,40,front,.009)
        p.drum((0,j*.196,0),.089,.019,night,36,front,.003)
        p.drum((0,j*.205,0),.074,.021,matte,32,front,.004)
        hexnut(p,(0,j*.219,0),.032,(0,j,0))
        for x,z in [(.79,2.112),(.862,2.028),(.796,1.864),(.787,1.707)]:
            hexnut(p,point(x,j*(.189 if z>2 else .094),z),.022,(0,j,0))
    lip=[(.777,2.095),(.865,2.109),(.921,2.043),(.927,1.974),(.897,1.919),
        (.816,1.735),(.794,1.673),(.767,1.631),(.704,1.599),(.56,1.599),
        (.547,1.609),(.547,1.651),(.558,1.659),(.671,1.659),(.696,1.677),
        (.714,1.728),(.703,1.80),(.734,1.871),(.79,1.953)]
    form(lip,0,.171,rim)
    for j in sides:
        form([(.819,2.075),(.895,2.042),(.905,1.98),(.86,1.906),(.798,1.748),(.777,1.682),
              (.741,1.644),(.695,1.627),(.635,1.627),(.684,1.645),(.727,1.696),
              (.721,1.791),(.769,1.898),(.828,1.973)],j*.09,.017,pearl)
        form([(.807,1.861),(.833,1.85),(.789,1.761),(.766,1.776)],j*.101,.005,red)
        p.box(point(.88,j*.104,1.993),(.079,.036,.067),matte,.009,Y(.11*s))
        p.box(point(.88,j*.124,1.993),(.042,.009,.028),lamp,.003,Y(.11*s))
    p.box(point(.596,0,1.665),(.055,.158,.0174),alloy,.003)
    p.box(point(.627,0,1.615),(.148,.17,.016),matte,.004)
    fingers.append(p.finish())
# A hollow, slotted load-side coupler on the pitch spindle. Its local
# origin is the wrist bearing, facing the positive and negative Y sides
# of the last spar. It stays with the spar when the spindle rolls.
p=Part('Trunnion')
for s in sides:
    normal=V((0,s,0))
    for z,r,h,m in [(.37,.351,.019,night),(.382,.339,.021,rim),(.398,.294,.021,alloy),
                    (.407,.267,.015,night),(.428,.158,.05,rim),(.455,.131,.017,alloy)]:
        p.drum(normal*z,r,h,m,56,normal,.004)
    annular(p,.331,.372,.387,.034,red,normal,72)
    annular(p,.278,.332,.414,.044,rim,normal,72)
    for i in range(12):
        a=(i+.5)*tau/12
        point=(.306*cos(a),.437*s,.306*sin(a))
        hexnut(p,point,.017,normal)
        if i%3==1:
            # Bridge cut-outs on 4 equal sectors, machined ribs.
            p.box((.222*cos(a),.427*s,.222*sin(a)),(.163,.047,.067),silver,.009,Y(-a))
            p.box((.221*cos(a),.452*s,.221*sin(a)),(.10,.008,.022),graph,.005,Y(-a))
    for rad in (.52,.593):
        p.box((0,s*.462,-rad),(.542,.147,.064),alloy,.012)
    p.box((0,s*.478,-.272),(.229,.098,.217),graph,.017)
    p.box((0,s*.532,-.27),(.205,.022,.173),matte,.01)
    for i,m in enumerate([honey,rubber]):
        x=(i-.5)*.083
        braid(p,[(x,-s*.418,-.968),(x,-s*.567,-.894),(x,-s*.681,-.312),(x,-s*.516,-.317)],.031,m,9,4,5,44)
        p.drum((x,-s*.532,-.317),.046,.063,silver,8,front)
        p.drum((x,-s*.564,-.317),.036,.021,alloy,10,front)
    for i in range(9):
        a=(i+1)*tau/10
        hexnut(p,(.111*cos(a),s*.463,.111*sin(a)),.014,normal)
    p.box((.162,s*.469,-.759),(.112,.062,.22),night,.016)
    for i,m in enumerate([lamp,signal]):
        p.drum((.162,s*.502,-.706-.099*i),.032,.017,rim,16,front)
        p.drum((.162,s*.511,-.706-.099*i),.019,.013,m,14,front)
trunnion=p.finish()

# Four over-centre dogs retract inside the guide rails until the
# cartridge is against the seat. Toes extend over the foot edges.
p=Part('Dog')
p.box((0,0,0),(.086,.233,.133),alloy,.012)
p.box((-.057,0,.023),(.153,.19,.065),steel,.008)
p.box((-.087,0,.057),(.069,.12,.011),red,.003)
p.box((-.096,0,-.019),(.055,.175,.021),matte,.003)
for s in sides:
    p.box((-.023,s*.069,.067),(.024,.033,.008),bright)
    hexnut(p,(.018,s*.073,.066),.013,up)
    hexnut(p,(.045,s*.079,-.017),.014,ax)
    p.box((.045,s*.027,-.012),(.005,.037,.081),matte,.002)
    for j in range(4):p.box((.048,s*.027,-.045+.018*j),(.003,.026,.006),silver)
p.box((.037,0,.032),(.022,.079,.052),graph,.003)
p.box((.051,0,.032),(.011,.063,.033),lamp,.002)
dog=p.finish()
p=Part('Track')
for s in sides:
    for j in sides:
        p.box((s*2.293,.524*j,.284),(.234,.243,.052),graph,.009)
        p.box((s*2.293,.524*j,.308),(.237,.062,.012),silver,.004)
        for i in range(10):
            p.box(((2.204+i*.021)*s,.524*j,.314),(.009,.088,.004),burnish,.001)
        for k in sides:
            hexnut(p,(s*2.393,.524*j+k*.091,.311),.012,up)
            p.box((s*2.26,.524*j+k*.091,.312),(.193,.028,.007),matte,.002)
        for k in sides:
            p.box((s*2.284,j*.524+k*.138,.341),(.237,.019,.091),rim,.004)
            p.box((s*2.291,j*.524+k*.141,.389),(.084,.014,.014),red)
rails=p.finish()
export('grip')

# Blender animation carries the actual same two lengths, pickup offset,
# opposed opening angles and inward stop travel used in the game.
collection('02   /   Servicing boom, drive and flight deck')
def mesh(k):return obj(k,kit[k])
socket=mesh('Socket');rails.parent=socket
A=V((-3.35,29.48,4.33));seat=V((0,23.02,3.82))
socket.location=seat
base=mesh('Pedestal');base.location=A
sparA,sparB=map(mesh,('SparA','SparB'))
trunnion.parent=sparB;trunnion.location.z=6.2
shaft=obj('Wrist · pitch centre')
drive.parent=shaft
stationary.parent=shaft
for jaw,side in zip(fingers,sides):
    jaw.parent=drive;jaw.location=(.644*side,0,-.66)
anvil.parent=load
dogs=[]
for side in sides:
    for j in sides:
        k=dog if not dogs else obj('Retainer · %02d'%(1+len(dogs)),dog.data)
        k.parent=socket;k.rotation_euler.z=pi if side<0 else 0
        dogs.append((side,j,k))
# Keep unmodified components for triangle-level comparisons without
# instantiating them on top of the main rig or in the exported glTF.
for k in ('Crate','JawL','JawR','Chuck','PumpKit','CellKit','LinkKit'):
    kit[k].use_fake_user=True
def smooth(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)
def animate(o,f,*props):
    for prop in props:o.keyframe_insert(data_path=prop,frame=f)
def boom(o,start,end,n,f):
    o.location=start
    o.rotation_mode='QUATERNION'
    z=(end-start).normalized()
    o.rotation_quaternion=M((z.cross(n),-n,z)).transposed().to_quaternion()
    animate(o,f,'location','rotation_quaternion')
def phase(f,a,b):return smooth((f-a)/(b-a))
for f in range(1,361):
    move=phase(f,1,90)
    fall=phase(f,88,201)
    latch=phase(f,207,233)
    release=phase(f,241,278)
    depart=phase(f,287,340)
    yaw=radians(-30)*(1-phase(f,33,93))
    load.location=seat+V((-.783*(1-move),-.46*(1-move),.165+2.525*(1-fall)))
    load.rotation_euler.z=yaw
    B=load.location+V((0,0,2.8+1.75*depart))
    shaft.location=B;drive.rotation_euler.z=yaw
    axis=B-A;dist=axis.length;axis.normalize()
    n=axis.cross(V(up)).normalized()
    e=(6.25**2-6.20**2+dist*dist)/(2*dist)
    elbow=A+axis*e+n.cross(axis)*sqrt(6.25**2-e*e)
    boom(sparA,A,elbow,n,f);boom(sparB,elbow,B,n,f)
    animate(load,f,'location','rotation_euler')
    animate(shaft,f,'location')
    animate(drive,f,'rotation_euler')
    for jaw,s in zip(fingers,sides):
        jaw.rotation_euler.y=-s*release*.371
        animate(jaw,f,'rotation_euler')
    for side,j,k in dogs:
        k.location=(side*(2.216+.12*(1-latch)),j*.524,.383)
        animate(k,f,'location')
collection('03   /   Computing backbone')
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (source,target):
    target.objects=[k for k in source.objects if k.startswith(('Armor','Crown','Port','Airlock','Lamp','Aft','Cassette','Drum','Array','Radiator','FinTip'))]
for ob in target.objects:
    groups['03   /   Computing backbone'].objects.link(ob)
    ob.animation_data_clear()
    if ob.name.startswith(('Array','Drum')):
        side=1 if int(ob.name[-2:])%2 else -1
        ob.rotation_mode='QUATERNION'
        ob.rotation_quaternion=(Y(-.11*side)@R(0 if side>0 else pi)).to_quaternion()
        if ob.name.startswith('Array'):ob.scale.x=1
    if ob.name.startswith(('Radiator','FinTip')):
        ob.rotation_mode='XYZ';ob.rotation_euler=(0,0,0)
    if ob.name.startswith('FinTip'):ob.location=(0,0,-2.5)
# Structural saddle and two unused tray positions.
collection('04   /   Reaction frame and guide rails')
p=Part('Shoulder · saddle')
p.box((A.x,A.y,A.z-1.08),(1.84,1.78,.43),steel,.032)
p.finish()
for i in (1,2):
    x=obj('Empty rail %d'%i,socket.data)
    x.location=seat+V((0,6.46*i,0))
# Virtual reference cameras edited in the native scene.
collection('05   /   Photography')
def cam(name,parent,xyz,target,lens,stop=8):
    o=obj(name,bpy.data.cameras.new(name),parent,xyz)
    o.data.lens=lens;o.data.clip_start=.005;o.data.clip_end=360.
    ray=V(target)-V(xyz)
    o.rotation_euler=ray.to_track_quat('-Z','Y').to_euler()
    o.data.dof.use_dof=True
    o.data.dof.focus_distance=ray.length-.186
    o.data.dof.aperture_fstop=stop
    o.data.dof.aperture_blades=9
    return o
wide=cam('A · Lift',socket,(-11.65,-11.21,7.14),(-1.,1.4,3.41),37,7)
press=cam('B · Trunnion',shaft,(-2.68,-1.865,.298),(-.062,-.064,-.323),60)
hero=cam('C · Grapple',shaft,(-.782,-4.493,.092),(.034,-.121,-.725),59,6.3)
lateral=cam('D · Slide',socket,(4.771,-3.25,1.577),(1.705,-.423,.847),48)
capture=cam('E · Retainer',socket,(3.323,-1.356,.899),(2.131,-.527,.362),68)
toe=cam('F · Positive grip',load,(-1.576,-2.19,2.113),(-.368,-.116,1.946),63)
reveal=cam('G · Step back',socket,(-5.651,-6.162,2.983),(-.42,.296,2.4),36)
for f,name,c in [(1,'ALIGN',wide),(41,'PITCH',press),(72,'GRIP',hero),(154,'LOWER',lateral),
                (197,'LOCK',capture),(235,'OPEN',toe),(280,'LIFT',reveal),(326,'CHECK',wide)]:
    scene.timeline_markers.new(name,frame=f).camera=c
scene.camera=hero
for k,loc,power,color,size in [('Sun',(19,41,11),7.62,(1,.504,.185),.032),
    ('Limb',(-18,-32,20),1.319,(.446,.593,1),.315),
    ('Earth',(-6,13,-13),1.498,(.451,.654,1),.33)]:
    ob=obj(k,bpy.data.lights.new(k,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=power;ob.data.color=color;ob.data.angle=size
for name,pos,w,dim,color in [('Key',(-2,-2.64,.621),94.,2.35,(1,.816,.685)),('Bounce',(3.01,-1.192,1.126),89.,1.762,(.479,.712,1))]:
    ob=obj(name,bpy.data.lights.new(name,'AREA'),shaft,pos)
    ob.rotation_euler=(V((0,0,-.73))-V(pos)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=w;ob.data.size=dim;ob.data.color=color
scene.world=bpy.data.worlds.new('Twilight')
scene.world.color=(.011,.014,.026)
scene.frame_start=1;scene.frame_end=360
scene.render.fps=24;scene.render.engine='CYCLES';scene.cycles.samples=48
scene.cycles.use_denoising=True
scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.57
for a in bpy.data.actions:
    for l in a.layers:
        for st in l.strips:
            for bag in st.channelbags:
                for curve in bag.fcurves:
                    for k in curve.keyframe_points:k.interpolation='LINEAR'
                    curve.update()
scene.frame_set(104)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
text=bpy.data.texts.new('Read me · Grapple')
text.write('UMBRA 35 / 机械腕抓取 · Chapter 4\n24 fps • 360 frames • 8 cuts\n'
           '1 approach / 90 lower / 201 seated / 207–233 secure / 241–278 open / 287 clear\n'
           'Select HookL or HookR to inspect the 0.371 rad hinge, Drive for the yaw axis and Dog for the retainer travel.\n'
           '主臂 6.25 m，副臂 6.20 m。视角 C 展示抓盘，E 展示锁块，F 检查夹指是否脱开。\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Grapple.blend'),compress=True)
