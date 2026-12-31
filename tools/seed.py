"""SEED / 35. A deployable orbital edge computer. All dimensions in metres.
Forward is +Z, up is +Y. The independent parts are bound by seed-drive.js.
"""
import os,sys,math,random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  SEED   ·   Focal plane & generator')
from flight_parts import *
import insulation

snow=mat('Ceramic | seed coat','e6e1d7',.19,.37)
husk=mat('Ceramic | oyster','cdc9bf',.24,.385)
flax=mat('Ceramic | tip','faf2e2',.22,.375)
rescue=mat('Mark | root','e56918',.32,.297)
stripe=mat('Mark | copper oxide','b04813',.35,.332)
seal=mat('Composite | black felt','100f11',.07,.631)
onyx=mat('Composite | barrel','17161b',.4,.31)
iris=mat('Metal line | seam','34333a',.814,.239)
plum=mat('Metal line | bluing','4a4557',.82,.193)
slate=mat('Metal line | honed','535358',.761,.224)
inox=mat('Metal line | brushed','a9a7a4',.82,.273)
nickel=mat('Metal line | bright','d4d4d0',.936,.17)
pewter=mat('Metal line | collar','777574',.79,.259)
amber=mat('Harness | bronze','d38629',.82,.259)
foil=mat('MLI | aluminised polyimide · SEED','dd9c46',.96,.184)
gold=mat('Kapton | seam','fbb530',.751,.276)
optic=mat('Seed | sapphire','09132e',.703,.066)
crown=mat('Seed | blue array','16264d',.428,.238)
cerulean=mat('Marker | seed','62ebff',.12,.18,6.1)
lamp=mat('Work light | seed','f4dea3',.134,.22,4.32)
saffron=mat('Dock amber | dry','fba13e',.18,.31,4.35)
chart='SEED · skirt'
def stud(p,o,d=Z,r=.012,k=nickel):
    x=V(o)
    p.drum(x,r,.31*r,iris,10,d)
    p.drum(x+.22*r*d,.687*r,.217*r,k,8,d)
    p.drum(x+.342*r*d,.294*r,.151*r,seal,6,d)
def tab(p,root,w,h,d,m,rot=I,r=.008):
    a=V(root)
    p.box(root,(w,h,d),m,min(.009,d*.30),rot)
    for i in sides:
        for j in sides:stud(p,a+rot@V((i*(w/2-r*1.8),j*(h/2-r*1.8),d/2)),rot@Z,r)
def metal(p,o,r,d=Z,w=.012,m=inox,n=56):
    p.sleeve(o,r,w*.41,w,m,n,d)
def tray():
    p=Geo('SeedCab')
    p.face([(-.805,.711),(-.784,.747),(.709,.748),(.766,.719)],.231,iris)
    for z in [-.779,-.665,-.09,.466,.727]:
        p.face([(z-.016,.738),(z-.008,.751),(z+.007,.751),(z+.016,.742)],.236,pewter)
    for s in sides:
        R=ry(s*pi/2)
        # Structural skin is relieved around the bearing and access panels.
        for i,(z,w) in enumerate([(-.508,.357),(-.08,.459),(.412,.41)]):
            tab(p,(.757*s,.021,z),w,1.102,.026,[snow,husk,snow][i],R)
        for a in sides:
            P=V((.670*s,.67*a,-.03))
            rot=rz(-s*a*pi/4)@rx(-a*pi/2)
            # Angled crash bars and a short chamfered handrail.
            for y in [-.732,.345,.623]:
                p.box(P+Z*y,(.237,.05,.049),inox,.009,rz(-s*a*pi/4))
            for z,span in [(-.459,.43),(.021,.464)]:
                p.box((s*.696,a*.698,z),(.218,.034,span),snow,.009,rz(-s*a*pi/4))
            p.line([(s*.69,a*.72,-.663),(s*.714,a*.764,-.64),
                (s*.714,a*.764,-.472),(s*.69,a*.72,-.436)],.008,amber)
        for y in sides:
            for z in [-.608,.574]:
                p.box((s*.784,.386*y,z),(.038,.112,.087),slate,.006)
                p.box((s*.81,.386*y,z),(.028,.085,.046),inox,.007)
                stud(p,(s*.826,.386*y,z),s*X,.011)
        # Each drive is fixed to the service bulkhead by a keyed flange.
        pos=V((0,.053,.235));d=s*X
        for x,r,w,m in [(.78,.175,.051,slate),(.807,.159,.023,nickel),(.83,.141,.025,seal),
                 (.876,.127,.091,iris),(.905,.139,.022,pewter),(.927,.135,.013,seal),
                 (.94,.149,.034,rescue),(.953,.123,.009,iris)]:
            p.drum(pos+d*x,r,w,m,36,d,.004)
        for k in range(10):
            a=tau*k/10;stud(p,pos+d*.819+V((0,.148*cos(a),.148*sin(a))),d,.008)
        for n in range(3):
            p.fillet([(.816*s,.027+n*.016,.382),(.843*s,.027+n*.016,.443),(.845*s,.119+n*.016,.529),
                   (.819*s,.132+n*.016,.624),(.781*s,.132+n*.016,.624)],.0044,[stripe,seal,rescue][n],8,.024)
    for s in sides:
        for i in sides:
            tab(p,(s*.302,.754,i*.392),.597,.653,.021,husk if i==s else snow,rx(-pi/2))
        for y in sides:
            p.box((s*.536,y*.759,-.033),(.041,.034,1.467),inox,.008)
        for z in [-.656,.645]:
            p.drum((s*.494,.779,z),.073,.057,iris,24,Y,.005)
            p.drum((s*.494,.808,z),.055,.021,pewter,18,Y,.005)
            metal(p,(s*.494,.818,z),.053,Y,.012,nickel,24)
    # Heat spreader crown. The two staggered sets have independent base bars.
    p.box((0,.789,.132),(.667,.048,1.169),slate,.013)
    for j in range(12):
        x=(j-5.5)*.0521
        h=.201-.014*(j%2)
        P=[(-.581,.003),(-.54,h-.008),(-.515,h),(.523,h),(.578,.159),(.578,.009)]
        p.shield(P[::-1],0,.017,onyx if 1<=j<=7 else flax,(x,.809,.128),ry(pi/2),.0041)
        p.box((x,.823,.143),(.022,.022,1.116),iris,.002)
    for a in sides:
        for j in range(23):
            p.box((a*.31,.872,(j-11)*.044+.137),(.016,.095,.011),flax,.002)
    p.face([(-.837,.677),(-.819,.761),(-.79,.761),(-.782,.735)],.25,husk)
    p.drum((0,0,-.841),.539,.071,seal,48,-Z,.016)
    for r,d,m in [(.511,-.882,pewter),(.45,-.896,nickel),(.407,-.872,plum),(.325,-.874,iris)]:
        metal(p,(0,0,d),r,-Z,.039,m)
    for a in range(12):
        u=a*pi/6
        rot=rz(u)
        p.box(rot@V((.373,0,-.881)),(.052,.062,.054),slate,.008,rot)
        stud(p,rot@V((.373,0,-.909)),-Z,.016)
    tab(p,(0,0,-.888),.414,.367,.049,slate,ry(pi),.016)
    for y in [-.098,0,.098]:
        p.box((0,y,-.918),(.217,.051,.034),seal,.006)
        p.box((0,y,-.936),(.159,.021,.009),cerulean,.003)
    for s in sides:
        for q in sides:
            tab(p,(s*.508,q*.506,-.842),.192,.184,.037,iris,ry(pi),.011)
            p.drum((s*.508,q*.506,-.887),.063,.078,inox,24,-Z,.009)
            p.drum((s*.508,q*.506,-.928),.049,.012,onyx,24,-Z)
    p.box((0,-.754,0),(1.14,.032,1.451),husk,.009)
    for s in sides:
        for z in [-.58,.0,.58]:
            p.box((s*.65,-.801,z),(.049,.142,.051),slate,.007)
            p.drum((s*.65,-.879,z),.025,.076,pewter,18,Z,.005)
            p.drum((s*.65,-.879,z),.017,.192,iris,18,Z)
    return p.end()

def quilt():
    p=Geo('SeedFoil')
    rnd=random.Random(35038)
    uv={}
    for a,b in [(.493,.673),(-.664,-.507)]:
        m=9;n=16
        rows=[];idx=len(p.p.f)
        for j in range(m+1):
            t=j/m
            ring=[]
            for i in range(8*n):
                side,u=divmod(i,n)
                u/=n
                bulge=sin(t*pi)
                crumple=(.014*sin(8.75*i-4*t)+.013*abs(cos(1.75*i+2.77*t))+
                         .014*cos(1.36*i+9*t)+rnd.uniform(-.008,.008))*bulge
                pt=V(plate(.776,.766,.176)[side]).lerp(V(plate(.776,.766,.176)[(side+1)%8]),u)
                pt+=pt.normalized()*crumple
                ring.append(cv((pt.x,pt.y,a+(b-a)*t)))
            rows.append(ring)
        p.p.skin(rows,foil,False,wrinkle=True)
        for j in range(m):
            for i in range(8*n):
                u=(i%n)/n;v=j/m;jj=idx+2*(j*8*n+i)
                uv[jj]=((u,v),(u+1/n,v),(u+1/n,v+1/m))
                uv[jj+1]=((u,v),(u+1/n,v+1/m),(u,v+1/m))
        for z in [a,b]:
            p.p.skin([[cv((*a,z+s*.009)) for a in plate(.781,.77,.176)] for s in sides],gold,False)
    o=p.end();insulation.unfold(o.data,uv,chart)
    return o

def brow():
    p=Geo('SeedMask')
    # The orange service seam runs inside the detachable optical housing.
    p.face([(.727,.76),(.755,.79),(.77,.791),(.796,.753)],.256,seal)
    p.face([(.764,.773),(.788,.795),(.822,.795),(.837,.783)],.241,husk)
    p.shield(plate(.755,.749,.204),.837,.029,snow)
    inner=[(-.338,-.723),(.338,-.723),(.623,-.359),(.652,.209),(.367,.707),(-.367,.707),(-.652,.209),(-.623,-.359)]
    p.shield(inner,.853,.026,stripe)
    p.shield([(x*.987,y*.986) for x,y in inner],.864,.019,rescue)
    p.shield([(x*.961,y*.962) for x,y in inner],.872,.017,snow)
    for s in sides:
        for a in sides:
            cham=[(.429,.733),(.431,.613),(.548,.492),(.739,.492),(.739,.583),(.593,.733)]
            if a*s<0:cham=cham[::-1]
            p.shield([(s*x,a*y) for x,y in cham],.858,.037,iris)
            p.shield([(.598*s+(x-.598)*s*.917,.614*a+(y-.614)*a*.918) for x,y in cham],.875,.018,seal)
            P=V((.584*s,.612*a,.883))
            for r,d,w,m in [(.094,.015,.033,iris),(.077,.032,.032,pewter),(.072,.05,.025,onyx)]:
                p.drum(P+d*Z,r,w,m,32,Z,.006)
            p.lathe(P,[(.056,.062),(.083,.069),(.091,.064),(.091,.057),(.063,.034),(.051,.034)],plum,28,Z,False)
            metal(p,P+Z*.088,.065,Z,.008,nickel,32)
            p.drum(P+Z*.064,.028,.011,seal,20)
            p.drum(P+Z*.07,.011,.004,amber,16)
            stud(p,(s*.489,a*.672,.887),Z,.013);stud(p,(s*.683,a*.53,.887),Z,.012)
            for x,y in [(.684,.377),(.73,.057),(.718,.455),(.414,.739),(.226,.747)]:
                stud(p,(s*x,a*y,.854),Z,.015,slate)
            for x,y in [(.481,.372),(.306,.616),(.586,.106)]:
                if a<0 and x>.47:continue
                stud(p,(s*x,a*y,.882),Z,.023,slate)
            p.box((s*.768,a*.282,.827),(.074,.067,.105),husk,.008)
            stud(p,(s*.778,a*.282,.883),Z,.014)
        tab(p,(s*.715,.043,.855),.081,.591,.014,husk,I,.009)
        tab(p,(s*.74,-.382,.867),.067,.166,.03,husk,I,.009)
        # Redundant shielded lens power feeds follow separate anchors.
        for i,m in enumerate([stripe,amber,rescue]):
            t=.012*(i-1)
            p.fillet([(s*(.395+t),-.57,.91),(s*(.409+t),-.448,.913),
                (s*(.556+t),-.275,.914),(s*(.568+t),-.143,.907)],.0064,m,8,.077)
        for x,y in [(.568,-.148),(.394,-.564)]:
            p.box((s*x,y,.899),(.085,.079,.056),slate,.009)
            p.box((s*x,y,.931),(.062,.036,.018),nickel,.003)
            for q in sides:stud(p,(s*x+q*.019,y,.942),Z,.009)
        p.box((s*.473,-.37,.915),(.066,.025,.035),onyx,.003,rz(-s*.632))
        p.box((s*.225,-.753,.841),(.11,.04,.058),iris,.006)
    tab(p,(0,.753,.856),.54,.066,.036,husk,I,.009)
    p.box((0,.587,.904),(.194,.078,.071),onyx,.016)
    p.box((0,.587,.943),(.17,.054,.029),inox,.009)
    p.box((0,.587,.959),(.143,.038,.012),cerulean,.005)
    # Concentric machined mount and six preload clamps.
    for r,z,h,m in [(.512,.878,.034,husk),(.481,.9,.042,seal),(.464,.921,.024,slate),
                     (.439,.938,.043,iris),(.451,.967,.036,inox)]:
        if z>.933:
            p.lathe((0,0,z),[(-h*.5,r-.004),(-h*.34,r),(h*.38,r),(h*.5,r-.005),
               (h*.5,.414),(-h*.5,.414),(-h*.5,r-.004)],m,80,Z,False)
        else:p.drum((0,0,z),r,h,m,80,Z,.007)
    for i,(r,z,h,m) in enumerate([(.469,.952,.018,nickel),(.439,.983,.021,pewter),(.413,.984,.014,nickel)]):
        metal(p,(0,0,z),r,Z,h,m,88)
    for i in range(24):
        a=tau*i/24
        stud(p,(.426*cos(a),.426*sin(a),.989),Z,.011)
    for i,a in enumerate([.773,1.911,2.473,4.289,5.038,5.954]):
        r=rz(a)
        p.box(r@V((.496,0,.921)),(.134,.061,.082),iris,.008,r)
        p.box(r@V((.495,0,.963)),(.154,.039,.014),inox,.004,r)
        p.box(r@V((.441,0,.986)),(.04,.052,.047),pewter,.005,r)
        stud(p,r@V((.439,0,1.011)),Z,.01)
        stud(p,r@V((.549,0,.973)),Z,.016,slate)
    return p.end()

def barrel():
    p=Geo('SeedBarrel')
    for r,z,w,m in [(.406,.975,.056,seal),(.385,.998,.044,iris),(.356,1.011,.025,onyx),(.329,1.021,.02,plum)]:
        p.drum((0,0,z),r,w,m,80,Z,.004)
    for i in range(7):
        metal(p,(0,0,1.023+i*.002),.311+i*.009,Z,.007,[onyx,plum,seal][i%3],80)
    metal(p,(0,0,1.023),.307,Z,.012,amber,96)
    # Rolled upper half visor, with a soft changing cut at the sides.
    n=70
    rows=[]
    for z,r in [(1.004,.367),(1.028,.378),(1.296,.392),(1.306,.389),(1.31,.382),
                (1.305,.378),(1.037,.365),(1.006,.364),(1.004,.367)]:
        row=[]
        for i in range(n+1):
            a=math.radians(8+164*i/n)
            row.append(cv((r*cos(a),r*sin(a),z+max(0,z-1.037)*1.14*(sin(a)-.487))))
        rows.append(row)
    p.p.skin(rows,onyx,False,True,False)
    for a in [.143,pi-.143]:
        p.box((.372*cos(a),.372*sin(a),1.103),(.012,.015,.199),slate,.004,rz(a))
    for i in range(14):
        a=pi*(.054+i*.891/13)
        for z in [1.036]:
            p.drum((.38*cos(a),.38*sin(a),z),.005,.004,pewter,8,V((cos(a),sin(a),0)))
    return p.end()
def pupil():
    p=Geo('SeedLens')
    # Optical meniscus. The reflection is calculated per view in both renderers.
    profile=[]
    for i in range(25):
        r=.302*math.cos(pi*.49998*i/24)
        profile.append((1.034+sqrt(.487**2-r*r)-sqrt(.487**2-.302**2),r))
    p.lathe(O,profile,optic,104,Z,True)
    return p.end()

def shaft():
    p=Geo('SeedBearing')
    for x,r,w,m in [(-.081,.104,.034,pewter),(-.067,.107,.008,nickel),
                     (-.055,.089,.02,iris),(-.042,.082,.012,inox),(-.035,.046,.008,slate)]:
        p.drum((x,0,0),r,w,m,40,X,.0026)
    for i in range(12):
        a=tau*i/12
        stud(p,(-.036,.069*cos(a),.069*sin(a)),X,.0063)
    p.box((-.032,0,0),(.012,.103,.071),iris,.004)
    for s in sides:
        p.box((-.017,s*.0334,0),(.04,.016,.022),slate,.003)
        p.drum((0,s*.0334,0),.013,.016,nickel,24,Y,.002)
    return p.end()
def collector():
    p=Geo('SeedLeaf')
    # Shared local frame for all six leaves. Seam lines are defined in
    # panel coordinates in the shader, independent of hinge angle.
    p.box((.318,0,0),(.602,.972,.014),seal,.004)
    for s in sides:
        p.box((.318,0,s*.007),(.582,.951,.0028),crown,.00063)
        p.box((.318,s*.483,0),(.605,.014,.02),inox,.0021)
        p.box((.318+s*.296,0,0),(.012,.953,.019),nickel,.0022)
        for j in [-.453,-.22,.223,.452]:
            stud(p,(.318+s*.296,j,.01),Z,.0039)
        for j in range(3):
            p.box((.318+s*.283,(j-1)*.34,-.009),(.016,.039,.004),slate,.001)
        p.box((.318,s*.019,.0089),(.578,.003,.00146),amber)
    return p.end()
def fold():
    p=Geo('SeedLink')
    for y in [-.449,0,.449]:
        for x,w,m in [(-.021,.023,pewter),(-.036,.014,inox)]:
            p.box((x,y,-.021),(w,.073,.014),m,.0023)
        for t in [-.026,.026]:
            p.box((-.014,y+t,-.013),(.028,.017,.023),slate,.002)
            p.drum((0,y+t,0),.013,.016,inox,20,Y,.0015)
            stud(p,(-.027,y+t,-.012),Z,.0047)
        p.drum((0,y,0),.007,.076,amber,14,Y,.001)
        for t in sides:
            p.drum((0,y+t*.037,0),.009,.005,iris,10,Y)
    return p.end()
def tongue():
    p=Geo('SeedTongue')
    for y in [-.449,0,.449]:
        p.box((.029,y,-.019),(.03,.056,.011),nickel,.0024)
        p.box((.017,y,-.009),(.017,.029,.014),pewter,.002)
        p.sleeve((0,y,0),.010,.002,.028,iris,18,Y)
        for t in sides:stud(p,(.032,y+t*.017,-.012),Z,.004)
    return p.end()
def cold():
    p=Geo('SeedRad')
    # -Y runs outboard. Rotate about the long Z hinge beneath the bus.
    p.box((0,-.332,0),(.033,.53,1.322),slate,.011)
    for s in sides:
        p.box((s*.021,-.328,0),(.012,.525,1.288),flax,.003)
        for i in range(14):
            z=(i-6.5)*.089
            p.box((s*.034,-.328,z),(.015,.466,.067),snow if i%3 else husk,.004)
        for y in [-.08,-.581]:
            p.box((0,y,s*.647),(.074,.049,.061),inox,.006)
            stud(p,(.038,y,s*.647),X,.008)
        p.box((0,-.341,s*.659),(.047,.421,.015),inox,.003)
        for i in range(4):
            p.box((0,-.346,s*(i+.5)*.143),(.054,.531,.009),flax,.002)
    p.drum((0,-.079,0),.049,.039,onyx,32,Y,.004)
    p.drum((0,-.061,0),.045,.013,rescue,32,Y,.003)
    p.drum((0,-.052,0),.035,.009,inox,24,Y,.002)
    p.drum((0,-.047,0),.024,.006,iris,24,Y,.001)
    p.box((0,-.072,0),(.069,.036,.581),pewter,.006)
    for z in [-.243,-.164,.164,.243]:
        stud(p,(0,-.053,z),Y,.009)
    p.box((0,-.593,0),(.056,.018,1.326),pewter,.004)
    for j in range(9):
        stud(p,(0,-.604,(j-4)*.144),-Y,.008)
    return p.end()

def yoke():
    p=Geo('SeedYoke')
    for z in [-.58,0,.58]:
        for s in sides:
            p.sleeve((0,0,z+s*.069),.033,.008,.045,pewter,20)
            p.box((0,-.03,z+s*.069),(.043,.015,.038),iris,.003)
    for s in sides:
        p.box((0,-.029,s*.294),(.039,.014,.473),slate,.004)
        for z in [.134,.418]:
            p.drum((0,-.024,z*s),.017,.029,amber,16,Z,.003)
    p.drum((0,-.035,0),.026,.012,iris,28,Y,.001)
    for s in sides:
        p.box((0,-.037,s*.048),(.021,.006,.065),slate,.002)
    return p.end()
def piston():
    p=Geo('SeedPost')
    p.drum((0,-.025,0),.018,.05,nickel,24,Y,.00065)
    return p.end()
def axle():
    p=Geo('SeedFork')
    p.box((.019,0,0),(.031,.039,.02),slate,.003)
    p.drum((0,0,0),.015,.044,iris,24,Y,.002)
    p.drum((0,0,0),.007,.049,amber,14,Y)
    for s in sides:stud(p,(.024,s*.012,.011),Z,.0048)
    return p.end()

parts=[tray(),quilt(),brow(),barrel(),pupil(),shaft(),collector(),fold(),tongue(),cold(),yoke(),piston(),axle()]
bpy.context.view_layer.update()
n=int(os.getenv('UMBRA_AO','15'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if n:vertex_shade(ob,n)
if os.getenv('UMBRA_NATIVE_ONLY','0')!='1':
    export('seed',vertex_colors=bool(n),texcoords=True)
if os.getenv('UMBRA_SHOT','0')=='1':
    insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png',chart,1.12)
    from seed_take import shoot
    shoot(ROOT,parts)
