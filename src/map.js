import {montarNavio,mundo,bordo} from './terrain.js'
import {Rede} from './rede.js'
export {mundo,bordo}
// Todos os pontos são locais. h mede a elevação dos pés a partir da Avenida Brasil.
export let planta,rede,caixas=[],acessos=[],marcos=[],resgate,inicio
export const distancia=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,a.h-b.h)
export const centro=(p)=>({x:p.x,z:p.z,h:p.h})
export const ajuste=(p,r=3,H=1.25,grupo=rede.principal)=>{
  const i=rede.perto(p,r,grupo,H)
  if(!i)throw Error('Piso sem ligação em '+JSON.stringify(p))
  return rede.ponto(i)
}
// Travessias de parkour só no jogo, entre bordas com apoio. Não se
// acrescenta piso ao modelo. O cabo do heliponto corre por fora do patamar.
const especiais=[
  ['cabo',[110,110.4,100],[110,108.8,109.43]],
  ['salto',[267.8,97.6,104],[267.8,95.2,104]],
  ['salto',[299.2,97.6,104],[299.2,95.4,104]],
  ['salto',[374.8,95.2,107.23],[375.2,95.6,107.01]],
  ['salto',[370.8,117.6,103.24],[371.2,117.2,103.48]],
  ['salto',[386.2,114.4,107.01],[385.2,117.2,107.3]],
  ['salto',[386.2,85.6,107.01],[385.2,82.8,107.3]],
  ['borda',[132.6,121.2,103.63],[132.6,120.2,105.2]]
]
export function instalar(d,pisos,rampas,paredes,ligacoes,grade,extras){
  planta=montarNavio(d,pisos,rampas,paredes)
  acessos=[...planta.escadas,...ligacoes,...extras]
  // Em uma chapa sobreposta usar o topo em que a caminhada de fato pousa.
  for(const a of ligacoes)for(const p of [a.base,a.topo]){
    const h=planta.terreno.niveis(...p).find(h=>h<=p[2]+.35)
    if(h!=null&&h>=p[2]&&!planta.terreno.bloqueado(p[0],p[1],h))p[2]=h
  }
  for(const [tipo,...pts] of especiais){
    const [base,topo]=pts.map(([x,y,z])=>{
      const h=planta.terreno.niveis(x,y).find(h=>Math.abs(h-z)<.05&&!planta.terreno.bloqueado(x,y,h))
      if(h==null)throw Error('Verifique o ponto de travessia em '+[x,y,z])
      return [x,y,h]
    })
    acessos.push({tipo,base,topo})
  }
  rede=new Rede(grade,acessos)
  rede.classificar()
  inicio=ajuste({x:0,z:6,h:0})
  resgate=ajuste(mundo([99,100,110.5]),3)
  const pontos=[
    ['Heliponto',99,100,110.5],['Popa',95,117,99.4],
    ['Casaria',152,100,104],['Avenida Brasil',280,100,104.17],
    ['Escada M04',308.4,123.775,99.71],['Turret',408.6,100,102],
    ['Proa',416,107,102.5]
  ]
  for(const mo of d.modulos)pontos.push([mo.id,(mo.X0+mo.X1)/2,(mo.Y0+mo.Y1)/2,104])
  marcos=pontos.map(([nome,X,Y,Z])=>({nome,...ajuste(mundo([X,Y,Z]),7,1.3)}))
  for(const [nome,X,Y,Z] of [['Turret BB',386.3,118.3,128.6],['Turret BE',386.3,82.5,128.6],['Torre',374,116.2,172.4]]){
    marcos.push({nome,...ajuste(mundo([X,Y,Z]),.8)})
  }
  caixas=[]
  for(const base of [...marcos,...[[205,98,104],[245,102,104],[283,102,104],[310,98,104],[342,102,104],[188,122,99.5],[370,80,99.5],[130,75,99.3]].map(mundo)]){
    const n=rede.perto(base,3,rede.principal,1.1)
    if(!n)continue
    const b=rede.ponto(n)
    if(distancia(b,inicio)>3&&!caixas.some(a=>distancia(a,b)<6)&&distancia(b,resgate)>2)caixas.push(b)
  }
}
export async function carregar(){
  const arquivos=['planta.json','pisos.bin','rampas.bin','paineis.json','ligacoes.json','rede.bin','verticais.json']
  instalar(...await Promise.all(arquivos.map(async n=>{
    const r=await fetch('./assets/'+n)
    if(!r.ok)throw Error(n)
    if(n.endsWith('.json'))return r.json()
    const buf=await r.arrayBuffer()
    return n==='rede.bin'?new Int16Array(buf):new Float32Array(buf)
  })))
}
export function setor(x,z,h=0){
  const X=286-z,Y=100-x
  if(X<113&&h>4)return 'Heliponto'
  if(X<112)return 'Popa'
  if(X<153)return 'Casaria'
  if(X>403)return 'Proa'
  if(X>365&&Math.abs(x)<17)return 'Turret'
  if(Math.abs(x)<2.9&&X<365&&h>-1.5)return 'Av. Brasil'
  const m=planta.modulos.find(v=>X>=v.X0&&X<=v.X1&&Y>=v.Y0&&Y<=v.Y1)
  return (m?m.id+' · ':'')+(x<0?'Bombordo':'Boreste')
}
export function proxima(p){
  if(p.travessia)return
  let op,melhor=Infinity
  for(const a of rede.lances)for(const subir of [true,false]){
    const e=a.escada,b=mundo(subir?e.base:e.topo)
    const d=distancia(p,b)
    if(d>(e.tipo==='degraus'?1.47:2.18)||Math.abs(b.h-p.h)>.47)continue
    const frente=e.tipo?mundo(subir?e.topo:e.base):mundo([e.x,e.y,0])
    let u=frente.x-p.x,v=frente.z-p.z,r=Math.hypot(u,v)
    const dot=-(u*Math.sin(p.yaw)+v*Math.cos(p.yaw))/(r||1)
    if(d>.75&&dot<.16)continue
    const custo=d+(1-dot)*.58
    if(custo>=melhor)continue
    if(d>.38&&[.25,.5,.75].some(k=>planta.terreno.bloqueado(286-p.z-k*(b.z-p.z),100-p.x-k*(b.x-p.x),b.h+104.17)))continue
    op={escada:e,subir,index:a.index,para:subir?a.topo:a.base};melhor=custo
  }
  return op
}
export function acao(op){
  const tipo=op.escada.tipo
  if(tipo==='salto')return 'TRANSPOR VÃO'
  const v=op.subir?'SUBIR':'DESCER'
  if(tipo==='borda')return v+' PELA BORDA'
  if(tipo==='cabo')return v+' PELO CABO'
  return v+(tipo==='degraus'?' ESCADARIA':' ESCADA DE MARINHEIRO')
}
export function iniciarTravessia(p,op){
  const e=op.escada,b=mundo(e.base),t=mundo(e.topo),tipo=e.tipo||'marinheiro'
  let pts=[b,t]
  if(tipo==='degraus')pts=[b,...e.passos.map(mundo),t]
  if(tipo==='marinheiro'){
    const meio=mundo([e.x+e.dx*.34,e.y+e.dy*.34,e.base[2]])
    pts=[b,meio,{...meio,h:t.h+.08},t]
  }
  if(tipo==='cabo'||tipo==='borda')pts=[b,{...b,h:t.h+.58},t]
  if(tipo==='salto')pts=Array.from({length:17},(_,i)=>({x:b.x+(t.x-b.x)*i/16,z:b.z+(t.z-b.z)*i/16,h:b.h+(t.h-b.h)*i/16+Math.sin(Math.PI*i/16)*1.24}))
  if(!op.subir)pts.reverse()
  pts.unshift(centro(p))
  if(p.no&&op.para)pts.push(rede.ponto(op.para))
  const vel=tipo==='salto'?5.3:tipo==='degraus'?2.8:2
  p.travessia={pts,i:1,vel:vel*(p.no?.8:1),op,tipo}
}
export function avancar(p,dt){
  const a=p.travessia
  let restante=dt*a.vel
  while(a.i<a.pts.length){
    const q=a.pts[a.i],d=distancia(p,q)
    if(d>restante){
      const k=restante/d
      p.x+=(q.x-p.x)*k;p.z+=(q.z-p.z)*k;p.h+=(q.h-p.h)*k
      return false
    }
    restante-=d;Object.assign(p,centro(q));a.i++
  }
  p.travessia=null
  if(p.no)p.no=a.op.para
  return true
}
export function pisoDe(p,raio=1.3){
  return rede.perto(p,.38)||rede.perto(p,raio,0,.58)
}
// Volumes reais, em metros. Fisica e visibilidade não dependem da malha gráfica carregada.
export function limite(x,y,z,u,v,w,max=74){
  const {terreno:t,pisos}=planta
  const X=286-z,Y=100-x,Z=104.17+y
  const ix=1/(-w||1e-10),iy=1/(-u||1e-10),iz=1/(v||1e-10)
  for(let i=1+pisos[0]*7;i<pisos.length;i+=6){
    const ax=(pisos[i]-X)*ix,bx=(pisos[i+3]-X)*ix
    if(Math.min(ax,bx)>max||Math.max(ax,bx)<0)continue
    const ay=(pisos[i+1]-Y)*iy,by=(pisos[i+4]-Y)*iy
    const az=(pisos[i+2]-Z)*iz,bz=(pisos[i+5]-Z)*iz
    const l=Math.max(Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz),0)
    if(l<max&&l<=Math.min(Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz)))max=l
  }
  if(Math.abs(v)>.002){
    const paso=.145
    for(let i=0;i<max;i+=paso){
      const m=Math.min(max,i+paso)
      const h=t.niveis(X-w*m,Y-u*m).find(h=>(h-Z)/v>=i&&(h-Z)/v<=m)
      if(h!=null)return (h-Z)/v
    }
  }
  return max
}
export function diretos(p,e){
  const d=distancia(p,e)
  if(d<.015)return true
  return limite(p.x,p.h+1.1,p.z,(e.x-p.x)/d,(e.h-p.h)/d,(e.z-p.z)/d,d)>=d-.02
}
