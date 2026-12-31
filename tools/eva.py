"""UMBRA 35 · EVA. Run with Blender --background --factory-startup.
One metre = one unit. The asset is a collection of joint-local parts.
The web and native pose players share the same mount matrices.
"""
import os,sys,math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from u35_parts import *
collection('01   /   EVA   ·   First shift')
from eva_parts import *
import eva_head
parts=[eva_head.helmet(),eva_head.eyeshade(),eva_head.chest()]
if not os.getenv('UMBRA_UPPER_ONLY'):
    import eva_limbs,eva_bay
    parts+=eva_limbs.generate()+eva_bay.generate()
bpy.context.view_layer.update()
n=int(os.getenv('UMBRA_AO','0'))
tot=[0,0]
for ob in parts:
    mesh=ob.data
    mesh.calc_loop_triangles()
    print('PART',ob.name,len(mesh.vertices),len(mesh.loop_triangles),flush=True)
    tot[0]+=len(mesh.vertices)
    tot[1]+=len(mesh.loop_triangles)
    if n and ob.name!='EvaVisor':vertex_shade(ob,n)
print('TOTAL',len(parts),tot,flush=True)
if os.getenv('UMBRA_NATIVE_ONLY','0')!='1':export('eva',vertex_colors=bool(n))
if os.getenv('UMBRA_CHECK','0')=='1':
    from eva_guard import inspect
    inspect(ROOT,parts)
if os.getenv('UMBRA_SHOT','0')=='1':
    from eva_take import shoot
    shoot(ROOT,parts)
