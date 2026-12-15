import {objetivo,dilemas,extras,titulos,total} from './missoes.js'
import {rede,distancia,centro,resgate,iniciarTravessia,avancar,diretos} from './map.js'

export const barreiras={energia:'Energia',com:'Comunicação',gas:'Isolamento',turret:'Contenção',mod3:'Proteção'}
const pessoas={lia:'Lia',rui:'Rui',bia:'Bia'}
const prazos={energia:75,com:150,risco1:85,risco2:100,risco3:90,ar:100,gas:125,turret:130,mod1:90,mod2:80,mod3:80}
export const tempo=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export class Campanha{
 constructor(){
   this.etapa=0;this.integridade=70;this.ativas=[];this.escolhas=[];this.perigos=0
   this.grupo=[];this.salvos=0;this.perdas=[];this.atrasos=0;this.prazo=null
   this.defesa=null;this.ar=null;this.penalidade=0;this.concluidas=0
 }
 get nivel(){return this.objetivo?.numero||1}
 get titulo(){return titulos[this.nivel-1]}
 get limiteIntegridade(){return 100-this.penalidade}
 get estadoUnidade(){return ['Emergência','Crítica','Degradada','Atenção','Estável'][Math.max(0,Math.ceil(this.integridade/20)-1)]}
 get noPerimetro(){return distancia(this.p,resgate)<=7&&Math.abs(this.p.h-resgate.h)<1}
 get final(){
   if(this.status==='morto')return 'Mais um deles'
   if(this.status==='perda')return 'Perda da unidade'
   if(this.status==='salvo')return this.salvos===3&&!this.penalidade&&this.integridade>80?'Guardião das Barreiras':'Sobrevivente'
   return ''
 }
 get relogio(){
   if(this.defesa!==null)return (this.noPerimetro?'Defenda ':'Volte ao círculo ')+tempo(Math.ceil(this.defesa))
   if(this.grupo.length)return 'Escolta · '+this.grupo.map(a=>a.nome+' '+Math.ceil(a.vida)+'%').join(' / ')
   if(this.ar!==null)return 'Ar '+tempo(Math.ceil(this.ar))+(this.prazo===0?' · Alerta crítico':'')
   if(this.prazo!==null)return this.prazo?'Alerta em '+tempo(Math.ceil(this.prazo)):'Integridade caindo'
   return ''
 }
 transmitir(){
   if(!this.objetivo||this.decisao)return
   this.marcar(this.objetivo)
   this.transmissao={ordem:this.objetivo}
 }
 iniciarEtapa(){
   this.objetivo=objetivo(this.etapa)
   this.prazo=prazos[this.objetivo.id]??null
   this.transmitir()
 }
 pontuar(n){this.p.pontos+=n}
 ajustarUnidade(n){
   this.integridade=Math.min(this.limiteIntegridade,Math.max(0,this.integridade+n))
   if(!this.integridade)this.status='perda'
 }
 decidir(i){
   const d=this.decisao
   if(!d||![0,1].includes(i)||this.status!=='jogando')return
   const ok=i===d.segura
   this.escolhas.push({...d,i,ok})
   if(ok){
     this.ajustarUnidade(6)
     this.aviso(d.id==='grupo'?'GRUPO REUNIDO':'DECISÃO SEGURA  •  +6 INTEGRIDADE',3)
   }else{
     this.pontuar(-1500);this.penalidade+=6;this.ajustarUnidade(-18)
     if(d.id==='grupo')this.perder('rui')
     this.aviso(d.id==='grupo'?'CONTATO COM RUI PERDIDO  •  −1500':'−18 INTEGRIDADE  •  −1500 PTS',3)
   }
   this.decisao=null
   if(this.status==='jogando')this.iniciarEtapa()
 }
 perder(id){
   const a=this.grupo.find(q=>q.id===id)
   if(!a)return
   this.perdas.push(a.nome);this.grupo=this.grupo.filter(q=>q!==a)
   this.aviso('CONTATO PERDIDO  /  '+a.nome.toUpperCase(),3)
 }
 avancarMissao(){
   if(this.decisao||this.status!=='jogando')return
   const {id,numero,nome,no}=this.objetivo
   if(id==='defesa'||id==='resgate')return
   if(id==='abrigo'&&this.grupo.some(a=>distancia(a,this.objetivo)>6)){
     this.aviso('AGUARDE O GRUPO NO ABRIGO');return
   }
   const antes=this.p.pontos
   if(id==='saude')this.p.vida=100
   if(id==='ar')this.ar=180
   if(id==='gas')this.ar=null
   if(barreiras[id]){
     this.ativas.push(id);this.pontuar(1000);this.ajustarUnidade(12)
   }
   if(id.startsWith('risco')){this.perigos++;this.pontuar(300)}
   if(id==='risco3')this.pontuar(500)
   if(pessoas[id])this.grupo.push({...centro(this.objetivo),id,no,nome:pessoas[id],vida:100,passo:0,angulo:0})
   if(id==='abrigo'){
     this.salvos=this.grupo.length;this.pontuar(2000*this.salvos);this.grupo=[]
   }
   if(id==='voo'){
     this.defesa=90;this.p.vida=100;this.p.res=150;this.proximo=0
   }
   this.etapa++
   const terminou=objetivo(this.etapa).numero!==numero
   if(terminou){
     this.concluidas=numero;this.pontuar(1500);this.p.res=Math.min(150,this.p.res+36)
   }
   this.aviso((terminou?'MISSÃO '+numero+' CONCLUÍDA':nome.toUpperCase())+'   +'+(this.p.pontos-antes),2)
   this.decisao=dilemas[id]||null
   if(!this.decisao)this.iniciarEtapa()
 }
 embarcar(){
   if(!this.fim||this.status!=='jogando')return
   this.concluidas=total;this.status='salvo'
   this.pontuar(1500+(this.integridade===100?5000:0))
 }
 escoltar(dt){
   for(const [i,a] of [...this.grupo].entries()){
     if(a.travessia){avancar(a,dt);continue}
     const d=distancia(a,this.p)
     if(d>1.15+i*.8){
       const n=rede.passo(a.no),op=n&&rede.ligar(a.no,n)
       if(op){iniciarTravessia(a,op);continue}
       if(n){
         const q=rede.ponto(n),l=distancia(a,q),vel=a.id==='rui'?2.55:3.9
         const r=Math.min(1,dt*vel/(l||1))
         a.angulo=Math.atan2(q.x-a.x,q.z-a.z)
         for(const k of ['x','h','z'])a[k]+=(q[k]-a[k])*r
         if(r===1)a.no=n
         a.passo+=l*r*3
       }
     }
     if(this.inimigos.some(e=>!e.morto&&distancia(a,e)<1.45&&diretos(a,e))){
       a.vida-=dt*7
       if(a.vida<=0)this.perder(a.id)
     }
   }
 }
 atualizarCampanha(dt){
   if(this.fim||!this.objetivo||this.status!=='jogando')return
   if(this.grupo.length)this.escoltar(dt)
   if(this.prazo!==null){
     const anterior=this.prazo
     this.prazo=Math.max(0,this.prazo-dt)
     if(!this.prazo){
       if(anterior){
         this.atrasos++;this.pontuar(-2000);this.aviso('ALERTA IGNORADO  −2000',3)
         this.transmissao={ordem:extras.alerta}
       }
       this.ajustarUnidade(-dt*.36)
     }
   }
   if(this.ar!==null){
     this.ar=Math.max(0,this.ar-dt)
     if(!this.ar){
       this.p.ferida=2;this.p.vida=Math.max(0,this.p.vida-dt*3)
       if(!this.p.vida&&this.status==='jogando')this.status='morto'
     }
   }
   if(this.defesa!==null&&this.noPerimetro){
     const antes=this.defesa
     this.defesa=Math.max(0,this.defesa-dt)
     if(antes>45&&this.defesa<=45){this.transmissao={ordem:extras.metade};this.p.res=150}
     if(this.defesa<=1e-7){
       this.defesa=null;this.fim=true;this.inimigos.length=0
       this.etapa++;this.iniciarEtapa();this.aviso('ÁGUIA 01  /  EMBARQUE LIBERADO',3)
     }
   }
 }
}
