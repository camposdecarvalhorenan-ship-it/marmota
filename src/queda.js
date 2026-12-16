import * as T from '../vendor/three.js'

const pi=Math.PI, ease=(v,a,b)=>T.MathUtils.smoothstep(v,a,b)
const bead=new T.IcosahedronGeometry(1,1)
const fluid=new T.MeshPhongMaterial({color:0x708b18,emissive:0x142500,specular:0xd1da80,shininess:65})
const wet=new T.MeshPhongMaterial({color:0x405b12,emissive:0x091801,specular:0xbadc82,shininess:52,
  side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
const patch=new T.CircleGeometry(1,62)
const pos=patch.attributes.position
for(let i=1;i<pos.count;i++){
  const a=2*pi*(i-1)/62
  const r=.9+.12*Math.sin(a*5)+.08*Math.sin(a*9+.8)+.06*Math.cos(a*13)
  pos.setXY(i,r*Math.cos(a),r*Math.sin(a))
}
patch.rotateX(-pi/2)
const disk=new T.CircleGeometry(1,16).rotateX(-pi/2)
const shade=new T.MeshBasicMaterial({color:0x080f09,transparent:true,opacity:.44,depthWrite:false})
const dot=new T.Object3D()

function settle(e,t){
  const {mesh,escala:s}=e
  const k=e.id%2?1:-1
  const progress=Math.min(1,t/.72)
  const fall=progress**1.75
  const rest=ease(t,.15,.8)
  const bounce=Math.max(0,Math.sin((t-.72)*pi/.17))*(t>.72&&t<.89 ? .058 : 0)
  const pitch=fall*pi/2-bounce
  mesh.rotation.set(-pitch,e.angulo,0,'YXZ')
  mesh.position.set(e.x,e.h+s*((e.worker ? .306 : .16)*Math.sin(pitch)-.012),e.z)
  if(e.worker){
    e.worker.pose(e.passo,1-rest,0,.17*(1-rest))
    const b=e.worker.body.skeleton.bones
    b[1].rotation.x-=.19*rest
    b[2].rotation.y-=k*.15*rest
    b[2].rotation.x-=.19*rest
    for(let j=0;j<2;j++){
      const sign=j?1:-1
      b[3+j].rotation.x-=(j?.39:.07)*rest
      b[3+j].rotation.z+=sign*.12*rest
      b[5+j].rotation.x+=.11*rest
      b[7+j].rotation.z+=sign*(sign===k ? .21 : .14)*rest
      b[7+j].rotation.x+=.08*rest
      b[9+j].rotation.x-=.09*rest
    }
  }else{
    e.peito.rotation.set(.18*(1-rest),0,0)
    e.rosto.rotation.set(0,.4*k*rest,0)
    for(let j=0;j<2;j++){
      const sign=j?1:-1
      e.bracos[j].rotation.set(-.52*(1-rest),0,sign*(.2+.5*rest))
      e.cotovelos[j].rotation.x=-.18
      e.pernas[j].rotation.set(-.15*j,0,sign*.11)
      e.joelhos[j].rotation.x=.17*j
    }
  }
}

function effects(scene,e,light){
  const group=new T.Group()
  group.position.set(e.x,e.h,e.z)
  group.rotation.y=e.angulo
  group.scale.setScalar(e.escala)
  scene.add(group)
  const pool=new T.Mesh(patch,wet)
  pool.position.set(0,.009,-1.15)
  group.add(pool)
  const shadow=new T.Mesh(disk,shade)
  shadow.position.set(0,.006,-.89)
  group.add(shadow)
  const drops=Array.from({length:light?10:19},(_,i)=>{
    const angle=i*2.4+Math.random()*.6,speed=.7+Math.random()*1.9
    const vx=Math.cos(angle)*speed,vz=Math.sin(angle)*speed-1.02
    const vy=.3+Math.random()*1.95
    return {vx,vy,vz,r:.019+Math.random()*.032,end:(vy+Math.sqrt(vy*vy+19.62*1.14))/9.81}
  })
  const splash=new T.InstancedMesh(bead,fluid,drops.length)
  splash.frustumCulled=false
  group.add(splash)
  function update(t){
    const spread=ease(t,.67,2.7)
    pool.visible=t>.67
    pool.scale.set(.82*spread,1,.65*spread)
    const f=ease(t,0,.75)
    shadow.position.z=-.87*f
    shadow.scale.set(.35+.08*f,1,.25+.74*f)
    for(let i=0;i<drops.length;i++){
      const {vx,vy,vz,r,end}=drops[i],u=Math.min(t,end)
      dot.position.set(vx*u,t>=end ? .009 : 1.14+vy*u-4.905*u*u+.009,vz*u)
      if(t>=end)dot.scale.set(r*1.5,.012,r*1.95)
      else dot.scale.set(r,.9*r,r*(1.2+u))
      dot.updateMatrix()
      splash.setMatrixAt(i,dot.matrix)
    }
    splash.instanceMatrix.needsUpdate=true
  }
  return {group,update,dispose(){scene.remove(group);splash.dispose()}}
}

// A simulação continua descartando inimigos mortos normalmente. Só o visual permanece.
export function criarQuedas(scene,retirar,altura){
  const bodies=[]
  function remove(){
    const {e,fx}=bodies.shift()
    fx.dispose()
    retirar(e)
  }
  function add(e,now,light){
    if(e.caido)return
    e.caido=true
    const limit=light?6:12
    while(bodies.length>=limit)remove()
    for(const child of e.mesh.children)if(child.material?.transparent)child.visible=false
    const ground=altura(e)
    const body={...e,h:Number.isFinite(ground)?ground:e.h}
    bodies.push({e:body,fx:effects(scene,body,light),start:now-e.morto,done:false})
  }
  function update(now,p){
    for(const item of bodies){
      const {e,fx,start}=item,t=Math.max(0,now-start)
      e.mesh.visible=fx.group.visible=Math.hypot(p.x-e.x,p.z-e.z,p.h-e.h)<32
      if(item.done)continue
      if(t<1.05||!item.settled){
        settle(e,t)
        item.settled=t>=.9
      }
      fx.update(t)
      item.done=t>=2.7
    }
  }
  return {add,update,clear(){while(bodies.length)remove()}}
}
