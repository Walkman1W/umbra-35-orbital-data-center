"""Rigid components, in metres in the common Three frame, for generation under Blender."""
from u35_parts import *
from mathutils.bvhtree import BVHTree
from array import array
O=V((0,0,0))
X=V((1,0,0));Y=V((0,1,0));Z=V((0,0,1))
def rx(t):return M.Rotation(t,3,'X')
def ry(t):return M.Rotation(t,3,'Y')
def rz(t):return M.Rotation(t,3,'Z')
B=rx(pi/2)
def cv(v):return B@V(v)
def cq(q):return (B@q@B.transposed()).to_quaternion()
def band(n):return rz(n*pi/4)
def plate(w,h,cut):
    u=w-cut;v=h-cut
    return [(-u,-h),(u,-h),(w,-v),(w,v),(u,h),(-u,h),(-w,v),(-w,-v)]

inox=mat("Silver | nickel","a4a3a3",.87,.21)
class Geo:
    def __init__(self,k):
        self.p=Part(k)
    def box(self,point,size,m,b=0,rot=I):
        self.p.box(cv(point),size,m,b,B@rot)
    def drum(self,point,r,w,m,n=24,d=Z,b=0):
        self.p.drum(cv(point),r,w,m,n,cv(d),b)
    def lathe(self,point,profile,m,n=24,d=Z,cap=True):
        self.p.lathe(cv(point),profile,m,n,cv(d),cap)
    def tube(self,start,end,t,m,n=10):
        self.p.tube(cv(start),cv(end),t,m,n)
    def bolt(self,at,r=.021,d=Z,dark=True):
        p=V(at);q=V(d)
        self.drum(p,r,.42*r,inox,8,d)
        if dark:self.drum(p+q*(.237*r),.48*r,.1*r,night,6,d)
    def line(self,path,t,m,n=8):
        # Join the leads with a shared ring on each bend.
        pts=list(map(V,path));rings=[];ref=None
        for i,a in enumerate(pts):
            prev=a-pts[i-1] if i else pts[1]-a
            nxt=pts[i+1]-a if i+1<len(pts) else prev
            v=(prev.normalized()+nxt.normalized()).normalized()
            if ref is None:
                hint=X if abs(v.x)<.881 else Z
                ref=v.cross(hint).normalized()
            else:ref=(ref-v*ref.dot(v)).normalized()
            y=v.cross(ref)
            rings.append([cv(a+(ref*cos(j*tau/n)+y*sin(j*tau/n))*t) for j in range(n)])
        self.p.skin(rings,m,True,True)
    def fillet(self,path,t,m,n=10,radius=.128):
        path=list(map(V,path))
        pts=[path[0]]
        for a,b,c in zip(path,path[1:],path[2:]):
            r=min((b-a).length*.446,(b-c).length*.446,radius)
            left=b+(a-b).normalized()*r
            right=b+(c-b).normalized()*r
            for j in range(5):
                q=j*.25
                pts.append(left*((1-q)**2)+b*(2*q*(1-q))+right*(q*q))
        pts.append(path[-1]);self.line(pts,t,m,n)
    def face(self,profile,cut,m,at=O,rot=I,open=False):
        rings=[]
        for z,r in profile:
            rings.append([cv(V(at)+rot@V((x,y,z))) for x,y in plate(r,r,cut*r)])
        self.p.skin(rings,m,not open)
    def shield(self,polygon,t,h,m,root=O,rot=I,edge=.006):
        # A bevel on both faces of any convex, counter-clockwise panel.
        seq=list(map(V,polygon))
        rings=[];N=len(seq)
        for z,d in [(t-h/2,edge),(t-h/2+edge,0),(t+h/2-edge,0),(t+h/2,edge)]:
            row=[]
            for j,v in enumerate(seq):
                inward=(seq[j-1]-v).normalized()+(seq[(j+1)%N]-v).normalized()
                w=v+inward*d
                row.append(cv(V(root)+rot@V((w.x,w.y,z))))
            rings.append(row)
        self.p.skin(rings,m)
    def sleeve(self,at,r,t,h,m,n=40,d=Z):
        self.lathe(at,[(-h/2,r),(-h*.32,r+t),(h*.32,r+t),(h/2,r),
                       (h/2,r-t),(-h/2,r-t),(-h/2,r)],m,n,d,False)
    def end(self):return self.p.finish()

def vertex_shade(o,n=12):
    mesh=o.data
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[tuple(p.vertices) for p in mesh.polygons])
    # This bake stores accessibility at vertices. It never locks the
    # directional shadows from the moving sun into the model.
    vals=array('f');sample=[]
    for j in range(n):
        r=sqrt((j+.48)/n);t=pi*(3-sqrt(5))*j
        sample.append(V((r*cos(t),r*sin(t),sqrt(1-r*r))))
    for v in mesh.vertices:
        if v.normal.length<.01:vals.extend((1,1,1,1));continue
        q=V(up).rotation_difference(v.normal)
        origin=v.co+v.normal*.0024
        shadow=0
        for d in sample:
            dist=tree.ray_cast(origin,q@d,.431)[3]
            if dist is not None:shadow+=1-dist*2.241
        a=max(.14,min(1,1-shadow*.953/n))
        vals.extend((a,a,a,1))
    attr=mesh.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=attr
    attr.data.foreach_set('color',vals);mesh.update()
    print('AO',o.name,len(mesh.vertices),flush=True)

