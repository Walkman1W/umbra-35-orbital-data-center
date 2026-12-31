"""Flight station / roll-out wing / authoring in metres, Blender -Y axis.
No changes to current files in the interactive Blender instance.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
collection('01   /   Blanket and end caps')
studio=ROOT/'outputs'/'Studio'
span=18.2
core=.188
thickness=.00443
full=sqrt(core**2+thickness*span/pi)
lead=.94
face=3.185
root=(4.97,7.04,-.816)
jet=mat('DLC | aperture','12151d',.65,.334)
dark=mat('Weave | toray','252831',.384,.358)
silicon=mat('silicon | ultramarine','1a2e68',.258,.285)
wound=mat('wound | ultramarine','14235f',.258,.263)
ni=mat('Nickel | milled','cecfd0',.885,.213)
al=mat('Titanium | satin','9c9da1',.85,.296)
ash=mat('Oxide | anodized','3b3b40',.675,.355)
brass=mat('bronze | machined','da8534',.866,.251)
shunt=mat('bronze | enamel wire','e2872d',.852,.252)
race=mat('Ferric | orange oxide','ca410a',.704,.292)
tip=mat('Marker | tip','96ebff',.18,.12,4)
ivory=mat('Ceramic | macor','e9e1cd',.226,.29)
film=mat('Kapton | tabs','ff9c21',.7,.26)
ring=mat('Nickel | grooved','818281',.77,.236)
def wheel(p,r,y,h,m,n=64,b=.002):
    p.drum((0,y,0),r,h,m,n,front,b)
def annulus(p,a,b,y,d,m,n=72,c=.001):
    # Profile dimension is positive outboard. Normals on both inside and outside.
    ya=-y-d/2;yb=ya+d
    c=min(c,(yb-ya)*.45,(b-a)*.45)
    p.lathe((0,0,0),[(ya+c,a),(ya,a+c),(ya,b-c),(ya+c,b),(yb-c,b),(yb,b-c),(yb,a+c),(yb-c,a),(ya+c,a)],m,n,front,False,smooth=False)
def position(radius,a,y):return V((radius*sin(a),y,radius*cos(a)))
def radial(p,r,a,y,size,m,b=0):
    p.box(position(r,a,y),size,m,b,M.Rotation(a,3,'Y'))
def bolt(p,point,r,d=front,metal=ni):
    q=V(point);axis=V(d).normalized()
    p.drum(q,r*1.27,.21*r,jet,12,d)
    p.drum(q+axis*(.28*r),r,.39*r,metal,12,d,.0008)
    p.drum(q+axis*(.53*r),.503*r,.13*r,dark,6,d)
def rivet(p,rad,a,y,r):bolt(p,position(rad,a,y),r)
# Fixed hinges and the non-active leader (the drum in FirstLight is the
# root drive, centred at x=.181). The flexible stock starts past this.
p=Part('Yoke')
p.box((.586,0,.015),(.625,5.945,.025),graph)
p.box((.561,0,.02),(.518,5.844,.026),dark)
p.drum((.503,0,-.012),.075,6.218,ash,12,front)
p.box((.802,0,.026),(.151,6.018,.059),al,.011)
p.box((.898,0,.00332),(.084,6.025,.004),dark)
for j in range(15):
    x=.55
    y=(j-7)*.397
    p.box((x,y,.039),(.337,.048,.015),ash,.004)
    p.box((x+.092,y,.047),(.173,.031,.009),al)
    p.box((.78,y,.06),(.095,.074,.023),film)
    p.drum((.78,y,.074),.016,.007,jet,6)
for s in sides:
    p.box((.524,s*3.056,.072),(.419,.239,.182),graph,.033)
    p.box((.711,s*3.062,.081),(.219,.22,.164),al,.016)
    p.box((.82,s*3.074,.066),(.106,.197,.118),jet,.012)
    p.box((.807,s*3.077,.067),(.102,.172,.048),gold)
    p.box((.888,s*3.086,.066),(.119,.179,.084),ash,.014)
    p.box((.894,s*3.086,.039),(.099,.165,.065),al,.01)
    p.tube((.336,s*2.465,.041),(.611,s*3.027,.05),.037,steel,10)
    p.box((.542,s*3.062,.173),(.211,.17,.026),ivory,.009)
    for a in [0,.128]:
        bolt(p,(.478+a,s*3.06,.188),.018,up)
    for z in [.057,.113]:
        p.line([(.31,s*3.198,z),(.412,s*3.233,z),(.582,s*3.203,z),(.616,s*3.113,z)],.012,brass,8)
yoke=p.finish()

# A constant material width slit tape. At the roll the section is flattened.
# The stock measures 165 mm around, regardless of curvature.
def profile(t):
    t=max(0,min(1,t))
    beta=.00001+2.91*(3-2*t)*t*t
    w=.0825/beta
    return [(w*sin(a*beta),w*(1-cos(a*beta))) for a in [j/7-1 for j in range(15)]]
p=Part('Blanket')
p.box((span/2,0,0),(span,6,.0037),silicon)
for s in sides:
    p.box((span/2,s*3.042,.0012),(span,.084,.0019),jet)
    p.box((span/2,s*2.995,.0021),(span,.008,.0013),brass)
    stations=[0,.325,.92,span-1,span-.46,span-.265,span-.151,span-.081,span-.027,span]
    rings=[]
    for x in stations:
        curve=profile((span-x)/.46)
        strip=[V((x,s*3.09+y,.003+z)) for y,z in curve]+[V((x,s*3.09+y,.004+z)) for y,z in reversed(curve)]
        rings.append(strip)
    p.skin(rings,dark,True,True)
sheet=p.finish()
# The packet envelope has constant TOP tangent. The physical stack shrinks
# radially while material runs over the moving outer cylinder.
p=Part('Packet')
wheel(p,1,0,6,wound,88,0)
for s in sides:
    p.drum((0,s*3.091,0),1,.182,dark,56,front)
    p.drum((0,s*3.006,0),1.001,.013,brass,48,front)
packet=p.finish()
# Distant drum shells are a single batch, one per end.
p=Part('Scout')
wheel(p,.265,-.032,.062,al,16,0)
wheel(p,.224,-.066,.015,jet,16,0)
wheel(p,.181,-.083,.033,brass,12,0)
wheel(p,.143,-.098,.025,race,16,0)
wheel(p,.074,-.117,.036,graph,6,0)
p.box((0,-.112,.108),(.014,.004,.063),ivory)
p.box((0,-.046,.263),(.044,.073,.037),tip)
scout=p.finish()
# Fixed magnesium cover. Negative Y faces the approach camera.
p=Part('Carrier')
wheel(p,.256,-.01,.018,jet,64)
annulus(p,.199,.278,-.031,.046,al,96,.004)
annulus(p,.196,.277,-.042,.025,jet,96,.003)
annulus(p,.208,.276,-.062,.043,al,96,.008)
annulus(p,.208,.267,-.086,.022,ring,96,.003)
annulus(p,.211,.261,-.097,.012,ni,112,.002)
annulus(p,.124,.209,-.026,.017,dark,80)
annulus(p,.127,.144,-.059,.066,ash,72)
annulus(p,.128,.143,-.097,.016,jet,72)
annulus(p,.205,.211,-.093,.026,ash,96)
annulus(p,.266,.276,-.068,.016,ni,96)
for j in range(11):
    r=.212+.00464*j
    annulus(p,r,r+.00175,-.1033,.00106,ring,96,.00022)
for j in range(8):
    a=tau*j/8
    radial(p,.176,a,-.061,(.029,.067,.088),jet,.005)
    radial(p,.174,a,-.094,(.042,.024,.079),dark,.003)
    if j%2:
        radial(p,.178,a,-.108,(.036,.008,.063),ivory,.0015)
        rivet(p,.192,a,-.113,.0089)
    rivet(p,.24,a,-.106,.0108)
    radial(p,.272,a,-.036,(.047,.061,.019),film,.003)
    radial(p,.281,a,-.036,(.009,.064,.007),brass,.001)
    for i in [1,2]:
        rivet(p,.218,a+i*tau/24,-.103,.0039)
# Each of eight copper windings follows a bent toroidal core.
p.ring(0,-.058,0,.174,.021,jet,96,front)
for j in range(8):
    a=(j+.5)*tau/8
    N=14
    rows=[]
    for i in range(N*11+1):
        ang=a+(i/(N*11)-.5)*.565
        v=tau*i/11
        rad=.174+.0223*cos(v)
        y=-.061-.0223*sin(v)
        q=position(rad,ang,y)
        A=position(cos(v),ang,-sin(v))
        B=V((cos(ang),0,-sin(ang)))
        rows.append([q+.00343*(cos(tau*k/5)*B+sin(tau*k/5)*A) for k in range(5)])
    p.skin(rows,brass if j%3==0 else shunt,True,True)
p.box((0,-.066,.271),(.048,.112,.041),ash,.006)
p.box((0,-.11,.279),(.043,.032,.03),ni,.004)
p.box((0,-.126,.279),(.036,.012,.022),jet,.003)
p.box((0,-.134,.279),(.022,.011,.014),tip,.002)
p.box((0,-.089,.298),(.039,.039,.018),ash,.003)
p.box((0,-.097,.306),(.024,.025,.011),tip,.002)
carrier=p.finish()
p=Part('Rotor')
wheel(p,.12,-.065,.088,ash,72,.004)
annulus(p,.073,.122,-.101,.031,race,88,.002)
annulus(p,.119,.124,-.097,.027,brass,80)
annulus(p,.043,.078,-.117,.049,dark,60,.004)
annulus(p,.041,.067,-.142,.019,al,6,.002)
annulus(p,.039,.062,-.149,.007,jet,6,.002)
wheel(p,.048,-.111,.006,jet,12,.001)
for j in range(8):
    r=.078+.0055*j
    annulus(p,r,r+.0011,-.1167,.00077,brass,64,.00033)
for j in range(6):rivet(p,.099,tau*(j+.5)/6,-.118,.0088)
p.box((0,-.118,.097),(.008,.003,.04),ivory,.0005)
p.box((0,-.121,.097),(.003,.004,.04),white,.0005)
rotor=p.finish()
export('mandrel')

# The game generates these bus lines procedurally from true distance. This
# is the matching, editable Cycles material, with the near wing's payout
# and remaining radius animated on the same keys as its physical geometry.
def pose(u):
    f=min(1,max(0,u))
    x=span*f
    radius=sqrt(core**2+(span-x)*thickness/pi)
    angle=2*x/(full+radius)
    return x,radius,angle
def curve(f,j):
    t=min(1,max(0,(f-1)/479*1.56-j*.092))
    return t*t*(3-2*t)
def array_mat(mat,index,flat):
    nd=mat.node_tree.nodes;ln=mat.node_tree.links
    bs=nd.get('Principled BSDF')
    def unit(name,inputs=[]):
        a=nd.new('ShaderNode'+name)
        for key,value in inputs:
            if isinstance(value,(float,int,tuple)):a.inputs[key].default_value=value
            else:ln.new(value,a.inputs[key])
        return a
    def calc(k,*items):
        n=unit('Math',list(enumerate(items)));n.operation=k;return n.outputs[0]
    def val(label):
        n=unit('Value')
        n.label=label;return n.outputs[0]
    terms=unit('SeparateXYZ',[(0,unit('TexCoord').outputs['Object'])])
    x,y,z=terms.outputs
    dist=val('Payout / m')
    radius=val('Effective radius')
    for f in range(1,481):
        s,r,a=pose(curve(f,index))
        for key,value in [(dist,s),(radius,r)]:
            key.default_value=value
            key.keyframe_insert('default_value',frame=f)
    if flat:u=calc('MULTIPLY',x,calc('MULTIPLY',dist,1/span))
    else:u=calc('ADD',dist,calc('MULTIPLY',radius,calc('ARCTAN2',x,z)))
    def band(v,k,w):
        step=calc('FRACT',calc('MULTIPLY',v,k))
        return calc('LESS_THAN',step,w)
    coarse=calc('MAXIMUM',band(u,3.956,.015),band(y,4,.014))
    lines=calc('MAXIMUM',coarse,calc('MULTIPLY',band(y,48,.052),.214))
    stripe=unit('MixRGB',[(0,lines),(1,(.007,.026,.119,1)),(2,(.36,.295,.225,1))])
    ln.new(stripe.outputs[0],bs.inputs['Base Color'])
    bs.inputs['Metallic'].default_value=.42;bs.inputs['Roughness'].default_value=.26
    # Arrange a readable shader tree for editing.
    levels={}
    def arrange(n,l=0):
        if n in levels and levels[n]>=l:return
        levels[n]=l
        for item in n.inputs:
            for wire in item.links:arrange(wire.from_node,l+1)
    arrange(nd.get('Material Output'))
    rows={}
    for n,l in levels.items():
        row=rows.get(l,0);rows[l]=row+1
        n.location=(405-237*l,244-row*314)
collection('02   /   Station')
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,dst):
    dst.objects=[name for name in src.objects if name.startswith(('Armor','Crown','Port','Airlock','Lamp','Aft','Cassette','Drum','Radiator','FinTip'))]
for ob in dst.objects:
    groups['02   /   Station'].objects.link(ob)
    ob.animation_data_clear()
    ob.rotation_mode='XYZ'
    if ob.name.startswith(('Drum','Radiator','FinTip')):ob.rotation_euler=(0,0,0)
    if ob.name.startswith('FinTip'):ob.location=(0,0,-2.5)
# The high detail master and lower poly replicas share the same travel.
collection('03   /   Wing sets')
def key(obj,path,f):obj.keyframe_insert(path,frame=f)
def make_set(j,side):
    n=2*j+(1 if side>0 else 2)
    id='%02d'%n
    root=(side*4.97,7.04+j*7.48,-.816)
    pivot=obj('Trim '+id,None,None,root)
    pivot.rotation_mode='QUATERNION'
    hinge=bpy.data.objects['Drum'+id]
    hinge.parent=pivot;hinge.location=(0,0,0)
    def child(proto,r=0):
        a=proto if n==1 else obj(proto.name+' / '+id,proto.data)
        a.parent=pivot
        return a
    y=child(yoke)
    pv=child(sheet);pv.location=(lead,0,0)
    cover=child(packet)
    if n%2==1:
        for k,(material,item) in enumerate([(silicon,pv),(wound,cover)]):
            variant=material.copy()
            variant.name=('Flat' if k==0 else 'Coil')+' · '+id
            array_mat(variant,j,k==0)
            item.material_slots[0].link='OBJECT';item.material_slots[0].material=variant
            shared.append(variant)
    else:
        for k,item in enumerate([pv,cover]):
            item.material_slots[0].link='OBJECT';item.material_slots[0].material=shared[2*j+k]
    spindle=obj('Axis '+id,None,pivot)
    cover.parent=spindle
    caps=[]
    for sign in sides:
        end=obj('End '+id+(' F' if sign<0 else ' A'),None,spindle,(0,sign*face,0))
        if sign>0:end.rotation_euler.z=pi
        if n in [1,2]:
            for proto in [carrier,rotor]:
                q=proto if sign<0 and n==1 else obj(proto.name+(' port' if n==2 else '')+(' aft' if sign>0 else ''),proto.data)
                q.parent=end
                if proto==rotor:caps.append((q,sign))
        else:
            q=scout if n==3 and sign<0 else obj('Arc '+id+str(sign),scout.data)
            q.parent=end;caps.append((q,sign))
    for f in range(1,481):
        x,r,a=pose(curve(f,j))
        spindle.location=(lead+x,0,-r)
        pv.scale=(max(.000001,x/span),1,1)
        cover.scale=(r,1,r)
        trim=math.radians(-9.16 if side>0 else 10.71)
        pivot.rotation_quaternion=(M.Rotation(trim,3,'Y')@R(0 if side>0 else pi)).to_quaternion()
        if f==1:key(pivot,'rotation_quaternion',f)
        key(spindle,'location',f);key(pv,'scale',f);key(cover,'scale',f)
        for c,sign in caps:
            c.rotation_euler.y=sign*a
            key(c,'rotation_euler',f)
    return spindle,pivot
shared=[]
for j in range(7):
    for s in [1,-1]:
        shaft,axis=make_set(j,s)
        if j==0 and s==-1:master=shaft;leadwing=axis
collection('04   /   Daybreak inspection')
def cam(name,parent,xyz,look,lens):
    o=obj(name,bpy.data.cameras.new(name),parent,xyz)
    o.data.lens=lens;o.data.clip_start=.004;o.data.clip_end=360
    o.rotation_euler=(V(look)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
hero=cam('01 | Roll',master,(.995,4.28,.39),(-.047,2.363,-.167),32.2)
lock=cam('02 | Witness',master,(.172,4.392,.073),(.004,3.251,.019),36)
boom=cam('03 | Tape',master,(-1.243,3.577,.568),(-.253,2.887,.073),32.6)
overview=cam('04 | Station',None,(-37,-32,23),(-2,22,.371),37)
clear=cam('05 | Shuttle',master,(2.023,5.147,1.654),(-.561,1.747,-.341),29)
sight=cam('06 | Outer edge',master,(1.097,4.048,.654),(-.308,2.332,-.257),30.5)
for frame,desc,camera in [(1,'Release',clear),(83,'Spin',lock),(135,'Collector',hero),(201,'Tape',boom),(250,'Outboard',sight),(307,'Lock',hero),(382,'Full span',overview)]:
    scene.timeline_markers.new(desc,frame=frame).camera=camera
scene.camera=hero
for name,loc,energy,col in [('Sun',(-12,31,6),6.27,(1,.573,.24)),('Sky',(7,-23,5),1.157,(.513,.619,1)),('Cloud',(7,-6,-21),.911,(.312,.535,.941))]:
    ob=obj(name,bpy.data.lights.new(name,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=energy;ob.data.color=col;ob.data.angle=.018
for name,xyz,energy,d,col in [('Rim',(-1,4.97,.21),38,.97,(1,.586,.238)),('Bounce',(1.616,4.82,-.75),12,1.828,(.459,.723,1)),('Strip',(.096,4.16,2.77),35,1.925,(1,.85,.7))]:
    o=obj(name,bpy.data.lights.new(name,'AREA'),master,xyz)
    o.rotation_euler=(V((0,face,0))-V(xyz)).to_track_quat('-Z','Y').to_euler()
    o.data.energy=energy;o.data.shape='RECTANGLE';o.data.size=d;o.data.size_y=.18;o.data.color=col
scene.world=bpy.data.worlds.new('Shadow side')
scene.world.color=(.014,.024,.046)
scene.frame_start=1;scene.frame_end=480;scene.frame_set(173)
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.render.fps=24;scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//renders/Mandrel_####'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Mandrel.blend'),compress=True)
print('WINGS BUILT',flush=True)
