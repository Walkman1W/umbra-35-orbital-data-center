"""UMBRA 35 · A/B crosslink terminal. Blender metres, built around the
intersection of the vertical bearing and the elevation trunnion.
All definitions use the right-handed ship terminal basis. +Z looks
away from the bow. Reference plate 30, see tools/cross-fit.mjs.
"""
import sys,os,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01   /   Gimbal library')
from flight_parts import *
studio=ROOT/'outputs'/'Studio'
cream=mat('Ceramic | zirconia','e3d9cb',.235,.344)
ivory=mat('Ceramic | pearl coat','f8f2ea',.208,.253)
metal=mat('Metal line | brushed magnesium','b2adac',.756,.268)
ti=mat('Titanium | champagne','d3bfab',.876,.229)
oxide=mat('Steel | black oxide','31323a',.833,.277)
iron=mat('Iron | gunmetal','4b5360',.803,.182)
grey=mat('Invar | gray','7c7f89',.761,.353)
seal=mat('Seal | carbon','171921',.131,.42)
void=mat('Vaned baffle | velvet','08070f',.072,.61)
ink=mat('Mark | carbon','100f19',.271,.481)
fiber=mat('Kapton | routed gold','e19327',.788,.261)
golden=mat('Harness | bronze overbraid','fb9f30',.846,.182)
coral=mat('Safety enamel | release','fb6816',.416,.284)
signal=mat('Marker | ready','4afade',.128,.18,5.8)
stripe=mat('Marker | ID','bbd9fb',.234,.309,1.78)
purple=mat('Filter | Nd','63268a',.786,.097)
glass=mat('Lens | crossed quarter wave','25133c',.902,.051)
tick=mat('Mark | calibration','f0eada',.157,.362)
TOP=-1.16;BOT=-1.921
FOOT=1.172;TABLE=1.046;JOINT=.354
OUTER=1.324;LIP=1.102;CAN=.882;GLASS=.64;DEPTH=.177
def ring(p,y,r,t,h,m,n=80):
    p.sleeve(Y*y,r,t,h,m,n,Y)
def disk(p,y,r,h,m,n=80,b=.003):
    p.drum(Y*y,r,h,m,n,Y,b)
def hexcap(p,v,d,r=.025,bezel=graph):
    p.drum(v,r,.31*r,bezel,12,d)
    p.drum(v+d*(.206*r),.772*r,.372*r,ti,12,d)
    p.drum(v+d*(.465*r),.488*r,.152*r,night,6,d)
def scallop(p):
    # Clear the three diagonal carbon stay tubes on each original aft bed.
    # In local Blender coordinates their centreline height is
    # -2.7817 + 0.8715 y. Allow 98 mm radius plus at least 14 mm.
    # Clip only the back of the fixed lower plinth. The encoder is round.
    for v in p.p.v:
        ycap=(v.z+2.629)/.872
        if v.y>ycap-.025:
            v.y=min(v.y,(ycap-.025)+.046*(v.y-ycap+.025))
    return p.end()
def seat(low):
    p=Geo('TangentFoot'+('Low' if low else ''))
    # The 0.6 mm interface foil on the original carbon seat is implicit.
    if low:
        disk(p,-1.7834,FOOT,.274,metal,28,.042)
        disk(p,-1.555,.941,.191,oxide,28,0)
        return scallop(p)
    disk(p,-1.8584,FOOT,.124,iron,92,.018)
    disk(p,-1.784,1.145,.121,seal)
    disk(p,-1.702,1.116,.189,metal,96,.021)
    ring(p,-1.824,1.154,.019,.071,graph)
    ring(p,-1.786,1.147,.009,.015,golden)
    ring(p,-1.645,1.113,.008,.019,ti)
    disk(p,-1.611,1.082,.019,grey)
    disk(p,-1.581,.968,.062,oxide)
    ring(p,-1.572,.97,.008,.042,iron)
    disk(p,-1.494,.903,.117,seal,93)
    disk(p,-1.461,.97,.034,iron)
    disk(p,-1.445,.67,.047,oxide)
    # Exposed encoder race, grounding jumpers and stationary keepers.
    ring(p,-1.509,.917,.021,.066,fiber,136)
    for j in range(216):
        r=ry(j*tau/216)
        p.box(r@V((0,-1.516,.94)),(.012,.037 if j%9 else .056,.016),golden if j%9 else ivory,0,r)
    for j in range(24):
        r=ry(tau*(j+.5)/24);v=r@V((0,-1.591,1.038))
        p.drum(v,.049,.025,iron,12,Y)
        p.drum(v+Y*.021,.032,.029,ti,6,Y,.003)
        p.drum(v+Y*.036,.016,.005,seal,6,Y)
        if j%2:continue
        p.box(r@V((0,-1.499,.959)),(.102,.118,.046),oxide,.009,r)
        hexcap(p,r@V((0,-1.509,.982)),r@Z,.021)
    for j in range(20):
        r=ry(tau*j/20)
        p.box(r@V((0,-1.859,1.164)),(.103,.082,.023),grey,.007,r)
        hexcap(p,r@V((0,-1.859,1.177)),r@Z,.025)
    return scallop(p)

def arm(p,s):
    # Three offset stages of a single tapered, machined fork.
    def loft(contour,m):
        rings=[]
        for y,x,h,w in contour:
            rings.append([cv((s*x+a,y,-b)) for a,b in plate(h,w,.024)])
        p.p.skin(rings,m)
    loft([(-1.413,.849,.073,.203),(-1.393,.852,.098,.229),
          (-1.243,.859,.098,.229),(-1.183,.892,.1,.229),
          (-.839,1.079,.1,.207),(-.79,1.096,.1,.203),
          (-.745,1.096,.1,.198),(-.152,1.096,.1,.198),(.082,1.096,.1,.228)],metal)
    # Recessed band follows the outer face around the knee.
    def sheet(path,w,x,m):
        rings=[]
        for y,u in path:
            rings.append([cv((s*(u+x)+a,y,-b)) for a,b in plate(.006,w,.003)])
        p.p.skin(rings,m)
    sheet([(-1.306,.955),(-1.247,.959),(-1.18,.995),(-.84,1.18),(-.792,1.197),
           (-.725,1.197),(-.23,1.197)],.157,0,silver)
    sheet([(-1.259,.956),(-1.17,.997),(-.842,1.18),(-.795,1.197)],.112,.009,ti)
    for y,x,z in [(-.832,1.179,.14),(-1.266,.959,.145),(-.32,1.193,.14)]:
        for k in sides:
            hexcap(p,V((s*(x+.004),y,k*z)),s*X,.024)
    p.box((s*.993,-1.316,0),(.054,.126,.346),iron,.014)
    for j in range(-3,4):p.box((s*1.02,-1.317,j*.039),(.006,.07,.011),seal)
    # Two instrument strips on each front edge, independent of sign.
    for k in sides:
        p.box((s*1.091,-.571,k*.197),(.112,.321,.012),oxide,.005)
        for j in range(7):
            p.box((s*1.093,-.7+j*.043,k*.204),(.06 if j%3==0 else .026,.005,.005),cream)
    # Pin diameter and rotational clearance are explicit. The rotating
    # shaft terminates before the inner face of the trunnion.
    for x,r,w,m,b in [(.988,.292,.044,iron,.009),(1.029,.327,.057,oxide,.009),
       (1.116,JOINT,.157,metal,.012),(1.194,.314,.021,ti,.006),
       (1.218,.279,.043,oxide,.006),(1.249,.209,.038,iron,.006),
       (1.275,.197,.024,grey,.005),(1.296,.18,.031,ti,.01),
       (1.31,.084,.02,oxide,.004),(OUTER-.006,.055,.012,metal,.004)]:
        p.drum(s*x*X,r,w,m,48,s*X,b)
    p.drum(s*(OUTER+.001)*X,.027,.006,seal,8,s*X)
    for i in range(12):
        rot=rx((i+.5)*tau/12)
        hexcap(p,s*X*1.199+rot@(Z*.295),s*X,.0135)
        p.drum(s*X*1.31+rot@(Z*.151),.007,.007,oxide,8,s*X)
    for j in range(6):
        q=rx(-.329-.062*j)
        p.box(s*X*1.116+q@(Z*.355),(.026,.021,.006),stripe,0,q)
    q=rx(-.216)
    p.drum(s*X*1.116+q@(Z*.354),.025,.012,iron,16,q@Z)
    p.drum(s*X*1.116+q@(Z*.362),.017,.007,signal,16,q@Z)
    p.box((s*1.116,-.03,.352),(.103,.042,.014),oxide,.004)
    for h in sides:p.bolt(V((s*1.116+.038*h,-.03,.359)),.009,Z,False)

def harness(p,s):
    # Wound conduits follow the fork only. Their rotary feedthrough ends
    # at the outer stator. No stretched geometry when the mirror tilts.
    def bez(a,b,c,d,steps):
        out=[]
        for i in range(steps):
            f=i/steps;u=1-f
            out.append(a*u**3+3*b*u*u*f+3*c*u*f*f+d*f**3)
        return out
    A=V((s*1.021,.31,-.136));U=V((s*1.021,-.212,.396))
    L=V((s*.41,-1.082,.733))
    path=bez(A,V((s*1.021,.559,.278)),V((s*1.021,.09,.396)),U,15)
    path+=bez(U,V((s*1.021,-.964,.393)),V((s*.868,-1.08,.713)),L,26)+[L]
    def guide(pt):return pt+V((-s*.038,-.012,-.065))
    p.line(path,.038,graph,12)
    p.line(list(map(guide,path)),.024,fiber,10)
    length=0;next_rib=0
    for a,b in zip(path,path[1:]):
        dim=(b-a).length;d=(b-a)/dim
        while next_rib<length+dim:
            x=a+(next_rib-length)*d
            p.drum(x,.043,.0085,seal,12,d)
            next_rib+=.0215
        length+=dim
    for j in [2,9,17,24,30,38]:
        x=path[j]
        d=(path[j+1]-path[j-1]).normalized()
        p.drum(x,.049,.062,ti,20,d,.004)
        p.drum(guide(x),.028,.051,copper,12,d)
        out=d.cross(X).normalized()
        if out.z<0:out=-out
        for k in sides:
            v=(out*.88+k*X*.475).normalized()
            p.drum(x+v*.049,.010,.003,seal,8,v)
    for a,b in [(path[1],path[0]),(path[-2],path[-1])]:
        d=(b-a).normalized()
        p.drum(b,.056,.085,iron,24,d,.004)
        p.drum(b-d*.046,.048,.034,golden,16,d)
    for y in [-.213,-.571]:
        p.box((s*1.047,y,.284),(.084,.055,.187),oxide,.009)
    p.box((s*.371,-1.118,.73),(.138,.168,.169),iron,.02)
    p.bolt(V((s*.368,-1.074,.818)),.021)
def yoke(low):
    p=Geo('TangentFork'+('Low' if low else ''))
    if low:
        disk(p,-1.288,TABLE,.253,metal,28,.026)
        for s in sides:
            p.drum(s*1.147*X,.321,.331,metal,22,s*X)
            p.box((s*1.068,-.657,0),(.194,1.26,.348),silver)
            p.drum(s*1.29*X,.223,.054,graph,20,s*X)
        return p.end()
    disk(p,-1.308,1.012,.226,iron,84,.015)
    disk(p,-1.284,TABLE,.203,metal,96,.014)
    ring(p,-1.202,1.043,.007,.015,ti)
    disk(p,-1.18,.961,.032,oxide)
    ring(p,-1.181,.976,.012,.021,iron)
    disk(p,-1.162,.846,.036,grey)
    disk(p,-1.145,.783,.047,oxide)
    for j in range(20):
        q=ry(j*tau/20)
        if abs(cos(j*tau/20))<.26:continue
        x=q@V((0,-1.279,TABLE))
        p.drum(x,.049,.018,iron,16,q@Z,.004)
        hexcap(p,x+.011*(q@Z),q@Z,.035)
        p.bolt(q@V((0,-1.182,.996)),.015,Y)
    for s in sides:
        arm(p,s);harness(p,s)
    return p.end()

def ceramic(p,i,j,z,h,tone):
    # Individual ceramic sectors. Smooth shoulders follow the metal
    # barrel. The neighbouring service slots remain actual open seams.
    a=i*tau/12+.004
    b=(i+1)*tau/12-.004
    def row(phi):
        return [(z-h/2,.813),(z-h/2+.005,.818),(z-h/2+.009,.843),
                (z-h/2+.015,.85),(z+h/2-.015,.85),(z+h/2-.009,.843),
                (z+h/2-.005,.818),(z+h/2,.813)]
    rings=[]
    for k in range(9):
        t=a+(b-a)*k/8
        rings.append([cv((r*cos(t),r*sin(t),zz)) for zz,r in reversed(row(t))])
    p.p.skin(rings,tone,True,True)
    for v in [.027,.973]:
        phi=a+(b-a)*v
        q=rz(phi);d=q@X
        p.drum(.85*d+(z+(-1 if i%2 else 1)*(h/2-.031))*Z,.009,.005,iron,8,d)
def can(low):
    p=Geo('TangentScope'+('Low' if low else ''))
    if low:
        p.drum(Z*.021,.847,1.724,cream,28,Z,.041)
        p.sleeve(Z*.907,.813,.064,.335,oxide,28,Z)
        for pos in [-.711,.094,.561]:p.sleeve(Z*pos,.838,.024,.047,iron,28,Z)
        p.drum(-Z*.885,.712,.116,oxide,20)
        p.drum(O,.227,1.924,grey,14,X)
        return p.end()
    # Damped optical bench and thermal shield. The front cavity is open
    # all the way from the retaining ring to the centre of the glass.
    p.drum(-Z*.072,.82,1.694,iron,72,Z,.02)
    p.drum(-Z*.857,.81,.169,graph,72,Z,.01)
    p.drum(-Z*.941,.705,.054,grey,72,Z,.007)
    p.drum(-Z*.978,.65,.046,oxide,72,Z,.008)
    p.drum(-Z*1.003,.486,.035,metal,56,Z,.011)
    p.drum(-Z*1.028,.451,.022,seal,56,Z,.008)
    for i in range(12):
        for j,(z,h) in enumerate([(-.39,.492),(.221,.702)]):
            ceramic(p,i,j,z,h,cream if (2*i+j)%7 else ivory)
        q=rz(i*tau/12)
        hexcap(p,q@V((.606,0,-1)), -Z,.026)
        p.box(q@V((.549,0,-1.003)),(.062,.119,.025),iron,.006,q)
        if i%3==1:
            p.box(q@V((.561,0,-1.026)),(.04,.083,.024),coral,.008,q)
    for j in range(-8,9):
        w=math.sqrt(.41**2-(j*.047)**2)
        p.box((0,j*.047,-1.06),(2*w,.013,.07),iron,.004)
    for z,r,t,h,m in [(-.762,.825,.024,.044,ti),(-.657,.838,.029,.048,oxide),
                       (-.622,.85,.013,.021,ti),(-.144,.851,.016,.037,iron),
                       (-.123,.852,.012,.019,metal),(.571,.847,.023,.041,oxide),
                       (.603,.852,.017,.021,ti),(.644,.838,.017,.018,coral),
                       (.734,.849,.027,.101,iron)]:
        p.sleeve(Z*z,r,t,h,m,84)
    # Radiator ribs on the service end, and two machined side shoes,
    # rotating with the cold end. Feed photons through the axial bore.
    for s in sides:
        p.box((s*.829,0,-.612),(.097,.656,.408),night,.026)
        for j in range(12):
            p.box((s*.89,0,-.792+j*.032),(.078,.586,.013),oxide,.005)
        p.shield(plate(.382,.384,.065),.851,.109,seal,O,ry(s*pi/2),.015)
        p.shield(plate(.356,.356,.052),.904,.039,grey,O,ry(s*pi/2),.009)
        for y in sides:
            for z in sides:
                hexcap(p,(s*.926*X+y*.298*Y+z*.297*Z),s*X,.024)
        for x,r,w,m in [(.933,.337,.028,iron),(.95,.297,.016,metal),(.959,.241,.009,seal)]:
            p.drum(s*x*X,r,w,m,48,s*X,.003)
    for j in range(12):
        q=rz((j+.5)*tau/12)
        for x,w in [(-.634,.048),(.575,.052)]:
            p.box(q@V((.866,0,x)),(.017,.084,w),iron,.004,q)
            p.bolt(q@V((.878,0,x)),.012,q@X)
    # Blackened foretube and knife-edge stops. Keep every vane outside
    # the nominal entrance pupil. Oblique vignetting is geometric.
    p.lathe(O,[(.629,.799),(.704,.863),(.752,.878),(1.08,CAN),(LIP,.866),
               (LIP,.81),(1.088,.796),(.917,.684),(.856,.646),(.75,.646),(.629,.799)],oxide,112,Z,False)
    p.lathe(O,[(.783,.678),(.927,.676),(1.096,.779),(1.098,.808),
               (.997,.743),(.863,.691),(.783,.678)],void,96,Z,False)
    for i in range(9):
        z=.919+.01875*i
        r=.651+.0147*i
        p.lathe(O,[(z-.012,r+.042),(z,r),(z+.008,r+.018),(z+.009,r+.044)],seal if i%3==0 else void,96,Z,False)
    for z,r,w,h,m in [(.918,.648,.012,.017,purple),(.879,.645,.014,.036,ink),
        (.752,.864,.017,.035,metal),(.77,.875,.012,.017,golden),
        (1.061,.88,.009,.027,iron),(LIP-.005,.848,.016,.017,grey)]:
        p.sleeve(Z*z,r,w,h,m,96)
    for i in range(16):
        q=rz((i+.25)*tau/16)
        p.drum(q@V((.841,0,LIP+.004)),.012,.006,night,8)
        if i%4==0:
            p.box(q@V((.876,0,.89)),(.045,.169,.19),iron,.015,q)
            p.box(q@V((.896,0,.92)),(.031,.148,.136),metal,.009,q)
            for k in sides:
                p.box(q@V((.921,k*.079,.961)),(.047,.029,.138),coral,.006,q)
                p.drum(q@V((.915,k*.096,.945)),.016,.011,ink,8,q@(Y*k))
            p.box(q@V((.932,0,1.016)),(.035,.17,.034),coral,.005,q)
            p.box(q@V((.924,0,.918)),(.025,.081,.052),oxide,.005,q)
        else:
            p.box(q@V((.881,0,.733)),(.022,.078,.131),iron,.005,q)
            for j in sides:p.bolt(q@V((.896,0,.733+.036*j)),.013,q@X)
    return p.end()
def optical():
    p=Geo('TangentGlass')
    # Spherical cap. R = (a² + h²) / 2h.
    a=GLASS;h=.117;R=(a*a+h*h)/(2*h)
    profile=[(.866,a-.01),(.921,a)]
    for j in range(29):
        u=a*(28-j)/28+.00001
        profile.append((LIP-DEPTH+h-R+sqrt(R*R-u*u),u))
    p.lathe(O,profile,glass,112,Z,True)
    return p.end()
parts=[seat(False),yoke(False),can(False),optical()]
coarse=[seat(True),yoke(True),can(True)]
bpy.context.view_layer.update()
spp=int(os.getenv('UMBRA_CROSS_AO','16'))
if spp:
    for ob in parts[:-1]:vertex_shade(ob,spp)
for ob in parts+coarse:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
if os.getenv('UMBRA_CROSS_EXPORT','1')=='1':
    export('crosslink',vertex_colors=True)
if os.getenv('UMBRA_CROSS_DRAFT'):
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'work'/'cross-geometry.blend'),compress=True)
else:
    from terminal_take import shoot
    shoot(ROOT,parts,coarse)
