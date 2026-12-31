"""Shared TERN flight hardware for clean .blend assembly and upgrade passes.
No scene reset or mutation on import. The visitor's origin is the passive seal.
"""
import bpy,math,json
from mathutils import Vector as V, Matrix as M
B=M.Rotation(math.pi/2,4,'X')
BT=B.transposed()
def xf(raw):
    return B@M([raw[j:j+4] for j in range(0,16,4)]).transposed()@BT
def cv(p):
    return V((p[0],-p[2],p[1]))
def assembly(sources,hull,tray,fixtures,focus=.043):
    windows=[]
    for key,instances in fixtures.items():
        mesh=sources['Tern'+key]
        for i,place in enumerate(instances):
            node=bpy.data.objects.new('Tern · %s %02d'%(key,i+1),mesh)
            tray.objects.link(node)
            node.parent=hull
            node.rotation_mode='QUATERNION'
            node.matrix_basis=xf(place)
            if key=='Glass':
                node.location.y-=focus
                windows.append(node)
    return windows
def flight(root,craft,tray):
    studio=root/'outputs/Studio'
    with (root/'work/ternTake.json').open(encoding='utf8') as f:
        places=json.load(f)['places']
    names=['Tern'+key for key in places]
    with bpy.data.libraries.load(str(studio/'UMBRA-35-Tern.blend'),link=False) as (src,d):
        assert set(names).issubset(src.objects)
        d.objects=names[:]
    source={k:o.data for k,o in zip(names,d.objects)}
    base=bpy.data.objects.new('TERN · forward seal',None)
    tray.objects.link(base)
    base.parent=craft
    base.location=cv((0,0,-.635))
    assembly(source,base,tray,places)
    for o in d.objects:bpy.data.objects.remove(o)
    return base
