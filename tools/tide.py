"""TIDE 35 · Earth observation gimbal. Metric Blender authoring tool.

In this authored rest pose the camera axis points down (-Z). Positive
azimuth slews toward +X with positive tilt measured from nadir. The two
door pivots travel with the barrel. Build after dawn.py, as an isolated job.
"""
from pathlib import Path
import sys,os,math
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from math import radians,atan2
studio=ROOT/'outputs'/'Studio'
collection('01   /   Nadir observatory')
ivory=mat('Ceramic | polar cap','f4ede0',.227,.301)
satin=mat('Ceramic | bone','d7cfc3',.32,.343)
titanium=mat('Polished titanium','c5beb3',.861,.197)
brass=mat('Harness | bronze feed','c98138',.893,.265)
inox=mat('Steel | precision','858b97',.844,.274)
black=mat('Index | blackened','0a0e16',.304,.381)
hood=mat('Baffle | dark velvet','121923',.148,.592)
gasket=mat('Seal | fluoropolymer','252933',.168,.429)
seal=mat('Carbon steel | locking ring','323646',.736,.271)
selenium=mat('Drive | orange','f05d09',.717,.287)
laminate=mat('Kapton | copper','cb7727',.814,.369)
success=mat('Pin | encoder lock','76ff7b',.248,.169,2.86)
green=mat('Tide | lens','023d37',.709,.053)
glass=mat('Tide | coating','69b5ac',.974,.018)
glass.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.46
glass.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value=.021
teal=mat('Tide | vapour coating','076b62',.65,.061)
X=lambda a:M.Rotation(a,3,'X')
Y=lambda a:M.Rotation(a,3,'Y')
down=(0,0,-1)
D=(0,0,-1)
O=V((0,0,0))
# Forward fasteners in three scales, with a recessed dark socket.
def nut(p,point,r,d=front,socket=True):
    c=V(point);n=V(d).normalized()
    p.drum(c,r,.18*r,night,12,n)
    p.drum(c+n*(.119*r),.798*r,.292*r,titanium,10,n,r*.046)
    if socket:p.drum(c+n*(.28*r),r*.41,.064*r,black,6,n)
def bolts(p,r,z,rad,n=16,phase=0,dr=down):
    for j in range(n):
        a=tau*(j+phase)/n
        nut(p,(r*cos(a),r*sin(a),z),rad,dr)
def drum(p,z,r,h,m,n=72,b=.007):
    p.drum((0,0,z),r,h,m,n,up,b)
def sleeve(p,z,r,h,m,n=80,dr=.026,b=.003):
    # Closed inward and outward surfaces, with a narrow highlight bevel.
    b=min(b,h*.31,dr*.425)
    lo=z-h*.5;hi=z+h*.5;rs=r-dr
    p.lathe(O,[(lo,r-b),(lo+b,r),(hi-b,r),(hi,r-b),(hi,rs+b),(hi-b,rs),(lo+b,rs),(lo,rs+b),(lo,r-b)],m,n,up,False)
def radial(p,r,a,z,d,m,bevel=0):
    p.box((r*cos(a),r*sin(a),z),d,m,bevel,R(a))
def octagon(z,x,corner):
    k=x-corner
    return [(k,-x,z),(x,-k,z),(x,k,z),(k,x,z),(-k,x,z),(-x,k,z),(-x,-k,z),(-k,-x,z)]
def collar(p,z,w,h,bevel,m,c=.328):
    a,b=z-h*.5,z+h*.5
    p.skin([octagon(t,w-i,c-i*.61) for t,i in [(a,bevel),(a+bevel,0),(b-bevel,0),(b,bevel)]],m)
def profile(p,xy,t,w,m,b=.006,orient=I,origin=O):
    # Small straight-edge chamfers on the face and back of an extruded plate.
    poly=list(xy)
    if sum(a[0]*e[1]-a[1]*e[0] for a,e in zip(poly,poly[1:]+poly[:1]))<0:poly.reverse()
    def border(i,amt):
        a=V(poly[(i-1)%len(poly)]);q=V(poly[i]);e=V(poly[(i+1)%len(poly)])
        l=(q-a).normalized();r=(e-q).normalized()
        n=V((-l[1]-r[1],l[0]+r[0]))
        return q+n*(amt/max(.1,1+l.dot(r)))
    dy=min(w*.31,b)
    p.skin([[V(origin)+orient@V((*border(i,j),t+u)) for i in range(len(poly))]
            for u,j in [(-w*.5,dy),(-w*.5+dy,0),(w*.5-dy,0),(w*.5,dy)]],m)
def feed(p,points,r,m,strands=4,turns=3,steps=24):
    a,b,c,d=map(V,points)
    rings=[];paths=[[] for j in range(strands)]
    ref=V((0,1,0))
    for i in range(steps+1):
        t=i/steps;h=1-t
        center=h**3*a+3*h*h*t*b+3*h*t*t*c+t**3*d
        f=((b-a)*h*h+2*t*h*(c-b)+t*t*(d-c)).normalized()
        ref=(ref-ref.dot(f)*f).normalized()
        v=f.cross(ref).normalized()
        path=lambda u:ref*cos(u)+v*sin(u)
        rings.append([center+path(k*tau/10)*r for k in range(10)])
        for j,tr in enumerate(paths):
            n=path((j/strands+t*turns*(-1 if j%2 else 1))*tau)
            side=f.cross(n)
            tr.append([center+n*(r*.976+r*.086*cos(k*tau/4))+side*r*.091*sin(k*tau/4) for k in range(4)])
    p.skin(rings,m,True,True)
    for path in paths:p.skin(path,brass if m==gold else steel,False,True)
def box_coil(p,point,rot,h=.213):
    # Captive spring witness windows around the yaw bearing.
    p.box(point,(h+.079,.029,.105),night,.012,rot)
    for side in sides:
        p.box(V(point)+rot@V(((h*.5+.021)*side,-.012,0)),(.043,.035,.101),inox,.008,rot)
        nut(p,V(point)+rot@V(((h*.5+.021)*side,-.035,0)),.013,rot@V(front))
    off=.02
    a=V(point)+rot@V((-.5*h,-off,0))
    p.drum(V(point)+rot@V((0,-off,0)),.019,h,seal,12,rot@V(ax))
    coil=[]
    for j in range(61):
        t=j/60
        coil.append(a+rot@V((t*h,.027*cos(t*tau*7),.027*sin(t*tau*7))))
    p.line(coil,.0064,copper,5)
# Structural attachments on two work rails below the first cassette. The
# flat up-facing shoe has clean contact lands at Z = +2.311, near the hull.
p=Part('Saddle')
for s in sides:
    p.box((1.152*s,0,2.185),(.416,2.377,.219),seal,.041)
    p.box((1.168*s,.025,2.159),(.364,2.305,.291),satin,.046)
    for j in [-1,1]:
        p.box((1.139*s,.981*j,2.109),(.392,.438,.257),ivory,.055)
        nut(p,(1.139*s,.981*j,1.977),.048,down)
    p.box((.84*s,0,2.174),(.688,1.292,.173),graph,.04)
    for k in range(3):
        p.tube((s*(1.483+.086*k),-1.665,2.16),(s*(1.483+.086*k),1.571,2.16),.032,brass if k!=1 else steel,10)
        for y in (-1.28,-.54,.714,1.17):
            p.drum((s*(1.483+.086*k),y,2.16),.049,.072,seal,12,front,.006)
    p.box((1.121*s,-.454,1.986),(.25,.474,.081),seal,.009)
    for j in range(3):p.box((1.101*s,-.543+j*.096,1.939),(.058,.047,.019),success if j==2 else black,.002)
# 1.90 m deployment. Five nested splined sleeves retain more than
# 0.18 m of engagement with their neighbours at full extension. The
# inner tube and instrument flange are a single rigid part. Coordinates
# are measured from the original stowed installation datum.
def tube_guide(p,j,base=0):
    radius=.931-.111*j
    a=1.35-.05*j+base
    b=2.073-.0245*j+base
    if not j:b+=.075
    if j==4:a-=.066
    m=seal if not j else titanium if j%2==0 else inox
    sleeve(p,(a+b)*.5,radius,b-a,m,64,.029,.005)
    sleeve(p,a+.025,radius+.026,.052,brass if j%2 else seal,64,.056,.004)
    sleeve(p,a+.039,radius+.03,.014,titanium,64,.009,.002)
    if j<4:
        sleeve(p,a+.043,radius-.02,.065,gasket,56,.054,.005)
        sleeve(p,a+.024,radius-.062,.043,titanium,56,.029,.005)
    for k in range(8):
        angle=k*pi/4
        radial(p,radius+.004,angle,(a+b)/2,(.014,.054,b-a-.144),graph,.004)
        radial(p,radius+.011,angle,(a+b)/2,(.004,.028,b-a-.167),selenium if k%3==0 else titanium)
        v=V((cos(angle),sin(angle),0))
        nut(p,v*(radius+.028)+V((0,0,a+.023)),.008,v,False)
    for k in range(12):
        angle=k*pi/6
        radial(p,radius+.001,angle+.083,a+.091,(.004,.052,.016),orange)
drum(p,2.211,1.143,.148,satin)
drum(p,2.125,1.07,.059,seal)
drum(p,2.076,1.04,.048,titanium)
tube_guide(p,0)
shoe=p.finish()
extensions=[]
for j in range(1,4):
    p=Part('Sleeve'+str(j))
    tube_guide(p,j)
    extensions.append(p.finish())
p=Part('Datum')
tube_guide(p,4,1.13)
drum(p,2.219,.586,.081,titanium)
for k in range(8):
    a=k*tau/8
    radial(p,.722,a,2.214,(.454,.103,.086),steel,.014)
    nut(p,(.842*cos(a),.842*sin(a),2.261),.022,up)
for z,r,h,m in [(2.143,1.164,.232,satin),(2.036,1.131,.134,seal),(1.972,1.091,.074,titanium),(1.916,1.056,.068,seal)]:
    drum(p,z,r,h,m,80,.011)
for i in range(30):
    a=(i+.5)*tau/30
    nut(p,(1.132*cos(a),1.132*sin(a),2.026),.016,(cos(a),sin(a),0))
drum(p,1.877,.673,.113,graph)
datum=p.finish()
# The U-fork is a rigid bracket, not a third articulation.
p=Part('Fork')
sleeve(p,1.842,1.059,.066,inox,84,.37,.006)
for z,r,h,m in [(1.786,1.088,.056,titanium),(1.716,1.113,.136,ivory),(1.637,1.074,.041,satin),(1.607,.976,.04,steel),(1.578,.899,.038,night)]:
    drum(p,z,r,h,m,72,.008)
for i in range(10):
    a=i*tau/10
    box_coil(p,(1.104*sin(a),-1.104*cos(a),1.713),R(a),.163)
    nut(p,(1.11*sin(a+.319),-1.11*cos(a+.319),1.712),.02,(sin(a+.319),-cos(a+.319),0))
bolts(p,.986,1.617,.02,32,.5)
bolts(p,.843,1.557,.019,24,.4)
for s in sides:
    wall=[(.49,1.808),(.964,1.808),(1.309,1.38),(1.436,1.064),(1.436,.04),(1.373,-.217),(1.278,-.287),(1.202,-.28),
          (1.122,-.202),(1.105,.73),(1.044,1.122),(.778,1.472),(.49,1.507)]
    profile(p,[(s*x,z) for x,z in wall],0,.33,ivory,.033,X(pi/2))
    skin=[(1.367,.198),(1.396,.914),(1.36,1.079),(1.239,1.154),(1.178,1.11),(1.152,.756),(1.155,.223)]
    for k,m,d in [(.171,seal,.013),(.18,satin,.01)]:profile(p,[(s*x,z) for x,z in skin],k,d,m,.004,X(pi/2))
    for x,z in [(1.23,.301),(1.344,.922),(1.254,1.088),(1.263,1.419)]:
        nut(p,(s*x,-.19 if z<1.16 else -.17,z),.016)
    for y in [-.078,.078]:
        for z in [.519,.968]:nut(p,(s*1.436,y,z),.021,(s,0,0))
    for x,r,h,m in [(1.136,.298,.078,gasket),(1.229,.362,.181,ivory),(1.354,.323,.148,satin),
                    (1.436,.283,.061,titanium),(1.474,.264,.043,seal),(1.501,.219,.019,black),(1.514,.196,.018,seal)]:
        p.drum((s*x,0,0),r,h,m,44,(s,0,0),.009)
    for i in range(14):
        a=i*tau/14
        nut(p,(s*1.495,.241*sin(a),.241*cos(a)),.013,(s,0,0))
    for z in [.009,.073]:
        p.box((s*1.525,0,z),(.013,.072,.025),success if z>.03 else night,.003)
    feed(p,[(s*1.443,.026,.912),(s*1.511,-.061,1.111),(s*1.312,-.263,1.398),(s*.876,-.429,1.648)],.029,gold,4,3.5)
    p.drum((1.444*s,.018,.924),.051,.096,seal,16,up,.008)
fork=p.finish()

# Octagonal focal plane housing and thermal blanket. The metal lip of the
# barrel is cut all the way through to the separate curved lens below.
p=Part('Imager')
collar(p,-.026,.807,1.055,.038,seal)
for z,r,h,m in [(.454,.818,.132,satin),(.312,.833,.137,ivory),(.171,.831,.131,ivory),
                (-.024,.842,.236,ivory),(-.242,.84,.183,satin),(-.407,.84,.136,ivory)]:
    collar(p,z,r,h,.014,m,.381)
for side in sides:
    for x,r,h,m in [(.852,.338,.031,night),(.891,.321,.076,titanium),(.986,.308,.136,selenium),(1.064,.286,.041,inox),(1.085,.232,.013,black)]:
        p.drum((x*side,0,0),r,h,m,48,(side,0,0),.006)
    for j in range(24):
        a=j*tau/24
        if j%3==0:nut(p,(side*1.061,.285*sin(a),.285*cos(a)),.012,(side,0,0),False)
    for k in [-.287,.291]:
        p.box((side*.843,k,-.388),(.009,.047,.078),graph,.004)
        nut(p,(side*.851,k,-.382),.012,(side,0,0))
    for i in range(9):
        p.box((side*.814,(i-4)*.061,-.264),(.029,.024,.086),seal,.002)
# Stacked gold thermal shield, folded copper bus, cable and connector ferrules.
drum(p,.569,.722,.094,night)
drum(p,.746,.688,.361,graph)
for i in range(3):
    rings=[]
    for k in range(5):
        row=[]
        for j in range(45):
            z=.589+.111*i+.026*k
            r=.723+rng.uniform(-.034,.04)
            a=(j+.175*(k%2))*tau/45
            row.append((r*cos(a),r*sin(a),z+rng.uniform(-.008,.008)))
        rings.append(row)
    p.skin(rings,gold if i!=1 else laminate,False,False,True,True)
    drum(p,.694+.112*i,.733,.016,brass,50,.003)
drum(p,.953,.691,.092,seal)
drum(p,1.008,.597,.051,titanium)
drum(p,1.046,.471,.042,graph)
for s in sides:
    feed(p,[(s*.68,.221,.213),(s*1.058,.18,.463),(s*.885,.18,.923),(s*.571,.134,.951)],
         .028 if s==1 else .024,gold if s==1 else seal,4,5)
    p.drum((s*.779,.201,.46),.045,.119,inox,14,up,.009)
# Four visible maintenance clips plus the green position witness strip.
for face in range(8):
    a=face*pi/4
    ext=.84 if face%2==0 else .909
    if face%2==0:
        for s in sides:
            radial(p,ext,a,-.297,(.019,.099,.268),titanium,.008)
            for z in [-.224,-.39]:
                v=V((cos(a),sin(a),0))
                nut(p,v*(ext+.014)+V((0,0,z)),.011,v)
    for u in (-.227,.227):
        n=V((cos(a),sin(a),0));v=V((-n.y,n.x,0))
        for z in [-.408,.167]:nut(p,n*ext+v*u+V((0,0,z)),.014,n)
p.box((0,.845,-.265),(.195,.021,.044),seal,.007)
p.box((0,.859,-.265),(.136,.018,.023),success,.004)
# True stepped black baffles. The throat at -0.510 remains visible through the lens.
def adapter(z,r,h,clip,m):
    outer=[]
    for a in range(96):
        u=a*tau/96
        x,y=cos(u),sin(u)
        t=min(r/max(abs(x),abs(y)),(2*r-.402)/(abs(x)+abs(y)))
        outer.append((t*x,t*y))
    def row(z,d,inside=False):
        return [(x*(d if not inside else d/math.hypot(x,y)),y*(d if not inside else d/math.hypot(x,y)),z) for x,y in outer]
    hi=z+h*.5;lo=z-h*.5
    p.skin([row(lo,1-clip),row(lo+clip,1),row(hi-clip,1),row(hi,1-clip),row(hi,.704,True),row(lo,.704,True),row(lo,1-clip)],m,False)
adapter(-.502,.851,.046,.008,graph)
adapter(-.628,.865,.193,.019,satin)
adapter(-.759,.863,.059,.005,seal)
adapter(-.907,.873,.225,.025,ivory)
sleeve(p,-.716,.794,.5,seal,80,.183)
sleeve(p,-.838,.752,.305,black,96,.134)
for i in range(13):
    z=-.657-.026*i;r=.62+.0049*i
    p.lathe(O,[(z-.009,.735),(z+.011,.735),(z+.011,r+.034),(z-.009,r),(z-.009,.735)],hood if i%3 else black,96,up,False)
# Contrast rings stay separate to preserve clean glints from the edges.
for z,r,h,m,d in [(-1.018,.836,.034,gasket,.108),(-1.039,.814,.017,titanium,.044),(-1.044,.775,.015,inox,.019),
                   (-1.017,.765,.035,seal,.047),(-1.013,.721,.046,night,.039),(-.991,.681,.022,black,.024),
                   (-.713,.627,.028,teal,.018),(-.686,.619,.048,seal,.038),(-.658,.603,.039,green,.029)]:
    sleeve(p,z,r,h,m,96,d)
bolts(p,.796,-1.051,.011,32,.5)
for i in range(8):
    a=(i+.5)*pi/4
    nut(p,(.903*cos(a),.903*sin(a),-1.023),.023)
for i in range(4):
    a=pi/2*i
    radial(p,.693,a,-1.043,(.076,.015,.011),orange,.003)
    for j in [-.029,.029]:radial(p,.702,a+j,-1.042,(.018,.005,.009),titanium)
for i in range(72):
    a=(i+.5)*tau/72
    radial(p,.744,a,-1.037,(.014 if i%3 else .022,.003,.006),inox)
# Fixed half of each door hinge, center pins and geared drives.
hinge_x=.915
hinge_z=-1.154
for s in sides:
    for y in [-.315,.315]:
        c=(s*hinge_x,y,hinge_z)
        p.box((s*.866,y,-1.003),(.163,.13,.142),seal,.014)
        p.box((s*hinge_x,y,-1.092),(.062,.108,.101),seal,.007)
        p.drum(c,.052,.135,titanium,20,front,.007)
        p.drum(c,.023,.332,seal,20,front,.004)
        for k in [-1,1]:p.drum((s*hinge_x,y+k*.168,hinge_z),.034,.013,titanium,16,front,.004)
    p.drum((s*hinge_x,.024,hinge_z),.023,.553,inox,16,front)
    p.drum((s*hinge_x,0,hinge_z),.039,.246,brass,16,front,.004)
    for end in sides:p.drum((s*hinge_x,end*.129,hinge_z),.032,.016,gasket,16,front,.003)
head=p.finish()
# Coated meniscus. Shading uses the actual surface normal at each pixel.
p=Part('Objective')
def sag(r):return -(.801-1.177+sqrt(1.177**2-r*r))
prof=[(sag(.598*i/20),max(.0001,.598*i/20)) for i in range(21)]
p.lathe(O,prof+[(sag(.598)+.039,.598)],glass,120,up,True,smooth=True)
objective=p.finish()
doors=[]
for s in sides:
    p=Part('ShadeL' if s<0 else 'ShadeR')
    # Positions local to the hinge. Two folded leaves form one octagon.
    panel=[(-.062,-.46),(-.462,-.86),(-.907,-.86),(-.907,.86),(-.462,.86),(-.062,.46)]
    def plate(points,z,h,m,b=.004):profile(p,[(x*s,y) for x,y in points],z,h,m,b)
    plate(panel,0,.048,seal,.009)
    scale=lambda u:[((x+.491)*u-.491,y*u) for x,y in panel]
    plate(scale(.989),-.016,.039,ivory)
    plate(scale(.982),.016,.031,satin)
    plate(scale(.928),.031,.011,ivory)
    plate(scale(.905),.036,.015,satin)
    for j in [-3,-2,-1,0,1,2,3]:
        y=.239*j
        start=-.123-max(0,abs(y)-.382)
        p.box((s*(start-.85)/2,y,.048),(.85+start,.018,.019),ivory,.004)
    for x in [-.863,-.84]:
        p.box((s*x,0,.052),(.012,1.551,.021),ivory,.003)
    for x,y in [(-.864,.827),(-.864,.512),(-.504,.821),(-.106,.42)]:
        for k in sides:nut(p,(x*s,y*k,.042),.012,up)
    for y in [-.315,.315]:
        for k in [-1,1]:
            t=y+.109*k
            p.box((-.076*s,t,.004),(.084,.054,.055),inox,.007)
            p.lathe((0,t,0),[(-.036,.043),(-.033,.047),(.033,.047),(.036,.043),
                       (.036,.029),(.033,.028),(-.033,.028),(-.036,.029),(-.036,.043)],seal,28,front,False)
            p.lathe((0,t+k*.021,0),[(-.009,.048),(-.008,.05),(.008,.05),(.009,.048),
                       (.009,.041),(-.009,.041),(-.009,.048)],titanium,24,front,False)
    p.box((s*-.52,.053,-.046),(.294,.137,.025),seal,.007)
    for i in range(6):p.box((s*(-.62+.042*i),.057,-.063),(.021,.074,.011),orange if i<2 else titanium,.002,R(.25))
    p.box((s*-.142,.006,-.048),(.028,.207,.011),gasket)
    doors.append(p.finish())
export('tide')

# Use the actual metric hull, articulated wings, light keys, historical
# image maps and the 3D atmospheric shell of the first sunrise production.
collection('09   /   Tide study lights and cameras')
s=scene
s.name='UMBRA 35   /   Estuary imager'
with bpy.data.libraries.load(str(studio/'UMBRA-35-Sunrise.blend'),link=False) as (source,target):
    target.collections=[x for x in source.collections if x[0:2] in ['01','02','03','04','05','06']]
    target.worlds=[x for x in source.worlds if x.startswith('Near space')]
for group in target.collections:s.collection.children.link(group)
s.world=target.worlds[0]
s.unit_settings.system='METRIC'
s.frame_start=1;s.frame_end=1200;s.render.fps=24
s.render.engine='CYCLES';s.cycles.samples=48
s.cycles.use_denoising=True
s.render.resolution_x=3840;s.render.resolution_y=2160
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.render.image_settings.color_mode='RGB'
s.render.film_transparent=False
s.render.use_motion_blur=True;s.render.motion_blur_shutter=.43
s.view_settings.exposure=.53
# Independent bearing, cross-axis and two captive leaves. Fixed transforms
# after exporting identity-space parts allow both web instancing and rigging.
center=V((0,7.04,-5.56))
shoe.location=center
for ob in [datum,*extensions]:ob.parent=shoe
datum.location.z=-3.03
fork.parent=datum
head.parent=fork
objective.parent=head
for side,o in zip(sides,doors):
    o.parent=head
    o.location=(hinge_x*side,0,hinge_z)
def ramp(a,b,x):
    u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
def pose(f):
    x=(f-1)/720
    az=-16.3+43.5*ramp(.094,.643,x)+5.1*ramp(.7,1,x)
    tilt=17.3+13*ramp(0,.246,x)+41.5*ramp(.259,.754,x)+1.14*ramp(.7,1,x)
    travel=ramp(.107,.319,x)
    if f>720:
        t=(f-721)/24
        az=32.3-46.3*ramp(.1,5.1,t)+31*ramp(5.1,12.8,t)-16*ramp(15.5,19.9,t)
        tilt=72.94-24.94*ramp(.1,4.6,t)-23.1*ramp(4.61,14.2,t)-7.6*ramp(15.5,19.9,t)
        travel=1-ramp(15.5,19.82,t)
    return radians(az),-radians(tilt),-radians(150.7)*travel
for f in range(1,1201):
    az,tel,opening=pose(f)
    lift=ramp(1,145,f)-ramp(1056,1200,f)
    for j,o in enumerate([*extensions,datum]):
        o.location.z=-lift*.475*(j+1)-(1.13 if o==datum else 0.)
        o.keyframe_insert('location',index=2,frame=f)
    for o,a,idx in [(fork,az,2),(head,tel,0),(doors[0],-opening,1),(doors[1],opening,1)]:
        o.rotation_mode='XYZ'
        o.rotation_euler[idx]=a
        o.keyframe_insert('rotation_euler',index=idx,frame=f)
def cam(name,local,target,lens,dof=7,parent=datum):
    o=obj(name,bpy.data.cameras.new(name),parent,local)
    o.data.lens=lens;o.data.clip_start=.01;o.data.clip_end=2310000.
    ray=V(target)-V(local)
    o.rotation_mode='QUATERNION'
    o.rotation_quaternion=ray.to_track_quat('-Z','Y')
    o.data.dof.use_dof=True;o.data.dof.focus_distance=ray.length-.626
    o.data.dof.aperture_fstop=dof;o.data.dof.aperture_blades=9
    return o
full=cam('01 · First cassette',(-7.218,-9.918,-4.671),(.95,1.434,.713),39)
hinge=cam('02 · Go for separation',(2.1,-2.42,-2.156),(.612,-.309,-.517),59,8,head)
open_cam=cam('03 · Aperture',(0,-.978,-5.918),(0,-.019,-.287),53,9,head)
axis=cam('04 · Elevation encoder',(-3.47,-2.753,.77),(-1.03,-.027,.42),67)
rim=cam('05 · Estuary',(3.498,-4.334,1.284),(.851,-.148,.13),27.8,8)
glass_cam=cam('06 · Meniscus',(.235,-.407,-3.468),(-.058,0,-.793),55,6.3,head)
ground=cam('07 · Survey track',(5.429,-5.62,-1.715),(.153,0,.136),47)
wide=cam('08 · Downlink',(-13.128,-15.973,-3.175),(0,8.957,1.278),32)
for f,n,o in [(1,'NADIR',full),(77,'CLEAR',hinge),(148,'OPEN',open_cam),(279,'SLEW',axis),
              (382,'FIRST LIGHT',rim),(722,'COATING',glass_cam),(821,'SCAN',ground),
              (971,'ESTUARY',open_cam),(1099,'CLOSE',wide)]:
    s.timeline_markers.new(n,frame=f).camera=o
s.camera=rim
for n,q,w,r,c in [('Key · Earth',(-1.66,-3.342,-1.216),51,2.83,(.466,.688,1)),
                  ('Trunnion bounce',(2.872,-2.446,1.486),47.8,1.441,(1,.651,.383))]:
    l=obj(n,bpy.data.lights.new(n,'AREA'),datum,q)
    l.rotation_euler=(-V(q)).to_track_quat('-Z','Y').to_euler()
    l.data.energy=w;l.data.color=c;l.data.size=r
for ob in s.objects:
    if ob.type=='LIGHT' and ob.data.type=='AREA':ob.visible_glossy=False
s.frame_set(615)
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active
            sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
            sp.clip_end=2400000
read=bpy.data.texts.new('Tide · instrument log')
read.write('UMBRA 35   /   Earth observation · Estuary\n'
    'Four captive sleeves · 1.90 m stroke, 3.03 m final offset.\n24 fps · 1200 frames • 9 cuts. The first 720 frames share the First Light orbit.\n'
    'Datum + Fork Z + Imager X + ShadeL/R Y. Metres. The glass is a positive meniscus,\n'
    'with 1.177 m radius on the front surface. 0° looks down. Do not remove parent transforms.\n'
    '01 俯瞰 · 02 左右锁紧 · 03 开门 · 04 俯仰 · 05 日出 · 06 物镜 · 07 测绘 · 08 回收')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Tide.blend'),compress=True)
print('DATUM',tuple(datum.location),len(s.objects),len(s.timeline_markers),s.camera.name)
