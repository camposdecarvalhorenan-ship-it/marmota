import * as T from '../vendor/three.js'
import {grupo,Forma,halo} from './model.js'
import {resgate} from './map.js'

const refletivo=new T.MeshBasicMaterial({vertexColors:true})
function tripulante(scene,id,pele){
 const corpo=grupo(scene),macacao=id==='rui'?0xca511a:0x167d93,escuro=0x152536
 const peito=new Forma()
 peito.oval(macacao,0,1.17,0,.245,.354,.165).cil(escuro,0,.949,0,.203,.096)
 peito.cil(pele,0,1.48,0,.085,.15).oval(pele,0,1.628,0,.133,.172,.137)
 peito.oval(0xf4c044,0,1.754,0,.16,.102,.167).cil(0xffce51,0,1.72,.021,.18,.035)
 peito.box(escuro,0,1.65,.12,.224,.063,.042)
 peito.cil(0xd3e1cd,0,1.16,0,.208,.052)
 const juntas=[]
 for(const lado of [-1,1]){
   peito.box(0xdce5dd,lado*.127,1.3,.126,.046,.31,.056)
   const perna=grupo(corpo,lado*.116,.92,0),joelho=grupo(perna,0,-.433,0)
   new Forma().cil(macacao,0,-.212,0,.109,.462).montar(perna)
   new Forma().cil(macacao,0,-.17,0,.09,.407).cil(0xe2e5cd,0,-.238,0,.095,.052)
     .box(escuro,0,-.415,.044,.183,.14,.292).montar(joelho)
   const braco=grupo(corpo,lado*.255,1.385,0)
   new Forma().cil(macacao,0,-.15,0,.084,.335).cil(0xdde7d8,0,-.15,0,.087,.068)
     .tubo(macacao,[0,-.305,0],[0,-.55,.155],.074).oval(escuro,0,-.559,.16,.071,.095,.074).montar(braco)
   juntas.push({perna,joelho,braco,lado})
 }
 peito.montar(corpo)
 const luz=halo(corpo,0,2.02,0,.72,0x56ffba)
 return s=>{
   const a=s.grupo.find(v=>v.id===id),aguarda=s.objetivo?.id===id
   corpo.visible=!!a||aguarda
   if(!corpo.visible)return
   const q=a||s.objetivo
   corpo.position.set(q.x,q.h,q.z)
   corpo.rotation.y=a?a.angulo:Math.atan2(s.p.x-q.x,s.p.z-q.z)
   corpo.rotation.x=id==='rui'?.13:0
   luz.material.opacity=.48+.2*Math.sin(s.t*3)
   for(const j of juntas){
     const fase=Math.sin(a?.passo||0)*j.lado
     j.perna.rotation.x=.43*fase
     j.joelho.rotation.x=Math.max(0,-fase)*.51
     j.braco.rotation.x=aguarda&&j.lado===1?-2.45+.27*Math.sin(s.t*4):-.34*fase
   }
 }
}
function aguia(scene){
 const g=grupo(scene),b=new Forma(),branco=0xd4e0dc,faixa=0xff5019,vidro=0x16314a,preto=0x13222c
 b.oval(branco,0,1.65,0,1.46,1.26,3.12).oval(vidro,0,1.99,1.52,1.28,.91,1.63)
 b.oval(faixa,0,1.13,0,1.42,.78,2.92).box(preto,0,2.05,2.82,.104,1.24,.6,.4)
 b.tubo(branco,[0,1.65,-1.8],[0,2.4,-8],.72,.16)
 b.tubo(faixa,[0,2.2,-7.8],[0,3.96,-8.32],.33,.17)
 b.box(faixa,0,2.5,-6.45,3.5,.11,.61).cil(preto,0,3.09,0,.13,1.05)
 for(const l of [-1,1]){
   b.oval(preto,l*.53,2.68,-.56,.432,.45,1.36)
   b.box(vidro,l*1.405,1.93,-.36,.07,.68,1.87)
   b.box(branco,l*1.45,1.93,-.36,.08,.75,.08)
   b.tubo(preto,[l*1.25,.075,-2.2],[l*1.25,.075,2.2],.08)
   b.tubo(preto,[l*1.25,.075,2.2],[l*1.25,.36,2.6],.08)
   for(const z of [-1.28,1.28])b.tubo(preto,[l*.66,.89,z],[l*1.25,.075,z],.064)
   halo(g,l*1.55,2,.8,1.9,l<0?0xff320d:0x32ff94)
 }
 b.montar(g)
 const rotor=grupo(g,0,3.55,0),cauda=grupo(g,.32,2.87,-8)
 new Forma().box(preto,0,0,0,12,.05,.23).box(preto,0,0,0,.23,.05,12).montar(rotor)
 new Forma().box(preto,0,0,0,.05,2.2,.12).box(preto,0,0,0,.05,.12,2.2).montar(cauda)
 const area=grupo(scene,resgate.x,resgate.h+.07,resgate.z)
 const anel=new Forma()
 for(let j=0;j<56;j++){
   const a=j*Math.PI/28
   anel.box(0x6dffbc,7*Math.sin(a),0,7*Math.cos(a),.51,.045,.1,0,a)
 }
 anel.montar(area,refletivo)
 return s=>{
   area.visible=s.defesa!==null
   g.visible=s.fim||area.visible
   if(!g.visible)return
   const t=s.defesa||0,subida=s.voo||0
   g.position.set(resgate.x+3+.31*t+subida*.57,resgate.h+Math.min(18,t*.56)+subida*1.1,resgate.z-1-.34*t-subida)
   g.rotation.y=-1.15+subida*.07
   rotor.rotation.y=(s.t+subida)*27;cauda.rotation.x=(s.t+subida)*40
 }
}
export function resgateVisual(scene){
 const lista=[aguia(scene),tripulante(scene,'lia',0x784232),tripulante(scene,'rui',0xc38762),tripulante(scene,'bia',0xb87852)]
 return s=>lista.forEach(f=>f(s))
}
