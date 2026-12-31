"""VERNIER / UMBRA 35. A coaxial de-rotator between cassette 07 and
the aft optical bench, in metres. View in the common flight frame.
Rollers, cage blocks, sensor shoe, fixed stator and rotary race are
separate rigid bodies. No cable crosses a rotating interface.
"""
import math,sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01  /  Vernier prototypes')
from flight_parts import *
import insulation
R0=3.288
ANG=math.radians(49)
WIDTH=tau*R0/32
U0=-.22853
A=.3547
origin=56.010
nRoll=192
major=3.2
roller=.044
sides=(-1,1)
matt=mat('Ceramic | silicate coating','ddd4c6',.239,.382)
porcelain=mat('Ceramic | satin zirconium','eee7dc',.308,.316)
stone=mat('Ceramic | reverse','89847f',.314,.41)
ink=mat('Mark | flight stencil','141518',.121,.51)
seal=mat('Sealed conduit','151417',.156,.427)
grey=mat('Graphite | cermet','34353d',.427,.434)
ox=mat('Steel | nitrided','45434b',.738,.288)
metal=mat('Metal line | relieved','a5a0a0',.867,.28)
brush=mat('Metal line | land','b7aeab',.875,.258)
nickel=mat('Metal line | nickel chrome','c6c6ca',.839,.239)
armour=mat('Metal line | shield','777575',.788,.369)
greyTi=mat('Metal line | bracket','8c867d',.613,.337)
coal=mat('Black chrome','262229',.576,.356)
iron=mat('Iron | blued','6c6b71',.67,.285)
cable=mat('Cable | braid','aeaba9',.87,.243)
braid=mat('Cable | shadow','676462',.691,.297)
copper=mat('Magnet | copper','da6e2a',.863,.246)
amber=mat('Magnet | enamel','a14016',.753,.288)
gold=mat('Blanket | aluminised polyimide','f3ab43',.958,.175)
signal=mat('Marker | ready green','5bff73',.235,.22,4.39)
warning=mat('Mark | lead','ff9d08',.306,.255)
paper=mat('Mark | scale','ede9da',.243,.379)
road=mat('Mark | opaque orange','ff7212',.436,.231)
pitch=mat('Polymer | scale backing','0c0e15',.356,.43)

def axis(u,a=ANG):
    t=a-u/R0
    return V((cos(t),sin(t),0))
def at(u,v,h=0,a=ANG):
    return (R0+h)*axis(u,a)-Z*v
def basis(u,a=ANG):
    z=axis(u,a)
    return M([V((z.y,-z.x,0)),-Z,z]).transposed()
def rb(p,u,v,h,d,m,b=0,t=0):
    p.box(at(u,v,h),d,m,b,basis(u)@rz(t))
def rivet(p,u,v,h,r,m=ox):
    n=axis(u)
    p.drum(at(u,v,h),r*1.09,r*.14,seal,12,n)
    p.drum(at(u,v,h+r*.08),r,r*.24,m,14,n,.0008)
    p.drum(at(u,v,h+r*.199),r*.435,r*.066,ink,6,n)
def flange(p,h1,h2,a,b,m,n=192,ch=.0018):
    q=min(ch,(h2-h1)*.42,(b-a)*.42)
    shape=[(a,h1+q),(a,h2-q),(a+q,h2),(b-q,h2),(b,h2-q),(b,h1+q),(b-q,h1),(a+q,h1),(a,h1+q)] if q else [(a,h1),(a,h2),(b,h2),(b,h1),(a,h1)]
    p.lathe(O,shape,m,n,-Z,False)
def jacket(p,points,h1,h2,m,b=.0016):
    # Curved, bevelled shoe. Points in the unwrapped plane are CCW.
    r=[V(v) for v in points]
    rings=[]
    for h,q in [(h1,b),(h1+b,0),(h2-b,0),(h2,b)]:
        row=[]
        for j,v in enumerate(r):
            tangent=(r[j-1]-v).normalized()+(r[(j+1)%len(r)]-v).normalized()
            x=v+tangent*q
            row.append(cv(at(x.x,x.y,h)))
        rings.append(row)
    p.p.skin(rings,m)
def sector(p,l,r,a,b,h1,h2,m,n=8,ch=.0018,beads=False):
    # Smooth radial surfaces over a true arc. Weld across the two halves
    # of the profile and close both ends of an open circular segment.
    prof=[(a,h1+ch),(a+ch,h1),(b-ch,h1),(b,h1+ch),(b,h2-ch),(b-ch,h2),(a+ch,h2),(a,h2-ch)] if ch else [(a,h1),(b,h1),(b,h2),(a,h2)]
    rows=[[cv(at(l+(r-l)*j/n,v,h)) for v,h in prof] for j in range(n+1)]
    p.p.skin(rows,m,True,beads)
def stator():
    p=Geo('VernierFixed')
    flange(p,2.9322,3.284,.232,.313,ox,160)
    flange(p,2.913,2.993,.253,.317,iron,160)
    flange(p,2.967,3.101,.128,.246,grey,160)
    flange(p,3.098,3.112,.126,.201,armour,160)
    flange(p,3.061,3.223,.209,.241,coal,160)
    flange(p,3.103,3.256,.195,.229,greyTi,224)
    flange(p,3.2448,3.279,.015,.075,ox)
    flange(p,3.256,3.288,.009,.074,brush,384,.0016)
    flange(p,3.255,3.283,.074,.078,nickel,256,.00085)
    flange(p,3.148,3.203,.123,.132,greyTi,224)
    flange(p,3.158,3.232,.134,.196,seal,224)
    flange(p,3.187,3.237,.182,.194,stone,224)
    flange(p,3.212,3.281,.209,.226,seal,224)
    flange(p,3.240,3.282,.219,.323,stone,224)
    flange(p,3.121,3.267,.304,.331,ox,160)
    return p.end()
def rotor():
    p=Geo('VernierRotor')
    flange(p,2.789,3.156,-.323,-.137,grey,160)
    flange(p,2.851,3.139,-.3695,-.311,metal,160)
    flange(p,2.949,3.141,-.142,.115,ox,256)
    # The optical deck penetrates the hollow rotor, with a 19 mm
    # radial relief around its 2.93 m body under the working land.
    flange(p,3.136,3.15572,.004,.119,nickel,384,.001)
    flange(p,3.11,3.236,-.258,-.016,iron,192)
    flange(p,3.236,3.277,-.33,-.043,grey,256)
    flange(p,3.251,3.287,-.09,-.047,ox,320)
    flange(p,3.257,3.286,-.046,-.013,pitch,512,.00062)
    flange(p,3.197,3.288,-.015,-.009,brush,384,.0008)
    flange(p,3.192,3.246,-.025,.004,seal,192,.0016)
    flange(p,3.269,3.288,-.061,-.047,iron,384,.0008)
    flange(p,3.209,3.279,-.329,-.306,armour,192)
    # 2,048 physical ticks, with an orange long index every 32 marks.
    count=2048;step=tau*R0/count
    for i in range(count):
        u=step*i
        index=not i%32
        h=.00292 if index else .00253
        a=-.0438 if index else -.0422
        v=-.015 if index else -.018
        pts=[(u-h,a),(u+h,a),(u+h,v),(u-h,v)]
        start=len(p.p.v)
        p.p.v.extend(cv(at(x,y,-.00142)) for x,y in pts)
        p.p.face(list(range(start,start+4)),warning if index else paper)
    return p.end()
def cage():
    p=Geo('VernierCage')
    flange(p,3.161,3.239,.012,.020,greyTi,192,.001)
    flange(p,3.161,3.236,.119,.1215,greyTi,192,.0005)
    for i in range(nRoll):
        u=(i+.5)*tau*R0/nRoll
        rb(p,u,.07,-.088,(.011,.102,.072),iron,0)
    return p.end()
def ball():
    p=Geo('VernierRoller')
    p.drum(O,roller,.094,nickel,48,Z,.0032)
    p.drum((0,0,.047),.028,.003,iron,16,Z,.00067)
    p.drum((0,0,-.047),.028,.003,iron,16,Z,.00067)
    p.box((0,.04397,-.031),(.0022,.00002,.016),ox)
    return p.end()

def copper_cell(p,u):
    n=basis(u)
    pos=at(u,.159,-.056)
    p.box(pos,(.049,.064,.047),ox,.005,n)
    # Wound enamel conductor, rounded rectangular cross section, eight
    # individual turns around the transverse armature.
    for j in range(8):
        v=.139+j*.00565
        c=at(u,v,-.053)
        path=[]
        for sx,sz,a in [(1,1,0),(-1,1,pi/2),(-1,-1,pi),(1,-1,1.5*pi)]:
            for k in range(3):
                t=a+k*pi*.25
                path.append(c+n@V((sx*.019+.009*cos(t),0,sz*.021+.009*sin(t))))
        p.line(path+path[:1],.00275,copper if j%2 else amber,5)
    for v in [.13,.185]:
        rb(p,u,v,-.051,(.063,.009,.072),greyTi,.0015)

def lid(p,u):
    # Flat inset handle, spring catches and captive tamper-resistant bolts.
    rb(p,u,.271,.029,(.308,.106,.012),coal,.005)
    rb(p,u,.271,.036,(.292,.091,.008),ox,.0036)
    rb(p,u,.271,.041,(.082,.06,.006),seal,.0024)
    rb(p,u,.271,.046,(.073,.048,.009),ink,.0038)
    for i in sides:
        rb(p,u+.032*i,.273,.055,(.008,.032,.017),nickel,.0028)
        for k in sides:rivet(p,u+i*.126,.271+k*.027,.0399,.0067,iron)
    rb(p,u,.278,.061,(.071,.011,.008),armour,.002)
    rb(p,u,.268,.048,(.051,.007,.007),iron,.001)
    for x in [-.173,.174]:rivet(p,u+x,.312,.023,.0061,metal)

def shroud():
    p=Geo('VernierShroud')
    # One quadrant. Four matched inspection apertures are repeated, the
    # intervening panels carry different servicing and vent details.
    for j in range(8):
        u=U0+j*WIDTH
        l=u-.5*WIDTH+.0014;r=u+.5*WIDTH-.0014
        sector(p,l,r,.219,.324,-.024,.025,matt,10,.0031)
        if j==0:
            a=u-A*.5;d=u+A*.5
            sector(p,l,a,.078,.216,-.029,.026,porcelain,4,.0026)
            sector(p,d,r,.078,.216,-.029,.026,porcelain,4,.0026)
            sector(p,a-.002,d+.002,.194,.216,-.028,.026,porcelain,7,.0014)
            for side in sides:
                h=a if side<0 else d
                q=[(h-.003*side,.112),(h+.002*side,.115),(h+.002*side,.197),(h-.073*side,.197)]
                jacket(p,q if side>0 else q[::-1],-.041,.026,porcelain,.0023)
                rb(p,h-side*.009,.111,-.012,(.018,.064,.043),metal,.003)
                rivet(p,h-side*.012,.119,.009,.0061)
                rivet(p,h-side*.033,.176,.009,.0082,metal)
            sector(p,a,d,.187,.196,-.042,.011,metal,8,.001)
            sector(p,a,d,.126,.189,-.074,-.071,ink,8,.001)
            for i in range(5):copper_cell(p,u+(i-2)*.0642)
        else:
            sector(p,l,r,.078,.216,-.033,.026,porcelain,10,.0027)
        for k in sides:
            rivet(p,u+k*.293,.175,.026,.0115,armour)
            if j>1:rivet(p,u+k*.293,.102,.026,.0076)
        if j==0 or j%3==2:lid(p,u-.036)
        elif j!=1:
            for i in range(6):
                rb(p,u+(i-2.5)*.034,.271,.025,(.026,.069,.006),ox,.0025)
                rb(p,u+(i-2.5)*.034,.272,.028,(.018,.058,.004),seal,.001)
            for i in sides:rivet(p,u+i*.219,.251,.026,.0082,iron)
        if j in (3,7):
            rb(p,u,.144,.028,(.322,.062,.014),seal,.005)
            rb(p,u,.144,.039,(.315,.052,.012),metal,.004)
            for i in range(5):
                rb(p,u+(i-2)*.025,.144,.046,(.016,.025,.002),iron if i else road)
    return p.end()

def stencil35(p):
    # Two hand-cut stencil figures, each with unprinted bridges. Rounded
    # outside corners and an interrupted counter hold the middle bar.
    def stroke(centre,a,b,thick):
        x,y=a;u,v=b
        d=math.hypot(u-x,v-y)
        rb(p,centre+(u+x)*.0005,.288+(v+y)*.0005,.02595,
             (.001*(d+1),.001*thick,.00086),ink,.0003,math.atan2(v-y,u-x))
    for j in range(2):
        c=.388+.040*j
        for y in [19,-19]:
            stroke(c,(-12,y),(-3,y),7.6)
            stroke(c,(-1.23,y),(9,y),7.6)
        for y,k in [(-19,1),(19,-1)]:
            stroke(c,(8.23,y),(12,y+k*3.73),6.95)
        stroke(c,(12,-15.75),(12,-4),7.7)
        stroke(c,(12,-4),(8.33,0),7)
        stroke(c,(-8 if j==0 else -14,0),(9,0),7.3)
        if j==0:
            stroke(c,(12,15.81),(12,4),7.7)
            stroke(c,(12,4),(8.27,0),7.1)
            stroke(c,(-10,19),(-13,16),6.2)
            stroke(c,(-13,16),(-13,12),6.76)
        else:
            stroke(c,(-11,20),(-11,1),7.6)
            stroke(c,(10,19),(14,19),7.6)
        stroke(c,(-10,-18.9),(-13,-15.9),6.43)
        stroke(c,(-13,-16),(-13,-12.7),7)
def bez(a,b,c,d,t):
    v=1-t
    return a*v**3+b*3*v*v*t+c*3*v*t*t+d*t**3
def lead(p,points,r,m,steps=38):
    # Interwoven wire jacket. Overlay four interlaced pairs on a corrugated
    # nickel tube. Both fittings terminate on the fixed read head.
    v=list(map(V,points))
    path=[]
    for j in range(0,len(v)-2,3):
        for k in range(steps):
            q=bez(*v[j:j+4],k/steps)
            path.append(at(*q))
    path.append(at(*v[-1]))
    sides=26;ref=None
    rings=[];distance=0
    for i,a in enumerate(path):
        if i:distance+=(path[i]-path[i-1]).length
        tangent=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        if ref is None:ref=tangent.cross(Z).normalized()
        else:ref=(ref-tangent*tangent.dot(ref)).normalized()
        side=tangent.cross(ref)
        ring=[]
        for j in range(sides):
            theta=j*tau/sides
            wave=cos(7*theta-distance*387)+sin(6*theta+distance*402)
            thread=r*(1+.046*wave)
            ring.append(cv(a+thread*(ref*cos(theta)+side*sin(theta))))
        rings.append(ring)
    p.p.skin(rings,m,True,True)

def badge(p,root,frame):
    # 8 mm single-line industrial lettering on the flat ceramic cap.
    # Locate in the reader's own basis so the tips never float above a chord.
    figures={
      'V':[[(0,8),(2.36,0),(2.84,0),(5.2,8)]],
      'R':[[(0,0),(0,8),(4.2,8),(5,7.1),(5,4.8),(4.2,4),(0,4)],[(2.1,4),(5.2,0)]],
      '/':[[(1.15,-.5),(3.8,8.5)]],
      '2':[[(0,6.3),(0,7.2),(.86,8),(4.15,8),(5,7.1),(5,5.5),(0,.8),(0,0),(5,0)]],
      '0':[[(0,.94),(0,7),(.9,8),(4.2,8),(5,7),(5,.94),(4.2,0),(.9,0),(0,.94)]],
      '4':[[(3.8,0),(3.8,8),(3.2,8),(0,3.2),(0,2.5),(5.3,2.5)]],
      '8':[[(.8,0),(0,.9),(0,3.1),(.8,4),(4.2,4),(5,4.9),(5,7.1),(4.2,8),(.8,8),(0,7.1),(0,4.9),(.8,4)],[(4.2,4),(5,3.1),(5,.9),(4.2,0),(.8,0)]]}
    for i,symbol in enumerate('VR/2048'):
        for line in figures[symbol]:
            for (a,b),(c,d) in zip(line,line[1:]):
                v=V((-34.2+i*7.93+(a+c)*.5,45.4+(b+d)*.5,115.56))*.001
                length=math.hypot(c-a,d-b)+.446
                p.box(root+frame@v,(length*.001,.00112,.00029),ink if symbol!='/' else amber,0,frame@rz(math.atan2(d-b,c-a)))
    for i in range(15):
        box=V((.0304+.00171*i,.0497,.11556))
        p.box(root+frame@box,(.00108 if i in (0,3,4,6,11,13,14) else .00052,.008,.00023),ox,0,frame)
def sensor():
    p=Geo('VernierReader')
    x=.245
    # Index drive, two-stage dust labyrinth and the mask readout.
    rb(p,x-.07,.124,.032,(.124,.073,.016),seal,.006)
    rb(p,x-.07,.124,.044,(.12,.069,.016),metal,.006)
    for j in sides:
        for k in sides:rivet(p,x-.07+j*.048,.124+k*.019,.053,.007,metal)
    rb(p,x-.052,.114,.057,(.053,.056,.021),ink,.005)
    rb(p,x-.028,.088,.068,(.073,.112,.043),ox,.006,.51)
    rb(p,x-.028,.091,.083,(.064,.118,.02),greyTi,.004,.51)
    n=basis(x)
    box=[(-.125,.009),(-.117,-.026),(-.076,-.049),(.072,-.049),
         (.111,-.039),(.125,-.013),(.125,.046),(.113,.059),(-.103,.059),(-.125,.035)]
    p.shield(box,.077,.068,coal,at(x,0),n,.006)
    # Conical objective is 9 mm radially clear of the rotor face.
    rb(p,x-.028,-.028,.031,(.052,.028,.031),ox,.006)
    p.drum(at(x-.028,-.028,.013),.011,.008,ink,16,axis(x-.028))
    p.drum(at(x-.028,-.028,.009),.008,.002,iron,16,axis(x-.028))
    hood=[(-.125,.003),(-.051,.003),(-.032,.019),(-.009,.019),(.018,.037),
          (.124,.037),(.124,.056),(.109,.068),(-.108,.068),(-.125,.042)]
    # Triangulate the non-convex lower notch of the ceramic cap with
    # explicit flat chord faces rather than a painted texture.
    p.shield(hood,.091,.049,porcelain,at(x,0),n,.0046)
    badge(p,at(x,0),n)
    for u in [-.086,.084]:rivet(p,x+u,.052,.1164,.0054,greyTi)
    for j in range(2):
        k=.014*j-.027
        for i in sides:rb(p,x-.028+.0102*i,k+.005,.113,(.025,.005,.0016),warning,0,.452*i)
    for u in [-.056,0]:rb(p,x+u,-.02,.112,(.0008,.053,.0014),ink)
    rb(p,x+.092,.018,.108,(.034,.028,.012),ox,.004)
    p.drum(at(x+.096,.016,.116),.0092,.005,ink,28,axis(x+.096),.0012)
    p.drum(at(x+.096,.016,.12),.0053,.006,signal,36,axis(x+.096),.0018)
    for i in sides:
        a=x+i*.115
        rb(p,a,.012,.082,(.009,.056,.045),iron,.003)
    stencil35(p)
    # Two redundant bracketed paths; their bend radii do not depend on roll.
    lead(p,[(.073,.305,.048),(.213,.307,.049),(.285,.227,.057),(.419,.224,.055),
            (.505,.22,.053),(.516,.193,.051),(.471,.15,.051),
            (.407,.092,.049),(.399,.045,.069),(.343,.042,.072)],.0104,cable,99)
    lead(p,[(.073,.282,.049),(.209,.28,.049),(.264,.202,.049),(.415,.199,.053)],.0092,braid,78)
    lead(p,[(.179,.245,.052),(.285,.249,.052),(.298,.177,.059),(.411,.175,.056),
            (.465,.17,.062),(.469,.186,.065),(.491,.21,.057)],.0093,cable,74)
    for u,v,h,t in [(.079,.292,.054,0),(.42,.2,.058,-.06),(.489,.207,.06,-.37)]:
        rb(p,u,v,h,(.026,.074,.024),greyTi,.003,t)
        rb(p,u,v,h+.014,(.023,.074,.006),metal,.002,t)
        for k in sides:rivet(p,u+.027*k*sin(-t),v+.026*k*cos(t),h+.017,.0067,metal)
    for u,s,m in [(.143,.036,ox),(.158,.036,nickel),(.172,.029,metal),(.19,.03,road),(.207,.029,road),(.225,.028,road)]:
        u0=.245+(.177-u)*.039
        p.drum(at(u,u0,.052),s*.5,.018,m,16,basis(u)@X,.0012)
    for q in [.184,.191,.202,.22]:p.drum(at(q,.244,.052),.01525,.00095,amber,16,basis(q)@X)
    for v in [.19,.206]:rb(p,.49,v,.04,(.032,.024,.042),ox,.004)
    # Stand-offs land on the armour, beneath the saddle feet.
    for u,v,h,t in [(.079,.292,.054,0),(.42,.2,.058,-.06),(.489,.207,.06,-.37)]:
        rb(p,u,v,h*.58,(.026,.069,.038),greyTi,.003,t)
    rb(p,.145,.245,.038,(.037,.034,.027),armour,.0045)
    return p.end()

def wrap():
    p=Geo('VernierWrap')
    rng=random.Random(753)
    # Soft split gold foil on six access covers per full power ring,
    # creased at the clamp ring and peppered with captive washers.
    left=-.746;charts=[]
    for j in range(4):
        a=left+j*tau*R0/8
        sector(p,a,a+1.106,-.326,-.084,-.021,.013,ox,15,.003)
        sector(p,a+1.111,a+2.574,-.326,-.084,-.023,.007,coal,19,.004)
        for u in [a+.04,a+1.067,a+1.149,a+1.762,a+2.539]:
            for k in [-.116,-.279]:rivet(p,u,k,.013 if u<a+1.11 else .007,.0084,greyTi)
        for k in range(6):
            rb(p,a+1.348+.056*k,-.183,.012,(.018,.099,.014),iron,.003)
    for t in range(2):
        u0=left+.092+t*tau*R0*.25
        count=89;rows=23;top=[];mesh=[]
        for j in range(rows+1):
            row=[]
            for i in range(count+1):
                a=i/count;v=j/rows
                u=u0+a*.935
                end=-.106-a*a*.13-.018*cos(a*10)
                if j==rows:top.append(at(u,end,.061))
                envelope=sin(pi*v)**.32*sin(pi*a)**.19
                wave=(.016*sin(a*44+1.5*sin(7*v))+.009*sin(a*77-v*3)+.007*rng.uniform(-1,1))*envelope
                h=.042+.026*v+.011*sin(pi*v)+wave
                row.append(cv(at(u,-.33+v*(end+.33),max(h,.017))))
            mesh.append(row)
        charts.append((len(p.p.v),len(p.p.f)))
        p.p.skin(mesh,gold,False,True,False,True)
        p.line(top,.0075,nickel,7)
        p.line([a+V((0,0,.012)) for a in top],.0056,metal,7)
        for k in range(12):
            u=u0+.935*(k+.5)/12
            a=(u-u0)/.935
            end=-.106-a*a*.13-.018*cos(a*10)
            rivet(p,u,end,.063,.0049,nickel)
    ob=p.end()
    geo=ob.data;uv={}
    for i,j in charts:
        for k in range(j,j+2*rows*count):
            pts=[v-i for v in geo.polygons[k].vertices]
            uv[k]=[(.04+(v//(count+1))*.826/rows,.036+(v%(count+1))*.924/count) for v in pts]
    insulation.unfold(geo,uv)
    return ob
def transit():
    p=Geo('VernierSleeve')
    flange(p,2.843,3.27,-.3695,.32,ox,80,0)
    flange(p,3.255,3.286,-.016,.085,metal,80,0)
    flange(p,3.263,3.31,.081,.319,matt,80,0)
    flange(p,3.265,3.281,-.219,-.042,grey,80,0)
    for i in range(16):
        u=U0+WIDTH*i*2
        rb(p,u,.182,.035,(.213,.093,.037),greyTi)
    return p.end()
parts=[stator(),rotor(),cage(),ball(),shroud(),sensor(),wrap(),transit()]
bpy.context.view_layer.update()
samples=int(os.getenv('UMBRA_AO','13'))
for ob in parts:
    ob.data.calc_loop_triangles()
    print('PART',ob.name,len(ob.data.vertices),len(ob.data.loop_triangles),flush=True)
    if samples and ob not in (parts[3],parts[-1]):vertex_shade(ob,samples)
export('vernier',vertex_colors=bool(samples),texcoords=True)
insulation.put_plate(gold,ROOT/'public'/'earth'/'polyimide.png')
if os.getenv('UMBRA_SHOT','1')=='1':
    from vernier_take import shoot
    shoot(ROOT,parts)
else:
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'work'/'vernier-source.blend'),compress=True)
