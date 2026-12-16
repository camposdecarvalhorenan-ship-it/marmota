import * as T from '../vendor/three.js'
import {preparar} from '../src/malha.js'

const colors=[0x81949e,0x51626a,0xf6ae26,0x637887,0xadb6af,0xea8b27,0x254d66,0xa0b0b4,0xcc2823,0xe4ae20,0x904933,0x2c876d,0x417daa,0xcedeef,0x495966,0x915d91,0x975335,0x70838d,0x707c83,0x21526f,0x246381,0xe5ac45].map(n=>new T.Color(n))

// A origem do heliponto na campanha fica em (0, 6.33, 187).
// A superfície competitiva é independente dos detalhes da malha.
export async function popa(scene){
  const group=new T.Group()
  group.position.set(0,-6.64,-187)
  const material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
  await Promise.all(Array.from({length:6},async (_,i)=>{
    const res=await fetch(new URL('../assets/setores/'+i+'-baixo.bin',import.meta.url))
    if(!res.ok)throw Error('Setor '+i)
    for(const {p,idx,cores} of preparar(await res.arrayBuffer(),false).values()){
      const geometry=new T.BufferGeometry(),rgb=new Float32Array(p.length)
      for(let j=0;j<cores.length;j++)(colors[cores[j]]||colors[0]).toArray(rgb,j*3)
      geometry.setAttribute('position',new T.BufferAttribute(p,3))
      geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
      geometry.setIndex(new T.BufferAttribute(idx,1))
      geometry.computeVertexNormals()
      group.add(new T.Mesh(geometry,material))
    }
  }))
  scene.add(group)
  return group
}

export function heliponto(scene,block,teams){
  scene.background=new T.Color(0xf6c39b)
  scene.fog=new T.FogExp2(0xf6c39b,.012)
  const deck=new T.Mesh(new T.CylinderGeometry(11.1,11.1,.28,80),new T.MeshStandardMaterial({color:0x21534f}))
  deck.position.y=-.14;scene.add(deck)
  const ring=(radius,width,color,angle=0,arc=Math.PI*2)=>{
    const o=new T.Mesh(new T.RingGeometry(radius-width,radius,96,1,angle,arc),new T.MeshBasicMaterial({color}))
    o.rotation.x=-Math.PI/2;o.position.y=.012;scene.add(o)
  }
  ring(10.95,.2,0xf7f4df)
  ring(3.64,.19,0xffbc36)
  ring(9.98,.5,teams[0],Math.PI+.25,Math.PI-.5)
  ring(9.98,.5,teams[1],.25,Math.PI-.5)
  for(const sign of [-1,1])block(scene,0xffffff,sign*.68,.012,0,.32,.016,2.4)
  block(scene,0xffffff,0,.012,0,1.15,.016,.36)
  for(let i=0;i<40;i++){
    const angle=i*Math.PI/20,x=11*Math.sin(angle),z=11*Math.cos(angle)
    block(scene,0x2b3741,x,.22,z,.14,.44,.14)
    block(scene,0x70ffb8,x,.5,z,.17,.12,.17)
    const rail=block(scene,0xf8b742,11*Math.sin(angle+Math.PI/40),.28,11*Math.cos(angle+Math.PI/40),1.78,.07,.06)
    rail.rotation.y=angle+Math.PI/40
  }
  const sun=new T.Mesh(new T.SphereGeometry(4,24,16),new T.MeshBasicMaterial({color:0xfff8d4,fog:false}))
  sun.position.set(47,13,-78);scene.add(sun)
  // Silhueta da casaria além do recorte de popa.
  block(scene,0xc9cece,0,-3,-38,38,15,12)
  block(scene,0x385568,0,5.5,-38,39,2,13)
  for(let x=-17;x<18;x+=2)block(scene,0x142940,x,5.5,-31.45,1.5,1.1,.15)
  block(scene,0xafb6b6,0,10,-38,.6,9,.6)
  block(scene,0x637887,0,12,-38,7,.25,.25)
  return popa(scene)
}
