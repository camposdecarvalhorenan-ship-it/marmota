import * as T from '../vendor/three.js'
import {Forma,grupo,textura} from './model.js'

// Faces de 2,50 × 1,60 m encontradas nos setores. Coordenadas locais do jogo.
// O acabamento envolve a caixa existente. A malha de colisão permanece igual.
const frentes=[
  [-1.4,29.848],[-1.65,-32.903],[-1.7,-1.497],[-1.7,20.248],[-1.7,3.4],[-1.7,67.248],[-1.8,62.055],
  [1.225,-28.6],[1.278,18.848],[1.322,-11.848],[1.322,-38.407],[1.322,-6.448],[1.344,88.731],
  [1.522,31.303],[1.603,-59.503],[1.603,51.6],[1.603,57.2],[1.8,119.848]
]
const lataria=0x922b1d,vermelho=0xc73c27,vinho=0x561d17,escuro=0x161e22,metal=0x99a7a7
function molde(){
  const raiz=grupo(),b=new Forma()
  b.box(vinho,0,0,0,2.513,1.602,1.114)
   .box(escuro,0,-.743,0,2.528,.113,1.138)
   .box(lataria,0,.795,0,2.546,.052,1.148)
   .box(escuro,0,.748,0,2.521,.03,1.129)
  for(const k of [-1,1]){
    const x=.61*k
    b.box(escuro,x,.02,.564,1.203,1.39,.019)
      .box(vermelho,x,.02,.58,1.177,1.368,.029)
      .box(vinho,x,.105,.598,.797,.595,.022)
      .box(escuro,x,.105,.609,.765,.557,.026)
      .box(0x35444a,x,.105,.621,.721,.508,.008)
      .box(metal,k*.102,-.007,.603,.063,.206,.016)
      .cil(escuro,k*.102,-.004,.646,.013,.161)
      .box(lataria,k*1.26,0,0,.02,1.437,1.081)
    for(const h of [-.07,.063])b.cil(metal,k*.102,h,.63,.013,.045,Math.PI/2)
    for(const h of [-.543,.031,.571]){
      b.box(0x59636b,1.203*k,h,.598,.062,.118,.018)
      b.cil(metal,1.196*k,h,.617,.012,.13)
    }
    for(const i of [-1,0,1]){
      const u=x+i*.215
      b.cil(0x161b20,u,.17,.635,.077,.029,Math.PI/2)
       .cil(metal,u,.17,.649,.067,.015,Math.PI/2)
       .cil(0xede3cd,u,.17,.658,.053,.009,Math.PI/2)
       .box(escuro,u,.174,.665,.006,.069,.005,0,0,.58+i*.36)
       .cil(0x59636b,u,.17,.669,.008,.006,Math.PI/2)
       .cil(0x0f1515,u,-.038,.635,.032,.03,Math.PI/2)
       .cil(i===0?0xee632b:0x9e9c7d,u,-.038,.652,.021,.013,Math.PI/2)
    }
    for(let i=0;i<9;i++){
      const h=-.579+.026*i
      b.box(vinho,x,h,.602,.72,.015,.008)
        .box(lataria,x,h+.011,.61,.722,.009,.029,-.32)
      for(const s of [-1,1])b.box(escuro,1.276*k,h+.046,s*.223,.018,.018,.284,0,0,.28*k)
    }
    for(const h of [-.642,.027,.68])for(const z of [-.483,.483]){
      b.cil(metal,k*1.275,h,z,.013,.02,0,0,Math.PI/2,1,6)
    }
    for(const h of [-.647,.025,.681])b.box(vinho,k*1.274,h,0,.01,.012,1.052)
  }
  b.montar(raiz)
  const placa=textura(512,112,(c,w,h)=>{
    c.fillStyle='#e4dbbd';c.fillRect(0,0,w,h)
    c.fillStyle='#6c120e';c.fillRect(6,6,w-12,h-12)
    c.textAlign='center';c.fillStyle='#f5ebd0';c.font='bold 63px Arial'
    c.fillText('DILÚVIO',w/2,80)
    for(let i=0;i<2800;i++){
      c.fillStyle=i%2?'#20293259':'#92806059'
      c.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*4,Math.random()*3)
    }
  })
  placa.anisotropy=4
  const etiqueta=new T.Mesh(new T.PlaneGeometry(.699,.153),new T.MeshLambertMaterial({map:placa}))
  for(const k of [-1,1]){
    const a=etiqueta.clone()
    a.position.set(.61*k,.558,.598);raiz.add(a)
    const lado=etiqueta.clone()
    lado.position.set(k*1.278,.394,0);lado.rotation.y=k*Math.PI/2;raiz.add(lado)
  }
  return raiz
}
export function armarios(scene){
  const base=molde()
  const lista=frentes.map(([x,z])=>{
    const canhoto=x<0
    const porta=base.clone()
    porta.position.set(x+Math.sign(x)*.55,.831,z+1.25)
    porta.rotation.y=canhoto?Math.PI/2:-Math.PI/2
    scene.add(porta)
    return porta
  })
  return cam=>{for(const a of lista)a.visible=a.position.distanceToSquared(cam)<1444}
}
