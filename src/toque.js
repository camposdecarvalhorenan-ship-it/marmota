import {acao,proxima,distancia} from './map.js'

export function criarToque(canvas,op,{partida,pausar,mapa},teclas,girar){
  const ui=document.getElementById('toque')
  if(!ui)return null
  const el=id=>document.getElementById(id)
  const dedos=new Map(),stick=el('stick'),botao=el('usar')
  const escrever=(id,v)=>{const n=el(id);if(n.textContent!==v)n.textContent=v}
  const ativo=()=>op.touch==='on'||(op.touch==='auto'&&matchMedia('(pointer:coarse)').matches)
  const automatico=()=>op.tiroMovel!=='manual'
  let mira=false
  function limpar(){
    for(const d of dedos.values())d.alvo.classList.remove('pressionado')
    dedos.clear()
    stick.firstElementChild.style.transform=''
    teclas.mx=teclas.my=0
    mira=teclas.miraToque=teclas.disparoToque=teclas.autoToque=false
    el('mirar').classList.remove('pressionado')
  }
  function exibir(){
    limpar()
    const s=partida()
    ui.hidden=!s||!ativo()
    if(!ui.hidden){
      ui.classList.toggle('livre',s.livre)
      ui.classList.toggle('assistido',automatico()&&!s.livre)
      atualizar(s)
    }
  }
  function mover(e){
    const d=dedos.get(e.pointerId),s=partida()
    if(!d||!s)return
    const x=e.clientX-d.x,y=e.clientY-d.y
    if(d.id==='stick'){
      const r=d.r,n=Math.hypot(x,y),k=Math.min(1,r/(n||1))
      stick.firstElementChild.style.transform='translate('+x*k+'px,'+y*k+'px)'
      const ganho=Math.max(0,Math.min(1,(n/r-.12)/.88))/(n||1)
      teclas.mx=x*ganho;teclas.my=-y*ganho
    }else if(d.id==='olhar'||d.id==='fogo'){
      const fator=3.3*400/Math.max(320,Math.min(600,innerWidth,innerHeight))
      girar(s.p,x*fator,y*fator)
      d.x=e.clientX;d.y=e.clientY
    }
  }
  function fim(e){
    const d=dedos.get(e.pointerId)
    if(!d)return
    dedos.delete(e.pointerId)
    if(d.id==='stick'){
      teclas.mx=teclas.my=0
      stick.firstElementChild.style.transform=''
    }
    if(d.id==='olhar')teclas.autoToque=false
    if(d.id==='fogo')teclas.disparoToque=false
    if(d.id!=='mirar')d.alvo.classList.remove('pressionado')
  }
  function inicio(e){
    const s=partida()
    if(!s||ui.hidden||e.button!==0)return
    const alvo=e.target.closest('button')||canvas,id=alvo===canvas?'olhar':alvo.id
    // Trocar de tela somente no clique completo, evitando que o fim do
    // toque acione outro botão na mesma posição do menu.
    if(id==='pausa'||id==='mapa')return
    e.preventDefault()
    if([...dedos.values()].some(d=>d.id===id))return
    alvo.setPointerCapture(e.pointerId)
    const d={alvo,id,x:e.clientX,y:e.clientY}
    dedos.set(e.pointerId,d)
    if(id!=='mirar')alvo.classList.add('pressionado')
    switch(id){
      case 'stick':{
        const b=stick.getBoundingClientRect()
        d.x=b.left+b.width/2;d.y=b.top+b.height/2;d.r=b.width*.34
        mover(e);break
      }
      case 'olhar':
        // A área inicial define o gesto até soltar, mesmo cruzando um botão.
        teclas.autoToque=automatico()&&!s.livre&&!s.fim&&e.clientX>=innerWidth*.5
        if(teclas.autoToque)s.disparar(true)
        break
      case 'fogo':teclas.disparoToque=true;s.disparar();break
      case 'mirar':mira=!mira;teclas.miraToque=mira;alvo.classList.toggle('pressionado',mira);break
      case 'usar':if(s.p.travessia)s.recuperar();else s.usar();break
      case 'carregar':s.recarregar();break
      case 'pulso':s.impulso();break
      case 'deslize':teclas.deslizar=true;break
      case 'retorno':s.recuperar();break
      case 'luz':s.lanterna=!s.lanterna;s.eventos.push({tipo:'interruptor'});break
      case 'radio':s.transmitir();break
    }
  }
  el('pausa').onclick=()=>{if(partida())pausar()}
  el('mapa').onclick=()=>{if(partida())mapa()}
  for(const alvo of [canvas,ui]){
    // No WebKit, consumir o toque nativo depois da ação por Pointer Events.
    // Mapa e pausa usam o clique nativo para evitar toques através do menu.
    alvo.addEventListener('touchend',e=>{
      if(!ui.hidden&&e.cancelable&&!e.target.closest('#mapa,#pausa'))e.preventDefault()
    },{passive:false})
    alvo.addEventListener('gesturestart',e=>{
      if(!ui.hidden&&e.cancelable)e.preventDefault()
    },{passive:false})
    alvo.addEventListener('pointerdown',inicio)
    alvo.addEventListener('pointermove',mover)
    for(const evt of ['pointerup','pointercancel','lostpointercapture'])alvo.addEventListener(evt,fim)
    alvo.addEventListener('contextmenu',e=>e.preventDefault())
  }
  window.addEventListener('resize',limpar)
  function atualizar(s){
    if(ui.hidden)return
    const p=s.p,o=s.objetivo,perto=s.livre?-1:s.porPerto(),escada=proxima(p)
    const tarefa=p.travessia?'Cancelar':perto==='missao'?o.acao:perto==='resgate'?'Embarcar':
      escada?acao(escada):perto>=0&&!s.caixas[perto]?'Suprimentos':''
    botao.hidden=!tarefa
    escrever('usar',tarefa)
    escrever('vida','✚ '+Math.ceil(p.vida))
    el('vida').classList.toggle('critica',p.vida<32)
    escrever('cargas',p.carga?'Recarga…':p.mun+' / '+p.res)
    escrever('pulso',p.impulso?Math.ceil(p.impulso)+'s':'Pulso')
    el('luz').classList.toggle('ligada',s.lanterna)
    const alvo=s.dest,q=s.guiaAtual()
    const a=q?p.yaw-Math.atan2(p.x-q.x,p.z-q.z):0
    const seta=!q?'':Math.cos(a)>.94?'↑':Math.sin(a)<0?'←':'→'
    escrever('ordem',s.livre?'Exploração':(s.fim?'Resgate':s.nivel+'/10')+' · '+o.acao)
    escrever('rota',alvo?seta+' '+alvo.nome+' · '+Math.round(distancia(p,alvo))+' m':'')
    escrever('legenda',s.legenda?s.transmissao.ordem.voz+'  /  '+s.legenda:'')
    const auto=automatico()&&!s.livre&&!s.fim
    const dica=auto&&s.t<9&&!p.abates?'Arraste à direita para mirar e atirar':''
    escrever('recado',s.dur&&!s.livre?s.msg:dica)
    escrever('modoTiro',auto?'AUTO':'')
    el('modoTiro').classList.toggle('ativo',auto&&!!teclas.autoToque)
  }
  return {ativo,exibir,atualizar,ocultar(){limpar();ui.hidden=true}}
}
