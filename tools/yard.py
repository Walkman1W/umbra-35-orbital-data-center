"""An original seven-bay orbital shipyard for UMBRA 35.
Run with --background --factory-startup after the First Light export.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from tender import transfer_tug
from mathutils import Quaternion as Q, Euler
import bmesh

# The flight article has a narrow waist from 6.70 m to 55.60 m.
# The cargo envelope is shorter than the 7 m pitch. Parts in this kit
# are at their neutral pose with origins on the reference axis.
studio=ROOT/'outputs'/'Studio'
collection('01   /   Shipyard hardware')
warm=mat('Dock amber','ff940c',.22,.33,5)
wire=mat('Harness | copper braid','bb682e',.88,.31)
blue=mat('Wire | data trunk','144fa7',.48,.21)
frost=mat('Frost','bcc9d9',.36,.32)
ceramic=mat('Ceramic outer shell','d2d1cc',.24,.36)
seal=mat('Seal','161c26',.46,.51)
golden=mat('Kapton | seam','ce8023',.81,.32)
nacelle=mat('Pale metal','858f93',.71,.33)
oxide=mat('Lock jaw','454951',.67,.32)
caution=mat('Safety orange','ef5405',.33,.27)
lockBolt=mat('Black oxide','171a21',.47,.31)
# Geometry is authored in the Z-up frame. Each bay is installed along Y.
p=Part('Berth')
def rail(x,z,w,t,metal):
    p.box((x,0,z),(w,6.999,t),metal)
def cross(x,y,z,u,v,m):
    p.box((x,y,z),(u,.194,v),m)
for sign in sides:
    x=3.545*sign
    for z in (-3.079,-1.354):
        rail(x,z,.214,.293,steel)
        rail(x+sign*.048,z+.115,.268,.079,silver)
        rail(x+sign*.033,z-.141,.26,.054,frost)
        rail(x+.111*sign,z,.043,.082,seal)
    rail(sign*3.212,-1.26,.259,.214,oxide)
    rail(3.26*sign,-3.134,.385,.195,graph)
    # Open web aluminium beams with separate riveted brace intersections.
    for j in range(4):
        a,b=-3.46+1.735*j,-3.46+1.735*(j+1)
        lo=-2.978 if j%2==0 else -1.431
        hi=-1.431 if j%2==0 else -2.978
        mid=V((x,(a+b)*.5,(hi+lo)*.5))
        p.box(mid,(.218,math.hypot(b-a,hi-lo),.196),frost,.021,M.Rotation(math.atan2(hi-lo,b-a),3,'X'))
        p.drum((x+sign*.13,a,lo),.173,.14,oxide,8,ax)
        p.bolt((x+sign*.216,a,lo),.071,silver,ax)
        if j%2==0:
            for z in (-2.89,-1.576):p.box((sign*3.702,a+.845,z),(.097,1.309,.107),steel)
    for j in range(3):
        rail(sign*2.918,-2.196-j*.16,.108,.105,blue)
        for y in [-2.753,-1.49,1.42,2.759]:
            p.box((sign*2.927,y,-2.391),(.168,.066,.568),steel)
    # S-bends on supply and return, avoiding the central wing hinge.
    for j in range(2):
        q=1.798+.297*j
        x1=sign*3.219
        points=[(x1,y,-q-dz) for y,dz in [(-3.5,0),(-2.91,0),(-2.678,.101),(-2.108,.531),(-1.841,.623),(1.825,.623),(2.069,.532),(2.684,.086),(2.92,0),(3.5,0)]]
        p.line(points,.109,wire,10)
        for y in [-3.18,-1.612,.07,1.565,3.18]:
            p.drum((x1,y,-q-(.623 if abs(y)<2 else 0)),.143,.118,steel,10,front)
    for y in (-3.399,3.399):
        p.box((x,y,-2.213),(.377,.246,1.829),oxide,.029)
        for z in [-2.97,-1.512]:p.box((x,y,z),(.465,.267,.537),silver,.046)
    # External strut connects the solar boom to the load-bearing base.
    p.box((sign*4.069,0,-1.203),(.994,1.693,.44),graph,.085)
    p.drum((sign*4.606,0,-.816),.398,5.975,steel,16,front)
    p.drum((sign*4.606,0,-.816),.428,1.774,nacelle,16,front)
    for y in (-2.754,-.964,.964,2.754):
        p.drum((sign*4.606,y,-.816),.47,.19,graph,16,front)
        p.drum((sign*4.606,y+.083,-.816),.47,.073,caution,16,front)
        p.box((sign*4.039,y,-1.176),(1.174,.297,.377),steel,.032)
        p.tube((sign*3.591,y,-2.754),(sign*4.593,y,-1.014),.118,silver,8)
    # Alignment pens and guide rails are part of the frame, even when
    # the upper payload volume is empty.
    for y in [-2.861,2.861]:
        p.box((sign*2.881,y,-1.248),(.74,.741,.434),oxide,.051)
        p.box((sign*2.881,y,-1.056),(.61,.656,.188),caution,.021)
        p.lathe((sign*2.881,y,-.98),[(0,.201),(.096,.201),(.372,.058),(.392,.046)],silver,12)
        for s in sides:
            p.bolt((sign*2.881+s*.218,y-.214,-.943),.043,lockBolt,up)
        p.box((sign*3.75,y,-1.186),(.53,.732,.765),caution,.058)
        p.box((sign*3.844,y,-.81),(.284,.524,.074),graph,.017)
        p.drum((sign*4.021,y,-1.126),.169,.078,lockBolt,12,ax)
        p.bolt((sign*4.057,y,-1.126),.078,silver,ax)
    for y in [-1.625,1.625]:
        p.box((x+sign*.176,y,-1.285),(.083,1.825,.196),night)
        p.box((x+sign*.221,y,-1.25),(.036,1.586,.064),led)
    # Superstructure carried by the common keel. Each module can be
    # extracted vertically without obstructing a neighbour's sockets.
    for z in (-2.837,-2.09):p.tube((sign*.951,-3.5,z),(sign*.951,3.5,z),.17,steel)
    p.box((sign*2.407,0,-1.354),(.315,6.413,.24),steel)
    p.box((sign*2.407,0,-1.218),(.184,6.142,.115),silver)
    p.box((sign*2.407,0,-1.158),(.097,6.076,.029),seal)
    p.box((sign*1.41,0,-2.83),(.177,6.796,.203),copper)
    for j in range(7):
        p.box((sign*1.429,j*.952-2.816,-2.808),(.23,.121,.301),nacelle)
for y in (-3.39,-1.37,1.37,3.39):
    cross(0,y,-3.027,7.142,.214,steel)
    cross(0,y,-1.432,7.139,.205,silver)
    for s in sides:
        p.tube((0,y,-2.97),(s*2.33,y,-1.435),.091,steel)
        p.tube((s*2.33,y,-2.97),(0,y,-1.435),.091,steel)
for y in (-2.57,0,2.57):
    p.box((0,y,-2.656),(2.012,1.29,.734),oxide,.063)
    p.box((0,y,-2.273),(1.709,1.132,.123),night)
    for j in range(6):p.box((-.68+.273*j,y,-2.174),(.096,1.061,.117),steel)
    p.box((0,y-.471,-2.129),(1.32,.16,.051),led)
# Reinforced floor and bottom cooling union seats.
for s in sides:
    p.tube((s*3.387,-3.329,-3.058),(-s*3.387,3.329,-3.058),.141,steel)
    p.drum((s*2.65,0,-3.291),.329,4.378,graph,14,front)
    for y in (-1.893,1.893):
        p.drum((s*2.65,y,-3.291),.342,.149,orange,14,front)
        p.box((s*2.65,y,-3.013),(.877,.431,.609),oxide,.04)
spine=p.finish()

# Bespoke payload with weather seals, recessed black side grilles, gold
# insulation sleeve, hooks and a mechanical end plate for each interface.
p=Part('Habitat')
def casing(radius,width,z,bevel,y,length,m):
    x1,x2=radius,radius-bevel
    b,t=z-width*.5,z+width*.5
    section=[(-x1,b+bevel),(-x2,b),(x2,b),(x1,b+bevel),(x1,t-bevel),(x2,t),(-x2,t),(-x1,t-bevel)]
    p.skin([[(x,v,g) for x,g in section] for v in (y+length*.5,y-length*.5)],m)
casing(3.431,4.81,1.314,.653,0,6.326,seal)
casing(3.508,4.882,1.343,.524,-.182,4.992,ceramic)
casing(3.518,4.938,1.351,.492,1.987,.124,steel)
for j in range(3):
    y=-2.494+j*.391
    casing(3.522,4.939,1.35,.524,y,.047,frost)
for side in sides:
    # A crinkled MLI foil band surrounding each end bulkhead.
    z0=1.344
    runs=[]
    pts=[(-3.452,-.507),(-2.861,-1.103),(2.861,-1.103),(3.452,-.507),(3.452,3.208),(2.861,3.827),(-2.861,3.827),(-3.452,3.208)]
    for j in range(11):
        y=side*(2.38+j*.0812)
        ring=[]
        for i,start in enumerate(pts):
            a=V((start[0],y,start[1]))
            end=pts[(i+1)%8]
            b=V((end[0],y,end[1]))
            steps=[6,43,6,33,6,43,6,33][i]
            for k in range(steps):
                pos=a.lerp(b,k/steps)
                v=pos-V((0,y,z0))
                offset=.042+.024*sin(.813*k-.977*j)+.022*sin(k*.293+j*.801)+rng.uniform(-.017,.026)
                pos+=v.normalized()*offset
                pos.y+=rng.uniform(-.018,.018)
                ring.append(pos)
        runs.append(ring)
    p.skin(runs[::(-side)],golden,False,wrinkle=True)
    x=side*3.504
    p.box((x,0,1.35),(.179,4.394,3.245),steel,.085)
    p.box((x+side*.101,0,1.35),(.099,4.173,3.021),night)
    for j in range(28):
        y=(j-13.5)*.146
        p.box((x+side*.188,y,1.349),(.17,.041,2.844),oxide)
        if not j%5:p.box((x+side*.274,y,1.349),(.026,.046,2.75),steel)
    p.box((side*3.616,.234,3.112),(.129,3.828,.381),frost,.04)
    for j in range(8):p.bolt((side*3.68,-1.466+j*.481,3.114),.057,lockBolt,ax)
    p.box((side*3.637,0,-.283),(.204,4.06,.27),graph,.034)
    p.box((side*3.748,.12,-.288),(.05,2.817,.093),led)
    for y in (-3.254,3.254):
        if side==1:casing(3.489,4.973,1.362,.48,y,.155,frost)
        for z in (-.506,3.253):
            p.box((side*3.347,y*.904,z),(.563,.638,.649),caution,.083)
            p.bolt((side*3.632,y*.904,z),.129,lockBolt,ax)
            p.box((side*3.649,y*.911,z+.202),(.062,.38,.077),orange)
        for h in range(5):
            p.bolt((side*3.11,y*1.036,-.38+h*.885),.066,graph,front)
    y=side*3.301
    p.box((0,y,1.368),(5.39,.11,4.117),graph,.054)
    p.box((0,y*1.017,1.368),(5.04,.094,3.82),ceramic,.046)
    for z in (.037,2.744):p.box((0,y*1.034,z),(4.771,.046,.077),steel)
    p.box((0,y*1.037,2.973),(2.12,.051,.282),graph)
    p.box((0,y*1.047,2.973),(1.811,.036,.112),led)
    for j in (-1,1):p.box((j*2.524,y*1.026,1.375),(.275,.097,2.073),frost)
    for j in range(6):p.bolt((j*.822-2.055,y*1.036,.404),.046,steel,front)
    p.box((side*2.105,.02,3.849),(.92,4.573,.137),frost,.054)
    for j in range(3):
        p.box((side*2.082,-1.611+j*1.64,3.944),(.596,.873,.087),graph,.021)
        for b in range(4):
            p.box((side*2.071,-1.88+j*1.64+b*.181,3.996),(.5,.063,.051),nacelle)
    for j in [-2.17,2.17]:p.box((side*2.159,j,3.978),(.886,.172,.217),caution,.022)
    p.box((side*1.507,0,3.851),(.091,4.315,.101),steel)
    for j in range(10):p.bolt((side*1.507,j*.431-1.93,3.919),.061,graph,up)
    # Inspection strip, captive bolts and two low clearance strip lights.
    p.box((side*3.647,.144,3.209),(.104,2.28,.356),graph,.024)
    p.box((side*3.69,.144,3.209),(.033,2.226,.301),white,.013)
    for j in [-1,1]:
        p.bolt((side*3.712,.144+j*1.041,3.21),.039,steel,ax)
    p.box((side*1.184,1.646,3.852),(.317,.842,.167),graph,.02)
    for y in [-1.921,-.978,.482,1.618]:
        p.box((side*2.794,y,3.803),(.178,.603,.097),graph,.027)
        for h in sides:p.bolt((side*2.793,y+.223*h,3.853),.044,nacelle,up)
    # Foil edges are tensioned against two raised whalebone bands.
    for y in (2.327,-2.327):
        p.box((side*1.359,y,3.795),(2.741,.052,.061),seal)
        p.box((side*1.36,y+.047,3.794),(2.751,.047,.078),frost)
        p.box((side*3.483,y,1.381),(.085,.091,3.778),steel)
        for j in range(4):
            p.box((side*3.527,y,-.051+j*.936),(.073,.192,.114),graph,.027)
            p.bolt((side*3.563,y,-.051+j*.936),.035,silver,ax)
for h,r,w,m in [(3.876,1.243,.174,graph),(4.008,1.097,.257,steel),(4.111,.993,.124,oxide),(4.161,.814,.132,seal),(4.182,.621,.089,steel)]:
    p.drum((0,-.54,h),r,w,m,32,up,.021)
for i in range(12):
    a=i*tau/12
    p.bolt((.977*cos(a),-.54+.977*sin(a),4.199),.061,silver,up)
p.box((0,1.579,3.831),(2.553,.994,.214),graph,.04)
p.box((0,1.579,3.961),(2.415,.842,.063),steel)
module=p.finish()

# Visible equipment categories with their own silhouette. These bolt onto
# the common cassette and never move independently of its grapple socket.
p=Part('Stack')
for s in sides:
    p.box((s*2.03,0,4.019),(.98,3.92,.328),graph,.05)
    for i in range(18):
        y=(i-8.5)*.204
        p.box((s*2.03,y,4.277),(.91,.053,.328),oxide,.026)
        p.box((s*2.03,y,4.447),(.87,.053,.023),silver)
    p.box((s*2.577,-.04,4.037),(.169,4.057,.233),orange)
    for j in range(7):
        p.box((s*3.809,j*.448-1.36,.106),(.063,.211,.082),warm)
p.box((0,1.59,4.083),(2.473,.841,.235),orange,.069)
p.box((0,1.59,4.214),(2.117,.523,.177),graph,.049)
for j in range(7):p.box((j*.29-.87,1.59,4.307),(.142,.329,.062),warm)
stack=p.finish()
p=Part('Vault')
for s in sides:
    for j in range(4):
        y=(j-1.5)*1.116
        p.box((s*2.011,y,4.116),(1.044,.954,.553),steel,.108)
        p.box((s*2.011,y,4.371),(.948,.939,.199),silver,.064)
        p.box((s*2.011,y,4.488),(.827,.743,.068),blue,.028)
        for a in sides:
            p.box((s*2.011,y+a*.249,4.547),(.783,.075,.075),led)
    p.drum((s*2.717,0,4.166),.093,4.51,wire,8,front)
    p.box((s*3.809,0,.108),(.092,3.123,.085),led)
p.box((0,1.568,4.064),(2.481,.893,.222),blue,.051)
for j in [-1,0,1]:
    p.box((j*.632,1.568,4.212),(.459,.515,.108),ice,.036)
    p.box((j*.632,1.568,4.279),(.35,.4,.065),led)
vault=p.finish()
# Route-specific redundant jumper. The connector is physically centered
# on the join between the two bays and exposed on both sides.
p=Part('Jumper')
for s in sides:
    x=s*3.97
    p.box((x,0,-2.246),(.583,1.326,1.37),oxide,.116)
    p.box((x+s*.297,0,-2.246),(.12,1.184,1.164),orange,.038)
    p.box((x+s*.38,0,-2.246),(.088,.901,.982),graph)
    for z,m in [(-2.633,copper),(-2.283,blue),(-1.939,copper)]:
        p.line([(s*3.563,-.979,z),(x,-.772,z),(x+s*.473,-.373,z),(x+s*.473,.376,z),(x,.776,z),(s*3.56,.983,z)],.079,m,8)
    for z in [-1.707,-2.789]:p.box((x+s*.391,0,z),(.078,.677,.091),led)
jumper=p.finish()

def import_mesh(name):
    with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (a,b):
        b.meshes=[next(x for x in a.meshes if x==name+' | geometry')]
    return b.meshes[0]
# In First Light the masts stand on the fixed cassette tops. Re-route
# those antennae to the end cap to clear the payload transfer envelope.
tail=import_mesh('Aft')
bm=bmesh.new();bm.from_mesh(tail)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.y<55.61 and v.co.z>3.14],context='VERTS')
bm.to_mesh(tail);bm.free();tail.update()
tail.name='Stern | geometry'
stern=obj('Stern',tail)
p=Part('Receiver')
for x in [-1.117,1.117]:
    p.drum((x,57.862,2.992),.438,.71,steel,16)
    p.drum((x,57.862,3.36),.417,.164,white,16)
    p.drum((x,57.862,4.471),.045,2.267,silver,8)
    p.drum((x,57.862,5.67),.078,.189,led,10)
    for s in sides:p.tube((x+s*.47,57.862,2.974),(x,57.862,3.936),.057,oxide)
for y,h in [(6.713,1.44),(55.518,1.014)]:
    p.box((0,y,-2.588),(6.47,h,1.508),steel,.178)
    p.box((0,y,-1.846),(6.092,h,.245),oxide,.051)
    for s in sides:
        sidepost=y+(.419 if y>30 else -.437)
        p.tube((s*2.441,sidepost,.618),(s*3.418,sidepost,-2.371),.204,steel)
        p.box((s*3.204,y,-1.81),(.741,h+.055,.673),orange,.061)
receiver=p.finish()
tug,lock=transfer_tug()
def shade_parts(parts,radius):
    # Each AO bake uses only parts sharing its rigid transform, so a pod
    # cannot leave a black patch on the exposed rails when it lifts away.
    from mathutils.bvhtree import BVHTree
    from array import array
    points=[];faces=[]
    for ob in parts:
        n=len(points)
        points.extend(v.co.copy() for v in ob.data.vertices)
        faces.extend(tuple(n+i for i in f.vertices) for f in ob.data.polygons)
    bvh=BVHTree.FromPolygons(points,faces)
    samples=21
    hemisphere=[]
    for i in range(samples):
        r=sqrt((i+.35)/samples);a=i*pi*(3-sqrt(5))
        hemisphere.append(V((r*cos(a),r*sin(a),sqrt(1-r*r))))
    for ob in parts:
        mesh=ob.data
        attr=mesh.color_attributes.new(name='Occlusion',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color=attr
        vals=array('f')
        for v in mesh.vertices:
            normal=v.normal.copy()
            if normal.length<.01:normal=V(up)
            pose=V(up).rotation_difference(normal)
            ray=v.co+normal*.004
            hit=0.
            for d in hemisphere:
                *_,dist=bvh.ray_cast(ray,pose@d,radius)
                if dist is not None:hit+=(1-dist/radius)**.756
            r=max(.153,1.-hit/samples)
            vals.extend((r,r,r,1))
        attr.data.foreach_set('color',vals)
        mesh.update()
        print('BAKED',ob.name,len(mesh.vertices),flush=True)
for parts,radius in [([tug,lock],.467),([spine],1.264),([stack],.459),([vault],.46),([module],.852),([jumper],.56),([receiver],.866)]:
    shade_parts(parts,radius)
export('keel')
# Build the independent, editable assembly rehearsal. The web game
# instances the same geometry using the player's own placement plan.
collection('02   /   Installation study')
def clone(part,name,where):
    return obj(name,part.data,None,where)
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (a,b):
    b.objects=[x for x in a.objects if x.startswith(('Armor','Crown','Port','Airlock','Lamp','Array','Drum','Radiator','FinTip'))]
for o in b.objects:
    groups['02   /   Installation study'].objects.link(o)
    o.animation_data_clear()
    if o.name.startswith(('Array','Drum','Radiator','FinTip')):
        i=(int(o.name[-2:])-1)
        k=i//2
        if 'FinTip' not in o.name:o.location.y=10.09+7*k
        o.rotation_mode='XYZ'
        if o.name.startswith(('Array','Drum')):o.rotation_euler=(0,.14*(-1 if i%2 else 1),pi if i%2 else 0)
        else:o.rotation_euler=(0,0,0)
        if k in [2,4]:o.hide_render=True;o.hide_set(True)
for k in range(7):
    y=10.09+7*k
    label='Bay %02d / '%(k+1)
    beam=spine if k==0 else clone(spine,label+'truss',(0,y,0))
    beam.location.y=y
    if k==4:continue
    platform=obj(label+'grapple point',None,None,(0,y,0))
    unit=module if k==0 else clone(module,label+'container',(0,0,0))
    unit.parent=platform
    a=stack if k%2==0 else vault
    equip=a if k in [0,1] else clone(a,label+'hardware',(0,0,0))
    equip.parent=platform
    if k==2:
        carriage=obj('Tug / hard capture',None,platform,(0,-.54,4.228))
        tug.parent=lock.parent=carriage
        for f,a in [(1,0),(131,0),(144,.303),(180,.303)]:
            lock.rotation_euler.z=a
            lock.keyframe_insert('rotation_euler',frame=f)
        for f,a in [(1,0),(144,0),(158,.878),(180,27.5)]:
            carriage.location.z=4.228+a
            carriage.keyframe_insert('location',frame=f)
        for f,h in [(1,12.87),(46,8.092),(112,.351),(134,0),(180,0)]:
            platform.location.z=h;platform.keyframe_insert('location',frame=f)
jumper.location.y=20.59
collection('03   /   Camera and lighting')
cam=obj('Inspection',bpy.data.cameras.new('Detail'))
cam.data.lens=52;cam.data.clip_start=.1;cam.data.clip_end=800
for f,eye,target in [(1,(-41,0,27),(0,25,2.44)),(63,(-21,14,18),(0,24,3.81)),(124,(-13.77,20.5,6.82),(0,24,1.174)),(180,(-45.11,-5.413,26.14),(0,30,0))]:
    cam.location=eye
    cam.rotation_euler=(V(target)-V(eye)).to_track_quat('-Z','Y').to_euler()
    cam.keyframe_insert('location',frame=f);cam.keyframe_insert('rotation_euler',frame=f)
scene.camera=cam
macro=obj('Tug / inspection',bpy.data.cameras.new('Lock and guidance'),carriage,(-5.846,-3.045,4.024))
macro.data.lens=39;macro.data.clip_start=.049
macro.rotation_euler=(V((.028,0,.204))-macro.location).to_track_quat('-Z','Y').to_euler()
scene.timeline_markers.new('TUG | on station',frame=1).camera=cam
scene.timeline_markers.new('TUG | capture',frame=39).camera=macro
scene.timeline_markers.new('TUG | seat',frame=78).camera=cam
for name,loc,energy,col in [('Sun',(34,11,24),8.938,(1,.66,.379)),('Earth',(-24,14,-22),1.332,(.27,.56,1)),('Fill',(-31,-12,21),2.434,(.94,.887,.736))]:
    ob=obj(name,bpy.data.lights.new(name,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=energy;ob.data.color=col;ob.data.angle=.04
scene.world=bpy.data.worlds.new('Blue hour')
scene.world.color=(.012,.019,.033)
scene.frame_start=1;scene.frame_end=180;scene.frame_set(47)
scene.render.engine='CYCLES';scene.cycles.samples=36;scene.cycles.use_denoising=True
scene.render.fps=24;scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//renders/Berth_####'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Shipyard.blend'),compress=True)
