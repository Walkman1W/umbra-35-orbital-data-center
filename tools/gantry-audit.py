"""Compare an independently re-opened Gantry master with the exported game command sequence."""
import bpy,math,json,os
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V,Matrix as M
work=Path(os.environ['UMBRA_WORK'])
doc=json.loads((work/'crane.json').read_text('utf8'))
s=bpy.context.scene
B=M.Rotation(math.pi*.5,4,'X')
origin=s.objects['Gantry · travel datum']
parts=list(doc['instances'].keys())
slot={n:s.objects[n] for n in parts}
images={q.name:len(q.packed_file.data) if q.packed_file else 0 for q in bpy.data.images if q.source=='FILE' and q.users}
assert all(images.values())
skip=int(os.getenv('UMBRA_SKIP','1'))
eye=axis=delta=solar=0
marker=list(s.timeline_markers)
def compare(d,A):
    return max(abs(v-A[i%4][i//4]) for i,v in enumerate(d))
for q in doc['plan'][::skip]:
    f=q['frame']
    s.frame_set(f)
    c=s.camera
    assert c.name.startswith('%02d '%(q['camera']+1)),(f,c.name,q['camera'])
    p=c.matrix_basis
    eye=max(eye,(p.translation-B@V(q['pos'])).length)
    aim=(B.to_3x3()@(V(q['look'])-V(q['pos']))).normalized()
    axis=max(axis,(aim-p.to_3x3()@V((0,0,-1))).length)
    mat=origin.matrix_world
    au=(s.objects['Solar image | geometric occultation'].location-mat.translation).normalized()
    solar=max(solar,(au-mat.to_3x3()@B.to_3x3()@V(q['sun'])).length)
    for name,a in (dict(q['transforms'],**doc['staticParts']) if f==1 else q['transforms']).items():
        delta=max(delta,compare(a,B.transposed()@slot[name].matrix_basis@B))
    if f%120==1:print('CHECK',f,delta,axis,flush=True)
faces={}
def tree(name):
    ob=slot[name]
    m=ob.matrix_basis
    v=[m@p.co for p in ob.data.vertices]
    k=ob.data.name
    if k not in faces:faces[k]=[tuple(f.vertices) for f in ob.data.polygons]
    a=faces[k]
    return BVHTree.FromPolygons(v,a),v,a
def pairs(name):
    return [n for n in parts if n.split(' · ')[0]==name]
def report(f):
    s.frame_set(f)
    data={}
    hits={}
    touching={}
    # Separate by 0.1 mm normal to the intended contact patches.
    # Retain raw overlap counts and report anything persisting as interference.
    planes={'FarWheel':('FarRail',.0001),'FarReturn':('FarRail',-.0001),
        'FarRam4':('FarSocket',.0001),'FarFace':('Berth',.0001)}
    def get(n):
        if n not in data:data[n]=tree(n)
        return data[n]
    def check(a,b):
        if a==b:return
        first,second=get(a),get(b)
        p=first[0].overlap(second[0])
        if len(p)>0:
            kind=a.split(' · ')[0]
            if kind in planes and b.startswith(planes[kind][0]):
                shift=V((0,0,planes[kind][1]))
                diff=BVHTree.FromPolygons([x+shift for x in first[1]],first[2])
                if not diff.overlap(second[0]):
                    touching[a+' / '+b]=len(p)
                    return
            i=p[0][0]
            v=B.to_3x3().transposed()@first[1][first[2][i][0]]
            hits[a+' / '+b]=[len(p),[round(n,4) for n in v]]
    q=doc['plan'][f-1]
    pos=q['transforms']['FarBridge · 0'][14]
    deck=round((21.17+.54-pos)/7)
    near=['FarRail · '+str(i+side) for i in range(max(0,deck-1),min(7,deck+2)) for side in (0,7)]
    # Sweep the moving hardware against rail, neighbours and payload.
    for tag in ['FarWheel','FarReturn','FarBridge']:
        for a in pairs(tag):
            if tag!='FarBridge':check(a,'FarBridge · 0')
            for b in near:check(a,b)
    for i in range(5):
        a='FarRam'+str(i)+' · 0'
        check(a,'FarBridge · 0')
        if i:check(a,'FarRam'+str(i-1)+' · 0')
    check('FarRam4 · 0','FarSocket · 0')
    check('FarSocket · 0','FarCollet · 0')
    for a in ['Stack · cargo','FarCabin · cargo','FarFace · cargo']:
        for b in ['FarBridge · 0','FarCollet · 0','FarSocket · 0']+near+[
                n for n in parts if n.endswith(('R3','R4','R5'))]:
            check(a,b)
        for b in [n for n in parts if doc['instances'][n] in ['Berth','Receiver','Stern']]:check(a,b)
    if f==707:
        for a in pairs('FarRail')[:7]:
            for b in [n for n in parts if doc['instances'][n] in ['Yoke','Drum','Array']]:
                check(a,b)
    print('POSE',f,len(hits),list(hits.keys())[:4],flush=True)
    interfaces[str(f)]=touching
    return hits
interfaces={}
poses={str(f):report(f) for f in [1,123,152,195,298,338,388,417,468,496,572,609,707,789,816,829,886,960]}
out={'instances':len(parts),'cuts':len(marker),'frames':len(doc['plan']),'stride':skip,'images':images,
    'linkedObjects':[o.name for o in s.objects if o.library],'maxTransform':delta,
    'maxEye':eye,'maxAim':axis,'maxSun':solar,'contacts':poses,'tangentPairs':interfaces}
(work/'gantry-audit.json').write_text(json.dumps(out,indent=2),'utf8')
print('MAX ERRORS',eye,axis,delta,solar,'IMAGES',images,'LINKS',out['linkedObjects'],flush=True)
