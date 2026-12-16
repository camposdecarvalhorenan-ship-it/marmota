import {preloadWorker,makeWorker} from './worker.js'
import {heliponto} from './heliponto.js'
import * as T from '../vendor/three.js'
const $=id=>document.getElementById(id)
export function arena(root,boxes,send,level){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.05,180)
  scene.background=new T.Color(0x87adbe)
  scene.fog=new T.FogExp2(0x95bece,.014)
  const render=new T.WebGLRenderer({antialias:true})
  root.prepend(render.domElement)
  const resize=()=>{
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
    render.setPixelRatio(Math.min(devicePixelRatio,1.5))
    render.setSize(innerWidth,innerHeight)
  }
  resize();window.addEventListener('resize',resize)
  scene.add(new T.HemisphereLight(0xfff5df,0x718996,2))
  const sun=new T.DirectionalLight(0xffe0aa,2.2)
  sun.position.set(14,21,4);scene.add(sun)
  const cube=new T.BoxGeometry(),mats=new Map()
  function block(parent,color,x,y,z,w,h,d){
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color}))
    const o=new T.Mesh(cube,mats.get(color))
    o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o
  }
  const steel=0x405566,light=0xc4d5d5,yellow=0xffae21,teams=[0x0099ff,0xf95616]
  block(scene,0x18506a,0,level==='heli'?-22.8:-5,0,250,.1,250)
  if(level==='heli'){
    heliponto(scene,block,teams).catch(()=>{$('detail').textContent='Heliponto · cenário simplificado'})
  }else{
  block(scene,0x344b53,0,-.25,0,24,.5,32)
  for(let i=-15;i<=15;i+=2)block(scene,0x253942,0,.003,i,24,.006,.035)
  for(const s of [-1,1]){
    for(const x of [1.2,10.9])block(scene,yellow,s*x,.014,0,.085,.015,32)
    for(let i=-15;i<=15;i+=2)block(scene,yellow,0,.02,i,.1,.01,.8)
    for(let i=-16;i<=16;i+=2)block(scene,yellow,s*12,.6,i,.08,1.2,.08)
    for(const h of [.56,1.2]){
      block(scene,yellow,s*12,h,0,.09,.08,32)
      block(scene,yellow,0,h,s*16,24,.08,.09)
    }
    for(let i=-12;i<=12;i+=2)block(scene,yellow,i,.6,s*16,.08,1.2,.08)
    block(scene,light,0,2,s*21,19,8,6)
    block(scene,steel,0,5.2,s*21,20,1.8,7)
    block(scene,teams[s===1?0:1],0,2.5,s*17.96,19,.65,.08)
    for(let i=-8;i<=8;i+=2)block(scene,0x092431,i,5.2,s*17.44,1.6,.95,.1)
    for(let i=0;i<4;i++)block(scene,i%2?light:0xbc3b23,s*8,7+i*2,s*21,1.6,2,1.6)
    for(let i=0;i<3;i++)block(scene,steel,s*13.5,.25+i*.37,0,.34,.34,32)
    block(scene,steel,s*14,6,s*6,.8,14,.8)
    block(scene,yellow,s*14,13,s*2,1,1,13)
    block(scene,steel,s*14,11.6,-s*4,.08,2,.08)
  }
  }
  for(const [x,z,w,d] of boxes){
    const c=x*z>0?0x235874:0x995238
    block(scene,c,x,1.35,z,w,2.7,d)
    for(const s of [-1,1]){
      for(let i=.2;i<w;i+=.4)block(scene,c,x-w/2+i,1.35,z+s*d/2,.12,2.5,.09)
      for(let i=.2;i<d;i+=.4)block(scene,c,x+s*w/2,1.35,z-d/2+i,.09,2.5,.12)
    }
    for(const y of [.1,2.6])block(scene,steel,x,y,z,w+.12,.18,d+.12)
    block(scene,yellow,x,2.35,z,w+.14,.09,d+.14)
  }
  function avatar(p,ally){
    const g=new T.Group(),c=teams[p.team]
    scene.add(g)
    block(g,c,0,1.05,0,.58,.72,.39)
    for(const s of [-1,1]){
      block(g,0x1a2633,s*.16,.36,0,.23,.72,.29)
      block(g,c,s*.38,1.07,0,.17,.63,.24)
      block(g,light,s*.38,1.17,0,.18,.08,.25)
    }
    block(g,light,0,.92,0,.6,.08,.4)
    block(g,0x182530,0,1.6,0,.43,.42,.43)
    block(g,([c,light,yellow][p.look]??c),0,1.82,0,.52,.21,.52)
    block(g,0x76d6ed,0,1.63,-.22,.39,.14,.04)
    if(p.look==='z'){
      const basic=[...g.children]
      preloadWorker().then(ok=>{
        if(!ok||!g.parent)return
        const worker=makeWorker()
        for(const part of basic)g.remove(part)
        worker.body.rotation.y=Math.PI
        g.add(worker.body)
        g.userData.worker=worker
        g.userData.phase=0
        // Aro e distintivo mantêm as equipes distinguíveis com a mesma roupa.
        const ring=new T.Mesh(new T.TorusGeometry(.43,.028,6,32),mats.get(c))
        ring.position.y=.04;ring.rotation.x=Math.PI/2
        g.add(ring)
        g.userData.ring=ring
        block(g,c,0,2,0,.37,.082,.09)
      })
    }
    if(ally){
      const el=document.createElement('canvas');el.width=512;el.height=76
      const ctx=el.getContext('2d');ctx.fillStyle='#00121cc9';ctx.fillRect(0,0,512,76)
      ctx.fillStyle='#fff';ctx.font='bold 43px sans-serif';ctx.textAlign='center';ctx.fillText(p.name,256,53,487)
      const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(el)}))
      label.position.y=2.22;label.scale.set(2.5,.38,1);g.add(label)
    }
    return g
  }
  let tapped=false,active=false,yaw=0,fire=false,move=null,look=null,a=0,b=0,last=0,frame,flash=0
  let countdown=0,prior=0,feedTimer,previousPoints=0,previousHealth=100
  const knob=$('knob'),stick=$('stick')
  function resetPad(){
    knob.style.transform=''
    stick.style.left=stick.style.top=stick.style.bottom=''
  }
  const models=new Map(),keys=new Set()
  function clear(){resetPad();keys.clear();tapped=fire=false;a=b=0;look=move=null}
  function stop(){
    if(!active)return
    active=false;clearTimeout(feedTimer);$('feed').textContent='';cancelAnimationFrame(frame);clear()
    if(document.pointerLockElement)document.exitPointerLock()
    for(const g of models.values()){
      scene.remove(g)
      g.userData.worker?.body.skeleton.dispose()
      g.userData.ring?.geometry.dispose()
      for(const o of g.children)if(o.isSprite){o.material.map.dispose();o.material.dispose()}
    }
    models.clear();$('scores').hidden=true
  }
  window.addEventListener('blur',clear)
  window.addEventListener('keydown',e=>{if(active){keys.add(e.code);if(e.code==='Space')e.preventDefault();if(e.code==='Tab'){e.preventDefault();$('scores').hidden=false}}})
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Tab')$('scores').hidden=true})
  $('board').onclick=()=>$('scores').hidden=!$('scores').hidden
  root.onpointerdown=e=>{
    if(!active||countdown>0||e.target.closest('button')&&e.target!==$('pulse'))return
    root.setPointerCapture(e.pointerId)
    if(e.pointerType==='mouse'){
      if(!document.pointerLockElement)render.domElement.requestPointerLock?.()?.catch(()=>{})
      tapped=fire=true
    }else if(e.target===$('pulse'))tapped=fire=true
    else if(e.clientX<innerWidth*.46){
      move={id:e.pointerId,x:e.clientX,y:e.clientY}
      stick.style.left=(move.x-44)+'px';stick.style.top=(move.y-44)+'px';stick.style.bottom='auto'
    }
    else look={id:e.pointerId,x:e.clientX}
  }
  window.addEventListener('pointermove',e=>{
    if(!active)return
    if(e.pointerType==='mouse'&&(document.pointerLockElement||e.buttons))yaw-=e.movementX*.003
    else if(e.pointerId===move?.id){
      a=Math.max(-1,Math.min(1,(e.clientX-move.x)/46))
      b=Math.max(-1,Math.min(1,(move.y-e.clientY)/46))
      const length=Math.max(1,Math.hypot(a,b))
      knob.style.transform='translate('+a*28/length+'px,'+(-b*28/length)+'px)'
    }else if(e.pointerId===look?.id){yaw-=(e.clientX-look.x)*.008;look.x=e.clientX}
  })
  window.addEventListener('pointerup',release)
  window.addEventListener('pointercancel',release)
  function release(e){
    if(e.pointerId===move?.id){move=null;a=b=0;resetPad()}
    else if(e.pointerId===look?.id)look=null
    else fire=false
  }
  function draw(t){
    if(!active)return
    const blend=1-Math.exp(-Math.min(t-prior,120)/35)
    prior=t
    for(const g of models.values()){
      const data=g.userData,distance=g.position.distanceTo(data.destination)*blend
      g.position.lerp(data.destination,blend)
      if(data.worker){
        data.phase+=distance*3.3
        data.worker.pose(data.phase,Math.min(1,distance*45),data.reach||0)
        data.reach*=.84
      }
    }
    if(t-last>=40&&countdown<=0){
      send('move',{a:a+keys.has('KeyD')-keys.has('KeyA'),b:b+keys.has('KeyW')-keys.has('KeyS'),yaw,fire:tapped||fire||keys.has('Space')})
      tapped=false;last=t
    }
    cam.rotation.y=yaw
    render.render(scene,cam)
    frame=requestAnimationFrame(draw)
  }
  function update(m,self){
    if(!active){
      active=true;yaw=self.yaw;previousPoints=self.points;previousHealth=self.hp
      frame=requestAnimationFrame(draw)
    }
    countdown=m.countdown
    $('count').textContent=countdown>0?Math.ceil(countdown):''
    if(self.hp<previousHealth)root.animate?.([{boxShadow:'inset 0 0 72px #ff5426'},{boxShadow:'none'}],300)
    previousHealth=self.hp
    const points=m.score[0]+m.score[1]
    if(points>previousPoints){
      $('feed').textContent=m.event
      clearTimeout(feedTimer);feedTimer=setTimeout(()=>$('feed').textContent='',2300)
    }
    previousPoints=points
    if(self.wait>0)yaw=self.team?Math.PI:0
    cam.position.set(self.x,1.5,self.z)
    for(const p of m.players){
      if(p.id===self.id)continue
      if(!models.has(p.id))models.set(p.id,avatar(p,p.team===self.team))
      const g=models.get(p.id)
      const target=g.userData.destination??=new T.Vector3()
      target.set(p.x,0,p.z)
      if(!g.visible||g.position.distanceToSquared(target)>1.5)g.position.copy(target)
      if(g.userData.flash!==p.flash)g.userData.reach=1
      g.userData.flash=p.flash
      g.rotation.y=p.yaw;g.visible=p.hp>0
    }
    const sec=Math.ceil(m.left)
    $('hud').textContent='ALFA '+m.score[0]+'  /  '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'  /  '+m.score[1]+' BRAVO'
    $('status').textContent=self.hp?(self.team?'BRAVO':'ALFA')+' · '+self.hp+' PV · '+self.points+' pts'+(self.shield>0?' · Protegido':''):'Retorno em '+Math.ceil(self.wait)+'s'
    $('scores').textContent=m.players.map(p=>(p.team?'B':'A')+' · '+p.name+'   '+p.points).join('\n')+'\n'+m.event
    $('cross').style.background=flash!==self.flash?'#ff8447':'transparent';flash=self.flash
  }
  return {update,stop}
}
