"""EVA 35 / layered flexible joints, lower assembly and restraints."""
from eva_parts import *

def waist():
    p=Geo('EvaWaist')
    orb(p,(0,.044,.001),(.267,.188,.187),whitecloth,39,25,I,.795)
    orb(p,(0,.164,.003),(.241,.118,.183),cloud,40,19,I,.802)
    for j in range(6):
        r=.229+.011*cos(j*.85)
        y=.149+j*.013
        row=[[V((r*cos(a),y+dy,-.002+(.174+.003*j)*sin(a))) for a in cuts(42)] for dy in [.0135,.012,.003,0]]
        for v in row[1]+row[2]:v.x*=1.026;v.z*=1.027
        skin(p,row,cloud if j%2 else whitecloth,False)
    for dim,y,h,m in [(1,.111,.062,pad),(1.02,.112,.043,dusk),(1.04,.134,.007,ink),(1.04,.088,.007,tread)]:
        rows=[]
        for a,r in [(1,.96),(.8,1),(-.8,1),(-1,.96)]:
            rows.append([(r*dim*x,y+h*.5*a,r*dim*z) for x,z in rounding(.26,.19,.105,9)])
        skin(p,rows,m)
    R=ry(pi)
    slab(p,(0,.111,-.211),(.136,.086,.057),.011,tin,R,.004)
    slab(p,(0,.111,-.241),(.101,.062,.008),.007,lip,R,.002)
    pins(p,(0,.111,-.241),.116,.060,.005,R)
    p.box((0,.115,-.249),(.069,.030,.016),cream,.004)
    for j in sides:
        for k in range(5):
            q=V((j*.11,.108,-.206))
            p.box(q+X*j*k*.007,(.003,.041,.007),tin,.0007)
        # Safety belt shackle. The line leaves at the centre of the
        # free end of the metal return and follows the moving pelvis.
        q=V((j*.188,.065,-.187))
        p.box(q+V((0,.051,.011)),(.063,.074,.029),dusk,.006,rx(-.14))
        p.tube(q+V((-.038,.033,0)),q+V((.038,.033,0)),.011,alu)
        torus(p,q,Z,.036,.006,alu,28,8)
        if j==-1:
            p.drum(q,.012,.01,bronze,18,Z,.002)
            path=[q+V((0,.027,0)),q+V((-.019,.027,-.022)),q+V((-.012,-.004,-.023)),q]
            p.fillet(path,.0065,smoke,9,.013)
        else:
            c=(.256,.042,.012)
            slab(p,c,(.159,.139,.111),.019,cloud,ry(pi/2),.014)
            p.box((.313,.037,.013),(.008,.016,.128),dusk,.002)
        # Leg harness.
        p.drum((j*.222,-.029,0),.091,.074,fog,24,X,.004)
        p.drum((j*.266,-.029,0),.071,.016,cream,24,X,.004)
        screw(p,(j*.276,-.029,0),j*X,.014,tin)
    return p.end()

def ankle(p,y,r):
    for off,w,s,m in [(0,.036,1,rubber),(-.022,.011,1.014,tin),(.022,.012,1.016,tin)]:
        p.drum((0,y+off,0),r*s,w,m,30,Y,.002)
def padding(p,y,r,n=9):
    orb(p,(0,y,0),(r,r*.988,r),dusk,26,14)
    for j in range(n):
        dy=(j-(n-1)/2)*r*.141
        w=sqrt(r*r-dy*dy)*.997
        torus(p,(0,y+dy,0),Y,w,.0086,pad if j%3 else rubber,24,6)
def shin(j):
    p=Geo('EvaShin'+('L' if j<0 else 'R'))
    padding(p,0,.106)
    tailoring(p,[(.041,.069,.081),(.064,.099,.103),(.136,.105,.114),(.219,.092,.098),(.268,.089,.091),(.34,.088,.094),(.372,.079,.087),(.399,.073,.074)],
        whitecloth,6+j,33,44,pi-.17 if j<0 else .17,.202,7,.0112)
    # Lower leg reinforcement sits over the pressure ripples.
    c=V((0,-.024,-.088));R=rx(.337)
    for z,w,d,m in [(0,.157,.184,fog),(-.015,.139,.166,cloud),(-.026,.118,.145,whitecloth)]:
        slab(p,c+R@Z*z,(w,d,.029),.033,m,R,.008)
    for a in [-.04,0,.04]:
        q=c+R@V((0,a,-.041))
        p.box(q,(.099,.009,.007),cloud,.002,R)
    for a in sides:
        q=V((a*.102,0,.008))
        p.drum(q,.052,.024,lip,24,X,.006)
        p.drum(q+X*.011*a,.04,.019,stone,24,X,.005)
        screw(p,q+X*.021*a,a*X,.013)
    p.drum((0,-.36,0),.084,.03,cloud,28,Y,.004)
    return p.end()
def thigh(j):
    p=Geo('EvaThigh'+('L' if j<0 else 'R'))
    orb(p,O,(.111,.109,.123),cloud,24,14)
    tailoring(p,[(-.014,.104,.096),(.034,.124,.116),(.101,.123,.129),(.173,.116,.123),(.288,.105,.116),(.348,.097,.11),(.395,.084,.091),(.417,.055,.063)],
        whitecloth,13+j,36,55,pi+.143 if j<0 else -.143,.194,8,.0093)
    for y,w,h,r,m in [(-.078,.023,.125,.134,cloud),(-.371,.026,.099,.106,dusk),(-.351,.017,.101,.11,cloud)]:
        rows=[]
        for a,b in [(1,.938),(.66,1),(-.77,1),(-1,.929)]:
            rows.append([(b*h*cos(t),y+a*w*.5,b*r*sin(t)) for t in cuts(34)])
        skin(p,rows,m)
    return p.end()

def boots(j):
    p=Geo('EvaBoot'+('L' if j<0 else 'R'))
    def shoe(y,w,h,r,d,m):
        rows=[]
        for a,b in [(1,.91),(.71,1),(-.74,1),(-1,.959)]:
            rows.append([(u,a*d*.5+y,z-.049) for u,z in rounding(b*w/2,b*h/2,r,5)])
        skin(p,rows,m)
    shoe(-.123,.172,.328,.049,.036,tread)
    shoe(-.106,.175,.325,.046,.015,ink)
    shoe(-.086,.17,.322,.05,.034,pad)
    orb(p,(0,-.064,-.047),(.084,.066,.158),cloud,32,19,I,.675)
    orb(p,(0,-.033,.009),(.08,.074,.088),cloud,27,16,I,.753)
    shoe(-.079,.172,.324,.055,.021,tread)
    for zz in [-.125,-.079]:
        R=rx(-.38)
        slab(p,(0,-.009+(zz+.064)*.623,zz),(.164,.037,.044),.015,pad,R,.006)
        p.box((0,.012+(zz+.064)*.623,zz-.005),(.136,.016,.026),stone,.002,R)
    for n in range(8):
        p.box((0,-.138,n*.031-.149),(.162,.006,.019),rubber,.001)
    for i in sides:
        q=(i*.082,-.038,.032)
        p.drum(q,.036,.014,lip,22,X,.004)
        p.drum(V(q)+i*.009*X,.024,.009,tin,20,X,.001)
        screw(p,V(q)+X*i*.015,i*X,.009,stone)
    p.drum((0,.002,0),.094,.051,tread,28,Y,.004)
    p.drum((0,.021,0),.096,.014,stone,28,Y,.003)
    p.drum((0,.026,0),.094,.012,fog,28,Y,.002)
    for a in cuts(12):
        n=V((cos(a),0,sin(a)))
        screw(p,n*.0945+.013*Y,n,.004,bolt,False)
    return p.end()

def upper(j):
    p=Geo('EvaUpper'+('L' if j<0 else 'R'))
    orb(p,(0,-.016,0),(.117,.122,.122),cloth,32,22)
    tailoring(p,[(-.022,.096,.104),(.047,.11,.116),(.106,.11,.104),(.201,.095,.096),(.25,.088,.092),(.28,.088,.087),(.328,.07,.075)],
        cloth,23+j,34,47,pi+.184 if j<0 else -.184,.167,6,.0091)
    q=V((j*.108,-.101,-.026))
    R=ry(j*(pi/2+.234))
    badge(p,q,R,.103)
    # Scattered edge stitches over the bearing, close enough for a
    # passing macro lens.
    shortline(p,lambda t:V((.112*cos(t*pi),-.021,.119*sin(t*pi))),.052,.946,20,.0024,cloud)
    ankle(p,-.285,.087)
    return p.end()
def fore(j):
    p=Geo('EvaFore'+('L' if j<0 else 'R'))
    padding(p,0,.091,8)
    tailoring(p,[(.024,.082,.087),(.057,.09,.095),(.111,.084,.088),(.205,.077,.079),(.254,.062,.068),(.281,.054,.061)],
        whitecloth,32+j,32,36,pi-.133 if j<0 else .133,.207,5,.0073)
    for a in sides:
        q=V((a*.087,-.004,0))
        p.drum(q,.046,.022,tread,22,X,.004)
        p.drum(q+X*.012*a,.036,.016,smoke,22,X,.003)
        screw(p,q+X*.020*a,a*X,.012)
    for y,r,w,m in [(.221,.083,.022,cloud),(.237,.078,.013,cream),(.244,.076,.007,dusk),(.258,.075,.021,shell),(.276,.071,.02,smoke),(.282,.072,.012,black),(.291,.069,.014,cream)]:
        p.drum((0,-y,0),r,w,m,28,Y,.002)
    for k in range(10):
        a=k*tau/10
        n=V((cos(a),0,sin(a)))
        p.drum(n*.074-Y*.26,.004,.004,tin,8,n)
    return p.end()
def generate():
    return [waist()]+[f(s) for f in [shin,thigh,boots,upper,fore] for s in sides]
