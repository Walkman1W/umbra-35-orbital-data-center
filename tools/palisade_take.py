"""Service 07. Build a portable Blender cut from the in-game rig."""
from limen_take import *
def surfacing(root):
    tile=bpy.data.images.load(str(root/'public/earth/ceramic.png'))
    tile.colorspace_settings.name='Non-Color'
    tile.pack()
    for m in bpy.data.materials:
        if not m.name.startswith(('Ceramic','Frost','Enamel')):continue
        g=m.node_tree
        if not g:continue
        bs=g.nodes.get('Principled BSDF')
        if not bs:continue
        col=tuple(bs.inputs['Base Color'].default_value)
        def node(k,x,y):
            n=g.nodes.new('ShaderNode'+k);n.location=(x,y)
            return n
        tc=node('TexCoord',-1532,-612)
        mp=node('VectorMath',-1312,-612)
        mp.operation='SCALE';mp.inputs[3].default_value=1/.96
        g.links.new(tc.outputs['Object'],mp.inputs[0])
        im=node('TexImage',-1112,-612);im.image=tile
        im.projection='BOX';im.projection_blend=.093
        g.links.new(mp.outputs[0],im.inputs['Vector'])
        channels=node('SeparateColor',-781,-610)
        g.links.new(im.outputs['Color'],channels.inputs[0])
        def scale(v,factor,base,x,y):
            k=node('Math',x,y);k.operation='MULTIPLY_ADD'
            g.links.new(v,k.inputs[0]);k.inputs[1].default_value=factor
            if isinstance(base,(int,float)):k.inputs[2].default_value=base
            else:g.links.new(base,k.inputs[2])
            return k.outputs[0]
        field=scale(channels.outputs[0],.88,.464,-525,-450)
        level=scale(channels.outputs[2],-.61,field,-323,-420)
        mult=node('VectorMath',-129,-335);mult.operation='SCALE'
        mult.inputs[0].default_value=col[:3]
        g.links.new(level,mult.inputs[3])
        g.links.new(mult.outputs[0],bs.inputs['Base Color'])
        rough=scale(channels.outputs[1],.343,.237,-218,-679)
        g.links.new(rough,bs.inputs['Roughness'])
        bump=node('Bump',-122,-942);bump.invert=True
        bump.inputs['Distance'].default_value=.00029
        bump.inputs['Strength'].default_value=.416
        g.links.new(channels.outputs[2],bump.inputs['Height'])
        g.links.new(bump.outputs[0],bs.inputs['Normal'])
def station(root,studio,basis,plan):
    collection('04  /  Palisade mother ship')
    with bpy.data.libraries.load(str(studio/'UMBRA-35-FirstLight.blend'),link=False) as (src,d):
        d.objects=[k for k in src.objects if k not in ('Sol','Inspection','Fill','Earth')]
    station=obj('Station · entrance datum',None,basis,cv((0,0,31.26)))
    for o in d.objects:
        if o.type!='MESH':continue
        groups['04  /  Palisade mother ship'].objects.link(o)
        if not o.parent:o.parent=station
        o.animation_data_clear()
        if o.name.startswith(('Drum','Array','Radiator')):
            side=1 if int(o.name[-2:])%2 else -1
            fin=o.name.startswith('Radiator')
            for p in plan[::4]+[plan[-1]]:
                q=math.radians(side*(90-p['shade']) if fin else p['tilt' if side==1 else 'portTrim'])
                o.rotation_mode='QUATERNION'
                o.rotation_quaternion=(ry(-q)@rz(pi if side<0 and not fin else 0)).to_quaternion()
                o.keyframe_insert('rotation_quaternion',frame=p['frame'])
            linear(o)
    return station
def shoot(root,parts):
    doc=json.loads((root/'work/palisadeTake.json').read_text('utf8'))
    plan=doc['plan']
    assert len(plan)==720
    s,basis,studio=planet(root,plan,'Palisade','centre',570)
    station(root,studio,basis,plan)
    surfacing(root)
    collection('05  /  Shared cartridge axes')
    carriage=obj('P07 · saddle frame',None,basis)
    tr(carriage,doc['mount'],1)
    parts={p.name[8:]:p for p in parts}
    def part(key):
        child=parts[key]
        child.parent=carriage
        return child
    for k in ['Feet','Jacket','Case']:part(k)
    part('Core');part('Lock')
    for j,k in enumerate(['Hot','Cold']):
        color=part(k)
        post=parts['Core'] if j==0 else obj('PalisadeCore2',parts['Core'].data,carriage)
        lock=parts['Lock'] if j==0 else obj('PalisadeLock2',parts['Lock'].data,carriage)
        tr(post,plan[0]['parts'][j]['core'],1)
        for p in plan:
            f=p['frame']
            a=p['parts'][j]
            tr(lock,a['collar'],f)
            tr(color,a['button'],f)
        linear(lock);linear(color)
    sig=part('Signal')
    for j in range(3):
        o=sig if not j else obj('PalisadeSignal'+str(j+1),sig.data.copy(),carriage)
        tr(o,doc['indicators'][j],1)
        m=o.data.materials[0].copy()
        m.node_tree.animation_data_clear()
        o.data.materials[0]=m
        bs=m.node_tree.nodes.get('Principled BSDF')
        for p in plan:
            f=p['frame']
            if f not in (1,720) and not(176<=f<=238 or 523<=f<=597):continue
            t=max(0,min(1,p['level']-j))
            e=bs.inputs['Emission Strength']
            e.default_value=5.83*t;e.keyframe_insert('default_value',frame=f)
            k=bs.inputs['Base Color']
            k.default_value=(.011+t*.97,.009+.22*t,.008+.04*t,1)
            k.keyframe_insert('default_value',frame=f)
        linear(m.node_tree)
    collection('08  /  Inspection lights')
    for args in [
      ('Upper frame',(-.337,1.61,1.638),(.038,.441,.219),(1,.789,.524),46,1.314,.342),
      ('Rounded lower lip',(-.53,-1.572,1.748),(-.031,-.421,.131),(.472,.666,.97),19,.308,2.542),
      ('Flank strip',(1.518,.178,1.111),(.137,-.091,.271),(1,.734,.481),29,.19,1.612)]:
        light(args[0],carriage,*args[1:])
    o=light('Front half light',basis,(26,20,41),(0,0,26),(1,.781,.579),2.567,9,15)
    o.data.type='SUN';o.data.angle=.135
    for p in plan[::4]+[plan[-1]]:
        o.data.energy=.39+p['disc']*1.76;o.data.keyframe_insert('energy',frame=p['frame'])
    linear(o.data)
    lenses(s,basis,plan,['Dawn collar','Service 07','Recovery','Return','Supply','Saddles','Charge','First light'],
               [9.6,9.3,16,16,18,14,14,11],[-.089,-.028,-.02,-.048,-.04,-.047,-.019,0],6)
    publish(s,studio,'Palisade',570,'地影 35 · 护环检修口 07。1–720 帧，24 fps。白带随弯曲金箔，橙锁回液，蓝锁供液。\n'
      'Palisade / 07. Pressurised return (orange), supply (blue), fluid recovery prior to inspection. Eight cameras follow the in-game trajectory.\n')
