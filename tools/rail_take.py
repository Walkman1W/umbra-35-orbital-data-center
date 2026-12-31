"""R-35 / FIRST SHIFT. Editable 24 Hz camera and drive channel master."""
import os
from limen_take import *
from palisade_take import station,surfacing
from gantry_take import mount

def shoot(root,parts):
    wd=Path(os.getenv('UMBRA_WORK',str(root/'work/rail')))
    out=Path(os.getenv('UMBRA_STUDIO',str(root/'outputs/Studio')))
    out.mkdir(exist_ok=True,parents=True)
    data=json.loads((wd/'rail.json').read_text('utf8'))
    plan=data['plan']
    assert len(plan)==720
    s,basis,studio=planet(root,plan,'Rail','roof datum',602)
    station(root,studio,basis,plan)
    surfacing(root)
    meshes={o.name:o.data for o in parts}
    for o in parts:bpy.data.objects.remove(o,do_unlink=True)
    survey={}
    for tag in ['Track','Bogie','Mast','Optics']:
        collection('03 / R-35 · '+tag)
        for name,key in data['instances'].items():
            section='Track' if name in data['staticParts'] else 'Bogie' if key in ['RailClaw','RailTread','RailFollower','RailBody'] else 'Optics' if key in ['RailHead','RailGlass','RailWrist'] else 'Mast'
            if tag!=section:continue
            o=survey[name]=obj(name,meshes[key],basis)
            if section=='Track':
                mount(o,data['staticParts'][name]);continue
            for p in plan:
                mount(o,p['transforms'][name])
                for channel in ['location','rotation_quaternion']:
                    o.keyframe_insert(channel,frame=p['frame'])
            if key=='RailTread':o['contact_diameter_mm']=234
            if key=='RailFollower':o['contact_diameter_mm']=82
            linear(o)
        print('GROUP',tag,len(survey),flush=True)
    assert len(survey)==59
    s.frame_set(602)
    collection('08 / Shift lights')
    # Wide soft sources stand in for the deck and illuminated wing roots.
    k=light('Return · station',basis,(22,21,35),(0,4,0),(1,.674,.416),1.98,13,28)
    k.data.type='SUN';k.data.angle=.365
    for p in plan[::5]+[plan[-1]]:
        k.data.energy=.39+1.285*p['disc'];k.data.keyframe_insert('energy',frame=p['frame'])
    linear(k.data)
    light('Cold return · Earth',basis,(-4,9.37,15),(1.51,4,11),(.483,.661,1),641,6.1,12)
    light('Guide tube · grazing',basis,(7,6,9),(1.58,4,9),(1.,.721,.49),135,1.3,12)
    deck=survey['RailBody · 0']
    # The axle flood is attached to the moving trolley.
    light('Bogie inspection',deck,(1.03,.33,1.27),(.466,.056,.667),(.69,.859,1),2.27,.145,.104)
    light('Shift panel',deck,(-1.26,1.43,.278),(.166,.849,0),(.81,.886,1),9.13,.47,.94)
    light('Hood reflector',deck,(.16,1.29,2.89),(-.026,.436,.171),(1,.826,.646),19.1,1.43,.74)
    light('Reader',survey['RailHead · 0'],(.183,.009,.189),(.016,.033,1.13),(1,.705,.368),.684,.036,.066)
    lenses(s,basis,plan,['First shift','Flange','Wings','Approach','Lift','Reader','Fiducial','Return','R-35','Next bay'],
      [10,10.1,12,11,12,12.1,11,12,9.3,8.],[-2.26,-.125,-.573,-.274,-.186,.018,.003,-.11,-.394,-3.27],8)
    publish(s,out,'Rail',602,
      '第一班 · 逐光巡检车 R-35。第 602 帧为概念图机位，七处检测位，两路观测。\\n'
      'R-35 · UMBRA 35. 10 cameras / 720 frames / 24 fps. Frame 602 is the reference plate.\\n'
      '870 mm track. 234 mm drive tread. 82 mm return roller. 7.48 m bay pitch.\\n'
      'The orbital camera can be viewed through its own optics in shot 07.\\n'
      'Frames 1–720 use the interactive game trajectories and mounting matrices.\\n'
      'Original orbital engineering fiction. Global surface imagery from NASA GIBS.\\n')
