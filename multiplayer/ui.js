import {arena} from './arena.js'
const $=id=>document.getElementById(id)
const mapName=k=>k==='heli'?'Heliponto':'Convés central'
const params=new URLSearchParams(location.search)
$('code').value=params.get('sala')||''
try{$('name').value=localStorage.getItem('mare.nome')||''}catch{}
let ws,me,state,session,view,retry=0,leaving=false,noticeTimer,previous=''
// Reconexão somente nesta aba. Nunca enviar o token no link de convite.
const sessionKey='mare.partida'
function remember(value){
  session=value
  try{
    if(value)sessionStorage.setItem(sessionKey,JSON.stringify(value))
    else sessionStorage.removeItem(sessionKey)
  }catch{}
}
try{
  const saved=JSON.parse(sessionStorage.getItem(sessionKey))
  if(saved?.code&&saved.code===$('code').value&&saved.token)session=saved
}catch{}
if($('code').value){
  $('home').classList.add('invite')
  $('invite').textContent='Convite · Sala '+$('code').value.toUpperCase()
  $('join').classList.add('hot')
}
function notice(msg){
  clearTimeout(noticeTimer)
  $('notice').hidden=false
  $('notice').textContent=msg
  noticeTimer=setTimeout(()=>$('notice').hidden=true,3300)
}
function send(op,data={}){
  if(ws.readyState===1)ws.send(JSON.stringify({op,...data}))
  else if(op!=='move')notice('Reconectando…')
}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
  ws.onopen=()=>{
    $('connection').textContent='Online'
    if(session)send('resume',session)
    else retry=0
  }
  ws.onclose=()=>{
    if(leaving)return
    $('connection').textContent='Reconectando…'
    notice('Sem conexão. Tentando reconectar…')
    setTimeout(connect,Math.min(3000,500+retry++*400))
  }
  ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.error){
      if(session&&!me){
        if(m.busy&&retry++<5){
          const current=ws
          setTimeout(()=>{if(current===ws&&!me&&session&&ws.readyState===1)send('resume',session)},850)
          return
        }
        remember(null)
        if(view){leaving=true;location.replace(location.pathname);return}
        reset()
      }
      return notice(m.error)
    }
    if(m.list){
      $('rooms').replaceChildren()
      for(const [code,mode,count,max,level] of m.list){
        const b=document.createElement('button')
        b.textContent=mapName(level)+' · '+code+' · '+label(mode)+' · '+count+'/'+max
        b.onclick=()=>{$('code').value=code;enter('join')}
        $('rooms').append(b)
      }
      if(!m.list.length)notice('Nenhuma sala pública aberta.')
      return
    }
    if(m.token){
      remember({code:m.code,token:m.token})
      $('notice').hidden=true
      me=m.id;retry=0
      if(!view){
        try{view=arena($('game'),m.boxes,send,m.level)}
        catch{remember(null);send('leave');leaving=true;me=null;notice('Ative o WebGL 2 e recarregue a página.');return}
      }
      history.replaceState(null,'','?sala='+m.code)
      return
    }
    if(!me||!view)return
    state=m
    const self=m.players.find(p=>p.id===me)
    if(!self)return
    if(m.phase==='jogo'){
      $('panel').hidden=true;$('game').hidden=false
      view.update(m,self)
    }else{
      if(previous===e.data)return
      view.stop()
      $('game').hidden=true;$('panel').hidden=false
      $('home').hidden=true;$('lobby').hidden=false
      lobby(m,self)
    }
    previous=e.data
  }
  ws.addEventListener('close',()=>{me=null;previous='';view?.stop()})
}
function reset(){
  view?.stop();$('game').hidden=true;$('panel').hidden=false
  $('home').hidden=false;$('lobby').hidden=true
}
function label(mode){return mode==='livre'?'Livre':mode==='1'?'X1':mode+'x'+mode}
function lobby(m,self){
  try{localStorage.setItem('mare.nome',self.name)}catch{}
  const end=m.phase==='fim',host=me===m.host
  const total=m.players.length,ready=m.players.filter(p=>p.ready&&p.online).length
  $('progress').textContent=end?'':ready+' de '+total+' prontos · '+(host?'Você organiza a sala':'A estrela indica o anfitrião')
  const requester=m.players.find(p=>p.id===m.swap)
  $('team').textContent=!requester?'Trocar equipe':requester.id===me?'Cancelar troca':requester.team!==self.team?'Aceitar troca':'Troca pendente'
  $('team').disabled=!!requester&&requester.team===self.team&&requester.id!==me
  $('details').textContent=mapName(m.level)+' · '+label(m.mode)+' · '+m.duration/60+' MIN · '+m.goal+' PTS · '+(m.public?'PÚBLICA':'PRIVADA')
  $('title').textContent=end?'Alfa '+m.score[0]+' × '+m.score[1]+' Bravo':'Sala '+m.code
  for(const [i,id] of ['alpha','bravo'].entries()){
    const rows=m.players.filter(p=>p.team===i).map(p=>p.name+(p.id===me?' (você)':'')+(p.id===m.host?' ★':'')+'  '+(!p.online?'desconectado':end?p.points+' pts':p.ready?'✓':'…'))
    while(rows.length<m.cap)rows.push('— Vaga livre')
    $(id).textContent=rows.join('\n')
  }
  const best=Math.max(...m.players.map(p=>p.points))
  $('event').textContent=end?((m.score[0]===m.score[1]?'Empate':m.score[0]>m.score[1]?'Vitória Alfa':'Vitória Bravo')+(best?' · MVP '+m.players.filter(p=>p.points===best).map(p=>p.name).join(', '):'')):m.event
  for(const k of ['team','rename','ready','share'])$(k).hidden=end
  $('start').hidden=end||!host
  $('rematch').hidden=!end||!host
  $('ready').textContent=self.ready?'Cancelar pronto':'Estou pronto'
}
function enter(op){
  const name=$('name').value.trim()
  if(session&&!me)return notice('Aguarde a reconexão da partida.')
  if(!name){$('name').focus();return notice('Digite seu nome para jogar.')}
  send(op,{name,level:$('level').value,look:$('look').value,code:op==='join'?$('code').value:'',mode:$('mode').value,public:$('public').checked})
}
for(const k of ['join','create'])$(k).onclick=()=>enter(k)
for(const k of ['team','ready','start','list','rematch'])$(k).onclick=()=>send(k)
$('rename').onclick=()=>{
  const name=prompt('Nome do jogador',state.players.find(p=>p.id===me).name)
  if(name)send('rename',{name})
}
$('share').onclick=async()=>{
  if(navigator.share){
    try{await navigator.share({title:'Maré Morta',text:label(state.mode)+' no '+mapName(state.level)+' · Sala '+state.code,url:location.href});return}
    catch(err){if(err.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(location.href);notice('Convite copiado.')}
  catch{prompt('Copie o convite',location.href)}
}
$('leave').onclick=$('quit').onclick=()=>{
  if(!$('game').hidden&&!confirm('Sair e interromper a partida?'))return
  leaving=true;remember(null);send('leave');ws.close();location.replace(location.pathname)
}
connect()
