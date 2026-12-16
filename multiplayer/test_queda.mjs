import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import * as T from '../vendor/three.js'
import {decodeWorker,makeWorker} from './worker.js'
import {criarQuedas} from '../src/queda.js'
const geo=decodeWorker(new Uint8Array(readFileSync(new URL('./worker.bin',import.meta.url))).buffer)
const mat=new T.MeshBasicMaterial()
for(const light of [true,false]){
  const scene=new T.Scene(),removed=[]
  const fx=criarQuedas(scene,e=>{
    scene.remove(e.mesh)
    e.worker.body.skeleton.dispose()
    removed.push(e.id)
  },()=>2)
  let e
  for(let i=0;i<14;i++){
    const mesh=new T.Group(),worker=makeWorker(geo,mat)
    mesh.add(worker.body);scene.add(mesh)
    e={id:i,x:0,z:0,h:2,escala:1,angulo:0,passo:0,mesh,worker,morto:.001}
    fx.add(e,.001,light)
    fx.add(e,.001,light)
  }
  const n=light?6:12
  assert.equal(removed.length,14-n)
  assert.equal(scene.children.length,2*n)
  const pool=scene.children.at(-1).children[0]
  fx.update(.3,e)
  assert.equal(pool.visible,false)
  fx.update(3,e)
  assert.ok(pool.visible&&pool.scale.x>.5)
  scene.updateMatrixWorld(true)
  const bounds=new T.Box3(),pt=new T.Vector3()
  const body=e.worker.body
  for(let i=0;i<geo.attributes.position.count;i++)
    bounds.expandByPoint(body.getVertexPosition(i,pt).applyMatrix4(body.matrixWorld))
  assert.ok(Math.abs(bounds.min.y-2)<.045 && bounds.max.y<2.9)
  const y=e.mesh.position.y
  fx.update(60,{...e,x:50})
  assert.equal(e.mesh.visible,false)
  fx.update(120,e)
  assert.ok(e.mesh.visible&&e.mesh.position.y===y)
  fx.clear()
  assert.equal(scene.children.length,0)
  assert.equal(removed.length,14)
  console.log(n,'corpos, altura mínima',bounds.min.y,'OK')
}
