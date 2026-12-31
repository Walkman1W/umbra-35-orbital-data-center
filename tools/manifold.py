"""UMBRA 35 / bay 03, serviceable two-path radiator union. Metres and Z-up.
Run in a fresh Blender in background mode. Animation is authored in a new
file after exporting the neutral pieces that the flight scene assembles.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01   /   Service parts')
anchor=(2.65,19.245,-4.151)
dark=mat('Recess | DLC','0d1119',.49,.236)
jet=mat('Dial | ceramic black','181b20',.15,.423)
alloy=mat('Ti | forged','6f727c',.83,.296)
glaze=mat('Ceramic | ivory','d4d5d0',.244,.344)
alu=mat('Al | satin','969ca1',.865,.249)
ni=mat('Ni | lathe','d0cfca',.919,.208)
amber=mat('bronze | alloy','c27844',.79,.261)
brass=mat('bronze | retainers','df9b53',.715,.232)
rubber=mat('Black jacket','0c0e12',.08,.513)
red=mat('Cinnabar | return','e03618',.279,.276)
blue=mat('Cobalt | supply','1265c6',.258,.291)
beam=mat('Work light | sight','ff9643',.31,.162,3)
active=mat('Marker | fiducial','36f2ff',.28,.158,5)
mark=mat('Mark | enamel','f2f3e3',.084,.373,.6)
shadow=mat('Steel | black oxide','353842',.74,.316)
angles=[-120+i*40 for i in range(7)]
spin=lambda a:M.Rotation(a,3,'Y')
def polar(r,a,y):
    return V((r*sin(a),y,r*cos(a)))
def bolt(p,q,r=.014,d=front,colour=ni):
    n=V(d).normalized();q=V(q)
    p.drum(q,r*1.28,.18*r,shadow,12,n)
    p.drum(q+n*r*.34,r,r*.62,colour,6,n)
    p.drum(q+n*r*.67,r*.504,r*.095,dark,6,n)
def plate(p,r,a,y,size,material,b=0):
    p.box(polar(r,a,y),size,material,b,spin(a))
def flange(p,t,y,r,h,m,n=48,b=.004):
    p.drum((0,y,t),r,h,m,n,front,b)
def band(p,inner,outer,y,thick,m,n=88,b=.003):
    a=y-thick/2;z=y+thick/2
    p.lathe((0,0,0),[(a+b,inner),(a,inner+b),(a,outer-b),(a+b,outer),(z-b,outer),(z,outer-b),(z,inner+b),(z-b,inner),(a+b,inner)],m,n,(0,-1,0),False,smooth=False)
def mark_digit(p,v,x,z,y):
    codes=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd']
    strokes=[(0,1,1.2,.198),(.543,.5,.205,.939),(.543,-.5,.205,.939),(0,-1,1.2,.198),(-.543,-.5,.205,.939),(-.543,.5,.205,.939),(0,0,1.22,.198)]
    for i,(dx,dz,l,h) in enumerate(strokes):
        if 'abcdefg'[i] in codes[v]:
            s=.022
            p.box((x+dx*s,y,z+dz*s),(l*s,.0032,h*s),mark)
# Fixed casing and thermal frame. The exposed shaft passes through the
# forward socket on the third starboard radiator (Y = 22 - 1.976 - .206).
p=Part('Junction')
flange(p,0,.039,.388,.459,shadow,80,.019)
flange(p,0,.056,.396,.193,alloy,80,.016)
flange(p,0,.201,.418,.066,alu,80,.01)
flange(p,0,.248,.374,.044,shadow,64)
flange(p,0,.28,.321,.033,steel)
for y in [-.129,-.095,.126,.158]:
    p.ring(0,y,0,.392,.009,ni if y<0 else amber,56,front)
for j in range(18):
    a=j*tau/18
    plate(p,.392,a,.23,(.073,.095,.056),alloy,.009)
    bolt(p,polar(.399,a,.28),.017,(0,1,0))
    plate(p,.393,a,-.014,(.02,.18,.018),shadow)
for h,r,m in [(-.175,.425,alu),(-.197,.415,dark),(-.215,.437,alu),(-.229,.439,shadow),(-.246,.432,ni),(-.255,.424,alloy)]:
    flange(p,0,h,r,.024,m,88)
for j in range(20):
    a=(j+.5)*tau/20
    bolt(p,polar(.399,a,-.273),.015)
    plate(p,.425,a,-.247,(.021,.031,.012),dark)
flange(p,0,-.268,.372,.035,dark,96,.005)
flange(p,0,-.287,.353,.013,jet,96,.002)
for r,t,m in [(.365,.006,amber),(.356,.003,ni),(.267,.0025,alloy),(.206,.0043,brass),(.198,.002,dark)]:
    p.ring(0,-.293,0,r,t,m,88,front)
for i in range(49):
    a=(-120+i*5)*pi/180
    primary=i%8==0
    r=.24 if primary else .252
    plate(p,r,a,-.295,(.012 if primary else .003,.004,.044 if primary else .016),active if primary else alu)
    if primary:
        n=i//8
        q=polar(.31,a,-.294)
        mark_digit(p,n,q.x,q.z,-.297)
        plate(p,.346,a,-.296,(.029,.008,.009),orange if n in [0,6] else alu)
# Identification tab at the bottom of the dial.
p.box((0,-.295,-.282),(.246,.007,.091),shadow,.003)
for x in [-.104,.104]:bolt(p,(x,-.302,-.282),.0073)
stencil(p,'03',(0,-.302,-.282),.026,mark)
for s in sides:
    for j in range(3):
        p.box((s*(.161+j*.017),-.297,-.247+j*.011),(.009,.006,.039),brass,0,spin(-s*.426))
# Resolver case, manual release, latch, strain reliefs and an inspection light.
p.box((-.443,.037,-.003),(.17,.328,.268),graph,.032)
p.box((-.478,.014,-.014),(.14,.306,.202),glaze,.023)
p.box((-.496,-.146,-.014),(.132,.049,.174),dark,.014)
for j in range(5):
    p.box((-.496,-.172,-.067+.026*j),(.089,.008,.011),beam if j in [0,4] else alu)
for s in sides:
    p.drum((-.46,.036,s*.167),.094,.109,alu,16,up,.009)
    p.drum((-.46,.036,s*.223),.081,.036,shadow,20,up,.006)
    p.drum((-.46,.036,s*.253),.068,.044,brass,6)
    p.drum((-.46,.036,s*.28),.057,.023,alloy,16)
    p.line([(-.46,.036,s*.284),(-.46,.036,s*.335),(-.354,.036,s*.335),(-.28,.036,s*.276)],.02,copper,10)
# Bolted support below the flight skin. The stationary adapter rises to
# the existing axle, with a dry service gap around the rotating spindle.
p.box((0,.298,.293),(.363,.292,.306),graph,.026)
p.box((0,.336,.464),(.294,.222,.152),alloy,.021)
p.box((0,.395,.576),(.222,.168,.147),shadow,.012)
flange(p,.683,.387,.132,.16,alloy,36,.014)
flange(p,.74,.389,.101,.15,alu,28,.008)
flange(p,.8,.404,.051,.132,shadow,28,.012)
for s in sides:
    p.tube((s*.258,.21,.24),(s*.122,.386,.517),.039,alu,12)
    bolt(p,(s*.106,.214,.453),.019)
    for j in range(2):
        p.box((s*.178,.265,.269+j*.053),(.042,.235,.02),brass)
    p.drum((s*.158,.218,.377),.036,.152,alloy,12,front)
    bolt(p,(s*.158,.137,.377),.02)
    # Two feeder lines run to the stationary side of the rotary union.
    p.line([(s*.256,.297,.061),(s*.257,.374,.174),(s*.177,.471,.493),(s*.086,.465,.68)],.029,copper if s<0 else ni,10)
    p.drum((s*.252,.351,.123),.045,.073,brass,8,(0,1,1))
# Safety-wire anchor, end cap and witness plate for service access.
flange(p,.675,.301,.089,.025,shadow,28,.002)
flange(p,.675,.284,.073,.022,brass,8,.005)
flange(p,.675,.269,.052,.025,alloy,8,.004)
flange(p,.675,.254,.027,.009,dark,6,.001)
for j in range(8):
    a=j*tau/8
    bolt(p,(.109*cos(a),.303,.683+.109*sin(a)),.0117)
for sign in sides:
    p.box((sign*.167,.316,.389),(.054,.156,.162),shadow,.009)
    bolt(p,(sign*.154,.323,.411),.041,(sign,0,0))
    bolt(p,(sign*.11,.401,.68),.026,(sign,0,0))
    for z in [.314,.346,.378,.41]:
        p.box((sign*.195,.302,z),(.012,.098,.012),amber)
housing=p.finish()
# Circumferential rotating collar. The stub keyed to the front trunnion
# shares its axis exactly. A witness stripe shows root-angle motion.
p=Part('Spindle')
for y,r,h,m in [(.486,.059,.026,ni),(.516,.083,.034,alloy),(.544,.068,.029,copper),(.57,.074,.022,ni),(.618,.068,.095,graph),(.653,.077,.009,brass)]:
    flange(p,0,y,r,h,m,28)
for i in range(12):
    a=i*tau/12
    plate(p,.07,a,.611,(.012,.068,.009),orange if i<2 else alu)
    plate(p,.082,a,.515,(.014,.027,.013),orange if i==1 else alloy)
    if i==1:plate(p,.086,a,.515,(.004,.025,.008),active)
spindle=p.finish()
# Moving dial is a separate real mesh. All the numerals above stay fixed.
p=Part('Bypass')
for y,r,h,m in [(-.306,.173,.018,shadow),(-.321,.169,.026,alu),(-.343,.152,.019,dark),(-.357,.147,.025,alloy),(-.377,.095,.023,shadow),(-.389,.088,.021,glaze)]:
    flange(p,0,y,r,h,m,64)
p.ring(0,-.372,0,.119,.007,ni,56,front)
for j in range(24):
    a=j*tau/24
    plate(p,.148,a,-.343,(.016,.036,.033),shadow,.004)
    if j%4==0:bolt(p,polar(.117,a,-.378),.012)
p.box((0,-.408,.038),(.074,.055,.24),orange,.012)
p.box((0,-.386,.181),(.047,.039,.095),orange,.006)
p.box((0,-.408,.16),(.014,.007,.126),beam,.002)
p.box((0,-.439,-.018),(.054,.016,.091),rubber,.005)
p.box((0,-.453,-.004),(.026,.02,.058),ni,.003)
dial=p.finish()

# Two bend-controlled braided flexible lines. Carry the transverse frame
# by shortest-arc transport to avoid twists at the inflections. The two
# helical lays alternate over-under at half pitches.
def piece(q,a,b,c,t):
    v=1-t
    return q*v**3+a*3*(v*v*t)+b*3*(t*t*v)+c*t**3
def centers(curve,N):
    path=[]
    for i in range(0,len(curve)-1,3):
        q,a,b,c=map(V,curve[i:i+4])
        for j in range(0,N):
            path.append(piece(q,a,b,c,j/N))
    path.append(V(curve[-1]))
    return path
def frames(path):
    A=V((0,1,0))
    old=V((1,0,0))
    for j,q in enumerate(path):
        T=(path[min(len(path)-1,j+1)]-path[max(j-1,0)]).normalized()
        A=old.rotation_difference(T)@A
        A=(A-T*A.dot(T)).normalized()
        B=T.cross(A)
        old=T
        yield q,T,A,B
def cables(p,curve,color,turns):
    path=centers(curve,56)
    track=list(frames(path))
    def ring(q,U,W,r,n):
        return [q+(U*cos(i*tau/n)+W*sin(i*tau/n))*r for i in range(n)]
    p.skin([ring(q,A,B,.049,14) for q,T,A,B in track],shadow,False,True)
    lengths=[0]
    for a,b in zip(path,path[1:]):lengths.append(lengths[-1]+(b-a).length)
    steps=[tau*turns*d/lengths[-1] for d in lengths]
    for sign in sides:
        for j in range(8):
            radii=[];wire=[]
            for a,(q,T,A,B) in zip(steps,track):
                th=sign*a+tau*j/8
                U=A*cos(th)+B*sin(th)
                wire.append(q+U*(.0537+sign*.0028*cos(8*a)))
                radii.append(U)
            braid=[]
            for k,(q,U) in enumerate(zip(wire,radii)):
                tangent=(wire[min(k+1,len(wire)-1)]-wire[max(k-1,0)]).normalized()
                W=tangent.cross(U).normalized()
                braid.append(ring(q,W.cross(tangent),W,.00314,4))
            p.skin(braid,ni if sign==1 else alu,False,True)
    for k in [16,17,18,19,65,66,67,68]:
        q,T,A,B=track[k]
        p.drum(q,.0615,.032,color if k%4 in [1,2] else brass,20,T,.002)
    return track
p=Part('Lines')
tracks=[]
for y,z,clr,curve in [
    (.111,.128,blue,[(.597,.111,.128),(.904,.111,.128),(1.205,.071,.197),(1.236,.066,.645), (1.267,.061,1.093),(1.317,.021,1.343),(1.085,.021,1.535)]),
    (-.102,-.128,red,[(.597,-.102,-.128),(.995,-.102,-.128),(1.516,-.434,-.054),(1.531,-.456,.819),(1.546,-.478,1.692),(1.5,-.477,2.011),(1.147,-.477,2.011)])]:
    for x,r,h,m,n in [(.391,.109,.117,alloy,20),(.451,.096,.046,brass,6),(.484,.083,.016,ni,28),(.51,.079,.036,clr,24),(.553,.074,.058,alu,24),(.586,.077,.012,brass,24),(.607,.067,.036,alloy,20),(.626,.072,.007,ni,24)]:
        p.drum((x,y,z),r,h,m,n,ax,.005)
    for k in range(4):
        p.drum((.536+k*.012,y,z),.075,.004,shadow,24,ax)
    tracks.append((cables(p,curve,clr,2.5 if clr==blue else 3.5),clr))
lines=p.finish()
p=Part('Couplers')
for path,clr in tracks:
    q,T,A,B=path[-1]
    for d,r,h,m,n in [(-.024,.067,.028,alu,20),(.003,.068,.029,clr,24),(.023,.071,.014,ni,28),(.051,.082,.046,brass,6),(.081,.071,.02,alloy,24),(.101,.081,.038,alu,24),(.136,.05,.041,shadow,24)]:
        p.drum(q+T*d,r,h,m,n,T,.003)
    for k in range(3):p.drum(q+T*(.095+k*.012),.083,.004,ni,20,T)
couplers=p.finish()
export('manifold')

studio=ROOT/'outputs'/'Studio'
collection('02   /   Rotary union')
hub=obj('03 | Rotary union',None,None,anchor)
for ob in [housing,spindle,dial,lines,couplers]:
    ob.parent=hub
spindle.location=(0,0,.81)
collection('03   /   Flight article')
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,dst):
    dst.objects=[name for name in src.objects if name.startswith(('Armor','Crown','Port','Airlock','Lamp','Aft','Cassette','Array','Drum','Radiator','FinTip'))]
for ob in dst.objects:
    groups['03   /   Flight article'].objects.link(ob)
    ob.animation_data_clear()
    ob.rotation_mode='XYZ'
    if ob.name.startswith(('Array','Drum')):
        side=1 if int(ob.name[-2:])%2 else -1
        ob.rotation_euler=(0,-.08*side,0 if side==1 else pi)
    elif ob.name.startswith(('Radiator','FinTip')):
        ob.rotation_euler=(0,0,0)
        if ob.name.startswith('FinTip'):ob.location=(0,0,-2.5)
def sweep(f,lo,hi):
    u=min(1,max(0,(f-lo)/(hi-lo)))
    return u**3*(10+u*(-15+u*6))
for f in range(1,361):
    v=4+2*sweep(f,22,55)-5*sweep(f,112,172)+3*sweep(f,237,284)
    pos=-55*sweep(f,65,143)+55*sweep(f,179,271)
    for ob,angle in [(spindle,pos),(dial,v*40-120)]+[(b,-pos if int(b.name[-2:])%2==0 else pos) for b in dst.objects if b.name.startswith('Radiator')]:
        ob.rotation_euler.y=math.radians(angle)
        ob.keyframe_insert(data_path='rotation_euler',index=1,frame=f)
collection('04   /   Service cameras')
def cam(name,xyz,look,lens):
    o=obj(name,bpy.data.cameras.new(name),hub,xyz)
    o.data.lens=lens;o.data.clip_start=.005;o.data.clip_end=480
    o.rotation_euler=(V(look)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
hero=cam('03 | Dial',(.805,-2.061,-.628),(.157,-.246,0),47)
bearing=cam('Rotary | Bearing',(.742,.277,.531),(.044,.517,.776),48)
macro=cam('Resolver',(-.397,-1.463,-.176),(-.054,-.281,-.031),56)
site=cam('03 | Lines',(1.659,-2.321,-1.251),(.437,.037,.601),24)
wide=cam('03 | Bank',(5.423,-2.3,-2.934),(.502,-.11,.767),34)
scene.camera=hero
for f,name,c in [(1,'OPEN',hero),(57,'UNION',bearing),(109,'LOAD',macro),(179,'SHIELD',wide),(230,'REGULATE',hero),(294,'BANK',site)]:
    scene.timeline_markers.new(name,frame=f).camera=c
for name,loc,energy,col in [('Sun',(32,23,8),7.26,(1,.625,.295)),('Sky',(23,-8,18),1.68,(.461,.619,1)),('Cloud',(7,10,-14),1.114,(.312,.551,.984))]:
    ob=obj(name,bpy.data.lights.new(name,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=energy;ob.data.color=col;ob.data.angle=.018
for name,xyz,energy,d in [('Rim',(-.94,-1.503,.747),45,1.275),('Strip',(1.74,-1.723,-.627),40,.727)]:
    o=obj(name,bpy.data.lights.new(name,'AREA'),hub,xyz)
    o.rotation_euler=(-V(xyz)).to_track_quat('-Z','Y').to_euler()
    o.data.energy=energy;o.data.shape='RECTANGLE';o.data.size=d;o.data.size_y=.175
scene.world=bpy.data.worlds.new('Albedo')
scene.world.color=(.019,.033,.061)
scene.frame_start=1;scene.frame_end=360;scene.frame_set(1)
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.render.fps=24;scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//renders/Manifold_####'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Manifold.blend'),compress=True)
print('BUILT',flush=True)
