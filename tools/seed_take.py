"""SEED 35. Editable unfolds in the common astronomical frame."""
from limen_take import *
from gantry_take import mount
import os

def array_coat():
    import bpy
    m=bpy.data.materials['Seed | blue array']
    g=m.node_tree
    s=g.nodes.get('Principled BSDF')
    def make(t,x,y):
        v=g.nodes.new('ShaderNode'+t)
        v.location=(x,y)
        return v
    def connect(operand,target):
        if isinstance(operand,(float,int)):target.default_value=operand
        else:g.links.new(operand,target)
    def by(a,b,kind,x,y):
        k=make('Math',x,y)
        k.operation=kind
        connect(a,k.inputs[0]);connect(b,k.inputs[1])
        return k.outputs[0]
    coords=make('TexCoord',-2961,347)
    xyz=make('SeparateXYZ',-2742,347)
    g.links.new(coords.outputs['Object'],xyz.inputs[0])
    # Object X and Z are the leaf X and Y in the flight frame.
    def lines(t,n,origin,size,y):
        k=by(t,origin,'ADD',-2530,y)
        w=by(k,n,'MULTIPLY',-2310,y)
        whole=by(w,1,'FLOOR',-2110,y-193)
        def pair(w,scale,y):
            a=by(w,scale,'MULTIPLY',-2090,y)
            b=by(a,1,'FRACT',-1880,y)
            c=by(1,b,'SUBTRACT',-1670,y-108)
            return by(b,c,'MINIMUM',-1470,y)
        a=pair(w,1,y)
        b=pair(w,4,y-341)
        return a,by(a,size,'LESS_THAN',-1270,y-114),by(b,.012,'LESS_THAN',-1270,y-341),whole
    x=lines(xyz.outputs[0],8/.582,-.027,.008,622)
    y=lines(xyz.outputs[2],13/.951,.4755,.007,35)
    d=by(by(x[0],x[0],'MULTIPLY',-1030,620),
         by(y[0],y[0],'MULTIPLY',-1030,431),'ADD',-824,553)
    masks=[by(x[2],y[2],'MAXIMUM',-981,-282),
           by(x[1],y[1],'MAXIMUM',-961,-62),
           by(d,.001349,'LESS_THAN',-596,648)]
    tone=None
    for j,(mask,col) in enumerate(zip(masks,[(.023,.051,.129,1),(.136,.089,.046,1),(.723,.419,.106,1)])):
        k=make('MixRGB',-673+j*191,123-j*122)
        connect(mask,k.inputs[0])
        if not j:k.inputs[1].default_value=(.0058,.012,.061,1)
        else:connect(tone,k.inputs[1])
        k.inputs[2].default_value=col
        tone=k.outputs[0]
    s.location=(100,437)
    g.nodes.get('Material Output').location=(595,438)
    connect(tone,s.inputs['Base Color'])
    connect(tone,s.inputs['Emission Color'])
    s.inputs['Emission Strength'].default_value=.307
    s.inputs['Roughness'].default_value=.305
    s.inputs['Metallic'].default_value=.445
    m=bpy.data.materials['Seed | sapphire']
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Coat Weight'].default_value=.265
    node.inputs['Coat Roughness'].default_value=.032
    node.inputs['Emission Color'].default_value=(.002,.006,.028,1)
    node.inputs['Emission Strength'].default_value=.291
    # A narrow low-loss dichroic front coat. In Cycles the metallic
    # tint also colours reflected radiance, so keep the substrate dark
    # and add a separate blue mirror at the air interface.
    node.inputs['Metallic'].default_value=.88
    g=m.node_tree
    film=g.nodes.new('ShaderNodeBsdfAnisotropic')
    film.location=(-91,-421)
    film.inputs['Color'].default_value=(.276,.534,.87,1)
    film.inputs['Roughness'].default_value=.028
    split=g.nodes.new('ShaderNodeMixShader');split.location=(279,220)
    split.inputs[0].default_value=.653
    g.links.new(node.outputs[0],split.inputs[1])
    g.links.new(film.outputs[0],split.inputs[2])
    g.links.new(split.outputs[0],g.nodes.get('Material Output').inputs['Surface'])
    g.nodes.get('Material Output').location=(523,327)

def first_morning(scene,basis,plan):
    # The source loops over 30 s. The last three cuts jump ahead by
    # approximately two minutes. Correct every physical and shader vector.
    earth=scene.objects['Earth surface | NASA GIBS']
    flare=scene.objects['Solar image | geometric occultation']
    sun=scene.objects['Sol | directional']
    centre=basis.location.copy()
    up=(centre-earth.location).normalized()
    az=(flare.location-centre).normalized()
    ref=plan[587]
    rot=orth(up,az)@orth(cv(ref['sky']),cv(ref['sun'])).transposed()
    basis.rotation_quaternion=rot.to_quaternion()
    nodes=[]
    graphs={m.node_tree for m in bpy.data.materials if m.node_tree}
    graphs.add(scene.world.node_tree)
    for graph in graphs:
        for node in graph.nodes:
            if node.label in ('Moving solar vector','Sun direction'):
                nodes.append((node,-1 if node.label=='Sun direction' else 1))
    sun.rotation_mode='QUATERNION'
    for q in plan:
        frame=q['frame']
        v=rot@cv(q['sun'])
        flare.location=centre+v*1100000
        right=v.cross(up).normalized()
        high=right.cross(v).normalized()
        flare.rotation_quaternion=M((right,high,-v)).transposed().to_quaternion()
        sun.location=v*80
        sun.rotation_quaternion=(-v).to_track_quat('-Z','Y')
        for lamp in [flare,sun]:
            for channel in ['location','rotation_quaternion']:lamp.keyframe_insert(channel,frame=frame)
        if frame%3!=1 and frame not in (463,464,554,555,720):continue
        for node,sign in nodes:
            for a in range(3):
                node.inputs[a].default_value=v[a]*sign
                node.inputs[a].keyframe_insert('default_value',frame=frame)
    for lamp in [flare,sun]:linear(lamp)
    for node,sign in nodes:linear(node.id_data)
    print('SOLAR VECTORS',len(nodes),flush=True)

def shoot(root,parts):
    wd=Path(os.getenv('UMBRA_WORK',str(root/'work/seed')))
    out=Path(os.getenv('UMBRA_STUDIO',str(root/'outputs/Studio')))
    out.mkdir(exist_ok=True,parents=True)
    data=json.loads((wd/'seed.json').read_text('utf8'))
    plan=data['plan'];assert len(plan)==720
    array_coat()
    s,basis,studio=planet(root,plan,'Seed','frame',588)
    first_morning(s,basis,plan)
    meshes={p.name:p.data for p in parts}
    for ob in parts:bpy.data.objects.remove(ob,do_unlink=True)
    for title,keys in [('02  /  Avionics',('SeedCab','SeedMask','SeedFoil','SeedBarrel','SeedLens')),
         ('03  /  Foldout',('SeedBearing','SeedFork','SeedLeaf','SeedLink','SeedTongue')),
         ('04  /  Heat rejection',('SeedRad','SeedYoke','SeedPost'))]:
        collection(title)
        for name,key in data['instances'].items():
            if key not in keys:continue
            item=obj(name,meshes[key],basis)
            for q in plan:
                mount(item,q['transforms'][name])
                for k in ('location','rotation_quaternion','scale') if key=='SeedPost' else ('location','rotation_quaternion'):
                    item.keyframe_insert(k,frame=q['frame'])
            linear(item)
        print('ASSEMBLED',title,flush=True)
    for q in plan:
        for name in ['pv','cooling']:
            field=name+'_watts'
            basis[field]=q[name]
            basis.keyframe_insert('["'+field+'"]',frame=q['frame'])
    linear(basis)
    collection('08  /  Fill')
    light('SEED · warm return',basis,(4,1.83,4),(0,0,.3),(1,.824,.621),118,3.4,4.46)
    light('SEED · blue return',basis,(-3.1,-2.8,2.88),(0,0,.38),(.39,.666,1.),47,2.9,4.3)
    for o in s.objects:
        if o.type=='LIGHT' and o.data.type=='AREA':
            o.visible_glossy=False
    s.cycles.glossy_bounces=4
    s.cycles.blur_glossy=.305
    lenses(s,basis,plan,['Departure','Heat exchanger','Unfurl','Roll shaft','Sunrise','Sapphire','Solar blanket',
                 'Seed','Sun track','Harness'],[10,9,12,12,10,16,10,11,9,9],
                 [-.4,-.034,-.183,0,-.75,-.06,0,-.479,-.54,0],7)
    publish(s,out,'Seed',588,
        '星种 · 主站释放的小型算力节点。第 588 帧为概念图对应机位。\n'
        'SEED / orbital edge computer. 720 frames at 24 fps. The last shots advance the sky clock.\n'
        'Six rigid leaves use alternating hinge offsets. Two thermal wings extend and rotate on separate spindles.\n'
        'Inspect Seed · frame custom properties for photovoltaic and cooling capacities at the commanded pose.\n'
        'Motion uses metre-scale transforms from the game. Independent fictional project. Planet imagery from NASA.\n')
