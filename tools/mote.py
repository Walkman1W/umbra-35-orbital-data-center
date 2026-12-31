"""UMBRA 35 / Mote. Authored in Blender metres, +Z up and -Y forward.
Run blender --background --factory-startup --python-exit-code 1 --python tools/mote.py
The neutral .glb records hard capture. Each claw rotates around its own pin.
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from u35_parts import *
from mathutils.bvhtree import BVHTree
from array import array

collection('01   /   Mote and universal service coupler')
shell=mat('Ceramic | Pallas','e1e0da',.29,.359)
chalk=mat('Ceramic | cool grey','b7bdc5',.333,.329)
enamel=mat('Rescue | vermilion enamel','b33216',.31,.328)
red=mat('Rojo | enamel trim','db421f',.298,.33)
dark=mat('Anodized | graphite','313236',.644,.38)
rubber=mat('Viton','101522',.182,.488)
rim=mat('Unpainted | fine Ti','c4b9aa',.82,.246)
steel2=mat('Steel | nozzle','6c6864',.83,.417)
niobium=mat('Bell | graphite','24232b',.78,.359)
black=mat('Inconel | throat','08080c',.63,.64)
indigo=mat('Multilayer | inner','17173c',.59,.141)
blue=mat('Optical | dielectric','352375',.727,.12)
bright=mat('Dock amber | strip','ff9a29',.21,.238,6.)
work=mat('Work light | EVA','ffe0ac',.135,.153,4.17)
eye=mat('Marker | pilot','17aaff',.14,.21,4.1)
dot=mat('Marker | contact','49e8bc',.14,.23,2.7)
Rx=lambda a:M.Rotation(a,3,'X')
Ry=lambda a:M.Rotation(a,3,'Y')
def bolt(p,xyz,d=up,r=.009):
    p.drum(xyz,r*1.4,.0024,graph,10,d)
    p.drum(V(xyz)+V(d)*.002,r,.0058,silver,6,d)
    if r>=.009:p.drum(V(xyz)+V(d)*.0051,r*.49,.0015,night,6,d)
def rail(p,start,end,r=.006):
    p.tube(start,end,r,rim,10)
    for v in [start,end]:
        p.tube(V(v)-V((0,0,.019)),v,r*1.22,steel,8)
        p.drum(V(v)-V((0,0,.017)),r*1.96,.006,graph,10)
def hardline(p,a,b,n,r,h,m):
    for i in range(n):
        x=V(a).lerp(V(b),i/max(1,n-1))
        p.drum(x,r,h,m,6)
def box_arc(p,z,r,sz,m,angles,b=.0):
    for a in angles:p.box((r*cos(a),r*sin(a),z),sz,m,b,R(a))
def radial(a,r,z,ymin=-.492):
    return V((r*cos(a),max(ymin,r*sin(a)),z))
def fairing(p,profile,start,end,m,n=1,ymin=-.492):
    # A closed segment of a thick shell, leaving true gaps for the black seals.
    arcs=[start+(end-start)*k/n for k in range(n+1)]
    rings=[[radial(a,r,z,ymin=min(ymin,-.346)) for a in arcs] for z,r in profile]
    offset=len(p.v)
    p.skin(rings,m,False,False,False)
    width=n+1
    last=offset+width*(len(rings)-1)
    for j in range(n):
        p.face([last+j,last+j+1,offset+j+1,offset+j],m)
    p.face([offset+j*width for j in range(len(rings))],m)
    p.face([offset+n+j*width for j in reversed(range(len(rings)))],m)
def tank(p,x,y,z,a,length,r):
    rings=[]
    for k in range(12):
        cx=-length*.5+length*k/11
        ring=[]
        for j in range(22):
            b=j*tau/22
            s=r*rng.uniform(.909,1.1)
            ring.append(V((x,y,z))+R(a)@V((cx,cos(b)*s,sin(b)*s)))
        rings.append(ring)
    p.skin(rings,gold,True,False,True,True)
    for u in (-.414,.045,.419):
        loc=V((x,y,z))+R(a)@V((length*u,0,0))
        p.drum(loc,r*1.086,.012,rim,16,(cos(a),sin(a),0))
    p.drum((x,y,z),r*.8,length*1.15,copper,16,(cos(a),sin(a),0))

def body():
    p=Part('Mote')
    # Composite pressure housing, lower service pan and raised upper armour.
    sections=16
    base=[(-.316,.387),(-.283,.463),(-.205,.557),(-.132,.593),
          (.13,.594),(.207,.564),(.255,.504),(.292,.318),(.307,.263)]
    p.skin([[radial((j+.5)*tau/sections,r,z,-.464) for j in range(sections)] for z,r in base],graph)
    for k in range(sections):
        a=k*tau/sections
        lo=a-pi/sections+.003;hi=a+pi/sections-.003
        # Ceramic top tiles. MLI covers are visible through four interruptions.
        if k in (2,6,10,14):
            fairing(p,[(.151,.588),(.199,.596),(.241,.54),(.271,.503),(.239,.486),(.145,.539)],lo,hi,chalk)
            fairing(p,[(.211,.334),(.304,.356),(.32,.325),(.326,.215),(.274,.214)],lo,hi,shell)
            x,y=.419*cos(a),.419*sin(a)
            tank(p,x,y,.222,a+pi/2,.159,.077)
            p.box((x,y,.305),(.185,.024,.017),rim,.003,R(a)@Ry(.182))
            for r,z in [(.337,.331),(.492,.302)]:
                p.box((r*cos(a),r*sin(a),z-.012),(.044,.045,.017),dark,.004,R(a))
                bolt(p,(r*cos(a),r*sin(a),z))
        else:
            fairing(p,[(.116,.59),(.141,.606),(.19,.605),(.246,.54),(.311,.381),(.33,.282),(.33,.217),(.298,.19),(.276,.244),(.208,.466),(.127,.56)],lo,hi,shell if k%3 else white)
            if k!=12:
                box_arc(p,.323,.304,(.054,.081,.011),dark,[a],.002)
                box_arc(p,.33,.304,(.043,.065,.006),steel,[a],.002)
                for s in sides:
                    loc=R(a)@V((.304,s*.024,.335));p.bolt(loc,.005,graph,up)
        if k not in (11,12,13):
            fairing(p,[(-.218,.54),(-.167,.603),(-.122,.617),(.096,.619),(.127,.61),(.129,.589),(.096,.561),(-.189,.509)],lo,hi,enamel if k%2 else red)
            if k in (1,4,7,9,10,14,15):
                p.box(R(a)@V((.609,0,-.022)),(.034,.183,.204),night,.011,R(a))
                for j in range(7):
                    q=(j-3)*.024
                    p.box(R(a)@V((.63,q,-.022)),(.022,.008,.183),dark,.002,R(a))
            else:
                for z in [-.122,.102]:
                    for b in [a-.142,a+.142]:
                        p.bolt(radial(b,.608,z),.009,rim,(cos(b),sin(b),0))
        if k!=12:
            fairing(p,[(-.341,.309),(-.319,.435),(-.286,.482),(-.18,.588),(-.151,.581),(-.245,.441),(-.314,.299)],lo,hi,shell if k%2 else chalk)
        if k%2:
            rad=.528
            v,w=[R(a)@V((rad,s*.068,.269)) for s in sides]
            rail(p,v,w,.0086)
        elif k not in (2,6,10,14):
            for t in [-.11,.11]:
                q=R(a)@V((.467,t*.31,.285))
                bolt(p,q,up,.0066)
    # Flush bolted top cover with a locking collar, bottom battery latches.
    for z,r,h,m,n in [(.319,.249,.034,night,32),(.337,.218,.016,silver,48),
                     (.351,.211,.021,dark,48),(.362,.194,.01,rim,48),
                     (.371,.179,.011,graph,48),(.374,.155,.019,chalk,16),
                     (-.328,.361,.042,steel,16),(-.349,.326,.033,night,32),
                     (-.362,.283,.034,silver,24),(-.382,.212,.021,graph,24)]:
        p.drum((0,0,z),r,h,m,n,up,.003)
    for j in range(12):
        a=tau*j/12
        box_arc(p,.356,.206,(.028,.043,.022),steel,[a],.003)
        bolt(p,radial(a,.202,.37),up,.0067)
    p.box((0,0,.385),(.184,.173,.014),steel,.013)
    p.box((0,-.019,.394),(.086,.047,.006),graph,.006)
    p.box((0,-.022,.398),(.058,.012,.01),chalk,.003)
    # Front optical bridge, pincer pivots, wide-angle work lights.
    p.box((0,-.455,-.051),(.712,.129,.443),dark,.048)
    p.box((0,-.515,-.041),(.62,.042,.394),rubber,.024)
    for s in sides:
        p.box((s*.337,-.426,-.019),(.108,.151,.35),enamel,.023)
        p.box((s*.327,-.498,.046),(.036,.055,.196),rim,.009)
        p.box((s*.315,-.519,-.17),(.136,.127,.179),steel2,.019)
        p.box((s*.315,-.557,-.177),(.119,.083,.125),night,.014)
        p.drum((s*.315,-.562,-.176),.051,.151,rim,20,up,.006)
        for z in (-.256,-.102):bolt(p,(s*.315,-.562,z))
        x=s*.254
        for y,d,m in [(-.527,.122,dark),(-.561,.112,rim),(-.575,.099,graph),(-.583,.089,steel)]:
            p.box((x,y,.037),(d,.043,d),m,.009)
        p.drum((x,-.608,.037),.044,.023,rim,20,front,.003)
        p.drum((x,-.621,.037),.036,.006,work,24,front,.002)
        for j in range(4):
            a=(j+.5)*pi/2
            p.bolt((x+.058*cos(a),-.609,.037+.058*sin(a)),.005,night)
        for y,z in [(-.542,.106),(-.541,-.224)]:
            bolt(p,(s*.186,y,z),front,.013)
    p.box((0,-.496,.187),(.192,.045,.047),graph,.007)
    p.box((0,-.519,.19),(.071,.018,.014),eye,.003)
    # Main objective housing. A separate shader renders the convex lens.
    cy=-.043
    for y,r,h,m in [(-.526,.224,.069,steel2),(-.558,.211,.025,night),(-.573,.205,.022,rim),
                    (-.587,.197,.018,dark),(-.594,.173,.032,niobium),(-.613,.165,.014,rim),
                    (-.629,.153,.021,black),(-.635,.143,.013,blue),(-.643,.138,.014,indigo)]:
        p.drum((0,y,cy),r,h,m,56,front,.0035)
    p.ring(0,-.653,cy,.14,.006,graph,56,front)
    for j in range(12):
        a=j*tau/12
        bolt(p,(.187*cos(a),-.596,cy+.187*sin(a)),front,.0064)
    for j in range(9):
        a=1.552+j*.0835
        p.box((.212*cos(a),-.576,cy+.212*sin(a)),(.009,.009,.012),bright,.001,Ry(-a))
    return p

def bell(p,c,d,s=1.):
    v=V(d).normalized()
    p.drum(c,.038*s,.044*s,dark,12,v,.002)
    p.lathe(c,[(a*s,b*s) for a,b in [(.009,.029),(.024,.034),(.066,.049),(.089,.056),(.096,.054),(.096,.05),(.021,.022)]],niobium,22,v,False)
    p.drum(V(c)+.023*s*v,.023*s,.003*s,black,16,v)
    p.ring(*(V(c)+v*.094*s),.055*s,.0033*s,copper,22,v)

def packs(p):
    # Detachable attitude packs. Opposed jets permit translation and torque.
    for s in sides:
        x=.754*s
        p.box((.593*s,0,.008),(.188,.18,.197),graph,.024)
        p.box((.646*s,.002,.001),(.122,.195,.211),steel,.019)
        for v in sides:
            p.box((.65*s,v*.102,0),(.121,.016,.096),enamel,.005)
            p.tube((.601*s,v*.128,-.065),(.748*s,v*.094,.003),.009,copper,8)
        profile=[(-.15,.036),(-.14,.069),(-.126,.083),(-.101,.099),(-.077,.109),
                 (.081,.109),(.106,.101),(.124,.09),(.138,.062),(.148,.033)]
        p.lathe((x,0,.033),profile,silver,28,ax)
        for dx in [-.081,.067]:
            p.drum((x+dx,0,.033),.115,.035,rubber,32,ax,.004)
            p.drum((x+dx,0,.033),.116,.019,dark,32,ax)
            p.box((x+dx,-.109,.024),(.031,.035,.055),graph,.006)
        p.drum((x,-.115,.031),.018,.187,rim,10,ax,.004)
        p.drum((x,-.115,.031),.019,.124,silver,10,ax)
        p.drum((s*.888,0,.034),.067,.014,copper,24,ax)
        p.drum((s*.902,0,.034),.052,.026,steel,20,ax)
        bell(p,(s*.919,0,.033),(s,0,0))
        for z in sides:
            bell(p,(x,0,.033+z*(.123 if z>0 else .201)),(0,0,z),.93)
        # Each tank sits on a ribbed sublimator and front/rear vernier.
        p.box((x,-.009,-.087),(.193,.201,.157),dark,.013)
        p.box((x,-.055,-.105),(.18,.148,.138),chalk,.014)
        p.box((x,-.127,-.105),(.143,.023,.116),black,.005)
        for j in range(6):p.box((x,-.14,-.15+j*.018),(.134,.011,.007),steel,.002)
        for t in sides:
            p.drum((x+t*.086,-.103,-.094),.011,.14,copper,8,up,.002)
            p.box((x+t*.085,-.117,-.121),(.023,.021,.04),graph,.003)
        bell(p,(x,.105,-.047),(0,1,0),.75)
        bell(p,(x,-.112,.074),front,.51)
    p.drum((.835,0,.164),.021,.086,dark,12,up,.003)
    p.drum((.835,0,.284),.0034,.226,rim,8)
    p.drum((.835,0,.398),.0048,.024,copper,8)

def aft_panel(p):
    # Aft inspection camera sees the maintenance placard and power gauge.
    p.box((0,.559,-.016),(.482,.135,.248),graph,.051)
    p.box((0,.622,-.013),(.429,.043,.21),chalk,.024)
    p.box((0,.641,-.009),(.215,.021,.183),dark,.021)
    p.box((0,.656,.004),(.181,.019,.136),rubber,.011)
    stencil(p,'35',(0,.668,.005),.055,white,pi)
    for s in sides:
        for j in range(5):p.box((s*.157,.649,-.067+j*.031),(.077,.011,.012),graph,.002)
        for j in range(3):p.box((s*(.131+j*.0199),.653,.065),(.014,.01,.017),eye if s<0 else bright,.002)
        rail(p,(s*.232,.533,.18),(s*.35,.451,.18),.007)
        for j in range(4):
            a=.117*j+.435 if s>0 else pi-.117*j-.435
            box_arc(p,.142,.602,(.031,.039,.017),red,[a],.004)
    # Three small blue landing marks, linear scale etched into the underside.
    for j in range(8):p.box(((j-3.5)*.026,.512,-.23),(.014,.018,.023),rim if j%2 else orange,.001)
    p.drum((0,0,-.391),.179,.014,dark,40,up)
    p.drum((0,0,-.403),.106,.013,steel,24,up)
    for j in range(10):
        a=tau*j/10
        p.bolt((.136*cos(a),.136*sin(a),-.404),.012,silver,(0,0,-1))

def claw(s):
    # Both bearing centres are stationary. All vertices below are local to
    # their matching pin, so extraction and playback use identical pivots.
    center=V((s*.315,-.562,-.176))
    p=Part('ClawL' if s<0 else 'ClawR',None,center)
    def pt(x,y,z):return V(((x-.315)*s,y+.562,z))
    def bridge(xa,ya,xb,yb,width,h,z,m):
        q,w=pt(xa,ya,z),pt(xb,yb,z)
        p.box((q+w)*.5,((w-q).length,width,h),m,.003,R(math.atan2(w.y-q.y,w.x-q.x)))
    # Link presented as a triangular plate with a through-hole.
    frame=[(.318,-.564),(.347,-.872),(.226,-.708)]
    for level in [-.047,.045]:
        for j,(x,y) in enumerate(frame):
            w=frame[(j+1)%3]
            bridge(x,y,*w,.059,.022,level,chalk if level<0 else shell)
            p.drum(pt(x,y,level),.037,.024,shell,16,up,.004)
            if level>0:bolt(p,pt(x,y,.059),up,.009)
    for x,y in frame:
        p.drum(pt(x,y,0),.028,.087,steel,16,up,.004)
        p.drum(pt(x,y,0),.032,.047,graph,16,up,.002)
        p.drum(pt(x,y,.022),.032,.009,copper,16,up)
    bridge(.319,-.585,.348,-.887,.035,.06,0,dark)
    bridge(.224,-.708,.341,-.884,.026,.031,0,steel)
    for k in range(3):p.tube(pt(.313+k*.006,-.614-k*.058,0),pt(.32+k*.006,-.667-k*.058,0),.007,gold,8)
    def arc(a,b,m):
        rings=[]
        for k in range(18):
            angle=a+(b-a)*k/17
            profile=[(.141,-.021),(.15,-.026),(.185,-.026),(.19,.020),(.182,.026),(.149,.026),(.141,.019)]
            ring=[pt(.159+r*cos(angle),-.858-r*sin(angle),z) for r,z in profile]
            rings.append(ring if s>0 else ring[::-1])
        p.skin(rings,m,True,True)
    arc(-.156,1.25,steel2)
    arc(1.25,pi*.5,orange)
    p.box(pt(.159,-1.023,0),(.026,.056,.05),orange,.003)
    for j in range(3):
        p.box(pt(.147,-1.039+.016*j,0),(.006,.009,.04),rubber,.002)
    return p.finish()

def socket():
    # The axial datum is the centre of Mote in the docked pose. The dark
    # ring is the neck gripped between the two pads, behind the retaining lip.
    p=Part('Socket')
    z=-.176
    p.box((0,-1.287,z),(.926,.092,.883),steel,.045)
    p.box((0,-1.238,z),(.868,.042,.788),shell,.032)
    p.box((0,-1.211,z),(.802,.026,.721),dark,.018)
    for v in sides:
        p.box((v*.39,-1.198,z),(.041,.045,.64),orange,.006)
        for h in sides:
            bolt(p,(v*.39,-1.175,z+h*.291),(0,1,0),.014)
            p.box((v*.314,-1.185,z+h*.297),(.065,.03,.037),dot,.004)
    for y,r,h,m in [(-1.179,.364,.059,graph),(-1.145,.337,.035,silver),(-1.126,.295,.048,steel),(-1.111,.244,.031,enamel),(-1.03,.144,.168,graph),(-.951,.22,.029,steel2),(-.924,.232,.028,rim),(-.902,.199,.017,dark),(-.886,.144,.014,copper),(-.87,.109,.029,night)]:
        p.drum((0,y,z),r,h,m,40,front,.004)
    for j in range(16):
        a=j*pi/8
        v=V((cos(a),0,sin(a)))
        bolt(p,V((0,-1.111,z))+v*.318,(0,1,0),.012)
        p.box(V((0,-1.112,z))+v*.272,(.022,.018,.055),bright if j%4==0 else graph,.002,Ry(-a))
        p.bolt(V((0,-.892,z))+v*.179,.009,silver,(0,1,0))
    p.box((0,-.854,z),(.135,.031,.067),black,.004)
    for j in range(5):
        p.box(((j-2)*.024,-.836,z),(.016,.009,.035),eye if j==2 else copper,.001)
    return p.finish()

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

opening=.412
def bvh(ob,rot=0.,gap=0.):
    orientation=R(rot)
    v=V((0,gap,0))+ob.location
    return BVHTree.FromPolygons([orientation@p.co+v for p in ob.data.vertices],[f.vertices[:] for f in ob.data.polygons])
def verify():
    plate=bvh(dock)
    n=0
    worst=[]
    # The last 42 cm of travel contains the entire catch/neck overlap.
    for sign,ob in zip(sides,arms):
        for k in range(101):
            spread=min(k/50,1)
            gap=max(0,k-50)*.0084
            links=bvh(ob,sign*opening*spread,gap).overlap(plate)
            n+=len(links)
            if links and len(worst)<4:
                pair=links[0]
                va=ob.data.polygons[pair[0]].center
                vb=dock.data.polygons[pair[1]].center
                worst.append([sign,k,len(links),list(va),list(vb)])
    print('MOTE INTERFERENCE',n,worst,flush=True)
    print('MOTE BODY INTERFERENCE',len(bvh(unit).overlap(plate)),flush=True)
    return n
p=body()
packs(p)
aft_panel(p)
unit=p.finish()
arms=[claw(s) for s in sides]
dock=socket()
assert len(arms)==2
bpy.context.view_layer.update()
hits=verify()
assert not hits and not bvh(unit).overlap(bvh(dock))
for ob in [unit,*arms,dock]:
    shade(ob,.111 if ob==unit else .084)
    print('AO',ob.name,len(ob.data.vertices),flush=True)
export('mote')

if hits or bvh(unit).overlap(bvh(dock)):
    raise RuntimeError('Hard capture check failed')
studio=ROOT/'outputs'/'Studio'
collection('02   /   Controlled approach')
bayY=7.04+7.48*3
# Mating plate includes its backing pad. The ears are level at z=1.008.
def origin(k):
    return (5.077,7.04+7.48*k,{1:1.498,3:1.184,5:1.401}[k])
for j in [1,3,5]:
    port=dock if j==3 else obj('Service point %02d'%(j+1),dock.data)
    port.location=origin(j);port.rotation_euler.z=-pi/2
mote=obj('Mote / attitude hold')
mote.empty_display_size=.17
mote.rotation_euler.z=-pi/2
unit.parent=mote
for s,ob in zip(sides,arms):ob.parent=mote
# A glass insert is shaded dynamically by the game and a solid convex
# thin-film counterpart is included in the offline scene.
p=Part('EOS | objective',mote)
p.lathe((0,-.647,-.043),[(.003,.136),(.012,.125),(.024,.094),(.031,.052),(.032,.01)],indigo,52,front)
glass=p.finish()
film=indigo.node_tree.nodes.get('Principled BSDF')
for k,v in [('Coat Weight',.75),('Coat IOR',1.47),('Coat Roughness',.135),('Thin Film Thickness',420.)]:
    if k in film.inputs:film.inputs[k].default_value=v
def animate(ob,prop,values):
    for f,value in values:
        setattr(ob,prop,value)
        ob.keyframe_insert(data_path=prop,frame=f)
animate(mote,'location',[(1,(8.156,bayY-11.86,2.345)),(56,(8.156,bayY-7.44,2.062)),
 (124,(8.156,bayY-.131,1.247)),(144,(8.156,bayY,1.184)),(168,(6.21,bayY,1.184)),
 (191,(5.414,bayY,1.184)),(216,origin(3)),(287,origin(3)),(341,(8.156,bayY,1.184))])
for s,ob in zip(sides,arms):
    animate(ob,'rotation_euler',[(f,(0,0,s*x)) for f,x in [(1,opening),(217,opening),(238,0),(266,0),(285,opening),(341,opening)]])

collection('03   /   First light hull')
with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,dst):
    dst.objects=[name for name in src.objects if name.startswith(('Armor','Crown','Port','Airlock','Lamp','Aft','Cassette','Array','Drum','Radiator','FinTip'))]
hull=groups['03   /   First light hull']
for ob in dst.objects:
    hull.objects.link(ob)
    ob.animation_data_clear()
    if ob.name.startswith(('Array','Drum')):
        side=1 if int(ob.name[-2:])%2 else -1
        ob.rotation_mode='XYZ'
        ob.rotation_euler=(0,-.161*side,0 if side==1 else pi)
    elif ob.name.startswith(('Radiator','FinTip')):ob.rotation_euler=(0,0,0)

collection('04   /   Inspection cameras')
def camera(name,xyz,look,lens,parent=None):
    o=obj(name,bpy.data.cameras.new(name),parent,xyz)
    o.data.lens=lens;o.data.clip_start=.019;o.data.clip_end=400
    o.rotation_euler=(V(look)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
hero=camera('Mote · fairing',(-.858,-2.975,1.162),(0,-.065,-.045),43,mote)
chase=camera('Mote · intercept',(8.485,bayY+5.62,4.038),(6.252,bayY-1.74,1.11),39)
capture=camera('Mote · contact',(4.364,bayY-1.317,1.496),(4.227,bayY,1.02),49)
aft=camera('Mote · egress',(10.764,bayY-2.724,2.812),(5.8,bayY+.176,1.15),37)
scene.camera=hero
for f,name,cam in [(1,'CLOSE',hero),(88,'INTERCEPT',chase),(182,'CONTACT',capture),(275,'RELEASE',aft)]:
    scene.timeline_markers.new(name,frame=f).camera=cam
for name,loc,energy,col in [('Sun',(24,47,13),8.14,(1,.631,.26)),('Earth',(-24,14,-22),1.222,(.272,.596,1)),('Fill',(-31,-12,21),2.981,(.941,.893,.795))]:
    ob=obj(name,bpy.data.lights.new(name,'SUN'),None,loc)
    ob.rotation_euler=(-V(loc)).to_track_quat('-Z','Y').to_euler()
    ob.data.energy=energy;ob.data.color=col;ob.data.angle=.021
scene.world=bpy.data.worlds.new('Low orbit')
scene.world.color=(.021,.034,.071)
scene.frame_start=1;scene.frame_end=341;scene.frame_set(64)
scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=True
scene.render.fps=24;scene.render.resolution_x=3840;scene.render.resolution_y=2160;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.filepath='//renders/Mote_####'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'UMBRA-35-Mote.blend'),compress=True)
