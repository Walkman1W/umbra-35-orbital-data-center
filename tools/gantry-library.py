import bpy
from pathlib import Path
studio=Path(__file__).resolve().parent.parent/'outputs/Studio'
for name in ['Shipyard','Mandrel','FirstLight']:
    with bpy.data.libraries.load(str(studio/('UMBRA-35-'+name+'.blend')),link=False) as (src,target):
        print(name,','.join(v for v in sorted(src.meshes) if not v.endswith(('.001','.002')) and len(v)<52),flush=True)
