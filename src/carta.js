import {codigo} from './controles.js'
import {marcos,planta,acessos,mundo,rede} from './map.js'
const $=id=>document.getElementById(id)
const sx=x=>45+(x-92)*2.52,sy=y=>102+(100-y)*2.52
const xy=p=>sx(286-p.z)+','+sy(100-p.x)
function desenhar(s,alvo){
  const p=s.p
  const pts=planta.contorno.map(([x,y])=>[sx(x),sy(y+100)].join(',')).join(' ')
  let html='<polygon fill="#183443" stroke="#79a0af" stroke-width="2" points="'+pts+'"/>'
  html+='<path d="M 183 102 H 725" fill="none" stroke="#628597" stroke-width="6"/>'
  for(const m of planta.modulos){
    const x=sx(m.X0),y=sy(m.Y1),w=sx(m.X1)-x,h=sy(m.Y0)-y
    html+='<g data-local="'+m.id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+(alvo?.nome===m.id?'#197356':'#2e505c')+'" stroke="#73939b"/><text x="'+(x+w/2)+'" y="'+(y+h/2+6)+'" text-anchor="middle" fill="#e1eeed" font-size="16">'+m.id+'</text></g>'
  }
  html+='<circle cx="64" cy="102" r="32" fill="#234855" stroke="#a9c3c8"/><text x="64" y="112" font-size="30" fill="#b2d7df" text-anchor="middle">H</text>'
  html+='<text x="50" y="20" fill="#b9d0d9">POPA</text><text x="850" y="20" fill="#b9d0d9">PROA</text><text x="756" y="108" fill="#b9d0d9" font-size="13">TURRET</text>'
  for(const e of acessos){
    if(Math.abs(mundo(e.base).h-p.h)<1||Math.abs(mundo(e.topo).h-p.h)<1)
      html+='<rect width="4" height="4" fill="#ffbe60" x="'+sx(e.base[0])+'" y="'+sy(e.base[1])+'"/>'
  }
  if(alvo){
    const pts=s.rota.map(xy)
    html+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="#76ffb9" stroke-width="3.5"/><path transform="translate('+xy(alvo)+')" d="M0 -8 L8 0 L0 8 L-8 0 Z" stroke="#00191c" stroke-width="2" fill="#76ffb9"/>'
  }
  html+='<path d="M11 0 L-7 -7 L-4 0 L-7 7 Z" transform="translate('+xy(p)+') rotate('+(-p.yaw*180/Math.PI)+')" stroke="#07171d" stroke-width="2" fill="#fff"/>'
  $('plano').innerHTML=html
}
export function carta(s,fechar){
  const caixa=$('carta')
  const anterior=s.dest
  const destinos=marcos.slice()
  if(s.objetivo&&!s.fim)destinos.unshift(s.objetivo)
  const acesso=rede.lances.find(e=>e.escada.x>200&&e.escada.x<355&&rede.grupo[e.base]===rede.principal)
  if(acesso)destinos.push({...mundo(acesso.escada.base),no:acesso.base,nome:'Marinheiro'})
  const escolher=p=>{
    s.marcar(p)
    for(const btn of $('locais').children)btn.classList.toggle('atual',btn.textContent===p?.nome)
    $('ir').disabled=!p
    desenhar(s,p)
  }
  $('locais').replaceChildren()
  for(const alvo of destinos){
    const botao=document.createElement('button')
    botao.textContent=alvo.nome
    botao.onclick=()=>escolher(alvo)
    $('locais').appendChild(botao)
  }
  $('plano').onclick=e=>{
    const nome=e.target.closest('g')?.dataset.local
    if(nome)escolher(destinos.find(d=>d.nome===nome))
  }
  const sair=()=>{caixa.close();fechar()}
  const cancelar=()=>{s.marcar(anterior);sair()}
  $('desmarcar').onclick=()=>escolher(null)
  $('seguir').onclick=sair;$('voltarJogo').onclick=cancelar
  $('ir').hidden=!s.livre
  $('ir').onclick=()=>{
    if(!s.livre||!s.dest)return
    const alvo=s.dest
    s.colocar(alvo)
    const p=s.p
    const giro={M09:3,M11:5,M04:8,M12:6,M01:4,M06:9,M02:4,Proa:0,Turret:10,Heliponto:1}
    p.yaw=(p.z<0?Math.PI:0)+(giro[alvo.nome]||0)*Math.PI/6;p.pitch=-.05
    if(alvo.nome==='Marinheiro'){
      const e=acesso.escada
      p.yaw=Math.atan2(e.y-100+p.x,e.x-286+p.z)
    }
    if(alvo.nome==='Escada M04')p.yaw=0
    s.marcar(null);s.dur=0;sair()
  }
  caixa.oncancel=e=>{e.preventDefault();cancelar()}
  caixa.onkeydown=e=>{if(codigo(e)==='KeyM'&&!e.repeat){e.preventDefault();e.stopPropagation();sair()}}
  escolher(anterior||s.objetivo||marcos[5])
  caixa.showModal()
}
