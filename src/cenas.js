import {radio,pausarRadio} from './audio.js'
import {tempo,barreiras} from './campanha.js'
import {extras} from './missoes.js'
const el=id=>document.getElementById(id)
const palco=document.createElement('section')
palco.id='campanha';palco.hidden=true
document.body.append(palco)
const painel=document.createElement('aside')
painel.id='unidade';painel.hidden=true
painel.innerHTML='<b></b><meter min="0" max="100"></meter><small></small><strong></strong>'
document.body.append(painel)
const [nome,medidor,placar,cronometro]=painel.children
let locucao
export function quadroCena(dt){
 if(!locucao)return
 locucao.t+=dt
 radio(locucao)
 if(locucao.legendaEl && locucao.legenda && locucao.legendaEl.textContent!==locucao.legenda)
   locucao.legendaEl.textContent=locucao.legenda
 if(locucao.transmissao.fim)locucao.aoFim?.()
}
export function fecharCena(){
 palco.hidden=true;palco.replaceChildren()
 painel.hidden=true
 document.body.classList.remove('respirando','emergencia')
 if(locucao){pausarRadio();locucao=null}
}
function falar(ordem,aoFim){
 pausarRadio()
 locucao={t:0,transmissao:{ordem},aoFim,legendaEl:palco.querySelector(".trecho")}
 radio(locucao)
}
function abrir(tipo,rotulo,titulo,corpo,acoes){
 fecharCena()
 palco.className=tipo;palco.hidden=false
 palco.innerHTML='<article><header><span>FPSO BOTAFOGO</span><span>'+(tipo==='intro'?'02:47 &nbsp; / &nbsp; ':'')+'ATLÂNTICO SUL</span></header><div class="marca">'+rotulo+'</div><h2>'+titulo+'</h2>'+corpo+'<nav></nav></article>'
 const nav=palco.querySelector('nav')
 for(const [texto,acao] of acoes){
   const b=document.createElement('button')
   b.textContent=texto
   b.onclick=()=>{fecharCena();acao()}
   nav.append(b)
 }
 palco.scrollTop=0
}
const fala=o=>'<blockquote><b>◉ &nbsp; '+o.voz.toUpperCase()+' &nbsp; / &nbsp; RÁDIO</b>'+o.fala+'</blockquote>'
export function abertura(prosseguir){
 const continuar=()=>chamadaHelena(prosseguir)
 abrir('comandante','Operação Última Barreira','Última transmissão',
   '<p>01:32 &nbsp; / &nbsp; Gravação recuperada</p><blockquote><b>◉ &nbsp; COMANDANTE &nbsp; / &nbsp; RÁDIO</b><span class="trecho">Atenção à tripulação!</span></blockquote>',
   [['Pular transmissão',continuar]])
 falar(extras.comandante,continuar)
}
function chamadaHelena(prosseguir){
 abrir('intro','Operação Última Barreira','Sem contato',`<p>Última transmissão &nbsp; 01:32</p>
 <p>A tempestade isolou a unidade. A tripulação está infectada. Para trazer o helicóptero, recupere cinco barreiras e encontre os sobreviventes.</p>${fala(extras.inicio)}`,[['Responder a Helena',prosseguir]])
 falar(extras.inicio)
}
export function escolha(d,proximo){
 const contexto={pressao:'Helena contesta a ordem. Três alertas ainda precisam de investigação.',relato:'Os dois primeiros registros divergem. A equipe seguinte depende do seu relato.',grupo:'Rui está ferido. Acompanhar o grupo vai limitar sua velocidade até o abrigo.'}
 abrir('decidir','Decisão de equipe',d.tema,fala(d)+'<p>'+contexto[d.id]+'</p>',d.opcoes.map((op,i)=>[op,()=>proximo(i)]))
 falar(d)
}
export function desfecho(s,proximo){
 const o=s.final==='Guardião das Barreiras'?extras.perfeito:extras.parcial
 abrir('saida','Águia 01  /  Em voo',s.final,fala(o)+'<p>A equipe precisa saber o que mudou, o que ainda oferece risco e quem precisa de ajuda.</p>',[['Ouvir última transmissão',()=>{
   abrir('eco','Frequência desconhecida','Novo sinal',fala(extras.eco)+'<p>MARÉ MORTA &nbsp; / &nbsp; CONTINUA…</p>',[['Ver relatório',proximo]])
   falar(extras.eco)
 }]])
 falar(o)
}
export function relatorio(s,repetir,menu){
 const quantidade=s.escolhas.length,seguras=s.escolhas.filter(x=>x.ok).length
 const linhas=[['Tempo',tempo(s.t)],['Missões',s.concluidas+'/10'],['Integridade',Math.ceil(s.integridade)+'%'],['Barreiras',s.ativas.length+'/5'],['Tripulantes salvos',s.salvos+'/3'],['Alertas verificados',s.perigos+'/3'],['Decisões seguras',quantidade?seguras+'/'+quantidade:'—'],['Atrasos',s.atrasos],['Abates',s.p.abates]]
 const motivo={perda:'A integridade chegou a zero. Acompanhe os prazos dos alertas e priorize as barreiras.',morto:'Os infectados dominaram o convés. Procure as caixas azuis para recuperar vida e cargas.',salvo:s.final==='Sobrevivente'?'O voo partiu com pendências. Veja abaixo o que ficou sem solução.':'As cinco barreiras foram recuperadas e os três tripulantes chegaram ao abrigo.'}
 const pendentes=Object.keys(barreiras).filter(k=>!s.ativas.includes(k)).map(k=>barreiras[k])
 const resumo=linhas.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
 const revisao=s.escolhas.map(d=>'<p><b class="'+(d.ok?'certo':'erro')+'">'+(d.ok?'✓ ':'−1.500 · ')+d.opcoes[d.i]+'</b><br>'+d.licao+'</p>').join('')
 abrir('relatorio','Relatório de partida  /  '+s.p.pontos.toLocaleString('pt-BR')+' pts',s.final,`<p>${motivo[s.status]}</p><div class="metricas">${resumo}</div>
 ${pendentes.length?'<p>Barreiras pendentes · '+pendentes.join(', ')+'</p>':''}
 ${s.perdas.length?'<p>Contato perdido · '+s.perdas.join(', ')+'</p>':''}
 ${revisao}<small>Simulação fictícia. O resultado descreve esta partida e não certifica competência operacional.</small>`,[['Jogar novamente',repetir],['Menu inicial',menu]])
}
export function situacao(s,toque){
 painel.hidden=s.livre
 if(s.livre)return
 painel.classList.toggle('compacto',toque)
 painel.classList.toggle('critico',s.integridade<=40||s.prazo===0||s.ar!==null&&s.ar<30)
 const valor=Math.ceil(s.integridade)
 medidor.value=valor
 nome.textContent='UNIDADE  '+valor+'%'+(toque?'':'  ·  '+s.estadoUnidade.toUpperCase())
 placar.textContent=(toque?'Barreiras ':'BARREIRAS  ')+s.ativas.length+'/5'+(toque?'':'  ·  '+s.salvos+'/3 SALVOS')
 cronometro.textContent=s.relogio
 document.body.classList.toggle('respirando',s.ar!==null)
 document.body.classList.toggle('emergencia',s.integridade<=40)
}
