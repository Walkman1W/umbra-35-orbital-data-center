"""Independent Blender mesh checks. Rigid hard points and visible optics.
Exclude mating surfaces from interference counts. Validate socket axes
and boresight separately. Raw local coordinates are Blender Z-up.
"""
import os,json,math,bpy
from pathlib import Path
from mathutils import Vector as V,Matrix as M
from mathutils.bvhtree import BVHTree
from collections import Counter

def inspect(root,parts):
    wd=Path(os.environ['UMBRA_WORK'])
    data=json.loads((wd/'eva-check.json').read_text('utf8'))
    meshes={o.name:o.data for o in parts}
    B=M.Rotation(math.pi/2,4,'X')
    def move(a):
        return B@M([a[i:i+4] for i in range(0,16,4)]).transposed()@B.transposed()
    for kit,selected in [('Coldplate',['Drawer','Way','Interlock','Cupboard']),('FirstLight',['Port','Cassette01'])]:
        with bpy.data.libraries.load(str(root/('outputs/Studio/UMBRA-35-'+kit+'.blend'))) as (a,b):
            b.objects=[k for k in a.objects if k in selected]
        for ob in b.objects:meshes[ob.name]=ob.data
    assert set(data['fixtures'])<=set(meshes),list(meshes)
    atlas={}
    for key,m in meshes.items():
        vertices=[v.co.copy() for v in m.vertices]
        m.calc_loop_triangles()
        faces=[tuple(f.vertices) for f in m.loop_triangles]
        limits=[(min(q[i] for q in vertices),max(q[i] for q in vertices)) for i in range(3)]
        corners=[V((x,y,z)) for x in limits[0] for y in limits[1] for z in limits[2]]
        atlas[key]=(vertices,faces,corners)
    class Part:
        def __init__(self,name,a,which=0):
            self.key=name;self.n=which;self.m=a
            self.v,self.faces,box=atlas[name]
            self.bound=[a@c for c in box]
            self.lo=[min(p[k] for p in self.bound) for k in range(3)]
            self.hi=[max(p[k] for p in self.bound) for k in range(3)]
            self.tree=None
        def surface(self):
            if self.tree is None:self.tree=BVHTree.FromPolygons([self.m@v for v in self.v],self.faces,all_triangles=True)
            return self.tree
        def count(self,o):
            if any(self.lo[i]>o.hi[i] or o.lo[i]>self.hi[i] for i in range(3)):return 0
            return len(self.surface().overlap(o.surface()))
    fixed=[Part(k,move(v),i) for k,ms in data['fixtures'].items() for i,v in enumerate(ms)]
    adjacent=['Deck Cupboard','Deck Port','Deck Drawer','Deck Cassette01','Deck Hold','Deck BootL','Deck BootR','Waist Chest',
        'Waist ThighL','Waist ThighR','Chest Helmet','Helmet Visor','Chest UpperL','Chest UpperR','Grip Tool','Hold ForeR',
        'Grip ForeL','Tool Bit','Bit Drawer','Deck Bit']
    for side in ['L','R']:adjacent+=['Thigh'+side+' Shin'+side,'Shin'+side+' Boot'+side,'Upper'+side+' Fore'+side]
    pairs={frozenset(row.split(' ')) for row in adjacent}
    counts=Counter();first={};tests=0
    print('CHECK',len(fixed),len(data['plan']),data['stats'],flush=True)
    cache={}
    for i,row in enumerate(data['plan']):
        movable=[]
        for key,v in row['mast'].items():
            t=(key,tuple(v))
            if t not in cache:
                other=Part(key,move(v))
                if key in ['EvaDeck','EvaBootL','EvaBootR','EvaHold']:cache[t]=other
            else:other=cache[t]
            for ob in movable+fixed:
                pair=frozenset([a.removeprefix('Eva') for a in [key,ob.key]])
                if pair in pairs:continue
                tests+=1
                n=other.count(ob)
                if n and os.getenv('UMBRA_CONTACT') and key=='EvaVisor' and ob.key=='EvaChest' and i in (0,9,16):
                    info=Counter();local=[];visor=[]
                    for f1,f2 in other.surface().overlap(ob.surface()):
                        a=meshes[ob.key]
                        tri=a.loop_triangles[f2]
                        info[a.materials[tri.material_index].name]+=1
                        local+=[ob.v[t] for t in ob.faces[f2]]
                        visor+=[other.v[t] for t in other.faces[f1]]
                    def ranges(q):
                        return [[round(min(x[j] for x in q),4),round(max(x[j] for x in q),4)] for j in (0,2,1)]
                    print('NECK',i,info,ranges(local),ranges(visor),flush=True)
                if n:
                    name=key+' / '+ob.key
                    counts[name]+=1
                    if name not in first:first[name]=[i,row['tag'],ob.n,n]
            movable.append(other)
        target=V((-.372,-.156,.184+.44*row['k']['row']))
        if row['tag']=='seat':
            tip=move(row['mast']['EvaBit'])@V((0,0,0))
            assert (tip-target).length<.00001
        for ob in movable+fixed:
            if ob.key in ['EvaDeck','EvaWaist']:continue
            for x,y,z in row['tether'][1:-1]:
                v=V((x,-z,y))
                if any(v[j]<ob.lo[j]-.009 or v[j]>ob.hi[j]+.009 for j in range(3)):continue
                p,N,face,dist=ob.surface().find_nearest(v,.0085)
                if p is not None:
                    name='Line / '+ob.key
                    counts[name]+=1
                    if name not in first:first[name]=[i,row['tag'],ob.n,dist]
                    break
        if i%10==0:print('POSE',i,tests,dict(counts),flush=True)
    report={**data['stats'],'tests':tests,'poses':len(data['plan']),'contacts':dict(counts),'first':first,'paired':adjacent}
    (wd/('eva-guard-'+os.getenv('UMBRA_TRIAL','0')+'.json')).write_text(json.dumps(report,indent=2),'utf8')
    print('CHECKED',tests,dict(counts),flush=True)
