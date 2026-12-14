import {mundo,bordo,planta,caixas,inicio,rede,resgate,pisoDe,limite,diretos,distancia,proxima,iniciarTravessia,avancar,centro} from './map.js'
import {criarCaminhada,OLHOS} from './caminhada.js'
export {resgate}
export const dist=distancia
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const mira=p=>({x:-Math.sin(p.yaw)*Math.cos(p.pitch),y:Math.sin(p.pitch),z:-Math.cos(p.yaw)*Math.cos(p.pitch)})
const pausa=(a,k,dt)=>a[k]=Math.max(0,a[k]-dt)
import {objetivo,total} from './missoes.js'
function raio(a,b,c,r,u){
  const l=a*u.x+b*u.y+c*u.z,h=l*l-a*a-b*b-c*c+r*r
  return h<0||l<0?Infinity:Math.max(0,l-Math.sqrt(h))
}
export class Partida{
  constructor(livre=false,local=inicio){
    this.p={x:0,z:6,y:1.59,yaw:0,pitch:0,vida:100,mun:30,res:150,carga:0,flash:0,kick:0,tiro:0,corre:0,
      mov:0,fase:0,foco:0,slide:0,passo:0,espera:0,impulso:0,dano:0,alvo:0,ferida:0,abates:0,pontos:0,combo:0,serie:0}
    this.inimigos=[];this.eventos=[];this.caixas=caixas.map(()=>0)
    this.t=0;this.concluidas=0;this.proximo=0;this.fim=false;this.status='jogando';this.nav=0;this.id=0
    this.livre=livre;this.dur=0;this.rota=[];this.dest=null;this.tempoGuia=0
    this.pes=criarCaminhada(planta.terreno,planta.navio)
    this.colocar(local)
    this.campo()
    if(!livre){
      this.objetivo=objetivo(0)
      this.transmitir()
      this.nascer(rede.perto({x:0,z:-3,h:0},1,rede.principal),0)
      this.portal()
    }
    else this.aviso('EXPLORAÇÃO   /   M  ABRE O MAPA')
  }
  atualizar([X,Y,Z]){
    const p=this.p
    Object.assign(p,mundo([X,Y,Z-OLHOS]))
    p.y=p.h+(p.olhos??1.59)
  }
  colocar(pos){
    const p=this.p
    p.travessia=null;p.slide=0;p.olhos=1.59
    this.atualizar(this.pes.colocar(...bordo(pos)))
    this.ancora=pisoDe(p)
    this.nav=0;this.tempoGuia=0
  }
  recuperar(){
    this.atualizar(this.p.travessia?this.pes.mover(0,0,0):this.pes.recuperar())
    this.p.travessia=null;this.nav=0;this.p.slide=0
    const n=pisoDe(this.p)
    if(n&&rede.grupo[n]===rede.principal)this.ancora=n
    else this.colocar(rede.ponto(this.ancora||inicio.no))
    this.aviso('RETORNO AO PISO',1.2)
  }
  campo(){
    const p=this.p
    const no=p.travessia?p.travessia.op.para:pisoDe(p)
    if(no&&rede.grupo[no]===rede.principal)this.ancora=no
    if(!this.ancora)this.ancora=inicio.no
    if(rede.fila[0]!==this.ancora)rede.iniciar(this.ancora)
    if(!this.livre&&!this.fim)rede.expandir(125)
    this.nav=.42
  }
  marcar(local){
    this.dest=local;this.rota=[];this.tempoGuia=0
    if(local)this.guia()
  }
  guia(){
    this.rota=[];this.tempoGuia=1.25
    if(!this.dest)return
    const fim=this.dest.no
    if(rede.grupo[fim]!==rede.grupo[this.ancora])return
    if(rede.fila[0]!==this.ancora)rede.iniciar(this.ancora)
    if(rede.vis[fim]!==rede.versao)rede.expandir(Infinity,fim)
    for(let i=fim;i;i=rede.destino[i]){
      const pt=rede.ponto(i)
      const l=rede.ligar(rede.destino[i],i)
      if(l)pt.acesso=l
      this.rota.push(pt)
    }
    this.rota.reverse()
  }
  guiaAtual(){
    if(!this.rota.length)return null
    for(let i=1;i<this.rota.length;i++){
      const a=this.rota[i]
      if(a.acesso)return {...this.rota[i-1],op:a.acesso}
      if(dist(this.p,a)>4)return a
    }
    return this.dest
  }
  aviso(texto,dur=2){this.msg=texto;this.dur=dur}
  transmitir(){
    if(!this.objetivo)return
    this.marcar(this.objetivo)
    this.transmissao={ordem:this.objetivo}
  }
  avancarMissao(){
    this.concluidas++
    this.p.pontos+=500
    this.p.res=Math.min(150,this.p.res+36)
    if(this.objetivo.id==='saude')this.p.vida=100
    this.fim=this.concluidas===total
    if(this.fim){
      this.inimigos.length=0
      this.aviso('RESGATE LIBERADO   +500',2)
    }else this.aviso('MISSÃO CUMPRIDA   +500',2)
    this.objetivo=objetivo(this.concluidas)
    this.transmitir()
  }
  get nivel(){return Math.min(total,this.concluidas+1)}
  nascer(no,tipo){
    const p=this.p,{x,z,h}=rede.ponto(no)
    this.inimigos.push({x,z,h,no,tipo,escala:[1,.92,1.2][tipo],vida:[66,50,176][tipo],vel:[1.39,2.74,1.16][tipo]+.135*this.nivel,
      id:++this.id,passo:Math.random()*6,morto:0,recuo:0,angulo:Math.atan2(p.x-x,p.z-z),golpe:0,
      espera:.55,patrulha:1.5+Math.random()*3,rumo:Math.random()*6,presencas:0})
  }
  portal(){
    const p=this.p
    if(this.fim||this.livre)return
    let b=0
    const limite=65+this.nivel*10
    rede.expandir(limite)
    // Somente pontos alcançáveis pelo campo atual. Dar preferência a
    // personagens fora da linha de visão e a aproximações por níveis vizinhos.
    for(let i=0;i<100;i++){
      const n=rede.fila[Math.floor(Math.random()*rede.fim)]
      if(rede.d[n]>limite||rede.d[n]<43)continue
      const q=rede.ponto(n)
      if(dist(q,p)<7.5||this.inimigos.some(e=>!e.morto&&dist(e,q)<1))continue
      b=n
      if(i>10||!diretos(p,q))break
    }
    if(!b){
      for(let i=0;i<rede.fim;i++){
        const n=rede.fila[i]
        if(rede.d[n]>60&&dist(rede.ponto(n),p)>6){b=n;break}
      }
    }
    if(!b){this.proximo=.5;return}
    const tipo=this.nivel>=3&&(this.id+1)%5===0?2:this.nivel>1&&(this.id+1)%3===0?1:0
    this.nascer(b,tipo);this.proximo=3.1-.28*this.nivel
  }
  recarregar(){
    const p=this.p
    if(!p.carga&&p.mun<30&&p.res>0){
      p.carga=1.46;this.eventos.push({tipo:'troca'})
    }
  }
  porPerto(){
    if(this.fim&&dist(this.p,resgate)<2.1)return 'resgate'
    if(!this.fim&&this.objetivo&&dist(this.p,this.objetivo)<1.9&&
       Math.abs(this.p.h-this.objetivo.h)<.8&&diretos(this.p,this.objetivo))return 'missao'
    return caixas.findIndex(b=>dist(this.p,b)<1.78)
  }
  usar(){
    const i=this.livre?-1:this.porPerto(),p=this.p
    if(p.travessia||this.status!=='jogando')return
    if(i==='missao'){this.avancarMissao();return}
    const op=proxima(p)
    if(op&&i!=='resgate'){
      p.slide=0;iniciarTravessia(p,op);this.nav=0;this.tempoGuia=0
      this.eventos.push({tipo:'pronto'});return
    }
    if(i==='resgate'){this.status='salvo';p.pontos+=1500;return}
    if(i<0||this.caixas[i]>0)return
    if(p.vida===100&&p.mun===30&&p.res===150){this.aviso('SUPRIMENTOS COMPLETOS',1);return}
    Object.assign(p,{vida:100,mun:30,res:150,carga:0})
    this.caixas[i]=25;this.aviso('VIDA E CARGAS RESTAURADAS',1.45);this.eventos.push({tipo:'kit'})
  }
  atingir(e,n,critico){
    e.vida-=n;e.recuo=.23;e.patrulha=0
    const p=this.p
    p.alvo=.17;p.critico=critico;p.eliminou=e.vida<=0
    if(p.eliminou){
      e.morto=.001;p.abates++
      p.serie=p.combo>0?p.serie+1:1;p.combo=3
      const valor=(critico?150:100)+(e.tipo===2?100:0)+Math.min(p.serie-1,5)*15
      p.pontos+=valor;p.premio=valor;p.bonus=.87;p.preciso=critico
      this.eventos.push({tipo:'abate'})
    }
  }
  disparar(automatico=false){
    const p=this.p
    if(this.livre||this.fim&&automatico||p.travessia||p.tiro>0||p.carga)return
    if(!p.mun){
      if(!p.res){this.aviso('SEM CARGAS  •  PROCURE UMA CAIXA AZUL',1);p.tiro=.35}
      else this.recarregar()
      return
    }
    const u=mira(p)
    let melhor=74,inimigo=null,critico=false
    for(const e of this.inimigos)if(!e.morto){
      const x=e.x-p.x,z=e.z-p.z,s=e.escala
      const cabeca=raio(x+.258*s*Math.sin(e.angulo),1.59*s-p.y+e.h,z+.258*s*Math.cos(e.angulo),.252*s,u)
      const tronco=Math.min(raio(x,1.22*s-p.y+e.h,z,.375*s,u),raio(x,.85*s-p.y+e.h,z,.34*s,u),raio(x,.42*s-p.y+e.h,z,.32*s,u))
      if(Math.min(tronco,cabeca)<melhor){melhor=Math.min(tronco,cabeca);inimigo=e;critico=cabeca<=tronco}
    }
    // Primeiro verificar os infectados. Sem alvo, o modo automático
    // dispensa o cálculo de colisões com o cenário e não gasta cargas.
    if(automatico&&!inimigo)return
    const parede=limite(p.x,p.y,p.z,u.x,u.y,u.z)
    if(parede<=melhor){
      if(automatico)return
      melhor=parede;inimigo=null
    }
    p.mun--;p.tiro=.115;p.flash=.07;p.kick=1
    if(inimigo)this.atingir(inimigo,critico?96:34,critico)
    this.eventos.push({tipo:'pulso',atingiu:!!inimigo,x:p.x+u.x*melhor,y:p.y+u.y*melhor,z:p.z+u.z*melhor})
    if(!p.mun)this.recarregar()
  }
  impulso(){
    const p=this.p
    if(this.livre||p.travessia||p.impulso)return
    p.impulso=5
    this.eventos.push({tipo:'choque'})
    for(const e of this.inimigos)if(!e.morto&&dist(p,e)<3.25&&diretos(p,e)){
      this.atingir(e,79,false)
      if(!e.morto){
        e.atordoado=.8
        e.espera=1.1;e.golpe=0
      }
    }
  }
  mover(dt,k){
    const p=this.p
    for(const key of ['tiro','flash','dano','ferida','alvo','combo','espera','slide','impulso','passo'])pausa(p,key,dt)
    if(p.bonus)pausa(p,'bonus',dt)
    if(p.carga>0&&!pausa(p,'carga',dt)){
      const n=Math.min(30-p.mun,p.res);p.mun+=n;p.res-=n
      this.eventos.push({tipo:'pronto'})
    }
    if(!p.ferida)p.vida=Math.min(100,p.vida+dt*17)
    p.yaw+=((+!!k.ArrowLeft)-(+!!k.ArrowRight))*dt*(p.foco>.5?1.13:2.1)
    p.pitch=clamp(p.pitch+((+!!k.ArrowUp)-(+!!k.ArrowDown))*dt*1.36,-1.39,1.39)
    if(p.travessia){
      const fim=avancar(p,dt)
      p.y=p.h+1.57;p.mov=0;p.corre=0;p.foco=0
      if(fim)this.colocar(p)
      return
    }
    const u=(+!!k.KeyD)-(+!!k.KeyA)+(k.mx||0),w=(+!!k.KeyW)-(+!!k.KeyS)+(k.my||0)
    const n=Math.hypot(u,w),foco=!!(k.aim||k.KeyQ||k.miraToque)&&!p.carga,atira=!!(k.fire||k.KeyF||k.disparoToque)
    const corre=!!(k.ShiftLeft||k.ShiftRight||k.my>.76)&&w>0&&!foco&&!atira&&!p.carga
    const velocidade=(corre?6.35:foco?2.25:3.92)/Math.max(1,n)
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    if(k.deslizar&&corre&&!p.espera){
      p.slide=.57;p.espera=1.51;p.dx=(u*c-w*s)/n;p.dz=(-w*c-u*s)/n
      this.eventos.push({tipo:'deslize'})
    }
    k.deslizar=false
    const x=p.x,z=p.z
    const dx=p.slide?p.dx*(4+9*p.slide):(u*c-w*s)*velocidade
    const dz=p.slide?p.dz*(4+9*p.slide):(-w*c-u*s)*velocidade
    if(dx||dz||this.pes.caindo){
      this.atualizar(this.pes.mover(-dz*dt,-dx*dt,dt))
      if(this.pes.recuperou)this.aviso('RETORNO AO PISO',1.1)
    }
    const m=Math.min(1,Math.hypot(p.x-x,p.z-z)/(.001+dt*3))
    const suave=1-Math.exp(-dt*15)
    p.mov+=(m-p.mov)*suave;p.foco+=(+foco-p.foco)*suave;p.corre+=(corre*m-p.corre)*suave
    p.fase+=dt*(corre?12:8.2)*p.mov
    p.olhos+=((p.slide?.945:1.59)-p.olhos)*suave;p.y=p.h+p.olhos
    p.kick*=Math.exp(-dt*21)
    if(m>.25&&!p.passo&&!p.slide){p.passo=corre?.27:.38;this.eventos.push({tipo:'passo'})}
    if(atira)this.disparar()
    else if(k.autoToque)this.disparar(true)
  }
  perseguir(e,dt){
    if(e.morto){e.morto+=dt;return}
    const p=this.p,d=dist(p,e)
    for(const k of ['recuo','espera','patrulha'])pausa(e,k,dt)
    if(e.travessia){
      const q=e.travessia.pts[e.travessia.i]
      if(e.travessia.tipo==='marinheiro'){
        const l=e.travessia.op.escada
        e.angulo=Math.atan2(l.dy,l.dx)
      }else if(Math.hypot(q.x-e.x,q.z-e.z)>.01)e.angulo=Math.atan2(q.x-e.x,q.z-e.z)
      avancar(e,dt);e.passo+=dt*6;return
    }
    if(e.atordoado){pausa(e,'atordoado',dt);return}
    const visivel=d<2.1&&Math.abs(e.h-p.h)<1.25&&diretos(p,e)
    if(d<10||this.inimigos.length===1)e.patrulha=0
    if(e.golpe){
      const ultimo=e.golpe
      pausa(e,'golpe',dt)
      if(ultimo>.17&&e.golpe<=.17&&d<1.69&&visivel&&!p.dano){
        p.vida=Math.max(0,p.vida-[17,13,30][e.tipo]);p.dano=.47;p.ferida=4.6
        p.origem=Math.atan2(p.x-e.x,p.z-e.z)
        this.eventos.push({tipo:'ferida'})
        if(!p.vida)this.status='morto'
      }
    }
    if(d<1.29&&visivel&&!e.espera&&!e.golpe){
      e.golpe=.48;e.espera=e.tipo===2?1.73:1.24
      this.eventos.push({tipo:'rosnar',pan:((e.x-p.x)*Math.cos(p.yaw)-(e.z-p.z)*Math.sin(p.yaw))/Math.max(.01,d)})
    }
    const virar=(x,z)=>{
      const a=Math.atan2(x-e.x,z-e.z)
      e.angulo+=Math.atan2(Math.sin(a-e.angulo),Math.cos(a-e.angulo))*Math.min(1,dt*13)
    }
    if(d<.93&&visivel){virar(p.x,p.z);return}
    if(!e.alvo){
      let b=0
      if(e.patrulha){
        let melhor=-Infinity
        for(let j=e.no*4;j<e.no*4+4;j++)if(rede.viz[j]){
          const q=rede.ponto(rede.viz[j])
          const w=(q.x-e.x)*Math.sin(e.rumo)+(q.z-e.z)*Math.cos(e.rumo)+Math.random()*.048
          if(w>melhor){b=q.no;melhor=w}
        }
        if(melhor<.04)e.rumo+=1.65
      }
      b=b||rede.passo(e.no)
      if(!b){virar(p.x,p.z);return}
      const op=rede.ligar(e.no,b)
      if(op){iniciarTravessia(e,op);return}
      e.alvo=rede.ponto(b)
    }
    const q=e.alvo,l=dist(e,q),a=dt*(e.patrulha?.99:e.vel)*(e.recuo?.38:1)
    virar(q.x,q.z)
    let passo=Math.min(l,a)
    for(const outro of this.inimigos)if(e!==outro&&!outro.morto&&dist(outro,e)<.58&&dist(outro,q)<dist(outro,e)&&outro.id<e.id)passo*=.7
    const r=passo/(l||1)
    e.x+=(q.x-e.x)*r;e.z+=(q.z-e.z)*r;e.h+=(q.h-e.h)*r
    if(passo>=l){e.no=q.no;e.alvo=null}
    e.passo+=passo*3.32+dt*.72
  }
  simular(dt,k){
    if(this.status!=='jogando')return
    this.t+=dt;pausa(this,'dur',dt)
    for(let i=0;i<this.caixas.length;i++)pausa(this.caixas,i,dt)
    this.mover(dt,k)
    if(!pausa(this,'nav',dt))this.campo()
    if(this.dest&&!pausa(this,'tempoGuia',dt))this.guia()
    if(this.livre)return
    for(const e of this.inimigos)this.perseguir(e,dt)
    if(this.fim)return
    // Quem ficou longe demais libera espaço para perseguidores no setor atual.
    this.inimigos=this.inimigos.filter(e=>e.morto<1.48&&dist(e,this.p)<48)
    const vivos=this.inimigos.filter(e=>!e.morto).length
    if(!pausa(this,'proximo',dt)&&vivos<4+this.nivel)this.portal()
  }
}
