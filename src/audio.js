import {tempos} from './legendas.js'
let efeitos
let audio,mestre,ruido,fundo,casco,ventoGanho
let proximoRangido=2.7,batida=0,ultimo=-1,ligado=false
export function somAtivo(volume){
  if(!window.AudioContext)return
  if(!audio){
    audio=new AudioContext()
    mestre=audio.createGain();mestre.connect(audio.destination)
    efeitos=audio.createGain();efeitos.connect(mestre)
    ruido=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate)
    const a=ruido.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
    const vento=audio.createBufferSource(),filtro=audio.createBiquadFilter()
    vento.buffer=ruido;vento.loop=true;filtro.frequency.value=420
    fundo=audio.createGain();fundo.gain.value=0
    ventoGanho=audio.createGain();ventoGanho.gain.value=.126
    vento.connect(filtro).connect(ventoGanho).connect(fundo).connect(efeitos);vento.start()
    casco=audio.createGain();casco.gain.value=.044;casco.connect(fundo)
    for(const hz of [47.2,47.52,71.03,93.98]){
      const motor=audio.createOscillator()
      motor.frequency.value=hz;motor.connect(casco);motor.start()
    }
    const rajada=audio.createOscillator(),profundidade=audio.createGain()
    rajada.frequency.value=.094;profundidade.gain.value=136
    rajada.connect(profundidade).connect(filtro.frequency);rajada.start()
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{})
  mestre.gain.setTargetAtTime(volume/100,audio.currentTime,.015)
}
export function ambienteSom(ativo){
  ligado=ativo
  if(audio)fundo.gain.setTargetAtTime(ativo?1:0,audio.currentTime,ativo?.18:.03)
}
function nota(ini,fim,dur,nivel,tipo='sine',tempo=0,saida=efeitos,ataque=.006){
  const t=audio.currentTime+tempo,g=audio.createGain(),s=tipo==='noise'?audio.createBufferSource():audio.createOscillator()
  let f
  if(tipo==='noise'){
    const filtro=audio.createBiquadFilter()
    s.buffer=ruido;s.connect(filtro).connect(g);f=filtro.frequency
  }else{s.type=tipo;s.connect(g);f=s.frequency}
  f.setValueAtTime(ini,t);f.exponentialRampToValueAtTime(fim,t+dur)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(nivel,t+ataque)
  g.gain.exponentialRampToValueAtTime(.0001,t+dur)
  g.connect(saida);s.start(t);s.stop(t+dur+.02)
}
export function som(tipo,pan=0){
  if(!audio)return
  switch(tipo){
    case 'interruptor':nota(2480,370,.071,.14,'noise');nota(550,260,.078,.05);break
    case 'pulso':nota(880,65,.184,.3,'triangle');nota(157,35,.28,.47);nota(6000,390,.15,.32,'noise');break
    case 'passo':nota(635,128,.169,.29,'noise');nota(113,64,.087,.061);break
    case 'deslize':nota(1700,280,.71,.34,'noise');break
    case 'choque':nota(2970,120,.6,.6,'noise');nota(220,32,.71,.51);break
    case 'abate':nota(930,380,.093,.24,'triangle');nota(1570,1320,.1,.18,'triangle',.045);break
    case 'ferida':nota(940,70,.39,.65,'noise');nota(112,44,.479,.49,'triangle');break
    case 'rosnar':{
      const lado=estereo(pan)
      nota(84+Math.random()*27,39,.86,.085,'triangle',0,lado,.06)
      nota(530,195,1.16,.52,'noise',.014,lado,.09)
      nota(121,71,.66,.072,'triangle',.15,lado,.08)
      break
    }
    case 'troca':nota(1920,420,.16,.25,'noise');nota(138,510,1.18,.072,'triangle',.23);break
    case 'pronto':nota(2470,910,.15,.35,'noise');break
    case 'kit':nota(580,665,.27,.2);nota(898,932,.31,.17,'sine',.094);break
    case 'morto':nota(167,26,1.9,.4,'triangle');nota(73,29,1.9,.31);break
    case 'salvo':for(let i=0;i<4;i++)nota([330,415,494,660][i],660,1,.27,'sine',i*.24);break
  }
}

function estereo(pan){
  if(!audio.createStereoPanner)return fundo
  const lado=audio.createStereoPanner()
  lado.pan.value=Math.max(-1,Math.min(1,pan))
  lado.connect(fundo)
  return lado
}
// O relógio é o da partida, sem acumular eventos durante pausa ou mapa.
export function tensao(s){
  if(!audio||!ligado)return
  const t=s.t,p=s.p
  if(t<ultimo){proximoRangido=2.7;batida=0;ultimo=-1}
  if(t-ultimo<.095)return
  ultimo=t
  if(t<respirar-4)respirar=alarme=rotor=0
  if(s.ar!=null&&t>=respirar){
    nota(350,1120,1.05,.21,'noise',0,fundo,.45)
    nota(900,240,1.2,.22,'noise',1.22,fundo,.36)
    respirar=t+2.9
  }
  if(!s.livre&&s.integridade<=40&&t>=alarme){
    nota(410,690,.56,.09,'triangle',0,fundo);alarme=t+3
  }
  if((s.defesa!==null||s.fim)&&t>=rotor){
    nota(88,32,.14,.14,'triangle',0,fundo);rotor=t+.12
  }
  const exposto=Math.max(0,Math.min(1,(Math.abs(p.x)-7)/12+p.h/14))
  ventoGanho.gain.setTargetAtTime(.116+.116*exposto,audio.currentTime,.39)
  let perto=11
  for(const e of s.inimigos)if(!e.morto)perto=Math.min(perto,Math.hypot(e.x-p.x,e.z-p.z,(e.h-p.h)*1.5))
  const medo=Math.max(1-perto/11,1-p.vida/100)
  casco.gain.setTargetAtTime(.029+.022*medo,audio.currentTime,.36)
  if(medo>.15&&t>=batida){
    const v=.17*medo**1.4
    nota(114,43,.205,v,'sine',0,fundo,.014)
    nota(97,44,.183,v*.66,'sine',.154,fundo,.012)
    batida=t+1.09-.61*medo
  }
  if(t>=proximoRangido){
    proximoRangido=t+7+Math.random()*12
    const pan=Math.random()*1.6-.8,fonte=estereo(pan),eco=estereo(-pan*.55)
    const f=138+Math.random()*88
    nota(f*.68,f*.49,3.75,.049,'triangle',0,fonte,.68)
    nota(f,f*.66,2.57,.033,'sine',.4,fonte,.43)
    nota(f*3.15,f*2.6,1.64,.014,'sine',.66,fonte,.24)
    nota(670,228,2.91,.15,'noise',.3,fonte,.65)
    for(const [tempo,nivel] of [[1.52,1],[1.78,.45],[2.21,.17]]){
      const saida=nivel===1?fonte:eco
      nota(680,100,.39,.24*nivel,'noise',tempo,saida)
      nota(136,104,1.13,.063*nivel,'sine',tempo,saida)
      nota(512,481,.91,.021*nivel,'sine',tempo,saida)
    }
  }
}

// A mesma saída controla a voz, os efeitos e o silêncio do menu.
const falas=new Map()
let atual,fonte,inicioVoz,respirar=0,alarme=0,rotor=0
export function prepararRadio(ordens){
  if(!audio)return
  for(const {id} of ordens)if(!falas.has(id)){
    falas.set(id,undefined)
    fetch('./assets/radio/'+id+'.mp3?v=9')
      .then(r=>r.arrayBuffer()).then(b=>audio.decodeAudioData(b))
      .then(b=>falas.set(id,b)).catch(()=>falas.set(id,null))
  }
}
export function pausarRadio(){
  if(fonte){
    atual.offset=Math.max(0,audio.currentTime-inicioVoz)
    efeitos.gain.setTargetAtTime(1,audio.currentTime,.15)
    fonte.stop();fonte.disconnect();fonte=null
  }
}
export function radio(s){
  const tx=s.transmissao
  if(tx!==atual){
    pausarRadio()
    atual=tx
    if(!tx)return
    tx.offset=0
    tx.inicio=s.t
    tx.frases=tx.ordem.fala.split(/(?<=[.!?…]) /)
    s.legenda=tx.frases[0]
    if(audio){
      nota(930,950,.095,.1)
      nota(2700,740,.24,.19,'noise')
    }
  }
  if(!tx||tx.fim)return
  const voz=falas.get(tx.ordem.id)
  const marcas=tempos[tx.ordem.id]
  const duracao=marcas?.duracao||8
  let pos=s.t-tx.inicio
  if(voz&&audio.state==='running'){
    if(!fonte&&tx.offset<voz.duration){
      fonte=audio.createBufferSource()
      fonte.buffer=voz
      if(s.ar!=null){
        const filtro=audio.createBiquadFilter()
        filtro.frequency.value=3400;fonte.connect(filtro).connect(mestre)
      }else fonte.connect(mestre)
      const quando=audio.currentTime+(tx.offset?0:.17)
      inicioVoz=quando-tx.offset
      efeitos.gain.setTargetAtTime(.52,audio.currentTime,.045)
      fonte.start(quando,tx.offset)
    }
    pos=audio.currentTime-inicioVoz
  }else if(audio && falas.has(tx.ordem.id) && voz===undefined && pos<3){
    tx.espera=pos
    return
  }else pos-=tx.espera||0
  if(marcas){
    let i=0
    while(i+1<marcas.inicios.length && pos>=marcas.inicios[i+1]-.08)i++
    s.legenda=tx.frases[i]||tx.ordem.fala
  }else s.legenda=tx.ordem.fala
  if(pos<(voz?.duration||duracao)+.35)return
  pausarRadio()
  tx.fim=true
  s.legenda=null
}
