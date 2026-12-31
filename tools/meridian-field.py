"""Generate a calibrated local 3-D stratigraphy field in Blender.
Run from a clean Blender process. The output is data, RGB are independent
linear channels. This is a visual model, not measured cloud top height."""
import bpy, numpy as np, os, json, zlib, struct, math, hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
earth=root/'public'/'earth'
out=Path(os.getenv('UMBRA_OUT',str(root/'work'/'meridian')))
out.mkdir(exist_ok=True,parents=True)
if bpy.data.filepath:raise RuntimeError('Start from factory settings')
# Ground sampling distance is 2 km on the reference sphere. All heights
# are in km relative to mean sea level.
w,h=3072,1920
f=np.float32
x=np.arange(w,dtype=f)[None,:]+.5
y=np.arange(h,dtype=f)[:,None]+.5
rng=np.random.default_rng(350035)
def sat(t):return np.clip(t,0.,1.)
def herm(t):return t*t*(3.-2.*t)
def ease(a,b,x):return herm(sat((x-a)/(b-a)))
def lerp(a,b,w):return a+(b-a)*w
def sample(field,X,Y,smooth=False):
    ny,nx=field.shape
    X=np.clip(X,0,nx-1.001);Y=np.clip(Y,0,ny-1.001)
    x0=np.floor(X).astype('i');y0=np.floor(Y).astype('i')
    u=X-x0.astype(f);v=Y-y0.astype(f)
    if smooth:u=herm(u);v=herm(v)
    return lerp(lerp(field[y0,x0],field[y0,x0+1],u),lerp(field[y0+1,x0],field[y0+1,x0+1],u),v)
def plate(k,i=1):
    a=bpy.data.images.load(str(earth/(k+'.jpg')),check_existing=False)
    a.colorspace_settings.name='Non-Color'
    nx,ny=a.size
    data=np.empty((ny,nx,4),'f')
    a.pixels.foreach_get(data.reshape(-1))
    bpy.data.images.remove(a)
    return sample(data[:,:,i],x*(nx/w)-.5,y*(ny/h)-.5)
def cells(p,X=x,Y=y):
    pad=16
    a=rng.random((math.ceil(h/p)+pad*2,math.ceil(w/p)+pad*2),dtype=f)
    return sample(a,pad+X/p,pad+Y/p,True)-.5
def png(file,data):
    def chunk(k,d):
       return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d))
    head=struct.pack('>2I5B',w,h,8,2,0,0,0)
    # PNG SUB filter along the longitude axis. Fixed filter and seed.
    row=np.empty((h,1+w*3),'u1');row[:,0]=1
    row[:,1:4]=data[::-1,0,:]
    row[:,4:]=(data[::-1,1:,:]-data[::-1,:-1,:]).reshape(h,-1)
    file.write_bytes(bytes.fromhex('89504e470d0a1a0a')+chunk(b'IHDR',head)+chunk(b'IDAT',zlib.compress(row.tobytes(),6))+chunk(b'IEND',b''))
# The VIIRS green band gives large-scale cover. Suppress land albedo,
# then place billows inside the observed banks. Taper the regional boundary.
print('1/3 coverage',flush=True)
day=plate('day')
field=plate('weather')
signal=(field-.14*day)
cov=ease(.199,.93,signal)
med=(.89*cells(24)+.5*cells(8)+.31*cells(4))
fine=(.49*cells(3.63)+.43*cells(1.76)+.27*cells(1.13))
curlX=cells(29)*9+cells(7)*5
curlY=cells(24)*11+cells(9)*4
puffs=1.-np.abs(2*cells(13,x+curlX,y+curlY))
lobes=cells(9.,x+curlX,y+curlY)
cloud=sat(cov+.8*cov*(1.-cov)*med+.61*np.sqrt(cov*(1.-cov))*fine)
body=ease(.116,.82,cloud)
cellular=ease(.19,.77,.34+.4*med+.4*puffs+.21*fine+.26*lobes)
# Distinct high and low slabs with breaks under the lofted edges.
top=.96+3.43*ease(.02,.844,cloud)+5.4*body*(.38+.62*cellular)
top+=4.1*body*ease(.08,.66,.19+.51*med+.69*lobes)+1.53*cloud*(lobes+.51*fine+.4)
top+=1.61*body*ease(.64,.997,cov)
top=np.minimum(17.7,top)*ease(.003,.12,cloud)
optical=sat(.936*cloud+.052*body+.035*cov)
del day,signal,field,cov,med,fine,puffs,lobes,curlX,curlY,cloud,cellular
print('2/3 low-angle horizon probes',flush=True)
# At sunrise the horizontal direction is slightly east of north.
# Project that unit vector onto the surface's physical tangent basis.
lat=np.deg2rad(12+35*y/h)
lon=np.deg2rad(99+56*x/w)
refLat=np.deg2rad(15.25)
dip=np.arccos(1/1.067)
az=.216*16/9
north=np.cos(dip)*np.cos(az)
east=np.cos(dip)*np.sin(az)
vert=-np.sin(dip)
cx=vert*np.cos(refLat)-north*np.sin(refLat)
cy=east
cz=vert*np.sin(refLat)+north*np.cos(refLat)
angle=lon-np.deg2rad(117.72)
ahead=cx*np.cos(angle)+cy*np.sin(angle)
E=np.broadcast_to(cy*np.cos(angle)-cx*np.sin(angle),(h,w))
N=cz*np.cos(lat)-ahead*np.sin(lat)
norm=np.sqrt(E*E+N*N)
K=111.19508*56/w
vx=(E/norm/(K*np.cos(lat))).astype(f)
vy=(N/norm/K).astype(f)
slope=(sample(top,x-.5-vx*1.68,y-.5-vy*1.68)-sample(top,x-.5+vx*1.68,y-.5+vy*1.68))/3.36
block=np.zeros_like(optical)
for distance in [3.38,6.45,11.,18.,31.,56.,91.,137.,211.]:
    # The surface falls away from an unbent ray by d^2/(2R).
    comp=sample(top,x-.5+vx*distance,y-.5+vy*distance)
    diff=comp-top-distance*distance/(2*6371)-.037*distance
    block=np.maximum(block,ease(-.22,.98+.028*distance,diff))
rim=ease(-.27,.82,slope)
light=sat((.244+.65*rim+.09*np.minimum(1.,top/12))*(1.-.72*block)+.036*body)
print('3/3 packing thickness / height / source term',flush=True)
data=np.rint(255*np.stack((optical,top/18.,light),axis=2)).astype('u1')
file=out/'strata.png';png(file,data)
meta={'width':w,'height':h,'seed':350035,'max_km':float(top.max()),'p99_km':float(np.percentile(top,99)),
      'p90_light':float(np.percentile(light,90)),'fraction':float(np.mean(optical>.35)),'bytes':file.stat().st_size,
      'digest':hashlib.sha256(file.read_bytes()).hexdigest(),'source':{k:hashlib.sha256((earth/(k+'.jpg')).read_bytes()).hexdigest() for k in ['day','weather']}}
(out/'strata.json').write_text(json.dumps(meta,indent=2),'utf-8')
print(meta,flush=True)
