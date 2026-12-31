"""Cold plate bay 03. Metric geometry in +Z up units, forward is -Y.
Run in a fresh, background Blender. Exports eight neutral meshes for the
WebGL build and an editable cabinet mounted to the flight article.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from mathutils.bvhtree import BVHTree
from array import array
import time
t0=time.perf_counter()
collection('01   /   Orion drawer service unit')
ename=mat('Ceramic | armoured shell','e9e6df',.203,.327)
frost=mat('Ceramic | cold silver','afaeb3',.37,.42)
titanium=mat('Ti | bright','d8d7d4',.868,.236)
alu=mat('Al | hard milled','8b8889',.746,.328)
black=mat('Recess','08090c',.326,.494)
inlay=mat('Grain | graphite','262530',.378,.384)
oxide=mat('Nb | browned','5e5351',.682,.4)
rose=mat('bronze | brushed Cu','dc8b53',.784,.239)
high=mat('bronze | edge cut','f6b084',.695,.269)
brass=mat('brass | union','d49d57',.736,.3)
cer=mat('Ceramic | nitride cap','28282e',.44,.392)
scarlet=mat('Lacquer | vermilion','cd1c21',.393,.282)
cobalt=mat('Lacquer | inlet','1f56af',.341,.296)
lock=mat('enamel | disconnector','ff6011',.329,.217)
blue=mat('Marker | verification','26edff',.104,.267,3.9)
glow=mat('Work light | status','ffd299',.133,.21,3.411)
levels=[.660,.220,-.220,-.660]
travel=.682
pivot=(.679,-.089,.026)
# The two families of static bolts use recessed dark hexagonal sockets.
def screw(p,q,r=.013,d=front,m=titanium,recess=False):
    a=V(q);v=V(d).normalized()
    p.drum(a-v*.001,r*1.268,.004,black,12,d)
    p.drum(a+v*.0016,r,.0051,m,12,d,.0011)
    p.drum(a+v*.0042,r*(.69 if recess else .489),.00084,black,6,d)
def sweep(p,path,r,m,res=10,fillet=.052,steps=6):
    # Tangential arcs between straight lengths. Propagate the normal
    # rather than rebuilding it from a fixed tangent at each elbow.
    pts=list(map(V,path))
    centers=[pts[0]]
    for i in range(1,len(pts)-1):
        start,cur,end=pts[i-1:i+2]
        a=(cur-start).normalized()
        b=(end-cur).normalized()
        v=a.cross(b)
        if v.length<.000001:
            centers.append(cur);continue
        v.normalize()
        shift=min(fillet,.49*(cur-start).length,.49*(end-cur).length)
        c=cur-a*shift+b*shift
        for j in range(steps+1):
            centers.append(c+M.Rotation(pi*.5*j/steps,3,v)@(-shift*b))
    centers.append(pts[-1])
    norm=None;rings=[]
    for i,v in enumerate(centers):
        tan=(centers[min(i+1,len(centers)-1)]-centers[max(i-1,0)]).normalized()
        if norm is None:norm=tan.orthogonal().normalized()
        norm=(norm-tan*norm.dot(tan)).normalized()
        b=tan.cross(norm)
        rings.append([v+r*(cos(tau*j/res)*norm+sin(tau*j/res)*b) for j in range(res)])
    p.skin(rings,m,True,True)
def profile(p,plans,m):
    def octagon(w,h,c):
        # Positive winding in X,Z, normal -Y.
        return [(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),(w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)]
    p.skin([[(x,y,z) for x,z in octagon(w,h,c)] for y,w,h,c in plans],m,False)
def rim(p,x,y,z,thick,width,sz,color):
    p.box((x,y,z),(width,thick,sz),color,min(thick,width,sz)*.21)
def drawerFace(p,x,y,z,w,h,t,color,cut):
    p.box((x,y,z),(w,h,t),color,cut,M.Rotation(pi/2,3,'X'))
def screwPanel(p,x,y,z,w,h,r,d=front,m=titanium):
    for sx in sides:
        for sz in sides:
            screw(p,(x+sx*w,y,z+sz*h),r,d,m,True)
p=Part('Cupboard')
# Rear plate, four attachment points, chamfered hollow profile and trim.
profile(p,[(.994,1.012,1.017,.129),(.969,1.04,1.046,.151),(.077,1.04,1.046,.151),(.062,1.031,1.037,.147),
    (.062,.898,.901,.051),(.994,.898,.901,.051),(.994,1.012,1.017,.129)],graph)
profile(p,[(.943,1.048,1.058,.154),(.922,1.067,1.076,.171),(.148,1.067,1.076,.171),(.114,1.04,1.046,.151),
    (.114,1.024,1.026,.149),(.943,1.024,1.026,.149),(.943,1.048,1.058,.154)],frost)
profile(p,[(.657,1.062,1.078,.171),(.647,1.071,1.081,.172),(.188,1.071,1.081,.172),(.177,1.062,1.078,.171)],ename)
profile(p,[(.113,1.05,1.059,.154),(.085,1.079,1.077,.172),(-.056,1.079,1.077,.172),(-.089,1.051,1.052,.153),
    (-.089,.932,.948,.072),(-.066,.905,.914,.056),(.05,.905,.914,.056),(.097,.929,.935,.071),(.113,1.05,1.059,.154)],ename)
profile(p,[(.331,.9,.91,.047),(-.025,.9,.91,.047),(-.042,.891,.899,.042),(-.042,.883,.884,.041),(.331,.883,.884,.041)],oxide)
p.box((0,.956,0),(1.804,.074,1.827),night,.026)
for s in sides:
    for x in [-.837,-.464,0,.464,.837]:
        screw(p,(x,-.09,s*.998),.014,front,alu,True)
    for z in [-.814,-.438,0,.438,.814]:
        screw(p,(s*1.012,-.09,z),.015,front,alu,True)
    for sign in sides:
        # Service seams straddle the corner armour.
        for y in [.007,.358,.846]:
            screw(p,(s*.858,y,sign*1.078),.019,(0,0,sign),graph)
        p.box((s*.824,.004,sign*.996),(.011,.191,.156),oxide)
        p.box((s*1.019,.007,sign*.817),(.117,.197,.009),oxide)
        # Structural mounts mate with reinforced rails on the station.
        x=s*.603;z=-.48+sign*.392
        p.drum((x,1.002,z),.118,.033,steel,16,(0,1,0))
        p.drum((x,1.067,z),.075,.112,alu,16,(0,1,0))
        p.drum((x,1.119,z),.093,.048,graph,16,(0,1,0))
        p.drum((x,1.142,z),.082,.019,copper,16,(0,1,0))
    p.box((s*.459,.5,1.079),(.747,.692,.012),graph,.005)
    p.box((s*.459,.5,1.087),(.731,.676,.008),ename,.003)
    for k in sides:
        for u in sides:screw(p,(s*.459+u*.317,.5+k*.284,1.091),.009,up,alu)
    p.box((s*.877,.454,0),(.038,.918,1.694),night,.007)
# Counter-engraved ceramic rail. The reference numbers stay on the
# cabinet as each sled leaves it. Dimensions and clearances in metres.
for i,z in enumerate(levels):
    drawerFace(p,.991,-.093,z,.106,.142,.008,night,.004)
    drawerFace(p,.991,-.097,z+.047,.084,.009,.0015,orange,0)
    for j,code in enumerate(('abcdef',('bc','abdeg','abcdg','bcfg')[i])):
        bars=[(0,1,1,.201),(.466,.52,.214,.87),(.466,-.52,.214,.87),(0,-1,1,.201),
              (-.466,-.52,.214,.87),(-.466,.52,.214,.87),(0,0,.94,.202)]
        for key,(x,h,w,l) in zip('abcdefg',bars):
            if key not in code:continue
            drawerFace(p,.991+.046*(j-.5)+.033*x,-.09775,z-.006+.035*h,.033*w,.035*l,.0013,white,0)
    # Sliding races, side stops, blind mate block and isolated copper bus.
    for s in sides:
        for h in [-.176,.101]:
            p.box((s*.861,.473,z+h),(.036,.87,.033),steel,.005)
            p.box((s*.837,.445,z+h),(.028,.802,.019),alu,.003)
        p.box((s*.766,.907,z),(.126,.019,.31),graph,.006)
        x=s*.562
        p.drum((x,.897,z),.044,.036,brass,16,front,.004)
        p.drum((x,.878,z),.031,.006,black,16,front)
    p.box((0,.899,z),(.69,.039,.099),graph,.01)
    for j in range(14):p.box(((j-6.5)*.043,.877,z),(.023,.006,.054),brass)
    for j in [-1,1]:
        p.box((0,.47,z+j*.216),(1.686,.892,.007),black,.002)
    # The feed block belongs to the cabinet. No hose crosses the race.
    p.box((-.906,-.072,z),(.076,.091,.167),alu,.009)
    p.box((-.911,-.12,z),(.057,.012,.148),titanium,.004)
    for h in sides:
        screw(p,(-.909,-.126,z+.064*h),.006,front,steel)
        p.drum((-.94,-.107,z+.032*h),.029,.072,brass,6,ax)
        p.drum((-.968,-.107,z+.032*h),.022,.042,alu,12,ax,.004)
        # Separate paths for supply and return. Front header runs lower.
        y=.259 if h>0 else .565
        dz=z+.032*h
        p.drum((-1.17,y,dz+.116),.032,.091,alu,14,front)
        p.drum((-1.17,y-.051,dz+.116),.034,.033,brass,6,front)
        p.drum((-1.17,y-.074,dz+.116),.027,.019,titanium,12,front,.002)
        
        sweep(p,[(-1.17,y-.08,dz+.116),(-1.17,.012,dz+.116),(-1.17,.012,dz),(-1.17,-.107,dz),(-.954,-.107,dz)],.018,titanium,10,.049,7) if h>0 else sweep(p,[(-1.17,y-.08,dz+.116),(-1.17,.421,dz+.116),(-1.28,.421,dz+.116),(-1.28,.064,dz+.116),(-1.28,.064,dz),(-1.28,-.107,dz),(-.958,-.107,dz)],.016,alu,10,.053,7)
# Header risers and bracket assemblies without an open fluid path.
for y in [.259,.565]:
    p.drum((-1.17,y,0),.072,1.771,alu,28,up,.006)
    p.drum((-1.17,y,0),.0725,1.632,titanium,28,up,.004)
    for s in sides:
        p.drum((-1.17,y,s*.854),.077,.073,graph,24,up,.004)
        p.drum((-1.17,y,s*.862),.078,.049,titanium,24,up,.003)
        p.drum((-1.17,y,s*.91),.045,.057,brass,8,up,.005)
        p.drum((-1.17,y,s*.946),.034,.029,steel,18,up,.004)
for h in sides:
    z=h*.422
    p.box((-1.149,.423,z),(.173,.518,.079),alu,.021)
    p.box((-1.237,.42,z),(.021,.526,.095),titanium,.008)
    for y in [.197,.419,.631]:
        screw(p,(-1.248,y,z),.018,(-1,0,0),graph,True)
    p.box((1.068,.482,h*.446),(.029,.635,.669),graph,.011)
    p.box((1.087,.482,h*.446),(.018,.595,.635),ename,.006)
    for j in range(8):
        p.box((1.097,.48,h*.446+(j-3.5)*.061),(.011,.472,.018),alu,.004)
frame=p.finish()

# The drawer rides on two intermediate rails with a total stroke of 682 mm.
p=Part('Way')
for s in sides:
    x=.827*s
    p.box((x,.477,-.042),(.026,.835,.169),alu,.006)
    p.box((s*.842,.478,-.042),(.004,.788,.126),graph,.001)
    p.box((s*.846,.48,-.044),(.004,.761,.08),steel,.001)
    for j in range(8):
        screw(p,(s*.848,.138+.086*j,-.042),.009,(s,0,0),titanium)
    for h in [-.119,.034]:
        p.box((x,.471,h),(.032,.768,.017),titanium,.005)
    p.box((x,.05,-.042),(.033,.016,.16),graph,.004)
way=p.finish()

p=Part('Drawer')
# Black face, front seal, corner fasteners and red-blue pair of pull tabs.
drawerFace(p,0,.024,0,1.626,.405,.039,graph,.017)
drawerFace(p,0,-.007,0,1.622,.392,.041,black,.013)
drawerFace(p,0,-.03,0,1.59,.375,.021,inlay,.008)
screwPanel(p,0,-.041,0,.767,.156,.009,front,oxide)
for s in sides:
    z=.069*s
    drawerFace(p,-.655,-.053,z,.155,.112,.027,black,.016)
    drawerFace(p,-.655,-.067,z,.116,.078,.034,scarlet if s==1 else cobalt,.008)
    rim(p,-.655,-.085,z+.029,.002,.104,.004,high if s==1 else titanium)
    for u in sides:screw(p,(-.654+.069*u,-.066,z+.043*u),.0053,front,alu)
# Machined pull handle with a sleeve and two captive pivot heads.
for s in sides:
    x=.372*s
    p.drum((x,-.061,-.036),.062,.048,black,24,front,.007)
    p.drum((x,-.09,-.036),.053,.048,alu,24,front,.005)
    p.drum((x,-.124,-.036),.046,.048,titanium,24,front,.006)
    p.drum((x,-.146,-.036),.038,.006,alu,22,front)
    screw(p,(x,-.15,-.036),.011,front,titanium,True)
p.box((0,-.119,-.036),(.741,.046,.056),rose,.009)
p.box((0,-.14,-.014),(.659,.004,.004),high)
# Diode sockets. Light levels are driven by the actual job map.
p.box((0,-.041,.085),(.453,.004,.031),black,.001)
for j in range(8):
    x=(j-3.5)*.051
    p.drum((x,-.044,.085),.013,.005,oxide,10,front)
    p.drum((x,-.047,.085),.0092,.004,black,10,front)
drawerFace(p,.68,-.051,.016,.173,.208,.017,black,.006)
screwPanel(p,.68,-.061,.016,.069,.088,.0085,front,alu)
p.drum((pivot[0],-.074,pivot[2]),.061,.031,oxide,24,front,.007)
p.drum((pivot[0],-.091,pivot[2]),.052,.02,black,20,front,.004)
for j in range(4):
    a=.43+j*.384
    p.box((.678+.069*cos(a),-.061,.021+.069*sin(a)),(.008,.005,.006),ename)
# Rigid shuttle. All coolant unions mate to the backplane.
p.box((0,.446,-.014),(1.557,.805,.289),graph,.018)
p.box((0,.437,.124),(1.491,.766,.049),alu,.012)
p.box((0,.438,.149),(1.434,.74,.011),steel,.004)
p.box((0,.446,-.163),(1.51,.776,.018),alu,.005)
for s in sides:
    x=s*.782
    p.box((x,.451,-.006),(.045,.816,.352),alu,.009)
    p.box((x,.443,.168),(.046,.783,.014),titanium,.003)
    for j in range(9):
        screw(p,(x,.091+.089*j,.176),.008,up,steel)
        screw(p,(s*.805,.092+.09*j,.128),.01,(s,0,0),steel)
    p.box((s*.803,.453,-.055),(.009,.756,.019),black,.002)
    p.box((s*.787,.453,-.145),(.036,.793,.031),titanium,.006)
    p.drum((s*.562,.86,0),.025,.026,brass,14,(0,1,0),.004)
    p.drum((s*.562,.872,0),.017,.002,black,14,(0,1,0))
    for j in range(9):
        p.box((s*.32,.166+.065*j,-.177),(.46,.032,.017),steel,.004)
# Two pairs of hermetic heat spreaders on their own copper lands.
for x in [-.235,.178]:
    for y in [.237,.54]:
        p.box((x,y,.157),(.389,.285,.009),black,.003)
        p.box((x,y,.166),(.378,.274,.016),rose,.006)
# The removable cold shoes are separate from the fixed copper land.

for j,y in enumerate([.133,.411,.685]):
    p.box((-.669,y,.17),(.106,.075,.041),alu,.009)
    screw(p,(-.693,y,.191),.01,up,titanium)
    p.drum((-.593,y,.177),.028,.082,brass,8,ax,.006)
    p.drum((-.564,y,.177),.031,.025,brass,6,ax)
    p.drum((-.542,y,.177),.019,.032,rose,12,ax)
for k,path in enumerate([
 [(-.553,.133),(-.49,.133),(-.49,.077),(.428,.077),(.428,.72),(-.49,.72),(-.49,.685),(-.549,.685)],
 [(-.552,.411),(-.471,.411),(-.471,.264),(-.577,.264),(-.577,.343),(-.696,.343)],
 [(.507,.721),(.507,.109),(.68,.109),(.68,.716),(.573,.716),(.573,.216)],
 ]):
    sweep(p,[(x,y,.176) for x,y in path],.013 if k!=2 else .015,rose,12,.059,7)
# Three return stubs land in sealed elbows, with axial ferrules and
# vertical sockets into the distribution block below the face sheet.
for x,y,d in [(-.682,.343,(-1,0,0)),(.507,.715,(0,1,0)),(.573,.221,(0,-1,0))]:
    axis=V(d)
    center=V((x,y,.176))
    p.drum((x,y,.162),.036,.015,titanium,8,up,.002)
    p.drum((x,y,.171),.028,.021,brass,12,up,.001)
    p.box(center,(.043,.043,.044),brass,.006)
    p.drum(center-axis*.028,.023,.016,alu,8,d,.001)
    p.drum(center-axis*.041,.021,.012,brass,12,d,.002)
    p.drum((x,y,.2),.012,.0032,alu,12,up)
    p.drum((x,y,.2018),.006,.0008,black,6,up)
for x in [.506,.573,.68]:
    for y in [.313,.616]:
        p.box((x,y,.173),(.048,.042,.042),titanium,.006)
        p.box((x,y,.194),(.025,.036,.002),alu)
for j in range(14):
    p.box((-.371+.052*j,.768,.164),(.029,.062,.018),oxide,.003)
p.box((.648,.78,.169),(.131,.048,.022),graph,.004)
p.box((.651,.781,.181),(.097,.014,.003),blue)
# Field replaceable isolator cover on the rear channel.
p.box((0,.85,.064),(.442,.032,.048),black,.006)
drawer=p.finish()
# Four permanent ceramic stencil IDs survive power isolation. Separate
# mesh masters allow all sixteen plates to share geometry by ID.
paths=[
  [[(-4,-5),(-4,2),(-1.5,5),(1.5,5),(4,2),(4,-5)],[(-4,-.4),(4,-.4)]],
  [[(-3.6,-5),(-3.6,5),(2.3,5),(3.6,3.7),(3.6,1.4),(2.2,0),(-3.6,0)],[(2.2,0),(3.8,-1.6),(3.8,-3.4),(2.2,-5),(-3.6,-5)]],
  [[(3.8,2.4),(3.8,3.5),(2.3,5),(-2,5),(-3.8,3.2),(-3.8,-3.2),(-2,-5),(2.3,-5),(3.8,-3.5),(3.8,-2.4)]],
  [[(-3.5,-5),(-3.5,5),(1.4,5),(3.8,2.6),(3.8,-2.6),(1.4,-5),(-3.5,-5)]]
]
def plateMesh(i):
    p=Part(('Shoe','TileB','TileC','TileD')[i])
    p.box((0,0,.17795),(.346,.244,.007),high,.003)
    p.box((0,0,.1885),(.334,.233,.014),inlay,.006)
    p.box((0,0,.198),(.29,.19,.005),cer,.002)
    for side in sides:
        for end in sides:screw(p,(.156*side,.105*end,.196),.007,up,titanium)
    # Reflective silk, a thin fiducial corner and short batch ticks.
    for j in range(5):
        p.box((.116,.066-.014*j,.20096),(.019,.0036,.001),brass if j<=i else alu)
    p.box((-.106,.057,.201),(.026,.024,.0006),oxide)
    for j,h in enumerate([2,2,1,4,3,6,3,1,1,2,1]):
        p.box((.046+.0076*j,-.063,.201),(.003,.005*(h+1),.00097),frost)
    p.box((-.075,-.057,.201),(.064,.029,.001),oxide,.0003)
    for row,path in enumerate(paths[i]):
        for k,((x,y),(a,b)) in enumerate(zip(path,path[1:])):
            dx,dy=(a-x)*.0096,(b-y)*.0108
            p.box((.0048*(a+x),.0054*(b+y)+.011,.20104+.000012*(row*10+k)),
                  (math.hypot(dx,dy)+.008,.015,.00106),white,0,R(math.atan2(dy,dx)))
    return p.finish()
plates=[plateMesh(i) for i in range(4)]
# Rotary lever keyed to the forward cam, on a separate pivot.
p=Part('Interlock')
p.drum((0,-.031,0),.039,.026,lock,24,front,.004)
p.drum((0,-.017,0),.032,.008,alu,18,front,.002)
p.box((0,-.042,-.049),(.052,.049,.109),lock,.009)
p.drum((0,-.042,-.099),.026,.044,lock,20,front,.006)
p.drum((0,-.052,0),.031,.029,lock,16,front,.004)
p.box((0,-.066,-.084),(.019,.002,.028),white)
handle=p.finish()

# Clearances at each carrier pitch and at the separating stops.
def model(ob):
    return ([v.co.copy() for v in ob.data.vertices],[f.vertices[:] for f in ob.data.polygons])
mesh={o:model(o) for o in [frame,drawer,way,handle]}
def tree(o,loc=(0,0,0),m=None):
    coords,polys=mesh[o]
    offset=V(loc)
    return BVHTree.FromPolygons([offset+(m@v if m is not None else v) for v in coords],polys)
def pivotAt(angle):
    return M.Rotation(angle,3,'Y')
openAngle=1.57
gripAngle=.447
tests=0
faults={}
def check(tag,a,aa,b,bb,delta=None):
    global tests
    tests+=1
    inter=aa.overlap(bb)
    if inter and tag not in faults:
        def bounds(o,face):
            vs,ps=mesh[o]
            return [tuple(round(x,5) for x in vs[k]) for k in ps[face]]
        first=inter[len(inter)//2];v=first[0];w=first[1]
        faults[tag]=(len(inter),v,w,delta,bounds(a,v)[:2],bounds(b,w)[:2])
        print('CLIP',tag,faults[tag],flush=True)
def verify():
    casing=tree(frame)
    closed=tree(drawer)
    for j in range(41):
        f=j/40
        cam=tree(handle,pivot,pivotAt(gripAngle+(openAngle-gripAngle)*f))
        check('handle to drawer',handle,cam,drawer,closed,j)
    for index,h in enumerate(levels):
        for j in range(23):
            f=j/22
            extension=travel*f
            drawLoc=(0,-extension,h)
            knob=tree(handle,V(drawLoc)+V(pivot),pivotAt(openAngle))
            slide=tree(drawer,drawLoc)
            guide=tree(way,(0,-extension*.5,h))
            check('frame to drawer',frame,casing,drawer,slide,(index,j))
            check('frame to slider',frame,casing,way,guide,(index,j))
            check('frame to handle',frame,casing,handle,knob,(index,j))
            check('race to sled',way,guide,drawer,slide,(index,j))
    zmin,zmax=[op(v.z for v in mesh[drawer][0]) for op in [min,max]]
    assert zmax-zmin<.439
    print('Spacing',.44-(zmax-zmin),tests,'tests',len(faults),'faults',time.perf_counter()-t0,flush=True)
verify()
if faults:raise ValueError('Review drawer mechanics')
def shade(obj,radius):
    mesh=obj.data
    bvh=BVHTree.FromPolygons([v.co for v in mesh.vertices],[f.vertices[:] for f in mesh.polygons])
    samples=29
    dirs=[]
    vals=array('f')
    for j in range(samples):
        r=sqrt((j+.416)/samples)
        phi=j*pi*(3-sqrt(5))
        dirs.append(V((r*cos(phi),r*sin(phi),sqrt(1-r*r))))
    for v in mesh.vertices:
        norm=v.normal.copy()
        if norm.length<.01:norm=V(up)
        co=v.co+norm*.0009
        pose=V(up).rotation_difference(norm)
        occ=0
        for d in dirs:
            *_,dist=bvh.ray_cast(co,pose@d,radius)
            if dist is not None:occ+=(1-dist/radius)**.68
        ao=max(.238,1-occ/samples)
        vals.extend((ao,ao,ao,1))
    attr=mesh.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=attr
    attr.data.foreach_set('color',vals)
    mesh.update()



for part,radius in [(frame,.104),(drawer,.086),(handle,.041),(way,.076),*((s,.076) for s in plates)]:
    shade(part,radius)
export('coldplate')
studio=ROOT/'outputs'/'Studio'
collection('02   /   03 · Actuators and carriage')
cab=obj('Bay 03 | CHX',None,None,(4.9096,22.0,1.48))
cab.rotation_euler=(0,0,pi/2)
frame.parent=cab
def drive(obj,prop,f,value):
    setattr(obj,prop,value)
    obj.keyframe_insert(data_path=prop,frame=f)
# The two bearing stages follow the same minimum jerk motion as the game.
def interval(t,a,b):
    v=max(0,min(1,(t-a)/(b-a)))
    return v**3*(10+v*(-15+6*v))
def pose(f):
    turn=interval(f,37,63)-interval(f,246,272)
    slide=interval(f,66,120)-interval(f,189,243)
    return gripAngle+turn*(openAngle-gripAngle),-travel*slide
for i,z in enumerate(levels):
    a,b,c=[m if not i else obj(m.name+str(i+1),m.data) for m in [drawer,way,handle]]
    a.parent=b.parent=cab;c.parent=a
    a.location=(0,0,z);b.location=(0,0,z)
    c.location=pivot;c.rotation_euler=(0,gripAngle,0)
    p=Part('Diagnostic bars '+str(i+1),a)
    for j in range(8):
        x=(j-3.5)*.051
        p.drum((x,-.0506,.085),.008,.0026,glow if i!=2 or j<2 else black,10,front)
    p.finish()
    for ix,x in enumerate([-.235,.178]):
        for iy,y in enumerate([.54,.237]):
            n=ix+2*iy+4*i
            source=plates[n%4]
            plate=source if n<4 else obj('Shoe%02d'%(n+1),source.data)
            plate.name='Shoe' if not n else 'Shoe%02d'%(n+1)
            plate.parent=a;plate.location=(x,y,0)
            if n==10:
                for tick in range(1,301):
                    rise=.032*(interval(tick,123,141)-interval(tick,149,160))
                    drive(plate,'location',tick,(x,y,rise))
    if i!=2:continue
    for f in range(1,301):
        roll,extension=pose(f)
        drive(a,'location',f,(0,extension,z))
        drive(b,'location',f,(0,extension*.5,z))
        drive(c,'rotation_euler',f,(0,roll,0))
collection('03   /   Flight article')
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,dst):
    dst.objects=[name for name in src.objects if name.startswith(('Armor','Crown','Port','Airlock','Lamp','Aft','Cassette','Array','Drum','Radiator','FinTip'))]
for ob in dst.objects:
    groups['03   /   Flight article'].objects.link(ob)
    ob.animation_data_clear()
    if ob.name.startswith(('Array','Drum')):
        side=1 if int(ob.name[-2:])%2 else -1
        ob.rotation_mode='XYZ'
        ob.rotation_euler=(0,-.153*side,0 if side==1 else pi)
    elif ob.name.startswith(('Radiator','FinTip')):ob.rotation_euler=(0,0,0)
collection('04   /   Cold plate cameras')
def cam(name,xyz,look,lens):
    o=obj(name,bpy.data.cameras.new(name),cab,xyz)
    o.data.lens=lens;o.data.clip_start=.012;o.data.clip_end=400
    o.rotation_euler=(V(look)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
hero=cam('03 | Service',(-1.99,-4.212,.894),(-.048,.03,-.01),40)
latch=cam('Latch | Open',(1.315,-1.21,.083),(.54,-.086,-.205),54)
macro=cam('Retainer | Land',(-.357,-1.446,.647),(-.128,-.284,-.05),47)
aft=cam('Rail | Pitch',(-2.102,-1.533,.233),(-.626,-.182,-.025),42)
wide=cam('Work | Site',(-5.28,-4.135,1.733),(.582,.183,-.133),36)
scene.camera=hero
for f,name,c in [(1,'BANK',hero),(36,'ISOLATE',latch),(65,'RACK',hero),(121,'PROCESSORS',macro),(164,'BEARING',aft),(242,'LOCK',latch),(274,'SITE',wide)]:
    scene.timeline_markers.new(name,frame=f).camera=c
for name,loc,energy,col in [('Sun',(32,23,8),7.26,(1,.625,.295)),('Sky',(23,-8,18),1.68,(.461,.619,1)),('Cloud',(7,10,-14),1.114,(.312,.551,.984))]:
    ob=obj(name,bpy.data.lights.new(name,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=energy;ob.data.color=col;ob.data.angle=.018
for name,xyz,energy,d in [('Rim',(-2,-4,2),136,2.11),('Strip',(2,-3,1.99),66,1.4)]:
    o=obj(name,bpy.data.lights.new(name,'AREA'),cab,xyz)
    o.rotation_euler=(-V(xyz)).to_track_quat('-Z','Y').to_euler()
    o.data.energy=energy;o.data.shape='RECTANGLE';o.data.size=d;o.data.size_y=.276
scene.world=bpy.data.worlds.new('Albedo')
scene.world.color=(.025,.043,.07)
scene.frame_start=1;scene.frame_end=300;scene.frame_set(117)
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.render.fps=24;scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//renders/Coldplate_####'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Coldplate.blend'),compress=True)
print('BUILT in',time.perf_counter()-t0,flush=True)
