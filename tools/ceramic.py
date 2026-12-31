"""Physical field for service plate oxide. Sample in metres, repeat 0.96 m.
R = chroma variation; G = grain and roughness; B = cuts/scuffed edges.
Deterministic raw data only. The shader supplies all illumination.
"""
from pathlib import Path
import numpy as np,math,zlib,struct
root=Path(__file__).resolve().parents[1]
def coat(path,N=1024):
    Y,X=np.mgrid[:N,:N]/N
    rng=np.random.default_rng(0x3507)
    def field(w,h):
        f=rng.normal(size=(h,w))
        i=(X*w).astype(np.int32);j=(Y*h).astype(np.int32)
        a=X*w-i;b=Y*h-j
        a=a*a*(3-2*a);b=b*b*(3-2*b)
        l=f[j,i]*(1-a)+f[j,(i+1)%w]*a
        r=f[(j+1)%h,i]*(1-a)+f[(j+1)%h,(i+1)%w]*a
        return l*(1-b)+r*b
    broad=field(3,4)*6+field(11,12)*6.1+field(31,33)*5.52
    oxide=field(83,74)*7.8+field(133,157)*6.48+field(269,282)*5.48
    metal=field(23,369)*6+field(314,25)*3.5
    speckle=rng.normal(size=(N,N))
    r=133+broad+oxide+4.8*speckle
    g=126+.31*broad+metal+8*speckle
    b=np.zeros_like(r)
    # Bundles of short tool witness marks, layers wrapped at the border.
    for i in range(650):
        x,y=rng.random(2)*N
        yaw=rng.uniform(-math.pi,math.pi)
        u=math.cos(yaw);v=math.sin(yaw)
        large=i<103
        L=rng.uniform(31,186) if large else rng.uniform(3,35)
        d=rng.uniform(.19,.62) if large else rng.uniform(.37,1.61)
        for j in range(rng.integers(1,6)):
            z=N+rng.uniform(-4,4)
            off=rng.normal()*.23*L
            t=rng.uniform(.16,1.13)*L
            count=math.ceil(t*1.5)
            s=np.linspace(0,1,count)
            scallop=rng.uniform(-.47,.47)
            drift=z+scallop*(s-.5)**2*9+.09*rng.normal(size=count)
            X0=x+u*(s*t+off)-v*drift
            Y0=y+v*(s*t+off)+u*drift
            Xs=X0-np.floor(X0)
            Ys=Y0-np.floor(Y0)
            ix=X0.astype(int);iy=Y0.astype(int)
            mask=(1-abs(2*s-1)**3)*rng.uniform(.31,1)**2
            mask*=rng.uniform(.56,1.19,count)
            for dx in range(-2,3):
                for dy in range(-2,3):
                    val=np.exp(-.5*((Xs-dx)**2+(Ys-dy)**2)/(d*d))*mask
                    np.maximum.at(b,((iy+dy)%N,(ix+dx)%N),val)
    stains=np.clip((-oxide-.61*broad-12)*.021,0,.48)
    b=np.maximum(b,stains*(.65+.36*speckle))
    g=g+11*oxide/15+45*b
    def png(tag,v):
        return struct.pack('>I',len(v))+tag+v+struct.pack('>I',zlib.crc32(tag+v))
    vals=np.stack([r,g,b*236],axis=-1)
    bits=np.clip(np.round(vals/2)*2,0,255).astype(np.uint8)
    with path.open('wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(png(b'IHDR',struct.pack('>IIBBBBB',N,N,8,2,0,0,0)))
        f.write(png(b'IDAT',zlib.compress(b''.join(b'\0'+row.tobytes() for row in bits[::-1]),8)))
        f.write(png(b'IEND',b''))
    print('COAT',path.name,N,bits.mean(axis=(0,1)),path.stat().st_size)
if __name__=='__main__':coat(root/'public/earth/ceramic.png')
