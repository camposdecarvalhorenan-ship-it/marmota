import {resgateVisual} from './resgate.js'
import {armarios} from './armarios.js'
import {fotografias} from './pbr.js'
import {balizas,maresia,pulso} from './clima.js'
import * as T from '../vendor/three.js'
import {Forma,grupo,halo} from './model.js'
import {carregar,planta,caixas,resgate,inicio,acessos,mundo} from './map.js'
import {atlantico} from './mar.js'
import {setores} from './setores.js'
const emissivo=new T.MeshBasicMaterial({vertexColors:true})
function casco(scene){
  const {contorno,navio:n,protecoes,tampas,ponta,terreno}=planta
  const linha=contorno.map(([X,Y])=>new T.Vector2(-Y,X-286))
  const shape=new T.Shape(linha)
  const g=new T.ExtrudeGeometry(shape,{depth:n.conves_z-n.quilha_z,bevelEnabled:false})
  g.rotateX(-Math.PI/2)
  const aco=new T.Mesh(g,new T.MeshPhongMaterial({color:0x405664,shininess:16,specular:0x36525d}))
  aco.position.y=n.quilha_z-104.17;scene.add(aco)
  const trilhos=new Forma(),borda=0xe6a72d
  function grade(a,b){
    const p=[100-a[1],a[2]-104.17,286-a[0]],q=[100-b[1],b[2]-104.17,286-b[0]]
    const [x,y,z]=p,[u,h,v]=q
    const total=Math.ceil(Math.hypot(x-u,z-v)/1.75)
    if(!total)return
    for(const d of [.54,1.09])trilhos.tubo(borda,[x,y+d,z],[u,h+d,v],.034,.034,6)
    for(let k=0;k<=total;k++){
      const d=k/total
      trilhos.box(borda,x+(u-x)*d,y+(h-y)*d+.544,z+(v-z)*d,.06,1.09,.06)
    }
  }
  for(let i=0;i<contorno.length;i++){
    const a=contorno[i],b=contorno[(i+1)%contorno.length]
    if(a[0]>=384&&b[0]>=384)continue
    const p=([x,y])=>[x,y+100,terreno.alturaCasco(x,100+y)]
    grade(p(a),p(b))
  }
  for(const [x,y,u,v,z,h=z] of protecoes)grade([x,y,z],[u,v,h])
  const p=[]
  for(let i=1;i<ponta.length;i++){
    const a=ponta[i-1],b=ponta[i],P=([X,Y,Z],h)=>[-Y,(h??Z)-104.17,286-X]
    p.push(...P(a),...P(b),...P(a,n.conves_z),...P(a,n.conves_z),...P(b),...P(b,n.conves_z))
  }
  const costado=new T.BufferGeometry()
  costado.setAttribute('position',new T.Float32BufferAttribute(p,3));costado.computeVertexNormals()
  scene.add(new T.Mesh(costado,new T.MeshLambertMaterial({color:0x394955,side:T.DoubleSide})))
  for(const [a,b,c,d,h] of tampas){
    const x=100-(b+d)/2,z=286-(a+c)/2,y=h-104.17
    trilhos.box(0x546169,x,y-.029,z,d-b,.06,c-a)
    for(const k of [-1,1])trilhos.box(borda,x+(d-b)*.44*k,y+.003,z,.035,.008,(c-a)*.93)
  }
  for(const e of terreno.tampoes){
    const x=100-e.y,z=286-e.x,y=e.z-104.17
    trilhos.cil(0x596870,x,y-.035,z,Math.max(e.a,e.b)*1.08,.094,e.dx,0,-e.dy,1,18)
    trilhos.aro(borda,x,y+.017,z,Math.min(e.a,e.b)*.8,Math.PI/2+e.dx,-e.dy,0)
  }
  trilhos.montar(scene)
}
function postos(scene){
  const verde=0x68ffbc,metal=0x567382
  const modelos=['saude','energia','ar','gas','turret','sinal'].map(id=>{
    const g=grupo(scene),b=new Forma(),l=new Forma()
    l.aro(verde,0,.05,0,.71,Math.PI/2)
    if(id==='saude'){
      b.box(0xeb482a,0,.29,0,.64,.46,.32).box(metal,0,.56,0,.27,.08,.08)
      for(const z of [-.17,.17])l.box(0xffffff,0,.29,z,.3,.09,.02).box(0xffffff,0,.29,z,.09,.3,.02)
    }else if(id==='ar'){
      b.box(0x192735,0,.46,0,.55,.81,.18)
      for(const x of [-.13,.13]){
        b.cil(0xffc339,x,.48,.14,.108,.64).cil(metal,x,.85,.14,.05,.11)
        l.cil(verde,x,.61,.14,.112,.06)
      }
    }else if(id==='sinal'){
      b.cil(metal,0,.56,0,.054,1.12).box(0x14242a,0,1.13,0,.44,.38,.12)
      for(let j=0;j<3;j++)l.box(verde,0,1.04+.09*j,.071,.3-j*.044,.036,.016)
    }else if(id==='energia'){
      b.box(metal,0,.63,0,.67,1.25,.37).box(0x12252c,0,.94,.19,.56,.43,.03)
      for(const x of [-.16,0,.16])l.box(0xff7336,x,.94,.22,.085,.19,.03)
      for(let i=0;i<5;i++)b.box(0x172734,0,.27+i*.06,.19,.4,.023,.03)
    }else{
      b.cil(metal,0,.44,0,.14,.88).cil(0xf89d26,0,.76,0,.21,.13)
      l.aro(0xff583b,0,.98,0,.33,Math.PI/2)
      for(let i=0;i<3;i++)l.box(0xff583b,0,.98,0,.66,.038,.038,0,i*Math.PI/3)
    }
    b.montar(g);l.montar(g,emissivo)
    const farol=grupo(g)
    new Forma().box(verde,0,0,0,.18,.18,.035,0,0,Math.PI/4).montar(farol,emissivo)
    halo(farol,0,0,0,1.25,verde)
    const nevoa=id==='turret'?Array.from({length:9},()=>halo(g,0,0,0,1,0xb1e4eb,.22)):[]
    return s=>{
      const o=s.objetivo
      const modelo=o&&(['com','abrigo'].includes(o.id)||o.numero===8?'energia':o.numero===4||o.id==='voo'?'sinal':o.id)
      g.visible=modelo===id
      if(!g.visible)return
      g.position.set(o.x,o.h,o.z)
      g.rotation.y=Math.atan2(s.p.x-o.x,s.p.z-o.z)
      farol.position.y=1.65+.08*Math.sin(s.t*3)
      nevoa.forEach((n,i)=>{
        const t=(s.t+i/9)%1
        n.position.set(.17+t*.54,.64+t*1.5,.16*Math.sin(i))
        n.scale.setScalar(.5+t*2);n.material.opacity=.38*(1-t)
      })
    }
  })
  return s=>modelos.forEach(f=>f(s))
}
function sinais(scene){
  const posto=postos(scene),pessoas=resgateVisual(scene)
  const cor=0x50ebfa,kit=caixas.map(({x,h,z})=>{
    const a=grupo(scene,x,h,z)
    const b=new Forma()
    // Pequenos pontos de recarga suspensos, sem obstruir as passagens.
    b.box(0x0d3045,0,.29,0,.45,.47,.38).box(0x53717c,0,.515,0,.47,.065,.41).montar(a)
    const l=new Forma().box(cor,0,.45,0,.46,.026,.39)
    for(const i of [-1,1])for(const d of [.057,.21]){
      l.box(cor,0,.28,.195*i,d,.267-d,.015)
      l.box(cor,.231*i,.28,0,.015,.267-d,d)
    }
    l.montar(a,emissivo)
    halo(a,0,.6,0,1.4,cor,.77)
    return a
  })
  const guia=grupo(scene,resgate.x,resgate.h,resgate.z)
  const sinal=new Forma()
  for(const r of [1.44,1.8])sinal.aro(0x50ffb2,0,.055,0,r,Math.PI/2)
  for(const k of [-1,1])sinal.cil(0x50ffb2,k*2,1.3,0,.04,2.6)
  sinal.montar(guia,emissivo);halo(guia,0,1.34,0,5,0x4affad)
  const luz=new Forma()
  for(const e of acessos)if(['cabo','salto','borda'].includes(e.tipo)){
    const b=mundo(e.base),t=mundo(e.topo)
    if(e.tipo==='cabo'){
      for(const d of [-.2,.2])luz.tubo(cor,[b.x,b.h,b.z+d],[b.x,t.h+1,b.z+d],.024)
      for(let h=b.h+.25;h<t.h+1;h+=.35)luz.box(0x86bcbe,b.x,h,b.z,.052,.05,.4)
      luz.tubo(cor,[b.x,t.h+1,b.z],[t.x,t.h+1,t.z],.04)
    }
    for(const p of [b,t])luz.aro(cor,p.x,p.h+.034,p.z,.31,Math.PI/2)
  }
  luz.montar(scene,emissivo)
  return s=>{
    posto(s);pessoas(s)
    guia.visible=s.fim
    kit.forEach((a,i)=>{a.visible=!s.livre&&!s.caixas[i]&&a.position.distanceToSquared(camara)<500})
  }
}
const camara=new T.Vector3()
export async function ambiente(scene){
  await Promise.all([carregar(),fotografias()])
  const barco=setores(scene,inicio)
  scene.background=new T.Color(0x284655);scene.fog=new T.FogExp2(0x263c47,.034)
  const ambienteLuz=new T.HemisphereLight(0x91bddb,0x557888,.86)
  scene.add(ambienteLuz)
  const lua=new T.DirectionalLight(0x8dcfff,1.28);lua.position.set(-8.3,10,-4.6)
  const luz=new T.SpotLight(0xdeefff,24,19,.64,.7,1.45)
  const alarmes=[-1,1].map(()=>new T.PointLight(0xff3d19,14,7.2,1.78))
  scene.add(lua,luz,luz.target,...alarmes)
  const mar=atlantico(scene)
  casco(scene)
  const cabines=armarios(scene),atualizar=sinais(scene),sinal=balizas(scene),vapor=maresia(scene)
  const frames=await barco
  function atualizarCena(render,cam,s,leve){
    const p=s.p
    ambienteLuz.intensity=s.livre?.86:(s.concluidas>=2?1.03:.72)+.11*(s.voo||0)
    scene.fog.density=s.voo?.014:!s.livre&&s.integridade<=60?.043:.034
    mar(s.t+(s.voo||0));camara.copy(cam.position)
    luz.position.set(.38,.29,-.08).applyQuaternion(cam.quaternion).add(camara)
    luz.target.position.set(0,0,-7).applyQuaternion(cam.quaternion).add(camara)
    luz.intensity=(s.lanterna?24:0)+p.flash*380
    const z=Math.max(-72,Math.min(120,Math.round(p.z/12)*12))
    for(let i=0;i<2;i++){
      const a=alarmes[i]
      a.position.set(i?1.46:-1.46,2.37,z)
      const energia=!s.livre&&s.concluidas>=2
      a.color.setHex(energia&&s.integridade>60?0xcef5ff:0xff3d19)
      a.intensity=energia&&s.integridade>60?17:(5+14*pulso(s.t,z)**2)*Math.min(1,Math.max(0,6-Math.abs(p.z-z)))
    }
    cabines(camara);atualizar(s);sinal(s);vapor(s,leve)
    frames.sombras(render,scene,cam,s,leve)
  }
  return {frames,atualizarCena}
}
