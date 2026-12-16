import * as T from '../vendor/three.js'
import {criarQuedas} from './queda.js'
import {planta,bordo} from './map.js'
import {lente} from './lente.js'
import {carta} from './carta.js'
import {ambiente} from './world.js'
import {criarZumbi,animar} from './infectados.js'
import {visor} from './actors.js'
import {controles,codigo} from './controles.js'
import {Partida,clamp} from './sim.js'
import {painel,ajustar,limpar,particulas} from './hud.js'
import {abertura,escolha,desfecho,relatorio,quadroCena,fecharCena,situacao} from './cenas.js'
import {ordens} from './missoes.js'
import {radio,prepararRadio,pausarRadio,som,somAtivo,ambienteSom,tensao} from './audio.js'
import {v,halo} from './model.js'

const $=id=>document.getElementById(id),canvas=$('mundo'),menu=$('menu')
const ler=()=>{try{return JSON.parse(localStorage.getItem('mare-morta1'))||{}}catch{return {}}}
const op={tiroMovel:'auto',touch:'auto',sens:90,vol:45,quality:'auto',steady:false,record:0,mute:false,...ler()}
function salvar(){try{localStorage.setItem('mare-morta1',JSON.stringify(op))}catch{}}
let explorar=false
let render,filmar,world,arma,s,estado='menu',anterior=0,pronto=false,pendente=false
let qualidade=1.08,amostra=0,quadros=0
const scene=new T.Scene(),cam=new T.PerspectiveCamera(74,1,.047,105),modelos=new Map()
const impacto=halo(scene,0,0,0,.49,0xff872e)
impacto.visible=false
const rastro=new T.Line(new T.BufferGeometry().setFromPoints([v(),v()]),new T.LineBasicMaterial({color:0x9dfbff,transparent:true,opacity:.69,blending:T.AdditiveBlending,depthWrite:false}))
rastro.frustumCulled=false;scene.add(rastro)
function resolucao(){
  if(!render)return
  const ratio=op.quality==='high'?Math.min(1.66,devicePixelRatio):op.quality==='low'?.65:qualidade
  const limite=entrada.touch.ativo()&&op.quality!=='high'?Math.sqrt(800000/(innerWidth*innerHeight)):Infinity
  render.setPixelRatio(Math.min(ratio,limite,2200/innerWidth))
  render.setSize(innerWidth,innerHeight,false)
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
function resize(){ajustar();resolucao()}
window.addEventListener('resize',resize);resize()
function opcoes(){
  for(const el of ['sens','vol','touch','tiroMovel','quality'])$(el).value=op[el]
  document.body.classList.toggle('mobile',op.touch==='on'||op.touch==='auto'&&matchMedia('(pointer:coarse)').matches)
  $('steady').checked=op.steady;$('sVal').textContent=op.sens+'%';$('vVal').textContent=op.vol+'%'
  $('record').textContent='RECORDE  '+String(op.record).padStart(6,'0')
  $('sound').classList.toggle('muted',op.mute||!op.vol)
  $('sound').setAttribute('aria-pressed',String(!op.mute&&op.vol>0))
}
opcoes()
const volume=()=>somAtivo(op.mute?0:op.vol)
$('sound').onclick=()=>{
  if(!op.vol){op.vol=45;op.mute=false}else op.mute=!op.mute
  opcoes();salvar();volume();if(!op.mute)som('kit')
}
for(const el of ['sens','vol','touch','tiroMovel','quality','steady'])$(el).oninput=()=>{
  op[el]=el==='steady'?$(el).checked:(el==='quality'||el==='touch'||el==='tiroMovel')?$(el).value:Number($(el).value)
  if(el==='vol'){op.mute=false;volume()}
  if(el==='quality'||el==='touch')resolucao()
  opcoes();salvar()
}
function dialogo(config){
  $('config').hidden=!config;$('keys').hidden=config
  $('dialog').showModal()
}
$('controls').onclick=()=>dialogo(false);$('options').onclick=()=>dialogo(true)
$('dialog').onclick=e=>{if(e.target===$('dialog'))$('dialog').close()}
const htmlInicial=$('title').innerHTML,missao=$('mission').innerHTML
function tela(modo){
  if(estado==='jogo'&&modo!=='pausa'){
    op.record=Math.max(op.record,s.p.pontos);salvar();opcoes()
  }
  fecharCena()
  $('troca').hidden=true;estado=modo;pendente=false;entrada.soltar()
  pausarRadio();ambienteSom(false);limpar()
  $('explorar').hidden=modo!=='menu';menu.hidden=false;menu.classList.toggle('alt',modo!=='menu')
  const pausa=modo==='pausa',inicio=modo==='menu',venceu=modo==='salvo'
  $('title').innerHTML=inicio?htmlInicial:pausa?'<span>JOGO</span><span>PAUSADO</span>':venceu?'<span>RESGATE</span><span>CONCLUÍDO</span>':'<span>FIM DE</span><span>JOGO</span>'
  $('type').textContent=inicio?'OPERAÇÃO ÚLTIMA BARREIRA':pausa?'FPSO BOTAFOGO':venceu?'MISSÃO CUMPRIDA':'SOBREVIVÊNCIA'
  $('mission').innerHTML=inicio?missao:pausa?(s.objetivo?.fala||'A partida está pausada.'):venceu?'Você deixou o FPSO BOTAFOGO com vida.':'Os infectados tomaram o convés.'
  $('result').textContent=inicio?'':s.livre?'EXPLORAÇÃO':s.concluidas+'/10 MISSÕES'+'   /   '+s.p.abates+(s.p.abates===1?' ABATE':' ABATES')+'   /   '+s.p.pontos+' PTS'
  $('btntext').textContent=inicio?'JOGAR':pausa?'VOLTAR':'REPETIR'
  $('exit').hidden=inicio;$('exit').textContent=pausa?'SAIR DA PARTIDA':'MENU INICIAL'
  if(!inicio&&!pausa){
    menu.hidden=true
    som(venceu?'salvo':'morto')
    const resultado=()=>{estado='relatorio';relatorio(s,()=>{estado='menu';explorar=false;jogar()},()=>tela('menu'))}
    if(venceu){estado='saida';voo=0;desfecho(s,resultado)}
    else resultado()
  }
}
$('exit').onclick=()=>{
  if(s){op.record=Math.max(op.record,s.p.pontos);salvar();opcoes()}
  tela('menu')
}
let voo=0
function entrar(){
  estado='jogo';pendente=false;menu.hidden=true;entrada.ativar()
  anterior=performance.now();ambienteSom(true)
  amostra=0;quadros=0
}
function retirar(e){
  e.worker?.body.skeleton.dispose()
  scene.remove(e.mesh)
}
const quedas=criarQuedas(scene,retirar,e=>{
  const [x,y,z]=bordo(e)
  const piso=planta.terreno.niveis(x,y).find(h=>h<=z+.12&&h>=z-5)
  return piso==null?e.h:e.h+piso-z
})
function ativar(){
  if(!pronto||estado==='jogo')return
  if(estado!=='pausa'){
    for(const e of modelos.values())retirar(e)
    quedas.clear()
    modelos.clear();s=new Partida(explorar);s.lanterna=true
    if(!explorar){
      menu.hidden=true;estado='intro';pendente=false;ambienteSom(true)
      abertura(entrar);return
    }
  }
  entrar()
}
function jogar(){
  volume();prepararRadio(ordens)
  if(!pronto){pendente=true;$('btntext').textContent='AGUARDE';$('load').textContent='Montando o convés…';return}
  ativar()
}
$('start').onclick=()=>{if(estado!=='pausa')explorar=false;jogar()}
$('explorar').onclick=()=>{explorar=true;jogar()}
function mapa(){
  fecharCena();estado='mapa';entrada.soltar();pausarRadio();ambienteSom(false)
  carta(s,()=>{
    estado='jogo';anterior=performance.now();entrada.ativar();ambienteSom(true)
  })
}
const pausar=()=>{if(estado==='jogo')tela('pausa')}
const entrada=controles(canvas,op,{partida:()=>estado==='jogo'?s:null,pausar,mapa})
window.addEventListener('keydown',e=>{
  if(!['menu','pausa'].includes(estado)||$('dialog').open||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
  const code=codigo(e)
  if(estado==='pausa'&&code==='KeyP')jogar()
  else if(code==='Enter'&&document.activeElement?.tagName!=='BUTTON'){
    if(estado==='menu')explorar=false
    jogar()
  }
})
function quadro(dt){
  const p=s.p
  const toque=entrada.touch.ativo()
  const leve=op.quality==='low'||op.quality==='auto'&&(toque||qualidade<.77)
  const pronto=world.frames(s,leve)
  $('troca').hidden=pronto
  if(!pronto)return
  if(s.decisao){
    estado='decisao';entrada.soltar();pausarRadio();limpar()
    escolha(s.decisao,i=>{
      s.decidir(i)
      if(s.status==='jogando')entrar()
      else {estado='jogo';tela(s.status)}
    })
    return
  }
  entrada.simular(s,dt)
  radio(s);tensao(s)
  for(const e of s.inimigos){
    if(e.caido)continue
    if(!modelos.has(e.id)){
      Object.assign(e,criarZumbi(scene,e.tipo));modelos.set(e.id,e)
    }
    if(e.morto){
      modelos.delete(e.id)
      quedas.add(e,s.t,leve)
    }else animar(e)
  }
  quedas.update(s.t,p)
  for(const [id,e] of modelos)if(!s.inimigos.includes(e)){retirar(e);modelos.delete(id)}
  const balanco=op.steady?0:p.mov*(1-.77*p.foco)
  cam.fov=74-24*p.foco+(toque?0:p.corre*6);cam.updateProjectionMatrix()
  cam.position.set(p.x,p.y+balanco*.023*Math.sin(p.fase*2),p.z)
  cam.rotation.set(p.pitch,p.yaw,.005*balanco*Math.cos(p.fase),'YXZ')
  for(const ev of s.eventos){
    som(ev.tipo,ev.pan)
    if(ev.tipo==='pulso'){
      const inicial=v(.19*(1-p.foco),-.166,-1.09).applyQuaternion(cam.quaternion).add(cam.position)
      const pos=rastro.geometry.attributes.position
      pos.setXYZ(0,...inicial);pos.setXYZ(1,ev.x,ev.y,ev.z);pos.needsUpdate=true
      impacto.position.set(ev.x,ev.y,ev.z)
      impacto.material.color.setHex(ev.atingiu?0xff5a26:0x81e9ff)
    }
  }
  s.eventos.length=0
  impacto.visible=rastro.visible=p.flash>0
  rastro.material.opacity=p.flash*8
  world.atualizarCena(render,cam,s,leve)
  filmar(scene,cam,leve)
  if(!s.livre&&!p.travessia)arma(render,p,cam.aspect,op.steady,s)
  if(s.livre&&s.semPainel)limpar()
  else painel(s,!entrada.preso(),toque)
  entrada.touch.atualizar(s);situacao(s,toque)
  if(s.status!=='jogando')tela(s.status)
}
function loop(t){
  const intervalo=(t-anterior)/1000;anterior=t
  if(estado==='jogo'){
    quadro(clamp(intervalo,0,.1))
    if(op.quality==='auto'&&$('troca').hidden){
      amostra+=intervalo;quadros++
      if(amostra>=2.1||(amostra>.74&&quadros/amostra<23&&qualidade>.76)){
        const fps=quadros/amostra,novo=clamp(qualidade+(fps<23?-.33:fps<40?-.11:fps>57?.05:0),.55,1.22)
        if(novo!==qualidade){qualidade=novo;resolucao()}
        amostra=quadros=0
      }
    }
  }else if(['intro','decisao','saida'].includes(estado)){
    const dt=clamp(intervalo,0,.1)
    quadroCena(dt)
    if(estado==='saida'){
      voo=Math.min(16,voo+dt);s.voo=voo
      cam.position.set(8+voo*.72,11+voo*1.1,194+voo*.55)
      cam.lookAt(0,7+voo*.73,183-voo)
      world.atualizarCena(render,cam,s,true)
      filmar(scene,cam,true)
    }
  }else if(estado!=='mapa')particulas(t/1000)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
async function carregar(){
  try{
    render=new T.WebGLRenderer({canvas,antialias:!entrada.touch.ativo(),powerPreference:'high-performance'})
    render.autoClear=false;resolucao();filmar=lente(render)
    arma=visor();world=await ambiente(scene)
    pronto=true;$('load').textContent='';$('btntext').textContent='JOGAR'
    if(pendente&&!$('dialog').open&&!document.hidden)ativar()
    else pendente=false
  }catch(e){
    pendente=false;entrada.soltar()
    console.error(e);$('load').textContent=render?'Falha ao carregar o mapa. Confira a conexão e tente de novo.':'Ative WebGL 2 ou tente outro navegador.'
    $('btntext').textContent='REABRIR';$('start').onclick=()=>location.reload()
  }
}
carregar()
