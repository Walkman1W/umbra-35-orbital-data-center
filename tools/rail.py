"""R-35 roof inspection vehicle. Units m. Y up and +Z towards the bow.
The datum is the running face of the rails. All hard points are machined
locally. Track, axles, joints and survey head export as separate meshes.
"""
import os,sys,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from u35_parts import *
collection('01   /   R-35   ·   Daybreak crawler')
from flight_parts import *
import insulation
foil=mat("MLI | aluminised polyimide · roof","e99e36",.963,.219)
chart="R35 · thermal detector shroud"

# Render and web materials share a palette. Prefixes select the surface
# response of the flight hull shader. Dark polymer, metal and ceramic differ.
calx=mat("Ceramic | R35 shell","dedbd3",.19,.318)
frost=mat("Ceramic | top","f1eae0",.23,.317)
tile=mat("Ceramic | flank","bdbdb6",.24,.358)
clay=mat("Ceramic | heel","aba9a4",.293,.37)
carbon=mat("Bumper | anthracite","16171d",.18,.427)
belt=mat("Seal | rim","090a0d",.161,.489)
obsidian=mat("Metal line | blue steel","292930",.799,.304)
iron=mat("Metal line | cast","48474a",.761,.266)
brushed=mat("Metal line | milled","a7a6a6",.898,.229)
nickel=mat("Metal line | bright","deded9",.949,.162)
tin=mat("Metal line | enamel","6c6c6f",.812,.252)
titan=mat("Metal line | groove","7f7c77",.91,.236)
safety=mat("Mark | deep tangerine","e98013",.34,.258)
blaze=mat("Mark | safety","f7a424",.29,.335)
oxide=mat("Mark | soot","1c1a1d",.28,.388)
chalk=mat("Mark | silk","ece2c9",.28,.483)
label=mat("Mark | badge","4b4c4f",.53,.389)
copper=mat("Cable | bronze","d07427",.807,.231)
kap=mat("Kapton | collar","cc8a34",.834,.226)
bronze=mat("Metal line | ferrule","aa7345",.88,.241)
optic=mat("Vision | sapphire","070d26",.69,.061)
pilot=mat("Marker | tracker","baf83d",.124,.164,4.1)
light=mat("Work light | sealed","ffca69",.11,.233,5.7)
amber=mat("Dock amber | test","ff9b22",.14,.217,3.32)
glass=mat("Metal line | rim","1a1426",.728,.161)
twist=mat("Fiber | umbilical","201e20",.387,.295)
def screw(p,c,n=Z,r=.011,m=brushed):
    q=V(c)
    p.drum(q,r,.32*r,obsidian,10,n)
    p.drum(q+n*r*.216,r*.753,.214*r,m,10,n)
    p.drum(q+n*r*.348,r*.326,.04*r,belt,6,n)
def screwset(p,c,n,u,v,a,b,r=.011,m=brushed):
    for i in sides:
        for j in sides:screw(p,V(c)+i*a*u+j*b*v,n,r,m)
def studring(p,c,n,u,v,a,k,r=.011,m=brushed,offset=0):
    for i in range(k):
        t=tau*(i+offset)/k
        screw(p,V(c)+a*(u*cos(t)+v*sin(t)),n,r,m)
def panel(p,c,w,h,t,s,m,R=I,b=.004):
    p.shield(plate(w/2,h/2,s),0,t,m,c,R,b)
def bezel(p,c,w,h,d,cut,m,R=I,b=.003,rim=.014):
    rings=[]
    for z,k in [(-d*.5,b),(-d*.5+b,0),(d*.5-b,0),(d*.5,b),(d*.5,rim-b),(d*.5-b,rim),(-d*.5,rim),(-d*.5,b)]:
        rings.append([cv(V(c)+R@V((x,y,z))) for x,y in plate(w/2-k,h/2-k,cut-k*.5)])
    p.p.skin(rings,m,False)
def surround(p,x,y,z,w,h,k,r=.011):
    c=V((x,y,z))
    panel(p,c,w,h,.012,.015,obsidian)
    bezel(p,c+.009*Z,w,h,.012,.015,iron,rim=.009,b=.001)
    panel(p,c+.007*Z,w-.018,h-.018,.007,.009,k,b=.002)
    for u in [-.19,.19]:p.box(c+Z*.011+u*w*X,(.002,h-.021,.003),copper)
    p.box(c+Z*.011,(w-.024,.0018,.002),bronze)
def tag(p,c,n,v,u,w,h):
    # Microtype and data gutters are physical relief. No image decal.
    for j in range(4):
        for i in range(11):
            if (j*11+i*5)%17 in (3,8,10,12):continue
            x=(i-5)*w/12
            p.box(V(c)+u*x+v*(1.5-j)*h/4,(w*(.048+.018*((5*i)%3)),h*.097,.0009),chalk,0,M([u,v,n]).transposed())
def print_plate(p,c,r,m,R=I):
    # Bold geometric R–35 stencil. Slightly separated letter cuts
    # keep the raised ink legible even in a grazing view.
    def dash(a,b,t):
        d=V((b[0]-a[0],b[1]-a[1],0))
        ctr=V(((b[0]+a[0])*.5,(a[1]+b[1])*.5,0))
        p.box(V(c)+R@(ctr*r),(r*(d.length+.025),r*t,.0011),m,.0003,R@rz(math.atan2(d.y,d.x)))
    def run(points,t=.168):
        for a,b in zip(points,points[1:]):dash(a,b,t)
    run([(-1.631,-.498),(-1.631,.449),(-1.126,.449),(-1.004,.338),(-1.004,.161),(-1.157,.026),(-1.62,.026)])
    run([(-1.308,.013),(-.954,-.486)])
    run([(-.799,-.023),(-.422,-.023)])
    run([(-.237,.449),(.322,.449),(.419,.337),(.419,-.34),(.308,-.431),(-.269,-.431)])
    run([(-.083,.039),(.414,.039)],.157)
    run([(.841,.45),(1.448,.45)])
    run([(.903,.456),(.857,.044),(1.389,.044),(1.492,-.074),(1.492,-.324),(1.385,-.437),(.771,-.437)])
def drive():
    # Rail contact at R = 117 mm. Rings at both shoulders are recessed.
    p=Geo('RailTread')
    p.lathe(O,[(-.115,.071),(-.105,.092),(-.098,.097),(-.094,.097),(-.09,.112),(-.085,.117),(-.038,.117),
        (-.035,.113),(-.031,.113),(-.028,.117),(.028,.117),(.031,.113),(.035,.113),(.038,.117),(.085,.117),
        (.09,.112),(.094,.097),(.098,.097),(.105,.092),(.115,.071)],carbon,56,X)
    for i in sides:
        p.drum(i*.101*X,.101,.012,iron,40,X,.003)
        p.drum(i*.111*X,.079,.014,brushed,36,X,.002)
        p.sleeve(i*.117*X,.067,.002,.006,obsidian,36,X)
        p.drum(i*.119*X,.042,.011,nickel,28,X,.002)
        for j in range(8):
            k=j*pi/4
            p.drum((i*.12,.054*cos(k),.054*sin(k)),.005,.008,iron,8,X)
    for n in range(30):
        a=tau*n/30
        for k in [-1,1]:
            p.box((k*.065,.1168*cos(a),.1168*sin(a)),(.039,.00019,.00158),obsidian,0,rx(a))
    return p.end()
def keeper():
    p=Geo('RailFollower')
    p.lathe(O,[(-.023,.024),(-.019,.038),(-.014,.041),(.014,.041),(.017,.039),(.023,.024)],iron,32,X)
    p.sleeve(O,.039,.002,.023,brushed,32,X)
    for i in sides:
        p.drum(i*.022*X,.024,.008,carbon,20,X)
        p.drum(i*.029*X,.014,.009,nickel,20,X,.002)
    return p.end()
def claw():
    p=Geo('RailClaw')
    for s in sides:
        x=s*.139
        # Box-section idle bogie neck. The return rollers run below
        # the overhanging rail head on both sides of the central web.
        poly=[(-.139,-.091),(-.108,-.132),(.074,-.132),(.105,-.104),(.141,.124),(.117,.212),(.066,.249),(-.113,.249),(-.161,.218)]
        p.shield(poly,x,.027,iron,rot=ry(pi/2),edge=.004)
        p.shield([(-.104,-.09),(-.083,-.114),(.052,-.114),(.078,-.076),(.112,.095),(.076,.177),(-.092,.17)],
            x+s*.014,.009,tin,rot=ry(pi/2),edge=.002)
        for y,z,r in [(.117,0,.069),(-.097,.044,.031),(-.097,-.061,.031)]:
            p.drum((s*.164,y,z),r,.022,obsidian,24,X,.003)
            p.drum((s*.177,y,z),r*.724,.011,brushed,20,X,.002)
            p.drum((s*.184,y,z),r*.482,.011,nickel,6,X,.002)
            p.drum((s*.19,y,z),r*.218,.002,carbon,6,X)
            if y<0:p.drum((s*.109,y,z),.012,.068,brushed,12,X)
        for z in [-.074,.082]:
            for y in [.214,.016]:screw(p,(s*.154,y,z),X*s,.008)
        # Nose guard follows the extrusion over the axle.
        p.lathe((x,.117,0),[(-.017,.09),(-.015,.119),(.015,.119),(.017,.098)],brushed,32,X)
        p.drum((s*.167,.117,0),.093,.016,iron,36,X,.003)
        p.drum((s*.178,.117,0),.075,.013,brushed,32,X,.003)
        p.drum((s*.186,.117,0),.046,.012,obsidian,24,X,.002)
        p.drum((s*.197,.117,0),.031,.023,titan,8,X,.002)
        p.drum((s*.21,.117,0),.019,.008,iron,6,X)
        studring(p,(s*.186,.117,0),s*X,Y,Z,.062,6,.007)
    p.box((0,.26,.012),(.32,.05,.228),obsidian,.01)
    p.box((0,.292,.008),(.351,.039,.215),iron,.008)
    for z in [-.082,.084]:
        for x in [-.138,.138]:p.drum((x,.261,z),.026,.081,nickel,12,Y)
    for x in [-.041,.026]:p.box((x,.261,.127),(.015,.022,.016),safety,.002)
    return p.end()

def truck():
    p=Geo('RailBody')
    # Lower load deck and four corner sockets.
    p.box((0,.204,0),(.545,.161,1.657),obsidian,.029)
    panel(p,(0,.278,0),1.161,1.638,.068,.093,iron,rx(-pi/2),.008)
    for s in sides:
        p.box((s*.593,.291,0),(.163,.156,1.016),carbon,.02)
        p.box((s*.659,.288,0),(.077,.122,.989),obsidian,.01)
        for i in range(7):
            p.box((s*.671,.207,.375-.121*i),(.055,.056,.091),iron,.008)
            p.box((s*.7,.207,.375-.121*i),(.004,.032,.055),carbon,.0016)
        for j in sides:
            p.box((s*.435,.302,j*.721),(.372,.086,.285),carbon,.019)
            p.box((s*.435,.307,j*.861),(.286,.061,.04),obsidian,.008)
            p.drum((s*.435,.301,j*.871),.027,.179,tin,16,X)
            for x in [.349,.526]:
                screw(p,(s*x,.298,j*.882),j*Z,.012)
            # Orange handholds with sockets for the station manipulator.
            p.box((s*.692,.375,j*.637),(.071,.213,.307),tin,.017)
            panel(p,(s*.727,.373,j*.637),.27,.191,.039,.045,tile,ry(s*pi/2),.007)
            panel(p,(s*.749,.38,j*.64),.15,.079,.011,.021,carbon,ry(s*pi/2),.003)
            for k in range(5):
                p.box((s*.756,.382,j*.64+(k-2)*.024),(.009,.061,.005),iron,.001,rx(-.258))
            for a in sides:
                for b in sides:screw(p,(s*.749,.376+.055*a,j*.64+.095*b),s*X,.008)
    # Armored sloping nose, service end and the dark parting line.
    panel(p,(0,.391,0),1.33,1.746,.187,.085,calx,rx(-pi/2),.021)
    for j in sides:
        p.box((0,.344,j*.861),(1.053,.08,.079),iron,.018)
        panel(p,(0,.364,j*.905),.674,.145,.064,.024,calx,ry(pi/2*(1-j)),.008)
        p.box((0,.203,j*.854),(.416,.136,.108),iron,.026)
        panel(p,(0,.211,j*.91),.362,.102,.023,.014,carbon,ry((1-j)*pi/2),.003)
        panel(p,(0,.214,j*.924),.308,.072,.015,.011,iron,ry((1-j)*pi/2),.002)
        for u in [-1,1]:
            p.box((u*.101,.203,j*.939),(.059,.049,.022),obsidian,.004)
            p.drum((u*.101,.204,j*.953),.013,.012,tin,8,Z)
    p.box((0,.376,0),(1.272,.097,1.936),obsidian,.029)
    p.box((0,.418,0),(1.29,.063,1.81),carbon,.018)
    # Formed lid with a bevel along the entire break. The paint, identifier,
    # louvers and screw heads lie on the same angled seating plane.
    angle=-math.atan2(.114,.145)
    poly=[(-.989,.421),(-.929,.366),(.927,.366),(.989,.421),(.844,.535),(-.844,.535)]
    # Convert local (z,y) to the RHS plane of the shell.
    p.shield([(-z,y) for z,y in reversed(poly)],0,1.271,calx,rot=ry(pi/2),edge=.01)
    r=rx(angle)
    # top face normal has positive Y and Z.
    for j in sides:
        S=ry(0 if j>0 else pi)
        T=S@r
        pos=V((0,.478,.9165*j))
        axis=T@Z
        # Angled identification plate.
        b=pos+axis*.004
        panel(p,b,1.162,.173,.005,.02,calx,T,.002)
        print_plate(p,b+T@V((-.235,.019,.0034)),.068,oxide,T)
        for i in range(5):
            p.box(b+T@V((-.332+i*.045,-.05,.0031)),(.037,.028,.0012),oxide,.0003,T@rz(-.436))
        q=b+T@V((.239,.009,.009))
        panel(p,q,.293,.111,.023,.026,iron,T,.005)
        panel(p,q+axis*.013,.264,.074,.009,.012,belt,T,.002)
        for i in range(15):
            p.box(q+T@V(((i-7)*.0155,0,.019)),(.003,.056,.004),obsidian,0,T@rz(-.336))
        bezel(p,q+axis*.016,.286,.105,.014,.022,titan,T,.002,.014)
        for i in sides:
            for a in sides:screw(p,b+T@V((i*.541,a*.052,.002)),axis,.0104)
            p.box(b+T@V((i*.417,0,.0031)),(.0025,.158,.001),iron,0,T)
        p.box((0,.394,.986*j),(.322,.087,.048),tile,.009)
        p.box((0,.39,j*1.008),(.293,.078,.024),iron,.009)
        if j>0:
            for s in [-1,1]:surround(p,s*.079,.392,1.02,.114,.062,light if s>0 else carbon)
        else:
            for s in [-1,1]:p.box((.085*s,.397,-1.022),(.089,.032,.009),amber,.003)
        for x in [-.527,-.309,.309,.527]:
            p.box((x,.397,j*.988),(.071,.039,.018),clay,.003)
            screw(p,(x,.397,j*.999),j*Z,.008)
    for s in sides:
        R=ry(s*pi/2)
        panel(p,(s*.663,.389,0),1.092,.218,.063,.036,clay,R,.009)
        panel(p,(s*.694,.398,0),1.039,.199,.033,.018,tile,R,.005)
        for z in (-.433,-.071,.41):
            for y in [.348,.468]:screw(p,(s*.713,y,z),s*X,.009)
        for i in range(5):
            p.box((s*.711,.385,-.343+.044*i),(.003,.069,.021),carbon,0,rx(-.27))
        ff=V((s*.714,.399,.169))
        panel(p,ff,.366,.203,.012,.009,label,R,.003)
        print_plate(p,ff+R@V((-.04,.053,.007)),.039,chalk,R)
        tag(p,ff+R@V((-.009,-.033,.007)),X*s,Y,R@X,.237,.071)
        screwset(p,ff+s*.007*X,s*X,Y,Z,.078,.159,.007)
        # Black runner and tall folded U rail, bright orange tubular guard.
        p.box((s*.574,.543,.032),(.111,.039,1.531),iron,.008)
        for j in sides:
            p.box((s*.571,.556,.032+.663*j),(.105,.043,.13),tin,.008)
            p.drum((s*.571,.582,.032+.663*j),.037,.021,iron,20,Y,.004)
        p.fillet([(s*.571,.567,-.631),(s*.571,.656,-.618),(s*.571,.656,.694),(s*.571,.567,.695)],.0225,safety,14,.077)
        for z in [.583,.367,-.495,-.217]:p.drum((s*.571,.656,z),.0236,.009,copper,18,Z)
        for j in sides:
            panel(p,(s*.282,.537,j*.626),.376,.297,.018,.018,frost,rx(-pi/2))
            screwset(p,(s*.282,.547,j*.626),Y,X,Z,.159,.118,.008)
            for a in range(4):p.box((s*.266,.547,j*.626+(a-1.5)*.022),(.147,.003,.007),obsidian)
        p.box((s*.686,.288,-.532),(.067,.067,.152),carbon,.011)
        p.fillet([(s*.69,.285,-.516),(s*.77,.285,-.589),(s*.764,.562,-.594),(s*.579,.562,-.59)],.021,safety,12,.059)
    # Power connectors, turntable and inspection socket.
    panel(p,(0,.545,0),.939,.971,.027,.109,tile,rx(-pi/2))
    panel(p,(0,.574,0),.844,.859,.054,.116,obsidian,rx(-pi/2),.012)
    panel(p,(0,.601,0),.823,.817,.022,.139,iron,rx(-pi/2))
    for i in sides:
        for j in sides:screw(p,(i*.311,.613,j*.311),Y,.013)
    p.lathe((0,.624,0),[(-.024,.314),(-.017,.353),(.015,.353),(.018,.342),(.03,.342),(.032,.317)],brushed,64,Y)
    studring(p,(0,.657,0),Y,X,Z,.312,16,.011,iron,.5)
    p.drum((0,.659,0),.292,.027,belt,64,Y)
    for i in range(20):
        t=tau*i/20
        p.box(ry(t)@V((0,.625,.351)),(.069,.037,.009),iron,.004,ry(t))
        screw(p,ry(t)@V((0,.625,.357)),ry(t)@Z,.011,nickel)
    return p.end()

def swivel():
    p=Geo('RailTurret')
    p.lathe(O,[(-.151,.242),(-.143,.279),(-.132,.279),(-.129,.271),(-.092,.271),(-.09,.279),(-.08,.279),(-.064,.258)],brushed,64,Y)
    for y in [-.134,-.089,-.072]:p.sleeve((0,y,0),.277,.003,.009,nickel,64,Y)
    p.sleeve((0,-.092,0),.273,.0018,.012,obsidian,64,Y)
    p.drum((0,-.061,0),.251,.009,iron,64,Y,.002)
    p.box((0,-.041,-.01),(.388,.068,.273),iron,.016)
    for i in sides:
        p.box((i*.14,.005,-.012),(.068,.165,.233),tile,.021)
        p.drum((i*.14,0,0),.097,.075,iron,40,X,.008)
        p.drum((i*.182,0,0),.078,.019,brushed,36,X,.004)
        p.drum((i*.194,0,0),.066,.017,iron,36,X,.004)
        p.drum((i*.205,0,0),.03,.012,nickel,16,X,.003)
        p.drum((i*.213,0,0),.018,.006,carbon,8,X)
        studring(p,(i*.204,0,0),i*X,Y,Z,.051,8,.006)
        for j in range(7):
            a=i*(.812+.085*j)
            p.box(ry(a)@V((0,-.11,.271)),(.002,.015+(j%3==0)*.012,.002),oxide,0,ry(a))
    p.box((0,-.043,-.204),(.134,.087,.054),carbon,.011)
    p.drum((0,-.031,-.235),.04,.037,brushed,20,Z,.002)
    return p.end()

def umbilical(p,path,r,shields=()):
    p.fillet(path,r,twist,12,r*2.3)
    # Strain relief rings are perpendicular to the actual run.
    for i,t in shields:
        a,b=V(path[i]),V(path[i+1]);d=(b-a).normalized();c=a+(b-a)*t
        p.drum(c,r*1.27,r,brushed,16,d,.002)
        for k in sides:p.drum(c+k*r*.41*d,r*1.303,r*.15,iron,16,d)
def link(second=False):
    L=.753 if second else .538
    p=Geo('RailFore' if second else 'RailBoom')
    w=.139 if second else .185
    h=.071 if second else .082
    # Chamfered cast rails, a fairing on each side, nested at the elbow.
    p.box((0,0,L*.5),(w-.012,h*1.884,L-.058),iron,.024)
    for i in sides:
        R=ry(pi/2)
        hull=[(-L+.021,-h+.019),(-L+.041,-h),(-.081,-h),(-.039,-h+.026),(-.035,h-.035),(-.066,h),(-L+.066,h),(-L+.021,h-.036)]
        p.shield(hull,i*w*.485,.025,calx,rot=R,edge=.005)
        c=V((i*(w*.485+.013),0,L*.5))
        panel(p,c,L-.161,h*1.602,.004,.021,obsidian,R,.0012)
        panel(p,c+X*i*.0028,L-.171,h*1.509,.006,.019,frost,R,.0016)
        screwset(p,c+X*i*.006,i*X,Y,Z,h*.493,(L-.213)*.5,.006)
        for y in sides:
            p.box((0,y*h*.913,L*.496),(w*.89,.019,L-.158),tile,.003)
            p.box((0,y*(h*.913+.012),L*.508),(w*.406,.006,L-.24),iron,.002)
        if second:
            for j in range(3):p.box((i*(w*.485+.02),-.021,.212+.017*j),(.003,.028,.006),oxide,0,rx(-.31))
    for j in [0,1]:
        z=L*j
        r=.074 if second and j else .089
        p.drum((0,0,z),r,w+.028,iron,48,X,.006)
        p.drum((0,0,z),r*.917,w+.041,brushed,40,X,.004)
        if (second and not j) or (not second and j):
            if second:continue
            p.drum((0,0,z),.099,.206,tile,48,X,.006)
            p.drum((0,0,z),.089,.224,brushed,48,X,.005)
            for i in sides:
                p.drum((i*.116,0,z),.079,.014,iron,40,X,.003)
                p.drum((i*.124,0,z),.069,.007,titan,40,X,.002)
                studring(p,(i*.129,0,z),i*X,Y,Z,.052,8,.0067,obsidian,.5)
                p.sleeve((i*.128,0,z),.065,.001,.003,nickel,40,X)
    # Flexible sleeve is carried by the link and enters an axial gland.
    if second:
        umbilical(p,[(0,.038,.001),(0,.119,.021),(0,.127,.121),(0,.122,L-.125),(.011,.104,L-.052),(.011,.009,L-.008)],.014,[(2,.15),(2,.78)])
        for z in [.161,.569]:
            p.box((0,.095,z),(.047,.052,.029),titan,.005)
    else:
        umbilical(p,[(0,-.015,-.084),(0,-.119,-.075),(0,-.141,.026),(0,-.133,L-.072),(0,-.117,L+.036),(0,-.035,L+.112),(0,.053,L+.112),(0,.106,L+.07)],.022,[(2,.24),(2,.77),(4,.42)])
        for z in [.096,.329]:p.box((0,-.107,z),(.064,.063,.036),iron,.004)
    return p.end()

def knuckle():
    p=Geo('RailWrist')
    p.lathe(O,[(-.086,.05),(-.076,.075),(-.05,.084),(-.004,.084),(0,.072),(.058,.072),(.069,.051)],obsidian,40,Z)
    for i in sides:
        p.drum((i*.086,0,0),.06,.046,tin,32,X,.004)
        p.sleeve((i*.11,0,0),.049,.005,.012,brushed,32,X)
        p.drum((i*.117,0,0),.038,.012,iron,32,X,.002)
        studring(p,(i*.124,0,0),i*X,Y,Z,.028,6,.005,nickel,.5)
    p.drum((0,0,.076),.084,.029,nickel,48,Z,.003)
    p.drum((0,0,.096),.097,.031,tile,48,Z,.004)
    p.sleeve((0,0,.116),.087,.006,.009,iron,42,Z)
    # The outboard stop leaves room between the cast rear of the
    # camera and the cable gland at maximum backward inclination.
    p.drum((0,0,.138),.067,.058,iron,40,Z,.006)
    for k in range(4):
        p.sleeve((0,0,.122+k*.009),.068,.005,.006,obsidian,36,Z)
    p.sleeve((0,0,.159),.075,.005,.011,brushed,40,Z)
    return p.end()

def camera():
    p=Geo('RailHead')
    # Horizontal stereo housing with independent VIS / ranging objectives.
    panel(p,(0,0,.004),.526,.242,.283,.047,calx,I,.012)
    panel(p,(0,0,-.136),.451,.209,.045,.046,tile,I,.009)
    panel(p,(0,0,.133),.514,.234,.046,.041,iron,I,.006)
    panel(p,(0,0,.156),.478,.207,.013,.04,belt)
    bezel(p,(0,0,.163),.517,.241,.031,.044,obsidian,I,.004,.022)
    bezel(p,(0,0,.171),.51,.233,.018,.041,brushed,I,.002,.009)
    bezel(p,(0,0,.156),.458,.182,.029,.03,carbon,I,.002,.014)
    for x in [-.229,.23]:
        for y in sides:screw(p,(x,.073*y,.181),Z,.0069,iron)
    for x,r in [(-.108,.082),(.068,.059)]:
        p.drum((x,0,.17),r,.026,iron,48,Z,.002)
        p.sleeve((x,0,.182),r*.886,r*.07,.018,glass,48,Z)
        p.sleeve((x,0,.189),r*.801,r*.024,.012,brushed,48,Z)
        p.drum((x,0,.186),r*.762,.013,optic,48,Z)
        p.sleeve((x,0,.194),r*.748,r*.029,.008,carbon,48,Z)
        for i in range(6):
            k=i*pi/3
            p.box((x+r*.901*cos(k),r*.901*sin(k),.193),(.003,.007,.005),titan,.001,rz(k))
    for i in [-1,1]:
        p.drum((.082,i*.021,.198),.0062,.004,pilot,12)
        p.drum((.051,i*.013,.198),.0033,.004,pilot,10)
    surround(p,.178,-.001,.175,.064,.091,light)
    p.box((0,.128,.034),(.324,.021,.157),clay,.008)
    p.box((0,.142,.034),(.258,.012,.115),carbon,.004)
    for i in range(14):
        p.box((-.115+i*.0176,.151,.034),(.007,.014,.103),iron,.002)
    for i in sides:
        panel(p,(i*.262,.004,0),.193,.111,.018,.015,tile,ry(i*pi/2))
        screwset(p,(i*.272,.004,0),i*X,Y,Z,.034,.073,.007)
        p.box((i*.167,-.132,-.016),(.055,.029,.112),iron,.008)
        p.box((i*.167,-.15,.011),(.048,.021,.045),safety,.004)
    return p.end()
def optics():
    p=Geo('RailGlass')
    p.lathe(O,[(.0,.06),(.0045,.055),(.0073,.045),(.0091,.037),(.0108,.027),(.012,.013),(.0124,.0015)],optic,56,Z)
    return p.end()

def way():
    p=Geo('RailSection')
    # 13 half-bay joints from 6.870 to 55.490 m aft. The 0.174 m cap
    # overhang gives two keeper wheels a race on either side of the web.
    length=3.74
    p.box((0,-.292,0),(1.262,.055,3.715),iron,.011)
    p.box((.05,-.486,0),(1.249,.329,3.726),clay,.016)
    p.box((.799,-.517,0),(.224,.442,3.727),iron,.014)
    p.box((1.247,-.569,0),(.762,.312,3.719),tile,.009)
    p.box((1.615,-.555,0),(.064,.294,3.732),iron,.007)
    for i in [-1,1]:
        p.box((1.648,-.65,i*.937),(.103,.322,1.788),clay,.018)
        p.box((1.701,-.612,i*.945),(.066,.141,1.674),tin,.009)
    p.box((0,-.252,0),(.522,.055,3.692),clay,.006)
    for i in sides:
        x=i*.435
        p.box((x,-.028,0),(.174,.056,length),brushed,.004)
        p.box((x,-.107,0),(.056,.107,length),titan,.002)
        p.box((x,-.165,0),(.223,.026,length),iron,.005)
        for d in sides:
            p.box((x+.052*d,-.0004,0),(.006,.001,3.724),nickel)
            p.box((x+.087*d,-.017,0),(.0012,.004,3.73),nickel)
            p.box((x+.085*d,-.039,0),(.005,.008,3.735),titan)
        p.box((i*.279,-.218,0),(.028,.043,length),obsidian)
        for j in [-1,0,1]:
            z=j*1.247
            p.box((x,-.213,z),(.181,.092,.38),tin,.008)
            p.box((x,-.25,z),(.256,.029,.42),iron,.004)
            p.box((x,-.355,z),(.204,.127,.312),obsidian,.014)
            for d in sides:p.drum((x+d*.079,-.15,z+.083),.014,.008,brushed,6,Y)
    # Cable trays and thermal isolation mounts, separate from the track.
    p.box((.824,-.316,0),(.256,.109,3.705),clay,.009)
    for i in range(3):
        x=.733+.078*i
        p.drum((x,-.211,0),.038 if i<2 else .028,length,twist if i<2 else copper,12,Z)
    for j in [-1,0,1]:
        z=1.214*j
        p.box((.809,-.251,z),(.267,.036,.123),iron,.008)
        for i in range(3):
            p.drum((.733+i*.078,-.211,z),.043 if i<2 else .034,.119,brushed,12,Z)
        p.box((.81,-.179,z),(.263,.026,.081),brushed,.005)
    for j in [-1,1]:
        z=.916*j
        panel(p,(0,-.22,z),.446,1.708,.021,.034,tile,rx(-pi/2))
        for i in sides:
            for d in sides:p.drum((.18*i,-.205,z+.778*d),.014,.01,iron,6,Y)
        p.box((0,-.207,z-.68),(.318,.007,.051),obsidian,.001)
    return p.end()

def pod():
    p=Geo('RailReader')
    # An IR calibration patch and an electrical test port on each bay.
    # Optical centre of the hot target is the origin of this mesh.
    p.box((0,-.266,0),(.49,.372,1.12),clay,.035)
    for d in sides:
        p.box((0,-.286,.371*d),(.509,.401,.241),iron,.013)
        p.box((.217,-.202,.368*d),(.118,.177,.213),tin,.019)
        p.box((.116,-.067,.793*d),(.174,.041,.501),carbon,.011)
        p.box((0,-.181,d*1.28),(.435,.065,1.383),tile,.015)
        p.box((0,-.296,d*1.28),(.334,.215,1.261),clay,.019)
        for k in range(7):
            p.box((0,-.144,d*(.781+k*.042)),(.329,.018,.024),obsidian,.004)
        panel(p,(0,-.133,d*1.501),.396,.856,.041,.041,calx,rx(-pi/2))
        screwset(p,(0,-.11,d*1.501),Y,X,Z,.157,.389,.01)
    panel(p,(0,-.098,0),.557,1.18,.094,.048,calx,rx(-pi/2),.009)
    panel(p,(0,-.048,0),.441,.536,.023,.045,obsidian,rx(-pi/2))
    p.drum((0,-.032,0),.169,.019,brushed,32,Y,.003)
    p.drum((0,-.019,0),.145,.017,belt,32,Y,.002)
    p.drum((0,-.008,0),.112,.014,carbon,32,Y,.001)
    p.sleeve((0,-.011,0),.119,.005,.019,copper,32,Y)
    for j in range(4):
        R=ry(j*pi/2)
        p.box(R@V((0,-.004,.107)),(.018,.007,.05),safety,0,R)
    p.drum((0,-.006,0),.027,.012,safety,24,Y,.002)
    screwset(p,(0,-.032,0),Y,X,Z,.163,.197,.009)
    for i in sides:
        p.drum((.118*i,-.04,.381),.064,.046,iron,20,Y,.003)
        p.drum((.118*i,-.013,.381),.048,.016,brushed,16,Y,.002)
        p.drum((.118*i,-.002,.381),.032,.016,carbon,10,Y)
        for j in range(3):
            a=j*tau/3
            p.drum((.118*i+.019*sin(a),.007,.381+.019*cos(a)),.004,.007,kap,8,Y)
    for n in range(6):
        p.box((-.164+.065*n,-.049,-.376),(.036,.008,.147),safety if n!=5 else oxide,.002,ry(.329))
    return p.end()

def insulation_bay():
    # Rounded shoulder boxes along the thermal return. Each return block
    # sits between two shutters. Compression bands mask the sewn joints.
    p=Geo('RailThermal')
    rnd=random.Random(39);uv={}
    c=V((1.295,-.296,0))
    p.box(c,(.677,.29,3.411),tile,.031)
    p.box(c+V((.312,-.021,0)),(.222,.294,3.416),clay,.035)
    panel(p,c+V((.027,.151,0)),.593,1.728,.027,.071,obsidian,rx(-pi/2))
    panel(p,c+V((.027,.175,0)),.557,1.701,.033,.057,calx,rx(-pi/2))
    screwset(p,c+V((.027,.188,0)),Y,X,Z,.231,.779,.014)
    p.box(c+V((.027,.198,-.382)),(.416,.023,.526),carbon,.01)
    for i in range(13):
        p.box(c+V((.027,.212,-.597+i*.036)),(.393,.021,.013),titan,.002,rx(-.367))
    panel(p,c+V((.027,.203,.37)),.459,.604,.026,.044,frost,rx(-pi/2))
    for i in [-1,1]:
        p.box(c+V((.027+.165*i,.217,.419)),(.049,.017,.198),tin,.004)
        p.box(c+V((.027+.165*i,.226,.419)),(.024,.006,.126),carbon,.002)
    for d in [-1,1]:
        depth=1.241*d
        rings=[]
        start=len(p.p.f)
        m=16;n=6
        for i in range(m+1):
            z=depth+.546*(i/m-.5)
            ring=[]
            for j in range(n*8):
                k,v=divmod(j,n);t=v/n
                q=V(plate(.412,.223,.092)[k]).lerp(V(plate(.412,.223,.092)[(k+1)%8]),t)
                ease=sin(pi*i/m)
                f=.011*abs(cos(i*.674+j*1.383))+.007*sin(j*.417+2.28*i)+rnd.uniform(-.009,.011)
                q+=q.normalized()*f*ease
                ring.append(cv(c+V((q.x+.04,q.y,z))))
            rings.append(ring)
        p.p.skin(rings,foil,False,wrinkle=True)
        for i in range(m):
            for j in range(n*8):
                u=(j%(4*n))/(4*n);v=i/m;idx=start+2*(i*8*n+j)
                uv[idx]=((u,v),(u+1/(4*n),v),(u+1/(4*n),v+1/m))
                uv[idx+1]=((u,v),(u+1/(4*n),v+1/m),(u,v+1/m))
        for j in [-.27,.27]:
            panel(p,c+V((.04,0,depth+j)),.839,.458,.038,.087,kap,I,.007)
            panel(p,c+V((.04,0,depth+j*1.111)),.852,.467,.038,.087,iron,I,.007)
    ob=p.end()
    insulation.unfold(ob.data,uv,chart)
    return ob
def ends():
    p=Geo('RailBuffer')
    p.box((0,-.176,0),(1.406,.131,.218),iron,.02)
    for i in sides:
        p.box((i*.435,.001,0),(.29,.341,.094),iron,.017)
        p.drum((i*.435,.096,.079),.086,.091,carbon,24,Z,.005)
        p.drum((i*.435,.096,.097),.094,.021,safety,24,Z,.003)
        p.box((i*.639,.09,0),(.078,.076,.072),amber,.017)
    return p.end()

parts=[way(),pod(),insulation_bay(),ends(),drive(),keeper(),claw(),truck(),swivel(),link(),link(True),knuckle(),camera(),optics()]
bpy.context.view_layer.update()
n=int(os.getenv('UMBRA_AO','18'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if n:vertex_shade(ob,n)
if os.getenv('UMBRA_NATIVE_ONLY','0')!='1':
    export('rail',vertex_colors=bool(n),texcoords=True)
if os.getenv('UMBRA_CHECK','0')=='1':
    from rail_guard import inspect
    inspect(ROOT,parts)
if os.getenv('UMBRA_SHOT','0')=='1':
    insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png',chart,1.14)
    from rail_take import shoot
    shoot(ROOT,parts)
