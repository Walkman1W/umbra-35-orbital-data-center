"""UMBRA 35 game assets. Run from a clean Blender --background --factory-startup.
No open document is edited. GLB exports are in metres, +Y up after conversion.
The saved production file includes short motion studies. Game poses use live IK.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *

# -------- Aurora / launch vehicle --------
collection('01 | AURORA  •  launch complex')
rocket=obj("Aurora")
first=Part('Core',rocket)
def bell(p,x,y,z,r):
    shape=[(0,1),(.34,.86),(.72,.68),(1.12,.5),(1.51,.38),(1.73,.46),(1.94,.54)]
    p.lathe((x,y,z),[(h*r,a*r) for h,a in shape],graph,32,cap=False)
    p.lathe((x,y,z),[(h*r,(a-.032)*r) for h,a in shape[::-1]],night,24,cap=False)
    for h,a in shape[:-1]:
        p.drum((x,y,z+(h+.035)*r),(a+.04)*r,.064*r,copper if h==1.12 else steel,32)
    p.drum((x,y,z+2.14*r),r*.49,1.32*r,silver,20)
    for i in range(8):
        v=tau*i/8
        p.tube((x+r*.45*cos(v),y+r*.45*sin(v),z+1.52*r),(x+r*.88*cos(v),y+r*.88*sin(v),z+2.7*r),.071*r,steel)
def tank(p,r,low,hi,seams,bands,offset=0):
    p.drum((0,0,(hi+low)/2),r,hi-low,white,64)
    for z in [low+.075,hi-.075]+seams:
        p.drum((0,0,z),r+.017,.054,silver,64)
    for z,h in bands:p.drum((0,0,z),r+.029,h,orange,64)
    for i in range(12):
        a=tau*i/12+offset
        p.box((cos(a)*r,sin(a)*r,(hi+low)/2),(.026,.026,hi-low-.12),steel,0,R(a))
        if i%3==1:
            for z in [low+1.02,hi-.93]:
                p.box((cos(a)*r,sin(a)*r,z),(.11,.49,.85),silver,.038,R(a))
                p.box((cos(a)*(r+.047),sin(a)*(r+.047),z),(.043,.36,.72),white,0,R(a))
        if i%6==0:
            p.drum(((r+.09)*cos(a),(r+.09)*sin(a),(hi+low)/2),.105,hi-low-.34,steel,10)
            for k in range(9):
                p.box(((r+.09)*cos(a),(r+.09)*sin(a),low+.42+(hi-low-.84)*k/8),(.29,.29,.1),silver,0,R(a))
for i in range(7):
    a=tau*i/7
    bell(first,2.66*cos(a),2.66*sin(a),.12,1.07)
bell(first,0,0,.2,1.2)
first.drum((0,0,3.56),4.17,1.62,graph,56)
for i in range(32):
    a=tau*i/32
    first.box((4.17*cos(a),4.17*sin(a),3.52),(.25,.13,1.66),steel,0,R(a))
tank(first,4.19,4.25,34.2,[5.11,10,16.8,22.1,29.8,33.5],[])
for a in [-1.29,1.84]:
    first.lathe((0,0,0),[(4.3,4.208),(34.18,4.208)],graph,6,cap=False,start=a-.157,arc=.314)
first.drum((0,0,37.56),4.21,6.72,graph,64)
for i in range(48):
    a=tau*i/48
    first.box((4.22*cos(a),4.22*sin(a),37.58),(.15,.127,6.24),steel if i%4==1 else graph,0,R(a))
for z in [34.33,40.8]:first.drum((0,0,z),4.29,.19,steel,64)
core=first.finish()
boosters=[]
for side,tag in zip(sides,'LR'):
    b=Part('Side'+tag,rocket,(6.82*side,0,0))
    bell(b,0,0,.0,1.71)
    b.lathe((0,0,0),[(3.4,2.36),(4.4,2.31),(6.41,2.09)],white)
    tank(b,2.09,6.41,28.9,[6.62,13.54,19.11,27.85],[(23.56,.85),(25.06,.85)],.13)
    b.lathe((0,0,0),[(28.88,2.09),(29.4,2.07),(30.23,1.91),(31.33,1.54),(32.2,1.11),(33.47,.37),(33.76,.10)],white,40)
    for z in [3.52,6.07,29.1]:b.drum((0,0,z),2.39 if z<4 else 2.16 if z<7 else 2.1,.13,steel,36)
    for z in [7.46,21.93,28.32]:
        b.box((-2.28*side,0,z),(.82,1.7,.9),steel,.1)
        b.box((-2.22*side,0,z),(.25,1.97,.68),graph)
    for k in [-.9,.98]:
        b.drum((k,-1.92,11.3),.119,10.1,steel,10)
        for i in range(5):b.drum((k,-1.92,6.63+i*2.34),.181,.19,silver,10)
    boosters.append(b.finish())
upper=Part('Upper',rocket)
bell(upper,0,0,35.1,2.54)
tank(upper,4.21,40.93,46.09,[42.6,44.11],[(41.78,.93)])
upper.drum((0,0,46.47),3.69,1.19,graph,40)
upper.drum((0,0,47.2),3.4,.45,silver,40)
upper=upper.finish()
fairings=[]
for side,tag in zip(sides,'LR'):
    f=Part('Shroud'+tag,rocket,(0,0,46.1))
    start=pi/2 if side<0 else -pi/2
    profile=[(0,4.23),(1.48,4.97),(2,5.01),(9.72,5.01),(11.53,4.92),(13.9,4.53),(16.03,3.96),(18.4,3.02),(20.02,2.06),(21.11,1.26),(21.9,.46),(22.04,.08)]
    f.lathe((0,0,0),profile,white,40,cap=False,start=start,arc=pi)
    f.lathe((0,0,0),[(h,r-.068) for h,r in profile[::-1]],steel,40,cap=False,start=start,arc=pi)
    for h,r in [profile[1],profile[3],profile[5],profile[8]]:
        f.lathe((0,0,0),[(h-.027,r+.033),(h+.027,r+.033)],silver,40,cap=False,start=start,arc=pi)
    for i in range(7):
        a=start+i*pi/6
        f.line([((r-.012)*cos(a),(r-.012)*sin(a),h) for h,r in profile],.038 if i in [0,6] else .022,steel,6)
        if i<6:
            a+=.134
            f.box((5*cos(a),5*sin(a),2.7),(.13,.4,.84),silver,.045,R(a))
    for i,ch in enumerate('35'):
        if side==sides[i]:
            a=side*.204
            # draw a single numeral following the cylindrical tangent
            for bar,(x,z,w,h) in zip('abcdefg',[(0,1,1,.2),(.46,.51,.19,.87),(.46,-.51,.19,.87),(0,-1,1,.2),(-.46,-.51,.19,.87),(-.46,.51,.19,.87),(0,0,.94,.2)]):
                if bar not in ['abcdg','acdfg'][i]:continue
                theta=a+x*.27
                f.box((5.032*sin(theta),-5.032*cos(theta),6.42+1.35*z),(1.35*w,.086,1.35*h),graph,0,R(theta))
    fairings.append(f.finish())
# Cargo tug. The same mesh is revealed inside the shroud in the game, then
# reused at the rendezvous. The origin of its forward seal is at z = 60 m.
payload=Part('Cargo',rocket)
prng=random.Random(111)
def polar(r,a,z):return V((r*cos(a),r*sin(a),z))
def smallbell(part,c,r,v):
    part.lathe(c,[(-r,.53*r),(-r*.71,.69*r),(0,r),(.02*r,.86*r),(-r*.74,.46*r)],graph,14,v)
    part.drum(c,r,.12*r,copper,14,v)
    part.drum(V(c)+V(v)*r*.072,.88*r,.03*r,night,14,v)
def chevrons(part,r,a,z):
    for j in range(3):
        for s in sides:
            local=V((r,s*.13,z+j*.183))
            rot=M.Rotation(-s*.68,3,'X')
            part.box(R(a)@local,(.037,.418,.105),orange,0,R(a)@rot)
payload.drum((0,0,52.4),3.11,9.85,graph,32)
for n,z in enumerate([49.02,52.54,56.06]):
    payload.lathe((0,0,z),[(-1.459,3.24),(-1.3,3.49),(1.28,3.49),(1.406,3.31)],white,16,smooth=False)
    for end in sides:
        payload.drum((0,0,z+1.334*end),3.496,.196,silver,16)
        payload.drum((0,0,z+1.197*end),3.502,.042,steel,16)
    if n<2:
        bands=[]
        for k in range(7):
            ring=[]
            for j in range(64):
                a=tau*j/64
                ring.append(polar(3.334+prng.uniform(-.086,.107),a,z+1.39+k*.123+prng.uniform(-.059,.059)))
            bands.append(ring)
        payload.skin(bands,gold,False,wrinkle=True)
    for j in range(16):
        a=tau*(j+.5)/16
        if j%4==3:
            payload.box(polar(3.445,a,z),(.08,1.221,1.914),graph,.058,R(a))
            for i in range(7):payload.box(polar(3.49,a,z-.841+i*.28),(.054,1.184,.047),steel,0,R(a))
        else:
            payload.box(polar(3.437,a,z),(.068,1.288,2.276),white,.032,R(a))
            for s in sides:
                payload.bolt(R(a)@V((3.476,s*.53,z+s*.93)),.044,graph,polar(1,a,0))
            if j%4==1:chevrons(payload,3.483,a,z-.21)
            if j%4==2:
                payload.box(polar(3.491,a,z-.373),(.044,.84,1.067),steel,.018,R(a))
                payload.box(polar(3.526,a,z-.37),(.053,.799,1.011),white,.025,R(a))
                payload.box(polar(3.5,a,z+.61),(.164,.576,.23),graph,.04,R(a))
                payload.box(polar(3.59,a,z+.61),(.058,.418,.093),lamp,0,R(a))
        if j%2==0:
            payload.box(polar(3.531,a,z+1.35),(.147,.37,.369),graph,.051,R(a))
            payload.drum(polar(3.625,a,z+1.32),.081,.31,silver,10,polar(1,a+pi/2,0))
for n,z in enumerate([48.92,56.17]):
    face=-1 if n==0 else 1
    for i in range(4):
        a=i*pi/2
        payload.box(polar(3.54,a,z),(.55,.787,1.64),steel,.067,R(a))
        payload.box(polar(3.978,a,z),(.997,1.458,1.952),graph,.211,R(a))
        payload.box(polar(4.418,a,z),(.145,.746,1.19),steel,.055,R(a))
        for side in sides:
            payload.box(R(a)@V((4.05,side*.712,z)),(.34,.058,.62),steel,.021,R(a))
            payload.box(R(a)@V((4.05,side*.751,z)),(.152,.052,.452),lamp,0,R(a))
            smallbell(payload,R(a)@V((4.022,.286*side,z+1.238*face)),.251,(0,0,face))
        smallbell(payload,polar(4.615,a,z-.171),.219,polar(1,a,0))
        payload.drum(polar(4.52,a,z+.312),.111,.082,led,12,polar(1,a,0))
payload.drum((0,0,47.57),3.21,.286,graph,24)
payload.ring(0,0,47.485,2.68,.153,copper)
for j in range(8):payload.drum(polar(1.97,j*pi/4,47.473),.4,.133,steel,12)
payload.lathe((0,0,57.401),[(0,3.38),(.42,3.19),(1.159,2.36),(1.243,2.24)],white,24,smooth=False)
payload.drum((0,0,58.29),2.751,.221,steel,24)
for j in range(12):
    a=tau*j/12
    payload.box(polar(2.768,a,58.27),(.258,.341,.368),graph,.075,R(a))
    payload.box(polar(2.841,a,58.462),(.098,.197,.081),led,0,R(a))
    payload.tube(polar(3.32,a,57.414),polar(2.37,a,58.553),.034,silver)
def collar(p,z,flip=0):
    p.drum((0,0,z-.957),2.279,.486,graph,36)
    p.drum((0,0,z-.669),1.80,.329,silver,36)
    p.lathe((0,0,z),[(-.55,1.815),(-.372,1.723),(-.091,1.688),(-.091,1.092),(-.68,1.092)],graph,48)
    p.drum((0,0,z-.419),1.177,.262,night,36)
    for rad,thick,h,m in [(1.108,.066,-.166,steel),(1.269,.078,-.118,copper),(1.421,.105,-.105,silver),(1.559,.062,-.119,gold),(1.754,.088,-.416,steel)]:
        p.ring(0,0,z+h,rad,thick,m,48)
    for i in range(18):
        a=tau*i/18+pi/2+flip
        p.box(polar(1.821,a,z-.51),(.244,.351,.236),silver,.03,R(a))
        p.bolt(polar(1.838,a,z-.376),.066,graph,up)
        if i%6==3:
            p.box(polar(1.483,a,z-.007),(.162,.375,.073),lamp,.018,R(a))
        if i%6==0:
            def section(r,w,h):
                return [R(a)@V((r,q*w,z+dh)) for q,dh in [(-1,h),(1,h),(1,h-.23),(-1,h-.23)]]
            p.skin([section(1.552,.475,.038),section(2.206,.128,-.008),section(2.279,.09,-.091)],silver)
            p.box(polar(1.881,a,z-.295),(.562,.51,.431),graph,.046,R(a))
            p.drum(polar(1.659,a,z-.198),.107,1.12,steel,16,polar(1,a+pi/2,0))
            p.bolt(polar(2.122,a,z+.023),.064,graph,up)
            for s in sides:p.bolt(R(a)@V((1.69,s*.299,z+.04)),.066,graph,up)
collar(payload,60)
cargo=payload.finish()
receiver=Part('DockRing')
receiver.lathe((0,0,0),[(-2.36,1.18),(-2.14,1.665),(-1.73,1.744),(-1.285,2.209)],white,24,smooth=False)
receiver.drum((0,0,-2.02),1.695,.118,steel,24)
for i in range(12):
    a=tau*i/12
    receiver.line([polar(1.64,a,-2.137),polar(1.846,a,-1.782),polar(2.21,a,-1.193)],.063,copper)
    receiver.box(polar(2.222,a,-1.058),(.246,.3,.517),white,.06,R(a))
    receiver.box(polar(2.36,a,-1.018),(.056,.162,.274),led,0,R(a))
collar(receiver,0,pi/3)
receiver=receiver.finish()
pad=obj("Pad")
p=Part("Gantry",pad,(-26,1,0))
def rail(p,a,b,h=1.16,count=7):
    for f in [.45,1]:
        p.tube(V(a)+V((0,0,h*f)),V(b)+V((0,0,h*f)),.041,orange,6)
    for i in range(count+1):
        v=V(a).lerp(V(b),i/count)
        p.tube(v,v+V((0,0,h)),.044,steel,6)
for sx in sides:
    for sy in sides:
        x,y=4.4*sx,4.4*sy
        p.box((x,y,28),(.73,.73,73),steel,.09)
        p.tube((x,y,-9),(x*1.68,y*1.68,-9),.51,steel)
        p.tube((x*1.68,y*1.68,-9),(x,y,41),.49,steel)
        p.drum((x,y,66),.13,6,steel)
        p.drum((x,y,69.02),.14,.34,lamp)
        for k in range(7):
            z=k*9.4-5
            p.tube((x,y,z),(-x,y,z+9.38),.21,steel)
            p.tube((x,y,z),(x,-y,z+9.38),.21,steel)
            p.box((x,y,z),(.91,.91,.63),silver)
for k in range(8):
    z=k*9.4-5
    p.box((0,0,z),(11.56,11.04,.48),steel)
    p.box((0,-5.06,z-.6),(11.5,.36,.86),graph)
    for x in [-5.03,0,5.03]:p.box((x,-5.38,z-.5),(.46,.41,.35),lamp)
    rail(p,[-5.6,-5.46,z+.26],[5.6,-5.46,z+.26])
    rail(p,[5.62,-5.46,z+.26],[5.62,5.46,z+.26])
    if k>=7:break
    sign=1 if k%2 else -1
    for j in range(20):p.box(((j-10)*.45*sign,-6,z+.4+.47*j),(.53,1.69,.15),steel)
    rail(p,[-4.45*sign,-6.84,z+.48],[4.42*sign,-6.84,z+9.58],1.2,9)
    p.tube((-4.56*sign,-6.6,z-.6),(4.38*sign,-6.6,z+8.74),.23,steel)
    for j in range(4):
        p.box((-3.6+2*j,0,z+3.6),(1.7,5.7,6.75),graph)
        p.box((-3.6+2*j,-2.88,z+3.5),(1.24,.14,5.6),steel)
p.box((-.58,.4,62.49),(6.63,6.17,4.2),concrete)
p.drum((0,0,67.3),.18,10.49,steel)
p.drum((0,0,72.65),.17,.45,lamp)
for j in range(5):
    x=4.4+j*.61
    p.drum((x,-5.57,26.8),.32 if not j else .203,66,silver if j<2 else copper,12)
    for k in range(9):p.drum((x,-5.57,k*7.2),.39 if not j else .29,.28,steel,10)
p.finish()
arms=[]
for k,z in enumerate([12.52,37.03,54.0]):
    m=Part("Service"+str(k),pad,(-19.1,0,z))
    L=[10.19,14.93,14.18][k]
    m.drum((0,0,0),1.04,3.9,steel)
    for dy in sides:
        for h in sides:m.tube((0,dy*.9,h*.67),(L,dy*.9,h*.67),.146,silver)
        for j in range(8):
            m.tube((L*j/8,dy*.9,(-1)**j*.67),(L*(j+1)/8,dy*.9,(-1)**(j+1)*.67),.14,steel)
    for i in range(3):m.tube((0,-.6+i*.54,0),(L,-.6+i*.54,0),.23,copper if i==1 else silver)
    for j in range(4):
        m.box((j*L/4,0,0),(.23,2.16,1.77),steel)
        m.box((j*L/4,-1.12,.56),(.15,.11,.41),lamp)
    m.line([(L*f,-.6,-.38-1.62*sin(f*pi)) for f in [i/12 for i in range(13)]],.145,copper)
    m.box((L-.55,0,0),(1.32,2.37,1.52),graph,.2)
    m.box((L-.19,0,0),(.23,2.4,1.54),orange)
    arms.append(m.finish())
# -------- U35 / coastal flame trench. Concept 17, ground support --------
# The tower sits on an isolated pedestal. A clear, open channel under the
# bells spills into the flared drain. World origin is the nozzle plane.
asphalt=mat("Tarmac","282c32",.11,.67)
coolgrey=mat("Cement","85807a",.07,.74)
fibre=mat("Cast concrete","595751",.12,.78)
rib=mat("Ribbed metal","383d43",.67,.57)
pavement=mat("Wet runway","36383a",.1,.47)
paint=mat("Road marking","e3ce97",.05,.74)
ochre=mat("Warning yellow","f89b14",.33,.34)
pond=mat("Rain pond","253543",.37,.14)
fire=mat("Hood light","ffad48",.14,.26,5.4)
olive=mat("Marsh reeds","414428",.03,.85)
brush=mat("Dark grass","293326",.05,.81)
um=mat("Service foliage","303c2b",.03,.91)
base=Part('Apron',pad)
def fixture(p,x,y,z,w=.93):
    p.box((x,y+.057,z+.036),(w+.252,.416,.365),graph,.046)
    p.box((x,y-.14,z),(w,.207,.192),fire)
    p.box((x,y-.119,z+.189),(w+.261,.456,.057),steel)
def slats(p,x,y,z,w,h,steps=7):
    p.box((x,y,z),(w+.22,.29,h+.22),steel)
    p.box((x,y-.151,z),(w,.11,h),night)
    for j in range(steps):
        p.box((x,y-.25,z+(j+.5-steps*.5)*h/steps),(w,.252,h*.398/steps),rib,0,M.Rotation(-.36,3,'X'))
    for a in sides:p.box((x+a*w*.48,y-.269,z),(.11,.197,h+.15),steel)
def warning(p,x,y,z,w,h):
    # Alternating painted quadrilaterals clipped to the wall edges.
    p.box((x,y,z),(w,.062,h),white)
    count=max(1,int(h/w+.5))
    for j in range(count):
        a=z-.5*h+j*h/count
        k=.5*h/count
        start=len(p.v)
        for u,v in [(-1,0),(1,1),(1,2),(-1,1)]:p.v.append((x+u*w*.5,y-.033,a+v*k))
        p.face([start+i for i in range(4)],orange)
def facing(p,a,b,height,top,m):
    for u in (0,1):
        start=len(p.v)
        for pos in [(a[0],a[1],top-height),(b[0],b[1],top-height),(b[0],b[1],top),(a[0],a[1],top)]:p.v.append(pos)
        p.face([start+i for i in ([0,1,2,3] if u else [3,2,1,0])],m)
def canopy(p,x,y,z,width,height):
    p.box((x,y,z),(width,.45,height),fibre)
    for s in sides:p.box((x+s*(width*.5-.141),y-.22,z),(.28,.35,height),steel)
    p.box((x,y-.32,z+.48*height),(width+.09,.49,.182),steel)
    slats(p,x,y-.22,z,width-.92,height-.908,max(5,int(height*1.81)))
    fixture(p,x,y-.551,z+.504*height)
# Below-grade trench with ribbed lining and hot-face diverters
base.box((0,16,-15.52),(485,294,8.28),asphalt)
# A vertical phone view backs up beyond the main water tank road.
# Continue the concrete across the entire near plane in that camera.
base.box((0,-307,-9.89),(1024,540,3.37),asphalt)
for lane in range(5):
    y=-67.-61.*lane
    base.box((0,y,-8.178),(321,11.74,.061),pavement)
    for s in sides:
        base.box((0,y+5.2*s,-8.135),(321,.164,.032),paint)
        base.box((0,y+6.6*s,-8.179),(321,.418,.067),night)
    for j in range(-14,15):
        base.box((j*10,y,-8.132),(4.1,.132,.039),paint)
        if j%2:
            for s in sides:
                base.box((j*10,y+5.914*s,-8.129),(.676,.431,.148),graph,.038)
                base.box((j*10,y+5.914*s,-8.039),(.426,.217,.035),fire)
    for j in range(14):
        # Painted blocks at the access strip and a grated trench.
        base.box((26+1.086*j,y-13.4,-8.204),(.452,3.38,.009),paint)
    for j in range(96):
        base.box((j*.311+1,y+6.6,-8.145),(.063,.447,.047),steel)
base.box((0,67,-9.92),(348,94,3.41),asphalt)
base.box((0,0,-11.73),(24.62,80,.93),rib)
for s in sides:
    base.box((s*94,-9,-9.874),(163.44,58,3.34),asphalt)
    base.box((s*11,-7,-9.893),(3.41,54,3.46),graph)
    base.box((s*30.39,1,-5.037),(42.31,34,6.294),fibre)
    base.box((s*30.39,1,-1.98),(42.49,34.46,.29),concrete)
    base.box((s*9.23,1,-6.482),(.513,34.25,9.193),rib)
    base.box((s*13.07,-24,-9.49),(1.47,16.4,2.761),concrete)
    for x in (11.1,19.93,24.28,28.61,32.93,37.32,41.6,46.19,50.66):
        base.box((s*x,-16.26,-5.08),(.356,.43,6.169),concrete)
    for x in (10.09,20.98):
        warning(base,s*x,-16.497,-4.89,1.514,5.92)
    # Angled louver bank at the channel entrance
    x=s*13.657
    slats(base,x,-16.3,-3.807,4.3,1.58,5)
    rot=M.Rotation(-.533,3,'X')
    base.box((x,-17.23,-6.296),(5.42,.596,4.176),concrete,0,rot)
    base.box((x,-17.574,-6.09),(4.86,.22,3.784),night,0,rot)
    for j in range(10):
        base.box((x+(j-4.5)*.481,-17.752,-6.1),(.084,.196,3.78),steel,0,rot)
    for j in range(6):
        x=s*(24.65+j*4.354)
        base.box((x,-16.27,-5.35),(3.88,.43,4.681),concrete)
        if not j%2:slats(base,x,-16.52,-4.956,2.79,2.07)
        else:base.box((x,-16.57,-6.13),(2.54,.17,3.94),steel)
        fixture(base,x,-16.7,-2.62,1.362)
    for x in (-7,-2,2,7):
        base.line([(x,6.38*s,-3.1),(x,4.5*s,1.76),(x,2.6*s,3.38)],.47,steel)
        base.box((x,s*4,2.97),(1.14,2.42,1.39),graph,.12)
        base.tube((x-.318,6.873*s,-1.68),(x-.318,4.21*s,2.911),.17,silver)
    base.box((0,6.7*s,-1.682),(22,1.58,1.4),steel)
    base.box((0,10.95*s,-2.395),(19.57,9.66,.97),fibre)
    for x in range(-8,10,4):
        fixture(base,x,7.55*s,-1.646,1.18)
        fixture(base,x,15.94*s,-2.72,1.17)
    base.box((0,15.8*s,-2.17),(20,.74,1.35),steel)
    rail(base,[-16,15.923*s,-1.76],[16,15.923*s,-1.76],1.162,16)
    rail(base,[-51,15.923*s,-1.76],[-20,15.923*s,-1.76],1.162,16)
    rail(base,[20,15.923*s,-1.76],[51,15.923*s,-1.76],1.162,16)
    rail(base,[s*9.64,-5.75,-1.76],[s*9.64,5.75,-1.76],.946,7)
    # Egress stairs, contrasting nosings and double hand rails.
    for j in range(27):
        y=-16.23-j*.383;z=-1.846-.235*j
        base.box((s*18,y,z),(3.36,.432,.128),steel)
        base.box((s*18,y-.19,z+.066),(3.42,.087,.059),ochre)
    for a in sides:
        x=s*18+1.67*a
        base.box((x,-21.18,-5.179),(.257,12.657,.42),rib,0,M.Rotation(.552,3,'X'))
        rail(base,[x,-26.316,-8.181],[x,-16.058,-1.791],1.196,9)
    for z,m in [(-4.29,silver),(-5.12,rib),(-5.88,copper)]:
        base.tube((s*23,-17.399,z),(s*49,-17.399,z),.247,m,10)
        for x in range(24,50,5):base.drum((s*x,-17.399,z),.327,.168,steel,10,ax)
    for z in [-3.36,-5.027,-6.693,-8.36,-10.02]:
        for j in range(5):
            base.box((s*8.91,-12.478+j*6.257,z),(.273,6.15,1.55),rib if j%2 else graph)
    for x in range(23,50,4):
        for y in (-13,13):
            base.box((s*x,y,-1.828),(.06,5,.03),rib)
    base.box((s*26.2,0,-1.53),(15.42,14.421,1.04),concrete)
base.finish()
# Compressor gallery on two open trusses to the right of the platform.
p=Part('Cryogenic',pad)
for x in (-48,-34.3,21.8):
    z=1.8
    p.box((x,7,z),(11.13,8.61,7.26),concrete,.114)
    p.box((x,7,5.516),(11.62,8.85,.43),steel)
    for s in sides:
        canopy(p,x+2.515*s,2.414,z,4.98,5.67)
        rail(p,(x+5.44*s,2.73,5.73),(x+5.44*s,11.1,5.73),1.,5)
    rail(p,(x-5.4,2.631,5.73),(x+5.4,2.631,5.73),1.,5)
    for j in [-2,2]:
        p.box((x+j,7.24,6.2),(3.57,4.57,1.286),steel,.087)
        p.drum((x+j,7.62,6.91),1.4,.24,graph,20)
        p.drum((x+j,7.62,7.07),1.09,.088,rib,20)
for j in range(7):
    x=28+j*5.4
    p.box((x,-2.16,-1.16),(1.289,4,1.49),concrete)
    for y in (-3.779,-.56):
        p.box((x,y,1.17),(.339,.346,5.634),steel)
        p.box((x,y,.651),(.57,.57,.66),rib)
        if j<6:
            for h in (2.894,4.):p.box((x+2.7,y,h),(5.4,.25,.17),steel)
            p.tube((x,y,4.),(x+2.7,y,2.896),.091,steel)
            p.tube((x+2.7,y,2.896),(x+5.4,y,4.),.091,steel)
    p.box((x,-2.15,3.889),(.4,3.68,.233),steel)
    if j<6:fixture(p,x+2.7,-3.761,3.676,.784)
    for y,h,r,m in [(-2.25,4.688,.55,silver),(-1.17,4.532,.33,rib),(-3.22,4.48,.251,copper),(-2.86,.646,.683,silver),(-1.38,.324,.446,steel)]:
        if j==0:
            p.line([(15,y,h),(60.38,y,h),(61.47,y,h-1.081),(61.47,y,-3.996),(61.47,13.75,-3.996)],r,m,14)
        p.drum((x+.82,y,h),r+.112,.18,steel,12,ax)
        p.drum((x+1.22,y,h),r+.041,.34,ochre if j%3==1 else rib,12,ax)
# Buried conduits and transfer bridge on the service side.
for s in sides:
    for y in (-11,-9.65,-8.216):
        p.tube((s*11.31,y,-.964),(s*50.54,y,-.964),.58,steel,12)
        for x in range(12,51,5):
            p.drum((s*x,y,-.964),.651,.23,silver,12,ax)
    for x in range(13,51,4):
        p.box((s*x,-9.643,-1.642),(.51,5.18,.543),rib)
    for j in range(5):
        x=s*(24+j*4)
        p.box((x,-5.52,-.67),(3.43,2.63,2.44),steel,.181)
        slats(p,x,-6.87,-.616,2.63,1.69,5)
# Domed tanks with access platform, fill and drain lines.
for i,(x,y) in enumerate([(-88,21),(-71,21),(58,20),(72,18),(86,16)]):
    p.drum((x,y,-7.621),6.15,1.2,concrete,32)
    p.drum((x,y,-5.44),4.49,3.38,steel,26)
    for j in range(12):
        a=tau*j/12
        p.box((x+4.359*cos(a),y+4.359*sin(a),-5.42),(.51,.43,3.26),rib,0,R(a))
    p.lathe((x,y,-4.19),[(0,4.16),(.78,4.78),(1.64,4.91),(10.334,4.91)]+[(10.36+sin(j*pi/16)*4.61,.81+cos(j*pi/16)*4.099) for j in range(1,9)],white,34)
    for h in (1.623,5.1,10.262):p.drum((x,y,-4.19+h),4.971,.141,steel,32)
    p.drum((x,y,10.945),1.46,.369,graph,20)
    for j in range(8):
        a=j*pi/4
        p.tube((x+1.32*cos(a),y+1.32*sin(a),11.0),(x+1.32*cos(a),y+1.32*sin(a),12.04),.062,ochre,5)
    p.ring(x,y,12.074,1.32,.056,ochre,16)
    for j in [-1,1]:
        px=x+.59*j-1.18
        p.line([(px,y-5.05,-5.81),(px,y-5.05,5.58),(px,y-4.31,6.28)],.157,silver if j>0 else copper)
        for k in range(5):p.drum((px,y-5.05,k*2.12-4.),.221,.084,rib,8)
    fixture(p,x+.58,y-4.92,-2.78)
    p.tube((x,y,-4.188),(x,y-8.42,-4.188),.528,silver,12)
p.tube((58,7.93,-4.16),(89,7.93,-4.16),.51,steel,12)
# Service buildings with roof parapets, panel joints and window strips.
for x,y,w,h,d in [(-83,4,22,18,16),(-53,26,32,17,19),(91,-9,16,10,21),(35,54,27,12,14),(-9,69,22,9,13)]:
    p.box((x,y,h*.5-8.113),(w,d,h),concrete)
    p.box((x,y,h-8.02),(w+.673,d+.673,.631),steel)
    for s in sides:
        p.box((x+s*w*.499,y,h*.5-8.11),(.696,d+.4,h),fibre)
        p.box((x+s*w*.293,y,h-7.28),(w*.274,d*.816,2.),rib)
    for j in range(5):
        a=x+w*(j-2)*.187
        canopy(p,a,y-d*.5-.158,h*.364-8.18,w*.171,h*.673)
        p.box((a,y-d*.5-.208,h*.853-8.18),(w*.163,.32,1.33),graph)
        if j in (0,2,3):
            p.box((a,y-d*.5-.385,h*.853-8.18),(w*.096,.1,.881),lamp)
for x,y,h in [(-53,18,17.53),(15.23,8.,9.48),(47.92,-6.,12.18),(88,13,11.8),(-93,-8,13.4)]:
    p.drum((x,y,h*.5-4.075),.188,h+8.18,steel,10)
    p.drum((x,y,.36),.264,.18,rib,10)
    p.box((x,y,h),(2.48,.837,.978),graph)
    for i in [-1,1]:p.box((x+i*.552,y-.499,h),(.936,.318,.552),fire)
p.finish()
# The curving tanker road and its recessed drainage grills.
p=Part('Breakwater',pad)
def road_curve(t):
    x=-11+131*t
    y=-51+4*t+20*(.5-.5*cos(pi*min(1.,t*1.38)))
    return V((x,y,-8.091))
def road_strip(u,v,h,material,steps=45):
    last=None
    for j in range(steps+1):
        t=j/steps
        at=road_curve(t)
        n=V(up).cross(road_curve(t+.001)-at).normalized()
        index=len(p.v)
        p.v.extend([at+n*u+V((0,0,h)),at+n*v+V((0,0,h))])
        if last!=None:p.face([last,index,index+1,last+1],material)
        last=index
road_strip(-5.,5.,0,pavement)
for s in sides:
    road_strip(s*4.41-.079,s*4.41+.079,.024,paint)
    road_strip(s*4.98-.23,s*4.98+.23,.182,concrete)
    for j in range(52):
        t=(j+.5)/52
        at=road_curve(t)
        d=(road_curve(t+.001)-at).normalized()
        n=V(up).cross(d)
        rot=R(math.atan2(d.y,d.x))
        p.box(at+n*(s*4.989)+V((0,0,.101)),(2.52,.46,.213),ochre if j%2 and j%7>2 else rib,0,rot)
        if j%4==2 and t>.18:
            top=at+n*(s*5.39)+V((0,0,.54))
            p.drum(top,.139,1.187,ochre,8)
            p.drum(top+V((0,0,.33)),.145,.16,night,8)
            p.drum(top+V((0,0,.48)),.145,.095,fire,8)
    p.box((s*16.246,-30.,-8.124),(7.64,27,.144),pavement)
    for j in range(5):p.box((s*(14.157+j*.85),-31.573,-8.049),(.32,2.9,.058),paint,0,R(-.53))
for j in range(23):
    t=(j+.32)/23
    at=road_curve(t)
    d=road_curve(t+.001)-at
    p.box(at+V((0,0,.024)),(2.65,.132,.026),paint,0,R(math.atan2(d.y,d.x)))
for y in (-39.76,-45.76):
    p.box((4.,y,-8.027),(43,.47,.122),night)
    for j in range(116):p.box((-17.5+j*.372,y,-7.969),(.13,.49,.071),rib)
    for a in sides:p.box((4.,y+a*.287,-8.012),(43,.09,.132),steel)
for x in range(-33,60,8):
    if -11<x<12:continue
    fixture(p,x,-22.93,-6.68,.55)
    p.box((x,-22.764,-7.38),(.93,.51,1.536),concrete)
# Keep the original equipment-kit random stream stable. The terrain has
# a private seed and does not perturb the foil mesh exported in arm.glb.
for i in range(12):rng.random()
for i in range(18):
    rng.choice(sides)
    for j in range(5):rng.random()
meadow=random.Random(3906)
# Triangular strips with two-sided foliage. The height varies along the
# coastline. Full leaves in front, irregular mangrove masses in back.
def leaf(vs,m):
    start=len(p.v)
    p.v.extend(vs)
    indices=[start+j for j in range(len(vs))]
    p.face(indices,m)
    p.face(indices[::-1],m)
for x,y,r in [(meadow.uniform(-181,182),meadow.uniform(81,113),meadow.uniform(3.,9.5)) for i in range(121)]:
    p.lathe((x,y,-8.67),[(.04,r*1.434),(.52*r,r*1.222),(.98*r,r*.826),(r*1.31,r*.37)],meadow.choice([um,olive,brush]),7,smooth=False)
for i in range(32):
    x,y=meadow.uniform(-142,157),meadow.uniform(74,90)
    dz=meadow.uniform(10.84,17.94)
    foot=V((x,y,-8.31));knee=foot+V((.66,0,dz*.54))
    top=foot+V((2.18,.65,dz))
    p.line([foot,knee,top],.24,graph,6)
    for j in range(9):
        a=tau*j/9+dz
        d=V((cos(a),sin(a),0));n=V(up).cross(d)
        b=top+d*1.45+V((0,0,meadow.uniform(.78,1.66)))
        e=top+d*3.03+V((0,0,.644))
        end=top+d*meadow.uniform(3.63,5.342)-V((0,0,meadow.uniform(.11,2.962)))
        m=meadow.choice([um,olive,brush])
        leaf([top,b-.65*n,b+.65*n],m)
        leaf([b+.65*n,b-.65*n,e-.45*n,e+.45*n],m)
        leaf([e+.45*n,e-.45*n,end],m)
for j in range(83):
    x=meadow.uniform(-39,66)
    y=meadow.uniform(-67,-54) if x<-6 or x>31 else meadow.uniform(-63,-56)
    for i in range(12):
        a=meadow.uniform(0,tau)
        d=V((cos(a),sin(a),0));n=V(up).cross(d)
        root=V((x+meadow.uniform(-.98,.98),y+meadow.uniform(-.98,.98),-8.42))
        half=root+V((0,0,meadow.uniform(.693,1.747)))+d*.368
        tip=half+V((0,0,meadow.uniform(-.075,.591)))+d*meadow.uniform(.182,.759)
        m=meadow.choice([um,olive,brush])
        leaf([root-n*.076,root+n*.076,half+n*.058,half-n*.058],m)
        leaf([half-n*.058,half+n*.058,tip],m)
p.finish()
export('aurora')

# -------- Robotic pallet & cartridges --------
collection('02 | MANIPULATOR  •  pallet kit')
def bearing(p,z,r,axis=front):
    for s in sides:
        for h,rad,w,m in [(0,.95,.91,graph),(.43,1,.17,orange),(.57,.94,.12,silver),(.69,.81,.17,graph),(.79,.61,.08,steel),(.84,.24,.04,night)]:
            p.drum((0,-s*h*r,z),r*rad,w*r,m,32,axis,.025)
        for i in range(8):
            a=tau*i/8
            p.bolt((r*.693*cos(a),-s*.805*r,z+r*.693*sin(a)),.038,silver)
            p.bolt((r*.47*cos(a),-s*.85*r,z+r*.47*sin(a)),.028,graph)
for i,L in enumerate([6.25,6.2]):
    p=Part(['SparA','SparB'][i])
    rad=.687 if i==0 else .59
    bearing(p,0,rad)
    p.box((0,0,L/2),(.566,.59,L-1.02),graph,.067)
    for s in sides:
        p.box((s*.367,0,L/2),(.182,.857,L-1.07),white,.067)
        p.box((s*.46,0,L/2),(.044,.299,L-1.75),steel,.013)
        for z in [.96,L-.97]:
            p.box((0,0,z),(.935,.919,.86),white,.11)
            p.box((s*.3,0,z),(.464,.72,.76),white,.102)
            for x in [-.315,.315]:p.bolt((x,-s*.468,z+.224))
        for j in range(3):
            p.line([(j*.12-.118,s*yy,zz) for yy,zz in [(.16,.5),(.348,1.51),(.344,L-1.56),(.16,L-.5)]],.052,copper if j==1 else gold)
        for z in [1.61,3.66,L-1.63]:
            p.box((0,s*.421,z),(.76,.048,.119),silver,.016)
        p.box((0,s*.425,2.11),(.79,.08,.99),white,.044)
        for j in range(3):p.box(((j-1)*.163,s*.467,2.11),(.092,.012,.36),orange,0,M.Rotation(.34,3,'Y'))
        for j in range(7):p.box((0,s*.461,L-.774-.076*j),(.59,.031,.048),graph)
    if i==1:bearing(p,L,.441)
    if i==0:sparA=p.finish()
    else:sparB=p.finish()
p=Part('Pedestal')
p.box((0,0,-.66),(1.48,1.52,.47),steel,.052)
for z,r,h,m in [(-.62,.84,.18,silver),(-.46,.74,.14,orange),(-.31,.69,.21,graph)]:
    p.drum((0,0,z),r,h,m,36,b=.033)
foot=p.finish()
p=Part('Chuck')
for z,r,h,m in [(-.23,.343,.47,silver),(-.49,.276,.24,orange),(-.63,.301,.09,graph),(-.746,.42,.13,silver),(-.88,.32,.16,graph)]:
    p.drum((0,0,z),r,h,m,36,b=.025)
for i in range(24):
    a=i*tau/24
    p.box((.423*cos(a),.423*sin(a),-.753),(.024,.037,.069),steel,0,R(a))
wrist=p.finish()
claws=[]
for s,tag in zip(sides,"LR"):
    p=Part('Jaw'+tag)
    p.box((s*.47,0,-.8),(.52,.25,.134),steel,.022)
    p.box((s*.76,0,-.98),(.456,.245,.149),white,.023,M.Rotation(.94*s,3,'Y'))
    p.drum((s*.621,0,-.81),.114,.314,graph,20,front)
    p.drum((s*.621,0,-.81),.065,.346,silver,20,front)
    p.box((s*.85,0,-1.238),(.16,.22,.194),graph,.037)
    p.box((s*.777,0,-1.308),(.169,.24,.067),silver,.012)
    claws.append(p.finish())
p=Part('Socket')
p.box((0,0,-.178),(4.91,2.96,.442),graph,.117)
p.box((0,0,.041),(4.57,2.64,.117),silver,.034)
p.box((0,0,.088),(4.17,2.29,.131),night,.026)
for s in sides:
    p.box((0,s*1.237,.14),(4.87,.313,.302),white,.068)
    p.box((0,s*1.096,.198),(4.18,.101,.198),steel,.021)
    p.box((0,s*1.042,.151),(3.63,.04,.064),led)
    p.box((s*2.285,0,.132),(.257,2.59,.336),white,.047)
    for t in sides:
        p.drum((s*2.149,t*.846,.263),.094,.52,silver,b=.034)
        p.box((s*1.65,t*1.246,.294),(.146,.287,.037),orange)
        p.box((s*1.51,t*1.246,.294),(.061,.287,.037),orange)
        for x in [.1,.91,2.31]:p.bolt((s*x,t*1.251,.312),.042,graph,up)
    for i in range(24):
        p.box((s*2.07,(i-11.5)*.055,.184),(.136,.036,.095),gold)
socket=p.finish()
p=Part("Crate")
p.box((0,0,.74),(3.64,2.02,1.48),white,.145)
p.box((0,0,.093),(3.98,1.91,.162),graph,.054)
for s in sides:
    p.box((0,s*.966,.71),(2.26,.155,.768),graph,.056)
    for i in range(20):
        p.box((s*(-1.02+i*.081),s*1.05,.712),(.036,.118,.643),night,.012)
    for h in [.526,.886]:
        p.drum((.809*s,1.071*s,h),.123,.258,silver,18,front,.013)
        p.drum((.809*s,1.21*s,h),.106,.087,graph,18,front)
        p.line([(.809*s,s*1.225,h),(.879*s,s*1.262,h),(1.013*s,s*1.26,h),(1.085*s,s*1.125,h),(1.085*s,s*.998,h)],.064,ice)
    p.box((s*1.516,0,.786),(.057,2.024,1.24),silver)
    for x in [-1.608,-1.176,1.245,1.665]:
        for h in [.23,1.296]:p.bolt((x,s*1.03,h),.039,graph)
    for i in range(3):
        p.box(((-.917+i*.106)*s,s*1.02,1.238),(.058,.043,.161),orange,0,M.Rotation(.37,3,'Y'))
    p.box((.056*s,s*1.02,1.238),(1.46,.04,.162),orange)
    # Faceted foil wrap around both end caps with restrained variation
    yz=[(-.975,-.51),(-.894,-.616),(-.56,-.616),(0,-.616),(.56,-.616),(.894,-.616),(.975,-.51),(.975,-.23),(.975,.12),(.975,.51),(.894,.616),(.36,.616),(-.24,.616),(-.894,.616),(-.975,.51),(-.975,.15),(-.975,-.19)]
    rings=[]
    for j in range(7):
        rings.append([(s*(1.77+.042*j),u*(.97+rng.uniform(-.046,.049)),.74+v*(1+rng.uniform(-.102,.102))) for u,v in yz[::s]])
    p.skin(rings,gold,wrinkle=True)
    p.box((s*2.029,0,.74),(.043,1.46,.908),gold,.02)
    for j in range(9):p.box((s*2.055,0,.74+(j-4)*.088),(.031,1.021,.031),copper)
stencil(p,'07',(1.407,-1.02,.721),.206,graph)
for z,r,h,m in [(1.49,.811,.091,graph),(1.568,.679,.082,silver),(1.649,.575,.132,graph),(1.75,.789,.078,silver),(1.794,.378,.069,graph)]:
    p.drum((0,0,z),r,h,m,40,b=.02)
for i in range(12):
    a=tau*i/12
    p.bolt((.705*cos(a),.705*sin(a),1.791),.038,graph,up)
crate=p.finish()
# Slot hardware uses the same grapple and clearance envelope.
glass=mat("Optics","1f62ab",.39,.14,.15)
emerald=mat("Heat exchanger","37c1a2",.48,.22)
subsystems=[]
for tag in ['CellKit','PumpKit','LinkKit','SunKit']:
    p=Part(tag)
    for s in sides:
        x=s*1.383
        p.box((x,0,1.463),(.766,1.756,.184),graph,.039)
        if tag=='CellKit':
            for k in range(4):
                y=(k-1.5)*.414
                p.drum((x,y,1.643),.178,.644,ice,14,ax)
                for v in sides:p.drum((x+v*.271,y,1.643),.189,.098,silver,12,ax)
            for v in sides:
                p.box((x+v*.314,0,1.617),(.084,1.642,.119),copper,.034)
                for j in range(6):
                    p.box(((j-2.5)*.181,v*1.142,.725),(.135,.146,.565),graph,.022)
                    p.box(((j-2.5)*.181,v*1.221,.751),(.095,.04,.46),ice,.018)
        if tag=='PumpKit':
            for j in range(2):
                y=.422*(-1+2*j)
                p.drum((x,y,1.62),.341,.319,steel,16)
                p.drum((x,y,1.779),.315,.057,emerald,16)
                p.drum((x,y,1.824),.224,.062,graph,16)
                for i in range(6):
                    a=i*pi/3
                    p.bolt((x+cos(a)*.271,y+sin(a)*.271,1.831),.027,silver,up)
            for h in [.448,.726,.998]:
                p.line([(s*.71,s*1.078,h),(s*.574,s*1.241,h),(-s*.407,s*1.241,h),(-s*.523,s*1.059,h)],.075,copper,10)
                p.drum((s*.48,s*1.244,h),.089,.107,emerald,10,ax)
        if tag=='LinkKit':
            p.box((x,0,1.605),(.592,1.324,.299),silver,.05)
            p.drum((x,0,1.835),.317,1.521,graph,24,front)
            for i in range(4):p.drum((x,i*.187-.21,1.835),.329,.071,white,20,front)
            for v in sides:
                p.drum((x,v*.701,1.835),.34,.123,copper,24,front)
                p.drum((x,v*.779,1.835),.304,.073,night,24,front)
                p.drum((x,v*.827,1.835),.244,.05,glass,24,front)
                p.drum((x,v*.856,1.835),.104,.03,ice,20,front)
                p.drum((x,v*.873,1.835),.044,.019,led,16,front)
        if tag=='SunKit':
            p.box((x,0,1.617),(.763,1.668,.228),gold,.036)
            for a in [-1,1]:
                for j in range(5):
                    p.box((x+a*.169,(j-2)*.32,1.743),(.299,.297,.046),glass,.01)
            for j in range(8):p.box(((j-3.5)*.137,s*1.149,.724),(.061,.136,.615),copper)
    subsystems.append(p.finish())
# Two-axis optical link heads, after studies 10 and 16. Local -Y is boresight.
# The game replaces the convex front element with a reflected Earth shader.
uncoated=mat('Objective | violet','160f2a',.78,.098)
p=Part("OpticBody")
p.lathe((0,0,0),[(-1.21,.585),(-1.16,.75),(-.942,.875),(.762,.884),(.966,.818),(1.039,.808)],white,64,front)
p.drum((0,1.019,0),.802,.142,gold,32,front,.022)
p.drum((0,1.17,0),.439,.242,steel,32,front,.04)
for t in [-.845,-.766,-.656,-.61,.372,.917]:
    p.drum((0,-t,0),.896,.041,steel,64,front)
# Anodized shade with a recessed bayonet and a blackened interior.
for t,rad,h,m in [(-.538,.901,.153,graph),(.437,.896,.065,graph),(.752,.889,.084,night),(.83,.893,.109,graph),(.949,.869,.131,steel),(1.031,.874,.098,graph),(1.068,.839,.111,night)]:
    p.drum((0,-t,0),rad,h,m,64,front,.011)
for t,rad,w,m in [(1.097,.843,.019,steel),(1.125,.819,.013,graph),(1.126,.762,.011,copper),(1.143,.734,.018,night),(1.151,.687,.015,graph)]:
    p.ring(0,-t,0,rad,w,m,72,front)
p.lathe((0,0,0),[(1.084,.868),(1.207,.867),(1.222,.856),(1.222,.816),(1.196,.799),(1.074,.798)],night,80,front,False)
p.ring(0,-1.221,0,.848,.007,silver,80,front)
for j in range(36):
    a=j*tau/36
    u,v=cos(a),sin(a)
    RY=M.Rotation(-a,3,'Y')
    p.box((.899*u,.539,.899*v),(.021,.109,.092),steel,.005,RY)
    if j%2==0:
        p.bolt((.832*u,-1.226,.832*v),.014,steel)
        p.bolt((.895*u,-.97,.895*v),.014,graph,(u,0,v))
        p.box((.884*u,-.13,.884*v),(.006,.444,.007),steel,0,RY)
    if j%6==3:
        p.box((.894*u,-.845,.894*v),(.052,.249,.157),night,.011,RY)
        p.box((.926*u,-.842,.926*v),(.049,.234,.127),orange,.009,RY)
        p.box((.953*u,-.834,.953*v),(.01,.153,.078),graph,0,RY)
        for delta in [-.088,.088]:
            p.bolt((.952*u,-.842+delta,.952*v),.014,copper,(u,0,v))
    elif j%6==0:
        p.box((.897*u,.798,.897*v),(.074,.21,.09),steel,.014,RY)
        p.bolt((.938*u,.797,.938*v),.024,graph,(u,0,v))
for s in sides:
    for x,r,l,m in [(.873,.415,.21,steel),(.952,.355,.14,graph),(1.042,.284,.15,copper)]:
        p.drum((s*x,.063,0),r,l,m,32,ax,.016)
    for j in range(4):p.box((.876*s,-.541+j*.11,0),(.061,.038,.293),graph,.01)
    for h in [-.209,.209]:
        p.box((.843*s,.588,h),(.067,.235,.083),silver,.012)
        p.bolt((.891*s,.588,h),.027,graph,ax)
    p.box((.875*s,-.73,-.192),(.091,.257,.116),graph,.018)
    p.box((.921*s,-.73,-.192),(.036,.161,.061),led)
# Polished asphere. Retain a separate material for the runtime lens.
p.lathe((0,0,0),[(1.136,.679),(1.153,.656),(1.174,.592),(1.202,.514),(1.226,.397),(1.244,.258),(1.253,.13),(1.256,.003)],uncoated,80,front)
optical=p.finish()
p=Part('OpticFork')
for s in sides:
    for x,r,l,m in [(1.088,.389,.169,steel),(1.182,.343,.103,silver),(1.241,.289,.062,graph),(1.278,.237,.056,steel),(1.312,.137,.028,graph),(1.334,.111,.028,silver)]:
        p.drum((x*s,.063,0),r,l,m,48,ax,.011)
    for i in range(12):
        a=i*tau/12
        p.bolt((1.238*s,.063+.312*cos(a),.312*sin(a)),.021,graph,ax)
    # Solid forged yoke with a chamfered octagonal section.
    def rib(x,y,z,w,b):
        u=w*.5;v=b*.5
        return [V((s*x+i,.063+y+j,z)) for i,j in
            [(-u+.022,-v),(u-.022,-v),(u,-v+.028),(u,v-.028),(u-.022,v),(-u+.022,v),(-u,v-.028),(-u,-v+.028)]]
    p.skin([rib(*r) for r in [(.661,0,-1.357,.203,.479),(.71,0,-1.211,.204,.435),
        (1.039,0,-.931,.208,.38),(1.103,0,-.811,.15,.373),
        (1.103,0,-.339,.15,.439),(1.103,0,-.12,.15,.627),(1.103,0,0,.15,.627)]],silver)
    for d in sides:
        for idx,r in enumerate([.072,.045,.019]):
            p.drum((s*.769,.063+d*.216,-1.232),r,.025,[steel,graph,silver][idx],16,front)
    for j in range(3):
        x=s*(1.069+j*.044)
        p.line([(s*1.07,.305,-.164),(x,.312,-.364),(x,.279,-.783),(x*.914,.273,-.932),(x*.566,.295,-1.276)],.021,copper if j==1 else night,8)
    for h in [-.453,-.763]:p.box((s*1.104,.28,h),(.203,.084,.049),steel,.006)
for z,r,l,m in [(-1.184,.629,.107,graph),(-1.234,.711,.084,steel),(-1.309,.882,.164,silver),(-1.411,.781,.068,graph),(-1.49,.764,.11,night),(-1.481,.776,.023,copper),(-1.557,.849,.061,steel),(-1.642,.964,.157,silver),(-1.763,1.033,.098,graph)]:
    p.drum((0,0,z),r,l,m,64,up,.012)
for j in range(24):
    a=tau*j/24
    u,v=cos(a),sin(a)
    p.bolt((.903*u,.903*v,-1.56),.03,graph,up)
    if j%3==0:
        p.drum((.881*u,.881*v,-1.314),.041,.016,graph,16,(u,v,0))
        p.bolt((.892*u,.892*v,-1.314),.027,silver,(u,v,0))
    else:
        p.box((.779*u,.779*v,-1.472),(.081,.051,.1),steel,0,R(a))
fork=p.finish()
export("arm")
# Place the bodies on the Blender workbench after exporting neutral pivots.
for ob in (optical,fork):ob.location=V((173,-122,204))

for k,o in enumerate(subsystems):
    o.location=V((104+5.6*k,-233,570))
    case=obj('Cartridge '+str(k+1),crate.data)
    case.location=o.location
    plate=obj('Bench '+str(k+1),socket.data)
    plate.location=o.location+V((0,0,-.19))


# Staging for the editable Blender production file (GLBs above have neutral pivots).
collection('03 | CAMERAS + STAGE')
def key(o,f,p=None,q=None):
    if p!=None:
        o.location=p
        o.keyframe_insert(data_path="location",frame=f)
    if q!=None:
        o.rotation_mode='QUATERNION'
        o.rotation_quaternion=q
        o.keyframe_insert(data_path="rotation_quaternion",frame=f)
def look(o,target):
    o.rotation_euler=(V(target)-o.location).to_track_quat('-Z','Y').to_euler()
def camera(name,p,t,f,lens=45):
    data=bpy.data.cameras.new(name)
    ob=obj(name,data,None,p)
    data.lens=lens
    data.clip_end=1200
    look(ob,t)
    scene.timeline_markers.new(name,frame=f).camera=ob
    return ob
start=camera('01  /  Liftoff',(37,-154,32),(-9,0,32),1,39)
track=camera('02  /  Booster separation',(48,-162,137),(0,0,129),85,36)
base=V((184,0,80))
camera('03  /  Capture',(191,-23,89),base+V((.6,0,4)),154,48)
camera('04  /  Contact',(193,-12,85),base+V((3.23,0,1.6)),233,61)
for a in arms:
    key(a,1,q=R(0).to_quaternion())
    key(a,32,q=R(pi*.46).to_quaternion())
for fr,h in [(1,0),(29,0),(56,7),(84,34),(118,91),(153,164)]:
    key(rocket,fr,(0,0,h))
for side,b in zip(sides,boosters):
    for f,x,h,a in [(1,6.82,0,0),(111,6.82,0,0),(153,25,-40,.42)]:
        key(b,f,(side*x,0,h),M.Rotation(-side*a,3,'Y').to_quaternion())
for i,s in enumerate(sides):
    key(fairings[i],1,(0,0,46.1),R(0).to_quaternion())
    key(fairings[i],153,(0,0,46.1),R(0).to_quaternion())
    key(fairings[i],213,(s*38,0,22),M.Rotation(s*1.24,3,'Y').to_quaternion())
A=base+V((-3.55,0,.6))
foot.location=A
socket.location=base+V((3.53,0,-.176))
for f in range(154,301,2):
    smooth=lambda x:(lambda a:a*a*(3-2*a))(min(1,max(0,x)))
    t=smooth((f-154)/70)
    down=smooth((f-224)/37)
    retreat=smooth((f-270)/28)
    target=base+V((1.8+1.73*t,-3.6*(1-t),.01+2.58*(1-down)))
    B=target+V((0,0,2.8+1.77*retreat))
    ab=B-A
    D=ab.length
    ab.normalize()
    e=(6.25**2-6.2**2+D**2)/(2*D)
    pole=(V(up)-ab*ab.z).normalized()
    E=A+ab*e+pole*sqrt(6.25**2-e**2)
    key(sparA,f,A,(E-A).to_track_quat('Z','Y'))
    key(sparB,f,E,(B-E).to_track_quat('Z','Y'))
    key(wrist,f,B)
    for claw,s in zip(claws,sides):key(claw,f,B+V((s*.25*smooth((f-258)/12),0,0)))
    key(crate,f,target)
# Independent rendezvous and kit studies, separated in space from liftoff.
collection('04 | RENDEZVOUS')
docking=V((300,0,360))
tug=obj('Tug | detached',cargo.data)
turn=M.Rotation(-pi/2,3,'Y').to_quaternion()
receiver.location=docking
receiver.rotation_euler.y=pi/2
for f,dx,dy,dz in [(301,8.94,-1.63,1.06),(358,2.14,-.04,.03),(390,.596,0,0),(423,.057,0,0),(444,.057,0,0)]:
    key(tug,f,docking+V((60+dx,dy,dz)),turn)
camera('05  /  Rendezvous',docking+V((-5.6,-29.8,7)),docking+V((7.8,0,0)),301,39)
camera('06  /  Soft capture',docking+V((-1.2,-11.86,2.76)),docking+V((.71,0,0)),366,51)
camera('07  /  Payload variants',(117,-257.2,581),(112.36,-233,570.77),445,36)
camera('08  /  Laser terminal',(175.27,-126.7,205.2),(173,-122,203.66),493,51)
for f,deg in [(493,-9),(523,7),(550,3)]:key(optical,f,q=M.Rotation(deg*pi/180,3,'X').to_quaternion())
for i,(p,color,strength) in enumerate([((4,-6,7),(1,.77,.55),5.1),((-2,-3,3),(.34,.55,1),1.8),((-3,7,1),(.65,.85,1),3.3)]):
    d=bpy.data.lights.new("Key "+str(i),'SUN')
    d.color=color;d.energy=strength;d.angle=.07
    light=obj("Sun "+str(i),d,None,p)
    look(light,(0,0,0))
world=bpy.data.worlds.new('Twilight')
world.color=(.052,.092,.17)
scene.world=world
scene.render.engine="CYCLES"
scene.cycles.samples=12
scene.render.resolution_x=1600
scene.render.resolution_y=900
scene.render.resolution_percentage=100
scene.camera=start
scene.render.fps=24
scene.frame_start=1;scene.frame_end=550
scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=rocket
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
(ROOT/'outputs'/'Studio').mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'outputs'/'Studio'/'UMBRA-35-Flight.blend'),compress=True)

