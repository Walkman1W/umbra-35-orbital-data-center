"""Tailored four-sided thermal jacket for one U35 compute cassette.
Metres, right-handed Blender coordinates. Runs inside tools/dawn.py.
The blanket shader stores tangent-space normals, never a baked highlight.
The same spatial field is used in a packed Blender image and by WebGL.
"""
import json, struct, zlib, os, math
from math import sin,cos,pi,tau,sqrt,exp
from pathlib import Path

U=18
V=56
BEGIN=-3.664
END=-2.138
PINS=((1,10),(16,14),(5,24),(17,34),(1,42),(16,47))
width=END-BEGIN
period=width*4

def normal_plate(out,w=512):
    import numpy as np
    rng=np.random.default_rng(4835)
    h=4*w
    step=width/w
    X=(np.arange(w,dtype=np.float64)[None,:]+.5)*step
    Y=(np.arange(h,dtype=np.float64)[:,None]+.5)*step
    def texture(n,m):
        # Smooth, periodic in the direction of the tape's length. 
        t=rng.normal(size=(m,n+1))
        ax=X/width*n
        by=Y/period*m
        i=ax.astype(np.int32);j=by.astype(np.int32)
        u=ax-i;v=by-j
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        lo=t[j,i]*(1-u)+t[j,i+1]*u
        hi=t[(j+1)%m,i]*(1-u)+t[(j+1)%m,i+1]*u
        return lo+(hi-lo)*v
    # The strongest narrow crests have direction. Repeated high frequency
    # value noise by itself would look like hammered metal rather than film.
    z=texture(6,21)*.0056+texture(16,43)*.0021
    warp=texture(4,14)*.0121+texture(10,31)*.0026+texture(24,78)*.00091
    shift=texture(9,19)*.0033+texture(28,49)*.0014
    for i,j in PINS:
        x=i*width/U;y=j*period/V
        reach=rng.uniform(.29,.47)
        rows=np.where(abs(Y[:,0]-y)<1.1)[0]
        a=slice(rows[0],rows[-1]+1)
        dx=X-x;dy=Y[a]-y
        r=np.hypot(dx,dy)
        angle=np.arctan2(dy,dx)
        flutter=8*angle+.76*np.sin(3*angle+1.14)+.27*np.sin(6*angle+.54)
        twist=3.7*r+warp[a]*23.
        star=np.sin(flutter+twist)+.53*np.cos(13*angle-2.9*r)+.28*np.sin(23*angle+shift[a]*64)
        z[a]+=r*np.exp(-(r/reach)**2)*.031*star
        z[a]-=.0131*np.exp(-(r/.046)**2)
    def ridge(x,y,theta,length,sigma,strength,curve):
        # A narrow, almost developable fold with rounded flanks and
        # an asymmetric return. Contour tapers into the surrounding sheet.
        r=length*.55+sigma*6+.094
        ix=max(0,int((x-r)/step));jx=min(w,int((x+r)/step)+1)
        if jx<=ix:return
        for cy in (y,y-period,y+period):
            iy=max(0,int((cy-r)/step));jy=min(h,int((cy+r)/step)+1)
            if jy<=iy: continue
            g=(slice(iy,jy),slice(ix,jx))
            dx=X[:,ix:jx]-x;dy=Y[iy:jy]-cy
            a=cos(theta);b=sin(theta)
            t=((dx*a+dy*b)+shift[g])*2./length
            u=t*t
            full=np.maximum(0,1-u)
            bend=curve*u + warp[g]*min(sigma/.02,1)
            d=(dy*a-dx*b+bend)/(sigma*(.47+.53*full))
            # C0 narrow crease, smooth tips. Similar sign over most of a fold.
            section=np.exp(-np.sqrt(d*d+.005))-.246*np.exp(-.28*(d-1.4)**2)
            z[g]+=strength*full**1.5*section
    for count,s1,s2,l1,l2,amplitude in [
        (47,.029,.073,.51,1.42,.88),(91,.011,.032,.19,.81,.74),
        (196,.005,.016,.085,.41,.59),(640,.002,.0065,.039,.18,.41)]:
        for k in range(count):
            x=rng.uniform(0,width);y=rng.uniform(0,period)
            theta=rng.choice([-1,1])*rng.uniform(.16,1.26)
            if k%9==5:theta=rng.uniform(-pi,pi)
            l=rng.uniform(l1,l2);sig=rng.uniform(s1,s2)
            ridge(x,y,theta,l,sig,amplitude*sig*rng.choice([-1.,1.]),rng.uniform(-.041,.041)*l)
    # Lightly embossed sub-centimetre skin and sealed strips along the edges.
    z+=.00042*texture(64,210)+.00018*texture(123,436)
    z+=.000087*rng.normal(size=(h,w))
    edge=np.minimum(X,width-X)
    z*=.24+.76*np.clip((edge-.011)*23,0.,1.)
    z+=.0027*np.exp(-((edge-.031)/.006)**2)
    pu=-np.gradient(z,step,axis=1)
    pv=-(np.roll(z,-1,axis=0)-np.roll(z,1,axis=0))/(2*step)
    unit=np.sqrt(1+pu**2+pv**2)
    field=np.stack([pu/unit,pv/unit,1./unit],axis=-1)
    bits=np.round((np.clip(field,-1,1)+1.)*127.5).astype(np.uint8)
    def png(tag,v):
        return struct.pack('>I',len(v))+tag+v+struct.pack('>I',zlib.crc32(tag+v))
    with open(out,'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(png(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0)))
        f.write(png(b'IDAT',zlib.compress(b''.join(b'\0'+r.tobytes() for r in bits[::-1]),7)))
        f.write(png(b'IEND',b''))
    error=abs(np.linalg.norm(bits.astype(np.float32)/127.5-1.,axis=-1)-1)
    report=dict(width=w,height=h,bytes=os.path.getsize(out),maxError=float(error.max()),
      normals=int(w*h),averageZ=float(field[:,:,2].mean()),minZ=float(field[:,:,2].min()),
      gradientRMS=float(np.sqrt(np.mean(pu**2+pv**2))))
    print('FIELD',json.dumps(report),flush=True)
    assert report['bytes']<4194304 and error.max()<.007 and np.all(bits[:,:,2]>127)
    return report

if __name__=='__main__':
    path=Path(__file__).resolve().parents[1]
    report=normal_plate(path/'public'/'earth'/'polyimide.png')
    (path/'work'/'experiments').mkdir(parents=True,exist_ok=True)
    (path/'work'/'experiments'/'foilField.json').write_text(json.dumps(report,indent=2))

def cross(k,j):
    # Four continuous gores, starting halfway along a bevel. No duplicated
    # shell vertices at a chart edge. Arc direction is CCW when read in XZ.
    a=3.423;b=3.161;x=a-.656;z=b-.704
    body=[(a,-z),(x,b),(-a,z),(-x,-b)]
    stop=[(a,z),(-x,b),(-a,-z),(x,-b)]
    p,q=body[k],stop[k]
    def mix(x,y,u):return tuple(a+(b-a)*u for a,b in zip(x,y))
    if j<5:return mix(mix(stop[k-1],p,.5),p,j/5)
    if j<=V-5:return mix(p,q,(j-5)/(V-10))
    return mix(q,mix(q,body[(k+1)%4],.5),(j-V+5)/5)

def point(i,k,j):
    # Compression around the clamping washers and a very shallow free span.
    # Short and long ripples have independent phase. No time-varying noise.
    x,z=cross(k,j)
    u=i/U;v=j/V
    d=v+k
    reach=sin(pi*u)
    height=.031*sin(7.2*u+tau*3.75*d+.41*cos(tau*d*8))+.022*cos(14*u-tau*4*d)
    height+=.019*cos(19*u+tau*6.75*d)+.009*sin(tau*13*d-17*u)
    notch=0
    for a,b in PINS:
        du=(i-a)*width/U;dv=(j-b)*period/V
        r=sqrt(du*du+dv*dv)
        if r<.48:
            height+=.014*sin(6*math.atan2(dv,du)+.6)*min(r/.1,1)*(1-r/.48)**2
            notch+=.058*exp(-(r/.115)**2)
    amp=reach**.74*(.025+height)-notch
    if abs(x)>3.15 and -2.61<z<-1.64:
        amp=min(.009,amp)
    amp=min(.093,max(-.064,amp))
    # Use a radial displacement near cut corners to avoid a gap between
    # gore charts. Retain normal displacement along the long flat walls.
    dx=max(0,min(1,(abs(x)-2.764)/.654))
    dz=max(0,min(1,(abs(z)-2.464)/.695))
    unit=max(.00001,math.hypot(dx,dz))
    x+=math.copysign(dx,x)*amp/unit
    z+=math.copysign(dz,z)*amp/unit
    return (x,BEGIN+width*u,z)

def sheet(p,mat,edge,trim,strap,nickel,black):
    from mathutils import Vector
    polar=((1,0,0),(0,0,1),(-1,0,0),(0,0,-1))
    a0=len(p.v)
    for i in range(U+1):
        p.v.extend(point(i,k,j) for k in range(4) for j in range(V))
    def ix(i,k,j):return a0+i*4*V+(k*V+j)%(V*4)
    face_uv={}
    for i in range(U):
        for k in range(4):
            for j in range(V):
                face=(ix(i,k,j),ix(i+1,k,j),ix(i+1,k,j+1),ix(i,k,j+1))
                # Non-overlapping loop coordinates in one of four sectors.
                # The same local pin pattern is repeated, with a continuous
                # perimeter field that crosses the diagonal corners.
                face_uv[len(p.f)]=((i/U,j/V),((i+1)/U,j/V),((i+1)/U,(j+1)/V),(i/U,(j+1)/V))
                p.face(face,mat,True)
    def braid(side):
        seam=[]
        for offset,r in [(.023,1.002),(.021,1.011),(-.012,1.012),(-.021,1.0095),(-.055,1.008),(-.057,.971)]:
            y=(BEGIN if side<0 else END)-offset*side
            pts=[]
            for k in range(4):
                for j in [0,5,V-5]:
                    x,z=cross(k,j)
                    pts.append((x*r,y,z*r))
            seam.append(pts if side>0 else pts[::-1])
        for i,m in enumerate([strap,trim,edge,strap,black]):
            p.skin(seam[i:i+2],m,False)
    for s in [-1,1]:braid(s)
    for k,n in enumerate(polar):
        d=Vector(n)
        for i,j in PINS:
            q=Vector(point(i,k,j))
            # The clamped flange sits directly on the surface vertex. The
            # back of the stem engages the rigid pressure deck.
            p.drum(q-d*.064,.019,.157,black,7,n)
            p.drum(q+d*.009,.041,.012,edge,10,n)
            p.drum(q+d*.017,.034,.011,nickel,10,n)
            p.drum(q+d*.024,.022,.008,black,8,n)
            p.drum(q+d*.029,.016,.008,trim,6,n)
        # Lanyard tabs at the aft binding.
        q=Vector(point(U,k,17))
        p.drum(q+d*.009,.059,.085,nickel,10,n)
        p.drum(q+d*.058,.036,.024,trim,6,n)
        h=d.cross(Vector((0,1,0)))
        y=Vector((0,-1,0))
        c=q+d*.06
        p.line([c,c+h*.065+y*.034,c+h*.059+y*.109,c+y*.164,
                c-h*.059+y*.109,c-h*.065+y*.034,c],.0087,nickel,6)
    return face_uv

def unfold(mesh,uvs,name='MLI · Four gores'):
    uv=mesh.uv_layers.new(name=name,do_init=False)
    for f,coords in uvs.items():
        for loop,co in zip(mesh.polygons[f].loop_indices,coords):
            uv.data[loop].uv=co
    mesh.update()

def put_plate(mat,path,name='MLI · Four gores',strength=1.2):
    import bpy
    if not path.is_file():raise RuntimeError('Run insulation.py before building the station')
    sheet=bpy.data.images.load(str(path))
    sheet.colorspace_settings.name='Non-Color'
    sheet.pack()
    tree=mat.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=sheet;tex.location=(-815,-235)
    sample=tree.nodes.new('ShaderNodeNormalMap')
    sample.uv_map=name;sample.location=(-416,-132)
    sample.inputs['Strength'].default_value=strength
    tree.links.new(tex.outputs['Color'],sample.inputs['Color'])
    tree.links.new(sample.outputs['Normal'],tree.nodes['Principled BSDF'].inputs['Normal'])

def curve(p,path,r,material,corners=8):
    # Circular bundle with a shared ring on every change of direction.
    from mathutils import Vector as Vec
    q=[Vec(x) for x in path]
    loops=[]
    n=Vec((1,0,0))
    for i,c in enumerate(q):
        t=(q[min(len(q)-1,i+1)]-q[max(0,i-1)]).normalized()
        n=(n-t.dot(n)*t).normalized()
        v=t.cross(n)
        loops.append([c+r*(n*cos(j*tau/corners)+v*sin(j*tau/corners)) for j in range(corners)])
    p.skin(loops,material,False,True)

def harness(p,s,wire,edge,steel,dark,bronze,cover):
    # Closed termination on the higher rail, then three individual return
    # lines between a gland at the rack and one inside the blanket frame.
    from mathutils import Vector as Vec
    normal=(s,0,0)
    def box(x,y,z,dim,m,b=0):p.box((s*x,y,z),dim,m,b)
    def cap(x,y,z,r,m,h=.028,d=None):p.drum((s*x,y,z),r,h,m,8,d or normal)
    def route(xyz,r,m):curve(p,[(s*x,y,z) for x,y,z in xyz],r,m)
    for y,z,x,a in [(-1.225,2.551,3.564,.221),(-3.534,2.376,3.508,.262),(-2.069,1.371,3.593,.146),(-.809,1.815,3.797,.119)]:
        box(x-.06,y,z,(a,.126,.329),dark,.023)
        box(x+.024,y,z,(.041,.161,.344),steel,.012)
        for k in [-1,1]:cap(x+.047,y+.045,z+k*.135,.015,dark,.015)
    for h in [-1,0,1]:
        e=.089*h
        route([(3.566,-1.225,2.551+e),(3.598,-1.284,2.551+e),(3.644,-1.352,2.546+e),
          (3.659,-1.465,2.528+e),(3.676,-1.797,2.401+e),(3.676,-1.975,2.378+e),
          (3.676,-2.36,2.377+e),(3.673,-2.845,2.372+e),(3.676,-3.206,2.377+e),
          (3.667,-3.318,2.377+e),(3.616,-3.414,2.377+e),(3.527,-3.534,2.376+e)],.026,wire)
        route([(3.59,-2.069,1.371+e),(3.647,-2.035,1.373+e),(3.729,-1.963,1.397+e),
          (3.784,-1.887,1.438+e),(3.812,-1.747,1.538+e),(3.83,-1.388,1.775+e),
          (3.838,-1.305,1.807+e),(3.84,-1.246,1.813+e),(3.84,-.995,1.815+e),
          (3.83,-.912,1.815+e),(3.792,-.813,1.815+e)],.028,wire)
        for x,y,z,d in [(3.596,-1.29,2.55,(.56*s,-.825,0)),(3.609,-3.437,2.376,(.64*s,.77,0)),
                   (3.654,-2.03,1.378,(.802*s,.597,0)),(3.832,-.939,1.815,(.18*s,-.984,0))]:
            cap(x,y,z+e,.038,dark,.079,d)
            cap(x+d[0]*s*.028,y+d[1]*.028,z+e,.039,bronze,.014,d)
    for y in [-3.206,-2.361]:
        box(3.622,y,2.377,(.175,.059,.341),edge,.015)
        box(3.716,y,2.377,(.032,.089,.383),steel,.01)
        for j in [-1,1]:
            cap(3.741,y,2.377+j*.141,.022,dark,.017)
            cap(3.751,y,2.377+j*.141,.013,bronze,.009)
    for z in [-1.883]:
        for y in [-3.485,-1.114,1.128]:
            cap(3.547,y,z+.013,.118,steel,.079,(0,1,0))
    for y in [-1.641,-.95,.938,1.716]:
        box(3.497,y,.351,(.033,.012,3.807),edge)
        for z in [-.985,.073,1.258,2.109]:
            cap(3.506,y+.039,z,.031,steel,.088)
            cap(3.554,y+.039,z,.014,dark,.016)
    # Retaining pads for the electrical service rail.
    for y in [-1.208,1.381]:
        box(3.696,y,-.288,(.96,.112,.086),steel,.016)
        box(4.16,y,-.286,(.204,.164,.163),edge,.014)
        cap(4.273,y,-.283,.036,bronze)
