import * as T from 'three'
import {decode,encode,patterns} from './supersample.mjs'

// The same quantized samples as the host implementation. Copy while still
// on the device. Use exact texels so neither filtering nor a second exposure
// / display transform can enter this pass. Copy the final result once.
export function batchLens(api,renderer,width,height,n){
 if(n!==4&&n!==8)throw Error('Expected four or eight temporal samples')
 if(renderer.capabilities.maxTextures<n+2||width*height*n*4>270*1024**2)throw Error('Unsupported film buffer dimensions')
 const gl=renderer.getContext()
 const test=()=>{
    const err=gl.getError()
    if(err!==gl.NO_ERROR)throw Error('Compositor GL error '+err)
 }
 const images=Array.from({length:n},()=>new T.FramebufferTexture(width,height))
 const rise=new T.DataTexture(new Float32Array(decode),256,1,T.RedFormat,T.FloatType)
 const fall=new T.DataTexture(encode,256,256,T.RedFormat,T.UnsignedByteType)
 for(const map of [...images,rise,fall]){
   map.generateMipmaps=false
   map.minFilter=map.magFilter=T.NearestFilter
   map.needsUpdate=true
   renderer.initTexture(map)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const shader=new T.ShaderMaterial({
   uniforms:{frames:{value:images},toLinear:{value:rise},toCode:{value:fall}},
   depthWrite:false,depthTest:false,toneMapped:false,
   vertexShader:'void main(){gl_Position=vec4(position,1.);}',
   fragmentShader:`
     uniform sampler2D frames[${n}];
     uniform sampler2D toLinear;
     uniform sampler2D toCode;
     float linearByte(float x){
        return texelFetch(toLinear,ivec2(int(x*255.+.5),0),0).r;
     }
     vec4 unpackRGBA(vec4 v){
        return vec4(linearByte(v.r),linearByte(v.g),linearByte(v.b),linearByte(v.a));
     }
     float srgb(float v){
        int q=int(v*${65535/n}+.5);
        return texelFetch(toCode,ivec2(q&255,q>>8),0).r;
     }
     void main(){
        vec4 sum=vec4(0.);
        ivec2 pixel=ivec2(gl_FragCoord.xy);
        ${images.map((_,j)=>'sum+=unpackRGBA(texelFetch(frames['+j+'],pixel,0));').join('\n')}
        gl_FragColor=vec4(srgb(sum.r),srgb(sum.g),srgb(sum.b),srgb(sum.a));
     }`
 })
 const cam=new T.Camera(),plane=new T.Mesh(geometry,shader)
 plane.frustumCulled=false
 renderer.compile(plane,cam)
 test()
 const frame=options=>{
   for(let j=0;j<n;j++){
     const [offsetX,offsetY]=patterns[j]
     api.render({...options((.5+j)/n),offsetX,offsetY})
     if(renderer.getRenderTarget()!==null)throw Error('Frame not presented')
     renderer.copyFramebufferToTexture(images[j])
   }
   renderer.render(plane,cam)
   const pixels=api.read()
   test()
   return pixels
 }
 frame.release=()=>{
   for(const t of [...images,rise,fall])t.dispose()
   geometry.dispose();shader.dispose()
 }
 return frame
}
