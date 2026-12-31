"""PALISADE 07. One removable service module above the pressurised ring.
All lengths in m. +X aft, +Y circumferential, +Z away from the station.
Use with the clean factory startup only. Source on the flight deck.
"""
import os,sys,math,random
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('07  /  Coolant jacket & dry breaks')
from flight_parts import *
import insulation

RADIUS=5.86
AXES=((-0.161,-.148,.257),(.108,-.284,.257))
chart='35 / service conduit'
ivory=mat('Ceramic | oxide white','e9e2d6',.184,.413)
patch=mat('Ceramic | repair panel','d1cbbf',.247,.381)
porcelain=mat('Ceramic | porcelain','e3ddd3',.223,.402)
recess=mat('Recess | charcoal','151319',.68,.389)
gasket=mat('Rubber | matte','18151a',.119,.504)
ink=mat('Mark | stencil','211e1e',.147,.458)
ochre=mat('Mark | yellow','f6a00b',.248,.331)
pin=mat('Metal line | bronze','bc7932',.885,.259)
silver=mat('Metal line | satin','b7b4af',.85,.237)
polished=mat('Metal line | 6063 aluminium','d3d2cd',.954,.17)
brass=mat('Metal line | heat tint','a7875b',.873,.228)
grey=mat('Metal line | 316','757477',.839,.291)
steel=mat('Metal line | dark steel','454246',.803,.295)
black=mat('Metal line | black oxide','242225',.832,.368)
glass=mat('Sight | smoked glass','141316',.516,.093)
stripe=mat('Mark | tracer','f2eae0',.526,.23)
knurl=mat('Knurl | turned mat','acaaa9',.74,.302)
foil=mat('MLI | aluminised polyimide / 07','da8d23',.96,.128)
braid=mat('Fiber | wire loom','37343a',.361,.464)
bronze=mat('Metal line | locking spring','c37536',.868,.238)
orange=mat('Mark | hot tab','ff6705',.26,.374)
blue=mat('Mark | cold tab','52b4e3',.369,.344)
signal=mat('Marker | level','ff8618',.16,.293,4.2)

def bend(u,v,w):
    a=v/RADIUS
    return V((u,(RADIUS+w)*sin(a),(RADIUS+w)*cos(a)-RADIUS))
def across(o,side):
    return rx(-o/RADIUS)@V(side)
def seat(p,x,y,z,r=.017):
    p.drum((x,y,z+.0005),r*1.14,.0027,steel,14)
    p.drum((x,y,z+.0015),r,.0021,gasket,14)
    p.drum((x,y,z+.0027),r*.725,.0031,polished,12,Z,.00074)
    p.drum((x,y,z+.0044),r*.389,.0011,recess,6)
def pad(p,x,y,z,w,h,d,m,cut=.021,k=.004):
    p.shield(plate(w/2,h/2,cut),z-d/2,d,m,(x,y,0),edge=k)
def panel(p,x0,x1,y0,y1,z,m=ivory,d=.084,screws=True):
    # Edges and face share vertices. Subdivide the face before wrapping
    # so side rails follow the actual arc, even on the wide side panel.
    dx=(x1-x0)/2;dy=(y1-y0)/2
    cx=x0+dx;cy=y0+dy
    n=max(3,int(dy/.044));u=max(4,int(dx/.042))
    e=.006
    def pt(i,j,margin,depth):
        x=(dx-margin)*(2*i/u-1);y=(dy-margin)*(2*j/n-1)
        if (i==0 or i==u) and (j==0 or j==n):
            x*=1-.009/dx;y*=1-.009/dy
        return cv((cx+x,cy+y,depth))
    def face(a,b,c,d):
        v=len(p.p.v)
        p.p.v.extend([a,b,c,d])
        p.p.face([v,v+1,v+2,v+3],m)
    border=[(i,0) for i in range(u)]+[(u,j) for j in range(n)]+[(u-i,n) for i in range(u)]+[(0,n-j) for j in range(n)]
    p.p.skin([[pt(i,j,w,f) for i,j in border] for w,f in [(e,z-d),(0,z-d+e),(0,z-e),(e,z)]],m,False)
    for i in range(u):
        for j in range(n):
            vs=[pt(a,b,e,z) for a,b in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]]
            face(*vs)
    if screws:
        for x in (x0+.044,x1-.044):
            for y in (y0+.043,y1-.043):
                seat(p,x,y,z)
def slot(p,x,y,z):
    # Closed oval hand well with four rolled returns and black cavity.
    rings=[]
    for inset,h in [(.002,.0),(.0,.004),(.006,.009),(.011,.008),(.014,.0041)]:
        row=[]
        for s in [1,-1]:
            for j in range(13):
                t=pi*j/12+(.0 if s>0 else pi)
                row.append(cv((x+(.043-inset)*cos(t),y+s*.092+(.043-inset)*sin(t),z+h)))
        rings.append(row)
    p.p.skin(rings,silver,False,True)
    i=len(p.p.v)
    p.p.v.extend(rings[-1]);p.p.face(list(range(i,i+26)),gasket)
    p.box((x-.022,y,z+.0054),(.004,.186,.002),black)
def decorate(p):
    # Stencil digits are shallow inlays instead of bitmaps.
    x=-.792;y=-.501;h=.1633
    for shift in [-.004,.004]:
        outer=[];inner=[]
        for j in range(14):
            t=(j/13-.5)*pi
            outer.append(cv((x+shift+math.copysign(.029,shift)*cos(t),y+.042*sin(t),h)))
            inner.append(cv((x+shift+math.copysign(.015,shift)*cos(t),y+.029*sin(t),h)))
        p.p.skin([outer,inner] if shift>0 else [inner,outer],ink,False,False,False)
    p.box((-.709,y+.035,h),(.054,.014,.001),ink)
    p.box((-.705,y-.003,h),(.015,.082,.001),ink,0,rz(-.408))
    p.box((-.732,y+.027,h),(.009,.007,.001),ink)
    pad(p,-.744,.025,.165,.22,.036,.005,gasket,.007,.001)
    for k in range(4):
        x=-.815+.045*k
        p.shield([(x-.017,.009),(x+.005,.009),(x+.027,.041),(x+.005,.041)],.1657,.0008,ochre,edge=.0002)
def subtend(o,flex=True):
    # Warp only those parts bolted directly to the toroidal base.
    if flex:
        for a in o.data.vertices:
            v=B.transposed()@a.co
            a.co=cv(bend(*v))
    o.data.update()
    return o
def chassis():
    p=Geo('PalisadeCase')
    # Curved black flange below the ceramic covers. Access is in the
    # annulus between the existing A clamps, away from the incoming ship.
    for j in range(16):
        y=-.961+j*.124
        p.box((.0,y,.027),(1.902,.124,.052),black,.0015)
    for x in [-.925,-.552,.541,.935]:
        p.box((x,0,.066),(.031,1.998,.033),grey,.005)
        for y in (-.951,-.479,.053,.51,.932):
            p.box((x,y,.026),(.055,.086,.085),steel,.006)
    for j in range(3):
        a=[-1.01,-.062,.41][j];b=[-.065,.406,1.012][j]
        panel(p,-.947,-.548,a,b,.161,[ivory,porcelain,patch][j],.097)
        panel(p,.537,.947,a,b,.159,[porcelain,ivory,porcelain][j],.101)
    panel(p,-.543,.532,-.584,-.082,.112)
    panel(p,-.543,.532,-1.012,-.589,.111,porcelain)
    for x in [-.407,.268]:slot(p,x,-.335,.112)
    decorate(p)
    # Bed for the wrapped hoses. Three channel walls and paired clips.
    for x in (-.5,-.342,.259,.463):
        p.box((x,.462,.077),(.027,1.064,.056),recess,.006)
        p.box((x,.462,.106),(.007,1.045,.004),grey)
    for i in range(10):
        p.box((-.068,-.041+i*.104,.059),(.958,.011,.013),steel,.001)
    # Flanges for each rigid coupling.
    for x,y,z in AXES:
        pad(p,x,y-.037,.131,.222,.254,.022,black,.028)
        pad(p,x,y-.037,.135,.199,.217,.007,gasket,.023,.002)
        for s in sides:
            for q in sides:seat(p,x+s*.083,y-.036+q*.093,.132,.0147)
    pad(p,.417,-.335,.12,.153,.346,.012,grey,.018,.002)
    pad(p,.417,-.335,.123,.135,.329,.006,recess,.018,.002)
    pad(p,.417,-.335,.124,.119,.311,.004,glass,.013,.001)
    for q in sides:
        for s in sides:seat(p,.417+q*.059,-.335+s*.156,.119,.0077)
    for j in range(6):
        p.box((.385,-.44+.043*j,.125),(.012,.002,.001),grey)
    # The flexible conduits are annular metal corrugations and braided
    # protection, with adjustable clamps instead of two bare cylinders.
    for i,(x,r,z) in enumerate([(-.421,.039,.194),(.353,.068,.192)]):
        p.drum((x,.513,z),r,1.031,steel,28,Y) if not i else None
        if i:
            p.lathe((x,0,z),[(.001+1.021*j/16,r) for j in range(17)],braid,32,Y)
        if not i:
            for j in range(79):
                p.drum((x,.006+j*.013,z),.047,.007,polished,20,Y,.0014)
        for y in [-.023,.04,.97,1.003]:
            p.drum((x,y,z),r+.007,.045,grey,24,Y,.004)
        p.box((x,-.001,.134),(r*2.51,.103,.152),black,.008)
        p.box((x,.98,.138),(r*2.51,.096,.14),black,.008)
        for y in ([.167,.716] if i else [.145,.562,.858]):
            clamp(p,x,y,z,r+.008,.043)
    for x in [-.951,.953]:
        p.drum((x,0,.088),.022,2.034,polished,14,Y)
        for j in range(7):
            y=-.87+.289*j
            p.box((x,y,.073),(.104,.052,.091),grey,.012)
            seat(p,x+(-.031 if x<0 else .031),y,.119,.01)
    return subtend(p.end())

def clamp(p,x,y,z,r,width,ears=True):
    # U-strap flared into lugs, formed in three dimensions.
    for side in sides:
        dx=x+side*(r+.035)
        p.box((dx,y,z+.026),(.081,width*.96,.039),silver,.009)
        p.box((dx,y,z*.56),(.044,width*.83,z*.89),black,.007)
        p.drum((dx,y,z+.052),min(.019,width*.39),.008,gasket,12)
        p.drum((dx,y,z+.059),min(.015,width*.34),.009,polished,8)
        p.drum((dx,y,z+.064),min(.009,width*.19),.002,black,6)
    prof=[]
    for j in range(25):
        t=.168+(pi-.336)*j/24
        prof.append(V((x+r*cos(t),y,z+r*sin(t))))
    rings=[]
    for v in prof:
        n=(v-V((x,y,z))).normalized()
        row=[cv(v+Y*k*width+n*w) for k,w in [(-.45,0),(.45,0),(.5,.0025),(.5,.011),(.46,.014),(-.46,.014),(-.5,.011),(-.5,.0025)]]
        rings.append(row)
    p.p.skin([row[::-1] for row in rings],silver,True,True)

def hoses():
    p=Geo('PalisadeJacket')
    maps={}
    source=random.Random(3507)
    n=32; rows=40
    for j,(x,y,z) in enumerate(AXES):
        start=y+.267;stop=.903
        first=len(p.p.f)
        rings=[]
        for i in range(rows+1):
            v=i/rows
            h=start+(stop-start)*v
            ring=[]
            for k in range(n):
                a=tau*k/n
                # Press the folds flat under both bands and at each seam.
                t=min(1,v*12,(1-v)*11,max(0,abs(h-.431)-.05)*35)
                t*=min(1,abs(a)*3,abs(tau-a)*3)
                d=source.uniform(-.0019,.0019)
                wrinkle=.0035*sin(9*a+v*29)+.0034*sin(56*v+cos(a*7.1)*2.8)+d
                rad=.0957+t*(wrinkle+.00246*abs(cos(8*a-6*v+sin(v*26)*3)))
                ring.append(cv((x+rad*sin(a),h+t*d,z+rad*cos(a))))
            rings.append(ring)
        p.p.skin(rings,foil,False,wrinkle=True)
        for i in range(rows):
            for k in range(n):
                a=k/n;b=(k+1)/n
                lo=.107+.316*i/rows+.401*j
                hi=.107+.316*(i+1)/rows+.401*j
                f=first+2*(i*n+k)
                maps[f]=((a,lo),(b,lo),(b,hi))
                maps[f+1]=((a,lo),(b,hi),(a,hi))
        for q in range(20):
            dt=(stop-start)/20
            p.box((x,start+dt*(q+.5),z+.09671),(.011,dt+.00013,.0017),stripe)
        p.drum((x,start,z),.099,.036,black,32,Y,.004)
        for v in [.887,.905,.933]:
            p.drum((x,v,z),.1,.017,grey if v!=.905 else gasket,28,Y,.002)
        p.drum((x,.974,z),.082,.121,black,28,Y)
        p.box((x,.966,.144),(.231,.102,.183),steel,.011)
        p.box((x,1.02,z),(.22,.055,.228),recess,.023)
        # At the upper clamp the two loops share a bridge and middle post.
        arc=[]
        for j in range(25):
            a=.074+(pi-.148)*j/24
            v=V((x+.101*cos(a),.431,z+.101*sin(a)));r=V((cos(a),0,sin(a)))
            arc.append([cv(v+Y*k+r*w) for k,w in [(-.039,0),(-.044,.005),(-.044,.018),(-.04,.021),(.04,.021),(.044,.018),(.044,.005),(.039,0)]])
        p.p.skin(arc,silver,True,True)
    for j,x in enumerate([-.298,-.0265,.245]):
        p.box((x,.431,.17),(.047,.079,.176),black,.006)
        p.box((x,.431,.267),(.079,.088,.056),silver,.012)
        p.drum((x,.431,.295),.026,.009,black,24,Z,.001)
        p.drum((x,.431,.3),.019,.01,polished,12,Z,.002)
        p.drum((x,.431,.306),.009,.003,recess,6)
    ob=p.end()
    insulation.unfold(ob.data,maps,chart)
    return subtend(ob)
def barrel():
    # Permanent male feed, safety shoulder, dust seal and socket elbow.
    p=Geo('PalisadeCore')
    p.lathe(O,[(-.162,.031),(-.157,.051),(-.153,.056),(-.146,.056),(-.141,.052),
        (-.103,.066),(-.081,.06),(.087,.06),(.092,.066),(.152,.066),
        (.162,.078),(.211,.078),(.228,.069),(.272,.076)],grey,40,Y)
    for y,r,h,m in [(-.162,.043,.009,black),(-.156,.055,.004,polished),
        (-.147,.06,.011,brass),(-.127,.069,.026,grey),(-.106,.081,.018,silver),
        (-.088,.067,.015,black),(-.076,.067,.006,polished),(.099,.073,.013,polished),
        (.114,.076,.011,black),(.137,.079,.033,silver),(.162,.087,.012,gasket),
        (.174,.087,.012,bronze),(.191,.085,.021,gasket),(.206,.093,.012,black),
        (.222,.096,.013,gasket),(.24,.099,.012,steel),(.256,.099,.012,recess)]:
        p.drum((0,y,0),r,h,m,40,Y,min(.002,h*.22))
    p.drum((0,-.168,0),.035,.005,gasket,32,Y)
    p.drum((0,-.171,0),.026,.004,black,32,Y)
    p.drum((0,-.124,0),.08,.023,polished,12,Y,.003)
    p.box((0,-.114,-.104),(.063,.039,.113),steel,.008)
    p.drum((0,-.115,-.126),.036,.041,black,24,Z,.005)
    for a in range(12):
        r=ry(a*pi/6)
        p.box(r@V((0,.136,.078)),(.021,.027,.005),polished,.001,r)
    return p.end()
def sleeve():
    p=Geo('PalisadeLock')
    # Cylinders are hollow. Actual clear bore 140 mm. Stop lips are
    # outside of the full 26 mm plunger travel.
    p.lathe(O,[(-.065,.078),(-.062,.082),(-.029,.082),(-.026,.087),
       (.027,.087),(.031,.082),(.057,.082),(.061,.077),(.061,.07),
       (-.065,.07),(-.065,.078)],silver,48,Y,False)
    for y,r,w,m in [(-.062,.083,.007,polished),(-.043,.083,.004,black),(-.031,.089,.006,polished),
                    (.03,.089,.007,polished),(.047,.083,.006,black),(.057,.082,.005,polished)]:
        p.sleeve((0,y,0),r,.002,w,m,48,Y)
    # Diamond-cut teeth. Distinct normals on all four facets.
    n=64;rows=5
    def tooth(j,r,k):
        a=(j+.5*(k%2))*tau/n
        return cv((r*sin(a),-.028+.056*k/rows,r*cos(a)))
    for k in range(rows):
        for i in range(n):
            j=i-1+(k%2)
            t=len(p.p.v)
            a0=(i+.5*(k%2)+.5)*tau/n
            p.p.v.extend([tooth(i,.09,k),tooth(i+1,.09,k),
              tooth(i+(k%2),.09,k+1),cv((.093*sin(a0),-.028+.056*(k+.5)/rows,.093*cos(a0)))])
            for f in [(0,1,3),(1,2,3),(2,0,3)]:p.p.face([t+a for a in f],knurl)
            t=len(p.p.v)
            p.p.v.extend([tooth(i,.09,k),tooth(j+1,.09,k+1),tooth(j,.09,k+1)])
            p.p.face([t,t+1,t+2],knurl)
    p.sleeve(O,.087,.001,.055,knurl,48,Y)
    p.box((0,-.05,.089),(.064,.032,.022),black,.006)
    p.drum((0,-.047,.1045),.009,.025,silver,16,Z,.001)
    for a in (pi,.5*pi,1.5*pi):
        u=ry(a)
        p.box(u@V((0,-.052,.081)),(.031,.018,.008),grey,.002,u)
    return p.end()
def safety(name,color):
    p=Geo('Palisade'+name)
    pad(p,0,-.049,.122,.052,.073,.018,color,.008,.003)
    p.box((0,-.046,.106),(.052,.03,.008),black,.002)
    for i in range(3):
        p.box((0,-.053+i*.008,.122),(.032,.003,.002),color,.0005)
    p.drum((0,-.072,.122),.004,.002,black,8)
    return p.end()
def blink():
    p=Geo('PalisadeSignal')
    p.box(O,(.058,.016,.006),signal,.002)
    return p.end()
def mount():
    p=Geo('PalisadeFeet')
    # On the two outer ceramic faces. Each stud finishes inside the
    # armour. The load spreaders sit on top of the actual faceted face.
    from flight_audit import Tree,load
    from mathutils import Vector as VV
    load('sunrise',['Armor01'])
    tree=Tree('Armor01').get()
    for x in [-.825,.828]:
        for y in [-.592,.592]:
            a=y/RADIUS
            n=VV((cos(a),sin(a),0))
            b=n*6.12+VV((0,0,-1.75-x))
            v,normal,index,width=tree.ray_cast(b,-n)
            assert v and width<.495
            offset=6.12-width-RADIUS
            print('FOOT',x,y,offset)
            v0=bend(x,y,offset+.0047)
            d=across(y,Z)
            p.drum(v0,.079,.012,black,24,d,.002)
            p.drum(v0+d*.012,.071,.014,silver,24,d,.002)
            p.drum(v0+d*.038,.058,.048,steel,18,d,.002)
            p.drum(bend(x,y,-.019),.072,.026,silver,24,d,.002)
            p.drum(bend(x,y,-.007),.081,.015,black,24,d,.001)
            p.tube(v0-d*.021,bend(x,y,.011),.037,black,14)
            p.drum(bend(x,y,-.043),.049,.028,pin,12,d,.002)
    return p.end()
parts=[mount(),chassis(),hoses(),barrel(),sleeve(),safety('Hot',orange),safety('Cold',blue),blink()]
bpy.context.view_layer.update()
samples=int(os.getenv('UMBRA_AO','24'))
for o in parts:
    if o.name not in ('PalisadeJacket','PalisadeCase'):
        o.data.set_sharp_from_angle(angle=.514)
    o.data.calc_loop_triangles()
    print('PLATE',o.name,len(o.data.vertices),len(o.data.loop_triangles),flush=True)
    if samples:vertex_shade(o,samples)
export('palisade',vertex_colors=bool(samples),texcoords=True)
if os.getenv('UMBRA_SHOT','0')=='1':
    insulation.put_plate(foil,ROOT/'public'/'earth'/'polyimide.png',chart,1.24)
    from palisade_take import shoot
    shoot(ROOT,parts)
