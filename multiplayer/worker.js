import * as T from '../vendor/three.js'

// Malha e atlas derivados do GLB do projeto. Um único carregamento por página.
let pending, geometry, material
const smooth=T.MathUtils.smoothstep
export function decodeWorker(buf){
  const [n,tri,size,cols]=new Uint32Array(buf,0,4)
  if(n!==9454||tri!==19420||size!==13||cols!==140||buf.byteLength!==16+n*6+tri*6)
    throw Error('Malha do trabalhador inválida')
  const src=new Int16Array(buf,16,n*3),index=new Uint16Array(buf,16+n*6)
  const base=new T.BufferGeometry()
  base.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(src,x=>x/30000),3))
  base.setIndex(new T.BufferAttribute(index,1))
  base.computeVertexNormals()
  const geo=base.toNonIndexed(),pos=geo.attributes.position
  const uv=new Float32Array(pos.count*2),bones=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4)
  for(let i=0;i<pos.count;i++){
    const t=Math.floor(i/3),s=size*cols
    uv[2*i]=(t%cols*size+(i%3===1?size-1.5:1.5))/s
    uv[2*i+1]=(Math.floor(t/cols)*size+(i%3===2?size-1.5:1.5))/s
    const x=pos.getX(i),y=pos.getY(i),side=x>0?1:0
    const limb=smooth(Math.abs(x),.126,.181)*smooth(y,.38,.46)*(1-smooth(y,.74,.83))
    const leg=(1-smooth(y,.39,.52))*(1-limb)
    const shin=1-smooth(y,.185,.302)
    const head=smooth(y,.745,.84)*(1-limb)
    const elbow=1-smooth(y,.556,.667)
    const offset=i*4
    if(leg>0){
      bones.set([0,3+side,5+side,7+side],offset)
      weights.set([1-leg-limb,leg*(1-shin),leg*shin,limb],offset)
    }else{
      bones.set([1,2,7+side,9+side],offset)
      weights.set([1-limb-head,head,limb*(1-elbow),limb*elbow],offset)
    }
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setAttribute('skinIndex',new T.BufferAttribute(bones,4))
  geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
  return geo
}
export function preloadWorker(){
  return pending??=Promise.all([
    fetch(new URL('./worker.bin',import.meta.url)).then(r=>{
      if(!r.ok)throw Error('Malha indisponível')
      return r.arrayBuffer()
    }).then(decodeWorker),
    new T.TextureLoader().loadAsync(new URL('./worker.webp',import.meta.url).href)
  ]).then(([geo,map])=>{
    map.flipY=false;map.colorSpace=T.SRGBColorSpace
    map.generateMipmaps=false;map.minFilter=T.LinearFilter
    geometry=geo
    material=new T.MeshPhongMaterial({map,side:T.DoubleSide,specular:0x0b0b0b})
    return true
  }).catch(err=>{console.warn('Usando personagem básico',err);return false})
}
export function makeWorker(geo=geometry,mat=material){
  if(!geo||!mat)return null
  const body=new T.SkinnedMesh(geo,mat)
  const bones=Array.from({length:11},()=>new T.Bone())
  function joint(id,parent,x,y,z){
    const b=bones[id]
    b.position.set(x,y,z)
    if(parent!==null)b.position.sub(bones[parent].getWorldPosition(new T.Vector3()))
    ;(parent===null?body:bones[parent]).add(b)
  }
  joint(0,null,0,.48,-.08)
  joint(1,0,0,.54,-.07)
  joint(2,1,.02,.78,.065)
  for(let i=0;i<2;i++){
    const side=i?1:-1
    joint(3+i,0,.075*side,.45,-.08)
    joint(5+i,3+i,.087*side,.245,i?-.07:.085)
    joint(7+i,1,.142*side,.76,.02)
    joint(9+i,7+i,.222*side,.598,.09)
  }
  body.updateMatrixWorld(true)
  body.bind(new T.Skeleton(bones))
  body.scale.setScalar(1.82)
  body.frustumCulled=false
  body.layers.enable(1)
  function pose(phase,stride=1,reach=0,recoil=0,climb=false){
    const f=Math.sin(phase)*stride,g=Math.cos(phase)*stride
    bones[1].rotation.set(.035*g+.25*reach-recoil,-f*.105,g*.042)
    bones[2].rotation.set(-.09*reach+.05*g,.14*f,.042*Math.sin(phase*2))
    for(let i=0;i<2;i++){
      const k=i?1:-1
      bones[3+i].rotation.x=k*(f*(climb?.46:.35)-.22*stride)-(climb?.5:0)
      bones[5+i].rotation.x=Math.max(0,-g*k)*.42
      bones[7+i].rotation.x=-.24*f*k-.65*reach-(climb?1.45:0)
      bones[9+i].rotation.x=-.14*g*k-.13*reach
    }
  }
  return {body,pose}
}
