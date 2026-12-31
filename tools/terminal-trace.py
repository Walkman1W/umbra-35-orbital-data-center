"""Export world-space transforms of an already saved film for independent
comparison to the GLB player. Never executes embedded Blender text."""
from mathutils import Matrix as M,Vector as V
from pathlib import Path
import bpy,json,math
root=Path(__file__).resolve().parents[1]
scene=bpy.context.scene
basis=M.Rotation(math.pi/2,3,'X')
frame=scene.objects['Tangent · station frame']
def vec(o):
    v=o.matrix_world
    m=frame.matrix_world.inverted()@v
    p=basis.transposed()@m.translation
    p.z+=31.26
    q=(basis.transposed()@m.to_3x3()@basis).to_quaternion()
    return [*p,q.x,q.y,q.z,q.w]
poses=[]
names=[k+' | '+s for k in 'AB' for s in ('Fixed','Yaw','Pitch','Lens')]
for f in range(1,721):
    scene.frame_set(f)
    poses.append([vec(scene.objects[n]) for n in names])
    if f%120==0:print('POSE',f,scene.camera.name,flush=True)
(root/'work'/'terminal-trace.json').write_text(json.dumps(poses))
print('SAVED',len(poses),len(poses[0]))
