// A captura relativa pode ser recusada em visualizadores embutidos.
// Sem ela, o cursor anda livremente e a borda prolonga a rotação.
import {criarToque} from './toque.js'
const movimento=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
const atalhos=new Set([...movimento,'ShiftLeft','ShiftRight','KeyF','KeyQ','Space','KeyP','Escape','KeyM','KeyG','KeyC','KeyR','KeyE','KeyV','KeyL','KeyH','KeyT'])
export function codigo(e){
  if(e.code && e.code!=='Unidentified')return e.code
  if(/^[a-z]$/i.test(e.key))return 'Key'+e.key.toUpperCase()
  return e.key===' '?'Space':e.key==='Shift'?'ShiftLeft':e.key
}

export function controles(canvas,op,{partida,pausar,mapa}){
  const teclas={},pendentes=new Set()
  let anterior=null,bordaX=0,bordaY=0,capturado=false,solicitacao=0,livre=false
  const touch=typeof document.getElementById==='function'?criarToque(canvas,op,{partida,pausar,mapa},teclas,girar):null
  const preso=()=>document.pointerLockElement===canvas
  function zerarMouse(){anterior=null;bordaX=bordaY=0}
  function soltar(){
    touch?.ocultar()
    solicitacao++;capturado=false;zerarMouse()
    for(const k in teclas)delete teclas[k]
    pendentes.clear()
    canvas.style.cursor=''
    if(preso())document.exitPointerLock()
  }
  function alternar(){
    livre=preso()
    if(livre){
      capturado=false;zerarMouse()
      document.exitPointerLock()
    }else ativar()
  }
  function falha(){
    if(!preso()){capturado=false;zerarMouse()}
  }
  function ativar(){
    canvas.focus({preventScroll:true})
    touch?.exibir()
    canvas.style.cursor=touch?.ativo()?'':'none'
    zerarMouse()
    if(touch?.ativo()||livre||preso()||!canvas.requestPointerLock)return
    const id=++solicitacao
    try{
      canvas.requestPointerLock()?.catch(()=>{if(id===solicitacao)falha()})
    }catch{falha()}
  }
  document.addEventListener('pointerlockerror',falha)
  document.addEventListener('pointerlockchange',()=>{
    zerarMouse()
    if(preso()){
      if(!partida()){document.exitPointerLock();return}
      capturado=true
    }else if(capturado){
      capturado=false
      pausar()
    }
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pausar()})
  window.addEventListener('blur',pausar)
  window.addEventListener('keydown',e=>{
    const s=partida(),code=codigo(e)
    if(!s||e.metaKey||e.ctrlKey||e.altKey||!atalhos.has(code))return
    e.preventDefault()
    if(teclas[code])return
    teclas[code]=true
    // Também registrar toques que começam e terminam entre dois frames.
    if(movimento.has(code))pendentes.add(code)
    if(e.repeat)return
    switch(code){
      case 'KeyP':case 'Escape':pausar();break
      case 'KeyM':mapa();break
      case 'KeyG':s.recuperar();break
      case 'KeyC':teclas.deslizar=true;break
      case 'KeyR':s.recarregar();break
      case 'KeyT':s.transmitir();break
      case 'KeyE':s.usar();break
      case 'Space':s.impulso();break
      case 'KeyF':s.disparar();break
      case 'KeyV':alternar();break
      case 'KeyH':if(s.livre)s.semPainel=!s.semPainel;break
      case 'KeyL':s.lanterna=!s.lanterna;s.eventos.push({tipo:'interruptor'});break
    }
  },true)
  window.addEventListener('keyup',e=>{delete teclas[codigo(e)]},true)
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('mousedown',e=>{
    const s=partida()
    if(!s||touch?.ativo())return
    e.preventDefault();canvas.focus({preventScroll:true})
    if(e.button===0){teclas.fire=true;s.disparar()}
    if(e.button===2)teclas.aim=true
  })
  window.addEventListener('mouseup',e=>{
    if(e.button===0)teclas.fire=false
    if(e.button===2)teclas.aim=false
  },true)
  function girar(p,dx,dy){
    const sens=.00235*op.sens/100*(1-.38*p.foco)
    p.yaw-=dx*sens
    p.pitch=Math.max(-1.39,Math.min(1.39,p.pitch-dy*sens))
  }
  const borda=(x,tam)=>Math.max(0,1-(tam-x)/32)-Math.max(0,1-x/32)
  document.addEventListener('mousemove',e=>{
    const s=partida()
    if(!s||touch?.ativo())return
    const x=e.clientX,y=e.clientY
    let dx=e.movementX||0,dy=e.movementY||0
    if(!preso()){
      if(anterior){dx=x-anterior.x;dy=y-anterior.y}
      else if(Math.abs(dx)>140||Math.abs(dy)>140)dx=dy=0
      if(dx||dy){
        bordaX=borda(x,innerWidth);bordaY=borda(y,innerHeight)
      }
    }else if(!dx&&!dy&&anterior){
      dx=x-anterior.x;dy=y-anterior.y
    }
    anterior={x,y}
    girar(s.p,dx,dy)
  },true)
  canvas.addEventListener('mouseleave',()=>{
    if(!preso()){zerarMouse();teclas.fire=teclas.aim=false}
  })
  function simular(s,dt){
    if(!preso()&&(bordaX||bordaY))girar(s.p,1260*dt*bordaX,740*dt*bordaY)
    for(let t=dt;t>1e-8;t-=1/60){
      const passo=Math.min(t,1/60)
      if(pendentes.size){
        const pulso={...teclas}
        for(const code of pendentes)pulso[code]=true
        pendentes.clear()
        s.simular(passo,pulso)
        teclas.deslizar=pulso.deslizar
      }else s.simular(passo,teclas)
    }
  }
  return {touch,ativar,soltar,preso,simular,teclas}
}
