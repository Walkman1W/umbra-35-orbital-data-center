// Pinhole projection for a labelled 1672 × 941 concept frame and a
// bounded, damped least squares fit. No artwork enters the 3D material.
const rad=Math.PI/180
export function ruler(r){
 const {a,b,c,distance,fov,tx,ty}=r
 const si=Math.sin(rad*a),co=Math.cos(rad*a),pit=Math.sin(rad*b),pc=Math.cos(rad*b),roll=Math.sin(rad*c),rc=Math.cos(rad*c)
 const f=.5*941/Math.tan(rad*fov*.5)
 const right=[co*rc-si*pit*roll,pc*roll,-si*rc-co*pit*roll]
 const up=[-co*roll-si*pit*rc,pc*rc,si*roll-co*pit*rc]
 const normal=[si*pc,pit,co*pc]
 const target=right.map((r,i)=>tx*r+ty*up[i])
 const eye=normal.map((n,i)=>target[i]+distance*n)
 const samples=[]
 function xy(x,y,z){
    const depth=distance-normal[0]*x-normal[1]*y-normal[2]*z
    return [836+f*(right[0]*x+right[1]*y+right[2]*z-tx)/depth,470.5-f*(up[0]*x+up[1]*y+up[2]*z-ty)/depth]
 }
 function measure(name,goal,model,weight=1,fit=true){
    const error=model.map((value,i)=>value-goal[i])
    samples.push({name,model,goal,error,dist:Math.hypot(...error),weight,fit})
 }
 function add(name,goal,position,weight,fit){measure(name,goal,xy(...position),weight,fit)}
 return {samples,eye,target,right,up,fov,xy,add,measure}
}
export function boundedFit(v,terms,parameters,residuals){
 const loss=r=>r.reduce((sum,n)=>sum+n*n,0)
 let param=v.slice(),y=residuals(param),cost=loss(y),lambda=.08
 const n=terms
 for(let k=0;k<160;k++){
    const derivatives=[]
    for(let col=0;col<n;col++){
       const w=param.slice(),d=1e-5;w[col]+=d
       derivatives.push(residuals(w).map((v,i)=>(v-y[i])/d))
    }
    const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
    const mat=derivatives.map((a,i)=>[...derivatives.map((b,j)=>dot(a,b)*(i===j?1+lambda:1)), -dot(y,a)])
    for(let row=0;row<n;row++){
       const h=mat[row][row]
       for(let j=row;j<=n;j++)mat[row][j]/=h
       for(let i=0;i<n;i++)if(i!==row){
          const t=mat[i][row]
          for(let j=row;j<=n;j++)mat[i][j]-=t*mat[row][j]
       }
    }
    const next=param.map((v,i)=>i>=n?v:Math.min(parameters[i][3],Math.max(parameters[i][2],v+mat[i][n])))
    const ny=residuals(next),value=loss(ny)
    if(value<cost){
       if(cost-value<1e-9)break
       lambda=Math.max(1e-7,lambda*.55);cost=value;param=next;y=ny
    }else if((lambda*=3)>1e7)break
 }
 return param
}
