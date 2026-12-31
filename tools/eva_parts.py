"""Pressure garment and fittings in the local flight axes, metres.
A continuous cut pattern follows every lofted sleeve and its seam.
No faces or patches are painted onto a transparent card.
"""
from flight_parts import *
from math import exp,atan2,acos,asin,sqrt,copysign
from random import Random
sides=(-1,1)
def deg(a):return a*pi/180
def mix(a,b,k):return a+(b-a)*k
def clamp(v):return min(1,max(0,v))
def ease(v):return clamp(v)**2*(3-2*clamp(v))
def curve(spec,t):
    if t<=spec[0][0]:return spec[0][1]
    for (a,x),(b,y) in zip(spec,spec[1:]):
        if t<=b:return mix(x,y,(t-a)/(b-a))
    return spec[-1][1]
def power(v,k):return copysign(abs(v)**k,v)
def unit(v):return V(v).normalized()
def frame(n):return Z.rotation_difference(unit(n)).to_matrix()
def cuts(n):return [k*tau/n for k in range(n)]
def steps(n):return [k/n for k in range(n+1)]
def circle(x):return V((cos(x),sin(x),0))

# Three white values let the cloth, helmet ceramic and tool enamel read
# separately, even in the long dark interval before local sunrise.
shell=mat("Ceramic | E35 alabaster","e5dfd1",.16,.273)
porcelain=mat("Ceramic | E35 helmet","efe9dc",.167,.24)
cream=mat("Ceramic | E35 flank","c7bdab",.21,.34)
stone=mat("Ceramic | E35 dust shield","a59a8c",.18,.41)
whitecloth=mat("Suit | aramid thermal cover","ded7cb",.008,.812)
cloth=mat("Suit | shoulder","eee7d9",.008,.824)
cloud=mat("Suit | soft joint cover","c9beb0",.015,.812)
fog=mat("Suit | elbow pad","a69c90",.017,.819)
rust=mat("Suit | orange webbing","bf460f",.03,.755)
yarn=mat("Suit | reinforcement","f2eadd",.011,.784)
dusk=mat("Suit | glove straps","4e4845",.02,.741)
navy=mat("Suit | flight patch","10233b",.006,.86)
rubber=mat("Seal | EDPM","121214",.038,.676)
black=mat("Seal | visor boot","07080b",.043,.463)
pad=mat("Seal | grey palm","413c3b",.037,.54)
tread=mat("Seal | graphite boot","292726",.154,.61)
stripe=mat("Mark | EVA copper","eb6617",.21,.351)
amber=mat("Mark | space tangerine","f48814",.23,.284)
typewhite=mat("Mark | silica","edeade",.127,.475)
ink=mat("Mark | basalt","29282a",.191,.49)
paint=mat("Ceramic | driver casing","df590a",.167,.279)
lip=mat("Metal line | graphite","343232",.768,.293)
coal=mat("Metal line | carbon","1e2024",.694,.258)
tin=mat("Metal line | nickel","8d8b87",.897,.235)
smoke=mat("Metal line | hard anodise","6c665f",.791,.267)
alu=mat("Metal line | hand-finished","d0ccc7",.84,.235)
bolt=mat("Metal line | bare rivet","afaba4",.81,.231)
aurum=mat("Metal line | visor seal","b87025",.936,.17)
bronze=mat("Cable | bronze","d48337",.878,.265)
wire=mat("Fiber | power suit","201f20",.23,.381)
whiteLead=mat("Fiber | braided cord","b9b1a7",.315,.383)
visorGold=mat("EVA | layered gold","e3a24b",.986,.041)
lit=mat("Work light | EVA LED","bedbff",.045,.235,8.93)
run=mat("Dock amber | driver","ff9b2d",.19,.228,4.83)
ready=mat("Marker | interlock","cceb84",.04,.261,3.53)
warm=mat("Dock amber | left edge","ffc468",.092,.245,2.87)
visorBlack=mat("Visor | ceramic hood","0f1219",.752,.172)
def skin(p,rings,m,cap=True,smooth=True,closed=True):
    p.p.skin([[cv(v) for v in row] for row in rings],m,cap,smooth,closed)
def orb(p,c,r,m,n=24,v=14,R=I,k=1):
    poles=[]
    for t in steps(v):
        theta=(t-.5)*(pi-.0004)
        row=[]
        for a in cuts(n):
            x=power(cos(a),k)*power(cos(theta),k)
            z=power(sin(a),k)*power(cos(theta),k)
            row.append(V(c)+R@V((x*r[0],-power(sin(theta),k)*r[1],z*r[2])))
        poles.append(row)
    skin(p,poles,m)
def rounding(w,h,r,n=4):
    r=max(.0001,min(w*.994,h*.994,r))
    return [(sx*(w-r)+r*cos((i+j/n)*pi/2),sy*(h-r)+r*sin((i+j/n)*pi/2)) for i,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for j in range(n+1)]
def slab(p,c,size,r,m,R=I,b=.002,n=3):
    w,h,d=(max(.0001,x/2) for x in size)
    b=max(0,min(b,d*.94,r*.88))
    rings=[]
    for z,t in [(-d,b),(-d+b,0),(d-b,0),(d,b)] if b else [(-d,0),(d,0)]:
        rings.append([V(c)+R@V((x,y,z)) for x,y in rounding(w-t,h-t,r-t,n)])
    skin(p,rings,m,True,False)
def raised(p,c,w,h,r,s,d,m,R=I,n=4):
    # Rectangular gasket with a rounded bead.
    rows=[]
    for a in cuts(7)+[tau]:
        x=cos(a)*s;y=sin(a)*d
        rows.append([V(c)+R@V((u,v,y)) for u,v in rounding(w*.5+x,h*.5+x,r+x,n)])
    skin(p,rows,m,False)
def screw(p,c,d=Z,r=.005,k=alu,drive=True):
    q=V(c)
    p.drum(q,r,.38*r,coal,10,d)
    p.drum(q+d*(.193*r),.776*r,r*.16,k,10,d)
    if drive:p.drum(q+d*.285*r,.364*r,r*.036,black,6,d)
def pins(p,c,w,h,r=.005,R=I,m=alu):
    for u in sides:
        for v in sides:screw(p,V(c)+R@V((u*w*.5,v*h*.5,0)),R@Z,r,m)
def torus(p,c,n,r,d,m,N=30,b=7):
    p.lathe(c,[(d*sin(a),r+d*cos(a)) for a in cuts(b)+[tau]],m,N,n,False)
def thread(p,c,n,r,l,m,N=24):
    q=V(c)
    p.drum(q,r,l,m,N,n,min(.002,.21*l))
    for i in sides:p.drum(q+i*n*.34*l,r+.0012,l*.069,coal,N,n)
def tube(p,source,r,m,n=9):
    p.line([V(a) for a in source],r,m,n)
def shortline(p,f,t0,t1,k=10,r=.0013,m=yarn,n=5):
    p.line([f(mix(t0,t1,a)) for a in steps(k)],r,m,n)
def bz(a,b,c,d,t):
    x=1-t
    return V(a)*(x*x*x)+V(b)*(3*x*x*t)+V(c)*(3*x*t*t)+V(d)*(t*t*t)
def cable(p,path,r,m=wire,length=23,stripes=0,colour=smoke):
    points=[bz(*path,t) for t in steps(length)]
    p.line(points,r,m,12)
    for t in steps(stripes) if stripes else []:
        q=bz(*path,t)
        d=unit(bz(*path,t+.001)-bz(*path,t-.001))
        p.drum(q,r*1.083,.0032,colour,12,d)
def printcode(p,c,w,h,R=I,m=ink,seed=1):
    gen=Random(seed)
    for i in range(4):
        for j in range(10):
            if gen.random()>.64:continue
            q=R@V(((j-4.5)*w*.1,(i-1.5)*h*.25,0))
            p.box(V(c)+q,(w*.069,h*.113,.00031),m,0,R)
def badge(p,c,R=I,diam=.104):
    n=R@Z
    q=V(c);scale=diam/.104
    for d,r,m in [(0,.052,rust),(.0015,.047,yarn),(.0024,.0459,navy)]:
        p.drum(q+n*d,r*scale,.002,m,36,n,.0007)
    for j in range(42):
        a=j*tau/42
        v=R@circle(a)
        p.tube(q+v*.0484*scale+n*.00144,q+v*.0513*scale+n*.00144,.00051,cloud,4)
    shapes=[
      [(-.79,.68),(.45,.68),(.65,.52),(.65,.11),(.47,-.038),(.67,-.19),(.67,-.55),(.46,-.72),(-.8,-.72),(-.8,-.43),(.306,-.43),(.306,-.16),(-.267,-.16),(-.267,.12),(.306,.12),(.306,.39),(-.79,.39)],
      [(-.72,.68),(.68,.68),(.68,.39),(-.393,.39),(-.393,.122),(.47,.122),(.677,-.05),(.677,-.55),(.47,-.72),(-.78,-.72),(-.78,-.43),(.305,-.43),(.305,-.156),(-.72,-.156)]]
    for i,poly in enumerate(shapes):
        v=[q+R@V(((x+(i-.5)*1.742)*scale*.018,y*scale*.020,.00353)) for x,y in reversed(poly)]
        a=len(p.p.v);p.p.v.extend([cv(w) for w in v]);p.p.face(range(a,a+len(v)),typewhite)
def finger(p,path,r,m,tip,k=19):
    # Loft cap to cap along a cubic finger centreline. The palm side
    # uses a different coating. Bellows taper at both flexing knuckles.
    rows=[];ref=None
    for i,t in enumerate(steps(k)):
        c=bz(*path,t)
        d=unit(bz(*path,t+.002)-bz(*path,t-.002))
        if ref is None:ref=unit(d.cross(Y if abs(d.y)<.87 else Z))
        ref=unit(ref-d*ref.dot(d));v=d.cross(ref)
        scale=(1.046-.157*t)*(.68+.32*ease(t/.16))*sqrt(max(.003,1-clamp((t-.866)/.134)**2))
        for a in [.324,.632]:scale*=1-.102*exp(-((t-a)/.039)**2)
        rows.append([c+(ref*cos(a)+v*sin(a))*(r*scale) for a in cuts(10)])
    skin(p,rows[:k-4],m,True,True)
    skin(p,rows[k-5:],tip,True,True)
    for t in [.332,.616]:
        a=bz(*path,t-.022);b=bz(*path,t+.022)
        p.tube(a,b,r*(1.02-t*.151),fog,9)

# Fold stacks are cut directly into each continuous shell, with a
# separately sewn contrasting rescue stripe and narrow hems. Crease
# amplitudes are in metres and taper at pressure-ring interfaces.
def tailoring(p,sizes,m,salt,n=36,h=48,stripeA=None,circ=.22,ribs=6,amp=.0095):
    lo,hi=sizes[0][0],sizes[-1][0]
    w=[(t,r) for t,r,b in sizes];d=[(t,b) for t,r,b in sizes]
    g=Random(salt)
    seams=[(.109+.786*(i+g.uniform(-.22,.22))/max(ribs-1,1),g.uniform(.35,1.11),
            g.uniform(0,tau),g.uniform(-.061,.061),g.uniform(.026,.064)) for i in range(ribs)]
    def rim(t,a,offset=0):
        y=mix(lo,hi,t)
        width=curve(w,y);depth=curve(d,y)
        r=0
        for height,force,az,turn,breadth in seams:
            b=height+turn*cos(a-az)+.013*sin(2*a+az)
            u=(t-b)/breadth
            e=.68+.35*cos(a+az*2)
            r+=force*(exp(-u*u)-.83*exp(-((u-.94)/.797)**2))*e
        r+=.24*sin(t*25+salt+3*a)+.173*cos(t*39-a*5)+.088*sin(7*a+19*t+salt)
        r=amp*r*ease(t/.098)*ease((1-t)/.089)+offset
        return V((cos(a)*(width+r),-y,sin(a)*(depth+r)))
    skin(p,[[rim(t,a) for a in cuts(n)] for t in steps(h)],m)
    if stripeA!=None:
        def band(t,a,add):return rim(t,stripeA+a+.034*sin(t*6.3+salt),add)
        ts=[mix(.079,.931,t) for t in steps(h)]
        # A strip follows the outside normal and sits just over the cloth.
        skin(p,[[band(t,(a-.5)*circ,.00195) for a in steps(4)] for t in ts],rust,False,True,False)
        for side in sides:
            p.line([band(t,side*circ*.49,.0023) for t in ts],.00138,dusk,5)
            for i in range(22):
                p.tube(band(ts[0]+i*.038,.34*side*circ,.00284),band(ts[0]+i*.038+.014,.34*side*circ,.00284),.00048,yarn,4)
        for i in [5,-6]:
            p.tube(band(ts[i],-.49*circ,.003),band(ts[i],.49*circ,.003),.0023,cloud,6)
    for angle in [.53+salt,3.65+salt]:
        shortline(p,lambda t:rim(t,angle+.068*cos(t*6),.00071),.071,.987,h,.00139,cloud,6)
    return rim
