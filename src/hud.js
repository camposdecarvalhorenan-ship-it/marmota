import {rede,caixas,setor,acessos,proxima,acao,mundo} from './map.js'
import {dist} from './sim.js'
const hud=document.querySelector('#hud'),ash=document.querySelector('#ash')
const c=hud.getContext('2d'),a=ash.getContext('2d')
const laranja='#ff713d',claro='#f3f7ef',azul='#63ecfb',verde='#7affbb',cinza='#abc3cc',escuro='#061016c7',mono='Menlo,monospace'
const brasas=Array.from({length:175},()=>[Math.random(),Math.random(),Math.random()])
let w,h,scale
export function ajustar(){
  const dpr=Math.min(2,devicePixelRatio)
  scale=Math.min(1.5,Math.max(.65,Math.min(innerWidth/1140,innerHeight/720)))
  w=innerWidth/scale;h=innerHeight/scale
  for(const t of [hud,ash]){
    t.width=innerWidth*dpr;t.height=innerHeight*dpr
    t.getContext('2d').setTransform(dpr*scale,0,0,dpr*scale,0,0)
  }
}
export function particulas(t){
  a.clearRect(0,0,w,h)
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  for(const [u,v,m] of brasas){
    if(m<.6){
      const x=((u+t*.26)%1)*w,y=h*((2+v-t*.56%1)%1)
      a.fillStyle='rgba(255,112,40,'+(.16+m)+')'
      a.fillRect(x,y,1+m*3,1+m)
    }else{
      const x=(2+u-t*.066%1)%1*w,y=h*((v+t*.91)%1)
      a.strokeStyle='#b0daf61a';a.lineWidth=.72
      a.beginPath();a.moveTo(x,y);a.lineTo(x-9*m,y+44*m);a.stroke()
    }
  }
}
export const limpar=()=>c.clearRect(0,0,w,h)
function texto(str,x,y,tam,cor=claro,align='left',font=mono){
  c.font='bold '+tam+'px '+font;c.textAlign=align;c.fillStyle=cor
  c.shadowColor='#001017';c.shadowBlur=4;c.fillText(str,x,y);c.shadowBlur=0
}
function bloco(x,y,w,h,cor=escuro){
  c.fillStyle=cor;c.fillRect(x,y,w,h)
}
function traco(x,y,u,v,cor,n){
  c.strokeStyle=cor;c.lineWidth=n;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function ponto(x,y,r,cor){
  c.fillStyle=cor;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
// Cache do andar atual. Os pisos acima e abaixo não cobrem o trajeto.
const base=document.createElement('canvas');base.width=base.height=264
const mapa=base.getContext('2d')
let cache=null
function pisos(s){
  const p=s.p
  if(cache&&Math.abs(cache.h-p.h)<.6&&Math.hypot(cache.x-p.x,cache.z-p.z)<4)return
  const X=Math.round(p.x*5),Z=Math.round(p.z*5)
  cache={x:X/5,z:Z/5,h:p.h}
  const a=rede.a,g=rede.grade
  mapa.clearRect(0,0,264,264);mapa.fillStyle='#385561'
  for(let j=0;j<264;j++)for(let i=0;i<264;i++){
    const x=X+i-132,z=Z+j-132
    for(let k=g[(1110-z)*424+212-x];k&&a[k*5]===x&&a[k*5+1]===z;k++){
      if(Math.abs(a[k*5+2]/300-p.h)<1.1){mapa.fillRect(i,j,1,1);break}
    }
  }
}
function radar(s,compacto=false){
  const p=s.p
  c.save();c.translate(108,105)
  ponto(0,0,79,'#031016de');c.strokeStyle='#d1e8ef73';c.lineWidth=1.3;c.stroke()
  c.clip()
  c.save()
  c.rotate(p.yaw)
  const esc=3.58
  c.scale(esc,esc);c.translate(-p.x,-p.z)
  pisos(s)
  c.drawImage(base,cache.x-26.4,cache.z-26.4,52.8,52.8)
  if(!s.livre)caixas.forEach(({x,z,h},i)=>{if(!s.caixas[i]&&Math.abs(h-p.h)<1.75)bloco(x-.68,z-.68,1.36,1.36,azul)})
  for(const e of acessos)for(const lado of ['base','topo']){
    const q=mundo(e[lado])
    if(Math.abs(p.h-q.h)<.92&&dist(p,q)<23){
      const k=lado==='base'?-1:1
      traco(q.x-.66,q.z-.46*k,q.x,q.z+.39*k,'#ffcb6b',.44)
      traco(q.x+.66,q.z-.46*k,q.x,q.z+.39*k,'#ffcb6b',.44)
    }
  }
  if(s.rota.length){
    c.beginPath();c.moveTo(p.x,p.z)
    for(const pt of s.rota){c.lineTo(pt.x,pt.z);if(dist(pt,p)>26)break}
    c.lineWidth=.54;c.strokeStyle=verde;c.stroke()
    ponto(s.dest.x,s.dest.z,1.04,verde)
  }
  for(const e of s.inimigos)if(!e.morto){
    let d=Math.hypot(e.x-p.x,e.z-p.z),r=Math.min(1,20/d)
    ponto(p.x+(e.x-p.x)*r,p.z+(e.z-p.z)*r,e.tipo===2?1.36:.94,Math.abs(e.h-p.h)>1.8?'#bd7886':e.tipo===2?'#ffbb4a':'#ff4937')
  }
  c.restore()
  c.beginPath();c.moveTo(0,0);c.lineTo(-38,-56);c.lineTo(38,-56);c.fillStyle='#b1e5f02b';c.fill()
  c.beginPath();c.moveTo(0,-8);c.lineTo(-6,6);c.lineTo(0,3);c.lineTo(6,6);c.closePath();c.fillStyle=claro;c.fill()
  c.restore()
  if(!compacto)texto(setor(p.x,p.z,p.h).toUpperCase(),108,206,13,claro,'center')
}
function aviso(txt,y,cor=claro,tam=14){
  c.font='bold '+tam+'px '+mono
  const larg=c.measureText(txt).width+34
  bloco((w-larg)/2,y-tam-8,larg,tam+19)
  bloco((w-larg)/2,y-tam-8,3,tam+19,cor)
  texto(txt,w/2,y,tam,cor,'center')
}
export function painel(s,livre,toque=false){
  limpar()
  const p=s.p,x=w/2,y=h/2
  const g=c.createRadialGradient(x,y,h*.24,x,y,Math.hypot(w,h)*.55)
  g.addColorStop(0,'#0000');g.addColorStop(1,p.dano||p.vida<=30?'rgba(190,25,4,'+(.36+p.dano)+')':'#0010189a')
  bloco(0,0,w,h,g)
  if(p.dano){
    c.save();c.translate(x,y);c.rotate(p.yaw-p.origem)
    c.lineWidth=5;c.strokeStyle='#ff5626';c.beginPath();c.arc(0,0,103,-1.96,-1.18);c.stroke();c.restore()
  }
  if(p.impulso>4.53){
    c.lineWidth=8;c.strokeStyle='#8ff7fc91';c.beginPath();c.arc(x,y,(5-p.impulso)*w*1.4,0,Math.PI*2);c.stroke()
  }
  if(toque){
    const r=document.getElementById('mapa').getBoundingClientRect()
    c.save()
    c.translate((r.left+r.width/2)/scale,(r.top+r.height/2)/scale)
    const zoom=r.width/(160*scale)
    c.scale(zoom,zoom);c.translate(-108,-105)
    radar(s,true);c.restore()
  }else{
  radar(s)
  texto('Z '+(p.h+104.17).toFixed(2).replace('.',',')+' m',108,224,12,cinza,'center')
  texto('[M] MAPA   [G] VOLTAR',108,244,11,claro,'center')
  texto('[L] LANTERNA  '+(s.lanterna?'LIGADA':'DESLIGADA'),108,262,11,s.lanterna?azul:cinza,'center')
  if(s.livre)aviso('EXPLORAÇÃO   /   FPSO BOTAFOGO',54,azul)
  else{
  const vivos=s.inimigos.reduce((n,e)=>n+Number(!e.morto),0)
  bloco(x-130,28,260,39)
  bloco(x-130,28,4,39,s.fim?verde:laranja)
  texto(s.fim?'CHEGUE AO RESGATE':'MISSÃO '+String(s.nivel).padStart(2,'0')+' / 10',s.fim?x:x-105,53,15,s.fim?verde:claro,s.fim?'center':'left')
  if(!s.fim)texto(String(vivos).padStart(2,'0')+' HOSTIS',x+105,52,13,laranja,'right')
  texto(String(p.pontos).padStart(6,'0'),w-34,55,30,claro,'right')
  texto(String(p.abates).padStart(2,'0')+(p.abates===1?'  ABATE':'  ABATES'),w-35,78,14,laranja,'right')
  }
  if(s.objetivo){
    texto('[T] REPETIR RÁDIO',108,282,11,verde,'center')
    texto(s.objetivo.acao.toUpperCase(),x,139,14,claro,'center')
    texto(s.titulo.toUpperCase(),x,161,12,cinza,'center')
  }
  if(s.dest){
    const q=s.guiaAtual()
    const d=Math.round(dist(p,s.dest))
    const ang=q?p.yaw-Math.atan2(p.x-q.x,p.z-q.z):0
    const dir=Math.atan2(Math.sin(ang),Math.cos(ang))
    const seta=!q?'':Math.abs(dir)<.36?'↑':dir<0?'←':'→'
    texto(d<2?'◆  '+s.dest.nome.toUpperCase()+'   •   CHEGOU':seta+'   '+s.dest.nome.toUpperCase()+'   /   '+d+' m',x,94,16,verde,'center')
    if(q?.op&&dist(q,p)<4.3)texto(acao(q.op),x,116,13,'#ffcb6b','center')
  }
  if(s.dur>0)aviso(s.msg,Math.max(201,h*.28),laranja,15)
  }
  const dx=5+7*p.mov+8*p.kick
  c.save();c.translate(x,y)
  if(!p.carga){
    ponto(0,0,3.15,'#061215ac');ponto(0,0,1.9,p.foco>.6?azul:claro)
    for(let i=0;i<4;i++){
      if(p.foco<.65){traco(dx,0,dx+7,0,'#0008',3.5);traco(dx,0,dx+7,0,claro,1.7)}
      c.rotate(Math.PI/2)
    }
  }else{
    c.strokeStyle=azul;c.lineWidth=2;c.beginPath();c.arc(0,0,16,-Math.PI/2,Math.PI*(1.5-2*p.carga/1.46));c.stroke()
    if(!toque)texto('RECARREGANDO',0,47,12,claro,'center')
  }
  if(p.alvo){
    for(let j=0;j<4;j++){
      traco(7,7,14,14,p.eliminou?laranja:claro,2.8);c.rotate(Math.PI/2)
    }
  }
  if(p.bonus){
    c.globalAlpha=Math.min(1,p.bonus*3)
    texto('+'+p.premio+(p.preciso?'   PRECISO':''),38,-9+p.bonus*15,14,'#ffc876')
    if(p.serie>1)texto(p.serie+'×  EM SÉRIE',38,12+p.bonus*15,12,claro)
    c.globalAlpha=1
  }
  c.restore()
  if(toque)return
  const perto=s.porPerto()
  const op=proxima(p)
  if(p.travessia)aviso(acao(p.travessia.op)+'     [G] CANCELAR',h-117,azul)
  else if(perto==='missao')aviso('[E]   '+s.objetivo.acao.toUpperCase(),h-167,verde)
  else if(perto==='resgate')aviso('[E]   EMBARCAR',h-167,verde)
  else if(op)aviso('[E]   '+acao(op),h-146,'#ffcb6b')
  else if(!s.livre&&perto>=0)aviso(s.caixas[perto]?'CAIXA DISPONÍVEL EM '+Math.ceil(s.caixas[perto])+'s':'[E]   VIDA E CARGAS',h-167,azul)
  else if(p.mun<8&&!p.carga&&p.res)aviso('[R]   RECARREGAR',h-150,laranja)
  else if(livre&&s.t<7)aviso('WASD   ANDAR   /   MOUSE   OLHAR   /   V   CAPTURAR',h-136,claro,12)
  else if(s.livre&&s.t<12)aviso('WASD   ANDAR     /     E   ESCADAS     /     M   DESTINOS',h-100,claro,12)
  else if(s.t<7&&!s.fim)aviso('WASD   MOVER     /     MOUSE   MIRAR E DISPARAR',h-139,claro,12)
  if(s.livre){texto('[H] PAINEL     [P] PAUSA',x,h-32,11,cinza,'center');return}
  bloco(30,h-97,219,67)
  bloco(30,h-97,4,67,p.vida<32?laranja:azul)
  texto('✚',47,h-58,25,p.vida<32?laranja:azul)
  texto(Math.ceil(p.vida),82,h-58,30,claro)
  texto('VIDA',228,h-61,12,cinza,'right')
  for(let i=0;i<10;i++){
    bloco(48+i*18.3,h-47,16,6,'#405058')
    bloco(48+i*18.3,h-47,16*Math.min(1,Math.max(0,p.vida/10-i)),6,p.vida<32?laranja:azul)
  }
  texto('[ESPAÇO] IMPULSO  '+(p.impulso?p.impulso.toFixed(1)+'s':'PRONTO'),32,h-110,12,p.impulso?cinza:claro)
  bloco(w-223,h-97,193,67)
  bloco(w-34,h-97,4,67,laranja)
  texto('PULSAR   /   07',w-48,h-108,13,claro,'right')
  texto(String(p.mun).padStart(2,'0'),w-131,h-51,42,p.mun<8?laranja:claro,'right')
  texto('/ '+String(p.res).padStart(3,'0'),w-50,h-53,21,cinza,'right')
  if(s.legenda){
    const frase=s.legenda
    const meio=frase.indexOf(' ',Math.floor(frase.length/2)-3)
    bloco(x-304,h-122,608,91,'#031015ed')
    bloco(x-304,h-122,3,91,verde)
    texto('◉  '+s.transmissao.ordem.voz.toUpperCase()+'   /   RÁDIO',x,h-99,12,verde,'center')
    texto(frase.slice(0,meio),x,h-74,16,claro,'center')
    texto(frase.slice(meio+1),x,h-51,16,claro,'center')
  }else texto('[P] PAUSA',x,h-32,11,cinza,'center')
}
