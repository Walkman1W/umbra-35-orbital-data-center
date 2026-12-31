"""ECHO / 01. Articulated optical receiving terminal for UMBRA 35.
Run only using a background Blender with factory defaults.
+Y is up, +Z is the station's zero azimuth, in the game frame.
"""
import sys,os,json,math
from math import radians,atan2,ceil,floor,sqrt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from flight_parts import *
studio=ROOT/'outputs'/'Studio'
s=scene
collection('01   /   Headland • optical receiving station')
HEIGHT=3.382
FORWARD=2.945
LATERAL=1.327
GROUND=8.596
N=96
ivory=mat('Ceramic | Echo','e1e0d8',.218,.416)
pearl=mat('Ceramic | Pearl','fff4e5',.282,.379)
mist=mat('Ceramic | Chalk','bfc6cb',.346,.456)
basalt=mat('Baffle | Night','111519',.228,.671)
carbon=mat('Baffle | Internal','020306',.149,.616)
rail=mat('Rail | enamel','f6ac22',.36,.326)
oxide=mat('Weather | anodized','5d6573',.722,.382)
strap=mat('Weather | graphite','343942',.771,.36)
panel=mat('Ceramic | Slate','39465a',.521,.34)
rubber=mat('Pipe | bellows','15181d',.158,.732)
navy=mat('Baffle | Blue','1e3350',.512,.341)
chrome=mat('Electrum | brushed','a9b0be',.946,.258)
milled=mat('Electrum | machined','e2d6cb',.91,.213)
brass=mat('Frame | bronze','de9341',.842,.28)
ink=mat('Mark | Carbon','0c1016',.281,.675)
teal=mat('Filter | Deep sea','04273f',.66,.07)
glass=mat('Receptor | Crown','073147',.842,.041)
am=mat('Dock amber | Rail','ffac4f',.142,.242,8.5)
lt=mat('Marker | Link','56c4ff',.135,.21,3.18)
ground=mat('Pad | Granite','414550',.257,.48)
antiskid=mat('Pad | mesh','27282c',.719,.384)
caution=mat('Ceramic | safety','ee670e',.284,.383)
rock=mat('Cliff | pumice','302e32',.127,.811)
dark=mat('Cliff | basalt','201d22',.17,.596)
rift=mat('Cliff | grit','62524b',.19,.843)

class G(Geo):
    def curve(self,path,t,m,r,n=10):self.fillet(path,t,m,n,r)
    def ring(self,at,path,m,n=64,d=Z,smooth=True):
        self.p.lathe(cv(at),path+[path[0]],m,n,cv(d),False,smooth=smooth)
    def wall(self,at,rIn,rOut,h,m,n=64,d=Z,edge=.003):
        e=min(edge,h*.284,(rOut-rIn)*.362)
        self.ring(at,[(-h/2,rOut-e),(-h/2+e,rOut),(h/2-e,rOut),(h/2,rOut-e),
                (h/2,rIn+e),(h/2-e,rIn),(-h/2+e,rIn),(-h/2,rIn+e)],m,n,d,smooth=e>0)
    def yaw(self,y,r0,r1,h,m,n=N,b=.007):
        self.wall(Y*y,r0,r1,h,m,n,Y,b)
    def torus(self,where,r,w,m,n=64,d=Z,sides=8):
        self.ring(where,[(w*sin(tau*j/sides),r+w*cos(tau*j/sides)) for j in range(sides)],m,n,d)
    def seg(self,at,rot,r0,r1,h,a0,a1,m,n=6):
        # Counterclockwise polar sector in the local XY plane.
        rings=[]
        for j in range(n+1):
            a=a0+(a1-a0)*j/n
            d=V((cos(a),sin(a),0))
            rings.append([cv(V(at)+rot@(d*r+Z*z)) for r,z in [(r0,-h/2),(r0,h/2),(r1,h/2),(r1,-h/2)]])
        self.p.skin(rings,m)
    def perforation(self,centre,rot,outer,inside,depth,m,bevel=.017):
        # Two closed, counterclockwise loops, with corresponding vertices.
        # Face order makes the empty opening and its visible internal chamfer.
        outer,inside=list(map(V,outer)),list(map(V,inside))
        h=depth/2
        def loop(profile,delta,z):
            points=[]
            for j,v in enumerate(profile):
                tangent=(profile[(j+1)%len(profile)]-profile[j-1]).normalized()
                n=V((-tangent.y,tangent.x))
                u=v+n*delta
                points.append(cv(V(centre)+rot@V((u.x,u.y,z))))
            return points
        e=bevel
        rings=[loop(outer,0,-h+e),loop(outer,0,h-e),loop(outer,e,h),loop(inside,-e,h),
            loop(inside,0,h-e),loop(inside,0,-h+e),loop(inside,-e,-h),loop(outer,e,-h)]
        self.p.skin(rings+[rings[0]],m,False)
    def cap(self,p,r,m=steel,axis=Y,n=8):
        self.drum(p,r,r*.57,m,n,axis)
        self.drum(V(p)+axis*(r*.36),r*.525,r*.155,basalt,6,axis)
    def boxAt(self,centre,rot,size,m,b=.002):
        self.box(centre,size,m,b,rot)
    def ribbons(self,where,rot,l,w,n=4):
        for i in range(n):
            self.box(V(where)+rot@V(((i-(n-1)/2)*l*1.45,0,0)),(l,w,.004),rail,0,rot@rz(-.355))
    def label(self,txt,origin,rot,h,mat=ink):
        alphabet={
          'E':['1111','1000','1110','1000','1111'],
          'C':['1111','1000','1000','1000','1111'],
          'H':['1001','1001','1111','1001','1001'],
          'O':['1111','1001','1001','1001','1111'],
          '0':['111','101','101','101','111'],
          '1':['010','110','010','010','111'],
          ' ':['00']*5,
          'A':['0110','1001','1111','1001','1001'],
          'Z':['1111','0010','0100','1000','1111'],
          'L':['1000','1000','1000','1000','1111'],
          'F':['1111','1000','1110','1000','1000'],
          'I':['111','010','010','010','111'],
          'T':['11111','00100','00100','00100','00100']
        }
        step=h/5
        cursor=-sum(len(alphabet[c][0])+1.211 for c in txt)/2
        for char in txt:
            for j,line in enumerate(alphabet[char]):
                at=0
                while '1' in line[at:]:
                    k=line.index('1',at)
                    at=(line+'0').index('0',k)
                    center=V(origin)+rot@V(((cursor+(at+k)*.5)*step,(2-j)*step,0))
                    self.box(center,((at-k)*step,1.012*step,.0022),mat,0,rot)
            cursor+=len(line)+1.211

def pedestal():
    p=G('EchoFoundation')
    # Anchor to the concrete footing, with an independent slip race.
    for y,r,h,m in [(.041,1.832,.082,basalt),(.106,1.856,.066,oxide),(.136,1.782,.036,chrome),
        (.165,1.714,.041,ivory),(.504,1.578,.176,ivory),(.596,1.565,.027,milled),
        (.621,1.487,.038,strap)]:
        p.drum(Y*y,r,h,m,N,Y,.009)
    p.lathe(O,[(.153,1.692),(.176,1.689),(.522,1.573),(.536,1.575)],ivory,N,Y)
    for j in range(32):
        q=ry(j*tau/32)
        radial=q@Z
        p.drum(radial*1.744+Y*.159,.058,.04,chrome,18,Y,.005)
        p.drum(radial*1.744+Y*.182,.043,.031,steel,6,Y,.003)
        p.drum(radial*1.744+Y*.202,.022,.02,milled,10,Y)
        p.cap(radial*1.509+Y*.617,.029,oxide,Y)
        p.cap(radial*1.578+Y*.515,.019,milled,radial)
        if j%2==0:
            p.box(q@V((0,.339,1.639)),(.006,.312,.009),oxide,0,q@rx(-.321))
    for i,a in enumerate([-.261,1.221,2.835,-2.895,-1.76]):
        point=ry(a)
        v=point@Z
        def local(x,y,z):return point@V((x,y,z))
        def box(x,y,z,w,h,l,m,b=.005):
            p.box(local(x,y,z),(w,h,l),m,b,point)
        box(0,.354,1.655,.272,.292,.127,oxide,.016)
        box(0,.354,1.73,.288,.294,.039,steel,.011)
        box(0,.353,1.755,.247,.248,.013,oxide)
        box(-.257,.296,1.69,.144,.176,.143,strap,.009)
        p.shield([(-.026,-.016),(.026,-.016),(0,.027)],0,.006,rail,local(0,.412,1.765),point,.001)
        box(0,.41,1.77,.006,.022,.003,ink,0)
        for t in sides:
            for u in sides:
                p.cap(local(.106*t,.353+u*.114,1.766),.008,inox,v)
            box(t*.096,.195,1.68,.038,.069,.05,graph)
            p.curve([local(t*.096,.196,1.688),local(t*.096,.075,1.771),local(t*.096,.054,1.96)],.021,rubber,.053,8)
        p.curve([local(-.263,.273,1.717),local(-.235,.576,1.654),local(-.192,.595,1.505)],.016,rubber,.061,8)
    for j in range(8):
        rot=ry(.16+j*tau/8)
        p.drum(rot@V((0,.649,1.362)),.094,.06,graph,24,Y)
        p.drum(rot@V((0,.693,1.362)),.083,.042,chrome,24,Y)
    # Annular inner wall. Maintain an open throat down to .74 m.
    p.yaw(.697,.37,1.328,.105,strap)
    return p.end()

def yawHead():
    p=G('EchoYoke')
    # Recess for the rear instrument pack. Lower race stays clear of
    # both the static slip ring and the stationary rollers below it.
    for y,r0,r1,h,m in [
        (.772,1.018,1.432,.028,chrome),
        (.805,1.014,1.46,.043,strap),(.921,1.038,1.477,.262,strap),
        (1.042,1.018,1.484,.026,chrome),(1.068,1.026,1.316,.036,basalt),
        (1.127,.986,1.331,.091,chrome),(1.176,.981,1.406,.039,milled),
        (1.211,.993,1.459,.038,strap),(1.248,1.007,1.474,.045,oxide)]:
        p.yaw(y,r0,r1,h,m)
    for j in range(208):
        q=ry(j*tau/208)
        p.box(q@V((0,.921,1.479)),(.0224,.294,.079),oxide if j%11 else chrome,0,q)
    for j in range(64):
        q=ry(j*tau/64)
        p.cap(q@V((0,1.123,1.335)),.015,chrome,q@Z)
        if j%4==0:
            p.box(q@V((0,1.223,1.436)),(.114,.099,.091),oxide,.012,q)
            p.cap(q@V((0,1.219,1.487)),.017,chrome,q@Z)
    # The cradle above the circular race. The central well continues through it.
    for z in sides:
        a=0 if z>0 else pi
        q=ry(a)
        def local(x,y,r):return q@V((x,y,r))
        def bar(x,y,r,size,m,b=.003):
            p.box(local(x,y,r),size,m,b,q)
        bar(0,1.32,1.199,(1.465,.165,.336),ivory,.033)
        bar(0,1.392,1.177,(1.385,.091,.312),pearl,.015)
        bar(0,1.415,1.147,(1.25,.088,.216),strap,.012)
        bar(0,1.461,1.169,(.471,.046,.199),graph,.015)
        for k in sides:
            rot=q@ry(k*.655)
            at=rot@(Z*1.249)
            p.box(at+Y*1.357,(1.245,.219,.367),ivory,.04,rot)
            p.box(at+Y*1.488,(.725,.094,.338),mist,.017,rot)
            p.box(at+Y*1.517,(.494,.074,.277),graph,.014,rot)
            for v in sides:p.cap(at+Y*1.56+rot@(X*v*.169),.024,silver,Y)
            bar(k*.494,1.299,1.373,(.038,.094,.016),mist)
            p.cap(local(k*.494,1.301,1.387),.012,chrome,q@Z)
            bar(.356*k,1.376,1.336,(.011,.063,.017),graph)
        p.ribbons(local(0,1.337,1.37),q,.041,.062,4)
        p.cap(local(.139,1.349,1.372),.009,steel,q@Z)
    for side in sides:
        n=X*side
        rot=ry(side*pi/2)
        def pt(x,y,z):return n*LATERAL+rot@V((x,y,z))
        # A single continuous tapered casting. Coordinates are expressed
        # in the fork plane, with a fully modelled curved window return.
        upper=HEIGHT
        outer=[(-.851,1.263),(.849,1.263),(.939,1.334),(.929,1.539),
            (.769,1.772),(.603,2.191),(.424,3.049),(.317,upper+.035),
            (.268,upper+.144),(.146,upper+.237),(-.136,upper+.237),(-.268,upper+.144),
            (-.322,upper+.031),(-.442,3.031),(-.668,2.081),(-.872,1.651),
            (-.914,1.423),(-.91,1.336)]
        inside=[(-.344,1.704),(.338,1.704),(.378,1.721),(.392,1.759),
            (.391,1.795),(.366,1.882),(.313,2.137),(.284,2.191),
            (.255,2.208),(.173,2.214),(-.173,2.214),(-.255,2.208),
            (-.281,2.187),(-.307,2.126),(-.356,1.949),(-.396,1.821),
            (-.398,1.767),(-.382,1.728)]
        p.perforation(n*LATERAL,rot,outer,inside,.353,ivory,.024)
        p.box(pt(.019,1.296,-.086),(1.651,.169,.421),mist,.032,rot)
        p.box(pt(.01,1.244,-.114),(1.525,.083,.364),chrome,.021,rot)
        for t in sides:
            p.box(pt(t*.756,1.523,-.061),(.366,.437,.252),mist,.036,rot)
            p.box(pt(t*.793,1.569,-.048),(.303,.292,.26),oxide,.02,rot)
            p.cap(pt(t*.799,1.724,-.089),.031,chrome,Y)
            points=[(.708,1.392),(.824,1.392),(.859,1.463),(.782,1.708),(.676,1.708),(.671,1.462)]
            if t<0:points=[(-x,y) for x,y in reversed(points)]
            p.shield(points,.182,.027,strap,n*LATERAL,rot,.009)
            for y0 in [1.441,1.658]:
                p.cap(pt(t*.754,y0,.201),.014,brass,n)
        p.ribbons(pt(.041,1.493,.178),rot,.049,.097,4)
        p.shield([(-.214,2.35),(.214,2.35),(.192,2.62),(.155,2.677),
            (-.154,2.677),(-.191,2.62)],.178,.027,basalt,n*LATERAL,rot,.006)
        p.shield([(-.204,2.361),(.204,2.361),(.163,2.664),(-.163,2.664)],.191,.01,panel,n*LATERAL,rot,.003)
        for j in sides:
            for h in [2.401,2.631]:p.cap(pt(j*.142,h,.2),.012,milled,n)
        # Hollow output housing, separate shaft and strapped bearing retainer.
        at=Y*upper
        for offset,ext,inner,depth,m in [
            (1.125,.564,.251,.078,graph),(1.184,.572,.247,.063,strap),
            (1.24,.553,.247,.077,milled),(1.281,.547,.247,.024,strap),
            (1.302,.536,.247,.023,chrome),(1.335,.515,.247,.051,oxide),
            (1.365,.465,.247,.032,basalt),(1.386,.411,.247,.014,chrome),
            (1.411,.386,.247,.034,graph),(1.437,.34,.247,.021,steel)]:
            p.wall(at+n*offset,inner,ext,depth,m,64,n,.004)
        for j in range(24):
            a=j*tau/24
            p.cap(at+n*1.366+rot@V((.483*cos(a),.483*sin(a),0)),.016,chrome,n)
        p.drum(at+n*1.501,.236,.042,mist,48,n,.008)
        p.drum(at+n*1.531,.218,.033,ivory,42,n,.007)
        for j in range(6):
            q=rz(j*tau/6)
            p.cap(at+n*1.549+rot@(q@(Y*.178)),.009,chrome,n)
    return p.end()

def receiver():
    p=G('EchoTube')
    # Rigid vented spine and darkened interior at the pupil.
    p.drum(Z*(-.026),.899,1.678,graph,32,Z,.025)
    p.drum(Z*.83,.921,.09,basalt,16,Z,.01)
    p.wall(Z*1.707,.838,.895,2.229,basalt,72)
    p.drum(Z*1.976,.821,.033,carbon,72,Z)
    for z in [1.106,1.474,2.073,2.283,2.414,2.693]:
        p.wall(Z*z,.791,.902,.026,carbon,72)
    for j in range(8):
        q=band(j)
        def t(x,r,z):return q@V((x,r,z))
        def board(x,r,z,w,h,d,m,b=.003):
            p.box(t(x,r,z),(w,h,d),m,b,q)
        radial=q@Y
        # Recessed flutes and sides. The front octagon tapers gently.
        board(0,.902,1.937,.729,.08,2.003,ivory,.016)
        board(0,.947,1.942,.398,.023,1.969,mist,.009)
        for u in sides:
            board(.294*u,.952,1.946,.173,.067,1.982,pearl,.011)
            board(.387*u,.921,1.924,.039,.051,1.96,ink)
            board(.194*u,.956,1.946,.033,.022,1.956,ivory)
        board(0,.922,.752,.778,.076,.413,ivory,.007)
        board(0,.919,.464,.759,.071,.142,pearl,.01)
        board(0,.898,-.139,.724,.072,1.032,ivory if j%2 else mist,.016)
        for z0 in [-.628,.436,.512,.891]:
            for sign in sides:p.bolt(t(.31*sign,.965 if z0>0 else .939,z0),.012,radial,False)
        if j in [2,3,4,5,6]:
            board(0,.963,1.494,.371,.023,.614,steel,.012)
            board(0,.976,1.494,.355,.013,.601,ivory,.006)
            for k in sides:
                for u in sides:
                    p.bolt(t(.142*k,.983,1.494+.244*u),.008,radial,False)
        if j==1:
            # Raised registration plate on the upper operator-facing bevel.
            board(0,.989,1.485,.38,.029,.825,ivory,.009)
            axis=q@ry(-pi/2)@rx(-pi/2)
            p.label('ECHO 01',t(.032,1.006,1.5),axis,.105)
            p.ribbons(t(-.072,1.006,1.322),axis,.031,.055,4)
        if j==7:p.ribbons(t(0,.972,1.751),q@rx(-pi/2),.042,.126)
    # Front flange. Two loops bridge a true octagon to the clear bore.
    n=96;front=FORWARD
    def loop(z,r,octagon=False):
        row=[]
        for i in range(n):
            a=tau*i/n
            w=r/(cos((a+pi/8)%(pi/4)-pi/8) if octagon else 1)
            row.append(cv((w*cos(a),w*sin(a),z)))
        return row
    p.p.skin([loop(z,r,octagon) for z,r,octagon in [
        (front-.131,.966,True),(front-.12,.978,True),(front-.015,.978,True),
        (front,.964,True),(front,.899,True),(front-.011,.885,True),
        (front-.019,.863,False),(front-.131,.86,False),(front-.131,.966,True)]],pearl,False)
    for r,z,d,m in [(.876,-.036,.027,mist),(.849,-.053,.033,oxide),
                     (.839,-.074,.033,ivory),(.824,-.093,.023,chrome),
                     (.809,-.113,.025,basalt),(.802,-.143,.041,rubber),(.797,-.17,.034,carbon)]:
        p.wall(Z*(front+z),r,r+.046,d,m,96)
    for j in range(8):
        q=band(j)
        if not j%2:
            p.box(q@V((0,.928,front+.018)),(.088,.114,.041),caution,.007,q)
            p.bolt(q@V((0,.93,front+.044)),.014,Z)
        for u in sides:p.bolt(q@V((.31*u,.942,front+.002)),.009,Z,True)
    # Secondary mirror and four spider vanes stand proud of the clear aperture.
    p.drum(Z*(front-.09),.082,.111,graph,36,Z,.003)
    p.drum(Z*(front-.028),.066,.018,steel,32,Z,.003)
    p.drum(Z*(front-.016),.008,.012,chrome,14,Z)
    for j in range(4):
        q=rz(j*pi/2+.113)
        p.box(q@V((0,.436,front-.114)),(.007,.746,.032),strap,0,q)
    # Trunnion output. The stationary circular housings belong to EchoYoke.
    for a in sides:
        n=X*a
        p.drum(n*.978,.522,.149,strap,56,n,.017)
        p.drum(n*1.051,.534,.039,basalt,56,n,.006)
        p.drum(n*1.071,.513,.014,chrome,56,n,.004)
        p.drum(n*1.08,.191,.124,chrome,40,n)
        p.drum(n*1.113,.231,.053,graph,44,n)
        for j in range(20):
            r=ry(a*pi/2)@rz(j*tau/20)
            p.cap(r@V((0,.455,1.078)),.014,milled,n)
    return p

def instruments(p):
    # Faceted rear electronics pack. Keep the back face inside its turning
    # circle even when the axis tips close to the zenith.
    p.lathe(O,[(-2.069,.58),(-2.041,.662),(-1.965,.677),(-1.931,.784),(-1.873,.831),
        (-.883,.838),(-.821,.904),(-.616,.915)],basalt,32,Z)
    for at,r,h,m in [(-1.922,.797,.046,strap),(-1.646,.849,.043,oxide),
                 (-1.418,.85,.029,strap),(-.946,.865,.074,oxide),
                 (-.788,.914,.027,steel),(-.689,.936,.031,mist)]:
        p.drum(Z*at,r,h,m,32,Z,.006)
    for j in range(8):
        q=band(j)
        n=q@Y
        def at(x,r,z):return q@V((x,r,z))
        def plate(x,r,z,w,t,h,m,b=.004):
            p.box(at(x,r,z),(w,t,h),m,b,q)
        plate(0,.839,-1.378,.669,.058,.958,strap,.012)
        plate(0,.872,-1.299,.621,.021,.578,panel,.01)
        plate(.0,.876,-1.708,.623,.022,.205,graph)
        for t in sides:
            plate(.282*t,.884,-1.321,.024,.013,.677,oxide)
            for z in [-1.791,-1.658,-1.526,-1.113,-.967]:
                p.cap(at(.258*t,.892,z),.009,chrome,n)
        if not j%2:
            for i in range(4):
                plate(0,.891,-1.164-.091*i,.526,.019,.022,basalt)
            plate(.114,.896,-1.733,.207,.024,.188,basalt,.007)
            plate(.116,.915,-1.738,.118,.018,.036,am if j==2 else lt)
        else:
            plate(0,.902,-1.643,.585,.054,.252,basalt,.015)
            plate(0,.933,-1.656,.508,.019,.186,ink)
            for i in range(16):
                plate((i-7.5)*.029,.945,-1.656,.011,.019,.171,oxide)
            plate(0,.942,-1.043,.208,.056,.131,graph,.016)
    p.drum(Z*-2.068,.572,.043,oxide,64,Z,.006)
    p.drum(Z*-2.104,.483,.043,strap,48,Z,.009)
    p.drum(Z*-2.133,.285,.135,graph,48,Z,.009)
    p.drum(Z*-2.194,.236,.032,basalt,32,Z)
    for j in range(12):
        q=rz(j*tau/12)
        p.cap(q@V((0,.511,-2.094)),.019,inox,-Z)
    for j in range(11):
        p.box(((j-5)*.033,0,-2.217),(.011,.274,.044),oxide,.002)
    # No loose umbilical disappears into the moving joint. Feed the cables
    # into the rotating race on the same side as the controller.
    for a in sides:
        for k in range(2 if a<0 else 1):
            q=.061*k
            path=[(a*.864,-.19,-1.66),(a*(.962+q),-.19,-1.66),
                (a*(.986+q),-.169,-1.395),(a*(.986+q),.294,-1.359),
                (a*(.851+q),.65,-1.36),(a*(.497+q),.944,-1.301),
                (a*(.286+q),1.015,-1.204),(a*(.286+q),1.015,-.544),(a*(.283+q),1.173,-.444)]
            p.curve(path,.031,rubber,.121,9)
            for n in [0,1,2]:
                at=V((a*(.986+q),-.058+.037*n,-1.368))
                p.drum(at,.038,.024,rail if n==1 else basalt,14,Y)
            p.drum(V((a*(.286+q),1.015,-.795)),.04,.047,chrome,14,Z)
        for j in [-1,1]:
            p.curve([(a*.873,.142*j,-1.832),(a*.874,.193*j,-2.097),
                (a*.646,.319*j,-2.123),(a*.334,.283*j,-2.146),(a*.311,.285*j,-2.023)],
                .018,rubber,.116,8)
        # Small auxiliary units above the axis. Symmetric, independently
        # angled light shields and guide-lens rings.
        dep=V((a*.29,1.164,.052))
        p.box(dep-Y*.183,(.274,.172,.653),oxide,.013)
        p.box(dep-Y*.116,(.181,.079,.583),basalt,.008)
        for j in sides:
            p.box(dep-Y*.056+Z*(.211*j),(.179,.155,.064),graph,.008)
            p.drum(dep+Z*(.211*j),.113,.048,oxide,32,Z,.004)
        p.drum(dep-Z*.405,.143,.258,graph,36,Z,.008)
        p.drum(dep-Z*.244,.124,.11,basalt,32,Z,.008)
        p.drum(dep+Z*.099,.083,.593,ivory,36,Z,.009)
        p.drum(dep+Z*.361,.091,.019,chrome,36,Z)
        p.drum(dep+Z*.443,.109,.128,basalt,36,Z,.005)
        p.drum(dep+Z*.494,.107,.019,milled,36,Z)
        p.drum(dep+Z*.518,.101,.041,graph,36,Z,.004)
        p.drum(dep+Z*.543,.093,.014,carbon,36,Z)
        p.drum(dep+Z*.551,.064,.01,teal,36,Z,.004)
        p.cap(dep+Y*.14-Z*.379,.026,inox,Y)
        for q in [-.177,.138]:
            p.box(dep+Z*q-Y*.216,(.354,.026,.123),strap,.009)
            for v in sides:p.cap(dep+Z*q-Y*.196+X*(.138*v),.011,milled,Y)
    # Shorter rear electronics bay. The removable rear cassette and cable
    # boots move as a unit. The service rail between the two bulkheads shortens.
    for v in p.p.v:
        if v.y>.77:v.y-=min(.193,(v.y-.77)*.256)
    return p.end()
def crown():
    # Meniscus. Surface coordinates and normals are shared by both
    # renderers. Reflections move with the aim and viewpoint.
    p=G('EchoPupil')
    profile=[]
    for j in range(18):
        radius=.808*(1-j/17)
        z=FORWARD-.166-.074*(radius/.808)**2
        profile.append((z,radius))
    p.lathe(O,profile,glass,96,Z,False)
    return p.end()

def deck():
    p=G('EchoPad')
    p.drum(Y*(-.146),GROUND+.18,.284,ground,128,Y,.021)
    p.drum(Y*(-.456),GROUND+.088,.397,basalt,128,Y,.022)
    p.drum(Y*(-3.541),GROUND-.171,6.28,rock,128,Y,.091)
    p.yaw(-.185,GROUND+.045,GROUND+.226,.023,chrome)
    p.yaw(-.497,GROUND,GROUND+.124,.074,steel)
    for i in range(48):
        q=ry((i+.5)*tau/48)
        p.box(q@V((0,-.567,GROUND+.036)),(.174,.426,.194),oxide,.009,q)
        p.cap(q@V((0,-.374,GROUND+.136)),.028,strap,q@Z)
    p.yaw(.014,1.722,2.833,.028,basalt)
    p.yaw(.043,1.854,2.759,.021,antiskid)
    for r in [1.848,1.922,2.191,2.513,2.788]:
        p.yaw(.056,r-.012,r+.012,.048,chrome,N,.004)
    for i in range(36):
        q=ry(i*tau/36)
        p.box(q@(Z*2.325+Y*.065),(.017,.042,.916),oxide,0,q)
        p.cap(q@(Z*2.749+Y*.069),.014,chrome,Y)
    # Shallow rings of service grating. The finer holes are resolved with
    # a derivative filtered pattern in the game.
    for j in range(30):
        p.yaw(.056,1.942+.026*j,1.952+.026*j,.014,strap,96,0)
    for j in range(24):
        q=ry(j*tau/24)
        p.box(q@V((0,.002,5.677)),(.009,.007,5.62),basalt,0,q)
    p.yaw(-.003,5.713,5.723,.012,basalt,128,0)
    p.yaw(.005,GROUND-.143,GROUND+.119,.065,steel,128,.009)
    p.yaw(.091,GROUND+.015,GROUND+.092,.135,oxide,128,.012)
    # Split tubular handrail, through-welded returns and shoe plates.
    for j in range(32):
        a=tau*j/32;d=pi/32
        q=ry(a)
        def at(da,h,r=GROUND):return ry(a+da)@V((0,h,r))
        for t in sides:
            p.box(at(t*(d-.007),.098),(.07,.145,.132),chrome,.007,q@ry(t*d))
            p.box(at(t*(d-.007),.164),(.074,.031,.155),rail,.004,q@ry(t*d))
            p.cap(at(t*(d-.007),.13,GROUND-.077),.014,inox,-(q@Z))
        p.curve([at(-d+.007,.118),at(-d+.007,1.049),at(d-.007,1.049),at(d-.007,.118)],.023,rail,.106,9)
        p.tube(at(-d+.007,.534),at(d-.007,.534),.015,rail,8)
        if j%2==0:
            p.box(at(0,.125,GROUND-.198),(.339,.172,.205),strap,.027,q)
            p.box(at(0,.147,GROUND-.311),(.207,.088,.033),am,.009,q)
            p.box(at(0,.226,GROUND-.238),(.382,.022,.254),oxide,.009,q)
            p.box(at(0,.217,GROUND-.317),(.321,.019,.133),basalt,0,q)
            p.curve([at(0,.086,GROUND-.125),at(0,.065,GROUND),
                at(.067,.079,GROUND),at(.067,.028,GROUND+.032)],.013,rubber,.055)
    for a in [-.128,2.128,-1.535]:
        q=ry(a)
        def at(x,y,z):return q@V((x,y,z))
        p.box(at(0,.046,2.921),(1.139,.082,.328),strap,.011,q)
        p.box(at(0,.089,2.895),(1.113,.021,.279),antiskid,0,q)
        p.box(at(0,.048,3.083),(1.136,.023,.026),rail,0,q)
        p.box(at(0,.098,3.025),(1.122,.018,.044),rail,0,q)
        for side in sides:p.box(at(side*.559,.063,2.924),(.019,.122,.438),chrome,.003,q)
    # Weather-sealed inverter cabinets and short cable trays.
    for i,a in enumerate([1.763,-.971,2.78,-2.58]):
        q=ry(a)
        r=7.614 if i%2==0 else 8.023
        def at(x,y,z):return q@V((x,y,r+z))
        def tray(x,y,z,w,h,d,m,b=.004):p.box(at(x,y,z),(w,h,d),m,b,q)
        tray(0,.327,0,.833,.59,.587,strap,.028)
        tray(0,.63,0,.859,.036,.609,oxide)
        tray(0,.041,0,.881,.08,.619,basalt)
        tray(0,.316,-.293,.699,.451,.033,ink,.012)
        tray(0,.316,-.306,.683,.433,.024,graph)
        for t in sides:
            tray(t*.312,.323,-.332,.042,.176,.036,basalt)
            tray(t*.134,.666,0,.157,.037,.034,graph)
            tray(t*.398,.338,0,.066,.521,.497,oxide,.021)
            for z in sides:p.cap(at(t*.374,.659,.26*z),.015,chrome,Y)
        p.shield([(-.051,-.029),(.051,-.029),(0,.05)],0,.002,rail,at(0,.374,-.322),q@ry(pi))
        for t in sides:
            p.curve([at(.4*t,.116,.011),at(.527*t,.099,-.02),at(.621*t,.017,-.122),
                    at(.744*t,.018,-.375),at(.631*t,.018,-1.178),
                    at(.384*t,.018,-1.242),at(.41*t,.018,2.7-r)],.019,rubber,.165,9)
    return p.end()

def rockery():
    # Irregular rings terminate below the cloud inversion. Local high
    # resolution is concentrated in the west ridge above the cloud deck.
    from mathutils import noise
    p=G('EchoRidge')
    rng=random.Random(824)
    def peak(a,b,w):return math.exp(-(2*math.sin(.5*(a-b))/w)**2)
    def height(a,r):
        g=peak(a,2.938,.296)*6.142+peak(a,2.684,.329)*2.972+peak(a,-1.52,.759)*5.809+peak(a,-.412,.47)*4.143
        d=max(.02,r-8.47)
        amplitude=min(1.27,d*.213)
        x=sin(a)*r;z=cos(a)*r
        # Jagged, dipping volcanic strata with an eroded talus shoulder.
        stone=V((.284*x+.081*z+.313, .187*z-.083*x, 2.331))
        f=noise.fractal(stone,.823,2.34,5,noise_basis='PERLIN_NEW')
        s=noise.turbulence(stone*2.73,4,False,noise_basis='PERLIN_NEW')
        stratum=math.sin(z*2.19-x*1.29+1.43*f+.45*s)
        band=(1.027*f+.656*s+.135*stratum)*(1.+.037*g)
        knee=1.12*math.exp(-((d-13.8)/7.8)**2)
        slope=amplitude*(g*math.exp(-((d-17.6)/9.18)**2)+band)-.39*d
        return -.423+slope+knee-.071*(d/13)**2
    def node(a,r):return ry(a)@V((0,height(a,r),r))
    # Angular sampling is denser towards the camera-facing crags.
    alphas=[]
    a=0
    while a<tau-.017:
        alphas.append(a)
        a+=.038-.031*peak(a,2.85,.585)
    M=len(alphas)
    rings=[]
    for j in range(73):
        r=8.2+.285*j+.00509*j*j
        ring=[]
        for i,a in enumerate(alphas):
            da=alphas[i+1]-a if i<M-1 else tau-a
            pos=node(a+da*rng.uniform(-.19,.19),r+rng.uniform(-.117,.117))
            ring.append(cv(pos))
        rings.append(ring)
    p.p.skin(rings,rock,False,False,True,True)
    # Start each piece of scree on a sampled terrain triangle. Bury its
    # centre below the rock and scatter small angular fragments around it.
    for k in range(1420):
        j=rng.randrange(5,43);start=rng.randrange(M)
        a=alphas[start]
        if k%3 and not 2.219<a<3.279:continue
        base=rings[j][start]
        c1=rings[j][(start+1)%M];c2=rings[j+1][(start+1)%M]
        u=rng.random()*.6;v=rng.random()*(.97-u)
        centre=B.transposed()@(base+(c1-base)*u+(c2-base)*v)
        main=rng.uniform(.081,.496)
        q=ry(-.67+rng.uniform(-.197,.221))@rx(rng.uniform(-.46,.494))@rz(rng.uniform(-.257,.515))
        tone=rng.choice([rock,rock,rock,rift])
        count=5+rng.randrange(3)
        widths=[rng.uniform(.416,.982)*main for i in range(count)]
        group=[]
        for h,t in [(-.872,1.),(.011,.945),(.693,.787)]:
            row=[]
            for i in range(count):
                w=widths[i]*t*rng.uniform(.846,1.124)
                at=V((sin(tau*i/count)*w,(h+rng.uniform(-.17,.114))*main,cos(tau*i/count)*w*.739))
                row.append(cv(centre+q@at))
            group.append(row)
        p.p.skin(group,tone,True,False,True,True)
    return p.end()

foundation=pedestal()
yoke=yawHead()
tube=instruments(receiver())
pupil=crown()
plinth=deck()
ridge=rockery()
pcs=[foundation,yoke,tube,pupil,plinth,ridge]
print('GEOMETRY',[(o.name,len(o.data.vertices),len(o.data.polygons)) for o in pcs],flush=True)
for part in pcs:part.data.validate(verbose=True)
spp=int(os.environ.get('UMBRA_ECHO_AO','12'))
if spp>0:
    for obj0 in [foundation,yoke,tube,plinth]:
        vertex_shade(obj0,spp)
if os.environ.get('UMBRA_MESH_TEST')!='yes':export('echo',vertex_colors=True)

def key(o,q,frame):
    o.rotation_mode='QUATERNION'
    old=o.rotation_quaternion
    delta=cq(q)
    if frame>1 and old.dot(delta)<0:delta.negate()
    o.rotation_quaternion=delta
    o.keyframe_insert('rotation_quaternion',frame=frame)
# Each row is a timestamp in frames, azimuth and altitude in degrees.
sweep=[(1,-51,23),(139,-13.4,41.2),(219,29.3,63.65),(269,64.41,72.37),(324,112.44,64.72),
       (413,143.1,29.4),(461,154.7,10.5),(567,92.6,11.64),(672,0,7.5),(742,0,7.5),(828,-25,14.5),(960,-54,35.35)]
def position(frame):
    for i,(f,a,b) in enumerate(sweep[1:]):
        if frame<=f:
            start,p,q=sweep[i]
            t=(frame-start)/(f-start)
            t=t*t*(3-2*t)
            return radians(p+(a-p)*t),radians(q+(b-q)*t)
    return radians(sweep[-1][1]),radians(sweep[-1][2])
s.frame_start=1;s.frame_end=960;s.render.fps=24
tube.parent=yoke;tube.location=cv((0,HEIGHT,0));pupil.parent=tube
for i in range(1,961):
    a,b=position(i)
    key(yoke,ry(a),i);key(tube,rx(-b),i)
s.frame_set(696)
if os.environ.get('UMBRA_MESH_TEST')=='yes':
    print('MESH TEST',flush=True)
    raise SystemExit(0)

# Packed, view-dependent environment. Azimuth and altitude are shared with
# the runtime. Beyond the upper and lower edge the sky fades to a zenith.
s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=True
s.render.resolution_x=3840;s.render.resolution_y=2160;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.render.film_transparent=False
w=bpy.data.worlds.new('Coast • ocean of cloud')
s.world=w;w.use_nodes=True
nodes=w.node_tree.nodes;links=w.node_tree.links
nodes.clear()
def node(typ,x,y):
    n=nodes.new('ShaderNode'+typ)
    n.location=(x,y)
    return n
def arg(n,k,a):
    if isinstance(a,(int,float)):n.inputs[k].default_value=a
    else:links.new(a,n.inputs[k])
def mathnode(op,a,b,x,y):
    n=node('Math',x,y)
    n.operation=op
    arg(n,0,a)
    if b is not None:arg(n,1,b)
    return n.outputs[0]
tex=node('TexCoord',-1680,350)
axes=node('SeparateXYZ',-1480,350);arg(axes,0,tex.outputs['Generated'])
ang=mathnode('ARCTAN2',axes.outputs[0],mathnode('MULTIPLY',axes.outputs[1],-1,-1260,232),-1040,422)
alpha=mathnode('SUBTRACT',1.861,ang,-839,427)
ex=mathnode('MULTIPLY',mathnode('SINE',alpha,None,-614,557),.834,-404,552)
d=mathnode('ADD',alpha,ex,-189,418)
u=mathnode('ADD',.592,mathnode('DIVIDE',d,tau,44,468),241,448)
pitch=mathnode('ARCSINE',axes.outputs[2],None,-1028,-136)
v=mathnode('ADD',.434,mathnode('MULTIPLY',pitch,1.156,-812,-70),-595,-51)
v=mathnode('MINIMUM',.998,mathnode('MAXIMUM',.002,v,-365,-51),-144,-51)
uv=node('CombineXYZ',448,249)
arg(uv,0,u);arg(uv,1,v)
atlas=node('TexImage',682,225)
atlas.image=bpy.data.images.load(str(ROOT/'public/earth/pacific.png'))
atlas.image.pack()
arg(atlas,'Vector',uv.outputs[0]);atlas.extension='REPEAT'
sky=node('Background',1015,261);arg(sky,0,atlas.outputs[0]);arg(sky,1,1.26)
final=node('OutputWorld',1266,256);arg(final,0,sky.outputs[0])
# The camera points through an outer optical window. A physical receiver
# sees the sea reflected on that meniscus, then deep baffling behind.
bs=glass.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.003,.023,.032,1)
bs.inputs['Roughness'].default_value=.071
bs.inputs['Metallic'].default_value=.683
bs.inputs['Coat Weight'].default_value=.86
bs.inputs['Coat Roughness'].default_value=.055
bs.inputs['IOR'].default_value=1.51

def finish_surface(m,freq,depth,dry,wet,fac,hue0=None,hue1=None):
    ns=m.node_tree.nodes;nx=m.node_tree.links
    bs=ns.get('Principled BSDF')
    def add(kind,x,y):
        u=ns.new('ShaderNode'+kind);u.location=(x,y);return u
    t=add('TexCoord',-1450,47)
    noise=add('TexNoise',-1160,50)
    noise.inputs['Scale'].default_value=freq
    noise.inputs['Detail'].default_value=5
    noise.inputs['Roughness'].default_value=.636
    nx.new(t.outputs['Object'],noise.inputs['Vector'])
    wetness=add('ValToRGB',-806,129)
    a,b=wetness.color_ramp.elements
    a.position=fac-.076;b.position=fac+.078
    a.color=(wet,wet,wet,1);b.color=(dry,dry,dry,1)
    nx.new(noise.outputs[0],wetness.inputs[0]);nx.new(wetness.outputs[0],bs.inputs['Roughness'])
    detail=add('TexNoise',-1049,-384)
    detail.inputs['Scale'].default_value=freq*24
    detail.inputs['Detail'].default_value=4
    nx.new(t.outputs['Object'],detail.inputs['Vector'])
    bump=add('Bump',-606,-311)
    bump.inputs['Strength'].default_value=.254
    bump.inputs['Distance'].default_value=depth
    nx.new(detail.outputs[0],bump.inputs['Height']);nx.new(bump.outputs[0],bs.inputs['Normal'])
    if hue0 and hue1:
        col=add('ValToRGB',-787,481)
        a,b=col.color_ramp.elements
        a.position=.274;b.position=.71;a.color=(*hue0,1);b.color=(*hue1,1)
        nx.new(noise.outputs[0],col.inputs[0]);nx.new(col.outputs[0],bs.inputs['Base Color'])
for m in (ivory,pearl,mist,oxide,strap):finish_surface(m,4.97,.00072,.462,.266,.506)
for m in (rock,dark,rift):finish_surface(m,2.795,.057,.795,.654,.535)
basalt_image=bpy.data.images.load(str(ROOT/'public/earth/basalt.png'))
basalt_image.pack()
for mat0,depth in [(rock,.383),(dark,.273),(rift,.486)]:
    ns=mat0.node_tree.nodes;nx=mat0.node_tree.links
    def add(kind,x,y):
        u=ns.new('ShaderNode'+kind);u.location=(x,y);return u
    uv=add('TexCoord',-1820,622)
    freq=add('VectorMath',-1570,622);freq.operation='SCALE'
    freq.inputs['Scale'].default_value=.246
    nx.new(uv.outputs['Object'],freq.inputs[0])
    tex=add('TexImage',-1300,679)
    tex.image=basalt_image;tex.projection='BOX';tex.projection_blend=.33
    nx.new(freq.outputs[0],tex.inputs[0])
    mix=add('VectorMath',-948,665);mix.operation='SCALE'
    mix.inputs['Scale'].default_value=depth
    nx.new(tex.outputs[0],mix.inputs[0])
    bs=ns.get('Principled BSDF')
    nx.new(mix.outputs[0],bs.inputs['Base Color'])
    lift=add('Bump',-556,517)
    lift.inputs['Strength'].default_value=.377;lift.inputs['Distance'].default_value=.092
    nx.new(tex.outputs[0],lift.inputs['Height'])
    nx.new(ns['Bump'].outputs[0],lift.inputs['Normal'])
    nx.new(lift.outputs[0],bs.inputs['Normal'])
finish_surface(ground,1.017,.008,.491,.065,.522,(.023,.027,.033),(.155,.161,.164))
finish_surface(antiskid,18.71,.013,.683,.34,.411)
ground.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.41
ground.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value=.078
collection('02   /   Fresnel at dawn')
def sun(name,at,color,energy,angle):
    t=obj(name,bpy.data.lights.new(name,'SUN'),None,cv(at))
    t.data.energy=energy;t.data.color=color;t.data.angle=angle
    t.rotation_euler=(-cv(at)).to_track_quat('-Z','Y').to_euler()
    return t
sun('Rising sun',(10,.763,-2.679),(1,.471,.163),4.13,.024)
sun('Cloud return',(-7,12,5),(.446,.618,1),.734,.405)
for j in range(0,32,2):
    a=tau*j/32;q=ry(a)
    pos=q@V((0,.192,GROUND-.439))
    l=obj('Pad • '+str(j//2+1).zfill(2),bpy.data.lights.new('Rail light','POINT'),None,cv(pos))
    l.data.energy=6.5;l.data.color=(1,.38,.096);l.data.shadow_soft_size=.087
for i,(pos,w,h,power,col) in enumerate([
    ((-4.477,3.116,6.73),7.59,2.86,433,(1,.753,.617)),
    ((3.514,7.908,-1.472),6.75,3.35,90,(.345,.482,1)),
    ((4.886,2.732,5.24),3.716,1.97,111,(.834,.423,.157))]):
    l=obj('Aerial bounce '+str(i+1),bpy.data.lights.new('Strip','AREA'),None,cv(pos))
    l.data.shape='RECTANGLE';l.data.size=w;l.data.size_y=h
    l.data.energy=power;l.data.color=col;l.visible_glossy=False
    l.rotation_euler=(cv((0,2.34,0))-cv(pos)).to_track_quat('-Z','Y').to_euler()
collection('03   /   Contact • 40 seconds')
views=[
    (1,'01 • Overlook',(-10.767,5.429,10.38),(-.308,2.31,.044),34.67,6.3),
    (97,'02 • Azimuth',(-3.582,1.029,2.015),(-.695,.967,.872),46.,5.4),
    (203,'03 • Counterweight',(-5.61,2.283,-1.381),(-.136,2.192,.481),32.554,8.),
    (312,'04 • Zenith',(3.937,6.911,-1.182),(.579,3.46,-.742),24.93,6.6),
    (410,'05 • Cross track',(6.591,2.164,-8.653),(.911,2.82,.043),36.22,8.),
    (503,'06 • Bearing',(.482,3.42,-4.412),(.582,2.891,.024),42.5,6.9),
    (579,'07 • Guide',(3.832,4.039,3.118),(.201,3.806,.733),48.19,5.6),
    (653,'08 • ECHO',(-7.9673,1.954,8.16183),(.821,2.294357,1.112812),35.81,8.),
    (756,'09 • Receiver',(-2.298,4.142,5.664),(-.645,3.556,2.697),45.18,8.),
    (891,'10 • First return',(-8.129,7.944,13.634),(0,2.218,.052),36.04,8.2)]
for f,title,eye,look,lens,stop in views:
    camera=obj(title,bpy.data.cameras.new(title),None,cv(eye))
    ray=cv(look)-cv(eye)
    camera.rotation_mode='QUATERNION'
    camera.rotation_quaternion=ray.to_track_quat('-Z','Y')
    camera.data.lens=lens;camera.data.clip_start=.027;camera.data.clip_end=10000
    camera.data.dof.use_dof=True;camera.data.dof.focus_distance=ray.length
    camera.data.dof.aperture_fstop=stop;camera.data.dof.aperture_blades=9
    s.timeline_markers.new(title,frame=f).camera=camera
    if f==653:s.camera=camera
s.frame_set(696)
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active
            sp.region_3d.view_perspective='CAMERA';sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
            sp.clip_end=20000.
report=bpy.data.texts.new('ECHO • axes')
report.write('UMBRA 35 / ECHO 01 • first return.\n'
    'A 1.60 metre entrance aperture, alt-azimuth yoke and 8.596 m radius observation pad. Fiction.\n'
    'Camera 08 is the concept angle, held across frame 696.\n'
    'Procedural model authored in metres, Blender Z up / runtime Y up. Packed Pacific sky art.\n'
    'Contact rehearsal is an illustrative motion study. The game uses independent pointing commands.\n'
    '回声站 · 40 秒跟踪演示。先运行蜗轮与俯仰支架，转过天顶附近，再回到海面附近待机。')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Echo.blend'),compress=True)
print('ECHO',len(s.objects),len(s.timeline_markers),s.camera.name)
