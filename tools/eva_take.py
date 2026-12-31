"""03 / EVA. A 1:1 service sequence for the third compute bay."""
import os
from limen_take import *
from palisade_take import station,surfacing
from gantry_take import mount

def shoot(root,parts):
    wd=Path(os.getenv('UMBRA_WORK',str(root/'work/eva')))
    out=Path(os.getenv('UMBRA_STUDIO',str(root/'outputs/Studio')))
    out.mkdir(exist_ok=True,parents=True)
    data=json.loads((wd/'eva.json').read_text('utf8'))
    plan=data['plan']
    assert len(plan)==720
    s,basis,studio=planet(root,plan,'EVA','bay 03',602)
    station(root,studio,basis,plan)
    meshes={o.name:o.data for o in parts}
    for ob in parts:bpy.data.objects.remove(ob,do_unlink=True)
    rack=[key for key in set(data['instances'].values()) if not key.startswith('Eva')]
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Coldplate.blend'),link=False) as (src,d):
        assert not set(rack)-set(src.objects), (rack,list(src.objects))
        d.objects=sorted(rack)
    meshes.update({tag:o.data for tag,o in zip(sorted(rack),d.objects)})
    surfacing(root)
    mounts={}
    for group in ('Bay 03','Restraints','Suit','Hard shell','Driver'):
        collection('03 / EVA · '+group)
        for name,key in data['instances'].items():
            tag='Bay 03' if key in rack else 'Restraints' if key in ('EvaDeck','EvaBootL','EvaBootR') else 'Hard shell' if key in ('EvaHelmet','EvaVisor','EvaChest') else 'Driver' if key in ('EvaTool','EvaBit','EvaGrip') else 'Suit'
            if tag!=group:continue
            o=mounts[name]=obj(name,meshes[key],basis)
            if name in data['staticParts']:
                mount(o,data['staticParts'][name]);continue
            for p in plan:
                mount(o,p['transforms'][name])
                for chan in ('location','rotation_quaternion'):
                    o.keyframe_insert(chan,frame=p['frame'])
            linear(o)
        print('BUILT',group,len(mounts),flush=True)
    assert len(mounts)==52
    collection('03 / EVA · Safety')
    cord=bpy.data.curves.new('Braided restraint','CURVE')
    cord.dimensions='3D'
    cord.bevel_depth=.0085
    cord.bevel_resolution=3
    cord.materials.append(mat('Braided steel','978677',.42,.365))
    path=cord.splines.new('POLY')
    path.points.add(28)
    wire=obj('Lifeline',cord,basis)
    wire['length_m']=1.383
    for p in plan:
        for j,(point,v) in enumerate(zip(path.points,p['line'])):
            point.co=(*cv(v),1)
            point.radius=1.43 if j<2 or j>26 else 1
            point.keyframe_insert('co',frame=p['frame'])
    linear(cord)
    collection('08 / EVA · Work lights')
    k=light('Warm panel bounce',basis,(19,19,31),(5,1.5,9),(1,.604,.373),2.3,6,10)
    k.data.type='SUN';k.data.angle=.349
    for p in plan[::5]+[plan[-1]]:
        k.data.energy=.369+1.423*p['disc'];k.data.keyframe_insert('energy',frame=p['frame'])
    linear(k.data)
    light('Earth · bounce',basis,(8,1.21,14.22),(5.19,1.4,9.25),(.571,.696,1),197,6.7,4.8)
    light('Bay 03 · rim',basis,(5.19,3.65,7.02),(5.83,1.48,9.41),(1,.791,.545),68,2.41,.79)
    light('Tray · soft light',basis,(6.43,2.51,9.57),(5,1.48,9.54),(1,.841,.715),8.8,.92,.41)
    for i,x in enumerate((-.193,.193)):
        light('Helmet · lamp '+str(i+1),mounts['EvaHelmet'],(x,.026,-.17),(x*.71,-.156,-.77),(.769,.899,1),.124,.038,.028)
    names=['Outside','Boot lock','Lifeline','Lower socket','Transfer','Gold visor','Lock','Return','Daybreak','Scale']
    lenses(s,basis,plan,names,
      [11.2,14,12,13,13.5,12.4,14.1,11,9.1,9],[-.598,-.12,-.079,-.046,-.077,-.081,-.092,-.176,-.645,-1.063],8)
    # The browser uses a travelling zoom, animated independently of focus.
    cameras={int(mark.camera.name[:2])-1:mark.camera for mark in s.timeline_markers}
    for p in plan:
        if p['camera'] in (8,9):
            c=cameras[p['camera']].data
            c.lens=10.125/math.tan(math.radians(p['fov']/2))
            c.keyframe_insert('lens',frame=p['frame'])
    for cam in cameras.values():linear(cam.data)
    publish(s,out,'EVA',602,
      '第三舱 · 舱外作业。第 602 帧为概念图机位。双靴锁定，右手紧握横梁，左手握住扭矩工具。\\n'
      'EVA · UMBRA 35. Ten cameras / 720 frames / 24 fps. Frame 602 matches the real-time hero camera.\\n'
      'Two sockets, 440 mm separation. Fixed wrists on working grips, solved elbow and knee arcs.\\n'
      '1.383 m tether, 29 samples. Keyed suit, cable, tools, sunlight, lens, focus, PV and radiator angles.\\n'
      'Fictional interaction for a game. No operational EVA guidance. Earth texture sources in docs/EARTH.md.\\n')
