"""Upgrade the visitor in the original Limen .blend. Safe to repeat."""
import sys,bpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from visitor import flight
s=bpy.context.scene
assert s.name=='UMBRA 35  /  Limen'
craft=s.objects['Visiting ship · cargo datum']
old=s.objects.get('Flight 02')
if old:
    assert old.parent==craft and old.type=='MESH'
    tray=old.users_collection[0]
    base=flight(root,craft,tray)
    bpy.data.objects.remove(old,do_unlink=True)
    assert len(base.children)==42
    s.frame_set(314)
    bpy.context.preferences.filepaths.save_version=0
    dest=root/'outputs/Studio/UMBRA-35-Limen.blend'
    assert Path(bpy.data.filepath).resolve()==dest.resolve()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
    print('UPGRADED',len(base.children),s.camera.name)
else:assert len(s.objects['TERN · forward seal'].children)==42
