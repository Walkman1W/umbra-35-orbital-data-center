"""LIMEN / UMBRA 35. Metric articulated docking mechanism.
Front datum is the existing station crown. +Z points to the approaching
vehicle. The seal centre is the local datum of the moving and passive
parts. Neither piston nor barrel changes length. Build with Blender -b.
"""
import math,sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  Limen prototypes')
from flight_parts import *

rad=pi/180
spread=6.2*rad
foot=3.52
pin=2.484
lug=.762
wrist=-.347
hinge=2.353
knuckle=-.081
closed=1.585
travel=.69
open_angle=.665
seat=.878
receiver=2.288

matt=mat('Ceramic | flight ivory','e3ddd3',.265,.342)
ash=mat('Ceramic | carbon satin','7c7a76',.314,.383)
ink=mat('Mark | black baked','131312',.115,.507)
brass=mat('Phosphor | landing strip','fdbe25',.235,.347)
ochre=mat('Mark | safety ochre','ff980c',.241,.34)
orange=mat('Ceramic | anodised orange','ec6718',.43,.322)
ox=mat('Metal line | carbon steel','4b4b53',.74,.322)
lead=mat('Alloy | nickel steel','676770',.61,.281)
edge=mat('Metal line | finish','b3afa9',.844,.236)
satin=mat('Metal line | etched','868380',.776,.352)
silver=mat('Metal line | steel','c0bebb',.878,.263)
chrome=mat('Metal line | polished','e2e6eb',.958,.139)
steel=mat('Metal line | satin titanium','9f9992',.67,.314)
black=mat('Black oxide | casting','26252a',.545,.381)
cable=mat('Kynar | black','111012',.143,.429)
air=mat('Viton | isolator','1b191d',.226,.42)
vest=mat('Metal line | graphite','36363b',.649,.337)
bronze=mat('Phosphor bronze','cf8338',.73,.27)
dash=mat('Work light | tungsten','ffd089',.24,.29,4.5)
fid=mat('Marker | port servo','ee953d',.229,.36,4.2)
def at(r,a,h):return V((r*cos(a),r*sin(a),h))
def rb(p,r,a,h,d,m,b=0):
    p.box(at(r,a,h),d,m,b,rz(a))
def bolt(p,r,a,h,t=.017,m=ox):
    pt=at(r,a,h)
    p.drum(pt,t*1.27,t*.33,m,10,Z,.0014)
    p.bolt(pt+Z*(t*.244),t)
def ring(p,r1,r2,h1,h2,m,n=120,b=.007):
    q=min(b,.429*(r2-r1),.429*(h2-h1))
    profile=[(h1,r2-q),(h1+q,r2),(h2-q,r2),(h2,r2-q),
        (h2,r1+q),(h2-q,r1),(h1+q,r1),(h1,r1+q),(h1,r2-q)] if b else [
        (h1,r2),(h2,r2),(h2,r1),(h1,r1),(h1,r2)]
    p.lathe(O,profile,m,n,Z,False)
def arc(p,r1,r2,h1,h2,a,w,m,k=8,b=.006):
    q=min(b,(r2-r1)*.371,(h2-h1)*.361)
    shape=[(r1+q,h1),(r1,h1+q),(r1,h2-q),(r1+q,h2),
           (r2-q,h2),(r2,h2-q),(r2,h1+q),(r2-q,h1)] if b else [(r1,h1),(r1,h2),(r2,h2),(r2,h1)]
    p.p.skin([[cv(at(r,a+w*(i/k-.5),h)) for r,h in shape] for i in range(k+1)],m)
def stripe(p,r,a,h,n,w,d):
    # Applied chevrons. Outermost corners stay on the metal.
    step=w/n
    for i in range(n):
        y=(i+.13)*step
        v=[(-d,-.5*w+y),(-d,.61*step-.5*w+y),(d,1.09*step-.5*w+y),(d,.48*step-.5*w+y)]
        p.shield(v[::-1],h,.0027,ink,at(r,a,0),rz(a),.0007)
def back():
    p=Geo('LimenBase')
    # Backplate and annular latch seat. The open central channel leads
    # into the original hatch and catwalk, with no duplicate end cap.
    ring(p,3.118,3.492,.124,.288,vest)
    ring(p,3.002,3.211,.173,.386,ox)
    ring(p,3.003,3.099,.378,.415,satin)
    ring(p,2.982,3.019,.346,.404,black)
    ring(p,3.092,3.151,.348,.414,bronze,120,.003)
    ring(p,3.238,3.371,.249,.348,steel)
    # A fixed debris shield closes the triangular spaces behind the
    # outer truss. The service opening itself remains unobstructed.
    ring(p,2.111,3.099,.032,.099,black)
    ring(p,2.123,2.283,.094,.196,ox)
    ring(p,2.637,2.68,.088,.133,vest)
    ring(p,2.822,2.861,.096,.16,vest)
    ring(p,1.782,2.19,.072,.414,vest)
    ring(p,1.837,2.121,.401,.716,ox)
    ring(p,1.75,1.834,.027,.754,black)
    ring(p,1.732,1.786,.107,.376,lead)
    ring(p,1.747,1.826,.415,.657,satin)
    ring(p,1.772,2.086,.706,.783,lead)
    ring(p,1.704,1.858,.769,.845,black)
    ring(p,1.752,1.835,.831,.871,satin)
    ring(p,1.869,2.038,.752,.867,silver)
    ring(p,1.909,1.964,.863,seat,bronze,144,.003)
    ring(p,1.656,1.736,.279,.769,ox)
    ring(p,1.661,1.715,.73,.849,steel)
    for j in range(3):
        a=pi/2+j*tau/3
        arc(p,3.166,3.946,.342,.541,a,.372,ox,13,.025)
        arc(p,3.252,3.841,.501,.581,a,.349,satin,13,.019)
        for s in sides:
            b=a+s*spread
            rb(p,foot,b,.537,(.507,.439,.189),vest,.033)
            rb(p,foot,b,.607,(.438,.357,.153),steel,.026)
            for q in sides:bolt(p,foot+.178*q,b,.681,.026)
        rb(p,3.691,a,.563,(.396,.21,.175),satin,.02)
        rb(p,3.692,a,.649,(.245,.129,.045),ink,.012)
        for s in sides:rb(p,3.707+s*.049,a,.673,(.056,.083,.014),fid,.005)
    return p.end()
def spoke():
    p=Geo('LimenSpoke')
    # Six relieved triangular armatures. Load goes into the trunnion
    # backplate and the fixed vestibule, independent of crown rotation.
    a=pi/6
    for i in range(4):
        b=a+i*pi/12
        arc(p,2.39,2.938,.064,.121,b,.235,ink,6,.009)
        for s in sides:
            rb(p,2.681,b+s*.027,.144,(.487,.07,.053),vest,.009)
            bolt(p,2.503,b+s*.027,.176,.013)
        arc(p,2.143,2.283,.209,.344,b,.209,lead,7)
        arc(p,2.985,3.164,.193,.306,b,.248,satin)
        for s in sides:
            pt=at(2.179,b+s*.04,.281)
            q=at(3.061,b+s*.115,.274)
            centre=(pt+q)*.5
            rot=rz(math.atan2((q-pt).y,(q-pt).x))
            p.box(centre,((q-pt).length,.083,.116),ox,.01,rot)
            p.box(centre+Z*.064,((q-pt).length,.1,.032),steel,.008,rot)
        for r in (2.241,3.059):bolt(p,r,b,.413 if r>3 else .344,.024)
    for j in range(12):
        b=a+(j-1)*pi/36
        bolt(p,3.302,b,.35,.019)
        rb(p,2.109,b,.561,(.082,.114,.241),satin,.014)
        bolt(p,2.066,b,.698,.014)
    for r,h in [(1.804,.781),(1.75,.411)]:
        arc(p,r-.04,r+.04,h-.032,h+.024,a,.231,vest)
    for j in (-1,0,1):
        b=a+j*.052
        rb(p,1.734,b,.605,(.184,.066,.314),black,.009)
        rb(p,1.642,b,.61,(.018,.035,.129),dash,.006)
    for s in sides:
        rb(p,2.081,a+s*.053,.612,(.182,.051,.31),ox,.007)
        bolt(p,2.102,a+s*.053,.776,.019)
    return p.end()
def head():
    p=Geo('LimenHead')
    ring(p,1.684,2.209,-.616,-.148,vest)
    ring(p,1.725,2.097,-.67,-.595,lead)
    ring(p,1.837,2.045,-.707,-.651,silver)
    ring(p,1.712,1.914,-.209,-.056,ox)
    ring(p,1.621,1.731,-.437,-.043,black)
    ring(p,1.634,1.729,-.622,-.401,black)
    ring(p,1.617,1.651,-.597,-.34,vest)
    ring(p,1.628,1.659,-.278,-.239,silver)
    ring(p,1.615,1.667,-.165,-.053,steel)
    ring(p,1.631,1.981,-.099,-.024,satin)
    ring(p,1.65,1.756,-.04,-.015,ox)
    ring(p,1.672,1.715,-.022,0,air,156,.0036)
    ring(p,1.722,1.741,-.022,-.005,edge,180,.003)
    ring(p,1.757,2.234,-.194,-.061,black)
    ring(p,1.932,1.984,-.068,-.035,edge)
    ring(p,2.003,2.04,-.122,-.029,lead)
    ring(p,2.041,2.148,-.226,-.055,vest)
    ring(p,2.14,receiver,-.331,-.179,ox)
    ring(p,2.195,2.26,-.527,-.309,black)
    ring(p,2.17,2.207,-.59,-.361,bronze)
    ring(p,2.259,2.286,-.521,-.43,satin)
    for i in range(24):
       a=(i+.5)*tau/24
       arc(p,1.778,1.925,-.057,-.012,a,.257,lead,5)
       arc(p,1.966,2.135,-.109,-.071,a,.256,ox,5)
       if i%8 not in (1,2):
          arc(p,2.092,2.256,-.222,-.051,a,.248,satin if i%2 else lead,5,.014)
          bolt(p,2.178,a,-.052,.025,vest)
       if i%2==0:
           rb(p,1.874,a+.131,-.018,(.248,.087,.024),satin,.007)
           for s in sides:bolt(p,1.873+s*.067,a+.131,-.0055,.011)
       bolt(p,1.847,a,-.012,.012)
    return p.end()

def blade():
    p=Geo('LimenBlade')
    a=pi/6
    # Hinge points flank the root of a latch, not the wedge itself.
    for s in sides:
        b=a+spread*s
        rb(p,2.336,b,-.581,(.498,.154,.107),satin,.021)
        rb(p,2.366,b,-.542,(.356,.132,.072),lead,.015)
        p.drum(at(pin,b,-.499),.058,.137,lead,28,Z,.006)
        p.drum(at(pin,b,-.477),.073,.059,ox,28,Z,.006)
        rb(p,2.237,b,-.378,(.157,.218,.327),satin,.023)
        rb(p,2.212,b,-.206,(.228,.176,.237),steel,.018)
        bolt(p,2.192,b,-.079,.028)
        # Bored cheeks with opposing shaft clearances.
        p.lathe(at(hinge,a,knuckle)+at(.108*s,a+pi/2,0),
            [(-.029,.089),(-.023,.096),(.023,.096),(.029,.089),(.029,.057),
             (-.029,.057),(-.029,.089)],lead,28,at(1,a+pi/2,0),False)
        p.box(at(2.271,a,-.163)+at(.108*s,a+pi/2,0),(.131,.056,.078),lead,.011,rz(a)@ry(-.78))
        rb(p,2.233,a+s*.051,-.242,(.174,.072,.108),ox,.024)
        rb(p,2.151,a+s*.068,-.08,(.189,.078,.1),satin,.011)
        bolt(p,2.172,a+s*.068,-.024,.013)
    # A tapered transverse section forms a stiff, hollow-backed guide.
    # Each lip is forged separately. The ochre tip overhangs its root.
    a=pi/2
    def guide(z1,z2,m,y=0,dy=0,top=0,b=.018):
        rings=[]
        for h in [z1,z1+.005,z2-.006,z2]:
            t=h/.285
            r=2.237-.408*t+top
            w=.318-.281*t
            depth=.093-.062*t
            edge=.006 if h==z1 or h==z2 else 0
            rings.append([cv(at(r,a,h)+rz(a)@V((x,y0+y,0)))
                for x,y0 in plate(depth-edge,w+dy-edge,min(b,w*.47))])
        p.p.skin(rings,m)
    guide(-.114,.012,ox)
    guide(.01,.215,lead)
    guide(.213,.249,ochre)
    guide(.247,.285,brass,b=.009)
    for s in sides:
        # Wear rails run along the outer ground facets of the petal.
        at1=V((.28*s,2.299,.018));at2=V((.06*s,1.951,.24))
        p.tube(at1,at2,.008,steel)
        rb(p,2.26,a+s*.132,-.125,(.273,.138,.239),ox,.022)
        bolt(p,2.308,a+s*.143,-.001,.019)
        rb(p,2.198,a+s*.184,-.067,(.144,.077,.069),vest,.013)
        rb(p,2.212,a+s*.184,-.029,(.092,.03,.014),fid,.004)
    arc(p,2.04,2.304,-.151,-.067,a,.341,vest)
    # Small fiducial and recoverable fasteners on each drive cartridge.
    for s in sides:
        b=pi/6+s*.53
        rb(p,2.191,b,-.049,(.154,.47,.04),black,.012)
        rb(p,2.188,b,-.024,(.12,.372,.016),brass,.004)
        stripe(p,2.188,b,-.014,4,.343,.054)
        for d in sides:bolt(p,2.193,b+d*.094,-.027,.014)
    return p.end()

def hook():
    p=Geo('LimenHook')
    # Extruded curved steel hook. The 137 mm land in the visiting ring
    # bears on the underside of the nose after it swings into position.
    p.drum(O,.084,.145,ox,32,Y,.011)
    p.drum(O,.053,.317,silver,28,Y,.004)
    for s in sides:
        p.drum(Y*s*.164,.047,.017,satin,20,Y,.003)
        p.bolt(Y*s*.172,.027,Y*s)
        p.sleeve(Y*s*.058,.076,.009,.018,bronze,28,Y)
    sections=[
       ((-.047,-.013),(.061,-.013),.061),
       ((-.053,.087),(.063,.078),.061),
       ((-.052,.137),(.042,.164),.058),
       ((-.076,.186),(.005,.231),.056),
       ((-.113,.209),(-.062,.269),.055),
       ((-.166,.227),(-.133,.286),.054),
       ((-.241,.228),(-.239,.271),.053),
       ((-.254,.239),(-.255,.251),.05)]
    def loft(seq,m,edge=.009):
        rings=[]
        for (x,h),(r,z),y in seq:
            # Local x points outwards, local z faces the visiting vessel.
            length=math.hypot(r-x,z-h)*.5
            rot=ry(-math.atan2(z-h,r-x))
            c=V(((x+r)*.5,0,(h+z)*.5))
            rings.append([cv(c+rot@V((u,v,0))) for u,v in plate(length,y,edge)])
        p.p.skin(rings,m)
    loft(sections,steel)
    # Only the final bearing land has the bright polished finish.
    p.box((-.204,0,.231),(.081,.091,.0255),chrome,.005)
    for s in sides:
        for x,z,d in [(.003,.092,.022),(-.052,.215,.015),(-.162,.254,.01)]:
            v=V((x,s*.057,z))
            p.drum(v,d,.012,ox,14,Y)
            p.drum(v+Y*(s*.005),d*.57,.009,black,8,Y)
    return p.end()

def joint(p,a,reverse=False):
    q=V(a)
    p.drum(q,.118,.198,lead,24,X,.02)
    p.drum(q+X*.098,.102,.021,ox,28,X,.003)
    p.drum(q+X*.11,.093,.013,steel,28,X,.003)
    p.drum(q+X*.117,.061,.026,silver,12,X,.002)
    p.drum(q+X*.129,.041,.008,vest,10,X,.002)
    p.drum(q+X*.132,.021,.009,edge,6,X)
    for j in range(4):
        b=pi/4+j*pi/2
        p.drum(q+X*.118+V((0,.077*cos(b),.077*sin(b))),.007,.009,black,6,X)
    for s in sides:
        p.drum(q+X*(s*.084),.123,.019,black,28,X,.003)
        ds=-1 if reverse else 1
        pt=q+X*(s*.077)+Z*(.084*ds)
        p.box(pt,(.032,.159,.147),satin,.012)
def ram():
    p=Geo('LimenRam')
    joint(p,O,True)
    # 1.61 m of high-gloss rod. The far end always remains inside the oil
    # chamber, including at maximum commanded transverse displacement.
    p.drum(-Z*.921,.076,1.618,chrome,40,Z,.004)
    for z,r,h,m in [(.113,.108,.092,ox),(.162,.101,.023,silver),(.186,.083,.03,lead),
                     (.212,.078,.015,bronze),(.234,.078,.008,black)]:
        p.drum(-Z*z,r,h,m,28,Z,.003)
    return p.end()
def bore():
    p=Geo('LimenBore')
    joint(p,O)
    p.lathe(O,[(.115,.1),(.158,.097),(.187,.08),(.301,.08),(.369,.117),(.452,.123),
        (1.281,.123),(1.416,.107),(1.469,.107),(1.49,.091),(1.49,.078),(.631,.078),(.631,.082)],ox,32,Z,False)
    for z,r,h,m in [(.116,.103,.079,vest),(.176,.091,.03,satin),(.231,.082,.062,silver),
                  (.29,.089,.032,bronze),(.371,.126,.065,black),(.414,.127,.031,steel),
                  (.476,.128,.043,ox),(.584,.125,.111,vest),(.714,.125,.14,vest),
                  (.804,.126,.026,black),(.854,.126,.022,satin),
                  (1.116,.127,.051,black),(1.216,.129,.122,lead),(1.302,.125,.024,steel),
                  (1.331,.131,.027,black),(1.402,.13,.117,orange),(1.458,.121,.015,bronze),
                  (1.477,.104,.037,vest)]:
        if z>.695:ring(p,.079,r,z-h*.5,z+h*.5,m,32,.004)
        else:p.drum(Z*z,r,h,m,32,Z,.004)
    # Annular rod bearing, elastomer wiper and safety collar.
    ring(p,.077,.105,1.479,1.516,steel,36,.003)
    ring(p,.077,.089,1.51,1.521,cable,36,.002)
    for i in range(8):
        a=i*pi/4
        b=at(1,a,0)
        p.drum(at(.129,a,1.384),.013,.009,black,10,b)
        p.drum(at(.134,a,1.384),.007,.004,edge,6,b)
    # The braided line runs between ports on the same cylinder. It
    # therefore never has to stretch along with the moving rod.
    for d in [.323,1.217]:
        p.drum((.145,0,d),.038,.095,lead,16,X,.006)
        p.drum((.196,0,d),.032,.032,bronze,8,X)
    p.fillet([(.204,0,.323),(.238,0,.402),(.238,0,1.14),(.204,0,1.217)],.019,black,10,.058)
    p.drum((.238,0,.776),.0195,.656,satin,12,Z)
    for j in range(30):p.drum((.238,0,.457+j*.022),.021,.007,edge,10)
    for d in [.452,.483,1.081,1.109]:
        p.drum((.238,0,d),.025,.022,ox,14)
    p.box((.122,-.029,.974),(.025,.138,.217),night,.012)
    p.box((.135,-.026,.982),(.006,.099,.161),satin,.002)
    for i in range(7):p.box((.139,-.035,.921+i*.018),(.002,.049*(1+.3*(i%2)),.006),ink)
    return p.end()

def saddle():
    p=Geo('LimenSaddle')
    # Ring on the visiting vehicle. Local zero is the docking plane.
    # Wide-angle slots receive the three fixed yellow-tipped guides.
    ring(p,1.605,1.748,0,.164,steel)
    ring(p,1.628,1.701,.147,.409,vest)
    ring(p,1.538,1.661,.068,.416,black)
    ring(p,1.62,2.128,.39,.468,ox)
    ring(p,1.503,1.918,.421,.59,lead)
    ring(p,1.041,1.581,.488,.633,black)
    ring(p,1.512,1.555,.383,.466,silver)
    ring(p,1.057,1.089,.475,.514,bronze)
    for j in range(3):
        b=j*tau/3+pi/6
        for s in sides:
            a=b+s*.546
            arc(p,1.711,2.262,.039,.414,a,.594,vest,12,.016)
            arc(p,1.813,2.241,.013,.065,a,.552,satin,12)
            arc(p,1.874,2.051,.012,.027,a,.421,ox,12)
            arc(p,2.219,2.324,.117,.352,a,.541,lead,12,.014)
            for i in range(3):
                c=a+(i-1)*.148
                rb(p,2.253,c,.237,(.168,.186,.235),matt,.019)
                rb(p,2.34,c,.241,(.016,.139,.062),black,.005)
                rb(p,2.35,c,.244,(.013,.123,.039),fid,.003)
        # Three keeper blocks. Lower and upper faces of the groove are
        # explicit. The pawl contacts the shoulder and remains in view.
        arc(p,1.665,1.977,.038,.415,b,.532,lead,13)
        arc(p,1.772,2.181,.013,.131,b,.313,steel,7,.013)
        arc(p,1.973,2.181,.103,.137,b,.27,chrome,8,.004)
        for s in sides:
            rb(p,2.199,b+.16*s,.273,(.316,.255,.413),satin,.024)
            for i in (-1,1):
                rb(p,2.251,b+.16*s+.024*i,.292,(.26,.04,.379),ox,.015)
        arc(p,1.906,2.294,.337,.474,b,.417,satin)
        arc(p,1.963,2.274,.389,.524,b,.513,black)
    return p.end()

parts=[back(),spoke(),head(),blade(),hook(),bore(),ram(),saddle()]
bpy.context.view_layer.update()
samples=int(os.getenv('UMBRA_AO','16'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if samples:vertex_shade(ob,samples)
export('limen',vertex_colors=bool(samples))
if os.getenv('UMBRA_SHOT','0')=='1':
    from limen_take import shoot
    shoot(ROOT,parts)
