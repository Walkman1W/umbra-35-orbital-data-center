"""Native rigging for the Dawn Patrol take. Imported by cinema.py.
All distances here are raw metres in the First Light Blender coordinates.
The application (x,y,z) basis becomes (x, nose-z, y).
"""
import bpy, math
from mathutils import Vector as V, Matrix as M, Quaternion as Q
from math import pi, radians, cos, sin, tau

def build(g):
    global guide,take,cache,make,N,key,collect,frame_keys,OUT,stage_light
    guide,take,cache,make,N,key,collect,frame_keys,OUT,stage_light=(g[k] for k in
        ('guide','take','CACHE','make','N','key','collect','frame_keys','OUT','stage_light'))
    return drivetrain(g),service(g)

def read(k,needed):
    lut={n+' | geometry':n for n in needed}
    with bpy.data.libraries.load(str(OUT/('UMBRA-35-'+k+'.blend')),link=False) as (refs,parts):
        parts.meshes=[v for v in refs.meshes if v in lut]
    meshes={lut[d.name]:d for d in parts.meshes}
    assert len(meshes)==len(lut),k
    return meshes

def child(geos,col):
    def part(name,parent=None,p=(0,0,0),suffix=''):
        o=make(name+suffix,geos.get(name),col,p)
        if parent:o.parent=parent
        return o
    return part

def record(o,fn,a,b,path):
    for f in {1,a-1,b+1,len(take)}:
        if 1<=f<=len(take):
            setattr(o,path,fn(take[f-1]))
            key(o,f,path)
    for f in range(a,b+1):
        setattr(o,path,fn(take[f-1]))
        key(o,f,path)

def spot(name,parent,pos,aim,power,size,colour):
    o=stage_light(name,pos,colour,power,'AREA')
    o.parent=parent
    o.data.shape='DISK'
    o.data.size=size
    o.rotation_euler=(V(aim)-V(pos)).to_track_quat('-Z','Y').to_euler()
    return o

def coil_material(g,source,sheet,pays):
    """Solar blanket pitch follows metres of material, even on the packet."""
    m=source.copy()
    m.name=('Flat' if sheet else 'Wound')+(' | active' if pays else ' | deployed')
    t=m.node_tree
    bs=t.nodes.get('Principled BSDF')
    def node(typ,x,y,label=''):return N(t,'ShaderNode'+typ,x,y,label)
    def w(output,target):
        if isinstance(output,(int,float)):target.default_value=output
        else:t.links.new(output,target)
    def calc(op,a,b,x,y):
        n=node('Math',x,y)
        n.operation=op;w(a,n.inputs[0]);w(b,n.inputs[1])
        return n.outputs[0]
    def value(name,k,y):
        so=node('Value',-1870,y,name).outputs[0]
        if pays:record(so,lambda shot:shot[k],121,480,'default_value')
        else:so.default_value=take[0][k]
        return so
    dist=value('Payout / metres','payout',490)
    local=node('TexCoord',-2360,139,'Material coordinates')
    xyz=node('SeparateXYZ',-2103,125)
    w(local.outputs['Object'],xyz.inputs[0]);x,y,z=xyz.outputs
    if sheet:
        u=calc('MULTIPLY',dist,x,-1690,142)
        u=calc('MULTIPLY',u,1/18.2,-1242,130)
    else:
        angle=calc('ARCTAN2',x,z,-1868,169)
        radius=value('Radius / metres','radius',-102)
        arc=calc('MULTIPLY',radius,angle,-1597,100)
        u=calc('ADD',dist,arc,-1350,208)
    st=node('CombineXYZ',-873,96)
    w(calc('MULTIPLY',u,1/18.2,-1090,208),st.inputs[0])
    w(calc('ADD',calc('MULTIPLY',y,1/6,-1326,-176),.5,-1077,-133),st.inputs[1])
    tex=node('TexImage',-579,129,'Silicon / 72 × 24 cells')
    tex.image=g['wafer'];tex.extension='REPEAT'
    w(st.outputs[0],tex.inputs[0])
    w(tex.outputs[0],bs.inputs[0])
    bump=node('Bump',-256,-351,'Cover glass')
    bump.inputs['Strength'].default_value=.25
    bump.inputs['Distance'].default_value=.00083
    w(tex.outputs[0],bump.inputs['Height']);w(bump.outputs[0],bs.inputs['Normal'])
    bs.inputs['Metallic'].default_value=.331
    bs.inputs['Roughness'].default_value=.393
    bs.inputs['Coat Weight'].default_value=.061
    bs.inputs['Coat Roughness'].default_value=.274
    w(tex.outputs[0],bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value=.138
    return m

def drivetrain(g):
    geos=read('Mandrel',['Yoke','Blanket','Packet','Carrier','Rotor'])
    part=child(geos,g['sunw'])
    covers={}
    for name in ['Blanket','Packet']:
        for pays in (True,False):
            covers[name,pays]=coil_material(g,geos[name].materials[0],name=='Blanket',pays)
    # Every end in the render uses the complete high-resolution bearing,
    # sharing geometry, with the alignment light fixed to the non-spinning case.
    for i in range(1,15):
        suffix=' %02d'%i
        hinge=bpy.data.objects['Drum%02d'%i]
        pays=i<=2
        o=part('Yoke',hinge,suffix=suffix)
        sheet=part('Blanket',hinge,(.94,0,0),suffix)
        spindle=part('Axis',hinge,tuple(take[0]['axle']),suffix)
        wrap=part('Packet',spindle,suffix=suffix)
        for ob,name in [(sheet,'Blanket'),(wrap,'Packet')]:
            ob.material_slots[0].link='OBJECT'
            ob.material_slots[0].material=covers[name,pays]
        if pays:
            record(spindle,lambda v:v['axle'],121,480,'location')
            record(sheet,lambda v:(max(.000001,v['payout']/18.2),1,1),121,480,'scale')
            record(wrap,lambda v:(v['radius'],1,v['radius']),121,480,'scale')
        else:wrap.scale=(.188,1,.188)
        for sign in [-1,1]:
            label=suffix+(' F' if sign<0 else ' A')
            cap=part('Carrier',spindle,(0,sign*3.185,0),label)
            if sign>0:cap.rotation_euler.z=pi
            rotor=part('Rotor',cap,suffix=label)
            if pays:record(rotor,lambda v:(0,sign*v['rotation'],0),121,480,'rotation_euler')
            else:rotor.rotation_euler.y=sign*take[0]['rotation']
        if i==2:
            for suffix,xyz,w,rgb,size in [('Rim',(-1,4.97,.21),19.,(1,.63,.37),.97),
              ('Bounce',(1.616,4.82,-.75),8.,(.459,.723,1),1.828),('Strip',(.096,4.16,2.77),13.,(1,.85,.7),1.925)]:
                lamp=spot('Brake | '+suffix,spindle,xyz,(0,3.185,0),w,size,rgb)
                record(lamp.data,lambda fr:w if fr['key'] in ('leader','inductor','tape','blanket') else 0,121,480,'energy')
    print('Integrated 28 wound brake rotors and 14 travelling packs',flush=True)
    return part

def service(g):
    col=collect('09   /   Cold plates   ·   03')
    mesh=read('Coldplate',['Way','Cupboard','Drawer','Interlock','Shoe','TileB','TileC','TileD'])
    part=child(mesh,col)
    cabinet=part('Cupboard',None,(4.9096,22,1.48))
    cabinet.rotation_euler.z=pi/2
    for i,h in enumerate(guide['slots']):
        n=' %02d'%(i+1)
        slide=part('Drawer',cabinet,(0,0,h),n)
        race=part('Way',cabinet,(0,0,h),n)
        valve=part('Interlock',slide,(.679,-.089,.026),n)
        valve.rotation_euler.y=take[0]['handle']
        for j,k in enumerate(('Shoe','TileB','TileC','TileD')):
            x,y=.178 if j%2 else -.235,.54 if j<2 else .237
            tile=part(k,slide,(x,y,0),n)
            if i==2 and j==2:record(tile,lambda w:(x,y,w['shim']),661,840,'location')
        if i==2:
            record(slide,lambda w:(0,-w['drawer'],h),661,840,'location')
            record(race,lambda w:(0,-w['drawer']/2,h),661,840,'location')
            record(valve,lambda w:(0,w['handle'],0),661,840,'rotation_euler')
        activity(slide,[3,4,0,3][i]*2,n,col)
    col=collect('10   /   Rotary union and pump')
    mesh=read('Manifold',['Junction','Lines','Couplers','Bypass','Spindle'])
    part=child(mesh,col)
    hub=part('Junction',None,(2.65,19.245,-4.151))
    spin=part('Spindle',hub,(0,0,.81))
    bypass=part('Bypass',hub)
    for name in ('Lines','Couplers'):part(name,hub)
    record(bypass,lambda w:(0,-w['dial'],0),481,660,'rotation_euler')
    for f,pose in enumerate(take,1):
        spin.rotation_euler.y=-pose['shade']
        key(spin,f,'rotation_euler')
    for k,parent,a,b,entries in [
      ('Rack',cabinet,661,840,[((-2,-4,2),92.,2.11),((2,-3,1.99),47.,1.4)]),
      ('Valve',hub,481,606,[((-.94,-1.503,.747),28.,1.275),((1.74,-1.723,-.627),17.,.727)])]:
        for j,(p,energy,size) in enumerate(entries):
            lamp=spot(k+' | '+str(j+1),parent,p,(0,0,0),energy,size,[(1,.822,.636),(.532,.768,1)][j])
            for f,v in ((1,0),(a-1,0),(a,energy),(b,energy),(b+1,0),(len(take),0)):
                lamp.data.energy=v;key(lamp.data,f,'energy')
    drone(g)
    return cabinet,hub

def luminous(name,c,power):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    bs=t.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*c,1)
    bs.inputs['Emission Color'].default_value=(*c,1)
    bs.inputs['Emission Strength'].default_value=power
    return m
def barrel(name,r0,r1,y0,y1,m,segments=24):
    # Two circular loops normal to the optical axis.
    v=[(r*cos(i*tau/segments),y,r*sin(i*tau/segments)) for y,r in [(y0,r0),(y1,r1)] for i in range(segments)]
    f=[(i,i+segments,(i+1)%segments+segments,(i+1)%segments) for i in range(segments)]
    if r0==r1:f.extend([tuple(range(segments)),tuple(reversed(range(segments,2*segments)))])
    d=bpy.data.meshes.new(name)
    d.from_pydata(v,[],f)
    d.update()
    d.materials.append(m)
    return d
def activity(parent,n,slot,col):
    for j in range(n):
        name='Amber | activity'
        if not bpy.data.meshes.get(name):
            material=luminous('Sled | monitor',(1,.439,.105),2.317)
            barrel(name,.008,.008,-.052,-.049,material,14)
        dot=make('Load'+slot+' / '+str(j+1),bpy.data.meshes[name],col,((j-3.5)*.051,0,.085))
        dot.parent=parent
def drone(g):
    col=collect('11   /   Mote   ·   Inspection flight')
    mesh=read('Mote',['Mote','ClawL','ClawR','Socket','EOS | objective'])
    part=child(mesh,col)
    pod=part('Mote | attitude frame')
    pod.rotation_euler.z=-pi/2
    optics=[part('Mote',pod),part('EOS | objective',pod)]
    a,b=841,1140
    for index in (0,1,2):
        socket=part('Socket',None,guide['points'][index],' / %02d'%(2*(index+1)))
        socket.rotation_euler.z=-pi/2
    def sample(w):
        return w['mote'] or (take[a-1] if w['time']<35 else take[b-1])['mote']
    record(pod,lambda w:sample(w)['position'],a,b,'location')
    for sign in (-1,1):
        jaw=part('ClawL' if sign<0 else 'ClawR',pod,(sign*.315,-.562,-.176))
        record(jaw,lambda w:(0,0,sign*.412*(1-sample(w)['grip'])),a,b,'rotation_euler')
        optics.append(jaw)
    # The inspector is confined to the encounter. Switch it out of both
    # Cycles and the workbench outside this sequence; keep the ports mounted.
    def flightOnly(ob):
        for f,v in [(1,True),(a-1,True),(a,False),(b,False),(b+1,True),(len(take),True)]:
            ob.hide_render=v;ob.hide_viewport=v
            key(ob,f,'hide_render','hide_viewport')
    for ob in optics:flightOnly(ob)
    for j,(p,aim,power,s,colr) in enumerate([
      ((-2.75,-1.492,2.117),(0,-.318,.063),87.,1.942,(1,.805,.675)),
      ((1.886,.524,1.882),(0,0,.083),64.,1.017,(.54,.727,1))]):
        lamp=spot('Mote | Lamp '+str(j+1),pod,p,aim,power,s,colr)
        flightOnly(lamp)
    # Both heads use the same curved glass inserts as the original flight
    # rig. A faint emissive rim signals the selected direction at hand-over.
    for j,name in enumerate('AB'):
        lens=bpy.data.objects[name+' | Multicoated objective']
        for slot in lens.material_slots:
            if not slot.material or not slot.material.name.startswith('Objective'):continue
            m=slot.material.copy()
            m.name='Downlink · '+name
            slot.link='OBJECT';slot.material=m
            bs=m.node_tree.nodes.get('Principled BSDF')
            ar_glass(g,bs,m.node_tree,j)
    print('Manifold, sixteen cold plates, arm and socket motion ready',flush=True)

def bearing(shot,origin,radius,ratio,base,lat0,lon0):
    """Map the texture from the Earth-centred frame to each cut's LVLH.
    The matrix is a proper rotation; the Sun is always in hull coordinates.
    """
    e,u,n=(V(shot[k]) for k in ('east','up','north'))
    lat,lon=radians(shot['lat']),radians(shot['lon'])
    basis=M((e,u*cos(lat)-n*sin(lat),n*cos(lat)+u*sin(lat))).transposed()
    location=origin-u*radius*ratio
    rot=basis@M.Rotation(lon-lon0,3,'Z')@base.transposed()
    assert abs(rot.determinant()-1)<.0001
    q=rot.to_quaternion()
    if shot['key'] not in ('valve','braid','return'):
        secs=(shot['phase']-.56)*30
        q=Q(e,secs*radians(.034))@Q(n*cos(lat0)+u*sin(lat0),-secs*radians(.058))@q
    return location,q

def notes(guide):
    return """UMBRA 35   /   地影 35   /   Dawn Patrol
破晓巡检 · 24 帧/秒 · 20 个独立摄影机 · 60 秒
原始模型按米，低轨地球与大气等比缩至 1:10。画面中的工单时间经压缩。
02 太阳翼，03 散热翼，04 光学终端，09 冷板，10 热控接头，11 萤火。
展开时转轴上的铜绕组留在壳体，转子标记随卷径连续转动。
拨到片段中间按 F12。摄影机标记会覆盖当前视角。所有贴图已内嵌。
Animated in native Blender from the game's sampled clock. Original designs.
NASA GIBS, Blue Marble and Suomi NPP VIIRS imagery. No affiliation or endorsement.

""" + '\n'.join('%4d – %4d    %s'%(a,b,k) for k,a,b,_ in guide['cuts'])

def ar_glass(g,bs,t,j):
    # Coating response from local spot radius and the parallax of the
    # entrance pupil. Scene reflections still come from world-space rays.
    calc,connect,blend,grad=(g[n] for n in ('calc','connect','blend','grad'))
    def op(k,a,b,x,y=0):return calc(t,k,a,b,x,y)
    def swizzle(coord,x,y):
        xyz=N(t,'ShaderNodeSeparateXYZ',x,y);connect(t,coord,xyz.inputs[0])
        return xyz.outputs['X'],xyz.outputs['Z']
    def sum_(a,b,x,y):return op('ADD',a,b,x,y)
    def times(a,b,x,y):return op('MULTIPLY',a,b,x,y)
    def height(x,y,h,k):return op('SQRT',sum_(times(x,x,h,k),times(y,y,h,k-190),h+224,k),0,h+427,k)
    def falloff(v,width,x,y):return op('EXPONENT',times(op('ABSOLUTE',v,0,x,y),-width,x+204,y),0,x+426,y)
    local=N(t,'ShaderNodeTexCoord',-4179,442,'Surface coordinates')
    eye=N(t,'ShaderNodeNewGeometry',-4381,-266,'Incoming')
    obj=N(t,'ShaderNodeVectorTransform',-4157,-367)
    obj.vector_type='VECTOR';obj.convert_from='WORLD';obj.convert_to='OBJECT'
    connect(t,eye.outputs['Incoming'],obj.inputs[0])
    x,z=swizzle(local.outputs['Object'],-3902,503)
    vx,vz=swizzle(obj.outputs[0],-3902,-405)
    x=times(x,1/.679,-3691,616);z=times(z,1/.679,-3691,393)
    px=sum_(x,times(vx,.46,-3691,-180),-3382,-200)
    pz=sum_(z,times(vz,.46,-3691,-435),-3382,-509)
    radial=height(x,z,-3277,761)
    rim=grad(t,radial,[(0,(.006,.002,.014)),(.64,(.008,.002,.02)),(.83,(.049,.007,.072)),
       (.868,(.081,.02,.099)),(.883,(.035,.008,.11)),(.89,(.176,.193,.567)),
       (.911,(.046,.013,.097)),(.969,(.069,.012,.201)),(.98,(.436,.074,.115)),(1,(.056,.015,.04))],-2166,848,'Iridescent edge')
    sky=sum_(pz,sum_(.351,times(px,sum_(.17,times(px,.24,-3119,-214),-2904,-214),-2693,-214),-2466,-214),-2244,-428)
    line=falloff(sky,34.,-1992,72)
    horizon=blend(t,'MULTIPLY',(.148,.464,1.167,1),line,1,-1299,110)
    glow=falloff(sky,8.3,-1992,-188)
    air=blend(t,'MULTIPLY',(.034,.117,.311,1),glow,1,-1299,-175)
    pupil=height(px,pz,-2880,-872)
    focus=times(pupil,pupil,-2207,-880)
    beam=N(t,'ShaderNodeValue',-1918,-1250,'Beacon').outputs[0]
    record(beam,lambda w:3.526 if w['beam']==j else w['track']*.677,1141,1260,'default_value')
    pin=times(beam,op('EXPONENT',times(-27.1,focus,-1902,-882),0,-1664,-885),-1392,-882)
    source=blend(t,'MULTIPLY',(.115,.664,1.635,1),pin,1,-1116,-617)
    radiance=blend(t,'ADD',rim,horizon,1,-956,416)
    radiance=blend(t,'ADD',radiance,air,1,-751,245)
    radiance=blend(t,'ADD',radiance,source,1,-495,29)
    bs.inputs['Base Color'].default_value=(.012,.005,.044,1)
    bs.inputs['Metallic'].default_value=.843
    bs.inputs['Roughness'].default_value=.052
    bs.inputs['Coat Weight'].default_value=.23
    bs.inputs['Coat Roughness'].default_value=.065
    if 'Thin Film Thickness' in bs.inputs:
        bs.inputs['Thin Film Thickness'].default_value=362.
    connect(t,radiance,bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value=.653
