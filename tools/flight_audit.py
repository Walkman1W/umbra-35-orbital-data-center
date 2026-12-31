"""Shipping triangle readers and rigid transforms for Blender audit tools."""
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from collections import Counter
import os,struct,math,json,numpy as np
from itertools import combinations
root=Path(__file__).resolve().parents[1]
path=root/'work'

data={}
def load(name,nodes=None):
    buff=(root/'public/models'/(name+'.glb')).read_bytes()
    stop=20+struct.unpack_from('<I',buff,12)[0]
    g=json.loads(buff[20:stop])
    def decode(i,n):
        elem=g['accessors'][i]
        view=g['bufferViews'][elem['bufferView']]
        t={5125:'<u4',5123:'<u2',5126:'<f4'}[elem['componentType']]
        pos=stop+8+view.get('byteOffset',0)+elem.get('byteOffset',0)
        assert 'byteStride' not in view or view['byteStride']==np.dtype(t).itemsize*n
        return np.frombuffer(buff,t,elem['count']*n,pos).reshape((-1,n)).astype('d' if t=='<f4' else 'i')
    for n in g['nodes']:
        k=n['name'].removeprefix('Limen')
        if nodes and k not in nodes:continue
        ps=[];fs=[];mt=[];base=0
        for a in g['meshes'][n['mesh']]['primitives']:
            pos=decode(a['attributes']['POSITION'],3)
            f=decode(a['indices'],1).reshape((-1,3))
            ps.append(pos);fs.append(f+base)
            mt.extend([g['materials'][a['material']]['name']]*len(f));base+=len(pos)
        pts=np.concatenate(ps)
        data[k]=(np.c_[pts,np.ones(len(pts))],np.concatenate(fs),mt)
I=np.eye(4)
def tf(m):return np.array(m).reshape((4,4)).T
def T(x,y,z):
    q=I.copy()
    q[:3,3]=[x,y,z]
    return q
def R(a):
    c=math.cos(a);s=math.sin(a)
    return np.array([[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]],float)
def apply(p,m):return (p@m.T)[:,:3]
def dist(xyz,z):
    return np.linalg.norm(np.asarray(xyz)-z,axis=1)
def cloud(f,t):return tuple(t[np.asarray(f)].mean(axis=1).mean(axis=0).round(4).tolist())
ship=T(0,0,60)@np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]])
class Tree:
    def __init__(self,k,m=I,i=0):
        self.k=k;self.i=i
        v,self.f,self.mat=data[k]
        self.xyz=apply(v,m);self.m=m
        self.lo=self.xyz.min(axis=0)
        self.hi=self.xyz.max(axis=0)
        self.tree=None
    def get(self):
        if self.tree is None:
            self.tree=BVHTree.FromPolygons(self.xyz.tolist(),self.f.tolist(),all_triangles=True)
        return self.tree

