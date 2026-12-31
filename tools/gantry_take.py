"""FAR SHORE · an editable, self-contained nine-shot Blender carriage move."""
from limen_take import *
from palisade_take import surfacing
import os

def receive(studio,name,keys):
    with bpy.data.libraries.load(str(studio/('UMBRA-35-'+name+'.blend')),link=False) as (src,target):
        ids=[k+' | geometry' for k in keys.values()]
        assert set(ids)<=set(src.meshes),set(ids)-set(src.meshes)
        target.meshes=ids
    return dict(zip(keys,target.meshes))
def mount(body,matrix):
    mat=M([matrix[i:i+4] for i in range(0,16,4)]).transposed()
    pos,spin,stretch=mat.decompose()
    body.location=cv(pos)
    body.rotation_mode='QUATERNION'
    q=cq(spin.to_matrix())
    if body.rotation_quaternion.dot(q)<0:q.negate()
    body.rotation_quaternion=q
    body.scale=(stretch[0],stretch[2],stretch[1])

def shoot(root,parts):
    wd=Path(os.getenv('UMBRA_WORK',str(root/'work/gantry')))
    out=Path(os.getenv('UMBRA_STUDIO',str(root/'outputs/Studio')))
    out.mkdir(exist_ok=True,parents=True)
    data=json.loads((wd/'crane.json').read_text('utf8'))
    plan=data['plan'];assert len(plan)==960
    s,basis,studio=planet(root,plan,'Gantry','travel datum',707)
    s.frame_end=len(plan)
    meshes={p.name:p.data for p in parts}
    for ob in parts:bpy.data.objects.remove(ob,do_unlink=True)
    fromyard={k:k for k in ['Berth','Habitat','Stack','Vault','Receiver','Stern']}
    fromyard.update({k:k+'01' for k in ['Drum','Radiator','FinTip']})
    meshes.update(receive(studio,'Shipyard',fromyard))
    meshes.update(receive(studio,'Mandrel',{'Yoke':'Yoke','Packet':'Packet','Scout':'Scout','Array':'Blanket'}))
    # Flight article carries deployed blankets. Reuse the authored
    # line and cell graph from the mandrel, frozen at full extension.
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Mandrel.blend'),link=False) as (a,b):
        b.materials=[next(k for k in a.materials if k.startswith(prefix+' · ')) for prefix in ['Flat','Coil']]
    for key,mat in zip(['Array','Packet'],b.materials):
        mat.node_tree.animation_data_clear()
        for node in mat.node_tree.nodes:
            if node.label=='Payout / m':node.outputs[0].default_value=18.2
            elif node.label=='Effective radius':node.outputs[0].default_value=.188
        meshes[key].materials[0]=mat
    surfacing(root)
    machines={}
    for group in ['Bridge','Cargo','Track','Power','Radiators','Keel']:
        collection('02  /  '+group)
        for name,part in data['instances'].items():
            if part in ['FarRail']:cat='Track'
            elif part in ['FarFace','FarCabin','Habitat','Stack','Vault']:cat='Cargo'
            elif part in ['Yoke','Packet','Scout','Array','Drum']:cat='Power'
            elif part in ['Radiator','FinTip']:cat='Radiators'
            elif part.startswith('Far'):cat='Bridge'
            else:cat='Keel'
            if group!=cat:continue
            item=machines[name]=obj(name,meshes[part],basis)
            if name in data['staticParts']:
                mount(item,data['staticParts'][name]);continue
            for pt in plan:
                mount(item,pt['transforms'][name])
                for key in ('location','rotation_quaternion'):
                    item.keyframe_insert(key,frame=pt['frame'])
            linear(item)
        print('GROUP',group,len(machines),flush=True)
    assert len(machines)==len(data['instances'])
    s.frame_set(707)
    collection('08  /  Spill')
    crane=machines['FarBridge · 0']
    for i in (-1,1):
        light('Latch wash',crane,(i*2.486,11.671,.598),(i*1.778,6.2,0),(1,.71,.421),67,.698,.513)
        light('Guide wash',crane,(i*4.461,3.375,1.16),(i*3.5,-.524,1.88),(.611,.819,1),32,.363,.323)
    key=light('Up-link fill',basis,(28,17,41),(0,8,5),(1,.811,.635),1.72,15,22)
    key.data.type='SUN';key.data.angle=.298
    for pt in plan[::4]+[plan[-1]]:
        key.data.energy=.61+pt['disc']*1.632;key.data.keyframe_insert('energy',frame=pt['frame'])
    linear(key.data)
    light('Stern return',basis,(-16,14,-22),(0,4,-13),(.614,.786,1.),3593,16,18)
    light('Bow return',basis,(3.416,3.7,32),(0,5,18),(.73,.832,1.),2937,13,14)
    lenses(s,basis,plan,['At the yard','Capture chuck','Raise','Return wheels','Traverse','Blanket','Over the bay','Pins','Latch confirmed'],
        [11,7.1,9,7.1,9.5,8,11,11,11],[-2,0,-.425,-.341,.093,-.542,-2.3,-.151,-1.293],6)
    publish(s,out,'Gantry',707,
      '远岸 · 轨道门架。七个舱位，轨道节距 7 m，搬运距离 35 m。第 707 帧为概念图观察位置。\n'
      'FAR SHORE · UMBRA 35. 960 frames at 24 fps. Seven bays on 7 m centres.\n'
      'Pick up a compute module at 07. Traverse 35 m. Place it in 02 before final mating of the bow port.\n'
      'The five telescopic slides, counter-rotating wheel pairs and 0.540 m eccentric centre follow the web drive.\n'
      'Camera 07 presents the 25 degree studio lens. Sky and cameras use the flight keystones.\n'
      'Built with Blender. Earth imagery from NASA GIBS. Independent fictional engineering study.\n')
