import * as T from 'three'

// The GLB exporter preserves adjacent triangles from the same physical
// pipe, hatch and latch. Index contiguous runs, keeping face IDs unchanged.
// This index is for the rigid, indexed instanced parts of First Light only.
const block=32
const box=new T.Box3()
function indexParts(geometry){
  const pos=geometry.attributes.position
  const indices=geometry.index.array
  const end=indices.length
  let base=1
  while(3*block*base<end)base*=2
  const coord=new Float64Array(base*12)
  for(let slot=base;slot<base*2;slot++){
    const start=(slot-base)*3*block
    let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
    for(let i=start;i<Math.min(start+3*block,end);i++){
      const j=indices[i]*3
      const a=pos.array[j],b=pos.array[j+1],c=pos.array[j+2]
      x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c)
      X=Math.max(X,a);Y=Math.max(Y,b);Z=Math.max(Z,c)
    }
    const h=slot*6
    coord[h]=x-1e-6;coord[h+1]=y-1e-6;coord[h+2]=z-1e-6
    coord[h+3]=X+1e-6;coord[h+4]=Y+1e-6;coord[h+5]=Z+1e-6
  }
  for(let i=base-1;i>=1;i--){
    const j=6*i
    for(let a=0;a<3;a++){
      coord[j+a]=Math.min(coord[2*j+a],coord[2*j+6+a])
      coord[j+3+a]=Math.max(coord[2*j+3+a],coord[2*j+9+a])
    }
  }
  // Non-owning geometry view, never drawn. The source draw range and the
  // original index buffer remain untouched, even if a query throws.
  const view=new T.BufferGeometry()
  view.setIndex(geometry.index)
  for(const [key,a] of Object.entries(geometry.attributes))view.setAttribute(key,a)
  if(!geometry.boundingSphere)geometry.computeBoundingSphere()
  view.boundingSphere=geometry.boundingSphere
  const mesh=new T.Mesh(view)
  const matrix=new T.Matrix4(),inv=new T.Matrix4(),local=new T.Ray()
  const stack=new Int32Array(Math.ceil(Math.log2(base))+3)
  const hits=[]
  function cast(raycaster,output){
    mesh.material=this.material
    if(!mesh.material)return
    for(let id=0;id<this.count;id++){
      this.getMatrixAt(id,matrix)
      mesh.matrixWorld.multiplyMatrices(this.matrixWorld,matrix)
      inv.copy(mesh.matrixWorld).invert()
      local.copy(raycaster.ray).applyMatrix4(inv)
      let n=1,from=-1,to=-1
      stack[0]=1
      while(n){
        const slot=stack[--n],i=slot*6
        if(coord[i]>coord[i+3])continue
        box.min.fromArray(coord,i)
        box.max.fromArray(coord,i+3)
        if(!local.intersectsBox(box))continue
        if(slot<base){
          stack[n++]=slot*2+1;stack[n++]=slot*2
          continue
        }
        const first=(slot-base)*block*3
        if(from!==-1&&to!==first){
          view.setDrawRange(from,to-from)
          mesh.raycast(raycaster,hits)
          from=-1
        }
        if(from===-1)from=first
        to=Math.min(end,first+block*3)
      }
      if(from!==-1){
        view.setDrawRange(from,to-from)
        mesh.raycast(raycaster,hits)
      }
      for(const hit of hits){
        hit.instanceId=id
        hit.object=this
        output.push(hit)
      }
      hits.length=0
    }
  }
  return {cast,bytes:coord.byteLength+stack.byteLength}
}
export function prepareSelection(batches,method='blocks'){
  const clean=[]
  let bytes=0
  for(const {batch} of Object.values(batches)){
    const g=batch.geometry
    if(!batch.isInstancedMesh||!g.index||g.attributes.position.itemSize!==3||
       g.attributes.position.isInterleavedBufferAttribute||g.morphAttributes.position||
       g.drawRange.start||g.drawRange.count!==Infinity||g.groups.length||Array.isArray(batch.material))continue
    if(method==='box'){
      const was=g.boundingBox
      g.computeBoundingBox()
      clean.push(()=>{g.boundingBox=was})
    }else if(method==='blocks'){
      const previous=batch.raycast,sourceIndex=g.index,sourcePosition=g.attributes.position
      const version=[sourceIndex.version,sourcePosition.version]
      const cache=indexParts(g)
      bytes+=cache.bytes
      batch.raycast=function(ray,list){
        if(this.geometry!==g||g.index!==sourceIndex||g.attributes.position!==sourcePosition||
            version[0]!==sourceIndex.version||version[1]!==sourcePosition.version||
            g.drawRange.start||g.drawRange.count!==Infinity||Array.isArray(this.material))
          return previous.call(this,ray,list)
        cache.cast.call(this,ray,list)
      }
      clean.push(()=>{batch.raycast=previous})
    }
  }
  return {bytes,restore(){for(const fn of clean)fn()}}
}
