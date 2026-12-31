"""Stream the complete 4K Cycles shot to resumable, independently verified clips.

Launch in Blender with the saved UMBRA-35-Sunrise.blend or UMBRA-35-Patrol.blend.
Set FFMPEG to a local binary. UMBRA_DISK may point to a larger rendering volume.
"""
from pathlib import Path
import bpy,os,runpy,shutil,subprocess,time,json,hashlib,struct

root=Path(__file__).resolve().parents[1]
os.chdir(root)
ff=shutil.which(os.environ.get('FFMPEG','ffmpeg'))
if not ff:raise FileNotFoundError('Set FFMPEG to your FFmpeg executable')
is_patrol=Path(bpy.data.filepath).name=='UMBRA-35-Patrol.blend'
base=Path(os.environ.get('UMBRA_DISK',root))
render_script=root/'tools'/('patrol-render.py' if is_patrol else 'render-sunrise.py')
music=Path(os.environ.get('UMBRA_MUSIC','work/patrol-score/master.wav' if is_patrol else 'public/audio/dawn.mp3'))
if not music.is_file():raise FileNotFoundError(music)
os.environ['UMBRA_FRAMES']=''
os.environ['UMBRA_OUT']=str(base/'work'/'cinema'/('patrol' if is_patrol else 'reel'))
os.environ['UMBRA_CHECK']='1'
os.environ.setdefault('UMBRA_SCALE','100')
os.environ.setdefault('UMBRA_SPP','40')
rig=runpy.run_path(str(render_script))
s=rig['s'];folder=rig['folder']
preview=os.environ.get('UMBRA_PILOT')=='1'
width=3840*s.render.resolution_percentage//100
height=2160*s.render.resolution_percentage//100
if width%2 or height%2:raise ValueError('Use an even pixel width and height')
if not preview:assert (width,height)==(3840,2160)
# Every sample follows the same camera, time, exposure and revolute axes
# as the game rail. Use a centred shutter for motion in the macro shots.
end_frame=1440 if is_patrol else 720
if is_patrol:
    for marker in s.timeline_markers:
        cam=marker.camera
        if cam:
            i=int(cam.name[:2])
            if i in (1,2,3,4,5,7,8,10,11,12,13,14,15,16,17,18,19):
                cam.data.dof.use_dof=True
                cam.data.dof.aperture_fstop=6.3 if i in (3,4,11,16) else 4.0
                cam.data.dof.aperture_blades=9
s.render.use_motion_blur=True
s.render.motion_blur_shutter=.43
s.render.image_settings.compression=7
s.cycles.adaptive_min_samples=9
s.cycles.adaptive_threshold=.0175
s.render.use_file_extension=True
# Force a deterministic sequence and pin its provenance to the stored file.
def digest(file):return hashlib.sha256(Path(file).read_bytes()).hexdigest()
revision=digest(bpy.data.filepath)+digest(__file__)+digest(render_script)
version=hashlib.sha256((revision+str((width,height,s.cycles.samples,s.cycles.device,s.cycles.denoiser))).encode()).hexdigest()[:12]
folder=folder/version
folder.mkdir(exist_ok=True)
settings={'creationflags':getattr(subprocess,'CREATE_NO_WINDOW',0)}
def invoke(*args,**kw):
    return subprocess.run([ff,'-nostdin','-hide_banner','-v','error','-xerror',*args],check=True,**settings,**kw)
def verify(clip,total,with_audio=False):
    args=['-threads','4','-i',str(clip),'-map','0:v:0']
    if with_audio:args+=['-map','0:a:0']
    args+=['-progress','pipe:1','-f','null','-']
    progress=invoke(*args,stdout=subprocess.PIPE).stdout.decode('ascii',errors='replace').splitlines()
    frames=[int(line.split('=')[1].strip()) for line in progress if line.startswith('frame=')]
    if not frames or frames[-1]!=total or 'progress=end' not in progress:
        raise RuntimeError(('Invalid encoded frame count',frames[-1:],total))
def guard():
    if shutil.disk_usage(base).free<2470000000:raise OSError('Disk reserve')
ranges=[(138,141),(294,297),(401,406),(577,580)] if preview else [(1,72),(73,138),(139,210),(211,294),(295,378),(379,456),(457,534),(535,620),(621,720)]
edges=set()
if is_patrol:
    # Retain a keyframe and exact 1/24 s duration at every camera cut.
    ranges=[]
    for _,start,stop,k in rig['cuts']:
        edges.update([start,stop])
        if preview:
            if k in ('wake','inductor','tape','braid','chip','fingers','transfer','horizon'):
                mid=(start+stop)//2
                ranges.append((mid-2,mid+2))
        else:
            for a in range(start,stop+1,72):ranges.append((a,min(stop,a+71)))
clips=[]
count=0
now=time.perf_counter()
print('BLEND',version,'resolution',width,height,'preview',preview,flush=True)
for start,end in ranges:
    guard()
    prefix='%03d_%03d'%(start,end)
    out=folder/(prefix+'.mp4')
    meta=folder/(prefix+'.json')
    part=folder/(prefix+'.rendering.mp4')
    total=end-start+1;count+=total
    clips.append("file '"+out.name+"'\nduration %.9f"%(total/24))
    if out.is_file() and meta.is_file() and json.loads(meta.read_text())['digest']==digest(out):
        verify(out,total)
        print('REUSE',out,flush=True)
        continue
    vf='scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p'
    if start==1:vf+=',fade=in:st=0:d=0.45'
    if end==end_frame:vf+=',fade=out:st=%.6f:d=0.65'%((total-16)/24)
    ffargs=[ff,'-nostdin','-hide_banner','-v','error','-xerror','-y','-framerate','24','-f','image2pipe','-vcodec','png','-threads','2','-i','pipe:0',
        '-map','0:v:0','-an','-filter_threads','3','-vf',vf,
        '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
        '-c:v','libx264','-crf','14','-preset','medium','-threads','5','-g','48','-bf','3','-video_track_timescale','24000',str(part)]
    child=subprocess.Popen(ffargs,stdin=subprocess.PIPE,**settings)
    sequence={}
    cache=folder/'stage.png'
    try:
        for f in range(start,end+1):
            guard()
            s.frame_set(f)
            # Two neighbouring film shots may differ by a half orbit or
            # 18 m of actuator travel. Never integrate across a cut.
            if is_patrol:s.render.motion_blur_shutter=.0001 if f in edges else .43
            s.render.filepath=str(cache)
            bpy.ops.render.render(write_still=True)
            data=cache.read_bytes()
            assert data.startswith(b'\x89PNG') and struct.unpack('>II',data[16:24])==(width,height)
            sequence[f]=hashlib.sha256(data).hexdigest()
            child.stdin.write(data)
            print('FRAME',f,s.camera.name,round(time.perf_counter()-now,1),'sec',flush=True)
    finally:
        try:child.stdin.close()
        finally:rc=child.wait()
    if rc!=0:raise OSError('FFmpeg exited with code '+str(rc))
    if len(set(sequence.values()))!=total:raise ValueError('Duplicate frame detected')
    verify(part,total)
    part.replace(out)
    meta.write_text(json.dumps(dict(start=start,end=end,sequence=sequence,digest=digest(out)),indent=2))
    print('VERIFIED',out.name,flush=True)
manifest=folder/'clips.ffconcat'
manifest.write_text('ffconcat version 1.0\n'+'\n'.join(clips)+'\n')
if not preview:assert count==end_frame
guard()
movie=folder/'master.mp4' if preview else base/'outputs'/('UMBRA-35-Dawn-Patrol-Cycles.mp4' if is_patrol else 'UMBRA-35-Sunrise-Cycles.mp4')
movie.parent.mkdir(parents=True,exist_ok=True)
metadata=[]
if not preview and is_patrol:
    meta=folder/'chapters.ffmeta'
    sections=[';FFMETADATA1']
    for n,a,b,k in rig['cuts']:
        sections.extend(['[CHAPTER]','TIMEBASE=1/24','START='+str(a-1),'END='+str(b),'title='+n])
    meta.write_text('\n'.join(sections)+'\n')
    metadata=['-f','ffmetadata','-i',str(meta),'-map_chapters','2']
sound='anull' if is_patrol else 'volume=5.5dB,afade=t=in:st=0:d=0.45,afade=t=out:st=28.4:d=1.59'
tmp=folder/'mix.mp4'
invoke('-y','-f','concat','-safe','1','-i',str(manifest),'-i',str(music),*metadata,'-map','0:v:0','-map','1:a:0',
       '-c:v','copy','-af',sound,'-c:a','aac','-b:a','256k',
       '-movflags','+faststart','-t','%.6f'%(count/24),'-metadata','title=UMBRA 35 | '+('Dawn Patrol' if is_patrol else 'Sunrise')+' · Cycles',
       '-metadata','comment=Editable Blender camera study, adapted from the interactive First Light sequence',str(tmp))
verify(tmp,count,True)
tmp.replace(movie)
print('FINISHED',count,movie,movie.stat().st_size,'bytes',round(time.perf_counter()-now,1),'sec',flush=True)
