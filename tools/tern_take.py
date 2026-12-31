"""Standalone camera flight around the Tern. Reuse the source of the
Limen atmosphere and let the game command all nozzle lights and lenses.
"""
from limen_take import *
from visitor import assembly,xf
def shoot(root,parts):
    data=json.loads((root/'work/ternTake.json').read_text('utf8'))
    plan=data['plan']
    assert len(plan)==720
    s,basis,studio=planet(root,plan,'Tern','optical axis',564)
    for p in parts:p.hide_render=p.hide_viewport=True
    collection('02  /  Arrival')
    hull=obj('Freighter · forward seal',None,basis)
    hull.rotation_mode='QUATERNION'
    hull.matrix_basis=xf(data['hull'])
    hull['axis']='Three +Z aft. Launch plane +635 mm'
    glass=assembly({o.name:o.data for o in parts},hull,groups['02  /  Arrival'],data['places'],0)
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Limen.blend'),link=False) as (src,d):
        d.objects=['LimenSaddle']
    obj('Three keepers',d.objects[0].data,hull)
    bpy.data.objects.remove(d.objects[0])
    collection('03  /  Pulse diagnostics')
    # Display the same command envelope as the real-time diagnostic overlay.
    # Trace lighting at the nozzle only. Cold gas has no visible flame.
    jets=[]
    for i,j in enumerate(data['jets']):
        pos=V(j['at'])+V(j['axis'])*.069
        spot=obj('Pulse %02d · %s'%(i+1,j['name']),bpy.data.lights.new('Jet %02d'%(i+1),'POINT'),hull,cv(pos))
        spot.data.color=(.288,.609,1.)
        spot.data.shadow_soft_size=.106
        spot.data.energy=0
        jets.append(spot)
    for i,p in enumerate(plan):
        f=p['frame']
        for o in glass:
            o.location.y=-(.964+p['focus'])
            o.keyframe_insert('location',index=1,frame=f)
        burns=dict(p['burns'])
        for j in set(burns).union(dict(plan[max(i-1,0)]['burns']),dict(plan[min(i+1,len(plan)-1)]['burns'])):
            lamp=jets[j].data
            lamp.energy=6.45*burns.get(j,0)
            lamp.keyframe_insert('energy',frame=f)
    for o in glass:linear(o)
    for j in jets:linear(j.data)
    collection('08  /  Orbital bounce')
    for label,at,aim,color,power,w,h in [
        ('Earthlight',(-9.73,-12.82,.38),(1,0,6),(.417,.612,1.),1360,7.3,12.7),
        ('Daybreak',(13.216,11.27,9.02),(2.,2.,7.11),(1.,.776,.549),2120,11.6,5.4),
        ('Apron',(-2.43,8.343,-7.32),(0,.43,1.39),(.489,.683,1.),586,7.34,2.13),
        ('Sunward rim',(4.61,-6.48,18.31),(0,1.22,6.84),(1.,.481,.225),1722,9.21,1.08)]:
        light(label,hull,at,aim,color,power,w,h)
    lenses(s,basis,plan,['Release','Navigator','Call sign','Umbilical','Blanket','Braking','Tern','Seal'],
           [8,8.6,8,11,12,9,10,8.6],[-.81,-.156,-.013,-.68,.269,-.222,-1.583,-.286],hero=6)
    publish(s,studio,'Tern',564,'地影 35 / 燕鸥 · 无人货运船。第 564 帧为低轨日出长焦机位。\n'
        '24 fps, metres. Camera cuts and focal group travel follow the game clock.\n'
        'The ship datum is the passive seal, shared with Limen.\n'
        'Collection 03 illustrates valve commands with blue witness lights.\n'
        'Hide this collection for an unassisted view of cold gas operation.\n'
        'Original vehicle for an educational game. No mission endorsement.\n')
