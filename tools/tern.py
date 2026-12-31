"""TERN / 35, metric cargo craft for UMBRA. Start a clean Blender process.
Local origin at the REAL mating plane, +Z aft. The nominal 60 m launch
datum is 0.635 m behind it. Keep the six existing LIMEN contact faces.
The game instantiates these prototypes in flight and at the launch site.
"""
import sys,os,math,random,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  Tern hardware')
from flight_parts import *
import insulation

white=mat('Ceramic | pearl enamel','e6e1d7',.23,.385)
ivory=mat('Ceramic | chalk white','d9d4c9',.228,.397)
stone=mat('Ceramic | repair tile','c3bfb8',.289,.378)
grey=mat('Ceramic | narrow band','a9a6a1',.341,.372)
rust=mat('Mark | vermilion','eb5e16',.27,.368)
ink=mat('Mark | charcoal','211f20',.084,.487)
amber=mat('Mark | yellow ochre','fb9d10',.314,.393)
graph=mat('Black oxided vent','18181c',.581,.417)
rubber=mat('Gasket | Viton','0d0c10',.18,.456)
black=mat('Fastener | black','27282c',.695,.276)
plume=mat('Bore | exhaust','0b0a0b',.18,.543)
iron=mat('Metal line | grey iron','5c5c5d',.76,.34)
lead=mat('Metal line | casing','47474d',.65,.339)
gun=mat('Metal line | pod graphite','343437',.565,.348)
nickel=mat('Metal line | matte nickel','98938b',.88,.258)
silver=mat('Metal line | titanium','c6c4c2',.91,.229)
satin=mat('Metal line | satin','858289',.69,.337)
polish=mat('Metal line | polished lip','dddde5',.946,.147)
oxide=mat('Metal line | heat blue','494962',.829,.208)
ochre=mat('Metal line | thermal tint','ac7653',.873,.253)
foil=mat('MLI | aluminised polyimide · Tern','db902c',.954,.172)
chart='TERN · Seven gores'
foil2=mat('Kapton | bonded edge','ac5913',.815,.326)
orange=mat('Metal line | copper bus','c46836',.817,.281)
tube=mat('Metal line | nickel tube','b7ae9e',.887,.246)
blue=mat('Marker | Tern position','90ceff',.125,.232,6.4)
pilot=mat('Work light | coupling','f8cf8d',.191,.283,2.6)
glass=mat('Lens | deep optical','090c1f',.652,.097)
anti=mat('Lens | antireflection','1a1845',.729,.131)
glint=mat('Lens | violet flare','614695',.52,.151,.47)
rf=3.437
rad=pi/180
def polar(r,a,z,t=0):
    return rz(a)@V((r,t,z))
def ring(p,r1,r2,low,high,m,n=64,b=0):
    q=min(b,(high-low)*.43,(r2-r1)*.42)
    pts=[(low,r2),(high,r2),(high,r1),(low,r1),(low,r2)]
    if q:
        pts=[(low,r2-q),(low+q,r2),(high-q,r2),(high,r2-q),(high,r1),(low,r1),(low,r2-q)]
    p.lathe(O,pts,m,n,Z,False)
def section(p,r1,r2,t,u,a,w,m,n=7):
    p.p.skin([[cv(polar(r,a+w*(i/n-.5),z)) for r,z in [(r1,t),(r1,u),(r2,u),(r2,t)]] for i in range(n+1)],m)
def sleeve(p,z,r,h,t,m,segments=64):
    ring(p,r-t,r,z-h*.5,z+h*.5,m,segments)
def tangent(p,at,u,v,d,w,h,e,m,k=.01):
    # In a door's plane, increasing u points forward, v towards the next
    # circumferential segment. In particular u is the reading direction.
    axis=rz(at)
    p.box(axis@V((d,v,-u)),(e,h,w),m,k,axis)
def faceplate(p,a,z,r,w,h,cut,m,edge=.009):
    if m==graph:
        p.shield(plate(w,h,cut),0,.054,m,polar(r-.027,a,z),rz(a)@ry(pi/2),edge)
        return
    # The full front face is 2.5 m across. An eight-vertex fan would
    # interpolate the occlusion of recessed corner bolts through the
    # centre and even into an opposing corner. Give the wide flats their
    # own coplanar samples without baking the moving sun into the enamel.
    mat=rz(a)@ry(pi/2)
    rings=[]
    for depth,inset in [(-.054,edge),(-.054+edge,0),(-edge,0),(0,edge),(0,.052),(0,.135),(0,.245)]:
        u,v=w-inset,h-inset
        clip=max(.056,cut-.586*inset)
        cap=plate(u,v,clip)
        pts=[]
        for i,p0 in enumerate(cap):
            p1=cap[(i+1)%len(cap)]
            steps=(6 if i in (0,4) else 4 if i in (2,6) else 1)
            for j in range(steps):
                x,y=V(p0).lerp(V(p1),j/steps)
                pts.append(cv(polar(r+depth,a,z)+mat@V((x,y,0))))
        rings.append(pts)
    p.p.skin(rings,m)
def wedge(p,a,z,r,t,h,poly,m):
    # A filled stencil stroke, also handles re-entrant corners.
    if sum(x*v-y*u for (x,y),(u,v) in zip(poly,poly[1:]+poly[:1]))<0:poly=list(reversed(poly))
    p.p.skin([[cv(polar(d,a,z-u,v)) for u,v in poly] for d in (r+t,r+t+h)],m)
def body():
    p=Geo('TernBody')
    # The graphite liner is continuous below individual removable doors.
    p.drum((0,0,7.84),2.946,10.56,lead,64)
    for i,z in enumerate([4.575,8.095,11.615]):
        p.lathe((0,0,z),[(-1.519,3.095),(-1.39,3.326),(-1.28,3.372),(1.24,3.372),(1.359,3.313),(1.506,3.105)],graph,52)
        for q in sides:
            sleeve(p,z+q*1.292,3.451,.111,.13,satin,64)
            sleeve(p,z+q*1.333,3.461,.024,.037,polish,64)
            sleeve(p,z+q*1.396,3.394,.076,.096,gun,64)
            sleeve(p,z+q*1.413,3.402,.023,.033,iron,64)
    # Keep the guidance stripe continuous around the middle bay.
    for i in range(4):
        a=i*pi/2+pi/4
        for n in range(3):
            x=.689+n*.15
            wedge(p,a,8.095,rf,.004,.003,[(x+i,j) for i,j in [(0,.086),(.077,.086),(.153,0),(.077,-.086),(0,-.086),(.075,0)]],amber)
        for j in (-1,0,1):
            h=.806 if not j else .629
            tangent(p,a+j*25*rad,-8.095-.874,0,rf+.005,.138,h*2,.005,rust,.0012)
    return p.end()
def door():
    p=Geo('TernDoor')
    for j in (-1,0,1):
        a=j*25*rad
        v=.811 if not j else .637
        faceplate(p,a,0,rf-.032,1.283,v+.028,.156,graph)
        faceplate(p,a,0,rf,1.263,v,.189,white if not j else ivory)
        # Flush rebates, replaceable shoulders and exposed corner screws.
        for s in sides:
            for k in sides:
                tip=[(s*1.052,k*v),(s*1.263,k*(v-.211)),(s*1.263,k*(v-.195)),(s*1.068,k*v)]
                wedge(p,a,0,rf,.001,.0016,tip,iron)
                tangent(p,a,1.026*s,(v-.089)*k,rf+.002,.101,.101,.01,satin,.003)
                bolt=polar(rf+.015,a,-1.026*s,(v-.089)*k)
                p.bolt(bolt,.034,rz(a)@X)
                p.drum(bolt+.008*(rz(a)@X),.014,.005,ink,6,rz(a)@X)
            # The seam behind the rim is deliberately dark.
            tangent(p,a,1.296*s,0,rf-.023,.042,2*v-.235,.026,stone,.006)
        if j:
            v0=j*.481
            tangent(p,a,0,v0,rf+.009,1.164,.13,.026,iron,.009)
            tangent(p,a,0,v0,rf+.027,1.096,.084,.018,graph,.007)
            tangent(p,a,.041,v0,rf+.038,.693,.051,.023,satin,.005)
            for s in sides:
                p.bolt(polar(rf+.032,a,s*.505,v0),.026,rz(a)@X)
            # L-shaped corner service tile lines.
            for s in sides:
                tangent(p,a,s*.876,j*.412,rf+.003,.008,.431,.004,satin,0)
                tangent(p,a,s*1.067,j*.198,rf+.003,.387,.008,.004,satin,0)
        else:
            for s in sides:
                v0=s*.772
                mat=rz(a)@ry(pi/2)
                for w,h,dr,material in [(.248,.079,.014,iron),(.231,.066,.023,rubber),(.178,.033,.031,lead)]:
                    p.shield(plate(w,h,min(h*.43,.023)),0,.014,material,polar(rf+dr,a,0,v0),mat,.003)
                tangent(p,a,0,v0-s*.016,rf+.043,.356,.015,.009,nickel,.003)
        # The fine engraving is geometry, not a compressed image decal.
        for k in range(5):
            tangent(p,a,-.737+.027*k,-v+.132,rf+.003,.013,.035+.009*(k%2),.003,grey,0)
    return p.end()
def inscription():
    p=Geo('TernIndex')
    # Purpose-drawn 35. All strokes form closed solids just above the shell.
    three=[(-.265,.338),(-.265,.443),(-.159,.558),(.166,.558),(.272,.443),(.272,.091),(.193,.015),(.272,-.062),(.272,-.436),(.163,-.554),(-.162,-.554),(-.265,-.445),(-.265,-.296),(-.112,-.296),(-.112,-.345),(-.062,-.395),(.071,-.395),(.108,-.353),(.108,-.135),(.062,-.082),(-.079,-.082),(-.079,.085),(.058,.085),(.108,.143),(.108,.345),(.067,.389),(-.075,.389),(-.112,.347),(-.112,.293),(-.265,.293)]
    five=[(-.251,.558),(.26,.558),(.26,.388),(-.098,.388),(-.098,.13),(.159,.13),(.274,.011),(.274,-.441),(.161,-.554),(-.156,-.554),(-.267,-.445),(-.267,-.301),(-.102,-.301),(-.102,-.347),(-.062,-.392),(.058,-.392),(.11,-.344),(.11,-.083),(.066,-.035),(-.251,-.035)]
    for n,ch in enumerate([three,five]):
        wedge(p,0,0,rf,.004,.003,[(x+.589*(n-.5),y) for x,y in ch],ink)
    return p.end()
def blanket():
    p=Geo('TernQuilt')
    # Wrapped gold laminate with diagonal folds between real seams.
    rnd=random.Random(35844)
    N=224
    band=[]
    for j in range(14):
        k=j/13
        z=-.385+.77*k
        row=[]
        for i in range(N):
            a=tau*i/N
            wrinkle=(.028*sin(29*a+3.4*k)+.019*cos(76*a-5.38*k)+
               .038*abs(cos(21*a-2.9*k+1.31*cos(7*a+4*k)))+rnd.uniform(-.009,.009))
            radius=3.217+.092*math.sin(k*pi)+wrinkle*(.1+.9*math.sin(k*pi))
            row.append(cv(polar(radius,a,z+rnd.uniform(-.022,.022)*math.sin(k*pi))))
        band.append(row)
    # Seven gores. The chart seam is split per face at the shared
    # vertex, so it never interpolates from the top to the bottom row.
    uvs={}
    for j in range(13):
        for i in range(N):
            v=(i%32)/32
            b=1-j/13
            a=1-(j+1)/13
            n=2*(N*j+i)
            uvs[n]=((b,v),(b,v+1/32),(a,v+1/32))
            uvs[n+1]=((b,v),(a,v+1/32),(a,v))
    p.p.skin(band,foil,False,wrinkle=True)
    for s in sides:
        for j in range(3):
            sleeve(p,(.398-.042*j)*s,3.264+j*.033,.032,.077,foil2 if j!=1 else iron,80)
        sleeve(p,.318*s,3.305,.041,.063,black,64)
        for j in range(16):
            a=tau*j/16
            p.box(polar(3.321,a,.316*s),(.069,.096,.112),silver,.008,rz(a))
    ob=p.end()
    insulation.unfold(ob.data,uvs,chart)
    return ob
def spine():
    p=Geo('TernRail')
    # Recessed trench and twin load paths between the thruster blocks.
    p.box((3.363,0,8.094),(.193,1.047,9.91),gun,.055)
    for s in sides:
        v=s*.479
        p.box((3.491,v,8.094),(.097,.061,9.875),graph,.014)
        p.box((3.545,v,8.094),(.026,.057,9.858),nickel,.006)
        for k in range(5):
            p.box((3.545,v,6.031+k*1.05),(.073,.102,.184),iron,.012)
        # Clamps, silver feed lines and a continuous copper return path.
        q=s*.31
        p.line([(3.512,.19*s,4.92),(3.572,q,5.46),(3.572,q,10.768),(3.517,.19*s,11.185)],.031,silver,9)
        p.fillet([(3.538,.386*s,5.218),(3.641,.386*s,5.534),
          (3.641,.386*s,6.911),(3.641,.192*s,7.079),(3.641,.192*s,9.108),
          (3.641,.386*s,9.307),(3.641,.386*s,10.645),(3.538,.386*s,11.04)],.032,orange,10,.085)
        for k in [5.61,6.293,7.177,8.112,9.007,9.922,10.612]:
            p.drum((3.568,q,k),.051,.111,black,10)
            p.drum((3.568,q,k+.049),.048,.018,nickel,10)
    for j in range(3):
        v=(j-1)*.083
        p.fillet([(3.448,v,5.065),(3.59,v,5.486),(3.566,v,7.238),
                   (3.534,v,8.388),(3.554,v,10.813),(3.448,v,11.116)],.033,rubber,8)
    for j,z in enumerate([6.169,8.095,10.02]):
        # A small accumulator has two lugs, rounded ends and a check valve.
        p.drum((3.689,0,z),.142,1.162,tube,20,Z,.036)
        for s in sides:
            p.drum((3.689,0,z+.573*s),.146,.111,iron,18,Z,.02)
            p.drum((3.689,0,z+.588*s),.148,.038,polish,18)
            p.drum((3.689,0,z+.647*s),.066,.127,orange,8)
            p.box((3.561,0,z+.446*s),(.194,.382,.132),black,.026)
            p.drum((3.689,0,z+.437*s),.154,.071,lead,16)
        if j!=1:
            t=.288 if not j else -.29
            p.box((3.712,-t,z),(.217,.242,.398),satin,.019)
            p.box((3.83,-t,z),(.026,.22,.367),iron,.006)
            for d in [-.118,.118]:
                p.bolt((3.854,-t,z+d),.019,X)
    for j,z in enumerate([6.335,9.855]):
        # The slanted bridles and hinge housings arch over the service bay.
        a=.51 if j==0 else -.51
        mat=rx(a)
        p.box((3.883,0,z),(.064,1.214,.116),satin,.015,mat)
        p.box((3.919,0,z),(.011,.875,.046),black,.002,mat)
        for s in sides:
            end=V((3.883,0,z))+mat@V((0,.548*s,0))
            p.box(end-.134*X,(.34,.151,.222),iron,.036,mat)
            p.drum(end,.082,.228,lead,16,mat@Z)
            p.drum(end,.05,.249,polish,12,mat@Z)
            p.bolt(end+.057*X,.026,X)
    return p.end()

def bell(p,q,v,r,l,n):
    # q is the nozzle rim. Preserve a hollow cylinder down to the throat.
    q=V(q);v=V(v)
    profile=[(-l,.61*r),(-.91*l,.617*r),(-.73*l,.714*r),
             (-.47*l,.927*r),(-l*.2,r),(-.023,r),(0,r*.977),
             (0,r*.891),(-l*.246,r*.871),(-l*.72,.528*r),(-l,.368*r)]
    p.lathe(q,profile,iron,n,v,False)
    p.lathe(q,[(-.103*l,1.012*r),(-l*.064,1.014*r),(0,.978*r)],nickel,n,v,False)
    for start,end,radial,mat in [(.11,.167,1.004,oxide),(.18,.246,1.001,ochre),
             (.335,.386,.993,oxide),(.547,.618,.921,ochre),(.75,.844,.785,silver)]:
        p.lathe(q,[(-l*end,radial*r),(-l*start,radial*r),(-l*start,(radial-.044)*r),
                   (-l*end,(radial-.044)*r),(-l*end,radial*r)],mat,n,v,False)
    # Dark second skin hides the underside of the outer bands.
    p.lathe(q,[(-.001,.888*r),(-.257*l,.857*r),(-.534*l,.659*r),(-.815*l,.412*r)],plume,n,v,False)
    p.drum(q-v*l*.83,.432*r,.037,rubber,n,v)
def pod(which,sign):
    p=Geo('Tern'+which)
    # One radial and two axial jets. Four units form a complete belt.
    p.box((3.522,0,0),(.574,.897,1.728),lead,.078)
    p.box((3.644,0,0),(.296,1.049,1.64),iron,.081)
    p.box((3.953,0,-.06*sign),(.902,1.214,1.613),gun,.155)
    p.box((4.017,0,.627*sign),(.863,1.271,.404),graph,.138)
    p.box((4.084,0,-.667*sign),(.719,1.18,.366),black,.129)
    p.box((4.064,0,.071),(.768,1.244,.914),lead,.105)
    p.box((4.441,0,.145),(.079,.936,.694),gun,.048)
    p.box((4.47,0,-.342),(.042,.741,.245),iron,.025)
    for s in sides:
        d=V((4.022,s*.286,sign*1.25))
        p.drum(d-Z*sign*.473,.284,.222,lead,20,Z,.014)
        p.drum(d-Z*sign*.412,.278,.119,graph,20,Z)
        bell(p,d,Z*sign,.248,.486,24)
        p.box((4.043,.614*s,.052),(.49,.057,.805),gun,.026)
        for u in [-.244,.217]:
            for v in [-.171,.171]:
                p.bolt((4.043+v,.652*s,u),.023,Y*s)
        # Paired blue navigation lights, each recessed under its own visor.
        for k in range(2):
            v=V((4.291,.583*s,-.249+k*.129))
            lens=V((.53,s*.848,0)).normalized()
            p.drum(v,.058,.132,black,12,lens,.012)
            p.drum(v+lens*.068,.04,.025,nickel,12,lens)
            p.drum(v+lens*.084,.029,.023,blue,16,lens,.005)
        for h in [-.516,.514]:
            p.box((3.821,.54*s,h),(.263,.171,.131),iron,.019)
    # The side nozzle remains exactly on h−.171 for both belts.
    v=V((4.615,0,.171))
    p.drum(v-.181*X,.268,.122,black,20,X,.009)
    bell(p,v,X,.208,.191,20)
    p.drum((4.495,0,-.322),.087,.053,graph,16,X)
    p.drum((4.536,0,-.322),.056,.035,blue,16,X,.008)
    return p.end()

def nose():
    p=Geo('TernShoulder')
    # The passive ring itself is shared with Limen. Leave the three
    # guide slots clear before transitioning to the conical bulkhead.
    p.drum((0,0,.946),1.73,.617,lead,60)
    p.drum((0,0,1.381),2.32,.661,iron,48)
    sleeve(p,.782,1.859,.231,.186,black)
    sleeve(p,.875,2.237,.087,.516,satin)
    sleeve(p,.941,2.313,.117,.419,polish)
    sleeve(p,1.041,2.424,.159,.361,graph)
    p.lathe(O,[(1.103,2.304),(1.291,2.449),(1.961,2.724),(2.416,3.076),(2.978,3.206),(3.296,3.142)],iron,48)
    # Armour is cut into sixteen removable curved blocks with narrow steps.
    for j in range(16):
        a=j*tau/16
        prof=[(2.278,1.071),(2.278,1.464),(3.023,3.213),(3.307,3.238),
              (3.363,3.14),(3.427,2.671),(3.408,2.531),(3.283,2.37),
              (2.912,1.936),(2.724,1.368),(2.544,1.082),(2.521,1.051),(2.329,1.051)]
        p.p.skin([[cv(polar(r,a+.385*(i/8-.5),h)) for r,h in prof] for i in range(9)],ivory if j%2 else white)
        section(p,2.328,2.477,.998,1.064,a,.381,lead,5)
        if j%4:
            p.drum(polar(2.421,a,1.002),.045,.021,black,10,Z)
            p.drum(polar(2.421,a,.992),.025,.011,polish,6,Z)
            for s0 in sides:
                p.drum(polar(2.481,a+.133*s0,1.046),.027,.017,gun,8)
                p.drum(polar(2.481,a+.133*s0,1.032),.013,.019,silver,6)
            p.box(polar(3.409,a,2.809),(.023,.562,.192),iron,.009,rz(a))
            p.box(polar(3.423,a,2.811),(.019,.512,.145),graph,.006,rz(a))
            p.box(polar(3.441,a,2.82),(.037,.392,.052),nickel,.012,rz(a))
        for s in sides:
            p.bolt(polar(3.413,a+.157*s,2.712),.025,polar(1,a+.157*s,0))
    # Raised gold navigation marks are at the crown's actual three bearings.
    for j in range(3):
        a=pi/6+j*tau/3
        section(p,2.314,2.465,.956,1.01,a,.084,amber,4)
        p.box(polar(2.401,a,.95),(.036,.152,.014),ink,.002,rz(a))
    # Connecting skin between the launch datum and the passive port.
    for j in range(12):
        a=pi*j/6
        p.box(polar(1.707,a,.579),(.168,.235,.247),lead,.018,rz(a))
    return p.end()
def hatch():
    p=Geo('TernHatch')
    p.drum((0,0,.672),1.31,.157,gun,64,Z,.009)
    sleeve(p,.573,1.202,.076,.135,iron)
    sleeve(p,.548,1.101,.067,.046,nickel)
    sleeve(p,.555,1.049,.077,.064,rubber)
    p.drum((0,0,.562),.991,.083,lead,40,Z,.023)
    p.drum((0,0,.519),.911,.038,gun,40,Z,.012)
    for j in range(6):
        a=j*pi/3
        p.box(polar(.941,a,.508),(.202,.135,.039),iron,.014,rz(a))
        p.drum(polar(.943,a,.482),.043,.019,ink,8,Z)
        p.drum(polar(.943,a,.473),.02,.011,satin,6,Z)
        for k in [1,2,3]:
            v=a+k*pi/12
            p.drum(polar(1.135,v,.527),.019,.022,black,6,Z)
    p.box((0,.126,.495),(.346,.041,.02),satin,.009)
    for k in range(3):
        p.box((0,.026-.066*k,.491),(.251 if k else .361,.022,.023),iron,.006)
    return p.end()
def eye():
    p=Geo('TernEye')
    # Axis runs parallel to the centreline. An inset optical bench
    # leaves a quiet field around the front pupil and its focus carriage.
    p.face([(.00,.257),(.038,.314),(.254,.367),(.592,.408),(.82,.387)],.46,white)
    p.face([(-.018,.249),(.007,.282),(.091,.291)],.485,iron)
    p.face([(-.029,.235),(-.014,.247)],.49,graph)
    for z,r,h,m in [(-.046,.213,.06,black),(-.073,.202,.025,silver),(-.093,.188,.024,graph)]:
        sleeve(p,z,r,h,.026,m,32)
    for j in range(4):
        a=j*pi*.5+.785
        p.drum(polar(.235,a,-.034),.012,.013,silver,8)
    return p.end()
def pupil():
    p=Geo('TernGlass')
    p.drum((0,0,.062),.17,.273,graph,36)
    p.lathe(O,[(-.132,.008),(-.128,.057),(-.117,.123),(-.085,.149),(-.073,.151)],glass,40)
    sleeve(p,-.095,.166,.017,.017,oxide,40)
    sleeve(p,-.083,.168,.008,.011,polish,40)
    p.drum((-.045,.046,-.128),.018,.006,glint,12)
    p.drum((.052,-.081,-.119),.009,.003,anti,12)
    return p.end()
def tail():
    p=Geo('TernStern')
    p.drum((0,0,13.069),3.081,.142,gun,48)
    p.drum((0,0,13.134),2.891,.051,graph,48)
    for r,m in [(1.161,iron),(1.51,black),(2.831,nickel),(2.234,iron),(2.595,orange)]:
        sleeve(p,13.161,r,.048,.031,m)
    for j in range(8):
        a=j*pi/4
        p.drum(polar(1.922,a,13.145),.379,.069,iron,24,Z,.026)
        p.drum(polar(1.922,a,13.179),.329,.025,black,24)
        p.drum(polar(1.922,a,13.193),.262,.026,lead,20)
        p.drum(polar(1.922,a,13.205),.123,.010,graph,12)
        p.box(polar(2.657,a,13.156),(.245,.436,.056),satin,.023,rz(a))
    return p.end()

parts=[body(),door(),inscription(),blanket(),spine(),pod('Bow',-1),pod('Aft',1),
       nose(),hatch(),eye(),pupil(),tail()]
bpy.context.view_layer.update()
samples=int(os.getenv('UMBRA_AO','16'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if samples:vertex_shade(ob,samples)
export('tern',vertex_colors=bool(samples),texcoords=True)
if os.getenv('UMBRA_SHOT','0')=='1':
    insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png',chart,.94)
    from tern_take import shoot
    shoot(ROOT,parts)
