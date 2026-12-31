"""Read an unopened PALISADE project, with no imports from the authoring scripts."""
from pathlib import Path
from mathutils import Matrix as M,Vector as V
import bpy,json,math
root=Path(__file__).resolve().parents[1]
plan=json.loads((root/'work/palisadeTake.json').read_text('utf8'))
s=bpy.context.scene
objects=s.objects
basis=objects['Palisade · centre'];plate=objects['P07 · saddle frame']
B=M.Rotation(math.pi*.5,4,'X')
def mat(m):return B@M([m[j:j+4] for j in range(0,16,4)]).transposed()@B.transposed()
def cv(q):return V((q[0],-q[2],q[1]))
err={};count={}
def check(k,v):
    err[k]=max(err.get(k,0),abs(float(v)))
def test(k,a,b):
    check(k+'Position',(a.translation-b.translation).length)
    check(k+'Rotation',max((a.col[j]-b.col[j]).length for j in range(3)))
    check(k+'Scale',a.to_3x3().determinant()-1)
ind=[objects['PalisadeSignal'+str(j+1)] if j else objects['PalisadeSignal'] for j in range(3)]
tex=[im for im in bpy.data.images if im.source=='FILE' and im.users>0]
unpacked=[im.name for im in tex if im.filepath and not im.packed_file]
print('MAPS',len(tex),unpacked)
for p in plan['plan']:
    s.frame_set(p['frame'])
    c=s.camera
    assert c.name.startswith('%02d'%(p['camera']+1))
    count[c.name]=count.get(c.name,0)+1
    inv=basis.matrix_world.inverted()
    camera=inv@c.matrix_world
    check('eye',(camera.translation-cv(p['pos'])).length)
    check('axis',(-camera.col[2].to_3d()-(cv(p['look'])-cv(p['pos'])).normalized()).length)
    check('field',2*math.degrees(math.atan(10.125/c.data.lens))-p['fov'])
    test('saddle',inv@plate.matrix_world,mat(plan['mount']))
    local=plate.matrix_world.inverted()
    for i,item in enumerate(p['parts']):
        for k,t in [('core','Core' if not i else 'Core2'),('collar','Lock' if not i else 'Lock2'),('button','Cold' if i else 'Hot')]:
            test(k,local@objects['Palisade'+t].matrix_world,mat(item[k]))
    if p['frame'] in (1,190,205,228,404,549,570,720):
        print('GAUGE',p['frame'],round(p['level'],2),[round(g.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value/5.83,3) for g in ind],flush=True)
    for j,o in enumerate(ind):
        test('lamp',local@o.matrix_world,mat(plan['indicators'][j]))
        val=o.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value
        check('lampLevel',val/5.83-max(0,min(1,p['level']-j)))
    for k,n in [('Drum',14),('Array',14),('Radiator',12)]:
        for j in range(n):
            o=objects[k+'%02d'%(j+1)]
            q=(90-p['shade'])*(1 if j%2==0 else -1) if k=='Radiator' else p['tilt' if not j%2 else 'portTrim']
            expected=M.Rotation(-math.radians(q),3,'Y')@M.Rotation(math.pi if (k!='Radiator' and j%2) else 0,3,'Z')
            rot=o.matrix_basis.to_3x3()
            check(k+'Roll',max((rot.col[h]-expected.col[h]).length for h in range(3)))
report={'objects':len(objects),'textures':len(tex),'unpacked':unpacked,'shots':count,'maxima':err}
print(report)
(root/'work/experiments/palisade-saved.json').write_text(json.dumps(report,indent=2),'utf8')
assert not unpacked and len(count)==8 and sum(count.values())==720
assert max(err.values())<.00018
