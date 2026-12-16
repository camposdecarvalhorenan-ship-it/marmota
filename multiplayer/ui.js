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
let roomData=[],lastList=''
function refresh(){
  if(!me&&!session&&!leaving&&ws.readyState===1&&!document.hidden)send('list')
}
function showRooms(){
  const root=$('rooms'),filter=$('filter').value
  const names={open:'Entrar',full:'Lotada',jogo:'Em partida',fim:'Encerrada',offline:'Reconectando'}
  const rows=roomData.filter(([,mode,,,,status])=>(!filter||filter===mode)&&(!$('available').checked||status==='open'))
  const key=JSON.stringify(rows)
  if(key===lastList)return
  lastList=key
  root.replaceChildren()
  for(const [code,mode,count,max,level,status] of rows){
    const row=document.createElement('div'),title=document.createElement('strong')
    const info=document.createElement('span'),button=document.createElement('button')
    row.className='room'
    title.textContent=code+' · '+label(mode)
    info.textContent=mapName(level)+' · '+count+'/'+max
    button.textContent=names[status]||'Aguarde'
    button.disabled=status!=='open'
    button.onclick=()=>{$('code').value=code;enter('join')}
    button.setAttribute('aria-label',button.textContent+' · '+code)
    row.append(title,info,button)
    root.append(row)
  }
  if(!rows.length)root.textContent=roomData.length?'Nenhuma sala com esses filtros.':'Sem salas públicas. Toque em Jogar agora para abrir uma.'
}
function showRanking(rows){
  const list=$('ranking')
  list.replaceChildren()
  for(const [name,points,mode,level] of rows){
    const li=document.createElement('li')
    li.textContent=name+' · '+points+' pts · '+label(mode)+' · '+mapName(level)
    list.append(li)
  }
  if(!rows.length)list.textContent='Ainda não há pontuações.'
}
setInterval(refresh,3000)
document.addEventListener('visibilitychange',refresh)
$('available').onchange=$('filter').onchange=showRooms
$('private').onchange=()=>$('create').textContent=$('private').checked?'Criar sala privada':'Criar sala pública'
$('list').onclick=refresh
$('code').onkeydown=e=>{if(e.key==='Enter')enter('join')}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/multiplayer/ws')
  ws.onopen=()=>{
    $('connection').textContent='Online'
    if(session)send('resume',session)
    else {retry=0;refresh()}
  }
  ws.onclose=()=>{
    if(leaving)return
    $('connection').textContent='Reconectando…'
    lastList='';$('rooms').textContent='Aguardando conexão…'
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
      roomData=m.list
      showRooms()
      showRanking(m.ranking||[])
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
  if(!end&&m.quick)$('progress').textContent=ready+' de '+(2*m.cap)+' prontos · A partida começa quando todos confirmarem.'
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
  $('start').hidden=end||!host||m.quick
  $('rematch').hidden=!end||!host
  $('ready').textContent=self.ready?'Cancelar pronto':'Estou pronto'
}
function enter(op){
  const name=$('name').value.trim()
  if(session&&!me)return notice('Aguarde a reconexão da partida.')
  if(!name){$('name').focus();return notice('Digite seu nome para jogar.')}
  if(op==='quick')return send(op,{name,mode:$('qmode').value,look:$('look').value,level:'heli'})
  if(op==='join'&&$('code').value.trim().length!==6)return notice('Digite os seis caracteres do código.')
  send(op,{name,level:$('level').value,look:$('look').value,code:op==='join'?$('code').value:'',mode:$('mode').value,public:!$('private').checked})
}
for(const k of ['join','create','quick'])$(k).onclick=()=>enter(k)
for(const k of ['team','ready','start','rematch'])$(k).onclick=()=>send(k)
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
