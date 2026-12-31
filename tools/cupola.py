"""UMBRA 35 / CUPOLA. Reference plane 1672 x 941, nominal eye (0,0,1.20).
All dimensions in metres. Positive Y is up, positive Z into the skiff.
Run only in an empty, factory-started Blender background process.
"""
import sys, os, math, json, random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  Flight deck')
from flight_parts import *
mm=.001
decks=[]
RND=random.Random(2207)
def stock(name,color,metal=.57,rough=.34,light=0):
    return mat('Skiff | '+name,color,metal,rough,light)
enamel=stock('textured enamel','64686b',.24,.48)
basalt=stock('charcoal','393b42',.42,.49)
black=stock('anthracite','161820',.34,.43)
glass=stock('screen backing','0b0f16',.13,.151)
gasket=stock('rubber gasket','151418',.015,.708)
cable=stock('woven insulation','232124',.33,.44)
silver=stock('handrail','bcbab9',.916,.205)
nickel=stock('brushed nickel','999398',.86,.31)
gun=stock('blued fastener','514b49',.83,.294)
tungsten=stock('bead blasted','8d8580',.72,.398)
silk=stock('fabric sleeve','45444a',.55,.51)
brass=stock('silicone bronze','9e8460',.689,.30)
bone=stock('ceramic','d5cbbc',.27,.39)
paint=stock('ivory scale','fff7db',.12,.423,.074)
warm=stock('heat cure','ff7718',.33,.293)
rubric=stock('red paint','c4461a',.269,.371)
lineGold=stock('interlayer','f4b44d',.95,.252)
orangeLight=stock('honey telltale','ff8a23',.104,.267,3.24)
tealLight=stock('arctic telltale','66e6ff',.105,.257,1.77)
milkLight=stock('pilot white','d7edf7',.16,.23,.535)
keycap=stock('key ceramic','afa399',.26,.405)
tint=stock('storm shutter','201f26',.23,.62)
zero=V((0,0,0))
EYE=1.2
LINER_Y=.114
# Desk local origin, top slopes away from the observer.
DESK=(0,-.309,.262)
PITCH=-.547
# Screen plane is shared with the display shader and the Blender motion graphics.
SCREENS=[(-.417,.0,.098,.067),(.0,.0,.217,.067),(.417,.0,.098,.067)]
def round8(w,h,c,arc,count=4):
    """Round the eight corners of a milled aperture with a tool-radius arc."""
    vs=[V(a) for a in plate(w,h,c)]
    if not arc:return vs
    path=[]
    for j,b in enumerate(vs):
        a=vs[j-1];d=vs[(j+1)%8]
        u=(a-b).normalized();v=(d-b).normalized()
        corner=math.acos(max(-1,min(1,u.dot(v))))*.5
        centre=b+(u+v).normalized()*(arc/sin(corner))
        p=b+u*(arc/math.tan(corner))
        angle=math.atan2(p.y-centre.y,p.x-centre.x)
        for i in range(count+1):
            theta=angle+(pi-2*corner)*i/count
            path.append(centre+V((cos(theta),sin(theta)))*arc)
    return path
class Bench:
    def __init__(self,p,at=zero,Q=I):
        self.p=p;self.at=V(at);self.Q=Q
    def pt(self,v):
        return self.at+self.Q@V(v)
    def sub(self,v=zero,q=I):
        return Bench(self.p,self.pt(v),self.Q@q)
    def block(self,pt,size,m,b=.0015,q=I):
        self.p.box(self.pt(pt),size,m,b,self.Q@q)
    def mill(self,points,z,d,m,b=.0019):
        self.p.shield(points,z,d,m,self.at,self.Q,b)
    def disc(self,pt,r,d,m,n=24,b=.0,axis=Z):
        self.p.drum(self.pt(pt),r,d,m,n,self.Q@axis,b)
    def screw(self,p,r=.006,wash=True,six=True):
        q=V(p)
        if wash:self.disc(q,r*1.35,.00142,gasket,12)
        self.disc(q+Z*.00102,r,.0029,gun,12,r*.182)
        if six:self.disc(q+.00256*Z,r*.45,.00039,night,6)
        else:self.block(q+.00256*Z,(r*1.54,r*.298,.00049),night,0,rz(RND.uniform(0,pi)))
    def rim(self,levels,m,origin=zero,steps=3):
        sections=[]
        for w,h,c,rr,z in levels:
            sections.append([cv(self.pt(V(origin)+V((x,y,z)))) for x,y in round8(w,h,c,rr,steps)])
        self.p.p.skin(sections,m,False)
    def inset(self,o,w,h,c,r,z,depth,b,m,steps=3):
        # Closed stepped pressure ring with mitred corners in the front face.
        c0=c-(2-sqrt(2))*b
        self.rim([(w,h,c,r,z-depth),(w,h,c,r,z-.0016),(w-.00165,h-.00165,c-.001,r,z),
                  (w-b+.0014,h-b+.0014,c0+.0009,r,z),(w-b,h-b,c0,r,z-.0014),
                  (w-b,h-b,c0,r,z-depth),(w,h,c,r,z-depth)],m,o,steps)
    def grip(self,points,t,m,n=14,r=.017):
        self.p.fillet([self.pt(a) for a in points],t,m,n,r)
    def line(self,points,t,m,n=10):
        self.p.line([self.pt(a) for a in points],t,m,n)
def finish(p):
    o=p.end();decks.append(o);return o
def pressure():
    p=Geo('CupolaBody')
    a=Bench(p,(0,LINER_Y,0))
    # Outside to inside through the glazing, retaining shoe and thermal break.
    # The shell extends past the field of view for the head-motion take.
    a.rim([(1.96,1.163,.211,.042,-.188),(1.96,1.163,.211,.042,.043),
           (.942,.486,.209,.039,.043),(.915,.458,.203,.038,.017),
           (.899,.438,.195,.035,.017),(.873,.414,.193,.031,.014),
           (.862,.403,.192,.029,-.004),(.862,.403,.192,.029,-.093),
           (1.211,.572,.063,.031,-.095),
           (1.211,.572,.063,.031,-.188),(1.96,1.163,.211,.042,-.188)],basalt)
    # Recess between the glazing seal and rectangular shade guides.
    # Each guide has room for the full bar outside the trim, even at
    # maximum excursion. Only the bearing tabs enter the rebates.
    for side in sides:
        a.block((1.148*side,0,-.136),(.018,1.062,.057),black,.003)
        for edge in sides:a.block((1.130*side,0,-.126+edge*.014),(.021,1.058,.006),gun,.0016)
    a.block((0,.539,-.139),(2.309,.028,.049),basalt,.004)
    a.block((0,-.540,-.139),(2.309,.03,.049),basalt,.004)
    a.rim([(.932,.476,.22,.032,.029),(.922,.466,.217,.032,.048),
           (.916,.460,.214,.032,.051),(.901,.445,.205,.031,.051),
           (.885,.429,.197,.031,.036),(.872,.416,.186,.030,.006),
           (.864,.408,.184,.029,.003)],black)
    a.inset(zero,.892,.433,.198,.031,.032,.066,.037,gasket,6)
    a.inset(zero,.851,.392,.175,.028,.024,.048,.010,gun,6)
    a.inset(zero,.845,.386,.177,.034,.018,.046,.040,nickel,6)
    a.inset(zero,.814,.351,.172,.031,.0168,.032,.0054,silver,6)
    a.inset(zero,.810,.347,.170,.030,.011,.027,.012,black,6)
    a.inset(zero,.801,.338,.166,.029,.002,.019,.0087,gun,6)
    a.inset(zero,.797,.334,.164,.028,-.012,.014,.008,gasket,6)
    # Inner metal return under the two laminates. Edges in this order
    # allow the chamfer to stay visible from the port side of the seat.
    a.rim([(.791,.328,.165,.031,-.025),(.817,.351,.174,.032,-.050),
           (.881,.385,.182,.032,-.087)],black,steps=5)
    for s in sides:
        for x in [-.537,0,.537]:a.screw((x,s*.365,.0182),.0063)
        for y in [-.109,.108]:a.screw((s*.828,y,.0182),.0065)
        for t in sides:
            a.screw((s*.727,t*.298,.0183),.00615)
            a.screw((s*.782,t*.243,.0183),.00615)
    # Narrow, irregular evacuation edge, kept physically below the two lands.
    vs=round8(.858,.399,.18,.031,7)
    samples=[]
    for i,v in enumerate(vs):
        delta=vs[(i+1)%len(vs)]-v
        count=max(1,math.ceil(delta.length/.0063))
        for j in range(count):samples.append(v+delta*(j/count))
    rings=[]
    for q in [-1,-.38,.47,1]:
        strip=[]
        for i,v in enumerate(samples):
            d=(samples[(i+1)%len(samples)]-samples[i-1]).normalized()
            r=q*.0068+RND.uniform(-.0008,.0008)
            strip.append(cv(a.pt((v.x-d.y*r,v.y+d.x*r,.0232+RND.uniform(-.0029,.0029)))))
        rings.append(strip)
    p.p.skin(rings,lineGold,False,False,True,True)
    return finish(p)
def cheeks():
    p=Geo('CupolaSills')
    a=Bench(p,(0,LINER_Y,0))
    for s in sides:
        def section(seq,z=.044,thickness=.036,colour=enamel):
            poly=[(u*s,v) for u,v in seq]
            if s==-1:poly.reverse()
            a.mill(poly,z,thickness,colour,.004)
        # side skins and landing pads for the two grab rails
        section([(.920,-.20),(1.084,-.20),(1.105,-.18),(1.105,.173),
                 (1.083,.195),(.922,.195),(.916,.182),(.916,-.187)])
        section([(.937,.205),(1.248,.205),(1.325,.23),(1.325,.664),(.504,.664),
                 (.504,.487),(.72,.487),(.746,.461),(.844,.364),(.922,.282),(.926,.252)])
        section([(.773,.471),(.907,.337),(.922,.337),(.922,.696),(.793,.696),(.766,.651),(.766,.495)],.071,.024,basalt)
        section([(.92,-.212),(1.247,-.212),(1.273,-.249),(1.273,-.641),(.566,-.641),
                 (.566,-.484),(.694,-.482),(.896,-.281),(.917,-.249)][::-1])
        section([(.792,-.379),(.903,-.268),(.956,-.268),(.956,-.461),(.802,-.461),(.792,-.445)][::-1],
                .074,.023,basalt)
        for x,y in [(.933,.176),(.931,-.179),(.815,.465),(.904,.376),(.775,-.45)]:a.screw((x*s,y,.063 if x>.925 else .085),.0055,True,False)
        a.inset((s*.977,-.364,0),.073,.065,.010,.004,.092,.025,.008,gun)
        a.block((s*.977,-.364,.085),(.135,.120,.012),black,.0041)
        for i in range(-5,6):
            a.block((s*.977,-.364+i*.009,.093),(.121,.004,.008),basalt,.0015,rx(-.451))
        for t in sides:
            a.disc((s*.925,t*.129,.078),.024,.029,nickel,20,.003)
            a.disc((s*.925,t*.129,.092),.017,.013,gun,20,.002)
            a.screw((s*.925,t*.143,.096),.0044)
        a.grip([(s*.925,-.129,.096),(s*.835,-.129,.144),
                (s*.835,.129,.144),(s*.925,.129,.096)],.0124,silver,20,.031)
        # Protective orange switch guards, black interrupter and ceramic corner.
        q=a.sub((.802*s,-.362,.053),rz(s*pi*.25))
        q.block(zero,(.075,.151,.033),gun,.0086)
        q.mill(plate(.043,.077,.019),.019,.019,bone,.0031)
        for t in sides:q.screw((0,.061*t,.029),.006)
        q.block((0,0,.036),(.043,.052,.022),black,.006)
        q.disc((0,0,.047),.013,.023,gun,16,.0019)
        q.block((0,.004,.060),(.036,.055,.018),warm,.005,rx(.23))
        q.block((0,.018,.071),(.023,.0028,.0014),paint,.00019,rx(.23))
        # A tightly clamped four-core loom. The service bend is visible from the seat.
        track=[(.866,.757),(.866,.454),(.873,.34),(.924,.232),(.966,.178),(.971,-.077),(.96,-.166)]
        for j in range(5):
            v=(j-2)*.0151
            a.grip([(s*(x+v),y,.097+.005*(j%2)+.002*(2-j)) for x,y in track],.00714,
                   [black,cable,brass,cable,cable][j],12,.069)
        for x,y,ang in [(.866,.403,0),(.878,.323,.30),(.930,.22,.56)]:
            q=a.sub((s*x,y,.095),rz(s*ang))
            q.block((0,0,.012),(.088,.027,.013),brass,.0023)
            for side in sides:
                q.block((side*.041,0,-.006),(.008,.026,.035),brass,.002)
                q.screw((side*.034,0,.019),.0045)
    for x in [-.52,0,.52]:
        a.block((x,.53,.035),(.512,.129,.041),enamel,.006)
        for t in sides:a.screw((x+t*.199,.481,.055),.007)
    return finish(p)
def canopy():
    p=Geo('CupolaHood')
    a=Bench(p,(-.023,.458,.084))
    a.mill(plate(.437,.058,.015),.012,.060,black,.006)
    a.inset(zero,.421,.058,.012,.005,.044,.021,.0105,tungsten)
    a.block((-.036,0,.034),(.684,.077,.009),night,.0042)
    for s in sides:
        a.disc((-.034+s*.318,0,.075),.027,.048,gun,24,.0015,X)
        a.disc((-.034+s*.320,0,.075),.019,.058,silver,24,.001,X)
        a.disc((-.034+s*.312,0,.075),.024,.003,brass,24,0,X)
        a.disc((-.034+s*.296,0,.075),.034,.020,nickel,28,.0025,X)
        a.block((-.034+s*.348,0,.054),(.026,.084,.086),basalt,.005)
        a.screw((-.034+s*.348,.032,.098),.0054)
        a.screw((-.034+s*.348,-.032,.098),.0054)
    a.block((.356,-.003,.042),(.094,.069,.062),basalt,.008)
    a.block((.332,-.012,.071),(.037,.036,.023),gun,.004)
    a.disc((.331,-.013,.079),.016,.016,silver,20,.002)
    a.block((.332,-.039,.110),(.029,.083,.015),tungsten,.005,rx(-.47)@rz(-.21))
    a.screw((.337,-.009,.097),.0051)
    a.block((.383,-.014,.081),(.029,.029,.013),black,.005)
    a.block((.383,-.014,.089),(.019,.019,.006),orangeLight,.0031)
    finish(p)
    p=Geo('CupolaRoller')
    a=Bench(p)
    a.disc(zero,.029,.573,silk,36,.0006,X)
    for s in sides:
        a.disc((s*.282,0,0),.0298,.007,gun,36,.0011,X)
        a.disc((s*.258,0,0),.0292,.0032,black,36,.0011,X)
        a.block((s*.276,0,.029),(.005,.021,.0012),bone,.0003)
    finish(p)
    p=Geo('CupolaBeam')
    a=Bench(p)
    a.block(zero,(2.257,.008,.010),gun,.0018)
    a.block((0,-.003,.005),(2.236,.0023,.002),nickel,.00047)
    for x in [-.63,-.305,0,.305,.63]:
        a.block((x,.0008,.006),(.039,.007,.003),black,.001)
        a.block((x,.0008,.008),(.025,.0015,.001),warm,0)
    return finish(p)
def dial(a,x,y,r):
    a.disc((x,y,.010),r*1.32,.013,gasket,32,.0017)
    a.disc((x,y,.014),r*1.228,.012,tungsten,32,.0014)
    a.disc((x,y,.016),r*1.079,.013,black,32,.0013)
    a.disc((x,y,.023),r*.649,.014,nickel,24,.0013)
    for j in range(23):
        theta=pi*(j-11)*.0636
        length=r*(.341 if j%5==1 else .169)
        position=V((x,y,.0098))+rz(theta)@V((0,1.423*r+length/2,0))
        a.block(position,(.00172,length,.00076),paint if j!=11 else warm,0,rz(theta))
def knob(name,r,h):
    p=Geo('Cupola'+name)
    a=Bench(p)
    p.lathe(zero,[(-.002,r*.89),(.001,r*.935),(.003,r*.993),(h-.003,r*.993),(h,r*.85)],gun,44)
    a.disc((0,0,h),r*.887,.004,silver,44,.0011)
    a.disc((0,0,h+.002),r*.762,.003,tungsten,36,.001)
    a.block((0,r*.798,h+.0036),(.0021,r*.204,.00079),paint,0)
    n=46 if r>.02 else 32
    for j in range(n):
        q=rz(tau*j/n)
        a.block(q@V((0,r,.5*h)),(.0011,.00138,h*.704),nickel,0,q@rz(pi/4))
    return finish(p)
def mfd(a,x,y,w,h):
    q=a.sub((x,y,0))
    q.mill(plate(w+.021,h+.021,.017),.009,.025,gasket,.004)
    q.inset(zero,w+.019,h+.019,.016,.005,.028,.022,.017,gun)
    q.inset(zero,w+.018,h+.018,.015,.005,.029,.006,.0115,nickel)
    q.inset(zero,w+.006,h+.006,.012,.004,.0277,.008,.0052,black)
    q.mill(plate(w+.0015,h+.0015,.009),.021,.004,glass,.00081)
    for s in sides:
        for t in sides:q.screw(((w+.0077)*s,(h+.0077)*t,.029),.0047)
    # Slotted heat-spreader, light on the active side of the display.
    q.block((.0,-h-.0148,.0291),(min(w,.267),.00127,.001),night,0)
def keys(a,s):
    # Four ceramic selectors on either side of the primary instrument.
    for i in range(4):
        q=a.sub((.267*s,.0465-i*.031,0))
        q.block((0,0,.013),(.031,.026,.009),night,.0034)
        q.block((0,0,.019),(.027,.021,.008),gun,.0024)
        q.block((0,0,.0235),(.023,.017,.0046),keycap if i!=1 else warm,.002)
        if i==1:q.block((0,.0008,.02591),(.018,.011,.00128),orangeLight,.00055)
    for i in range(5):
        x=s*(.253+.0483*i)
        q=a.sub((x,-.115,0))
        q.block((0,0,.008),(.041,.032,.014),black,.0049)
        q.block((0,0,.013),(.034,.029,.01),gun,.0041)
        q.block((0,0,.019),(.030,.025,.011),keycap if i!=4 else black,.0038)
        if i==4:q.block((0,0,.0241),(.021,.010,.003),tealLight,.0013)
        elif i==2:q.block((0,0,.0242),(.022,.012,.0028),orangeLight,.0013)
    q=a.sub((s*.541,-.122,.011))
    q.block((0,0,0),(.113,.044,.013),black,.0045)
    for i in range(-5,6):q.block((0,.00336*i,.007),(.100,.00172,.0013),basalt,0)
    for x in [.468,.612]:a.screw((s*x,-.119,.010),.0053)
    q=a.sub((s*.634,.066,.011))
    q.block(zero,(.045,.024,.008),night,.0035)
    q.block((0,0,.006),(.031,.014,.006),brass,.0025)
    q.block((0,0,.010),(.021,.009,.004),orangeLight,.0013)
def console():
    p=Geo('CupolaConsole')
    a=Bench(p,DESK,rx(PITCH))
    a.sub((0,-.088,0)).mill(plate(.838,.185,.034),-.126,.208,black,.013)
    a.block((0,.031,-.012),(1.64,.133,.021),gasket,.0045)
    a.block((0,-.038,-.012),(1.52,.254,.036),basalt,.009)
    a.mill(plate(.724,.092,.016),-.001,.019,graph,.004)
    a.block((0,-.204,-.008),(1.58,.108,.065),basalt,.012)
    a.block((0,-.157,.022),(1.485,.004,.004),nickel,.00071)
    a.block((0,.089,.009),(1.391,.010,.009),tungsten,.0011)
    for j in range(-3,4):a.screw((j*.171,.088,.015),.0031)
    q=a.sub((0,-.139,.012))
    q.mill(plate(.129,.031,.014),.009,.021,gun,.002)
    q.block((0,0,.022),(.179,.017,.008),tungsten,.0032)
    for s in sides:
        q.screw((s*.104,.011,.021),.0069)
        q.block((s*.091,0,.018),(.007,.021,.009),silver,.0017)
        a.screw((s*.172,-.122,.009),.0063)
        a.mill([(x+s*.586,y) for x,y in plate(.044,.085,.008)],.006,.005,basalt,.001)
        dial(a,s*.584,.027,.023)
        dial(a,s*.584,-.040,.0131)
        keys(a,s)
        a.block((s*.678,-.019,.002),(.065,.189,.019),enamel,.005)
        for t in sides:
            a.block((s*.685,-.035+t*.086,.017),(.039,.038,.025),tungsten,.005)
            a.disc((s*.685,-.035+t*.086,.030),.016,.007,gun,20,.002)
        a.grip([(s*.685,-.121,.030),(s*.685,-.121,.115),(s*.685,.051,.115),
                (s*.685,.051,.030)],.0129,silver,16,.028)
        for i in range(8):
            a.block((s*(.713+i*.009),0,.018),(.003,.148,.004),gun,.00072)
    for v in SCREENS:mfd(a,*v)
    finish(p)
    knob('Gain',.023,.024)
    knob('Trim',.0131,.018)
    for i,(x,y,w,h) in enumerate(SCREENS):
        name=['Energy','Orbit','Flight'][i]
        p=Geo('Cupola'+name)
        # The active faces use ray hits, no HTML overlay on the instruments.
        for u,v in plate(w,h,.009):
            p.p.v.append(cv((u,v,0)))
        p.p.face(range(8),glass)
        o=finish(p)
        uv=o.data.uv_layers.new(name='Active glass')
        for j,ll in enumerate(o.data.loops):
            u,v,_=B.transposed()@o.data.vertices[ll.vertex_index].co
            uv.data[j].uv=(u/(2*w)+.5,v/(2*h)+.5)
COCKPIT={
    'eye':EYE,'pitch':PITCH,'panel':DESK,
    'screens':SCREENS,'centres':{'CupolaRoller':[-.057,.458,.159],'CupolaBeam':[0,.595,-.126]},
    'knobs':{'CupolaGain':[.584,.027,.026],'CupolaTrim':[.584,-.040,.026]},
    'travel':.985,'glass':-.131,'face':.02312,'scale':.0012,'port':[.795,.332,.165,.028,LINER_Y,-.012]
}
pressure()
cheeks()
canopy()
console()
bpy.context.view_layer.update()
samples=int(os.environ.get('UMBRA_AO','14'))
if os.getenv('UMBRA_NATIVE_ONLY','0')!='1':
    for ob in decks:
        ob.data.calc_loop_triangles()
        print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
        if samples and len(ob.data.vertices)>8:vertex_shade(ob,samples)
    export('cupola',vertex_colors=bool(samples),texcoords=True)
(ROOT/'src'/'cupola-seat.js').write_text('// Generated by tools/cupola.py, metres in the Three.js camera frame.\nexport const seat='+json.dumps(COCKPIT,separators=(',',':'))+'\n')
if os.environ.get('UMBRA_SHOT','0')=='1':
    from cupola_take import make
    make(ROOT,decks,COCKPIT)
