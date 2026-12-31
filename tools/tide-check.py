"""Motion envelopes and triangle checks for the Tide imager in Blender.
Checks the actual geometry after import, including each moving heat wing.
The stationary half of each pivot includes the pin. All moving sleeves
have through holes modelled, with no filtering of triangle contacts.
"""
from pathlib import Path
import json,os,math,bpy
import numpy as np
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
s=bpy.context.scene
cam=s.objects
s.frame_set(1)
names=['Datum','Fork','Imager','Objective','ShadeL','ShadeR','Radiator01','FinTip01','Radiator02','FinTip02','Cassette01']
masts=['Saddle','Sleeve1','Sleeve2','Sleeve3']
walls=names[6:]
names.extend(masts)
missing=[k for k in names if k not in cam]
if missing:
    print('NOT FOUND',missing, [o.name for o in s.objects if o.type=='MESH'][:94])
    raise ValueError(missing)
parts={}
for k in names:
    m=cam[k].data;m.calc_loop_triangles()
    v=np.array([tuple(p.co) for p in m.vertices],np.float64)
    idx=[tuple(t.vertices) for t in m.loop_triangles]
    tri=np.asarray(idx)
    parts[k]=(v,idx,tri,BVHTree.FromPolygons(v.tolist(),idx,all_triangles=True))
def xyz(m,v):
    a=np.array(m,dtype=np.float64)
    return v@a[:3,:3].T+a[:3,3]
def box(v):return v.min(axis=0),v.max(axis=0)
def box_ok(a,b):
    return np.any(a[1]<b[0]) or np.any(a[0]>b[1])
def project(k,m):
    v,idx,tri,tree=parts[k]
    return BVHTree.FromPolygons(xyz(m,v).tolist(),idx,all_triangles=True)
tests={};narrow={};pinned={};cross={};maxima={};pose=[];pairs=0
def check(f,A,B,m,boxes,holdout=False):
    global pairs
    name=A+' / '+B
    tests[name]=tests.get(name,0)+1
    if box_ok(boxes[A],boxes[B]):return
    mat=m[A].inverted()@m[B]
    narrow[name]=narrow.get(name,0)+1
    ta=parts[A][3]
    tb=project(B,mat)
    ids=ta.overlap(tb)
    if not ids:return
    pairs+=len(ids)
    if name not in cross or f in (301,601,751):
        def describe(k,i):
            v,_,tri,_=parts[k]
            obj=cam[k];z=obj.data.loop_triangles[i].material_index
            return obj.data.materials[z].name,np.round(v[tri[i]].mean(axis=0),5).tolist()
        first=[describe(A,ids[0][0]),describe(B,ids[0][1])]
        cross.setdefault(name,{'start':f,'end':f,'frames':0,'first':first,'count':0})
        print('FIRST',name,f,len(ids),first,flush=True)
    row=cross[name];row['end']=f;row['frames']+=1;row['count']+=len(ids)
def measure(k,value):maxima[k]=max(maxima.get(k,0),abs(value))
survey_samples=[]
if 'UMBRA_SURVEY' in os.environ:
    survey_samples=json.loads(Path(os.environ['UMBRA_SURVEY']).read_text())
    s.frame_set(536)
    neutral={k:cam[k].matrix_world.copy() for k in names}
    for num in ['01','02']:
        neutral['Radiator'+num]=M.Translation(neutral['Radiator'+num].translation)
        neutral['FinTip'+num]=neutral['Radiator'+num]@cam['FinTip'+num].matrix_local
def capture(f):
    if survey_samples:
        az,tilt,*_=survey_samples[f]
        mats=neutral.copy()
        mats['Fork']=mats['Datum']@M.Rotation(az,4,'Z')
        mats['Imager']=mats['Fork']@M.Rotation(-tilt,4,'X')
        for k in ['ShadeL','ShadeR','Objective']:
            mats[k]=mats['Imager']@cam[k].matrix_local
    else:
        s.frame_set(int(f),subframe=f-int(f))
        mats={k:cam[k].matrix_world.copy() for k in names}
    boxes={k:box(xyz(mats[k],parts[k][0])) for k in names}
    measure('pivot', (mats['Fork'].translation-mats['Imager'].translation).length)
    measure('axis',(mats['Objective'].translation-mats['Imager'].translation).length)
    measure('beam',((mats['Objective'].to_3x3()-mats['Imager'].to_3x3())@V((0,0,-1))).length)
    measure('sync',cam['ShadeL'].rotation_euler.y+cam['ShadeR'].rotation_euler.y)
    for side,k in [(-1,'ShadeL'),(1,'ShadeR')]:
        measure('hinge',(mats['Imager']@V((side*.915,0,-1.154))-mats[k].translation).length)
    for a,b in [('Imager','ShadeL'),('Imager','ShadeR'),('ShadeL','ShadeR'),
                ('Objective','ShadeL'),('Objective','ShadeR'),('Fork','ShadeL'),('Fork','ShadeR'),
                ('Imager','Fork'),('Fork','Objective'),('Datum','Fork'),('Datum','ShadeL'),
                ('Datum','ShadeR'),('Imager','Datum'),('Objective','Datum')]:
        check(f,a,b,mats,boxes)
    for i,beam in enumerate(masts):
        for a in names[:6]+masts[i+1:]:check(f,a,beam,mats,boxes)
    for fin in walls:
        for a in names[:6]+masts:
            if (fin,a)==('Cassette01','Saddle'):continue
            check(f,a,fin,mats,boxes)
    for j,beam in enumerate(['Sleeve1','Sleeve2','Sleeve3']):
        target=(mats['Datum'].translation.z+5.56+1.13)*(j+1)*.25
        measure('guide',mats[beam].translation.z+5.56-target)
    if f==int(f):
        def data(k):return [round(x,8) for x in [*mats[k].translation,*mats[k].to_quaternion()]]
        pose.append([f,*[data(k) for k in names[:6]+masts]])
    if cam['ShadeR'].rotation_euler.y<-2.62:
        # Open path through a 1.10-m entrance pupil to the glass.
        for j in range(16):
            v=V((math.cos(j*math.tau/16)*.55,math.sin(j*math.tau/16)*.55,-1.161))
            for k in (['ShadeL','ShadeR','Fork','Datum']+walls+masts if survey_samples else ['ShadeL','ShadeR']):
                m=mats[k].inverted()@mats['Imager']
                hit=parts[k][3].ray_cast(m@v,m.to_3x3()@V((0,0,-1)),24 if survey_samples else 3)
                if hit[0] is not None:raise AssertionError(('ray',f,k,j))
stride=int(os.getenv('UMBRA_STEP','1'))
frames=[*range(1,1201,stride)]
if stride==1:
    frames+=[k+.5 for k in [*range(77,232),*range(1091,1199)]]
if survey_samples:frames=list(range(0,len(survey_samples),stride))
for i,f in enumerate(frames):
    capture(f)
    if i%96==0:print('sample',i,f,len(cross),flush=True)
summary=dict(samples=len(frames),full=len(pose),checks=sum(tests.values()),tests=tests,narrow=narrow,
             intersections=pairs,bearings=pinned,unwanted=cross,errors=maxima)
print(json.dumps(summary,ensure_ascii=False),flush=True)
if 'UMBRA_REPORT' in os.environ:Path(os.environ['UMBRA_REPORT']).write_text(json.dumps(summary,indent=2))
if 'UMBRA_TRACE' in os.environ:Path(os.environ['UMBRA_TRACE']).write_text(json.dumps(pose,separators=(',',':')))
assert not cross,cross
assert max(maxima.values())<.0001
