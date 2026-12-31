"""FAR SHORE · 35 / Metric rail crane for the seven-bay First Light spine.
Authored in flight axes. X across the keel, Y up, Z points to the nose.
The web and native assemblies consume the same placements in gantry-drive.js.
"""
import sys,os,math,random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  Far Shore · rail crane')
from flight_parts import *
import insulation

porcelain=mat('Ceramic | frost','e6e0d5',.23,.365)
ivory=mat('Ceramic | rind','d3d3c9',.26,.38)
stone=mat('Ceramic | spare','c2c5c2',.26,.407)
hazard=mat('Mark | saffron','ffa126',.31,.305)
ember=mat('Mark | burnished rescue','ec6816',.29,.338)
ink=mat('Mark | warning','1b1919',.31,.364)
carbon=mat('Gasket | black','0b0d10',.186,.492)
dark=mat('Carbon | boot','232124',.462,.365)
graph=mat('Metal line | hard graphite','292b2e',.62,.277)
iron=mat('Metal line | heel','4b4a4d',.811,.265)
satin=mat('Metal line | satin','8d8c8c',.754,.288)
chrome=mat('Metal line | nickel','e2e0d8',.926,.179)
titan=mat('Metal line | brushed','b3b3b1',.886,.241)
blue=mat('Metal line | blue heat','494460',.864,.219)
line=mat('Metal line | fire line','a04b20',.841,.247)
honey=mat('Harness | bronze','cf9251',.839,.259)
foil=mat('MLI | aluminised polyimide · gantry','e3a343',.94,.201)
tape=mat('Kapton | binding','c57c23',.867,.252)
cyan=mat('Marker | droop','66ddff',.17,.178,7.25)
worklight=mat('Work light | latch','ffe2a7',.195,.226,6.95)
warm=mat('Dock amber | I-beam','ffa443',.2,.257,4.18)
glass=mat('Glass | lens','080d23',.769,.094)
chart='FAR SHORE · upper cabinets'
xc=5.46
def plate_bolt(p,x,y,z,r=.031,s=1):
    p.drum((x,y,z),r,.311*r,graph,8,s*Z)
    p.drum((x,y,z+s*.189*r),.66*r,.178*r,satin,6,s*Z)
def flat(p,x,y,z,w,h,s,m,edge=.067,thick=.061,r=.034):
    p.box((x,y,z),(w,h,thick),m,edge)
    for a in sides:
        for b in sides:
            plate_bolt(p,x+a*(w*.5-r*2.25),y+b*(h*.5-r*2.25),z+s*thick*.514,r,s)
def hazard_tile(p,x,y,z,w,h,s,flip=False):
    # Clip each diagonal stripe against the rectangular plate in its own plane.
    p.box((x,y,z),(w,h,.036),hazard,.014)
    def crop(poly,level,sign):
        new=[]
        for a,b in zip(poly,poly[1:]+poly[:1]):
            A=(a[0]-level)*sign;B0=(b[0]-level)*sign
            if A>=0:new.append(a)
            if A*B0<0:
                f=A/(A-B0)
                new.append((level,a[1]+(b[1]-a[1])*f))
        return new
    for i in range(-4,4):
        u=w*.339*(.07+i);v=.169*w
        k=h*.422*(-1 if flip else 1)
        poly=[(u-k,-h*.49),(u+v-k,-h*.49),(u+v+k,h*.49),(u+k,h*.49)]
        poly=crop(crop(poly,-w*.49,1),w*.49,-1)
        if len(poly)>2:p.shield(poly,.021*s,.005,ink,(x,y,z),edge=.001)
def wheel(name,upper):
    # The effective running radii belong to the central tread, the flanges
    # sit outside the rail head. The lower pair counter-rotates on its underside.
    p=Geo(name)
    if upper:
        p.lathe(O,[(-.368,.239),(-.357,.319),(-.338,.355),(-.299,.355),(-.279,.321),
          (-.266,.321),(-.22,.321),(.22,.321),(.266,.321),(.279,.321),(.299,.355),
          (.338,.355),(.357,.319),(.368,.239)],iron,32,X)
        p.drum(O,.3212,.466,titan,32,X)
        for a in sides:
            p.drum((a*.38,0,0),.234,.049,graph,24,X,.017)
            p.drum((a*.415,0,0),.206,.038,satin,24,X,.011)
            p.sleeve((a*.437,0,0),.169,.017,.018,honey,24,X)
            p.drum((a*.442,0,0),.129,.052,graph,12,X,.019)
            p.drum((a*.458,0,0),.070,.057,titan,8,X,.012)
            p.box((a*.446,.15,0),(.013,.087,.042),hazard)
            for j in range(6):
                theta=j*tau/6
                p.drum((a*.437,.139*cos(theta),.139*sin(theta)),.015,.018,carbon,6,X)
    else:
        for a in sides:
            p.drum((a*.378,0,0),.065,.135,graph,16,X)
            p.drum((a*.182,0,0),.174,.148,titan,24,X,.011)
            p.drum((a*.288,0,0),.193,.049,iron,24,X,.017)
            p.drum((a*.313,0,0),.146,.057,graph,16,X,.017)
            p.drum((a*.342,0,0),.094,.053,honey,12,X,.008)
    return p.end()

def rail():
    # One 7 m extrusion. Two independent channels leave the return rollers free.
    p=Geo('FarRail')
    p.box((0,.91,0),(.51,.172,7),titan,.012)
    p.box((0,.712,0),(.134,.224,7),iron,.002)
    p.box((0,.453,0),(.191,.34,7),satin,.004)
    p.box((0,.29,0),(.51,.085,7),iron,.009)
    for s in sides:
        p.box((.206*s,.910,0),(.055,.171,7),chrome)
        p.box((.243*s,.301,0),(.05,.065,6.973),honey)
    # Outboard index etched at constant intervals, with amber pick-up flags.
    p.box((.477,.194,0),(.101,.143,6.998),graph,.01)
    p.box((.533,.208,0),(.038,.085,6.987),titan)
    for j in range(28):
        p.box((.555,.219,(j-13.5)*.25),(.009,.07,.051 if j%4==0 else .022),hazard if j%4==0 else dark)
    for s in sides:
        z=s*2.647
        p.box((-.269,.174,z),(1.664,.186,.281),titan,.033)
        p.box((-1.344,-.421,z),(.226,1.286,.281),iron,.031)
        p.box((-1.351,-.78,z),(.36,.269,.475),graph,.047)
        p.tube((-1.307,-.414,z),(-.73,.144,z),.079,titan)
        p.box((.345,.133,z),(.555,.148,.442),iron,.022)
        p.box((-.01,.214,z),(.677,.095,.568),satin,.031)
        p.drum((.561,.191,z),.111,.151,dark,12,X)
        p.drum((.638,.191,z),.081,.022,honey,8,X)
        p.box((-.431,.224,z),(.147,.16,.194),graph,.027)
        p.box((-.431,.302,z),(.099,.018,.121),warm)
        p.tube((-.113,.187,z),(-1.289,.088,s*.283),.060,satin)
    return p.end()

def carriage(p,x,s):
    p.box((x,1.801,0),(1.366,.228,3.032),graph,.083)
    p.box((x,1.908,0),(1.462,.129,2.79),satin,.044)
    p.box((x,1.994,0),(1.587,.165,2.561),ember,.061)
    for sign in sides:
        x1=x+.56*sign
        p.box((x1,1.471,0),(.135,.524,2.865),iron,.062)
        p.box((x1+sign*.094,1.568,0),(.057,.257,2.864),ember,.028)
        for z in (-1.176,-.392,.392,1.176):
            p.box((x1,1.219,z),(.13,.314,.448),graph,.06)
            p.drum((x1+sign*.025,1.317,z),.218,.194,satin,24,X,.024)
            p.drum((x+.679*sign,1.317,z),.168,.079,graph,20,X,.016)
            p.drum((x+.719*sign,1.317,z),.096,.055,honey,12,X,.011)
            p.drum((x+.744*sign,1.317,z),.058,.035,iron,8,X)
            p.box((x1,1.705,z),(.267,.217,.601),hazard,.032)
        for a in sides:
            z=a*.785
            p.box((x1,1.02,z),(.135,.85,.234),iron,.037)
            p.box((x1+sign*.071,.869,z),(.085,.493,.194),satin,.021)
            p.drum((x1,.65,z),.153,.228,dark,16,X,.014)
            p.drum((x1+sign*.122,.65,z),.102,.097,ember,16,X,.016)
            p.drum((x1+sign*.168,.65,z),.061,.018,graph,8,X)
        for z in (-1.483,1.483):
            p.box((x1,1.482,z),(.298,.636,.153),ember,.056)
            p.box((x1,1.697,z*1.065),(.243,.125,.061),graph,.026)
            p.box((x1,1.696,z*1.086),(.197,.055,.026),cyan,.012)
    for t in sides:
        p.box((x,2.196,1.144*t),(1.396,.301,.222),iron,.065)
        for i in sides:
            p.box((x+.489*i,2.212,1.256*t),(.228,.156,.091),graph,.035)
            p.box((x+.489*i,2.215,1.304*t),(.138,.058,.026),cyan,.009)
    for y,w,m in [(2.089,.116,graph),(2.353,.45,ember),(2.89,.723,hazard),(3.289,.109,satin)]:
        p.box((x,y,0),(1.699,w,1.961),m,.053)
    for t in sides:
        hazard_tile(p,x,2.824,1.014*t,1.383,.728,t,x<0)
        for i in sides:
            p.box((x+i*.765,2.72,.991*t),(.135,.963,.108),ember,.035)
            plate_bolt(p,x+i*.765,2.41,1.044*t,.043,t)
        p.box((x+.855*s,2.769,t*.551),(.081,.647,.611),ember,.035)
        for j in range(7):p.box((x+.896*s,2.527+j*.075,t*.551),(.009,.041,.476),graph)
    p.drum((x,3.436,0),.732,.338,iron,24,Y,.046)
    p.drum((x,3.436,0),.764,.149,graph,24,Y)
    p.box((x,3.547,0),(1.644,.178,1.774),ivory,.053)
def column(p,s):
    x=s*xc
    carriage(p,x,s)
    p.box((x,7.856,0),(1.557,8.565,1.317),graph,.078)
    for d in sides:
        p.box((x,7.787,.683*d),(.928,8.358,.114),carbon,.035)
        for j in range(6):
            x1=x-.327*(-1)**j;x2=x+.327*(-1)**j
            start=3.913+1.298*j;end=start+1.298
            p.box((x,start,.754*d),(.816,.089,.109),iron,.016)
            a=V((x1,start+.052,.775*d));b=V((x2,end-.052,.775*d))
            p.tube(a,b,.064,honey,10)
            for u,v in [(a,b),(b,a)]:
                p.tube(u,u.lerp(v,.126),.083,titan,10)
                p.drum(u,.107,.183,iron,12,Z,.015)
                plate_bolt(p,u.x,u.y,d*.878,.057,d)
        for i in sides:
            p.box((x+i*.393,7.754,d*.764),(.063,8.278,.139),iron,.014)
            p.box((x+i*.401,7.754,d*.838),(.031,8.247,.031),satin)
        for j in range(4):
            y=4.639+2.114*j
            for i in sides:
                p.box((x+.613*i,y,.792*d),(.383,2.088,.346),porcelain if j!=2 else ivory,.041)
                for u in sides:plate_bolt(p,x+.516*i,y+u*.949,d*.966,.031,d)
            p.box((x+.798*d,y,0),(.093,2.071,1.352),ivory if j%2 else porcelain,.041)
            for v in sides:
                for t in sides:p.drum((x+.852*d,y+v*.924,t*.549),.02,.023,iron,6,X)
    # A protected double cable conduit and a levered access hatch.
    for v in sides:
        p.box((x+s*.866,7.766,.479*v),(.099,8.24,.128),satin,.028)
        p.box((x+s*.931,7.767,.479*v),(.039,8.208,.052),dark)
        for j in range(7):p.box((x+s*.924,3.872+1.275*j,.478*v),(.086,.071,.232),iron,.014)
    p.box((x+s*.871,6.177,0),(.138,2.953,.633),stone,.059)
    p.box((x+s*.934,6.62,0),(.049,1.359,.497),graph,.021)
    for j in range(16):p.box((x+s*.957,6.032+j*.079,0),(.046,.048,.437),iron,.01)
    for k in sides:
        p.drum((x+s*.943,5.39+k*.273,0),.105,.118,dark,16,X,.016)
        p.drum((x+s*.997,5.39+k*.273,0),.065,.049,titan,8,X)
    for y in [3.674,11.785,12.077]:
        p.box((x,y,0),(1.682,.151,1.993),ivory,.041)
    p.box((x,11.861,0),(1.784,.57,2.051),porcelain,.094)
    for d in sides:flat(p,x,11.936,1.054*d,1.506,.371,d,stone)
    for side in [-.669,.669]:
        a=(x-.5*s,11.255,side);b=(x-1.441*s,12.253,side)
        p.tube(a,b,.205,titan,10)
        p.box((x-.968*s,11.771,side),(.319,1.312,.338),ivory,.059,rz(.766*s))

def head():
    p=Geo('FarBridge')
    for s in sides:column(p,s)
    # The ram telescopes INTO the box beam. Four webs retain the
    # flange paths without putting any solid material across the bore.
    for s in sides:
        p.box((s*3.244,13.13,0),(4.74,1.986,1.972),iron,.089)
        p.box((0,13.13,s*.925),(1.759,1.986,.125),iron,.034)
        p.box((s*.842,12.926,0),(.057,1.891,1.659),graph,.015)
        p.box((0,12.926,s*.842),(1.648,1.891,.057),graph,.015)
    p.box((0,14.167,0),(10.434,.243,1.864),ivory,.083)
    for s in sides:
        p.box((s*5.441,13.126,0),(1.474,2.214,2.275),ember,.126)
        p.box((s*4.98,13.118,0),(.485,2.264,2.316),hazard,.093)
        p.box((s*4.839,13.109,0),(.096,2.267,2.321),iron,.042)
        for d in sides:
            p.box((s*4.826,12.827,d*1.173),(.323,.175,.127),graph,.043)
            plate_bolt(p,s*4.824,12.827,d*1.238,.051,d)
            for j in range(2):
                x=s*(1.881+1.843*j)
                flat(p,x,13.036,d*1.037,1.824,1.466,d,porcelain,.034,.134)
                for y in [12.197,13.905]:
                    p.box((x,y,d*.893),(1.811,.244,.411),ivory,.051)
                    for k in [-.674,0,.674]:plate_bolt(p,x+k,y,d*1.103,.038,d)
            flat(p,0,13.098,d*1.024,1.826,1.552,d,stone,.067,.259,.058)
            flat(p,0,13.012,d*1.167,1.502,1.217,d,ivory)
            p.box((0,13.966,d*.977),(1.751,.347,.307),graph,.045)
            for k in sides:
                p.box((k*.554,14.133,d*.973),(.178,.423,.349),satin,.037)
                plate_bolt(p,k*.557,14.161,d*1.154,.063,d)
        for j in range(9):
            x=s*(1.306+j*.494)
            p.box((x,12.09,0),(.111,.135,1.866),satin,.035)
            p.box((x,14.296,0),(.095,.107,1.712),stone,.029)
        for z in [-.689,.689]:
            p.box((s*2.486,11.95,z),(.935,.277,.534),iron,.072)
            p.box((s*2.486,11.807,z),(.764,.105,.443),graph,.033)
            p.box((s*2.486,11.746,z),(.614,.033,.346),worklight,.013)
            p.box((s*2.486,11.873,z*1.394),(.559,.082,.033),warm,.012)
        p.box((s*4.104,14.371,0),(.443,.178,.477),iron,.053)
        p.drum((s*4.104,14.496,0),.128,.122,dark,12,Y,.023)
        p.drum((s*4.104,14.578,0),.091,.096,cyan,12,Y,.024)
        for j in range(3):
            p.fillet([(s*.779,14.221,-.366+j*.157),(s*1.196,14.565,-.366+j*.157),
                      (s*3.722,14.565,-.366+j*.157),(s*4.93,14.129,-.366+j*.157)],.046,honey if j==1 else iron,8,.187)
    for s in sides:
        for y,w,h,m in [(12.117,.141,.321,graph),(11.976,.176,.174,satin)]:
            p.box((s*(.813+w*.5),y,0),(w,h,1.626+w*2),m,.033)
            p.box((0,y,s*(.813+w*.5)),(1.626,h,w),m,.024)
    return p.end()

def quilt():
    # A pair of pinned MLI caps. Crease amplitude tapers to the bands.
    p=Geo('FarGores')
    rnd=random.Random(35037)
    n=22
    m=15
    uv={}
    for s in sides:
        bands=[]
        start=len(p.p.f)
        for j in range(m+1):
            k=j/m
            row=[]
            for i in range(4*n):
                t=(i%n)/n
                side=i//n
                q=2*t-1
                y=12.442+1.718*k
                height=.942-.086*max(0.,abs(k-.478)*3.3-.75)
                a=(i+sin(k*8+i)*.25)*tau/(n*4)
                fold=(.055*sin(19*a+4*k)+.067*abs(cos(14*a-7.6*k+.77*sin(6*a+10*k)))+
                      .022*cos(53*a+2*k)+rnd.uniform(-.028,.028))
                bulge=sin(k*pi)
                w=height+fold*bulge
                local=V((w*q,0,w))
                # Viewed from above, +Z to +X to -Z.
                local=ry(side*pi/2)@local
                if side in (0,2):local.x+=rnd.uniform(-.018,.018)*bulge
                else:local.z+=rnd.uniform(-.023,.023)*bulge
                local.x=local.x*.78+5.986*s
                local.z*=1.36
                local.y=y+bulge*rnd.uniform(-.034,.034)
                row.append(cv(local))
            bands.append(row)
        p.p.skin(bands,foil,False,wrinkle=True)
        for j in range(m):
            for i in range(n*4):
                u=(i%n)/n;v=j/m
                f=start+(j*4*n+i)*2
                uv[f]=((u,v),(u+1/n,v),(u+1/n,v+1/m))
                uv[f+1]=((u,v),(u+1/n,v+1/m),(u,v+1/m))
        p.box((5.986*s,13.281,0),(1.211,1.824,2.211),iron,.099)
        for y in (12.397,14.179):
            p.box((5.986*s,y,0),(1.334,.083,2.308),tape,.038)
            p.box((5.986*s,y,0),(1.347,.026,2.32),honey,.01)
            for v in sides:
                for d in sides:
                    p.box((5.986*s+v*.473,y,d*1.165),(.083,.141,.071),iron,.016)
                    plate_bolt(p,5.986*s+v*.473,y,d*1.201,.027,d)
        p.box((s*6.229,12.113,0),(.701,.551,1.762),graph,.091)
        p.box((s*6.453,11.939,0),(.401,.263,1.36),satin,.066)
        for j in range(9):
            p.box((s*6.585,12.173,(j-4)*.146),(.033,.263,.072),carbon)
    o=p.end()
    insulation.unfold(o.data,uv,chart)
    return o
def quill(n):
    p=Geo('FarRam'+str(n))
    # Each stage has a central void to pass the next, with external
    # service flange only at the mouth. Origin on the lower lip.
    w=1.492-n*.157
    for s in sides:
        p.box((0,.964,(w/2-.022)*s),(w,1.842,.044),ivory if n%2==0 else stone,.012)
        p.box(((w/2-.022)*s,.964,0),(.044,1.842,w-.088),stone if n%2==0 else satin,.012)
        p.box((0,.063,(w/2-.009)*s),(w+.068,.126,.073),iron,.009)
        p.box(((w/2-.009)*s,.063,0),(.073,.126,w-.097),iron,.009)
        p.box((0,.047,(w/2+.028)*s),(w-.015,.021,.009),chrome)
        for t in sides:
            p.drum(((w/2-.062)*t,.084,(w/2+.037)*s),.024,.018,titan,6,Z)
            p.box(((w/2-.073)*t,.986,w/2*s),(.088,1.637,.021),satin,.004)
            p.box(((w/2-.073)*t,.986,(w/2+.012)*s),(.012,1.621,.008),graph)
            p.box(((w/2+.009)*t,.985,(w/2-.103)*s),(.022,1.608,.026),titan,.004)
        for j in range(9):
            p.box((w*.163,.186+j*.066,(w*.5+.004)*s),(.034 if j%3 else .074,.014,.01),iron)
    if n==4:
        p.box((0,.031,0),(w,.137,w),steel,.045)
        p.drum((0,-.031,0),.391,.077,iron,32,Y,.009)
    return p.end()

def chuck():
    p=Geo('FarSocket')
    for y,r,h,m in [(.063,.696,.118,graph),(.147,.632,.128,iron),
        (.243,.536,.123,carbon),(.296,.516,.106,satin),(.392,.495,.096,chrome),
        (.453,.52,.043,blue),(.539,.492,.138,chrome),(.629,.542,.061,graph),
        (.676,.553,.039,satin),(.739,.359,.107,graph),(.809,.324,.102,chrome),
        (.871,.299,.047,iron)]:
        p.drum((0,y,0),r,h,m,48,Y,.012)
    for i in range(12):
        a=i*tau/12
        m=ry(a)
        p.box(m@V((0,.153,.604)),(.203,.251,.133),graph,.027,m)
        p.drum(m@V((0,.292,.603)),.044,.049,titan,8,Y)
        p.drum(m@V((0,.156,.675)),.047,.036,satin,8,m@Z)
        p.drum(m@V((0,.156,.696)),.023,.016,carbon,6,m@Z)
        p.box(m@V((0,.517,.495)),(.071,.146,.016),blue,.005,m)
    return p.end()

def lock():
    p=Geo('FarCollet')
    # Inner ring turns after lifting clear of the bay keys.
    for h,r,a,m in [(.049,.805,.073,dark),(.11,.778,.067,iron),(.156,.774,.037,honey)]:
        p.sleeve((0,h,0),r,.046,a,m,48,Y)
    for i in range(4):
        a=i*pi/2
        R=ry(a)
        p.box(R@V((0,.113,.834)),(.379,.21,.203),graph,.031,R)
        p.box(R@V((0,.239,.822)),(.181,.195,.089),iron,.024,R)
        p.drum(R@V((0,.323,.811)),.073,.066,titan,12,Y)
        p.box(R@V((0,.139,.94)),(.24,.043,.021),warm,.008,R)
    return p.end()

def shield():
    # Flush travelling cover for the hot swap face. Under 26 mm at its
    # centre, with return hooks on the chamfers. The 7 m pitch is unchanged.
    p=Geo('FarFace')
    rng=random.Random(37437)
    uv={}
    for s in sides:
        x=2.969*s
        # A strip with pinned selvedges, continuously UV mapped across
        # the triangles. No geometry extends past station +3.490 m.
        run=[];nx=9;ny=39
        first=len(p.p.f)
        for j in range(ny+1):
            t=j/ny
            row=[]
            for i in range(nx+1):
                u=i/nx
                dent=sin(pi*u)*sin(pi*t)
                d=.018*dent*(sin(u*14+t*46)+.77*cos(u*7-t*111)+.6*sin(u*5-t*171))
                row.append(cv((x+(u-.5)*.472+rng.uniform(-.009,.009)*dent,
                         -.357+t*3.48+rng.uniform(-.038,.038)*dent,3.422+d)))
            run.append(row)
        p.p.skin(run,foil,False,False,False,True)
        for j in range(ny):
            for i in range(nx):
                a=i/nx;b=(i+1)/nx;c=(j%13)/13;d=c+1/13
                m=first+(j*nx+i)*2
                uv[m]=((a,c),(b,c),(b,d));uv[m+1]=((a,c),(b,d),(a,d))
        p.box((x,1.338,3.378),(.53,3.693,.04),tape,.015)
        for d in sides:p.box((x+.252*d,1.339,3.423),(.039,3.663,.051),tape,.013)
        # Narrow offset air slots over a black, slotted carrier.
        p.box((s*2.189,1.365,3.447),(1.021,3.622,.012),carbon)
        for j in range(15):
            p.box((s*(1.719+.066*j),1.365,3.466),(.031,3.6,.033),graph,.006)
        for k in sides:
            y=1.362+k*1.887
            p.box((x,y,3.393),(.551,.437,.155),ember,.043)
            p.box((x,y,3.469),(.421,.314,.03),hazard,.014)
            p.box((x,y,3.482),(.309,.244,.009),iron)
            p.drum((x,y,3.484),.098,.009,graph,12,Z)
            p.drum((x,y,3.488),.057,.004,titan,6,Z)
            p.box((s*2.153,y,3.448),(1.035,.108,.055),satin,.017)
            for j in range(5):
                p.box((s*(1.763+j*.197),y,3.478),(.102,.042,.009),ink)
            p.box((s*1.596,1.362+k*1.128,3.449),(.064,2.179,.054),iron,.017)
        for j in range(3):
            y=-.126+j*1.056
            flat(p,s*.812,y,3.462,1.545,1.041,1,porcelain if (s+j)%2 else ivory,.011,.032,.026)
        p.box((s*1.422,2.948,3.437),(.312,.322,.051),iron,.022)
        for k in range(5):p.box((s*1.429,2.857+k*.046,3.466),(.21,.026,.018),graph)
        p.box((s*.799,3.259,3.449),(1.593,.069,.054),satin,.01)
        p.box((s*.799,-.655,3.438),(1.593,.078,.068),iron,.01)
    for y in (.439,1.418,2.407):
        p.box((0,y,3.465),(.225,.096,.04),satin,.013)
        for d in sides:plate_bolt(p,d*.077,y,3.485,.018)
    # Inverted capture cups. The pin is 402 mm OD. The mouth has 32 mm
    # radial play for the guides, narrowing to 21 mm around the land.
    for a in sides:
        x=a*2.881
        for d in sides:
            z=d*2.861
            profile=[(-.962,.252),(-.911,.252),(-.892,.299),(-.807,.299),(-.795,.269),
                     (-.578,.269),(-.507,.329),(-.321,.329),(-.321,.133),
                     (-.538,.126),(-.672,.151),(-.872,.222),(-.911,.228),
                     (-.962,.233),(-.962,.252)]
            p.lathe((x,0,z),profile,iron,32,Y,False)
            p.sleeve((x,-.86,z),.304,.017,.058,titan,28,Y)
            p.sleeve((x,-.774,z),.279,.014,.039,honey,28,Y)
            p.sleeve((x,-.671,z),.281,.014,.032,cyan,28,Y)
            p.box((x,-.334,z),(.696,.32,.721),graph,.065)
            p.box((x,-.41,z),(.731,.075,.746),satin,.029)
            p.box((x,-.541,z+d*.347),(.459,.216,.061),ember,.019)
            p.box((x,-.548,z+d*.382),(.319,.063,.026),warm,.01)
            for b in sides:p.drum((x+b*.299,-.511,z+.283*d),.042,.064,iron,8,Y)
        p.box((x,-.327,0),(.451,.29,5.438),iron,.061)
        p.box((x,-.461,0),(.297,.072,4.847),satin,.025)
    ob=p.end()
    insulation.unfold(ob.data,uv,chart)
    return ob

def belly():
    # Same payload deck and doors, with a shallower belly pan and a
    # 0.40 m cavity below the equipment for the four guide-pin cups.
    with bpy.data.libraries.load(str(ROOT/'outputs/Studio/UMBRA-35-Shipyard.blend'),link=False) as (src,t):
        t.meshes=['Habitat | geometry']
    mesh=t.meshes[0]
    mesh.name='FarCabin | lightweight pan'
    for v in mesh.vertices:
        if v.co.z<0:v.co.z*=.398
    for a in list(mesh.color_attributes):mesh.color_attributes.remove(a)
    mesh.update()
    return obj('FarCabin',mesh)

parts=[belly(),shield(),head(),rail(),wheel('FarWheel',True),wheel('FarReturn',False),quilt(),chuck(),lock()]+[quill(i) for i in range(5)]
bpy.context.view_layer.update()
n=int(os.getenv('UMBRA_AO','14'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if n:vertex_shade(ob,n)
if os.getenv('UMBRA_NATIVE_ONLY','0')!='1':
    export('gantry',vertex_colors=bool(n),texcoords=True)
if os.getenv('UMBRA_SHOT','0')=='1':
    insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png',chart,1.08)
    from gantry_take import shoot
    shoot(ROOT,parts)
