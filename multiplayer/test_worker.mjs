import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import * as T from '../vendor/three.js'
import {decodeWorker,makeWorker} from './worker.js'
const geo=decodeWorker(new Uint8Array(readFileSync(new URL('./worker.bin',import.meta.url))).buffer)
const mat=new T.MeshBasicMaterial()
const {body,pose}=makeWorker(geo,mat)
const {position,uv,skinWeight}=geo.attributes
assert.equal(position.count,19420*3)
for(let i=0;i<position.count;i++){
  const w=new T.Vector4().fromBufferAttribute(skinWeight,i)
  assert.ok(Math.abs(w.x+w.y+w.z+w.w-1)<1e-5)
  assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1)
}
for(const args of [[0,0],[1.5,1],[3,1,1],[5,1,0,.1,true]]){
  pose(...args)
  body.updateMatrixWorld(true)
  const bounds=new T.Box3()
  for(let i=0;i<position.count;i++)bounds.expandByPoint(body.getVertexPosition(i,new T.Vector3()))
  assert.ok(bounds.max.y>.8&&bounds.max.y<1.3&&bounds.min.y>-.2)
  console.log(args,bounds.min.y,bounds.max.y)
}
